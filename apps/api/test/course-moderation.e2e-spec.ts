import { createHash } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import {
  type PublicCourseQuery,
  COURSE_ERROR_CODES,
  COURSE_OUTLINE_ERROR_CODES,
  ONBOARDING_ERROR_CODES,
  TEACHER_APPLICATION_ERROR_CODES,
  adminCourseDetailResponseSchema,
  adminCourseListResponseSchema,
  courseLectureMutationResponseSchema,
  coursePackageSchema,
  courseSectionMutationResponseSchema,
  freePreviewPlaybackResponseSchema,
  lectureAttachmentUploadResponseSchema,
  lectureQuizImageUploadResponseSchema,
  teacherLectureQuizDetailResponseSchema,
  teacherLectureQuizMutationResponseSchema,
  lectureVideoUploadResponseSchema,
  publicCourseDetailResponseSchema,
  publicCourseLectureDetailResponseSchema,
  teacherOnboardingResponseSchema,
  teacherCourseDetailResponseSchema,
  teacherCourseMutationResponseSchema,
  teacherCoursesResponseSchema,
} from '@ma3afer/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { promoteUserToAdmin } from '../src/auth/promote-admin';
import { GRADE_IDS, TRACK_IDS } from '../src/catalog/academic-catalog.seed';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  FakeClock,
  FakeGoogleOAuthClient,
  completeGoogleSignInFlow,
} from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { FakeBunnyStorageClient } from './helpers/fake-bunny-storage.client';
import { FakeBunnyStreamClient } from './helpers/fake-bunny-stream.client';
import { FakePrivateEvidenceStorage } from './helpers/fake-private-evidence-storage';
import { resetTestDatabase } from './helpers/test-database';

const SAMPLE_PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52,
]);
const SAMPLE_PDF_BYTES = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n',
);
const SAMPLE_VIDEO_BYTES = Buffer.from('FAKE_MP4_STREAM_BYTES_FOR_MODERATION');
const PLACEHOLDER_UUID = '70000000-0000-4000-8000-000000000099';

function sha256Base64(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('base64');
}

