import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import {
  asPiasters,
  contentCodeBatchSchema,
  rechargeDateInCairo,
  studentWalletSchema,
} from '@ma3afer/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { promoteUserToAdmin } from '../src/auth/promote-admin';
import { LedgerService } from '../src/ledger/ledger.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakeClock, FakeGoogleOAuthClient } from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { FakeBunnyStorageClient } from './helpers/fake-bunny-storage.client';
import { FakeBunnyStreamClient } from './helpers/fake-bunny-stream.client';
import { courseFixture, publishedCourse } from './helpers/published-course';
import {
  studentClient,
  listRegisteredDevices,
  resetStudentDevices,
} from './helpers/student-client';
import { resetTestDatabase } from './helpers/test-database';

describe('Student Lecture access (PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let client: ReturnType<typeof studentClient>;
  const google = new FakeGoogleOAuthClient();
  const bunny = new FakeBunnyStorageClient();
  const stream = new FakeBunnyStreamClient();
  const start = new Date('2026-12-19T21:59:00Z');
  const clock = new FakeClock(start);
  const whatsapp = {
    sendCode: jest
      .fn<Promise<void>, [string, string]>()
      .mockResolvedValue(undefined),
  };
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp({
      googleOAuthClient: google,
      clock,
      whatsapp,
      bunnyStorageClient: bunny,
      bunnyStreamClient: stream,
    });
    if (process.env.STUDY_BROWSER === '1') await app.listen(3000, '127.0.0.1');
    prisma = app.get(PrismaService);
    client = studentClient(app, google);
  });
  beforeEach(async () => {
    clock.advanceMs(start.getTime() - clock.now().getTime());
    bunny.clear();
    stream.clear();
    await resetTestDatabase(prisma);
  });
  afterAll(async () => {
    await app.close();
  });

  async function addVideo(
    lectureId: string,
    sortOrder: number,
    title = 'الشرح',
  ) {
    const { videoId: bunnyVideoId } = await stream.createVideo({
      title,
    });
    const video = await prisma.lectureItem.create({
      data: {
        lectureId,
        title,
        type: 'VIDEO',
        sortOrder,
        video: {
          create: {
            bunnyLibraryId: stream.libraryId,
            bunnyVideoId,
            status: 'READY',
            drmReady: true,
            durationSeconds: 20,
          },
        },
      },
    });
    return { video, bunnyVideoId };
  }

  async function courseWithStudyItems(
    status: 'DRAFT' | 'PUBLISHED' = 'PUBLISHED',
  ) {
    const teacher = await courseFixture(prisma, client, status);
    const {
      lecture,
      coursePackage: { courseId },
    } = teacher;
    const storageKey = 'private/notes.pdf';
    const bytes = Buffer.from('%PDF-1.7');
    bunny.objects.set(storageKey, {
      storageKey,
      bytes,
      contentType: 'application/pdf',
      etag: 'test',
    });
    const pdf = await prisma.lectureItem.create({
      data: {
        lectureId: lecture.id,
        title: 'مذكرة السرعة',
        type: 'ATTACHMENT',
        sortOrder: 2,
        attachment: {
          create: {
            storageKey,
            fileName: 'notes.pdf',
            mimeType: 'application/pdf',
            fileSizeBytes: bytes.length,
            status: 'READY',
            uploadedAt: clock.now(),
          },
        },
      },
    });
    const { video, bunnyVideoId } = await addVideo(lecture.id, 1);
    const coursePath = '/courses/' + courseId;
    const path = coursePath + '/lectures/' + lecture.id;
    const study = '/student' + path;
    return {
      ...teacher,
      courseId,
      coursePath,
      path,
      study,
      pdf,
      video,
      bunnyVideoId,
      bytes,
    };
  }

  async function fundedStudent(name = 'student', phone = '01012345678') {
    const student = await client.student(name, phone);
    await client.requestCode(student.cookie).expect(200);
    await client
      .confirm(student.cookie, whatsapp.sendCode.mock.calls.at(-1)![1])
      .expect(200);
    await app.get(LedgerService).post('شحن المحفظة', [
      { kind: 'PAYMOB_CLEARING', amountPiasters: asPiasters(-10000) },
      {
        kind: 'STUDENT_WALLET',
        userId: student.id,
        amountPiasters: asPiasters(10000),
      },
    ]);
    return student;
  }

  function buy(
    { cookie, id }: { cookie: string; id: string },
    lectureId: string,
  ) {
    return http()
      .post('/student/lecture-purchases')
      .set('Cookie', cookie)
      .send({ lectureId, pricePiasters: 3005, expectedUserId: id });
  }

  it('shows ordered paid items only to a Student with access, including on direct links', async () => {
    const { coursePath, path, study, lecture, pdf, video, cookie } =
      await courseWithStudyItems();
    const owner = await fundedStudent();
    const other = await client.student('other', '01112345678');
    await buy(owner, lecture.id).expect(200);
    await http().get(study).expect(401);
    await http().get(study).set('Cookie', cookie).expect(403);
    await http().get(study).set('Cookie', other.cookie).expect(404);
    const response = await http()
      .get(study)
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(response.headers['cache-control']).toContain('no-store');
    expect(response.body).toMatchObject({
      title: 'السرعة',
      items: [
        { id: video.id, title: 'الشرح', type: 'VIDEO' },
        {
          id: pdf.id,
          title: 'مذكرة السرعة',
          type: 'ATTACHMENT',
          fileName: 'notes.pdf',
        },
      ],
    });
    expect(response.text).not.toContain('private/');
    for (const route of [coursePath, path]) {
      const result = await http()
        .get(route)
        .set('Cookie', owner.cookie)
        .expect(200);
      expect(result.text).not.toMatch(
        /مذكرة السرعة|notes.pdf|storageKey|token=/,
      );
      expect(result.text).not.toContain(pdf.id);
    }
  });

  function getViewCounts(courseId: string, lectureId: string) {
    return http().get(
      `/teacher/courses/${courseId}/lectures/${lectureId}/view-counts`,
    );
  }

  function playback(study: string, itemId: string, cookie: string) {
    return http()
      .post(study + '/items/' + itemId + '/video/playback')
      .set('Cookie', cookie);
  }

  function update(
    study: string,
    itemId: string,
    cookie: string,
    sessionId: string,
    changes = {},
  ) {
    return http()
      .patch(study + '/items/' + itemId + '/video/playback')
      .set('Cookie', cookie)
      .send({ sessionId, ...changes });
  }

  async function startPlayback(study: string, itemId: string, cookie: string) {
    const response = await playback(study, itemId, cookie).expect(200);
    return (response.body as { sessionId: string }).sessionId;
  }

  it('ends playback for a former holder until a fresh OTP, preserving their Wallet and Entitlement', async () => {
    const { lecture, video, study } = await courseWithStudyItems();
    const admin = await signInAdmin();
    const holder = await fundedStudent();
    await buy(holder, lecture.id).expect(200);
    const wallet = await client.wallet(holder.cookie).expect(200);
    const start = () => playback(study, video.id, holder.cookie);
    const sessionId = await startPlayback(study, video.id, holder.cookie);
    const renew = () => update(study, video.id, holder.cookie, sessionId);
    const claimant = await client.student('claimant');
    await client.requestCode(claimant.cookie).expect(200);
    await client
      .confirm(claimant.cookie, whatsapp.sendCode.mock.calls.at(-1)![1])
      .expect(409);
    const claim = await client.phoneClaim(admin, 'claimant@mo3afer.com');
    const replacementPhone = '+201112345678';
    await http()
      .post('/admin/phone-conflicts/resolve')
      .set('Cookie', admin)
      .send({ ...claim, action: 'CORRECT_HOLDER', replacementPhone })
      .expect(201);
    await client
      .wallet(holder.cookie)
      .expect(200, studentWalletSchema.parse(wallet.body));
    await client
      .wallet(claimant.cookie)
      .expect(200, { balancePiasters: 0, activity: [] });
    await http().get(study).set('Cookie', claimant.cookie).expect(404);
    for (const action of [start, renew, () => buy(holder, lecture.id)]) {
      const blocked = await action().expect(403);
      expect(blocked.body).toMatchObject({ code: 'VERIFIED_PHONE_REQUIRED' });
    }
    await client.requestCode(holder.cookie).expect(200);
    await client
      .confirm(holder.cookie, whatsapp.sendCode.mock.calls.at(-1)![1])
      .expect(200);
    await renew().expect(409);
    expect((await start().expect(200)).body).toMatchObject({
      verifiedPhone: replacementPhone,
    });
  });

  it('keeps one winner across racing tabs and ignores stale renewals and stops', async () => {
    const { lecture, video, study } = await courseWithStudyItems();
    const owner = await fundedStudent();
    await buy(owner, lecture.id).expect(200);
    const start = () => startPlayback(study, video.id, owner.cookie);
    const ids = await Promise.all([start(), start()]);
    expect(ids[0]).not.toBe(ids[1]);
    const renew = (id: string, stop = false) =>
      update(study, video.id, owner.cookie, id, { stop });
    const results = await Promise.all(ids.map((id) => renew(id)));
    const statuses = results.map((result) => result.status);
    expect([...statuses].sort()).toEqual([200, 409]);
    const winner = ids[statuses.indexOf(200)];
    const loser = ids[statuses.indexOf(409)];
    await renew(loser, true).expect(409);
    await playback(study, video.id, owner.cookie)
      .send({ sessionId: loser })
      .expect(400);
    await renew(winner).expect(200);
    await renew(winner, true).expect(200);
    await renew(winner).expect(409);
    const disconnected = await start();
    clock.advanceMs(30_000);
    await renew(disconnected).expect(409);
  });

  it('isolates Students and hands playback between Registered Devices without affecting sign-in', async () => {
    const { lecture, video, study } = await courseWithStudyItems();
    const owner = await fundedStudent();
    const second = await client.signIn('student');
    const other = await fundedStudent('other', '01112345678');
    await buy(owner, lecture.id).expect(200);
    await buy(other, lecture.id).expect(200);
    const next = await addVideo(lecture.id, 3);
    const firstSession = await startPlayback(study, video.id, owner.cookie);
    const secondSession = await startPlayback(study, next.video.id, second);
    const independent = await startPlayback(study, video.id, other.cookie);
    await update(study, video.id, owner.cookie, firstSession).expect(409);
    await update(study, next.video.id, owner.cookie, secondSession).expect(409);
    await update(study, video.id, second, secondSession).expect(409);
    await update(study, next.video.id, second, secondSession).expect(200);
    await update(study, video.id, other.cookie, independent).expect(200);
    const list = await http()
      .get('/devices')
      .set('Cookie', owner.cookie)
      .expect(200);
    const { devices } = list.body as {
      devices: { id: string; isCurrent: boolean }[];
    };
    expect(devices).toHaveLength(2);
    await http()
      .delete('/devices/' + devices.find((device) => !device.isCurrent)!.id)
      .set('Cookie', owner.cookie)
      .expect(200);
    await update(study, next.video.id, second, secondSession).expect(401);
    await startPlayback(study, video.id, owner.cookie);
  });

  it('ends playback on Admin reset even if the same Registered Device signs in again', async () => {
    const { lecture, video, study } = await courseWithStudyItems();
    const owner = await fundedStudent();
    await buy(owner, lecture.id).expect(200);
    const identifier = randomUUID();
    const second = await client.signIn('student', identifier);
    const session = await startPlayback(study, video.id, second);
    const { devices } = await listRegisteredDevices(app, second);
    const admin = await signInAdmin();
    const resetDevice = (id: string) =>
      resetStudentDevices(app, owner.id, [id]).set('Cookie', admin);
    const current = devices.find((d) => d.isCurrent)!;
    await resetDevice(devices.find((d) => !d.isCurrent)!.id).expect(200);
    await update(study, video.id, second, session).expect(200);
    await resetDevice(current.id).expect(200);
    await update(study, video.id, second, session).expect(401);
    const replacement = await client.signIn('student', identifier);
    await update(study, video.id, replacement, session).expect(409);
    // Another Admin's earlier selection must not remove the new registration.
    await resetDevice(current.id).expect(404);
    await startPlayback(study, video.id, replacement);
  });

  it('reports ordered Video View Counts only to the Teacher who owns the Lecture', async () => {
    const teacher = await courseWithStudyItems();
    const other = await publishedCourse(prisma, client, 'other');
    const student = await client.student('student');
    const { courseId, lecture, video, free, cookie } = teacher;
    await getViewCounts(courseId, lecture.id).expect(401);
    await getViewCounts(courseId, lecture.id)
      .set('Cookie', student.cookie)
      .expect(403);
    await getViewCounts(courseId, lecture.id)
      .set('Cookie', other.cookie)
      .expect(404);
    await getViewCounts(other.courseId, lecture.id)
      .set('Cookie', other.cookie)
      .expect(404);
    await getViewCounts(courseId, free.id)
      .set('Cookie', cookie)
      .expect(200, []);
    await getViewCounts(courseId, lecture.id)
      .set('Cookie', cookie)
      .expect('Cache-Control', /no-store/)
      .expect(200, [{ id: video.id, title: video.title, viewCount: 0 }]);
  });

  it('sums qualifying viewings across Students without double-counting overlapping Entitlements or retries', async () => {
    const { lecture, coursePackage, courseId, video, study, cookie } =
      await courseWithStudyItems();
    const { video: second } = await addVideo(lecture.id, 3, 'المراجعة');
    const first = await fundedStudent();
    const peer = await fundedStudent('peer', '01112345678');
    await buy(first, lecture.id).expect(200);
    await prisma.entitlement.createMany({
      data: [first, peer].map(({ id }) => ({
        studentId: id,
        packageId: coursePackage.id,
        expiresAt: new Date('2027-01-01'),
      })),
    });
    const counts = (viewCount: number) =>
      getViewCounts(courseId, lecture.id)
        .set('Cookie', cookie)
        .expect(200, [
          { id: video.id, title: video.title, viewCount },
          { id: second.id, title: second.title, viewCount: 0 },
        ]);
    const session = await startPlayback(study, video.id, first.cookie);
    await counts(0);
    clock.advanceMs(8000);
    const reportPlayback = (endMs: number) =>
      update(study, video.id, first.cookie, session, {
        segments: [{ startMs: 0, endMs }],
      }).expect(200);
    await reportPlayback(13_999);
    await counts(0);
    await reportPlayback(14_000);
    await reportPlayback(14_000);
    await counts(1);
    await counts(1);
    expect((await reportPlayback(14_000)).body).toMatchObject({
      remainingViews: 3,
    });
    for (const student of [first, peer]) {
      const id = await startPlayback(study, video.id, student.cookie);
      clock.advanceMs(7000);
      await update(study, video.id, student.cookie, id, {
        segments: [{ startMs: 0, endMs: 14_000 }],
        stop: true,
      }).expect(200);
    }
    await counts(3);
  });

  it('counts 70% once per viewing across concurrent reports, retries and replacement', async () => {
    const { lecture, video, study } = await courseWithStudyItems();
    const owner = await fundedStudent();
    await buy(owner, lecture.id).expect(200);
    const start = () => startPlayback(study, video.id, owner.cookie);
    const report = (
      session: string,
      startMs: number,
      endMs: number,
      stop = false,
    ) =>
      update(study, video.id, owner.cookie, session, {
        segments: [{ startMs, endMs }],
        stop,
      });
    const id = await start();
    clock.advanceMs(10_000);
    expect((await report(id, 0, 13_999).expect(200)).body).toMatchObject({
      watchedPercent: 69,
      viewLimit: 4,
      remainingViews: 4,
    });
    const resumed = await start();
    clock.advanceMs(5000);
    await report(id, 13_999, 20_000).expect(409);
    const results = await Promise.all(
      [1, 2].map(() => report(resumed, 19_999, 20_000).expect(200)),
    );
    for (const result of results)
      expect(result.body).toMatchObject({
        watchedPercent: 70,
        remainingViews: 3,
      });
    expect(
      (await report(resumed, 13_999, 20_000, true).expect(200)).body,
    ).toMatchObject({
      watchedPercent: 100,
      remainingViews: 3,
    });
    const replay = await start();
    await report(replay, 0, 14_000).expect(400);
    clock.advanceMs(7000);
    await report(replay, 0, 14_000, true).expect(200);
    expect(
      (await http().get(study).set('Cookie', owner.cookie).expect(200)).body,
    ).toMatchObject({
      items: [
        { watchedPercent: 100, viewLimit: 4, remainingViews: 2 },
        { type: 'ATTACHMENT' },
      ],
    });
  });

  it('lets the fourth viewing finish but denies new starts on either device only for that Video', async () => {
    const { lecture, video, study, free, coursePath } =
      await courseWithStudyItems();
    const other = await addVideo(lecture.id, 3);
    const preview = await addVideo(free.id, 1);
    const owner = await fundedStudent();
    await buy(owner, lecture.id).expect(200);
    const second = await client.signIn('student');
    let id = '';
    for (const remainingViews of [3, 2, 1, 0]) {
      id = await startPlayback(study, video.id, owner.cookie);
      clock.advanceMs(7000);
      const result = await update(study, video.id, owner.cookie, id, {
        segments: [{ startMs: 0, endMs: 14_000 }],
      }).expect(200);
      expect(result.body).toMatchObject({ remainingViews });
    }
    for (const cookie of [owner.cookie, second]) {
      const denial = await playback(study, video.id, cookie).expect(403);
      expect(denial.body).toMatchObject({ code: 'VIEW_LIMIT_REACHED' });
      expect(denial.text).not.toContain('embedUrl');
    }
    clock.advanceMs(3000);
    const finish = await update(study, video.id, owner.cookie, id, {
      segments: [{ startMs: 14_000, endMs: 20_000 }],
      stop: true,
    }).expect(200);
    expect(finish.body).toMatchObject({
      watchedPercent: 100,
      remainingViews: 0,
    });
    await playback(study, video.id, second).expect(403);
    expect(
      (await playback(study, other.video.id, second).expect(200)).body,
    ).toMatchObject({ remainingViews: 4 });
    await playback(
      coursePath + '/lectures/' + free.id,
      preview.video.id,
      second,
    ).expect(200);
  });

  it('reports only the selected Student’s saved viewing and Lecture completion to the Teacher', async () => {
    const { lecture, video, study, courseId, cookie } =
      await courseWithStudyItems();
    const student = await fundedStudent();
    await buy(student, lecture.id).expect(200);
    const other = await fundedStudent('other', '01112345678');
    await buy(other, lecture.id).expect(200);
    const check = async (
      watchedPercent: number,
      completed: boolean,
      started = true,
    ) => {
      await client
        .teacherReport(cookie, courseId, student.profileId)
        .expect('Cache-Control', 'private, no-store')
        .expect(200, {
          studentName: 'يوسف خالد',
          courseTitle: 'الفيزياء',
          packageName: null,
          lectures: [
            {
              id: lecture.id,
              sectionTitle: 'الحركة',
              title: lecture.title,
              completed,
              videos: [
                { id: video.id, title: video.title, watchedPercent, started },
              ],
              quizzes: [],
            },
          ],
        });
    };
    for (const viewer of [other, student]) {
      if (viewer === student) await check(0, false, false);
      const session = await startPlayback(study, video.id, viewer.cookie);
      clock.advanceMs(19_000);
      if (viewer === student) {
        await update(study, video.id, viewer.cookie, session, {
          segments: [{ startMs: 0, endMs: 150 }],
        }).expect(200);
        await check(0, false);
      }
      await update(study, video.id, viewer.cookie, session, {
        segments: [{ startMs: 0, endMs: 5000 }],
      }).expect(200);
      if (viewer === student) await check(25, false);
      await update(study, video.id, viewer.cookie, session, {
        segments: [{ startMs: 5000, endMs: 19000 }],
        stop: true,
      }).expect(200);
    }
    await check(95, true);
  });

  it('saves only unique watched intervals across retries, seeks, stops and devices', async () => {
    const { lecture, video, study } = await courseWithStudyItems();
    const owner = await fundedStudent();
    await buy(owner, lecture.id).expect(200);
    const id = await startPlayback(study, video.id, owner.cookie);
    const second = await client.signIn('student');
    const report = (startMs: number, endMs: number, stop = false) =>
      update(study, video.id, owner.cookie, id, {
        segments: [{ startMs, endMs }],
        stop,
      });
    const check = async (watchedPercent: number, completed = false) => {
      const read = await http().get(study).set('Cookie', second).expect(200);
      expect(read.body).toMatchObject({
        completed,
        items: [{ id: video.id, watchedPercent }, { type: 'ATTACHMENT' }],
      });
    };
    await report(0, 20_000).expect(400);
    await check(0);
    clock.advanceMs(5_000);
    await report(0, 5000).expect(200);
    await check(25);
    await report(0, 5000).expect(200);
    await report(3000, 6000).expect(200);
    await report(18000, 20000).expect(200);
    await report(0, 1000, true).expect(200);
    await check(40);
    const resumed = await startPlayback(study, video.id, second);
    clock.advanceMs(12_000);
    await report(6000, 18000).expect(409);
    await check(40);
    await update(study, video.id, second, resumed, {
      segments: [{ startMs: 6000, endMs: 18000 }],
    }).expect(200);
    await check(100, true);
  });

  it('rechecks the Quiz Gate for PDFs and Video starts and renewals while previews stay public', async () => {
    const { lecture, study, path, free, pdf, video } =
      await courseWithStudyItems();
    const owner = await fundedStudent();
    await buy(owner, lecture.id).expect(200);
    const session = await startPlayback(study, video.id, owner.cookie);
    const preview = await addVideo(free.id, 1);
    await prisma.lecture.update({
      where: { id: lecture.id },
      data: { sortOrder: 3 },
    });
    const source = await prisma.lecture.create({
      data: {
        sectionId: lecture.sectionId,
        title: 'تمهيد',
        sortOrder: 1,
        pricePiasters: 3005,
      },
    });
    await prisma.lectureItem.create({
      data: {
        lectureId: source.id,
        title: 'اختبار',
        sortOrder: 1,
        type: 'QUIZ',
        quiz: { create: { gateLectureId: source.id } },
      },
    });
    await http()
      .post(
        path.replace(lecture.id, free.id) +
          '/items/' +
          preview.video.id +
          '/video/playback',
      )
      .expect(200);
    const uppercase = study.replace(lecture.id, lecture.id.toUpperCase());
    await http()
      .get(uppercase + '/items/' + pdf.id + '/attachment')
      .set('Cookie', owner.cookie)
      .expect(403);
    await playback(study, video.id, owner.cookie).expect(403);
    await update(study, video.id, owner.cookie, session).expect(403);
  });

  it('requires coverage of every Video and keeps Quiz pass status independent of viewing', async () => {
    const { lecture, video, study, free, path } = await courseWithStudyItems();
    const owner = await fundedStudent();
    await buy(owner, lecture.id).expect(200);
    const next = await addVideo(lecture.id, 3);
    const preview = await addVideo(free.id, 1);
    const id = await startPlayback(study, video.id, owner.cookie);
    await http()
      .post(
        path.replace(lecture.id, free.id) +
          '/items/' +
          preview.video.id +
          '/video/playback',
      )
      .expect(200);
    clock.advanceMs(19_000);
    const save = (startMs: number, endMs: number) =>
      update(study, video.id, owner.cookie, id, {
        segments: [{ startMs, endMs }],
      }).expect(200);
    await Promise.all([save(0, 10_000), save(10_000, 19_000), save(0, 10_000)]);
    const read = () =>
      http().get(study).set('Cookie', owner.cookie).expect(200);
    expect((await read()).body).toMatchObject({
      completed: false,
      quizPassed: false,
      items: [
        { watchedPercent: 95 },
        { type: 'ATTACHMENT' },
        { watchedPercent: 0 },
      ],
    });
    // Quiz attempts are a separate feature. Seed the result at its storage boundary.
    await prisma.lectureProgress.create({
      data: { studentId: owner.id, lectureId: lecture.id, quizPassed: true },
    });
    const second = await startPlayback(study, next.video.id, owner.cookie);
    clock.advanceMs(20_000);
    await update(study, next.video.id, owner.cookie, second, {
      segments: [{ startMs: 0, endMs: 20_000 }],
      stop: true,
    }).expect(200);
    expect((await read()).body).toMatchObject({
      completed: true,
      quizPassed: true,
      items: [
        { watchedPercent: 95 },
        { type: 'ATTACHMENT' },
        { watchedPercent: 100 },
      ],
    });
    await prisma.lectureProgress.updateMany({ data: { quizPassed: false } });
    expect((await read()).body).toMatchObject({
      completed: true,
      quizPassed: false,
    });
  });

  it('refuses forged progress and isolates paid Lecture, Video and Student records', async () => {
    const { lecture, video, study } = await courseWithStudyItems();
    const owner = await fundedStudent();
    const other = await fundedStudent('other', '01112345678');
    const different = await prisma.lecture.create({
      data: {
        sectionId: lecture.sectionId,
        title: 'العجلة',
        sortOrder: 3,
        pricePiasters: 3005,
      },
    });
    const another = await addVideo(different.id, 1);
    const anotherStudy = study.replace(lecture.id, different.id);
    await buy(owner, lecture.id).expect(200);
    await buy(owner, different.id).expect(200);
    await buy(other, lecture.id).expect(200);
    const id = await startPlayback(study, video.id, owner.cookie);
    clock.advanceMs(10_000);
    const change = { segments: [{ startMs: 0, endMs: 10_000 }] };
    await update(study, video.id, other.cookie, id, change).expect(409);
    await update(
      anotherStudy,
      another.video.id,
      owner.cookie,
      id,
      change,
    ).expect(409);
    const submit = (body: object) =>
      update(study, video.id, owner.cookie, id, body);
    await submit({ watchedPercent: 100 }).expect(400);
    await submit({ segments: [{ startMs: 0, endMs: 30_000 }] }).expect(400);
    await submit(change).set('Origin', 'https://untrusted.example').expect(403);
    await submit(change).expect(200);
    for (const [url, cookie] of [
      [study, other.cookie],
      [anotherStudy, owner.cookie],
    ]) {
      const result = await http().get(url).set('Cookie', cookie).expect(200);
      expect((result.body as { items: unknown[] }).items[0]).toMatchObject({
        watchedPercent: 0,
      });
    }
    await prisma.entitlement.updateMany({ data: { revokedAt: clock.now() } });
    await submit(change).expect(404);
  });

  it.each([true, false])(
    'honors the last view when duration arrives after playback stops (direct request: %s)',
    async (direct) => {
      const teacher = await courseWithStudyItems();
      const { lecture, video, study, bunnyVideoId } = teacher;
      await setLimit(teacher, 1).expect(200);
      const owner = await fundedStudent();
      await buy(owner, lecture.id).expect(200);
      const id = await startPlayback(study, video.id, owner.cookie);
      await prisma.video.update({
        where: { lectureItemId: video.id },
        data: { durationSeconds: null },
      });
      clock.advanceMs(14_000);
      await update(study, video.id, owner.cookie, id, {
        segments: [{ startMs: 0, endMs: 14_000 }],
        stop: true,
      }).expect(200);
      stream.setVideoState(bunnyVideoId, {
        durationSeconds: 20,
        phase: 'FINISHED',
        drmReady: true,
        transcodingComplete: true,
      });
      if (direct) await playback(study, video.id, owner.cookie).expect(403);
      const read = await http()
        .get(study)
        .set('Cookie', owner.cookie)
        .expect(200);
      expect(read.body).toMatchObject({
        items: [
          { watchedPercent: 70, remainingViews: 0 },
          { type: 'ATTACHMENT' },
        ],
      });
      await getViewCounts(teacher.courseId, lecture.id)
        .set('Cookie', teacher.cookie)
        .expect(200, [{ id: video.id, title: video.title, viewCount: 1 }]);
      await playback(study, video.id, owner.cookie).expect(403);
      await setLimit(teacher, 2).expect(200);
      const next = await startPlayback(study, video.id, owner.cookie);
      clock.advanceMs(14_000);
      const saved = await update(study, video.id, owner.cookie, next, {
        segments: [{ startMs: 0, endMs: 14_000 }],
      }).expect(200);
      expect(saved.body).toMatchObject({ remainingViews: 0 });
    },
  );

  it('keeps renewal working when Bunny has not supplied a duration or rounded it down', async () => {
    const { lecture, video, study, bunnyVideoId } =
      await courseWithStudyItems();
    const owner = await fundedStudent();
    await buy(owner, lecture.id).expect(200);
    const id = await startPlayback(study, video.id, owner.cookie);
    clock.advanceMs(21_000);
    const submit = (startMs: number, endMs: number) =>
      update(study, video.id, owner.cookie, id, {
        segments: [{ startMs, endMs }],
      }).expect(200);
    await prisma.video.update({
      where: { lectureItemId: video.id },
      data: { durationSeconds: null },
    });
    expect((await submit(0, 5_000)).body).toMatchObject({ watchedPercent: 0 });
    stream.setVideoState(bunnyVideoId, {
      durationSeconds: 20,
      phase: 'FINISHED',
      drmReady: true,
      transcodingComplete: true,
    });
    const restored = await http()
      .get(study)
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(restored.body).toMatchObject({
      items: [{ watchedPercent: 25 }, { type: 'ATTACHMENT' }],
    });
    expect((await submit(5_000, 20_200)).body).toMatchObject({
      watchedPercent: 100,
    });
  });

  it('signs only the selected paid Video and returns the Verified Phone only for playback', async () => {
    const { lecture, video, study, bunnyVideoId, coursePath, path } =
      await courseWithStudyItems();
    const owner = await fundedStudent();
    await buy(owner, lecture.id).expect(200);
    const play = () => playback(study, video.id, owner.cookie);
    const response = await play().expect(200);
    expect(response.headers['cache-control']).toContain('private, no-store');
    const { embedUrl, expiresAt, sessionId } = response.body as {
      sessionId: string;
      embedUrl: string;
      expiresAt: string;
    };
    expect(response.body).toEqual({
      watchedPercent: 0,
      viewLimit: 4,
      remainingViews: 4,
      sessionId,
      embedUrl,
      expiresAt,
      validForMs: Date.parse(expiresAt) - start.getTime(),
      drmEnabled: true,
      verifiedPhone: '+201012345678',
    });
    expect(embedUrl).not.toContain('1012345678');
    expect(stream.verifyPlaybackUrl(embedUrl, bunnyVideoId, clock.now())).toBe(
      true,
    );
    expect(Date.parse(expiresAt) - start.getTime()).toBeLessThanOrEqual(
      300_000,
    );
    for (const route of [coursePath, path, study]) {
      const result = await http()
        .get(route)
        .set('Cookie', owner.cookie)
        .expect(200);
      expect(result.text).not.toMatch(
        /1012345678|verifiedPhone|token=|bunnyVideoId/,
      );
      expect(result.text).not.toContain(bunnyVideoId);
    }
    clock.advanceMs(Date.parse(expiresAt) - start.getTime());
    expect(stream.verifyPlaybackUrl(embedUrl, bunnyVideoId, clock.now())).toBe(
      false,
    );
    const renewed = await play().expect(200);
    expect(
      stream.verifyPlaybackUrl(
        (renewed.body as { embedUrl: string }).embedUrl,
        bunnyVideoId,
        clock.now(),
      ),
    ).toBe(true);
  });

  it('rejects direct requests outside the paid path and explains lost Video readiness only to an entitled Student', async () => {
    const { lecture, study, pdf, video, courseId, free, cookie } =
      await courseWithStudyItems();
    const owner = await fundedStudent();
    const other = await client.student('other', '01112345678');
    const path = study + '/items/' + video.id + '/video/playback';
    const play = (url = path, session = owner.cookie) =>
      http().post(url).set('Cookie', session);
    await http().post(path).expect(401);
    await play(path, cookie).expect(403);
    await play().expect(404);
    await buy(owner, lecture.id).expect(200);
    await play().expect(200);
    await play(path.replace(courseId, free.id)).expect(404);
    await play(path.replace(lecture.id, free.id)).expect(404);
    await play(path.replace(video.id, pdf.id)).expect(404);
    await play(path.replace(video.id, 'invalid')).expect(400);
    await http().post(path.replace('/student', '')).expect(404);
    await prisma.video.update({
      where: { lectureItemId: video.id },
      data: { status: 'PROCESSING', drmReady: false },
    });
    await play(path, other.cookie).expect(404);
    await play().expect(409);
  });

  it('rechecks the Verified Phone, publication and revocation on every playback renewal', async () => {
    const { lecture, study, video, courseId } = await courseWithStudyItems();
    const owner = await fundedStudent();
    await buy(owner, lecture.id).expect(200);
    const id = await startPlayback(study, video.id, owner.cookie);
    const play = () => update(study, video.id, owner.cookie, id);
    await play().expect(200);
    const profile = { userId: owner.id };
    await prisma.studentProfile.update({
      where: profile,
      data: { phone: '01112345678' },
    });
    await play()
      .expect(403)
      .expect(({ body }) => {
        expect(body).toMatchObject({ code: 'VERIFIED_PHONE_REQUIRED' });
      });
    await prisma.studentProfile.update({
      where: profile,
      data: { phone: '01012345678' },
    });
    await prisma.course.update({
      where: { id: courseId },
      data: { status: 'UNPUBLISHED' },
    });
    await play().expect(404);
    await prisma.course.update({
      where: { id: courseId },
      data: { status: 'PUBLISHED' },
    });
    await prisma.lecture.update({
      where: { id: lecture.id },
      data: { isPublished: false },
    });
    await play().expect(404);
    await prisma.lecture.update({
      where: { id: lecture.id },
      data: { isPublished: true },
    });
    await play().expect(200);
    await prisma.entitlement.updateMany({ data: { revokedAt: clock.now() } });
    await play().expect(404);
  });

  it('caps playback at the last full Bunny second of Package access and refuses expired renewals', async () => {
    const teacher = await courseWithStudyItems();
    const owner = await fundedStudent();
    await redeem(owner.cookie, await issueCode(teacher, true)).expect(201);
    await prisma.entitlement.updateMany({
      data: { expiresAt: new Date('2026-12-19T21:59:15.500Z') },
    });
    const play = () => playback(teacher.study, teacher.video.id, owner.cookie);
    const result = await play().expect(200);
    expect(result.body).toMatchObject({
      expiresAt: '2026-12-19T21:59:15.000Z',
      validForMs: 15_000,
    });
    clock.advanceMs(15_000);
    await play().expect(404);
    clock.advanceMs(500);
    await play().expect(404);
  });

  it('signs only the requested ready PDF, rechecking the path, access and moderation each time', async () => {
    const { study, lecture, pdf, video, bytes, courseId, free } =
      await courseWithStudyItems();
    const owner = await fundedStudent();
    const other = await client.student('other', '01112345678');
    await buy(owner, lecture.id).expect(200);
    const path = study + '/items/' + pdf.id + '/attachment';
    const download = (url = path, cookie = owner.cookie) =>
      http().get(url).set('Cookie', cookie);
    const signed = await download().expect(200);
    expect(signed.headers['cache-control']).toContain('no-store');
    const { url, expiresAt } = signed.body as {
      url: string;
      expiresAt: string;
    };
    expect(signed.body).toEqual({ url, expiresAt });
    expect(bunny.requestCdnUrl(url, clock.now()).body).toEqual(bytes);
    expect(Date.parse(expiresAt) - start.getTime()).toBeLessThanOrEqual(
      300_000,
    );
    expect(bunny.requestCdnUrl(url, new Date(expiresAt)).status).toBe(403);
    await http().get(path).expect(401);
    await download(path, other.cookie).expect(404);
    await download(path.replace(pdf.id, video.id)).expect(404);
    await download(path.replace(pdf.id, 'invalid')).expect(400);
    await download(path.replace(lecture.id, free.id)).expect(404);
    await download(path.replace(courseId, free.id)).expect(404);
    await prisma.course.update({
      where: { id: courseId },
      data: { status: 'UNPUBLISHED' },
    });
    await download(study).expect(404);
    await download().expect(404);
    await prisma.course.update({
      where: { id: courseId },
      data: { status: 'PUBLISHED' },
    });
    await prisma.lecture.update({
      where: { id: lecture.id },
      data: { isPublished: false },
    });
    await download(study).expect(404);
    await download().expect(404);
    await prisma.lecture.update({
      where: { id: lecture.id },
      data: { isPublished: true },
    });
    await prisma.attachment.update({
      where: { lectureItemId: pdf.id },
      data: { status: 'UPLOADING', uploadedAt: null },
    });
    await download().expect(404);
    expect((await download(study).expect(200)).text).not.toContain('notes.pdf');
  });

  async function issueCode(
    teacher: Awaited<ReturnType<typeof courseWithStudyItems>>,
    packageCode = false,
    expiresOn = rechargeDateInCairo(clock.now()),
  ) {
    await app.get(LedgerService).post('أرباح', [
      { kind: 'PAYMOB_CLEARING', amountPiasters: asPiasters(-1000) },
      {
        kind: 'TEACHER_AVAILABLE',
        userId: teacher.id,
        amountPiasters: asPiasters(1000),
      },
    ]);
    const response = await requestBatch(teacher, packageCode, expiresOn).expect(
      201,
    );
    return contentCodeBatchSchema.parse(response.body).codes[0].code;
  }

  function requestBatch(
    teacher: Awaited<ReturnType<typeof courseWithStudyItems>>,
    packageCode: boolean,
    expiresOn = rechargeDateInCairo(clock.now()),
  ) {
    return http()
      .post('/teacher/content-code-batches')
      .set('Cookie', teacher.cookie)
      .send({
        requestId: randomUUID(),
        targetType: packageCode ? 'PACKAGE' : 'LECTURE',
        targetId: packageCode ? teacher.coursePackage.id : teacher.lecture.id,
        quantity: 1,
        pricePiasters: packageCode ? 4005 : 3005,
        commissionRateBps: 1000,
        expiresOn,
      });
  }

  const redeem = (cookie: string, code: string) =>
    http()
      .post('/student/content-codes/redeem')
      .set('Cookie', cookie)
      .send({ code });

  it('shares one count between a Wallet Purchase and live Package access by Content Code', async () => {
    const teacher = await courseWithStudyItems();
    const { lecture, free, video, study, coursePackage, coursePath } = teacher;
    const owner = await fundedStudent();
    const edit = (lectureIds: string[]) =>
      http()
        .put('/teacher' + coursePath + '/packages/' + coursePackage.id)
        .set('Cookie', teacher.cookie)
        .send({ name: coursePackage.name, pricePiasters: 4005, lectureIds })
        .expect(200);
    await edit([free.id]);
    await addVideo(free.id, 1);
    await setLimit(teacher, 1).expect(200);
    await setLimit(teacher, 2, 'PACKAGE').expect(200);
    await redeem(owner.cookie, await issueCode(teacher, true)).expect(201);
    const preview = await http()
      .get(study.replace(lecture.id, free.id))
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(preview.text).not.toMatch(/remainingViews|viewLimit/);
    await buy(owner, lecture.id).expect(200);
    const watch = async () => {
      const id = await startPlayback(study, video.id, owner.cookie);
      clock.advanceMs(7000);
      return update(study, video.id, owner.cookie, id, {
        segments: [{ startMs: 0, endMs: 14_000 }],
        stop: true,
      }).expect(200);
    };
    expect((await watch()).body).toMatchObject({
      viewLimit: 1,
      remainingViews: 0,
    });
    await playback(study, video.id, owner.cookie).expect(403);
    await edit([free.id, lecture.id]);
    const read = () =>
      http().get(study).set('Cookie', owner.cookie).expect(200);
    expect((await read()).body).toMatchObject({
      items: [{ viewLimit: 2, remainingViews: 1 }, { type: 'ATTACHMENT' }],
    });
    await prisma.entitlement.updateMany({
      where: { lectureId: lecture.id },
      data: { revokedAt: clock.now() },
    });
    await setLimit(teacher, 5).expect(200);
    expect((await watch()).body).toMatchObject({
      viewLimit: 2,
      remainingViews: 0,
    });
    await playback(study, video.id, owner.cookie).expect(403);
  });

  it('uses the longest current route and never signs past its expiry, including a later Package addition', async () => {
    const teacher = await courseWithStudyItems();
    const { lecture, free, study, pdf, coursePackage, courseId } = teacher;
    const owner = await fundedStudent();
    const edit = (lectureIds: string[]) =>
      http()
        .put('/teacher/courses/' + courseId + '/packages/' + coursePackage.id)
        .set('Cookie', teacher.cookie)
        .send({ name: coursePackage.name, pricePiasters: 4005, lectureIds })
        .expect(200);
    await edit([free.id]);
    await redeem(owner.cookie, await issueCode(teacher, true)).expect(201);
    const read = (path = study) => http().get(path).set('Cookie', owner.cookie);
    const download = () => read(study + '/items/' + pdf.id + '/attachment');
    await read().expect(404);
    await buy(owner, lecture.id).expect(200);
    await edit([free.id, lecture.id]);
    await prisma.entitlement.updateMany({
      where: { lectureId: lecture.id },
      data: { revokedAt: clock.now(), supersededAt: clock.now() },
    });
    const boundary = new Date('2026-12-19T22:00:00Z');
    await prisma.entitlement.updateMany({
      where: { packageId: coursePackage.id },
      data: { expiresAt: boundary },
    });
    await read().expect(200);
    const signed = await download().expect(200);
    expect(signed.body).toMatchObject({ expiresAt: boundary.toISOString() });
    clock.advanceMs(60_000);
    expect(
      bunny.requestCdnUrl((signed.body as { url: string }).url, clock.now())
        .status,
    ).toBe(403);
    await read().expect(404);
    await download().expect(404);
  });

  if (process.env.STUDY_BROWSER === '1') {
    function accessCookie(cookie: string) {
      return {
        name: 'ma3afer_access',
        value: cookie.slice('ma3afer_access='.length),
        url: 'http://localhost:3001',
      };
    }

    async function openBrowser(cookie: string) {
      const { chromium } = await import('playwright-core');
      const browser = await chromium.launch({ channel: 'chrome' });
      const context = await browser.newContext({
        viewport: { width: 375, height: 812 },
      });
      context.setDefaultTimeout(10000);
      await context.addCookies([accessCookie(cookie)]);
      await context.clock.install({ time: start });
      return { browser, context };
    }

    it('reloads content limits in the Arabic Admin Panel and updates an open Teacher editor on rejection', async () => {
      const teacher = await courseWithStudyItems();
      const { browser, context } = await openBrowser(teacher.cookie);
      try {
        const editor = await context.newPage();
        await editor.goto('http://localhost:3001/teacher' + teacher.coursePath);
        const views = editor.getByLabel('الحد الأقصى للمشاهدات لكل فيديو');
        const date = editor.getByLabel('آخر يوم للوصول');
        await views.fill('3');
        await date.fill('2027-05-01');

        const admin = await browser.newContext({
          viewport: { width: 375, height: 812 },
        });
        await admin.addCookies([accessCookie(await signInAdmin())]);
        const page = await admin.newPage();
        page.setDefaultTimeout(10000);
        await page.goto('http://localhost:3001/admin/content-limits');
        await page
          .getByRole('tab', { name: 'حدود السعر والوصول', selected: true })
          .waitFor();
        expect(await page.locator('html').getAttribute('dir')).toBe('rtl');
        const price = page.getByLabel('الحد الأدنى للسعر بالجنيه');
        expect(await price.inputValue()).toBe('10');
        await price.fill('٤٠٫٠٦');
        await page.getByLabel('عدد الأيام قبل نهاية العام الدراسي').fill('10');
        await page.getByLabel('عدد الأيام بعد نهاية العام الدراسي').fill('2');
        await page.getByLabel('الحد الأدنى للمشاهدات').fill('5');
        const maximum = page.getByLabel('الحد الأقصى للمشاهدات');
        await maximum.fill('3');
        const save = page.getByRole('button', { name: 'حفظ الحدود' });
        await save.click();
        await page
          .getByText('يجب ألا يقل الحد الأقصى عن الحد الأدنى.')
          .waitFor();
        await maximum.fill('6');
        await save.click();
        await page.getByText('تم حفظ الحدود.').waitFor();
        await page.reload();
        expect(await price.inputValue()).toBe('40.06');
        expect(await maximum.inputValue()).toBe('6');
        await editor.getByRole('button', { name: 'حفظ عدد المشاهدات' }).click();
        await editor
          .locator('input[name="viewLimit"][min="5"][max="6"]')
          .waitFor();
        expect(await views.inputValue()).toBe('3');
        expect(await date.inputValue()).toBe('2027-05-01');
        expect(await date.getAttribute('min')).toBe('2027-06-20');
        expect(await date.getAttribute('max')).toBe('2027-07-02');
        await views.fill('5');
        await editor.getByRole('button', { name: 'حفظ عدد المشاهدات' }).click();
        await editor.getByText('تم حفظ عدد المشاهدات.').waitFor();

        await maximum.fill('8');
        await save.click();
        await page.getByText('تم حفظ الحدود.').waitFor();
        await views.fill('8');
        await editor.getByRole('button', { name: 'حفظ عدد المشاهدات' }).click();
        await editor.getByText('تم حفظ عدد المشاهدات.').waitFor();
        await editor.locator('input[name="viewLimit"][max="8"]').waitFor();
        await editor.reload();
        expect(await views.inputValue()).toBe('8');
      } finally {
        await browser.close();
      }
    }, 60000);

    it('counts a fake player viewing at 70% for the Teacher and keeps the final embed until closed', async () => {
      const teacher = await courseWithStudyItems();
      const owner = await fundedStudent();
      await setLimit(teacher, 1).expect(200);
      await buy(owner, teacher.lecture.id).expect(200);
      const { browser, context } = await openBrowser(owner.cookie);
      try {
        const page = await context.newPage();
        await page.route(stream.embedBaseUrl + '/**', (route) =>
          route.fulfill({
            contentType: 'text/html',
            body: `<script>
              const send = (event, seconds) => parent.postMessage({
                context: 'player.js', event, value: { seconds }
              }, 'http://localhost:3001');
              addEventListener('message', e => {
                if (JSON.parse(e.data).value !== 'timeupdate') return;
                send('play');
                send('timeupdate', 0);
                let seconds = 0;
                const timer = setInterval(() => {
                  send('timeupdate', ++seconds);
                  if (seconds === 14) {
                    clearInterval(timer);
                    setTimeout(() => { send('timeupdate', seconds); send('pause'); }, 300);
                  }
                }, 600);
              });
              send('ready');
            </script>`,
          }),
        );
        await page.goto('http://localhost:3001' + teacher.study);
        const play = page.getByRole('button', { name: 'تشغيل الفيديو الشرح' });
        await play.click();
        await page.getByTitle('الشرح').waitFor();
        clock.advanceMs(15_000);
        await page.getByText('المشاهدات المتبقية 1 من 1').waitFor();
        await page.getByText('شاهدت 70٪').waitFor({ timeout: 18_000 });
        await page.getByText('المشاهدات المتبقية 0 من 1').waitFor();
        expect(await page.getByTitle('الشرح').isVisible()).toBe(true);
        await page.getByRole('button', { name: 'إغلاق الفيديو الشرح' }).click();
        await page.reload();
        await play.waitFor();
        expect(await play.isDisabled()).toBe(true);

        await addVideo(teacher.lecture.id, 3, 'المراجعة');
        await context.addCookies([accessCookie(teacher.cookie)]);
        await page.goto('http://localhost:3001/teacher' + teacher.coursePath);
        await page
          .getByRole('button', { name: /مشاهدات الفيديوهات.*السرعة/ })
          .click();
        const report = page.getByRole('table', { name: 'مشاهدات الفيديوهات' });
        await report.getByRole('row', { name: 'الشرح 1' }).waitFor();
        await report.getByRole('row', { name: 'المراجعة 0' }).waitFor();
        expect(
          await report.evaluate((table) => getComputedStyle(table).direction),
        ).toBe('rtl');
        await page
          .getByRole('button', { name: /مشاهدات الفيديوهات.*مقدمة/ })
          .click();
        await page.getByText('لا توجد فيديوهات في هذه المحاضرة.').waitFor();
        expect(await report.count()).toBe(0);
      } finally {
        await browser.close();
      }
    }, 60000);

    it('hands the paid player to another device and reloads progress without crediting a seek', async () => {
      const { lecture, study, cookie, video, courseId } =
        await courseWithStudyItems();
      const owner = await fundedStudent();
      await buy(owner, lecture.id).expect(200);
      const first = await openBrowser(owner.cookie);
      const second = await openBrowser(await client.signIn('student'));
      const url = 'http://localhost:3001' + study;
      const play = 'تشغيل الفيديو الشرح';
      try {
        for (const { context } of [first, second]) {
          await context.route(stream.embedBaseUrl + '/**', (route) =>
            route.fulfill({
              contentType: 'text/html',
              body: `<script>
              const send = (event,value) => parent.postMessage(JSON.stringify({context:'player.js',event,value}),'http://localhost:3001');
              addEventListener('message', e=>{
                const message=JSON.parse(e.data);
                if(message.method!=='addEventListener'||message.value!=='timeupdate') return;
                send('play');
                send('timeupdate',{seconds:0});
                let elapsed=0;
                const timer=setInterval(()=>{
                  elapsed++;
                  send('timeupdate',{seconds:elapsed<=4?elapsed:11});
                  if(elapsed===4)setTimeout(()=>{send('seeked');send('timeupdate',{seconds:10});},250);
                  if(elapsed===5){clearInterval(timer);send('pause');}
                },1000);
              });
              send('ready',{src:location.href});
            </script>`,
            }),
          );
        }
        const firstPage = await first.context.newPage();
        await firstPage.goto(url);
        await firstPage.getByRole('button', { name: play }).click();
        await firstPage.getByTitle('الشرح').waitFor();
        clock.advanceMs(10_000);
        await firstPage.getByText('شاهدت 25٪').waitFor({ timeout: 16000 });
        const secondPage = await second.context.newPage();
        await secondPage.goto(url);
        await secondPage.getByText('شاهدت 25٪').waitFor();
        await secondPage.getByRole('button', { name: play }).click();
        await secondPage.getByTitle('الشرح').waitFor();
        clock.advanceMs(10_000);
        await getViewCounts(courseId, lecture.id)
          .set('Cookie', cookie)
          .expect(200, [{ id: video.id, title: video.title, viewCount: 0 }]);
        await first.context.clock.fastForward(5100);
        await firstPage.getByText(/جهاز آخر أو علامة تبويب أخرى/).waitFor();
        expect(await firstPage.getByTitle('الشرح').count()).toBe(0);
        await second.context.clock.fastForward(5100);
        await secondPage.reload();
        await secondPage.getByText('شاهدت 25٪').waitFor();
      } finally {
        await Promise.all([first.browser.close(), second.browser.close()]);
      }
    }, 60000);

    it('moves the Verified Phone watermark inside the paid player and its fullscreen view', async () => {
      const { lecture, study, bunnyVideoId } = await courseWithStudyItems();
      const owner = await fundedStudent();
      await buy(owner, lecture.id).expect(200);
      const { browser, context } = await openBrowser(owner.cookie);
      try {
        const page = await context.newPage();
        await page.route(stream.embedBaseUrl + '/**', (route) =>
          route.fulfill({
            contentType: 'text/html',
            body: '<video controls></video>',
          }),
        );
        await page.goto('http://localhost:3001' + study);
        const play = page.getByRole('button', { name: 'تشغيل الفيديو الشرح' });
        await play.waitFor();
        const phone = page.getByText('+201012345678', { exact: true });
        expect(await phone.count()).toBe(0);
        await play.click();
        const player = page.getByTitle('الشرح');
        await player.waitFor();
        expect(
          stream.verifyPlaybackUrl(
            (await player.getAttribute('src'))!,
            bunnyVideoId,
            clock.now(),
          ),
        ).toBe(true);
        expect(await player.getAttribute('allow')).toContain(
          "fullscreen 'none'",
        );
        const position = async () => {
          const frame = (await player.boundingBox())!;
          const mark = (await phone.boundingBox())!;
          expect(mark.x).toBeGreaterThanOrEqual(frame.x);
          expect(mark.y).toBeGreaterThanOrEqual(frame.y);
          expect(mark.x + mark.width).toBeLessThanOrEqual(
            frame.x + frame.width,
          );
          expect(mark.y + mark.height).toBeLessThanOrEqual(
            frame.y + frame.height,
          );
          return mark;
        };
        const opacity = await phone.evaluate((node) =>
          Number(getComputedStyle(node).opacity),
        );
        expect(opacity).toBeGreaterThan(0);
        expect(opacity).toBeLessThan(1);
        const before = await position();
        await context.clock.fastForward(4100);
        expect(await position()).not.toEqual(before);
        await page
          .getByRole('button', { name: 'ملء الشاشة', exact: true })
          .click();
        await page
          .getByRole('button', { name: 'الخروج من ملء الشاشة' })
          .waitFor();
        expect(
          await phone.evaluate((node) =>
            document.fullscreenElement?.contains(node),
          ),
        ).toBe(true);
        expect(
          await player.evaluate((node) =>
            document.fullscreenElement?.contains(node),
          ),
        ).toBe(true);
        const fullscreen = await position();
        await context.clock.fastForward(4100);
        expect(await position()).not.toEqual(fullscreen);
        await page
          .getByRole('button', { name: 'الخروج من ملء الشاشة' })
          .click();
        await page.getByRole('button', { name: 'إغلاق الفيديو الشرح' }).click();
        expect(await phone.count()).toBe(0);
        expect(await player.count()).toBe(0);
      } finally {
        await browser.close();
      }
    }, 60000);

    it('refreshes open study and Wallet tabs when the last Entitlement expires', async () => {
      const teacher = await courseWithStudyItems();
      const owner = await fundedStudent();
      await setExpiry(teacher, '2026-12-19').expect(200);
      await buy(owner, teacher.lecture.id).expect(200);
      const { browser, context } = await openBrowser(owner.cookie);
      try {
        const study = await context.newPage();
        const wallet = await context.newPage();
        await study.goto('http://localhost:3001' + teacher.study);
        await study.getByRole('button', { name: /تحميل PDF/ }).waitFor();
        await wallet.goto('http://localhost:3001/student');
        const access = wallet.getByText('لديك صلاحية الوصول إلى هذه المحاضرة.');
        await access.waitFor();
        clock.advanceMs(60_000);
        await context.clock.fastForward(60_000);
        await study.getByText(/انتهت صلاحية الوصول/).waitFor();
        await access.waitFor({ state: 'hidden' });
        await wallet.getByText('إيصال الشراء').waitFor();
        expect(await study.getByText('مذكرة السرعة').count()).toBe(0);
      } finally {
        await browser.close();
      }
    }, 60000);

    it('saves separate per-Video limits for a Lecture and Package in the Arabic editor', async () => {
      const { cookie, coursePath, coursePackage } =
        await courseWithStudyItems();
      const { browser, context } = await openBrowser(cookie);
      try {
        const page = await context.newPage();
        await page.goto('http://localhost:3001/teacher' + coursePath);
        const limit = page.getByLabel('الحد الأقصى للمشاهدات لكل فيديو');
        const target = page
          .getByRole('region', { name: 'مدة الوصول' })
          .getByRole('combobox');
        const save = async (value: string) => {
          expect(await limit.inputValue()).toBe('4');
          await limit.fill(value);
          await page.getByRole('button', { name: 'حفظ عدد المشاهدات' }).click();
          await page.getByText('تم حفظ عدد المشاهدات.').waitFor();
        };
        await save('2');
        await target.selectOption(coursePackage.id);
        await save('6');
        await page.reload();
        expect(await limit.inputValue()).toBe('2');
        await target.selectOption(coursePackage.id);
        expect(await limit.inputValue()).toBe('6');
      } finally {
        await browser.close();
      }
    }, 60000);

    it('saves both last days in the RTL editor and shows the Student the reviewed dates', async () => {
      const { cookie, coursePath, coursePackage } =
        await courseWithStudyItems();
      const { browser, context } = await openBrowser(cookie);
      try {
        const page = await context.newPage();
        await page.goto('http://localhost:3001/teacher' + coursePath);
        const editor = page.getByRole('region', { name: 'مدة الوصول' });
        const date = editor.getByLabel('آخر يوم للوصول');
        expect(await date.inputValue()).toBe('2027-06-30');
        expect(await date.getAttribute('max')).toBe('2027-06-30');
        const save = async (day: string) => {
          await date.fill(day);
          await editor
            .getByRole('button', { name: 'حفظ تاريخ الانتهاء' })
            .click();
          await editor.getByText('تم حفظ تاريخ الانتهاء.').waitFor();
        };
        await save('2027-01-25');
        await editor.getByRole('combobox').selectOption(coursePackage.id);
        await save('2027-03-15');
        await page.reload();
        expect(await date.inputValue()).toBe('2027-01-25');
        await page.goto('http://localhost:3001' + coursePath);
        for (const day of ['2027-01-25', '2027-03-15']) {
          await page.locator('time[datetime="' + day + '"]').waitFor();
        }
      } finally {
        await browser.close();
      }
    }, 60000);

    it('opens a paid Lecture in Arabic on mobile and downloads directly from Bunny', async () => {
      const { lecture, coursePath, bytes } = await courseWithStudyItems();
      const owner = await fundedStudent();
      await buy(owner, lecture.id).expect(200);
      const { browser, context } = await openBrowser(owner.cookie);
      try {
        const page = await context.newPage();
        await page.route(bunny.cdnBaseUrl + '/**', async (route) => {
          const file = bunny.requestCdnUrl(route.request().url(), clock.now());
          await route.fulfill({
            status: file.status,
            body: file.body,
            contentType: 'application/pdf',
            headers: {
              'Content-Disposition': 'attachment; filename="notes.pdf"',
            },
          });
        });
        await page.goto('http://localhost:3001' + coursePath);
        expect(await page.content()).not.toContain('notes.pdf');
        await page.getByRole('link', { name: 'فتح المحاضرة السرعة' }).click();
        const download = page.getByRole('button', { name: /تحميل PDF/ });
        await download.waitFor();
        expect(await page.locator('html').getAttribute('dir')).toBe('rtl');
        expect(await page.locator('main li').allTextContents()).toEqual([
          expect.stringContaining('الشرح'),
          expect.stringContaining('مذكرة السرعة'),
        ]);
        expect(
          await page.evaluate(() => document.body.scrollWidth <= innerWidth),
        ).toBe(true);
        await page.route('**/items/*/attachment', (route) => route.abort(), {
          times: 1,
        });
        await download.click();
        await page
          .getByRole('listitem')
          .filter({ hasText: 'مذكرة السرعة' })
          .getByRole('alert')
          .waitFor();
        expect(await download.isEnabled()).toBe(true);
        const [file] = await Promise.all([
          page.waitForEvent('download'),
          download.click(),
        ]);
        expect(file.url()).toMatch(/^https:\/\/cdn\.mo3afer\.test\//);
        expect(readFileSync(await file.path())).toEqual(bytes);
        await prisma.entitlement.updateMany({
          data: { revokedAt: clock.now() },
        });
        await download.click();
        await page.getByText(/انتهت صلاحية الوصول/).waitFor();
        expect(await download.count()).toBe(0);
        await page.reload();
        await page.getByText(/انتهت صلاحية الوصول/).waitFor();
      } finally {
        await browser.close();
      }
    }, 60000);
  }

  it('ends default Wallet and Content Code access at July 1 in Cairo and retains receipts and code usage', async () => {
    clock.advanceMs(Date.parse('2027-06-30T20:59:59.999Z') - start.getTime());
    const teacher = await courseWithStudyItems();
    const owner = await fundedStudent();
    const { lecture, coursePackage, study } = teacher;
    const code = await issueCode(teacher);
    const redeemed = await redeem(owner.cookie, code).expect(201);
    const expiresAt = '2027-06-30T21:00:00.000Z';
    expect(redeemed.body).toMatchObject({ expiresAt });
    const purchase = await http()
      .post('/student/package-purchases')
      .set('Cookie', owner.cookie)
      .send({
        packageId: coursePackage.id,
        pricePiasters: 4005,
        expectedUserId: owner.id,
        lectureIds: [lecture.id],
        overlapLectureIds: [lecture.id],
      })
      .expect(200);
    const before = studentWalletSchema.parse(purchase.body);
    expect(before.access).toMatchObject({
      lectureIds: [lecture.id],
      packageIds: [coursePackage.id],
    });
    expect(
      (await http().get(study).set('Cookie', owner.cookie).expect(200)).body,
    ).toMatchObject({ expiresAt });
    clock.advanceMs(1);
    for (const offset of [0, 1]) {
      clock.advanceMs(offset);
      await http().get(study).set('Cookie', owner.cookie).expect(404);
      await client
        .wallet(owner.cookie)
        .expect(200, { activity: before.activity, balancePiasters: 5995 });
    }
    await redeem(owner.cookie, code)
      .expect(409)
      .expect(({ body }) => {
        expect(body).toMatchObject({ code: 'CONTENT_CODE_REDEEMED' });
      });
  });

  const limitsPath = '/admin/content-limits';
  const limits = {
    minPricePiasters: 4006,
    maxEarlyExpiryDays: 10,
    maxLateExpiryDays: 2,
    minViewLimit: 5,
    maxViewLimit: 6,
  };

  async function signInAdmin() {
    const cookie = await client.signIn('admin');
    await promoteUserToAdmin(prisma, 'admin@mo3afer.com');
    return cookie;
  }

  it('saves and reloads content limits together for Admins only', async () => {
    const admin = await signInAdmin();
    const teacher = await publishedCourse(prisma, client);
    const save = (cookie: string, values = limits) =>
      http().put(limitsPath).set('Cookie', cookie).send(values);
    const read = (cookie: string) =>
      http().get(limitsPath).set('Cookie', cookie);
    await http().get(limitsPath).expect(401);
    await read(teacher.cookie).expect(403);
    await save(teacher.cookie).expect(403);
    await read(admin).expect(200, {
      minPricePiasters: 1000,
      maxEarlyExpiryDays: 365,
      maxLateExpiryDays: 0,
      minViewLimit: 1,
      maxViewLimit: 10,
    });
    await save(admin).expect(200, limits);
    for (const invalid of [
      { minPricePiasters: 0 },
      { minPricePiasters: 1.5 },
      { maxEarlyExpiryDays: -1 },
      { maxLateExpiryDays: 3651 },
      { minViewLimit: 0 },
      { maxViewLimit: 4 },
      { commissionRateBps: 1 },
    ]) {
      await save(admin, {
        ...limits,
        minPricePiasters: 1,
        maxEarlyExpiryDays: 0,
        ...invalid,
      }).expect(400);
    }
    await read(admin)
      .expect('Cache-Control', /no-store/)
      .expect(200, limits);
    const boundary = {
      ...limits,
      minPricePiasters: 1,
      maxEarlyExpiryDays: 0,
      maxLateExpiryDays: 3650,
      maxViewLimit: 5,
    };
    await save(admin, boundary).expect(200, boundary);
  });

  it('returns current content limits when a Teacher submits stale Lecture and Package terms', async () => {
    const teacher = await courseWithStudyItems('DRAFT');
    const { cookie, coursePath, lecture, coursePackage, free } = teacher;
    const path = '/teacher' + coursePath;
    const detail = () => http().get(path).set('Cookie', cookie).expect(200);
    expect((await detail()).body).toMatchObject({
      minLecturePricePiasters: 1000,
      viewLimitBounds: { minViewLimit: 1, maxViewLimit: 10 },
      accessExpiryBounds: { maxEarlyExpiryDays: 365, maxLateExpiryDays: 0 },
    });
    await http()
      .put(limitsPath)
      .set('Cookie', await signInAdmin())
      .send(limits)
      .expect(200);
    for (const type of ['LECTURE', 'PACKAGE'] as const) {
      const isPackage = type === 'PACKAGE';
      const price = (pricePiasters: number) =>
        isPackage
          ? http()
              .put(path + '/packages/' + coursePackage.id)
              .set('Cookie', cookie)
              .send({
                name: coursePackage.name,
                pricePiasters,
                lectureIds: [lecture.id],
              })
          : http()
              .patch(
                path +
                  '/sections/' +
                  lecture.sectionId +
                  '/lectures/' +
                  lecture.id,
              )
              .set('Cookie', cookie)
              .send({ pricePiasters });
      expect((await price(4005).expect(400)).body).toMatchObject({
        minPricePiasters: 4006,
      });
      await price(4006).expect(200);
      expect((await setLimit(teacher, 4, type).expect(400)).body).toMatchObject(
        { contentLimits: limits },
      );
      expect(
        (await setExpiry(teacher, '2027-06-19', isPackage).expect(400)).body,
      ).toMatchObject({ contentLimits: limits });
      await setLimit(teacher, isPackage ? 6 : 5, type).expect(200);
      await setExpiry(
        teacher,
        isPackage ? '2027-07-02' : '2027-06-20',
        isPackage,
      ).expect(200);
    }
    expect((await detail()).body).toMatchObject({
      minLecturePricePiasters: 4006,
      viewLimitBounds: { minViewLimit: 5, maxViewLimit: 6 },
      accessExpiryBounds: { maxEarlyExpiryDays: 10, maxLateExpiryDays: 2 },
      sections: [
        {
          lectures: [
            { pricePiasters: 4006, viewLimit: 5, accessEndOffsetDays: -10 },
            { id: free.id, isFree: true, pricePiasters: null },
          ],
        },
      ],
      packages: [{ pricePiasters: 4006, viewLimit: 6, accessEndOffsetDays: 2 }],
    });
  });

  it.each(['LECTURE', 'PACKAGE'])(
    'applies content limits to new %s sales and batches without changing prior access',
    async (type) => {
      const teacher = await courseWithStudyItems();
      const { lecture, coursePackage, free, path, study, video } = teacher;
      const isPackage = type === 'PACKAGE';
      const admin = await signInAdmin();
      const purchase = (student: Awaited<ReturnType<typeof fundedStudent>>) =>
        isPackage
          ? http()
              .post('/student/package-purchases')
              .set('Cookie', student.cookie)
              .send({
                packageId: coursePackage.id,
                pricePiasters: 4005,
                expectedUserId: student.id,
                lectureIds: [lecture.id],
                overlapLectureIds: [],
              })
          : buy(student, lecture.id);
      const owner = await fundedStudent();
      const other = await fundedStudent('other', '01112345678');
      const price = isPackage ? 4005 : 3005;
      await http()
        .put(limitsPath)
        .set('Cookie', admin)
        .send({
          ...limits,
          minPricePiasters: price,
          minViewLimit: 1,
          maxEarlyExpiryDays: 365,
        })
        .expect(200);
      const code = await issueCode(teacher, isPackage);
      const before = await purchase(owner).expect(200);
      const session = await startPlayback(study, video.id, owner.cookie);
      clock.advanceMs(7000);
      await update(study, video.id, owner.cookie, session, {
        segments: [{ startMs: 0, endMs: 14_000 }],
        stop: true,
      }).expect(200);

      await http()
        .put(limitsPath)
        .set('Cookie', admin)
        .send({
          ...limits,
          minPricePiasters: price + 1,
        })
        .expect(200);
      await purchase(other).expect(409);
      await requestBatch(teacher, isPackage)
        .expect(409)
        .expect(({ body }) => {
          expect(body).toMatchObject({ code: 'OFFER_CHANGED' });
        });
      await client.wallet(owner.cookie).expect(200, before.body);
      const current = await http()
        .get(study)
        .set('Cookie', owner.cookie)
        .expect(200);
      expect(current.body).toMatchObject({
        items: [{ viewLimit: 4, remainingViews: 3 }, { type: 'ATTACHMENT' }],
      });
      await redeem(other.cookie, code).expect(201);
      const preview = await addVideo(free.id, 1);
      await http()
        .post(
          path.replace(lecture.id, free.id) +
            '/items/' +
            preview.video.id +
            '/video/playback',
        )
        .expect(200);
    },
  );

  function setLimit(
    teacher: Awaited<ReturnType<typeof courseWithStudyItems>>,
    viewLimit: number,
    targetType: 'LECTURE' | 'PACKAGE' = 'LECTURE',
  ) {
    return http()
      .put('/teacher' + teacher.coursePath + '/view-limit')
      .set('Cookie', teacher.cookie)
      .send({
        targetType,
        targetId:
          targetType === 'PACKAGE'
            ? teacher.coursePackage.id
            : teacher.lecture.id,
        viewLimit,
      });
  }

  it('keeps new paid content within bounds when the Admin excludes the default of four', async () => {
    const { coursePath, cookie, lecture } = await courseWithStudyItems();
    const admin = await client.signIn('admin');
    await promoteUserToAdmin(prisma, 'admin@mo3afer.com');
    await http()
      .put('/admin/view-limit-bounds')
      .set('Cookie', admin)
      .send({ minViewLimit: 1, maxViewLimit: 2 })
      .expect(200);
    const create = (path: string) =>
      http()
        .post('/teacher' + coursePath + path)
        .set('Cookie', cookie);
    const result = await create('/sections/' + lecture.sectionId + '/lectures')
      .send({ title: 'العجلة', isFree: false, pricePiasters: 3005 })
      .expect(201);
    expect(result.body).toMatchObject({ lecture: { viewLimit: 2 } });
    const pkg = await create('/packages')
      .send({
        name: 'باقة الحركة الثانية',
        lectureIds: [lecture.id],
        pricePiasters: 4005,
      })
      .expect(201);
    expect(pkg.body).toMatchObject({ viewLimit: 2 });
  });

  it('applies Admin view bounds to the owning Teacher’s paid Lectures and Packages', async () => {
    const teacher = await courseWithStudyItems();
    const other = await publishedCourse(prisma, client, 'other');
    const admin = await client.signIn('admin');
    await promoteUserToAdmin(prisma, 'admin@mo3afer.com');
    const bounds = { minViewLimit: 2, maxViewLimit: 6 };
    const configure = (cookie: string, values = bounds) =>
      http().put('/admin/view-limit-bounds').set('Cookie', cookie).send(values);
    await configure(teacher.cookie).expect(403);
    await configure(admin, { minViewLimit: 5, maxViewLimit: 3 }).expect(400);
    await configure(admin).expect(200, bounds);
    await setLimit(teacher, 1).expect(400);
    await setLimit(teacher, 7, 'PACKAGE').expect(400);
    await setLimit(teacher, 3.5).expect(400);
    await setLimit({ ...teacher, cookie: other.cookie }, 2).expect(404);
    await setLimit({ ...teacher, lecture: teacher.free }, 2).expect(404);
    await setLimit(
      { ...teacher, coursePackage: other.coursePackage },
      2,
      'PACKAGE',
    ).expect(404);
    await setLimit(teacher, 2).expect(200, { viewLimit: 2 });
    await setLimit(teacher, 6, 'PACKAGE').expect(200, { viewLimit: 6 });
    const detail = await http()
      .get('/teacher' + teacher.coursePath)
      .set('Cookie', teacher.cookie)
      .expect(200);
    expect(detail.body).toMatchObject({
      viewLimitBounds: bounds,
      sections: [{ lectures: [{ viewLimit: 2 }, { isFree: true }] }],
      packages: [{ viewLimit: 6 }],
    });
  });

  const expiryPath = (courseId: string) =>
    '/teacher/courses/' + courseId + '/access-expiry';
  function setExpiry(
    teacher: Awaited<ReturnType<typeof courseWithStudyItems>>,
    accessEndsOn: string | null,
    packageTarget = false,
  ) {
    return http()
      .put(expiryPath(teacher.courseId))
      .set('Cookie', teacher.cookie)
      .send({
        targetType: packageTarget ? 'PACKAGE' : 'LECTURE',
        targetId: packageTarget ? teacher.coursePackage.id : teacher.lecture.id,
        accessEndsOn,
      });
  }

  it('allows only the owner to change paid terms within Admin bounds and restores the Academic Year default', async () => {
    const teacher = await courseWithStudyItems();
    const other = await publishedCourse(prisma, client, 'other');
    const admin = await client.signIn('admin');
    await promoteUserToAdmin(prisma, 'admin@mo3afer.com');
    const bounds = { maxEarlyExpiryDays: 10, maxLateExpiryDays: 2 };
    const configure = (cookie: string) =>
      http()
        .put('/admin/access-expiry-bounds')
        .set('Cookie', cookie)
        .send(bounds);
    await configure(teacher.cookie).expect(403);
    await configure(admin).expect(200, bounds);
    await setExpiry(teacher, '2027-06-20').expect(200);
    await setExpiry(teacher, '2027-07-02', true).expect(200);
    await setExpiry(teacher, '2027-06-19').expect(400);
    await setExpiry(teacher, '2027-07-03', true).expect(400);
    await setExpiry(teacher, '2027-02-30').expect(400);
    await setExpiry({ ...teacher, cookie: other.cookie }, '2027-06-29').expect(
      404,
    );
    await setExpiry({ ...teacher, lecture: teacher.free }, '2027-06-29').expect(
      404,
    );
    await setExpiry(
      { ...teacher, coursePackage: other.coursePackage },
      '2027-06-29',
      true,
    ).expect(404);
    const detail = await http()
      .get('/teacher' + teacher.coursePath)
      .set('Cookie', teacher.cookie)
      .expect(200);
    expect(detail.body).toMatchObject({
      accessExpiryBounds: bounds,
      sections: [
        { lectures: [{ accessEndOffsetDays: -10 }, { isFree: true }] },
      ],
      packages: [{ accessEndOffsetDays: 2 }],
    });
    await setExpiry(teacher, null).expect(200, { accessEndOffsetDays: 0 });
    await setExpiry(teacher, null, true).expect(200, {
      accessEndOffsetDays: 0,
    });
  });

  it.each([true, false])(
    'keeps independent access across expiry and later Teacher edits (Package expires first: %s)',
    async (packageFirst) => {
      const teacher = await courseWithStudyItems();
      const { lecture, coursePackage, study, pdf } = teacher;
      const owner = await fundedStudent();
      await setExpiry(teacher, '2026-12-19', packageFirst).expect(200);
      await setExpiry(teacher, '2026-12-20', !packageFirst).expect(200);
      await buy(owner, lecture.id).expect(200);
      const code = await issueCode(teacher, true);
      await redeem(owner.cookie, code).expect(201);
      await setExpiry(teacher, null, packageFirst).expect(200);
      const read = (route = study) =>
        http().get(route).set('Cookie', owner.cookie);
      const last = '2026-12-20T22:00:00.000Z';
      clock.advanceMs(59_999);
      const before = await client.wallet(owner.cookie).expect(200);
      expect(before.body).toMatchObject({
        access: {
          lectureExpiresAt: { [lecture.id]: last },
          packageExpiresAt: {
            [coursePackage.id]: packageFirst
              ? '2026-12-19T22:00:00.000Z'
              : last,
          },
        },
      });
      for (const ms of [0, 1, 1]) {
        clock.advanceMs(ms);
        expect((await read().expect(200)).body).toMatchObject({
          expiresAt: last,
        });
        await read(study + '/items/' + pdf.id + '/attachment').expect(200);
      }
      const after = await client.wallet(owner.cookie).expect(200);
      expect(after.body).toMatchObject({
        balancePiasters: 6995,
        activity: studentWalletSchema.parse(before.body).activity,
        access: {
          lectureIds: [lecture.id],
          packageIds: packageFirst ? [] : [coursePackage.id],
        },
      });
      await redeem(owner.cookie, code).expect(409);
    },
  );

  it('never charges or consumes a code for ended access, and declines stale purchase terms', async () => {
    const teacher = await courseWithStudyItems();
    const owner = await fundedStudent();
    const { lecture, coursePath, coursePackage } = teacher;
    const code = await issueCode(teacher, false, '2026-12-25');
    await setExpiry(teacher, '2026-12-19').expect(200);
    await setExpiry(teacher, '2026-12-20', true).expect(200);
    const offer = await http().get(coursePath).expect(200);
    expect(offer.body).toMatchObject({
      sections: [
        { lectures: [{ accessEndOffsetDays: -193 }, { isFree: true }] },
      ],
      packages: [{ id: coursePackage.id, accessEndOffsetDays: -192 }],
    });
    await http()
      .post('/student/lecture-purchases')
      .set('Cookie', owner.cookie)
      .send({
        expectedUserId: owner.id,
        lectureId: lecture.id,
        pricePiasters: 3005,
        accessEndsOn: '2027-06-30',
      })
      .expect(409);
    clock.advanceMs(60_000);
    await buy(owner, lecture.id).expect(409);
    await redeem(owner.cookie, code)
      .expect(409)
      .expect(({ body }) =>
        expect(body).toMatchObject({ code: 'CONTENT_UNAVAILABLE' }),
      );
    await client
      .wallet(owner.cookie)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({ balancePiasters: 10000 });
        expect(body).not.toHaveProperty('access');
      });
    await setExpiry(teacher, null).expect(200);
    await redeem(owner.cookie, code).expect(201);
  });

  it.each(['Wallet Purchase', 'Content Code'])(
    'rolls back a %s if expiry passes while the grant waits on a database lock',
    async (source) => {
      const teacher = await courseWithStudyItems();
      const owner = await fundedStudent();
      await setExpiry(teacher, '2026-12-19').expect(200);
      const before = await client.wallet(owner.cookie).expect(200);
      const code =
        source === 'Content Code'
          ? await issueCode(teacher, false, '2026-12-25')
          : undefined;
      let pending: Promise<request.Response>;
      await prisma.$transaction(async (tx) => {
        // Pause grant writes, letting reads and the rest of checkout proceed.
        await tx.$executeRaw`LOCK TABLE entitlements IN SHARE MODE`;
        const grant = code
          ? redeem(owner.cookie, code)
          : buy(owner, teacher.lecture.id);
        pending = grant.then((response) => response);
        const timeout = Date.now() + 3000;
        for (;;) {
          const [lock] = await tx.$queryRaw<{ waiting: boolean }[]>`
          SELECT EXISTS(SELECT FROM pg_locks WHERE relation = 'entitlements'::regclass AND NOT granted) AS waiting
        `;
          if (lock.waiting) break;
          if (Date.now() > timeout)
            throw new Error('Grant did not reach the lock');
          await new Promise((resolve) => setTimeout(resolve, 10));
        }
        clock.advanceMs(60_000);
      });
      expect((await pending!).status).toBe(409);
      await client.wallet(owner.cookie).expect(200, before.body);
      if (code) {
        await setExpiry(teacher, null).expect(200);
        await redeem(owner.cookie, code).expect(201);
      }
    },
  );
});
