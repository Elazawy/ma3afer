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
import { publishedCourse } from './helpers/published-course';
import { studentClient } from './helpers/student-client';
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

  async function courseWithStudyItems() {
    const teacher = await publishedCourse(prisma, client);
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
    const bunnyVideoId = randomUUID();
    const video = await prisma.lectureItem.create({
      data: {
        lectureId: lecture.id,
        title: 'الشرح',
        type: 'VIDEO',
        sortOrder: 1,
        video: {
          create: {
            bunnyLibraryId: stream.libraryId,
            bunnyVideoId,
            status: 'READY',
            drmReady: true,
          },
        },
      },
    });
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

  async function fundedStudent() {
    const student = await client.student('student');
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

  function playback(study: string, itemId: string, cookie: string) {
    return http()
      .post(study + '/items/' + itemId + '/video/playback')
      .set('Cookie', cookie);
  }

  it('signs only the selected paid Video and returns the Verified Phone only for playback', async () => {
    const { lecture, video, study, bunnyVideoId, coursePath, path } =
      await courseWithStudyItems();
    const owner = await fundedStudent();
    await buy(owner, lecture.id).expect(200);
    const play = () => playback(study, video.id, owner.cookie);
    const response = await play().expect(200);
    expect(response.headers['cache-control']).toContain('private, no-store');
    const { embedUrl, expiresAt } = response.body as {
      embedUrl: string;
      expiresAt: string;
    };
    expect(response.body).toEqual({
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
    const play = () => playback(study, video.id, owner.cookie);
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
    const response = await http()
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
      })
      .expect(201);
    return contentCodeBatchSchema.parse(response.body).codes[0].code;
  }

  const redeem = (cookie: string, code: string) =>
    http()
      .post('/student/content-codes/redeem')
      .set('Cookie', cookie)
      .send({ code });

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
    async function openBrowser(cookie: string) {
      const { chromium } = await import('playwright-core');
      const browser = await chromium.launch({ channel: 'chrome' });
      const context = await browser.newContext({
        viewport: { width: 375, height: 812 },
      });
      context.setDefaultTimeout(10000);
      await context.addCookies([
        {
          name: 'ma3afer_access',
          value: cookie.slice('ma3afer_access='.length),
          url: 'http://localhost:3001',
        },
      ]);
      await context.clock.install({ time: start });
      return { browser, context };
    }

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