describe('Course Moderation & Public Course Outline Landing API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const whatsapp = { sendCode: jest.fn<Promise<void>, [string, string]>() };
  let fakeClock: FakeClock;
  let fakeGoogle: FakeGoogleOAuthClient;
  let fakeStorage: FakePrivateEvidenceStorage;
  let fakeBunnyStream: FakeBunnyStreamClient;
  let fakeBunnyStorage: FakeBunnyStorageClient;

  beforeAll(async () => {
    fakeClock = new FakeClock(new Date('2026-12-15T10:00:00.000Z'));
    fakeGoogle = new FakeGoogleOAuthClient();
    fakeStorage = new FakePrivateEvidenceStorage();
    fakeBunnyStream = new FakeBunnyStreamClient();
    fakeBunnyStorage = new FakeBunnyStorageClient();

    app = await createTestApp({
      clock: fakeClock,
      whatsapp,
      googleOAuthClient: fakeGoogle,
      privateEvidenceStorage: fakeStorage,
      bunnyStreamClient: fakeBunnyStream,
      bunnyStorageClient: fakeBunnyStorage,
    });
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    fakeGoogle.profilesByCode.clear();
    whatsapp.sendCode.mockClear();
    fakeStorage.clear();
    fakeBunnyStream.clear();
    fakeBunnyStorage.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  async function signInAsAdmin(
    suffix = '1',
  ): Promise<{ accessCookie: string; userId: string }> {
    const email = `admin-mod-${suffix}@mo3afer.com`;
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      `admin-mod-code-${suffix}`,
      {
        providerId: `admin-mod-sub-${suffix}`,
        email,
        emailVerified: true,
        displayName: `مسؤول ${suffix}`,
        avatarUrl: null,
      },
    );
    await promoteUserToAdmin(prisma, email);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    return {
      accessCookie: login.accessCookie.value,
      userId: user.id,
    };
  }

  async function signInAsStudent(
    suffix = '1',
  ): Promise<{ accessCookie: string; userId: string }> {
    const email = `student-mod-${suffix}@mo3afer.com`;
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      `student-mod-code-${suffix}`,
      {
        providerId: `student-mod-sub-${suffix}`,
        email,
        emailVerified: true,
        displayName: `طالب ${suffix}`,
        avatarUrl: null,
      },
    );
    await request(app.getHttpServer())
      .post('/onboarding/student')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .send({
        fullNameAr: 'طالب ثانوية عامة',
        phone: '01099887766',
        parentPhone: '01122334455',
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
        governorate: 'CAIRO',
      })
      .expect(201);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    return {
      accessCookie: login.accessCookie.value,
      userId: user.id,
    };
  }

  async function seedPhysicsOffering() {
    const admin = await signInAsAdmin('catalog');
    const subjectRes = await request(app.getHttpServer())
      .post('/admin/catalog/subjects')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ nameAr: 'الفيزياء', slug: 'physics-mod' })
      .expect(201);
    const subjectId = (subjectRes.body as { id: string }).id;

    const offeringRes = await request(app.getHttpServer())
      .post('/admin/catalog/subject-offerings')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({
        subjectId,
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
      })
      .expect(201);

    return {
      admin,
      subjectId,
      gradeId: GRADE_IDS.SECONDARY_3,
      offeringId: (offeringRes.body as { id: string }).id,
    };
  }

  async function approveTeacher(params: {
    adminCookie: string;
    code: string;
    sub: string;
    email: string;
    displayName: string;
    phone?: string;
    selections: Array<{ subjectId: string; gradeId: string }>;
  }): Promise<{ accessCookie: string; userId: string }> {
    const login = await completeGoogleSignInFlow(app, fakeGoogle, params.code, {
      providerId: params.sub,
      email: params.email,
      emailVerified: true,
      displayName: params.displayName,
      avatarUrl: null,
    });

    await request(app.getHttpServer())
      .post('/onboarding/teacher')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(200);

    await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .send({
        phone: params.phone ?? '01012345678',
        yearsOfExperience: 7,
        sampleVideoUrl: 'https://www.youtube.com/watch?v=demo22',
        requestedSelections: params.selections,
      })
      .expect(200);

    await request(app.getHttpServer())
      .put('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .set('Content-Type', 'image/png')
      .set('X-File-Name', 'teacher-id.png')
      .send(SAMPLE_PNG_BYTES)
      .expect(200);

    const submitRes = await request(app.getHttpServer())
      .post('/teacher/application/submit')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(200);

    const applicationId = (submitRes.body as { application: { id: string } })
      .application.id;

    await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${applicationId}/approve`)
      .set('Cookie', [`ma3afer_access=${params.adminCookie}`])
      .send({
        phoneVerified: true,
        permissions: params.selections,
      })
      .expect(200);

    const user = await prisma.user.findUniqueOrThrow({
      where: { email: params.email },
    });

    return {
      accessCookie: login.accessCookie.value,
      userId: user.id,
    };
  }

  async function createDraftCourse(params: {
    teacherCookie: string;
    offeringId: string;
    title: string;
    description?: string;
  }): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${params.teacherCookie}`])
      .send({
        subjectOfferingId: params.offeringId,
        academicYear: '2026/2027',
        title: params.title,
        ...(params.description ? { description: params.description } : {}),
      })
      .expect(201);
    return teacherCourseMutationResponseSchema.parse(res.body).course.id;
  }

  async function addSection(
    teacherCookie: string,
    courseId: string,
    title: string,
  ) {
    const res = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections`)
      .set('Cookie', [`ma3afer_access=${teacherCookie}`])
      .send({ title })
      .expect(201);
    return courseSectionMutationResponseSchema.parse(res.body).section;
  }

  async function addLecture(
    teacherCookie: string,
    courseId: string,
    sectionId: string,
    body:
      | { title: string; isFree: true }
      | { title: string; isFree: false; pricePiasters: number },
  ) {
    const res = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections/${sectionId}/lectures`)
      .set('Cookie', [`ma3afer_access=${teacherCookie}`])
      .send(body)
      .expect(201);
    return courseLectureMutationResponseSchema.parse(res.body).lecture;
  }

  it('enforces auth, role, ownership, approval, and origin checks across Teacher, Admin, and Public Course moderation routes', async () => {
    const catalog = await seedPhysicsOffering();
    const sharedSelection = [
      { subjectId: catalog.subjectId, gradeId: catalog.gradeId },
    ];

    const owner = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'mod-owner-auth',
      sub: 'mod-owner-auth-sub',
      email: 'mod-owner-auth@mo3afer.com',
      displayName: 'أستاذ مالك',
      phone: '01011111111',
      selections: sharedSelection,
    });
    const otherTeacher = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'mod-other-auth',
      sub: 'mod-other-auth-sub',
      email: 'mod-other-auth@mo3afer.com',
      displayName: 'أستاذ متطفل',
      phone: '01022222222',
      selections: sharedSelection,
    });
    const student = await signInAsStudent('mod-auth');

    const unapprovedLogin = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'mod-unapproved',
      {
        providerId: 'mod-unapproved-sub',
        email: 'mod-unapproved@mo3afer.com',
        emailVerified: true,
        displayName: 'متقدم غير معتمد',
        avatarUrl: null,
      },
    );
    const unapprovedCookie = `ma3afer_access=${unapprovedLogin.accessCookie.value}`;
    const onboarding = await request(app.getHttpServer())
      .post('/onboarding/teacher')
      .set('Cookie', unapprovedCookie)
      .expect(200);
    const applicant = teacherOnboardingResponseSchema.parse(
      onboarding.body,
    ).user;
    const server = request(app.getHttpServer());
    await server.get(`/teachers/${applicant.id}`).expect(404);
    await server.get(`/teachers/${student.userId}`).expect(404);
    const profile = { bio: 'مدرس فيزياء', introVideoUrl: null };
    await server.put('/teacher/profile').send(profile).expect(401);
    await server
      .put('/teacher/profile')
      .set('Cookie', unapprovedCookie)
      .send(profile)
      .expect(403);
    await server
      .put('/teacher/profile')
      .set('Cookie', `ma3afer_access=${owner.accessCookie}`)
      .set('Origin', 'https://untrusted.example')
      .send(profile)
      .expect(403);

    const courseId = await createDraftCourse({
      teacherCookie: owner.accessCookie,
      offeringId: catalog.offeringId,
      title: 'كورس الفيزياء لاختبار الصلاحيات',
    });
    const section = await addSection(
      owner.accessCookie,
      courseId,
      'الوحدة الأولى',
    );
    const lecture = await addLecture(owner.accessCookie, courseId, section.id, {
      title: 'محاضرة تمهيدية',
      isFree: true,
    });

    const packages = `/teacher/courses/${courseId}/packages`;
    const input = {
      name: 'باقة المراجعة',
      pricePiasters: 3000,
      lectureIds: [lecture.id],
    };
    const ownerCookie = 'ma3afer_access=' + owner.accessCookie;
    const otherCookie = 'ma3afer_access=' + otherTeacher.accessCookie;
    const created = await server
      .post(packages)
      .set('Cookie', ownerCookie)
      .send(input)
      .expect(201);
    const packageId = coursePackageSchema.parse(created.body).id;
    await server
      .post(packages)
      .set('Cookie', otherCookie)
      .send(input)
      .expect(404);
    await server
      .put(packages + '/' + packageId)
      .set('Cookie', otherCookie)
      .send({ ...input, name: 'تعديل مرفوض' })
      .expect(404);
    const reopened = await server
      .get(`/teacher/courses/${courseId}`)
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(
      teacherCourseDetailResponseSchema.parse(reopened.body).packages,
    ).toEqual([{ ...input, id: packageId }]);

    // Anonymous -> 401 on Teacher and Admin endpoints
    await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/submit`)
      .expect(401);
    await request(app.getHttpServer()).get('/admin/courses').expect(401);
    await request(app.getHttpServer())
      .post(`/admin/courses/${courseId}/approve`)
      .expect(401);

    // Student -> 403 ROLE_FORBIDDEN on Teacher and Admin endpoints
    for (const reqPromise of [
      request(app.getHttpServer())
        .post(`/teacher/courses/${courseId}/submit`)
        .set('Cookie', [`ma3afer_access=${student.accessCookie}`]),
      request(app.getHttpServer())
        .get('/admin/courses')
        .set('Cookie', [`ma3afer_access=${student.accessCookie}`]),
      request(app.getHttpServer())
        .post(`/admin/courses/${courseId}/approve`)
        .set('Cookie', [`ma3afer_access=${student.accessCookie}`]),
    ]) {
      const res = await reqPromise.expect(403);
      expect(res.body).toMatchObject({
        code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
      });
    }

    // Unapproved Teacher -> 403 TEACHER_APPROVAL_REQUIRED
    const unapprovedRes = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/submit`)
      .set('Cookie', [`ma3afer_access=${unapprovedLogin.accessCookie.value}`])
      .expect(403);
    expect(unapprovedRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED,
    });

    // Other Teacher with identical TeachingPermission -> 404 COURSE_NOT_FOUND on Teacher routes, 403 on Admin
    for (const action of [
      'submit',
      'return-to-draft',
      'unpublish',
      'republish',
    ]) {
      const res = await request(app.getHttpServer())
        .post(`/teacher/courses/${courseId}/${action}`)
        .set('Cookie', [`ma3afer_access=${otherTeacher.accessCookie}`])
        .expect(404);
      expect(res.body).toMatchObject({
        code: COURSE_ERROR_CODES.COURSE_NOT_FOUND,
      });
    }
    await server
      .post(`/teacher/courses/${courseId}/clone`)
      .set('Cookie', 'ma3afer_access=' + otherTeacher.accessCookie)
      .send({ academicYear: '2027/2028' })
      .expect(404)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          code: COURSE_ERROR_CODES.COURSE_NOT_FOUND,
        });
      });
    const teacherAdminRes = await request(app.getHttpServer())
      .get('/admin/courses')
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(403);
    expect(teacherAdminRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
    });

    // Admin -> 403 on Teacher moderation routes; 404 on DRAFT Course in /admin/courses/:id
    await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/submit`)
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .expect(403);

    await request(app.getHttpServer())
      .get(`/admin/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .expect(404);

    // Untrusted Origin -> 403 on mutating Teacher and Admin moderation endpoints
    await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/submit`)
      .set('Origin', 'https://evil.example')
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(403);
    await request(app.getHttpServer())
      .post(`/admin/courses/${courseId}/approve`)
      .set('Origin', 'https://evil.example')
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .expect(403);
    await request(app.getHttpServer())
      .post(`/admin/courses/${courseId}/lectures/${lecture.id}/unpublish`)
      .set('Origin', 'https://evil.example')
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .expect(403);

    // Public endpoints reject malformed UUIDs with 400 and unpublished DRAFT courses with 404
    await request(app.getHttpServer()).get('/courses/not-a-uuid').expect(400);
    await request(app.getHttpServer()).get(`/courses/${courseId}`).expect(404);
    await request(app.getHttpServer())
      .get(`/courses/${courseId}/lectures/${lecture.id}`)
      .expect(404);
  });

  it('supports rejection with feedback, return-to-draft revision, resubmission, and Admin approval', async () => {
    const catalog = await seedPhysicsOffering();
    const teacher = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'mod-reject-teacher',
      sub: 'mod-reject-teacher-sub',
      email: 'mod-reject-teacher@mo3afer.com',
      displayName: 'أستاذة سارة',
      selections: [{ subjectId: catalog.subjectId, gradeId: catalog.gradeId }],
    });

    const courseId = await createDraftCourse({
      teacherCookie: teacher.accessCookie,
      offeringId: catalog.offeringId,
      title: 'فيزياء المسودة الأولية',
      description: 'شرح الفصل الأول',
    });
    const sec = await addSection(
      teacher.accessCookie,
      courseId,
      'الوحدة الأولى',
    );
    const lec = await addLecture(teacher.accessCookie, courseId, sec.id, {
      title: 'درس 1',
      isFree: false,
      pricePiasters: 1500,
    });

    // Submit 1st time -> IN_REVIEW
    const submit1 = teacherCourseMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${courseId}/submit`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .expect(200)
      ).body,
    ).course;
    expect(submit1.status).toBe('IN_REVIEW');
    expect(submit1.submittedAt).toBe('2026-12-15T10:00:00.000Z');
    expect(submit1.adminApprovedAt).toBeNull();

    // Public read still 404 while IN_REVIEW
    await request(app.getHttpServer()).get(`/courses/${courseId}`).expect(404);

    // Admin list shows IN_REVIEW course with teacherApprovedCoursesCount = 0
    const adminList = adminCourseListResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .get('/admin/courses?status=IN_REVIEW')
          .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
          .expect(200)
      ).body,
    );
    expect(adminList.counts).toEqual({
      inReview: 1,
      published: 0,
      rejected: 0,
      unpublished: 0,
    });
    expect(adminList.courses[0]).toMatchObject({
      id: courseId,
      teacherApprovedCoursesCount: 0,
      sectionsCount: 1,
      lecturesCount: 1,
      unpublishedLecturesCount: 0,
    });

    // Reject requires a non-empty reason
    await request(app.getHttpServer())
      .post(`/admin/courses/${courseId}/reject`)
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .send({ reason: '   ' })
      .expect(400);

    fakeClock.advanceMs(60_000);
    const rejectReason = 'يرجى إضافة محاضرة معاينة مجانية وتوضيح وصف الكورس.';
    const rejectedDetail = adminCourseDetailResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/admin/courses/${courseId}/reject`)
          .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
          .send({ reason: `  ${rejectReason}  ` })
          .expect(200)
      ).body,
    ).course;
    expect(rejectedDetail.status).toBe('REJECTED');
    expect(rejectedDetail.rejectionReason).toBe(rejectReason);
    expect(rejectedDetail.adminApprovedAt).toBeNull();
    expect(rejectedDetail.teacherApprovedCoursesCount).toBe(0);

    // Cannot edit metadata, add sections, or directly submit while REJECTED
    const lockedEdit = await request(app.getHttpServer())
      .patch(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ title: 'محاولة تعديل قبل الإرجاع' })
      .expect(409);
    expect(lockedEdit.body).toMatchObject({
      code: COURSE_ERROR_CODES.COURSE_NOT_EDITABLE,
    });

    const directResubmit = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/submit`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .expect(409);
    expect(directResubmit.body).toMatchObject({
      code: COURSE_ERROR_CODES.COURSE_INVALID_STATUS_TRANSITION,
    });

    // Return to DRAFT preserves rejectionReason so Teacher sees what to fix
    fakeClock.advanceMs(60_000);
    const returned = teacherCourseMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${courseId}/return-to-draft`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .expect(200)
      ).body,
    ).course;
    expect(returned.status).toBe('DRAFT');
    expect(returned.rejectionReason).toBe(rejectReason);
    expect(returned.submittedAt).toBeNull();

    // Teacher edits Course metadata, adds a Free Preview Lecture, and resubmits
    await request(app.getHttpServer())
      .patch(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        title: 'فيزياء الفصل الأول — النسخة المحدثة',
        description: 'شرح شامل مع محاضرة معاينة مجانية.',
      })
      .expect(200);

    await addLecture(teacher.accessCookie, courseId, sec.id, {
      title: 'مقدمة مجانية',
      isFree: true,
    });

    fakeClock.advanceMs(60_000);
    const resubmitted = teacherCourseMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${courseId}/submit`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .expect(200)
      ).body,
    ).course;
    expect(resubmitted.status).toBe('IN_REVIEW');
    expect(resubmitted.rejectionReason).toBeNull();
    expect(resubmitted.reviewedAt).toBeNull();

    // Admin approves -> PUBLISHED and distinct approval count becomes 1
    fakeClock.advanceMs(60_000);
    const approved = adminCourseDetailResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/admin/courses/${courseId}/approve`)
          .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
          .expect(200)
      ).body,
    ).course;
    expect(approved.status).toBe('PUBLISHED');
    expect(approved.adminApprovedAt).toBe('2026-12-15T10:04:00.000Z');
    expect(approved.teacherApprovedCoursesCount).toBe(1);
    expect(approved.sections[0]?.lectures).toHaveLength(2);
    expect(approved.sections[0]?.lectures[0]?.id).toBe(lec.id);

    // Public read succeeds immediately after approval and omits moderation fields
    const publicRes = await request(app.getHttpServer())
      .get(`/courses/${courseId}`)
      .expect(200);
    const publicAfterRejectJson = JSON.stringify(publicRes.body);
    expect(publicAfterRejectJson).not.toContain('rejectionReason');
    expect(publicAfterRejectJson).not.toContain('unpublishReason');
    expect(publicAfterRejectJson).not.toContain(rejectReason);
    const publicData = publicCourseDetailResponseSchema.parse(publicRes.body);
    expect(publicData.course.title).toBe('فيزياء الفصل الأول — النسخة المحدثة');
    expect(publicData.sections[0]?.lectures).toHaveLength(2);
  });

  it('transitions from Admin review on Courses 1-3 to immediate publish on Course 4 without inflating count on repeated approvals or republication', async () => {
    const catalog = await seedPhysicsOffering();
    const teacher = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'mod-threshold-teacher',
      sub: 'mod-threshold-teacher-sub',
      email: 'mod-threshold@mo3afer.com',
      displayName: 'أستاذ محمود',
      selections: [{ subjectId: catalog.subjectId, gradeId: catalog.gradeId }],
    });

    // Course 1 -> IN_REVIEW -> Admin approves (count = 1)
    const c1 = await createDraftCourse({
      teacherCookie: teacher.accessCookie,
      offeringId: catalog.offeringId,
      title: 'الكورس الأول',
    });
    await request(app.getHttpServer())
      .post(`/teacher/courses/${c1}/submit`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .expect(200);

    // Concurrent approvals serialize via row lock: one wins (200), the second gets 409
    const concurrentApprovals = await Promise.all([
      request(app.getHttpServer())
        .post(`/admin/courses/${c1}/approve`)
        .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`]),
      request(app.getHttpServer())
        .post(`/admin/courses/${c1}/approve`)
        .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`]),
    ]);
    const approvalStatuses = concurrentApprovals
      .map((res) => res.status)
      .sort((a, b) => a - b);
    expect(approvalStatuses).toEqual([200, 409]);
    const conflictApproval = concurrentApprovals.find(
      (res) => res.status === 409,
    );
    expect(conflictApproval?.body).toMatchObject({
      code: COURSE_ERROR_CODES.COURSE_INVALID_STATUS_TRANSITION,
    });

    // Repeated approval attempt -> 409; Teacher unpublish + republish -> still 1; Admin unpublish + republish -> still 1
    const repeatApprove = await request(app.getHttpServer())
      .post(`/admin/courses/${c1}/approve`)
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .expect(409);
    expect(repeatApprove.body).toMatchObject({
      code: COURSE_ERROR_CODES.COURSE_INVALID_STATUS_TRANSITION,
    });

    await request(app.getHttpServer())
      .post(`/teacher/courses/${c1}/unpublish`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .expect(200);
    await request(app.getHttpServer())
      .post(`/teacher/courses/${c1}/republish`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .expect(200);

    await request(app.getHttpServer())
      .post(`/admin/courses/${c1}/unpublish`)
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .send({ reason: 'مراجعة دورية' })
      .expect(200);
    await request(app.getHttpServer())
      .post(`/admin/courses/${c1}/republish`)
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .expect(200);

    // Course 2 -> IN_REVIEW -> Admin approves (count = 2)
    const c2 = await createDraftCourse({
      teacherCookie: teacher.accessCookie,
      offeringId: catalog.offeringId,
      title: 'الكورس الثاني',
    });
    const sub2 = teacherCourseMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${c2}/submit`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .expect(200)
      ).body,
    ).course;
    expect(sub2.status).toBe('IN_REVIEW');

    await request(app.getHttpServer())
      .post(`/admin/courses/${c2}/approve`)
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .expect(200);

    // Confirm Teacher count is 2 before Course 3
    const listBefore3 = teacherCoursesResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .get('/teacher/courses')
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .expect(200)
      ).body,
    );
    expect(listBefore3.approvedCoursesCount).toBe(2);

    // Course 3 MUST still go to IN_REVIEW (only 2 distinct approvals so far, despite Course 1 republications)
    const c3 = await createDraftCourse({
      teacherCookie: teacher.accessCookie,
      offeringId: catalog.offeringId,
      title: 'الكورس الثالث',
    });
    const sub3 = teacherCourseMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${c3}/submit`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .expect(200)
      ).body,
    ).course;
    expect(sub3.status).toBe('IN_REVIEW');
    await request(app.getHttpServer()).get(`/courses/${c3}`).expect(404);

    // Approve Course 3 -> count reaches 3
    fakeClock.advanceMs(60_000);
    const approve3 = adminCourseDetailResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/admin/courses/${c3}/approve`)
          .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
          .expect(200)
      ).body,
    ).course;
    expect(approve3.teacherApprovedCoursesCount).toBe(3);

    // Course 4 -> publishes immediately upon submission without Admin review!
    const c4 = await createDraftCourse({
      teacherCookie: teacher.accessCookie,
      offeringId: catalog.offeringId,
      title: 'الكورس الرابع التلقائي',
    });
    const sec4 = await addSection(teacher.accessCookie, c4, 'الوحدة التمهيدية');
    await addLecture(teacher.accessCookie, c4, sec4.id, {
      title: 'محاضرة الانطلاق',
      isFree: true,
    });

    fakeClock.advanceMs(60_000);
    const expectedPublishedAt = fakeClock.now().toISOString();
    const sub4 = teacherCourseMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${c4}/submit`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .expect(200)
      ).body,
    ).course;
    expect(sub4.status).toBe('PUBLISHED');
    expect(sub4.publishedAt).toBe(expectedPublishedAt);
    expect(sub4.adminApprovedAt).toBeNull();

    // Count remains 3 (auto-publish doesn't mint a fake Admin approval)
    const detail4 = teacherCourseDetailResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .get(`/teacher/courses/${c4}`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .expect(200)
      ).body,
    );
    expect(detail4.approvedCoursesCount).toBe(3);

    // Direct public GET on Course 4 returns 200 immediately
    const pub4 = publicCourseDetailResponseSchema.parse(
      (await request(app.getHttpServer()).get(`/courses/${c4}`).expect(200))
        .body,
    );
    expect(pub4.course.title).toBe('الكورس الرابع التلقائي');
    expect(pub4.sections[0]?.lectures[0]?.title).toBe('محاضرة الانطلاق');
  });

  async function setupCourse() {
    const { admin, subjectId, gradeId, offeringId } =
      await seedPhysicsOffering();
    const teacher = await approveTeacher({
      adminCookie: admin.accessCookie,
      code: 'rollover',
      sub: 'rollover',
      email: 'rollover@mo3afer.com',
      displayName: 'أستاذ كريم',
      selections: [{ subjectId, gradeId }],
    });
    const teacherCookie = teacher.accessCookie;
    const id = await createDraftCourse({
      teacherCookie,
      offeringId,
      title: 'أساسيات الفيزياء',
      description: 'شرح وتدريب',
    });
    const section = await addSection(teacherCookie, id, 'الموجات');
    const free = await addLecture(teacherCookie, id, section.id, {
      title: 'الضوء',
      isFree: true,
    });
    const cookie = 'ma3afer_access=' + teacherCookie;
    const server = request(app.getHttpServer());
    const open = async (courseId: string) =>
      teacherCourseDetailResponseSchema.parse(
        (
          await server
            .get('/teacher/courses/' + courseId)
            .set('Cookie', cookie)
            .expect(200)
        ).body,
      );
    const clone = async () =>
      teacherCourseMutationResponseSchema.parse(
        (
          await server
            .post(`/teacher/courses/${id}/clone`)
            .set('Cookie', cookie)
            .send({ academicYear: '2027/2028' })
            .expect(201)
        ).body,
      ).course;
    return {
      admin,
      teacherCookie,
      cookie,
      id,
      section,
      free,
      server,
      open,
      clone,
    };
  }

  it('reopens a named Package with its price and selected Lectures in the Teacher Course', async () => {
    const { id, teacherCookie, cookie, free, server, open } =
      await setupCourse();
    const section = await addSection(teacherCookie, id, 'التيار');
    const paid = await addLecture(teacherCookie, id, section.id, {
      title: 'قانون أوم',
      isFree: false,
      pricePiasters: 3000,
    });
    const input = {
      name: 'باقة نوفمبر',
      pricePiasters: 2050,
      lectureIds: [free.id, paid.id],
    };
    const created = await server
      .post(`/teacher/courses/${id}/packages`)
      .set('Cookie', cookie)
      .send(input)
      .expect(201);
    const saved = coursePackageSchema.parse(created.body);
    expect(saved).toEqual({ ...input, id: saved.id });
    expect((await open(id)).packages).toEqual([saved]);
  });

  it('edits a Package in place, replacing its name, price and membership', async () => {
    const { id, section, free, teacherCookie, cookie, server, open } =
      await setupCourse();
    const second = await addLecture(teacherCookie, id, section.id, {
      title: 'انعكاس الضوء',
      isFree: false,
      pricePiasters: 4000,
    });
    const path = `/teacher/courses/${id}/packages`;
    await server
      .post(path)
      .set('Cookie', cookie)
      .send({ name: 'باقة الضوء', pricePiasters: 1050, lectureIds: [free.id] })
      .expect(201);
    const [saved] = (await open(id)).packages;
    const edit = {
      name: 'باقة المراجعة',
      pricePiasters: 3250,
      lectureIds: [second.id],
    };
    await server
      .put(path + '/' + saved.id)
      .set('Cookie', cookie)
      .send(edit)
      .expect(200);
    expect((await open(id)).packages).toEqual([{ id: saved.id, ...edit }]);
  });

  it('uses the configured paid Lecture minimum for Packages and preserves saved data after invalid edits', async () => {
    const { id, free, server, cookie, open } = await setupCourse();
    await prisma.platformSetting.update({
      where: { id: 'default' },
      data: { minPricePiasters: 2351 },
    });
    const path = `/teacher/courses/${id}/packages`;
    const valid = {
      name: 'باقة الموجات',
      pricePiasters: 2351,
      lectureIds: [free.id],
    };
    await server.post(path).set('Cookie', cookie).send(valid).expect(201);
    const [saved] = (await open(id)).packages;
    await server
      .put(path + '/' + saved.id)
      .set('Cookie', cookie)
      .send({ ...valid, name: '   ', pricePiasters: 3000 })
      .expect(400);
    for (const pricePiasters of [2350, 2351.5, '2351', 0, -1, 2147483648]) {
      const invalid = { ...valid, name: 'باقة أخرى', pricePiasters };
      await server
        .put(path + '/' + saved.id)
        .set('Cookie', cookie)
        .send(invalid)
        .expect(400);
      await server.post(path).set('Cookie', cookie).send(invalid).expect(400);
    }
    expect((await open(id)).packages).toEqual([{ ...valid, id: saved.id }]);
  });

  it('rejects duplicate, empty and cross-Course Package memberships without changing the saved Package', async () => {
    const { id, free, server, cookie, open, clone } = await setupCourse();
    const other = await clone();
    const foreign = (await open(other.id)).sections[0].lectures[0];
    const path = `/teacher/courses/${id}/packages`;
    const valid = {
      name: 'باقة الضوء',
      pricePiasters: 3500,
      lectureIds: [free.id],
    };
    await server.post(path).set('Cookie', cookie).send(valid).expect(201);
    const [saved] = (await open(id)).packages;
    for (const lectureIds of [[], [free.id, free.id], [free.id, foreign.id]]) {
      const invalid = { ...valid, name: 'اسم بديل', lectureIds };
      await server.post(path).set('Cookie', cookie).send(invalid).expect(400);
      await server
        .put(path + '/' + saved.id)
        .set('Cookie', cookie)
        .send(invalid)
        .expect(400);
    }
    await server
      .put(`/teacher/courses/${other.id}/packages/${saved.id}`)
      .set('Cookie', cookie)
      .send({ ...valid, lectureIds: [foreign.id] })
      .expect(404);
    expect((await open(id)).packages).toEqual([saved]);
  });

  it('publishes only public Package members and hides empty Packages and unpublished Courses', async () => {
    const { id, free, admin, section, server, teacherCookie, cookie, open } =
      await setupCourse();
    const paid = await addLecture(teacherCookie, id, section.id, {
      title: 'الانكسار',
      isFree: false,
      pricePiasters: 3500,
    });
    await uploadVideo(teacherCookie, id, section.id, paid.id);
    const adminCookie = 'ma3afer_access=' + admin.accessCookie;
    const path = `/teacher/courses/${id}`;
    const landing = `/courses/${id}`;
    const input = {
      name: 'باقة البصريات',
      pricePiasters: 3300,
      lectureIds: [free.id, paid.id],
    };
    await server
      .post(path + '/packages')
      .set('Cookie', cookie)
      .send(input)
      .expect(201);
    await server.get(landing).expect(404);
    await server
      .post(path + '/submit')
      .set('Cookie', cookie)
      .expect(200);
    await server
      .post('/admin' + landing + '/approve')
      .set('Cookie', adminCookie)
      .expect(200);
    const [saved] = (await open(id)).packages;
    const edit = { ...input, pricePiasters: 3299 };
    await server
      .put(path + '/packages/' + saved.id)
      .set('Cookie', cookie)
      .send(edit)
      .expect(200);
    const published = await server.get(landing).expect(200);
    expect(published.body).toMatchObject({
      packages: [{ id: saved.id, ...edit }],
    });
    const hide = (lectureId: string) =>
      server
        .post(`/admin/courses/${id}/lectures/${lectureId}/unpublish`)
        .set('Cookie', adminCookie)
        .send({ reason: 'مراجعة المحتوى' })
        .expect(200);
    await hide(free.id);
    const visible = await server.get(landing).expect(200);
    expect(visible.body).toHaveProperty('packages', [
      { ...edit, id: saved.id, lectureIds: [paid.id] },
    ]);
    expect(JSON.stringify(visible.body)).not.toContain(free.id);
    await hide(paid.id);
    expect((await server.get(landing).expect(200)).body).toHaveProperty(
      'packages',
      [],
    );
    expect((await open(id)).packages).toEqual([{ id: saved.id, ...edit }]);
    await server
      .post(path + '/unpublish')
      .set('Cookie', cookie)
      .expect(200);
    await server.get(landing).expect(404);
  });

  it('requires repricing a cloned paid Lecture below the new minimum before submission', async () => {
    const { admin, teacherCookie, cookie, id, section, server, open, clone } =
      await setupCourse();
    await addLecture(teacherCookie, id, section.id, {
      title: 'الصوت',
      isFree: false,
      pricePiasters: 3500,
    });
    await server
      .put('/admin/content-limits')
      .set('Cookie', 'ma3afer_access=' + admin.accessCookie)
      .send({
        minPricePiasters: 3501,
        maxEarlyExpiryDays: 0,
        maxLateExpiryDays: 0,
        minViewLimit: 5,
        maxViewLimit: 6,
      })
      .expect(200);
    const draft = await clone();
    const submit = () =>
      server
        .post('/teacher/courses/' + draft.id + '/submit')
        .set('Cookie', cookie);
    await submit().expect(409);
    const copy = await open(draft.id);
    expect(copy.course.status).toBe('DRAFT');
    const [preview, paid] = copy.sections[0].lectures;
    expect(preview).toMatchObject({ isFree: true, pricePiasters: null });
    expect(paid).toMatchObject({ pricePiasters: 3500, viewLimit: 5 });
    await server
      .patch(
        `/teacher/courses/${draft.id}/sections/${paid.sectionId}/lectures/${paid.id}`,
      )
      .set('Cookie', cookie)
      .send({ pricePiasters: 3501 })
      .expect(200);
    await submit().expect(200);
    expect((await open(id)).sections[0].lectures[1].pricePiasters).toBe(3500);
  });

  it('clones a published Course into an independently editable DRAFT for a different Academic Year and submits normally', async () => {
    const { admin, teacherCookie, cookie, id, section, server, open, clone } =
      await setupCourse();
    await addLecture(teacherCookie, id, section.id, {
      title: 'الصوت',
      isFree: false,
      pricePiasters: 3500,
    });
    await addSection(teacherCookie, id, 'الكهربية');
    await server
      .post(`/teacher/courses/${id}/submit`)
      .set('Cookie', cookie)
      .expect(200);
    await server
      .post(`/admin/courses/${id}/approve`)
      .set('Cookie', 'ma3afer_access=' + admin.accessCookie)
      .expect(200);
    const original = await open(id);
    for (const academicYear of ['2025/2026', '2026/2027', '2027/2030']) {
      await server
        .post(`/teacher/courses/${id}/clone`)
        .set('Cookie', cookie)
        .send({ academicYear })
        .expect(400);
    }
    const draft = await clone();
    expect(draft).toMatchObject({
      title: 'أساسيات الفيزياء',
      description: 'شرح وتدريب',
      academicYear: '2027/2028',
      status: 'DRAFT',
      adminApprovedAt: null,
      submittedAt: null,
      publishedAt: null,
      subjectOfferingId: original.course.subjectOfferingId,
    });
    const copy = await open(draft.id);
    expect(copy.sections).toMatchObject([
      {
        title: 'الموجات',
        lectures: [
          { title: 'الضوء', isFree: true, pricePiasters: null },
          { title: 'الصوت', isFree: false, pricePiasters: 3500 },
        ],
      },
      { title: 'الكهربية', lectures: [] },
    ]);
    await server
      .patch(`/teacher/courses/${draft.id}/sections/${copy.sections[0].id}`)
      .set('Cookie', cookie)
      .send({ title: 'موجات الضوء' })
      .expect(200);
    expect((await open(draft.id)).sections[0].title).toBe('موجات الضوء');
    await server
      .post(`/teacher/courses/${draft.id}/submit`)
      .set('Cookie', cookie)
      .expect(200);
    expect((await open(draft.id)).course.status).toBe('IN_REVIEW');
    expect(await open(id)).toEqual(original);
  });

  it('reports a failed PDF attempt to its clone and keeps a subsequent retry independent', async () => {
    const { cookie, id, section, free, server, open, clone } =
      await setupCourse();
    const items = `/teacher/courses/${id}/sections/${section.id}/lectures/${free.id}/items`;
    const file = {
      fileName: 'notes.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: SAMPLE_PDF_BYTES.length,
      checksumSha256: sha256Base64(SAMPLE_PDF_BYTES),
    };
    const attempt = lectureAttachmentUploadResponseSchema.parse(
      (
        await server
          .post(items + '/attachments')
          .set('Cookie', cookie)
          .send({ title: 'المراجعة', ...file })
          .expect(201)
      ).body,
    );
    const draft = await clone();
    const url = items + '/' + attempt.item.id + '/attachment';
    await server
      .post(url + '/upload-failed')
      .set('Cookie', cookie)
      .send({ attemptId: attempt.attemptId })
      .expect(200);
    await server
      .post(url + '/retry')
      .set('Cookie', cookie)
      .send(file)
      .expect(200);
    const status = async (courseId: string) =>
      (await open(courseId)).sections[0].lectures[0].items[0].attachment
        ?.status;
    expect(await status(id)).toBe('UPLOADING');
    expect(await status(draft.id)).toBe('FAILED');
  });

  it('selects a Quiz Gate from the same Lecture, remaps it on clone and can remove it', async () => {
    const { teacherCookie, cookie, id, section, server, open, clone } =
      await setupCourse();
    const paid = await addLecture(teacherCookie, id, section.id, {
      title: 'الموجات',
      isFree: false,
      pricePiasters: 5000,
    });
    const path =
      '/teacher/courses/' + id + '/sections/' + section.id + '/lectures/';
    const addQuiz = async (lectureId: string, title: string) =>
      teacherLectureQuizMutationResponseSchema.parse(
        (
          await server
            .post(path + lectureId + '/items/quizzes')
            .set('Cookie', cookie)
            .send({
              title,
              passingScorePercent: 75,
              timeLimitMinutes: null,
              shuffleQuestions: false,
              shuffleOptions: false,
              questions: [
                {
                  type: 'TRUE_FALSE',
                  prompt: 'الصوت موجة ميكانيكية',
                  options: [
                    { text: 'صح', isCorrect: true },
                    { text: 'خطأ', isCorrect: false },
                  ],
                },
              ],
            })
            .expect(201)
        ).body,
      ).item;
    await addQuiz(paid.id, 'التدريب الأول');
    const selected = await addQuiz(paid.id, 'التدريب الثاني');
    const update = (lectureId: string, quizGateItemId: string | null) =>
      server
        .patch(path + lectureId)
        .set('Cookie', cookie)
        .send({ quizGateItemId });
    expect((await update(paid.id, paid.id).expect(400)).body).toMatchObject({
      code: 'VALIDATION_ERROR',
      fieldErrors: { quizGateItemId: 'اختر اختبارًا من هذه المحاضرة.' },
    });
    await update(
      (await open(id)).sections[0].lectures[0].id,
      selected.id,
    ).expect(400);
    await update(paid.id, selected.id).expect(200);
    const read = async (courseId: string) =>
      (await open(courseId)).sections[0].lectures[1];
    expect(await read(id)).toMatchObject({ quizGateItemId: selected.id });
    const copy = await read((await clone()).id);
    expect(copy.items[1].id).not.toBe(selected.id);
    expect(copy).toMatchObject({ quizGateItemId: copy.items[1].id });
    await update(paid.id, null).expect(200);
    expect(await read(id)).not.toHaveProperty('quizGateItemId');
  });

  it('keeps mixed Lecture Items and rich Quiz content independent when cloning', async () => {
    const { teacherCookie, cookie, id, section, free, server, open, clone } =
      await setupCourse();
    const path = `/teacher/courses/${id}/sections/${section.id}/lectures/${free.id}`;
    await uploadVideo(teacherCookie, id, section.id, free.id);
    const pdf = lectureAttachmentUploadResponseSchema.parse(
      (
        await server
          .post(path + '/items/attachments')
          .set('Cookie', cookie)
          .send({
            title: 'ملزمة المراجعة',
            fileName: 'revision.pdf',
            mimeType: 'application/pdf',
            fileSizeBytes: SAMPLE_PDF_BYTES.length,
            checksumSha256: sha256Base64(SAMPLE_PDF_BYTES),
          })
          .expect(201)
      ).body,
    );
    const pendingCopy = await clone();
    fakeBunnyStorage.simulateBrowserDirectPut(
      pdf.upload,
      SAMPLE_PDF_BYTES,
      fakeClock.now(),
    );
    await server
      .post(`${path}/items/${pdf.item.id}/attachment/upload-complete`)
      .set('Cookie', cookie)
      .send({ attemptId: pdf.attemptId })
      .expect(200);
    expect(
      (await open(pendingCopy.id)).sections[0].lectures[0].items[1].attachment
        ?.status,
    ).toBe('READY');
    const image = lectureQuizImageUploadResponseSchema.parse(
      (
        await server
          .post(path + '/quiz-images')
          .set('Cookie', cookie)
          .send({
            fileName: 'diagram.png',
            mimeType: 'image/png',
            fileSizeBytes: SAMPLE_PNG_BYTES.length,
            checksumSha256: sha256Base64(SAMPLE_PNG_BYTES),
          })
          .expect(201)
      ).body,
    );
    fakeBunnyStorage.simulateBrowserDirectPut(
      image.upload,
      SAMPLE_PNG_BYTES,
      fakeClock.now(),
    );
    await server
      .post(`${path}/quiz-images/${image.image.id}/upload-complete`)
      .set('Cookie', cookie)
      .send({ attemptId: image.attemptId })
      .expect(200);
    const settings = {
      passingScorePercent: 75,
      timeLimitMinutes: 10,
      shuffleQuestions: true,
      shuffleOptions: false,
    };
    const quizBody = (imageId: string, prompt: string) => ({
      title: 'تدريب الموجات',
      ...settings,
      questions: [
        {
          type: 'MCQ',
          prompt,
          imageId,
          options: [
            { text: '$x^2$', isCorrect: false },
            { text: '', imageId, isCorrect: true },
          ],
        },
        {
          type: 'TRUE_FALSE',
          prompt: 'الصوت موجة ميكانيكية',
          options: [
            { text: 'صح', isCorrect: true },
            { text: 'خطأ', isCorrect: false },
          ],
        },
      ],
    });
    const prompt = 'ما قيمة $x$ في الرسم؟';
    const quiz = teacherLectureQuizMutationResponseSchema.parse(
      (
        await server
          .post(path + '/items/quizzes')
          .set('Cookie', cookie)
          .send(quizBody(image.image.id, prompt))
          .expect(201)
      ).body,
    );
    const readQuiz = async (url: string) =>
      teacherLectureQuizDetailResponseSchema.parse(
        (await server.get(url).set('Cookie', cookie).expect(200)).body,
      ).quiz;
    const original = await open(id);
    const draft = await clone();
    const first = (await open(draft.id)).sections[0];
    const lecture = first.lectures[0];
    expect(lecture.items).toMatchObject([
      { type: 'VIDEO', video: { status: 'READY', durationSeconds: 615 } },
      {
        type: 'ATTACHMENT',
        attachment: { status: 'READY', fileName: 'revision.pdf' },
      },
      { type: 'QUIZ', quiz: { ...settings, questionCount: 2 } },
    ]);
    const [video, attachment, item] = lecture.items;
    const items = `/teacher/courses/${draft.id}/sections/${first.id}/lectures/${lecture.id}/items`;
    await server
      .post(`${items}/${video.id}/video/playback`)
      .set('Cookie', cookie)
      .expect(200);
    await server
      .post(`${items}/${attachment.id}/attachment/access`)
      .set('Cookie', cookie)
      .expect(200);
    const url = `${items}/${item.id}/quiz`;
    const copied = await readQuiz(url);
    const diagram = copied.questions[0].image!;
    expect(diagram.id).not.toBe(image.image.id);
    expect(
      fakeBunnyStorage.requestCdnUrl(diagram.url, fakeClock.now()).body,
    ).toEqual(SAMPLE_PNG_BYTES);
    expect(copied.questions).toMatchObject([
      {
        prompt,
        options: [
          { text: '$x^2$', isCorrect: false },
          { image: { id: diagram.id }, isCorrect: true },
        ],
      },
      { type: 'TRUE_FALSE', prompt: 'الصوت موجة ميكانيكية' },
    ]);
    const edit = quizBody(diagram.id, 'سؤال جديد');
    await server.put(url).set('Cookie', cookie).send(edit).expect(200);
    await server
      .post(items + '/quizzes')
      .set('Cookie', cookie)
      .send(edit)
      .expect(201);
    expect((await readQuiz(url)).questions[0].prompt).toBe('سؤال جديد');
    expect((await open(draft.id)).sections[0].lectures[0].items).toHaveLength(
      4,
    );
    expect(await open(id)).toEqual(original);
    expect(await readQuiz(`${path}/items/${quiz.item.id}/quiz`)).toEqual(
      quiz.quiz,
    );
  });

  it('finishes processing a Video in both the original Course and its clone', async () => {
    const { teacherCookie, id, section, free, server, open, clone } =
      await setupCourse();
    const { bunnyVideoId } = await uploadVideo(
      teacherCookie,
      id,
      section.id,
      free.id,
      'PROCESSING',
    );
    const draft = await clone();
    fakeBunnyStream.setVideoState(bunnyVideoId, {
      phase: 'FINISHED',
      transcodingComplete: true,
      drmReady: true,
      encodeProgress: 100,
      durationSeconds: 485,
    });
    const raw = JSON.stringify({
      VideoLibraryId: Number(fakeBunnyStream.libraryId),
      VideoGuid: bunnyVideoId,
      Status: 3,
    });
    await server
      .post('/webhooks/bunny/stream')
      .set('Content-Type', 'application/json')
      .set('X-BunnyStream-Signature', fakeBunnyStream.signWebhookPayload(raw))
      .send(raw)
      .expect(200);
    for (const courseId of [id, draft.id]) {
      expect(
        (await open(courseId)).sections[0].lectures[0].items[0].video?.status,
      ).toBe('READY');
    }
  });

  it('discovers published Courses by offering or Teacher, Subject and Course terms until unpublished', async () => {
    const { admin, subjectId, gradeId, offeringId } =
      await seedPhysicsOffering();
    const teacher = await approveTeacher({
      adminCookie: admin.accessCookie,
      code: 'catalog',
      sub: 'catalog',
      email: 'catalog@mo3afer.com',
      displayName: 'أستاذ نادر',
      selections: [{ subjectId, gradeId }],
    });
    const server = request(app.getHttpServer());
    const teacherCookie = teacher.accessCookie;
    const courseId = await createDraftCourse({
      teacherCookie,
      offeringId,
      title: 'الكهربية',
    });
    const browse = {
      gradeId,
      trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
      subjectId,
    };
    const discover = (query: PublicCourseQuery) =>
      server
        .get('/courses')
        .query(query)
        .expect(200)
        .expect('Cache-Control', 'no-store');
    expect((await discover(browse)).body).toEqual({
      teachers: [],
      courses: [],
    });
    await server
      .post(`/teacher/courses/${courseId}/submit`)
      .set('Cookie', `ma3afer_access=${teacherCookie}`)
      .expect(200);
    await server
      .post(`/admin/courses/${courseId}/approve`)
      .set('Cookie', `ma3afer_access=${admin.accessCookie}`)
      .expect(200);
    for (const query of [
      browse,
      { q: 'نادر' },
      { q: 'فيزياء' },
      { q: ' كهربي ' },
    ]) {
      expect((await discover(query)).body).toEqual({
        teachers:
          'q' in query && query.q === 'نادر'
            ? [{ id: teacher.userId, displayName: 'أستاذ نادر' }]
            : [],
        courses: [
          {
            id: courseId,
            title: 'الكهربية',
            academicYear: '2026/2027',
            teacher: { id: teacher.userId, displayName: 'أستاذ نادر' },
            grade: 'الصف الثالث الثانوي',
            track: 'علمي علوم',
            subject: 'الفيزياء',
          },
        ],
      });
    }
    for (const query of [
      { ...browse, gradeId: GRADE_IDS.SECONDARY_2 },
      { ...browse, trackId: TRACK_IDS.SCIENTIFIC_MATH },
      { ...browse, subjectId: PLACEHOLDER_UUID },
      { q: 'أحياء' },
      { q: '%' },
    ]) {
      expect((await discover(query)).body).toEqual({
        teachers: [],
        courses: [],
      });
    }
    await server
      .post(`/teacher/courses/${courseId}/unpublish`)
      .set('Cookie', `ma3afer_access=${teacherCookie}`)
      .expect(200);
    // The Teacher's public profile remains searchable without the unpublished Course.
    expect((await discover({ q: 'نادر' })).body).toEqual({
      teachers: [{ id: teacher.userId, displayName: 'أستاذ نادر' }],
      courses: [],
    });
    expect((await discover({ q: 'الكهربية' })).body).toEqual({
      teachers: [],
      courses: [],
    });
    expect((await discover(browse)).body).toEqual({
      teachers: [],
      courses: [],
    });
  });

  it('shows only published Courses and published Free Previews on the signed-out Teacher profile as moderation changes', async () => {
    const { admin, subjectId, gradeId, offeringId } =
      await seedPhysicsOffering();
    const teacher = await approveTeacher({
      adminCookie: admin.accessCookie,
      code: 'profile-listings',
      sub: 'profile-listings',
      email: 'listings@mo3afer.com',
      displayName: 'أستاذ نادر',
      selections: [{ subjectId, gradeId }],
    });
    const teacherCookie = teacher.accessCookie;
    const courseId = await createDraftCourse({
      teacherCookie,
      offeringId,
      title: 'الكهربية',
    });
    const section = await addSection(teacherCookie, courseId, 'الوحدة الأولى');
    const free = await addLecture(teacherCookie, courseId, section.id, {
      title: 'قانون أوم',
      isFree: true,
    });
    await addLecture(teacherCookie, courseId, section.id, {
      title: 'التيار',
      isFree: false,
      pricePiasters: 3500,
    });

    const server = request(app.getHttpServer());
    const read = () =>
      server
        .get(`/teachers/${teacher.userId}`)
        .expect('Cache-Control', 'no-store')
        .expect(200);
    const profile = {
      id: teacher.userId,
      displayName: 'أستاذ نادر',
      bio: null,
      introVideoUrl: null,
      courses: [],
    };
    expect((await read()).body).toEqual(profile);
    await server
      .post(`/teacher/courses/${courseId}/submit`)
      .set('Cookie', `ma3afer_access=${teacherCookie}`)
      .expect(200);
    const adminCookie = `ma3afer_access=${admin.accessCookie}`;
    await server
      .post(`/admin/courses/${courseId}/approve`)
      .set('Cookie', adminCookie)
      .expect(200);
    const getCourseTeacher = async () => {
      const response = await server.get(`/courses/${courseId}`).expect(200);
      return publicCourseDetailResponseSchema.parse(response.body).course
        .teacher;
    };
    expect((await getCourseTeacher()).hasPublicProfile).toBe(true);
    const course = { id: courseId, title: 'الكهربية' };
    expect((await read()).body).toEqual({
      ...profile,
      courses: [
        { ...course, freePreviews: [{ id: free.id, title: 'قانون أوم' }] },
      ],
    });

    await server
      .post(`/admin/courses/${courseId}/lectures/${free.id}/unpublish`)
      .set('Cookie', adminCookie)
      .send({ reason: 'مراجعة المحاضرة المجانية' })
      .expect(200);
    expect((await read()).body).toEqual({
      ...profile,
      courses: [{ ...course, freePreviews: [] }],
    });
    await server
      .post(`/teacher/courses/${courseId}/unpublish`)
      .set('Cookie', `ma3afer_access=${teacherCookie}`)
      .expect(200);
    expect((await read()).body).toEqual(profile);

    await server
      .post(`/teacher/courses/${courseId}/republish`)
      .set('Cookie', `ma3afer_access=${teacherCookie}`)
      .expect(200);
    await promoteUserToAdmin(prisma, 'listings@mo3afer.com');
    await server.get(`/teachers/${teacher.userId}`).expect(404);
    expect((await getCourseTeacher()).hasPublicProfile).toBe(false);
  });

  it('lets approved Teachers update only their own Teacher profile and keeps application details private', async () => {
    const { admin, subjectId, gradeId } = await seedPhysicsOffering();
    const approve = (code: string, phone: string) =>
      approveTeacher({
        adminCookie: admin.accessCookie,
        code,
        sub: code,
        phone,
        email: `${code}@mo3afer.com`,
        displayName: code,
        selections: [{ subjectId, gradeId }],
      });
    const owner = await approve('owner', '01012345678');
    const other = await approve('other', '01012345679');
    const server = request(app.getHttpServer());
    const read = () => server.get(`/teachers/${owner.userId}`).expect(200);
    const save = (cookie: string) =>
      server.put('/teacher/profile').set('Cookie', `ma3afer_access=${cookie}`);
    const initial = {
      bio: 'مدرس فيزياء',
      introVideoUrl: 'https://example.org/intro',
    };
    await save(owner.accessCookie).send(initial).expect(200, initial);
    for (const introVideoUrl of [
      'not a URL',
      'http://example.org/intro',
      'https://user@example.org/intro',
    ]) {
      await save(owner.accessCookie)
        .send({ ...initial, introVideoUrl })
        .expect(400);
    }
    await save(other.accessCookie)
      .send({ ...initial, teacherId: owner.userId, bio: 'تغيير' })
      .expect(400);
    await save(other.accessCookie)
      .send({ bio: 'معلم آخر', introVideoUrl: null })
      .expect(200);
    const identity = { id: owner.userId, displayName: 'owner', courses: [] };
    expect((await read()).body).toEqual({ ...identity, ...initial });

    const updated = {
      bio: 'أشرح الفيزياء الحديثة',
      introVideoUrl: 'https://example.org/new',
    };
    await save(owner.accessCookie).send(updated).expect(200);
    expect((await read()).body).toEqual({ ...identity, ...updated });
    const dashboard = await server
      .get('/teacher/dashboard')
      .set('Cookie', `ma3afer_access=${owner.accessCookie}`)
      .expect(200);
    expect(dashboard.body).toHaveProperty('profile', updated);
    await save(owner.accessCookie)
      .send({ bio: null, introVideoUrl: null })
      .expect(200);
    expect((await read()).body).toEqual({
      ...identity,
      bio: null,
      introVideoUrl: null,
    });
  });

  async function uploadVideo(
    teacherCookie: string,
    courseId: string,
    sectionId: string,
    lectureId: string,
    status: 'READY' | 'PROCESSING' = 'READY',
  ) {
    const items = `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items`;
    const cookie = [`ma3afer_access=${teacherCookie}`];
    const res = await request(app.getHttpServer())
      .post(`${items}/videos`)
      .set('Cookie', cookie)
      .send({
        title: 'فيديو الشرح الأول',
        fileName: 'lesson1.mp4',
        mimeType: 'video/mp4',
        fileSizeBytes: SAMPLE_VIDEO_BYTES.length,
      })
      .expect(201);
    const { item, upload } = lectureVideoUploadResponseSchema.parse(res.body);
    fakeBunnyStream.simulateBrowserTusUpload(
      upload,
      SAMPLE_VIDEO_BYTES,
      fakeClock.now(),
    );
    await request(app.getHttpServer())
      .post(`${items}/${item.id}/video/upload-complete`)
      .set('Cookie', cookie)
      .expect(200);
    const video = { itemId: item.id, bunnyVideoId: upload.videoId };
    if (status === 'PROCESSING') {
      return video;
    }
    fakeBunnyStream.setVideoState(upload.videoId, {
      phase: 'FINISHED',
      transcodingComplete: true,
      drmReady: true,
      encodeProgress: 100,
      durationSeconds: 615,
    });
    await request(app.getHttpServer())
      .post(`${items}/${item.id}/video/sync`)
      .set('Cookie', cookie)
      .expect(200);
    return video;
  }

  it('plays a READY Free Preview from the public Course outline while signed out and denies ineligible playback on the same route', async () => {
    const catalog = await seedPhysicsOffering();
    const teacher = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'preview-teacher',
      sub: 'preview-teacher-sub',
      email: 'preview-teacher@mo3afer.com',
      displayName: 'أستاذ نادر',
      selections: [{ subjectId: catalog.subjectId, gradeId: catalog.gradeId }],
    });
    const teacherCookie = teacher.accessCookie;
    const courseId = await createDraftCourse({
      teacherCookie,
      offeringId: catalog.offeringId,
      title: 'كورس الفيزياء',
    });
    const section = await addSection(teacherCookie, courseId, 'الوحدة الأولى');
    const free = await addLecture(teacherCookie, courseId, section.id, {
      title: 'مقدمة مجانية',
      isFree: true,
    });
    const ready = await uploadVideo(
      teacherCookie,
      courseId,
      section.id,
      free.id,
    );
    const processing = await uploadVideo(
      teacherCookie,
      courseId,
      section.id,
      free.id,
      'PROCESSING',
    );
    const paid = await addLecture(teacherCookie, courseId, section.id, {
      title: 'قانون أوم',
      isFree: false,
      pricePiasters: 3500,
    });
    const paidVideo = await uploadVideo(
      teacherCookie,
      courseId,
      section.id,
      paid.id,
    );
    const server = request(app.getHttpServer());
    const adminCookie = [`ma3afer_access=${catalog.admin.accessCookie}`];
    const playbackPath = (course: string, lecture: string, item: string) =>
      `/courses/${course}/lectures/${lecture}/items/${item}/video/playback`;
    await server
      .post(playbackPath(courseId, free.id, ready.itemId))
      .expect(404);

    await server
      .post(`/teacher/courses/${courseId}/submit`)
      .set('Cookie', [`ma3afer_access=${teacherCookie}`])
      .expect(200);
    await server
      .post(`/admin/courses/${courseId}/approve`)
      .set('Cookie', adminCookie)
      .expect(200);

    const landing = await server.get(`/courses/${courseId}`).expect(200);
    expect(landing.text).not.toContain('embedUrl');
    const outline = publicCourseDetailResponseSchema.parse(landing.body);
    const preview = outline.sections[0].lectures.find((l) => l.isFree)!;
    const video = preview.items.find((item) => item.video?.isReady)!;
    const path = playbackPath(outline.course.id, preview.id, video.id);
    const response = await server.post(path).expect(200);
    const viewer = await signInAsStudent('preview');
    await server
      .post(path)
      .set('Cookie', 'ma3afer_access=' + viewer.accessCookie)
      .expect(200);
    expect(whatsapp.sendCode).not.toHaveBeenCalled();
    expect(response.headers['cache-control']).toBe('no-store');
    const playback = freePreviewPlaybackResponseSchema
      .strict()
      .parse(response.body);
    expect(playback.drmEnabled).toBe(true);
    expect(
      fakeBunnyStream.verifyPlaybackUrl(
        playback.embedUrl,
        ready.bunnyVideoId,
        fakeClock.now(),
      ),
    ).toBe(true);
    expect(
      fakeBunnyStream.verifyPlaybackUrl(
        playback.embedUrl,
        ready.bunnyVideoId,
        new Date(playback.expiresAt),
      ),
    ).toBe(false);

    for (const deniedPath of [
      playbackPath(courseId, paid.id, paidVideo.itemId),
      playbackPath(courseId, free.id, paidVideo.itemId),
      playbackPath(courseId, free.id, processing.itemId),
      playbackPath(PLACEHOLDER_UUID, free.id, ready.itemId),
      playbackPath(courseId, PLACEHOLDER_UUID, ready.itemId),
    ]) {
      const denied = await server.post(deniedPath).expect(404);
      expect(denied.body).not.toHaveProperty('embedUrl');
    }

    await server
      .post(`/teacher/courses/${courseId}/unpublish`)
      .set('Cookie', [`ma3afer_access=${teacherCookie}`])
      .expect(200);
    await server.post(path).expect(404);
    await server
      .post(`/teacher/courses/${courseId}/republish`)
      .set('Cookie', [`ma3afer_access=${teacherCookie}`])
      .expect(200);
    await server.post(path).expect(200);
    await server
      .post(`/admin/courses/${courseId}/lectures/${free.id}/unpublish`)
      .set('Cookie', adminCookie)
      .send({ reason: 'مراجعة المحاضرة المجانية' })
      .expect(200);
    await server.post(path).expect(404);
  });

  it('publishes ordered outline without private data leaks, shows newly added Lectures immediately, and enforces Teacher/Admin unpublish & republication rules', async () => {
    const catalog = await seedPhysicsOffering();
    const teacher = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'mod-visibility-teacher',
      sub: 'mod-visibility-teacher-sub',
      email: 'private-teacher-email@mo3afer.com',
      displayName: 'أستاذ نادر',
      phone: '01087654321',
      selections: [{ subjectId: catalog.subjectId, gradeId: catalog.gradeId }],
    });

    const courseId = await createDraftCourse({
      teacherCookie: teacher.accessCookie,
      offeringId: catalog.offeringId,
      title: 'كورس الفيزياء الكامل للثانوية العامة',
      description: 'يشمل الفيديوهات والملفات والاختبارات.',
    });
    const sec1 = await addSection(
      teacher.accessCookie,
      courseId,
      'الوحدة الأولى: الكهربية',
    );
    const lec1 = await addLecture(teacher.accessCookie, courseId, sec1.id, {
      title: 'معاينة: التيار الكهربي',
      isFree: true,
    });
    const lec2 = await addLecture(teacher.accessCookie, courseId, sec1.id, {
      title: 'قانون أوم وقراءة الأجهزة',
      isFree: false,
      pricePiasters: 3500,
    });

    // Attach READY video + READY PDF + Quiz with answer keys inside lec1 while DRAFT
    await uploadVideo(teacher.accessCookie, courseId, sec1.id, lec1.id);

    const attRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sec1.id}/lectures/${lec1.id}/items/attachments`,
      )
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        title: 'ملزمة الشرح PDF',
        fileName: 'summary.pdf',
        mimeType: 'application/pdf',
        checksumSha256: sha256Base64(SAMPLE_PDF_BYTES),
        fileSizeBytes: SAMPLE_PDF_BYTES.length,
      })
      .expect(201);
    const attAttemptId = (attRes.body as { attemptId: string }).attemptId;
    const attItemId = (attRes.body as { item: { id: string } }).item.id;
    const attUpload = (
      attRes.body as {
        upload: Parameters<
          FakeBunnyStorageClient['simulateBrowserDirectPut']
        >[0];
      }
    ).upload;
    fakeBunnyStorage.simulateBrowserDirectPut(
      attUpload,
      SAMPLE_PDF_BYTES,
      fakeClock.now(),
    );
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sec1.id}/lectures/${lec1.id}/items/${attItemId}/attachment/upload-complete`,
      )
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ attemptId: attAttemptId })
      .expect(200);

    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sec1.id}/lectures/${lec1.id}/items/quizzes`,
      )
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        title: 'اختبار سريع على الدرس',
        passingScorePercent: 50,
        timeLimitMinutes: 15,
        shuffleQuestions: false,
        shuffleOptions: false,
        questions: [
          {
            type: 'TRUE_FALSE',
            prompt: 'وحدة شدة التيار هي الأمبير.',
            options: [
              { text: 'صح', isCorrect: true },
              { text: 'خطأ', isCorrect: false },
            ],
          },
        ],
      })
      .expect(201);

    // Submit & Admin approve
    await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/submit`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .expect(200);
    await request(app.getHttpServer())
      .post(`/admin/courses/${courseId}/approve`)
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .expect(200);

    // Public GET /courses/:courseId returns ordered outline & safe item summaries with NO private data leaks
    const pubRes = await request(app.getHttpServer())
      .get(`/courses/${courseId}`)
      .expect(200);
    expect(pubRes.headers['cache-control']).toBe('no-store');
    const pubJson = JSON.stringify(pubRes.body);
    expect(pubJson).not.toContain('private-teacher-email@mo3afer.com');
    expect(pubJson).not.toContain('01087654321');
    expect(pubJson).not.toContain('storageKey');
    expect(pubJson).not.toContain('bunnyVideoId');
    expect(pubJson).not.toContain('isCorrect');
    expect(pubJson).not.toContain('rejectionReason');
    expect(pubJson).not.toContain('unpublishReason');

    const pub = publicCourseDetailResponseSchema.parse(pubRes.body);
    expect(pub.course.teacher.displayName).toBe('أستاذ نادر');
    expect(
      pub.sections[0]?.lectures.map((l) => [l.id, l.isFree, l.pricePiasters]),
    ).toEqual([
      [lec1.id, true, null],
      [lec2.id, false, 3500],
    ]);
    expect(pub.sections[0]?.lectures[0]?.items).toMatchObject([
      {
        type: 'VIDEO',
        title: 'فيديو الشرح الأول',
        video: { durationSeconds: 615, isReady: true },
      },
      {
        type: 'ATTACHMENT',
        title: 'ملزمة الشرح PDF',
        attachment: { isReady: true },
      },
      {
        type: 'QUIZ',
        title: 'اختبار سريع على الدرس',
        quiz: { questionCount: 1, timeLimitMinutes: 15 },
      },
    ]);

    // Adding a new Lecture (and a new Section + Lecture) to an already-PUBLISHED Course publishes immediately!
    const lec3 = await addLecture(teacher.accessCookie, courseId, sec1.id, {
      title: 'محاضرة جديدة بعد النشر',
      isFree: false,
      pricePiasters: 4000,
    });
    const sec2 = await addSection(
      teacher.accessCookie,
      courseId,
      'الوحدة الثانية: المغناطيسية',
    );
    const lec4 = await addLecture(teacher.accessCookie, courseId, sec2.id, {
      title: 'مقدمة المجال المغناطيسي',
      isFree: true,
    });

    // Existing Section/Lecture edit & reorder remain locked on PUBLISHED Course
    const lockedRename = await request(app.getHttpServer())
      .patch(`/teacher/courses/${courseId}/sections/${sec1.id}`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ title: 'عنوان معدل غير مسموح' })
      .expect(409);
    expect(lockedRename.body).toMatchObject({
      code: COURSE_ERROR_CODES.COURSE_NOT_EDITABLE,
    });

    const lockedSectionReorder = await request(app.getHttpServer())
      .put(`/teacher/courses/${courseId}/sections/reorder`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ sectionIds: [sec2.id, sec1.id] })
      .expect(409);
    expect(lockedSectionReorder.body).toMatchObject({
      code: COURSE_ERROR_CODES.COURSE_NOT_EDITABLE,
    });

    const lockedLectureEdit = await request(app.getHttpServer())
      .patch(
        `/teacher/courses/${courseId}/sections/${sec1.id}/lectures/${lec1.id}`,
      )
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ title: 'تعديل عنوان محاضرة بعد النشر' })
      .expect(409);
    expect(lockedLectureEdit.body).toMatchObject({
      code: COURSE_ERROR_CODES.COURSE_NOT_EDITABLE,
    });

    const lockedLectureReorder = await request(app.getHttpServer())
      .put(`/teacher/courses/${courseId}/sections/${sec1.id}/lectures/reorder`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ lectureIds: [lec3.id, lec2.id, lec1.id] })
      .expect(409);
    expect(lockedLectureReorder.body).toMatchObject({
      code: COURSE_ERROR_CODES.COURSE_NOT_EDITABLE,
    });

    // Public Course outline and direct Lecture endpoint show new Lectures immediately!
    const afterAddPub = publicCourseDetailResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .get(`/courses/${courseId}`)
          .expect(200)
      ).body,
    );
    expect(afterAddPub.sections).toHaveLength(2);
    expect(afterAddPub.sections[0]?.lectures.map((l) => l.id)).toEqual([
      lec1.id,
      lec2.id,
      lec3.id,
    ]);
    expect(afterAddPub.sections[1]?.lectures.map((l) => l.id)).toEqual([
      lec4.id,
    ]);

    const directNewLec = publicCourseLectureDetailResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .get(`/courses/${courseId}/lectures/${lec3.id}`)
          .expect(200)
      ).body,
    );
    expect(directNewLec.lecture.title).toBe('محاضرة جديدة بعد النشر');
    expect(directNewLec.section.id).toBe(sec1.id);

    // Teacher unpublishes own Course -> public reads return 404; Teacher republishes -> 200
    const teacherUnpub = teacherCourseMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${courseId}/unpublish`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .expect(200)
      ).body,
    ).course;
    expect(teacherUnpub.status).toBe('UNPUBLISHED');
    expect(teacherUnpub.unpublishedByRole).toBe('TEACHER');

    await request(app.getHttpServer()).get(`/courses/${courseId}`).expect(404);
    await request(app.getHttpServer())
      .get(`/courses/${courseId}/lectures/${lec1.id}`)
      .expect(404);

    await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/republish`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .expect(200);
    await request(app.getHttpServer()).get(`/courses/${courseId}`).expect(200);

    // Admin unpublishes Course -> Teacher CANNOT republish (403 COURSE_REPUBLISH_FORBIDDEN), Admin CAN republish
    const adminUnpubReason = 'مراجعة إدارية لمحتوى الكورس.';
    const adminUnpub = adminCourseDetailResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/admin/courses/${courseId}/unpublish`)
          .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
          .send({ reason: adminUnpubReason })
          .expect(200)
      ).body,
    ).course;
    expect(adminUnpub.status).toBe('UNPUBLISHED');
    expect(adminUnpub.unpublishedByRole).toBe('ADMIN');
    expect(adminUnpub.unpublishReason).toBe(adminUnpubReason);

    await request(app.getHttpServer()).get(`/courses/${courseId}`).expect(404);

    const forbiddenRepublish = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/republish`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .expect(403);
    expect(forbiddenRepublish.body).toMatchObject({
      code: COURSE_ERROR_CODES.COURSE_REPUBLISH_FORBIDDEN,
    });
    await request(app.getHttpServer()).get(`/courses/${courseId}`).expect(404);

    await request(app.getHttpServer())
      .post(`/admin/courses/${courseId}/republish`)
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .expect(200);
    const afterAdminRepubRes = await request(app.getHttpServer())
      .get(`/courses/${courseId}`)
      .expect(200);
    const afterAdminRepubJson = JSON.stringify(afterAdminRepubRes.body);
    expect(afterAdminRepubJson).not.toContain('rejectionReason');
    expect(afterAdminRepubJson).not.toContain('unpublishReason');
    expect(afterAdminRepubJson).not.toContain(adminUnpubReason);

    // Admin unpublishes individual Lecture (lec2) -> Course remains 200, lec2 omitted & direct read 404
    const lecUnpubRes = adminCourseDetailResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/admin/courses/${courseId}/lectures/${lec2.id}/unpublish`)
          .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
          .send({ reason: 'مخالفة في المحاضرة الثانية' })
          .expect(200)
      ).body,
    ).course;
    expect(lecUnpubRes.unpublishedLecturesCount).toBe(1);
    expect(
      lecUnpubRes.sections[0]?.lectures.find((l) => l.id === lec2.id),
    ).toMatchObject({
      isPublished: false,
      unpublishReason: 'مخالفة في المحاضرة الثانية',
    });

    // Repeated unpublish on lec2 -> 409 LECTURE_ALREADY_UNPUBLISHED
    const repeatLecUnpub = await request(app.getHttpServer())
      .post(`/admin/courses/${courseId}/lectures/${lec2.id}/unpublish`)
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .send({})
      .expect(409);
    expect(repeatLecUnpub.body).toMatchObject({
      code: COURSE_ERROR_CODES.LECTURE_ALREADY_UNPUBLISHED,
    });

    const pubWithoutLec2Res = await request(app.getHttpServer())
      .get(`/courses/${courseId}`)
      .expect(200);
    const pubWithoutLec2Json = JSON.stringify(pubWithoutLec2Res.body);
    expect(pubWithoutLec2Json).not.toContain('rejectionReason');
    expect(pubWithoutLec2Json).not.toContain('unpublishReason');
    expect(pubWithoutLec2Json).not.toContain('مخالفة في المحاضرة الثانية');
    const pubWithoutLec2 = publicCourseDetailResponseSchema.parse(
      pubWithoutLec2Res.body,
    );
    expect(pubWithoutLec2.sections[0]?.lectures.map((l) => l.id)).toEqual([
      lec1.id,
      lec3.id,
    ]);
    await request(app.getHttpServer())
      .get(`/courses/${courseId}/lectures/${lec2.id}`)
      .expect(404);
    await request(app.getHttpServer())
      .get(`/courses/${courseId}/lectures/${lec1.id}`)
      .expect(200);

    // Unknown lecture ID -> 404 LECTURE_NOT_FOUND
    const missingLec = await request(app.getHttpServer())
      .post(`/admin/courses/${courseId}/lectures/${PLACEHOLDER_UUID}/unpublish`)
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .send({})
      .expect(404);
    expect(missingLec.body).toMatchObject({
      code: COURSE_OUTLINE_ERROR_CODES.LECTURE_NOT_FOUND,
    });

    // Admin republishes lec2 -> restored in outline in original order and direct read returns 200
    await request(app.getHttpServer())
      .post(`/admin/courses/${courseId}/lectures/${lec2.id}/republish`)
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .expect(200);

    const repeatLecRepub = await request(app.getHttpServer())
      .post(`/admin/courses/${courseId}/lectures/${lec2.id}/republish`)
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .expect(409);
    expect(repeatLecRepub.body).toMatchObject({
      code: COURSE_ERROR_CODES.LECTURE_ALREADY_PUBLISHED,
    });

    const pubRestored = publicCourseDetailResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .get(`/courses/${courseId}`)
          .expect(200)
      ).body,
    );
    expect(pubRestored.sections[0]?.lectures.map((l) => l.id)).toEqual([
      lec1.id,
      lec2.id,
      lec3.id,
    ]);
    await request(app.getHttpServer())
      .get(`/courses/${courseId}/lectures/${lec2.id}`)
      .expect(200);
  });
});
