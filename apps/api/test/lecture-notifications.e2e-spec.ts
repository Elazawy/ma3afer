import { courseLectureMutationResponseSchema } from '@ma3afer/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { promoteUserToAdmin } from '../src/auth/promote-admin';
import { NotificationEmails } from '../src/notifications/notification-emails';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakeClock, FakeGoogleOAuthClient } from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { FakeEmailClient } from './helpers/fake-email-client';
import { courseFixture, publishedCourse } from './helpers/published-course';
import { studentClient } from './helpers/student-client';
import { resetTestDatabase } from './helpers/test-database';

describe('New Lecture announcements (PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let client: ReturnType<typeof studentClient>;
  const google = new FakeGoogleOAuthClient();
  const email = new FakeEmailClient();
  const now = new Date('2026-12-22T12:00:00Z');
  const expiresAt = new Date('2027-01-01T00:00:00Z');
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp({
      googleOAuthClient: google,
      clock: new FakeClock(now),
      email,
      authConfig: { webBaseUrl: 'https://example.com' },
    });
    prisma = app.get(PrismaService);
    client = studentClient(app, google);
  });
  beforeEach(async () => {
    email.reset();
    await resetTestDatabase(prisma);
  });
  afterAll(async () => app.close());

  async function moderation(course: Awaited<ReturnType<typeof courseFixture>>) {
    const admin = await client.signIn('admin');
    await promoteUserToAdmin(prisma, 'admin@mo3afer.com');
    const post = (role: 'teacher' | 'admin', action: string) =>
      http()
        .post(`/${role}/courses/${course.courseId}/${action}`)
        .set('Cookie', role === 'teacher' ? course.cookie : admin)
        .expect(200);
    return {
      teacherAction: (action: 'submit' | 'unpublish' | 'republish') =>
        post('teacher', action),
      moderate: (action: 'approve' | 'unpublish' | 'republish') =>
        post('admin', action),
      moderateLecture: (id: string, action: 'unpublish' | 'republish') =>
        post('admin', `lectures/${id}/${action}`),
    };
  }

  async function addLecture({
    cookie,
    lecture,
    courseId,
  }: Awaited<ReturnType<typeof courseFixture>>) {
    const result = await http()
      .post(
        `/teacher/courses/${courseId}/sections/${lecture.sectionId}/lectures`,
      )
      .set('Cookie', cookie)
      .send({ title: 'التسارع', isFree: false, pricePiasters: 3005 })
      .expect(201);
    return courseLectureMutationResponseSchema.parse(result.body).lecture;
  }

  it('announces a Teacher addition once to each current Student in the Course, in both channels', async () => {
    const course = await publishedCourse(prisma, client);
    const other = await publishedCourse(prisma, client, 'other');
    const direct = await client.student('direct');
    const packageStudent = await client.student('package', '01112345678');
    const both = await client.student('both', '01212345678');
    const expired = await client.student('expired', '01512345678');
    const unrelated = await client.student('unrelated', '01012345679');
    const revoked = await client.student('revoked', '01112345679');
    const lectureId = course.lecture.id;
    const packageId = course.coursePackage.id;
    await prisma.entitlement.createMany({
      data: [
        { studentId: direct.id, lectureId, expiresAt },
        { studentId: packageStudent.id, packageId, expiresAt },
        { studentId: both.id, lectureId, expiresAt },
        { studentId: both.id, packageId, expiresAt },
        { studentId: expired.id, packageId, expiresAt: now },
        { studentId: unrelated.id, lectureId: other.lecture.id, expiresAt },
        { studentId: revoked.id, lectureId, expiresAt, revokedAt: now },
      ],
    });

    await addLecture(course);
    const href = '/courses/' + course.courseId;
    const messageAr = 'نُشرت محاضرة جديدة «التسارع» في كورس «الفيزياء».';
    for (const { cookie } of [direct, packageStudent, both]) {
      const inbox = await client.notifications(cookie).expect(200);
      expect(inbox.body).toMatchObject([
        { messageAr, href, linkLabelAr: 'عرض الكورس' },
      ]);
    }
    for (const { cookie } of [expired, unrelated, revoked]) {
      await client.notifications(cookie).expect(200, []);
    }
    const worker = app.get(NotificationEmails);
    await worker.run(new Date());
    await worker.run(new Date(Date.now() + 120_000));
    const sent = email.send.mock.calls.map(([message]) => message);
    expect(sent.map(({ to }) => to).sort()).toEqual([
      'both@mo3afer.com',
      'direct@mo3afer.com',
      'package@mo3afer.com',
    ]);
    for (const { text } of sent) {
      expect(text).toContain(messageAr);
      expect(text).toContain('https://example.com' + href);
    }
  });

  it('links to the current outline without bypassing Package membership, a Quiz Gate or unpublishing', async () => {
    const course = await publishedCourse(prisma, client);
    const { coursePackage, lecture } = course;
    const { teacherAction } = await moderation(course);
    const student = await client.student('student');
    await prisma.entitlement.create({
      data: { studentId: student.id, packageId: coursePackage.id, expiresAt },
    });
    const added = await addLecture(course);
    const inbox = await client.notifications(student.cookie).expect(200);
    const [{ href }] = inbox.body as { href: string }[];
    const open = () => http().get(href).set('Cookie', student.cookie);
    const study = () =>
      http()
        .get('/student' + href + '/lectures/' + added.id)
        .set('Cookie', student.cookie);
    expect((await open().expect(200)).text).toContain(added.title);
    await study().expect(404);

    await http()
      .put('/teacher' + href + '/packages/' + coursePackage.id)
      .set('Cookie', course.cookie)
      .send({
        name: coursePackage.name,
        pricePiasters: coursePackage.pricePiasters,
        lectureIds: [lecture.id, added.id],
      })
      .expect(200);
    await study().expect(200);
    await prisma.lectureItem.create({
      data: {
        lectureId: lecture.id,
        title: 'اختبار',
        type: 'QUIZ',
        sortOrder: 1,
        quiz: { create: { gateLectureId: lecture.id } },
      },
    });
    expect((await study().expect(403)).body).toMatchObject({
      code: 'QUIZ_GATE',
    });
    await teacherAction('unpublish');
    await open().expect(404);
    await study().expect(404);
  });

  it('waits for Course approval and announces only Lectures that become public', async () => {
    const course = await courseFixture(prisma, client, 'DRAFT');
    const { teacherAction, moderate, moderateLecture } =
      await moderation(course);
    const student = await client.student('student');
    await prisma.entitlement.create({
      data: {
        studentId: student.id,
        packageId: course.coursePackage.id,
        expiresAt,
      },
    });
    const added = await addLecture(course);
    await teacherAction('submit');
    await moderateLecture(course.free.id, 'unpublish');
    await email.expectNoConfirmation(app, student.cookie);
    await moderate('approve');
    const inbox = await client.notifications(student.cookie).expect(200);
    expect(inbox.body).toHaveLength(2);
    expect(inbox.text).toContain(course.lecture.title);
    expect(inbox.text).toContain(added.title);
    await moderateLecture(course.free.id, 'republish');
    const visible = await client.notifications(student.cookie).expect(200);
    expect(visible.body).toHaveLength(3);
    expect(visible.text).toContain(course.free.title);
  });

  it('announces a hidden Lecture on first visibility only, even across Course and Lecture republication', async () => {
    const course = await courseFixture(prisma, client, 'DRAFT');
    const added = await addLecture(course);
    const { teacherAction, moderate, moderateLecture } =
      await moderation(course);
    await teacherAction('submit');
    await moderateLecture(added.id, 'unpublish');
    await moderate('approve');
    const student = await client.student('student');
    await prisma.entitlement.create({
      data: { studentId: student.id, lectureId: course.lecture.id, expiresAt },
    });
    await teacherAction('unpublish');
    await moderateLecture(added.id, 'republish');
    await email.expectNoConfirmation(app, student.cookie);
    await teacherAction('republish');
    const inbox = await client.notifications(student.cookie).expect(200);
    expect(inbox.body).toHaveLength(1);
    expect(inbox.text).toContain(added.title);

    const late = await client.student('late', '01112345678');
    await prisma.entitlement.create({
      data: {
        studentId: late.id,
        packageId: course.coursePackage.id,
        expiresAt,
      },
    });
    await moderateLecture(added.id, 'unpublish');
    await moderateLecture(added.id, 'republish');
    await moderate('unpublish');
    await moderate('republish');
    await client.notifications(student.cookie).expect(200, inbox.body);
    await client.notifications(late.cookie).expect(200, []);
    await app.get(NotificationEmails).run(new Date());
    expect(email.send).toHaveBeenCalledTimes(1);
  });
});
