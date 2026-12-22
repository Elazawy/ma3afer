import { teacherCourseStudentsSchema } from '@ma3afer/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakeClock, FakeGoogleOAuthClient } from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { publishedCourse } from './helpers/published-course';
import { studentClient } from './helpers/student-client';
import { resetTestDatabase } from './helpers/test-database';

describe('Enrolled Students (PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let client: ReturnType<typeof studentClient>;
  const google = new FakeGoogleOAuthClient();
  const clock = new FakeClock();
  const http = () => request(app.getHttpServer());
  const roster = (courseId: string) =>
    http().get(`/teacher/courses/${courseId}/students`);

  beforeAll(async () => {
    app = await createTestApp({ googleOAuthClient: google, clock });
    prisma = app.get(PrismaService);
    client = studentClient(app, google);
  });
  beforeEach(async () => resetTestDatabase(prisma));
  afterAll(async () => app.close());

  it('scopes reports to current Package membership or all accessible Course Lectures in teaching order', async () => {
    const { courseId, cookie, lecture, coursePackage } = await publishedCourse(
      prisma,
      client,
    );
    const other = await publishedCourse(prisma, client, 'other');
    const student = await client.student('holder');
    const packageId = coursePackage.id;
    const later = await prisma.lecture.create({
      data: {
        title: 'التسارع',
        sortOrder: 1,
        pricePiasters: 3005,
        section: {
          create: { courseId, title: 'الوحدة الثانية', sortOrder: 2 },
        },
      },
    });
    const added = await prisma.lecture.create({
      data: {
        sectionId: lecture.sectionId,
        title: 'المسافة',
        sortOrder: 3,
        pricePiasters: 3005,
      },
    });
    const studentId = student.id;
    const expiresAt = new Date(clock.now().getTime() + 1000);
    await prisma.entitlement.createMany({
      data: [
        { studentId, lectureId: other.lecture.id, expiresAt },
        { studentId, lectureId: later.id, expiresAt },
        { studentId, lectureId: lecture.id, expiresAt },
        { studentId, packageId, expiresAt },
      ],
    });
    const report = (as = cookie) =>
      client.teacherReport(as, courseId, student.profileId);
    const byPackage = () => report().query({ packageId });
    await report(other.cookie).expect(404);
    await report(student.cookie).expect(403);
    await report().query({ packageId: other.coursePackage.id }).expect(404);
    expect((await byPackage().expect(200)).body).toMatchObject({
      packageName: coursePackage.name,
      lectures: [{ id: lecture.id }],
    });
    await http()
      .put(`/teacher/courses/${courseId}/packages/${packageId}`)
      .set('Cookie', cookie)
      .send({
        name: coursePackage.name,
        pricePiasters: coursePackage.pricePiasters,
        lectureIds: [added.id, lecture.id],
      })
      .expect(200);
    expect((await byPackage().expect(200)).body).toMatchObject({
      lectures: [{ id: lecture.id }, { id: added.id }],
    });
    expect((await report().expect(200)).body).toMatchObject({
      lectures: [{ id: lecture.id }, { id: added.id }, { id: later.id }],
    });
    await prisma.entitlement.updateMany({
      where: { packageId },
      data: { revokedAt: clock.now() },
    });
    await byPackage().expect(404);
    expect((await report().expect(200)).body).toMatchObject({
      lectures: [{ id: lecture.id }, { id: later.id }],
    });
    clock.advanceMs(1000);
    await report().expect(404);
  });

  it('counts overlapping access once and only lists Package holders as Lectures are added and access expires', async () => {
    const { courseId, cookie, lecture, coursePackage } = await publishedCourse(
      prisma,
      client,
    );
    const direct = await client.student('direct');
    await prisma.studentProfile.update({
      where: { id: direct.profileId },
      data: { fullNameAr: 'سارة علي' },
    });
    const both = await client.student('both', '01112345678');
    const added = await prisma.lecture.create({
      data: {
        sectionId: lecture.sectionId,
        title: 'التسارع',
        sortOrder: 3,
        pricePiasters: 3005,
      },
    });
    const packageId = coursePackage.id;
    const expiresAt = new Date(clock.now().getTime() + 1000);
    await prisma.entitlement.createMany({
      data: [
        { studentId: direct.id, lectureId: added.id, expiresAt },
        {
          studentId: both.id,
          lectureId: lecture.id,
          expiresAt: new Date('2027-01-01'),
        },
        { studentId: both.id, packageId, expiresAt },
      ],
    });
    const list = () => roster(courseId).set('Cookie', cookie);
    const byPackage = () => list().query({ packageId });
    const onlyBoth = {
      count: 1,
      students: [{ id: both.profileId, fullNameAr: 'يوسف خالد' }],
    };
    const everyone = {
      count: 2,
      students: [
        { id: direct.profileId, fullNameAr: 'سارة علي' },
        { id: both.profileId, fullNameAr: 'يوسف خالد' },
      ],
    };
    await list().expect(200, everyone);
    await byPackage().expect(200, onlyBoth);

    await http()
      .put(`/teacher/courses/${courseId}/packages/${packageId}`)
      .set('Cookie', cookie)
      .send({
        name: coursePackage.name,
        pricePiasters: coursePackage.pricePiasters,
        lectureIds: [lecture.id, added.id],
      })
      .expect(200);
    await list().expect(200, everyone);
    await byPackage().expect(200, onlyBoth);

    const second = await prisma.package.create({
      data: {
        courseId,
        name: 'باقة المراجعة',
        pricePiasters: 4005,
        lectures: { create: { lectureId: added.id } },
        entitlements: { create: { studentId: direct.id, expiresAt } },
      },
    });
    await byPackage().expect(200, onlyBoth);
    await list()
      .query({ packageId: second.id })
      .expect(200, {
        count: 1,
        students: [{ id: direct.profileId, fullNameAr: 'سارة علي' }],
      });

    clock.advanceMs(1000);
    await byPackage().expect(200, { count: 0, students: [] });
    await list().expect(200, onlyBoth);
  });

  it('removes and restores direct and Package-only access with Course publication', async () => {
    const { courseId, cookie, lecture, coursePackage } = await publishedCourse(
      prisma,
      client,
    );
    const direct = await client.student('direct');
    const holder = await client.student('holder', '01112345678');
    const packageId = coursePackage.id;
    const expiresAt = new Date('2027-01-01');
    await prisma.entitlement.createMany({
      data: [
        { studentId: direct.id, lectureId: lecture.id, expiresAt },
        { studentId: holder.id, packageId, expiresAt },
      ],
    });
    const list = () => roster(courseId).set('Cookie', cookie);
    async function expectPublished() {
      const result = await list().expect(200);
      const { count, students } = teacherCourseStudentsSchema.parse(
        result.body,
      );
      expect(count).toBe(2);
      expect(students.map(({ id }) => id)).toEqual(
        [direct.profileId, holder.profileId].sort(),
      );
      await list()
        .query({ packageId })
        .expect(200, {
          count: 1,
          students: [{ id: holder.profileId, fullNameAr: 'يوسف خالد' }],
        });
    }
    await expectPublished();
    await http()
      .post(`/teacher/courses/${courseId}/unpublish`)
      .set('Cookie', cookie)
      .expect(200);
    await list().expect(200, { count: 0, students: [] });
    await list().query({ packageId }).expect(200, { count: 0, students: [] });
    await http()
      .post(`/teacher/courses/${courseId}/republish`)
      .set('Cookie', cookie)
      .expect(200);
    await expectPublished();
  });

  it('requires an approved owner and a Package belonging to the requested Course', async () => {
    const owner = await publishedCourse(prisma, client);
    const other = await publishedCourse(prisma, client, 'other');
    const student = await client.student('student');
    const packageId = owner.coursePackage.id;
    await prisma.entitlement.create({
      data: {
        studentId: student.id,
        packageId,
        expiresAt: new Date('2027-01-01'),
      },
    });
    await roster(owner.courseId).expect(401);
    await roster(owner.courseId).set('Cookie', student.cookie).expect(403);
    const asOther = () => roster(owner.courseId).set('Cookie', other.cookie);
    await asOther().expect(404);
    await asOther().query({ packageId }).expect(404);
    const own = () => roster(other.courseId).set('Cookie', other.cookie);
    await own().expect(200, { count: 0, students: [] });
    await own().query({ packageId: 'invalid' }).expect(400);
    await own().query({ packageId }).expect(404);
  });

  it('excludes Free Preview visits, hidden Lectures and revoked or superseded Entitlements', async () => {
    const { courseId, cookie, lecture, free, coursePackage } =
      await publishedCourse(prisma, client);
    const visitor = await client.student('visitor');
    await http()
      .get(`/courses/${courseId}/lectures/${free.id}`)
      .set('Cookie', visitor.cookie)
      .expect(200);

    const revoked = await client.student('revoked', '01112345678');
    const replaced = await client.student('replaced', '01212345678');
    const hidden = await client.student('hidden', '01512345678');
    const packageId = coursePackage.id;
    const expiresAt = new Date('2027-01-01');
    await prisma.lecture.update({
      where: { id: lecture.id },
      data: { isPublished: false },
    });
    await prisma.entitlement.createMany({
      data: [
        { studentId: hidden.id, lectureId: lecture.id, expiresAt },
        { studentId: revoked.id, packageId, expiresAt, revokedAt: clock.now() },
        {
          studentId: replaced.id,
          packageId,
          expiresAt,
          supersededAt: expiresAt,
        },
      ],
    });
    const list = () => roster(courseId).set('Cookie', cookie);
    await list().expect(200, { count: 0, students: [] });
    await list().query({ packageId }).expect(200, { count: 0, students: [] });
  });
});
