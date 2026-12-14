import type { INestApplication } from '@nestjs/common';
import {
  CATALOG_ERROR_CODES,
  COURSE_ERROR_CODES,
  ONBOARDING_ERROR_CODES,
  TEACHER_APPLICATION_ERROR_CODES,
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
import { FakePrivateEvidenceStorage } from './helpers/fake-private-evidence-storage';
import { resetTestDatabase } from './helpers/test-database';

const SAMPLE_PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52,
]);
const PLACEHOLDER_UUID = '70000000-0000-4000-8000-000000000099';

describe('Teacher Course Draft Creation & Ownership (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let fakeClock: FakeClock;
  let fakeGoogle: FakeGoogleOAuthClient;
  let fakeStorage: FakePrivateEvidenceStorage;

  beforeAll(async () => {
    fakeClock = new FakeClock(new Date('2026-12-13T18:00:00.000Z'));
    fakeGoogle = new FakeGoogleOAuthClient();
    fakeStorage = new FakePrivateEvidenceStorage();
    app = await createTestApp({
      clock: fakeClock,
      googleOAuthClient: fakeGoogle,
      privateEvidenceStorage: fakeStorage,
    });
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    fakeGoogle.profilesByCode.clear();
    fakeStorage.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  async function signInAsAdmin(
    suffix = '1',
  ): Promise<{ accessCookie: string; userId: string }> {
    const email = `admin-${suffix}@mo3afer.com`;
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      `admin-code-${suffix}`,
      {
        providerId: `admin-sub-${suffix}`,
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
    const email = `student-${suffix}@mo3afer.com`;
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      `student-code-${suffix}`,
      {
        providerId: `student-sub-${suffix}`,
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
        fullNameAr: 'طالب مدرسة',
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

  async function signInAsTeacher(params: {
    code: string;
    sub: string;
    email: string;
    displayName: string;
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

    const user = await prisma.user.findUniqueOrThrow({
      where: { email: params.email },
    });
    return {
      accessCookie: login.accessCookie.value,
      userId: user.id,
    };
  }

  async function seedCatalogOfferings() {
    const admin = await signInAsAdmin('catalog');

    const createSubject = async (nameAr: string, slug: string) => {
      const subjectRes = await request(app.getHttpServer())
        .post('/admin/catalog/subjects')
        .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
        .send({ nameAr, slug })
        .expect(201);
      return (subjectRes.body as { id: string }).id;
    };

    const createOffering = async (
      subjectId: string,
      gradeId: string,
      trackId: string,
    ) => {
      const offeringRes = await request(app.getHttpServer())
        .post('/admin/catalog/subject-offerings')
        .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
        .send({ subjectId, gradeId, trackId })
        .expect(201);

      return (offeringRes.body as { id: string }).id;
    };

    const physicsSubjectId = await createSubject('الفيزياء', 'physics-course');
    const chemistrySubjectId = await createSubject(
      'الكيمياء',
      'chemistry-course',
    );

    const physicsSec3ScienceOfferingId = await createOffering(
      physicsSubjectId,
      GRADE_IDS.SECONDARY_3,
      TRACK_IDS.SCIENTIFIC_SCIENCES,
    );
    const physicsSec3MathOfferingId = await createOffering(
      physicsSubjectId,
      GRADE_IDS.SECONDARY_3,
      TRACK_IDS.SCIENTIFIC_MATH,
    );
    const physicsSec2ScienceOfferingId = await createOffering(
      physicsSubjectId,
      GRADE_IDS.SECONDARY_2,
      TRACK_IDS.SCIENTIFIC,
    );
    const chemistrySec3ScienceOfferingId = await createOffering(
      chemistrySubjectId,
      GRADE_IDS.SECONDARY_3,
      TRACK_IDS.SCIENTIFIC_SCIENCES,
    );

    return {
      admin,
      physicsSubjectId,
      chemistrySubjectId,
      physicsSec3Science: {
        offeringId: physicsSec3ScienceOfferingId,
        subjectId: physicsSubjectId,
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
      },
      physicsSec3Math: {
        offeringId: physicsSec3MathOfferingId,
        subjectId: physicsSubjectId,
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_MATH,
      },
      physicsSec2Science: {
        offeringId: physicsSec2ScienceOfferingId,
        subjectId: physicsSubjectId,
        gradeId: GRADE_IDS.SECONDARY_2,
        trackId: TRACK_IDS.SCIENTIFIC,
      },
      chemistrySec3Science: {
        offeringId: chemistrySec3ScienceOfferingId,
        subjectId: chemistrySubjectId,
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
      },
    };
  }

  async function submitTeacherApplication(params: {
    teacherCookie: string;
    phone?: string;
    selections: Array<{ subjectId: string; gradeId: string }>;
  }): Promise<string> {
    await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${params.teacherCookie}`])
      .send({
        phone: params.phone ?? '01012345678',
        yearsOfExperience: 6,
        sampleVideoUrl: 'https://www.youtube.com/watch?v=demo16',
        requestedSelections: params.selections,
      })
      .expect(200);

    await request(app.getHttpServer())
      .put('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${params.teacherCookie}`])
      .set('Content-Type', 'image/png')
      .set('X-File-Name', 'teacher-id.png')
      .send(SAMPLE_PNG_BYTES)
      .expect(200);

    const submitRes = await request(app.getHttpServer())
      .post('/teacher/application/submit')
      .set('Cookie', [`ma3afer_access=${params.teacherCookie}`])
      .expect(200);

    return (submitRes.body as { application: { id: string } }).application.id;
  }

  async function approveTeacher(params: {
    adminCookie: string;
    code: string;
    sub: string;
    email: string;
    displayName: string;
    phone?: string;
    selections: Array<{ subjectId: string; gradeId: string }>;
  }): Promise<{
    accessCookie: string;
    userId: string;
    applicationId: string;
    permissions: Array<{ id: string; subjectId: string; gradeId: string }>;
  }> {
    const teacher = await signInAsTeacher({
      code: params.code,
      sub: params.sub,
      email: params.email,
      displayName: params.displayName,
    });
    const applicationId = await submitTeacherApplication({
      teacherCookie: teacher.accessCookie,
      phone: params.phone,
      selections: params.selections,
    });
    const approveRes = await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${applicationId}/approve`)
      .set('Cookie', [`ma3afer_access=${params.adminCookie}`])
      .send({
        phoneVerified: true,
        permissions: params.selections,
      })
      .expect(200);

    const grantedPermissions = (
      approveRes.body as {
        application: {
          grantedPermissions: Array<{
            id: string;
            subjectId: string;
            gradeId: string;
          }>;
        };
      }
    ).application.grantedPermissions;

    return {
      accessCookie: teacher.accessCookie,
      userId: teacher.userId,
      applicationId,
      permissions: grantedPermissions,
    };
  }

  it('rejects anonymous visitors and unapproved, non-Teacher, or non-onboarded callers across Course draft endpoints', async () => {
    const catalog = await seedCatalogOfferings();
    const validCreateBody = {
      subjectOfferingId: catalog.physicsSec3Science.offeringId,
      academicYear: '2026/2027',
      title: 'فيزياء الثالث الثانوي — الفصل الأول',
    };

    // Anonymous visitors cannot read or mutate
    await request(app.getHttpServer()).get('/teacher/courses').expect(401);
    await request(app.getHttpServer())
      .get(`/teacher/courses/${PLACEHOLDER_UUID}`)
      .expect(401);
    await request(app.getHttpServer())
      .post('/teacher/courses')
      .send(validCreateBody)
      .expect(401);
    await request(app.getHttpServer())
      .patch(`/teacher/courses/${PLACEHOLDER_UUID}`)
      .send({ title: 'تحديث غير مصرح' })
      .expect(401);

    // Incomplete onboarding caller -> 403 ONBOARDING_REQUIRED
    const incompleteUser = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'incomplete-course-caller',
      {
        providerId: 'incomplete-course-sub',
        email: 'incomplete-course@mo3afer.com',
        emailVerified: true,
        displayName: 'مستخدم جديد',
        avatarUrl: null,
      },
    );
    const incompleteListRes = await request(app.getHttpServer())
      .get('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${incompleteUser.accessCookie.value}`])
      .expect(403);
    expect(incompleteListRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ONBOARDING_REQUIRED,
    });
    const incompleteCreateRes = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${incompleteUser.accessCookie.value}`])
      .send(validCreateBody)
      .expect(403);
    expect(incompleteCreateRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ONBOARDING_REQUIRED,
    });

    // Student caller -> 403 ROLE_FORBIDDEN
    const student = await signInAsStudent('courses-1');
    const studentCreateRes = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${student.accessCookie}`])
      .send(validCreateBody)
      .expect(403);
    expect(studentCreateRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
    });

    // Admin caller -> 403 ROLE_FORBIDDEN on Teacher Course routes
    const adminRes = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .send(validCreateBody)
      .expect(403);
    expect(adminRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
    });

    // Teacher role with NO application -> 403 TEACHER_APPROVAL_REQUIRED
    const applicant = await signInAsTeacher({
      code: 'unapproved-teacher-code',
      sub: 'unapproved-teacher-sub',
      email: 'unapproved-teacher@mo3afer.com',
      displayName: 'معلم غير معتمد',
    });
    const noAppCreate = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${applicant.accessCookie}`])
      .send(validCreateBody)
      .expect(403);
    expect(noAppCreate.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED,
    });

    // DRAFT application -> 403 TEACHER_APPROVAL_REQUIRED
    await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${applicant.accessCookie}`])
      .send({
        phone: '01012345678',
        yearsOfExperience: 5,
        sampleVideoUrl: 'https://www.youtube.com/watch?v=draft16',
        requestedSelections: [
          {
            subjectId: catalog.physicsSec3Science.subjectId,
            gradeId: catalog.physicsSec3Science.gradeId,
          },
        ],
      })
      .expect(200);
    await request(app.getHttpServer())
      .get('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${applicant.accessCookie}`])
      .expect(403);
    await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${applicant.accessCookie}`])
      .send(validCreateBody)
      .expect(403);

    // SUBMITTED application -> 403 TEACHER_APPROVAL_REQUIRED
    await request(app.getHttpServer())
      .put('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${applicant.accessCookie}`])
      .set('Content-Type', 'image/png')
      .set('X-File-Name', 'teacher-id.png')
      .send(SAMPLE_PNG_BYTES)
      .expect(200);
    const submitRes = await request(app.getHttpServer())
      .post('/teacher/application/submit')
      .set('Cookie', [`ma3afer_access=${applicant.accessCookie}`])
      .expect(200);
    const appId = (submitRes.body as { application: { id: string } })
      .application.id;

    const submittedPostRes = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${applicant.accessCookie}`])
      .send(validCreateBody)
      .expect(403);
    expect(submittedPostRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED,
    });

    // REJECTED application -> 403 TEACHER_APPROVAL_REQUIRED
    await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${appId}/reject`)
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .send({ reason: 'يرجى توضيح الفيديو التجريبي.' })
      .expect(200);

    const rejectedGetRes = await request(app.getHttpServer())
      .get(`/teacher/courses/${PLACEHOLDER_UUID}`)
      .set('Cookie', [`ma3afer_access=${applicant.accessCookie}`])
      .expect(403);
    expect(rejectedGetRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED,
    });
    const rejectedPatchRes = await request(app.getHttpServer())
      .patch(`/teacher/courses/${PLACEHOLDER_UUID}`)
      .set('Cookie', [`ma3afer_access=${applicant.accessCookie}`])
      .send({ title: 'محاولة تعديل' })
      .expect(403);
    expect(rejectedPatchRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED,
    });

    // Untrusted Origin header on mutating Course routes -> 403
    const approvedForOrigin = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'origin-check-teacher',
      sub: 'origin-check-sub',
      email: 'origin-check@mo3afer.com',
      displayName: 'معلم فحص المصدر',
      phone: '01099001122',
      selections: [
        {
          subjectId: catalog.physicsSec3Science.subjectId,
          gradeId: catalog.physicsSec3Science.gradeId,
        },
      ],
    });
    await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Origin', 'https://evil.example')
      .set('Cookie', [`ma3afer_access=${approvedForOrigin.accessCookie}`])
      .send(validCreateBody)
      .expect(403);
    await request(app.getHttpServer())
      .patch(`/teacher/courses/${PLACEHOLDER_UUID}`)
      .set('Origin', 'https://evil.example')
      .set('Cookie', [`ma3afer_access=${approvedForOrigin.accessCookie}`])
      .send({ title: 'طلب من مصدر غير موثوق' })
      .expect(403);
  });

  it('lists only permitted Subject Offerings, creates a DRAFT Course with Academic Year, and reopens it from the Teacher Dashboard', async () => {
    const catalog = await seedCatalogOfferings();
    const teacher = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'teacher-slice3',
      sub: 'teacher-slice3-sub',
      email: 'teacher-slice3@mo3afer.com',
      displayName: 'أستاذ عمر',
      selections: [
        {
          subjectId: catalog.physicsSec3Science.subjectId,
          gradeId: catalog.physicsSec3Science.gradeId,
        },
      ],
    });

    // Initial GET /teacher/courses includes both Tracks for Physics Sec 3, excluding Sec 2 & Chemistry
    const initialListRes = await request(app.getHttpServer())
      .get('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .expect(200);
    expect(initialListRes.headers['cache-control']).toBe('private, no-store');

    const initialList = teacherCoursesResponseSchema.parse(initialListRes.body);
    expect(initialList.courses).toEqual([]);
    expect(initialList.permittedOfferings.map((o) => o.id).sort()).toEqual(
      [
        catalog.physicsSec3Science.offeringId,
        catalog.physicsSec3Math.offeringId,
      ].sort(),
    );

    // Create a DRAFT Course for Physics Sec 3 (Scientific Sciences) and 2026/2027
    const createRes = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        subjectOfferingId: catalog.physicsSec3Science.offeringId,
        academicYear: ' 2026/2027 ',
        title: '  فيزياء الكهربية   والمغناطيسية  ',
        description: '  شرح منهج الثالث الثانوي بالتفصيل.  ',
      })
      .expect(201);
    expect(createRes.headers['cache-control']).toBe('private, no-store');

    const created = teacherCourseMutationResponseSchema.parse(createRes.body);
    expect(created.course).toMatchObject({
      title: 'فيزياء الكهربية والمغناطيسية',
      description: 'شرح منهج الثالث الثانوي بالتفصيل.',
      academicYear: '2026/2027',
      status: 'DRAFT',
      subjectOfferingId: catalog.physicsSec3Science.offeringId,
    });
    expect(created.course.subjectOffering.subject.nameAr).toBe('الفيزياء');
    expect(created.course.subjectOffering.grade.nameAr).toBe(
      'الصف الثالث الثانوي',
    );
    expect(created.course.subjectOffering.track.nameAr).toBe('علمي علوم');

    // Reopen list on Teacher Dashboard
    const afterListRes = await request(app.getHttpServer())
      .get('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .expect(200);
    const afterList = teacherCoursesResponseSchema.parse(afterListRes.body);
    expect(afterList.courses).toHaveLength(1);
    expect(afterList.courses[0]?.id).toBe(created.course.id);
    expect(afterList.courses[0]?.academicYear).toBe('2026/2027');

    // Reopen individual Course draft for editing
    const detailRes = await request(app.getHttpServer())
      .get(`/teacher/courses/${created.course.id}`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .expect(200);
    expect(detailRes.headers['cache-control']).toBe('private, no-store');

    const detail = teacherCourseDetailResponseSchema.parse(detailRes.body);
    expect(detail.course).toEqual(created.course);
    expect(detail.permittedOfferings).toHaveLength(2);
    expect(detail.sections).toEqual([]);
    expect(detail.minLecturePricePiasters).toBe(1000);

    // Revoking all permissions gracefully returns empty permittedOfferings
    await request(app.getHttpServer())
      .delete(
        `/admin/teachers/${teacher.userId}/permissions/${teacher.permissions[0].id}`,
      )
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .expect(200);

    const revokedListRes = await request(app.getHttpServer())
      .get('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .expect(200);
    const revokedList = teacherCoursesResponseSchema.parse(revokedListRes.body);
    expect(revokedList.permittedOfferings).toEqual([]);
    expect(revokedList.courses).toHaveLength(1);
  });

  it('rejects direct creation for unauthorized Subject-Grade combinations, revoked permissions, unknown offerings, and invalid payloads while allowing multiple permitted drafts', async () => {
    const catalog = await seedCatalogOfferings();
    const teacher = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'teacher-slice4',
      sub: 'teacher-slice4-sub',
      email: 'teacher-slice4@mo3afer.com',
      displayName: 'أستاذة نهى',
      selections: [
        {
          subjectId: catalog.physicsSec3Science.subjectId,
          gradeId: catalog.physicsSec3Science.gradeId,
        },
      ],
    });

    // Different subject (Chemistry Sec 3) -> 403 TEACHING_PERMISSION_REQUIRED
    const unpermittedSubjectRes = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        subjectOfferingId: catalog.chemistrySec3Science.offeringId,
        academicYear: '2026/2027',
        title: 'كيمياء عضوية',
      })
      .expect(403);
    expect(unpermittedSubjectRes.body).toMatchObject({
      code: COURSE_ERROR_CODES.TEACHING_PERMISSION_REQUIRED,
    });

    // Same subject on an unpermitted grade (Physics Sec 2) -> 403 TEACHING_PERMISSION_REQUIRED
    const unpermittedGradeRes = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        subjectOfferingId: catalog.physicsSec2Science.offeringId,
        academicYear: '2026/2027',
        title: 'فيزياء الصف الثاني',
      })
      .expect(403);
    expect(unpermittedGradeRes.body).toMatchObject({
      code: COURSE_ERROR_CODES.TEACHING_PERMISSION_REQUIRED,
    });

    // Non-existent Subject Offering UUID -> 400 INVALID_SUBJECT_OFFERING
    const missingOfferingRes = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        subjectOfferingId: PLACEHOLDER_UUID,
        academicYear: '2026/2027',
        title: 'كورس غير موجود',
      })
      .expect(400);
    expect(missingOfferingRes.body).toMatchObject({
      code: COURSE_ERROR_CODES.INVALID_SUBJECT_OFFERING,
    });

    // Invalid Academic Years and short title -> 400 VALIDATION_ERROR
    for (const invalidYear of ['2026/2028', '2027/2026', 'bad-year']) {
      const badYearRes = await request(app.getHttpServer())
        .post('/teacher/courses')
        .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
        .send({
          subjectOfferingId: catalog.physicsSec3Science.offeringId,
          academicYear: invalidYear,
          title: 'فيزياء الثالث الثانوي',
        })
        .expect(400);
      expect(badYearRes.body).toMatchObject({
        code: ONBOARDING_ERROR_CODES.VALIDATION_ERROR,
      });
    }

    const shortTitleRes = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        subjectOfferingId: catalog.physicsSec3Science.offeringId,
        academicYear: '2026/2027',
        title: 'أب',
      })
      .expect(400);
    expect(shortTitleRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.VALIDATION_ERROR,
    });

    // Multiple courses for the same Teacher + Subject Offering + Academic Year are allowed
    await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        subjectOfferingId: catalog.physicsSec3Science.offeringId,
        academicYear: '2026/2027',
        title: 'المنهج الكامل في الفيزياء',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        subjectOfferingId: catalog.physicsSec3Science.offeringId,
        academicYear: '2026/2027',
        title: 'المراجعة النهائية في الفيزياء',
      })
      .expect(201);

    // Revoking permission immediately blocks subsequent direct POST creation
    await request(app.getHttpServer())
      .delete(
        `/admin/teachers/${teacher.userId}/permissions/${teacher.permissions[0].id}`,
      )
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .expect(200);

    const postRevokeCreateRes = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        subjectOfferingId: catalog.physicsSec3Science.offeringId,
        academicYear: '2026/2027',
        title: 'محاولة إنشاء بعد سحب الصلاحية',
      })
      .expect(403);
    expect(postRevokeCreateRes.body).toMatchObject({
      code: COURSE_ERROR_CODES.TEACHING_PERMISSION_REQUIRED,
    });
  });

  it('allows the owner to update DRAFT metadata and permitted offerings, blocks non-DRAFT edits, and respects post-revocation edits on unchanged offering', async () => {
    const catalog = await seedCatalogOfferings();
    const teacher = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'teacher-slice5',
      sub: 'teacher-slice5-sub',
      email: 'teacher-slice5@mo3afer.com',
      displayName: 'أستاذ طارق',
      selections: [
        {
          subjectId: catalog.physicsSec3Science.subjectId,
          gradeId: catalog.physicsSec3Science.gradeId,
        },
      ],
    });

    const createRes = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        subjectOfferingId: catalog.physicsSec3Science.offeringId,
        academicYear: '2026/2027',
        title: 'فيزياء المسودة الأولى',
        description: 'وصف أولي',
      })
      .expect(201);
    const courseId = (createRes.body as { course: { id: string } }).course.id;

    // Advance clock and update title, clear description, change Academic Year, and switch to permitted Math track
    fakeClock.advanceMs(60_000);
    const updateRes = await request(app.getHttpServer())
      .patch(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        subjectOfferingId: catalog.physicsSec3Math.offeringId,
        academicYear: '2027/2028',
        title: 'فيزياء المسودة المحدثة',
        description: '   ',
      })
      .expect(200);
    expect(updateRes.headers['cache-control']).toBe('private, no-store');

    const updated = teacherCourseMutationResponseSchema.parse(updateRes.body);
    expect(updated.course).toMatchObject({
      id: courseId,
      title: 'فيزياء المسودة المحدثة',
      description: null,
      academicYear: '2027/2028',
      subjectOfferingId: catalog.physicsSec3Math.offeringId,
      updatedAt: '2026-12-13T18:01:00.000Z',
    });

    // Reject switching offering to unpermitted Chemistry or unknown offering
    const badSwitchRes = await request(app.getHttpServer())
      .patch(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ subjectOfferingId: catalog.chemistrySec3Science.offeringId })
      .expect(403);
    expect(badSwitchRes.body).toMatchObject({
      code: COURSE_ERROR_CODES.TEACHING_PERMISSION_REQUIRED,
    });

    const unknownSwitchRes = await request(app.getHttpServer())
      .patch(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ subjectOfferingId: PLACEHOLDER_UUID })
      .expect(400);
    expect(unknownSwitchRes.body).toMatchObject({
      code: COURSE_ERROR_CODES.INVALID_SUBJECT_OFFERING,
    });

    // Reject empty PATCH and malformed courseId UUID
    await request(app.getHttpServer())
      .patch(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({})
      .expect(400);
    await request(app.getHttpServer())
      .get('/teacher/courses/not-a-uuid')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .expect(400);
    await request(app.getHttpServer())
      .patch('/teacher/courses/not-a-uuid')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ title: 'عنوان جديد' })
      .expect(400);

    // Revoke permission -> owner can still edit metadata of existing draft when keeping same offering
    await request(app.getHttpServer())
      .delete(
        `/admin/teachers/${teacher.userId}/permissions/${teacher.permissions[0].id}`,
      )
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .expect(200);

    const postRevokeEditRes = await request(app.getHttpServer())
      .patch(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        subjectOfferingId: catalog.physicsSec3Math.offeringId,
        title: 'تعديل مسموح على المسودة القائمة',
      })
      .expect(200);
    expect(
      (postRevokeEditRes.body as { course: { title: string } }).course.title,
    ).toBe('تعديل مسموح على المسودة القائمة');

    // Non-DRAFT courses cannot be edited via draft PATCH
    await prisma.course.update({
      where: { id: courseId },
      data: { status: 'IN_REVIEW' },
    });
    const nonDraftPatchRes = await request(app.getHttpServer())
      .patch(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ title: 'محاولة تعديل بعد الإرسال' })
      .expect(409);
    expect(nonDraftPatchRes.body).toMatchObject({
      code: COURSE_ERROR_CODES.COURSE_NOT_EDITABLE,
    });
  });

  it('prevents another Teacher with the exact same permission from reading or editing an owned draft and prevents anonymous reads', async () => {
    const catalog = await seedCatalogOfferings();
    const sharedSelection = [
      {
        subjectId: catalog.physicsSec3Science.subjectId,
        gradeId: catalog.physicsSec3Science.gradeId,
      },
    ];

    const teacherA = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'teacher-a-iso',
      sub: 'teacher-a-iso-sub',
      email: 'teacher-a-iso@mo3afer.com',
      displayName: 'أستاذ أ',
      phone: '01011112222',
      selections: sharedSelection,
    });

    const teacherB = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'teacher-b-iso',
      sub: 'teacher-b-iso-sub',
      email: 'teacher-b-iso@mo3afer.com',
      displayName: 'أستاذ ب',
      phone: '01033334444',
      selections: sharedSelection,
    });

    const createRes = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${teacherA.accessCookie}`])
      .send({
        subjectOfferingId: catalog.physicsSec3Science.offeringId,
        academicYear: '2026/2027',
        title: 'مسودة الأستاذ الأول الخاصة',
        description: 'محتوى خاص غير منشور',
      })
      .expect(201);
    const courseId = (createRes.body as { course: { id: string } }).course.id;

    // Anonymous visitor cannot read Teacher A's draft
    await request(app.getHttpServer())
      .get(`/teacher/courses/${courseId}`)
      .expect(401);

    // Teacher B holds the exact same Teaching Permission, yet cannot list, read, or edit Teacher A's draft
    const teacherBListRes = await request(app.getHttpServer())
      .get('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${teacherB.accessCookie}`])
      .expect(200);
    expect(
      teacherCoursesResponseSchema.parse(teacherBListRes.body).courses,
    ).toEqual([]);

    const teacherBGetRes = await request(app.getHttpServer())
      .get(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${teacherB.accessCookie}`])
      .expect(404);
    expect(teacherBGetRes.body).toMatchObject({
      code: COURSE_ERROR_CODES.COURSE_NOT_FOUND,
    });

    const teacherBPatchRes = await request(app.getHttpServer())
      .patch(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${teacherB.accessCookie}`])
      .send({ title: 'محاولة تعديل من معلم آخر' })
      .expect(404);
    expect(teacherBPatchRes.body).toMatchObject({
      code: COURSE_ERROR_CODES.COURSE_NOT_FOUND,
    });

    // Teacher A reopens the draft and confirms it is intact
    const teacherAReadRes = await request(app.getHttpServer())
      .get(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${teacherA.accessCookie}`])
      .expect(200);
    expect(
      teacherCourseDetailResponseSchema.parse(teacherAReadRes.body).course,
    ).toMatchObject({
      id: courseId,
      title: 'مسودة الأستاذ الأول الخاصة',
      description: 'محتوى خاص غير منشور',
      academicYear: '2026/2027',
    });
  });

  it('prevents deleting or reassigning a Subject Offering referenced by an existing Course while allowing sortOrder edits', async () => {
    const catalog = await seedCatalogOfferings();
    const teacher = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'teacher-slice7',
      sub: 'teacher-slice7-sub',
      email: 'teacher-slice7@mo3afer.com',
      displayName: 'أستاذ ياسر',
      selections: [
        {
          subjectId: catalog.physicsSec3Science.subjectId,
          gradeId: catalog.physicsSec3Science.gradeId,
        },
      ],
    });

    await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        subjectOfferingId: catalog.physicsSec3Science.offeringId,
        academicYear: '2026/2027',
        title: 'كورس مرتبط بمقرر المادة',
      })
      .expect(201);

    // Deleting the referenced Subject Offering fails with 409 CATALOG_IN_USE
    const deleteRes = await request(app.getHttpServer())
      .delete(
        `/admin/catalog/subject-offerings/${catalog.physicsSec3Science.offeringId}`,
      )
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .expect(409);
    expect(deleteRes.body).toMatchObject({
      code: CATALOG_ERROR_CODES.CATALOG_IN_USE,
    });

    // Reassigning subject/grade/track (even to an unused subject) fails with 409 CATALOG_IN_USE
    const biologySubjectRes = await request(app.getHttpServer())
      .post('/admin/catalog/subjects')
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .send({ nameAr: 'الأحياء', slug: 'biology-course' })
      .expect(201);
    const biologySubjectId = (biologySubjectRes.body as { id: string }).id;

    const reassignRes = await request(app.getHttpServer())
      .patch(
        `/admin/catalog/subject-offerings/${catalog.physicsSec3Science.offeringId}`,
      )
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .send({ subjectId: biologySubjectId })
      .expect(409);
    expect(reassignRes.body).toMatchObject({
      code: CATALOG_ERROR_CODES.CATALOG_IN_USE,
    });

    // Updating sortOrder alone on the referenced Subject Offering still succeeds
    const sortRes = await request(app.getHttpServer())
      .patch(
        `/admin/catalog/subject-offerings/${catalog.physicsSec3Science.offeringId}`,
      )
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .send({ sortOrder: 42 })
      .expect(200);
    expect((sortRes.body as { sortOrder: number }).sortOrder).toBe(42);
  });
});
