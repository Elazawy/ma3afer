import type { INestApplication } from '@nestjs/common';
import {
  CATALOG_ERROR_CODES,
  ONBOARDING_ERROR_CODES,
  TEACHER_APPLICATION_ERROR_CODES,
  adminTeacherApplicationDetailResponseSchema,
  adminTeacherApplicationListResponseSchema,
  currentUserSchema,
  teacherApplicationResponseSchema,
  teacherDashboardResponseSchema,
} from '@ma3afer/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { promoteUserToAdmin } from '../src/auth/promote-admin';
import { GRADE_IDS, TRACK_IDS } from '../src/catalog/academic-catalog.seed';
import { NotificationEmails } from '../src/notifications/notification-emails';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  FakeClock,
  FakeGoogleOAuthClient,
  completeGoogleSignInFlow,
} from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { FakeEmailClient } from './helpers/fake-email-client';
import { FakePrivateEvidenceStorage } from './helpers/fake-private-evidence-storage';
import { resetTestDatabase } from './helpers/test-database';

const SAMPLE_PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52,
]);

describe('Teacher Application Admin Review & Teacher Dashboard (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let fakeClock: FakeClock;
  let fakeGoogle: FakeGoogleOAuthClient;
  let fakeStorage: FakePrivateEvidenceStorage;
  const email = new FakeEmailClient();

  beforeAll(async () => {
    fakeClock = new FakeClock(new Date('2026-12-12T10:00:00.000Z'));
    fakeGoogle = new FakeGoogleOAuthClient();
    fakeStorage = new FakePrivateEvidenceStorage();
    app = await createTestApp({
      authConfig: { webBaseUrl: 'http://localhost:3001' },
      clock: fakeClock,
      googleOAuthClient: fakeGoogle,
      privateEvidenceStorage: fakeStorage,
      email,
    });
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    fakeGoogle.profilesByCode.clear();
    fakeStorage.clear();
    email.reset();
  });

  afterAll(async () => {
    await app.close();
  });

  function notifications(accessCookie: string) {
    return request(app.getHttpServer())
      .get('/notifications')
      .set('Cookie', [`ma3afer_access=${accessCookie}`]);
  }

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

  async function signInAsTeacher(params: {
    code: string;
    sub: string;
    email: string;
    displayName: string;
    completeTeacherOnboarding?: boolean;
  }) {
    const login = await completeGoogleSignInFlow(app, fakeGoogle, params.code, {
      providerId: params.sub,
      email: params.email,
      emailVerified: true,
      displayName: params.displayName,
      avatarUrl: null,
    });

    if (params.completeTeacherOnboarding !== false) {
      await request(app.getHttpServer())
        .post('/onboarding/teacher')
        .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
        .expect(200);
    }

    return login;
  }

  async function seedCatalogOfferings() {
    const admin = await signInAsAdmin('catalog');

    const createOffering = async (
      nameAr: string,
      slug: string,
      gradeId: string,
      trackId: string,
    ) => {
      const subjectRes = await request(app.getHttpServer())
        .post('/admin/catalog/subjects')
        .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
        .send({ nameAr, slug })
        .expect(201);
      const subjectId = (subjectRes.body as { id: string }).id;

      const offeringRes = await request(app.getHttpServer())
        .post('/admin/catalog/subject-offerings')
        .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
        .send({ subjectId, gradeId, trackId })
        .expect(201);

      return {
        subjectId,
        gradeId,
        offeringId: (offeringRes.body as { id: string }).id,
      };
    };

    const physics = await createOffering(
      'الفيزياء',
      'physics-review',
      GRADE_IDS.SECONDARY_3,
      TRACK_IDS.SCIENTIFIC_SCIENCES,
    );
    const chemistry = await createOffering(
      'الكيمياء',
      'chemistry-review',
      GRADE_IDS.SECONDARY_2,
      TRACK_IDS.SCIENTIFIC,
    );

    return { admin, physics, chemistry };
  }

  async function createSubmittedApplication(params: {
    teacherCookie: string;
    phone?: string;
    yearsOfExperience?: number;
    sampleVideoUrl?: string;
    selections: Array<{ subjectId: string; gradeId: string }>;
  }): Promise<{ applicationId: string }> {
    await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${params.teacherCookie}`])
      .send({
        phone: params.phone ?? '01012345678',
        yearsOfExperience: params.yearsOfExperience ?? 7,
        sampleVideoUrl:
          params.sampleVideoUrl ?? 'https://www.youtube.com/watch?v=demo14',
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

    return {
      applicationId: (submitRes.body as { application: { id: string } })
        .application.id,
    };
  }

  it('blocks direct GET /teacher/dashboard access for signed-out, incomplete onboarding, non-Teacher roles, and unapproved Teachers (no app, DRAFT, SUBMITTED, REJECTED)', async () => {
    const { admin, physics } = await seedCatalogOfferings();

    // 1. Signed-out visitor -> 401
    await request(app.getHttpServer()).get('/teacher/dashboard').expect(401);

    // 2. Incomplete onboarding user -> 403 ONBOARDING_REQUIRED
    const incompleteUser = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'incomplete-dash',
      {
        providerId: 'sub-incomplete-dash',
        email: 'incomplete.dash@mo3afer.com',
        emailVerified: true,
        displayName: 'حساب غير مكتمل',
        avatarUrl: null,
      },
    );
    const incompleteRes = await request(app.getHttpServer())
      .get('/teacher/dashboard')
      .set('Cookie', [`ma3afer_access=${incompleteUser.accessCookie.value}`])
      .expect(403);
    expect(incompleteRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ONBOARDING_REQUIRED,
    });

    // 3. Student role -> 403 ROLE_FORBIDDEN
    await request(app.getHttpServer())
      .post('/onboarding/student')
      .set('Cookie', [`ma3afer_access=${incompleteUser.accessCookie.value}`])
      .send({
        fullNameAr: 'طالب مدرسة',
        phone: '01099887766',
        parentPhone: '01122334455',
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
        governorate: 'CAIRO',
      })
      .expect(201);
    const studentRes = await request(app.getHttpServer())
      .get('/teacher/dashboard')
      .set('Cookie', [`ma3afer_access=${incompleteUser.accessCookie.value}`])
      .expect(403);
    expect(studentRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
    });

    // 4. Admin role -> 403 ROLE_FORBIDDEN
    const adminRes = await request(app.getHttpServer())
      .get('/teacher/dashboard')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(403);
    expect(adminRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
    });

    // 5. Teacher with no application -> 403 TEACHER_APPROVAL_REQUIRED
    const teacher = await signInAsTeacher({
      code: 'teacher-gate',
      sub: 'sub-teacher-gate',
      email: 'teacher.gate@mo3afer.com',
      displayName: 'أستاذ بلال',
    });
    const noAppRes = await request(app.getHttpServer())
      .get('/teacher/dashboard')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(403);
    expect(noAppRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED,
    });

    // 6. Teacher with DRAFT -> 403 TEACHER_APPROVAL_REQUIRED
    await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .send({ phone: '01012345678' })
      .expect(200);
    const draftRes = await request(app.getHttpServer())
      .get('/teacher/dashboard')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(403);
    expect(draftRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED,
    });

    // 7. Teacher with SUBMITTED -> 403 TEACHER_APPROVAL_REQUIRED
    const { applicationId } = await createSubmittedApplication({
      teacherCookie: teacher.accessCookie.value,
      selections: [{ subjectId: physics.subjectId, gradeId: physics.gradeId }],
    });
    const submittedRes = await request(app.getHttpServer())
      .get('/teacher/dashboard')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(403);
    expect(submittedRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED,
    });

    // 8. Teacher with REJECTED -> 403 TEACHER_APPROVAL_REQUIRED
    await prisma.teacherApplication.update({
      where: { id: applicationId },
      data: {
        status: 'REJECTED',
        rejectionReason: 'يرجى توضيح صورة البطاقة.',
        reviewedAt: fakeClock.now(),
        reviewedById: admin.userId,
      },
    });
    const rejectedRes = await request(app.getHttpServer())
      .get('/teacher/dashboard')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(403);
    expect(rejectedRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED,
    });
  });

  it('allows only Admins to list non-draft applications, inspect submitted details, and download private National ID evidence', async () => {
    const { admin, physics, chemistry } = await seedCatalogOfferings();

    // Draft applicant (must NOT be visible to Admin queue/detail/evidence)
    const draftTeacher = await signInAsTeacher({
      code: 'teacher-draft-only',
      sub: 'sub-teacher-draft-only',
      email: 'draft.only@mo3afer.com',
      displayName: 'أستاذ مسودة',
    });
    const draftSaveRes = await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${draftTeacher.accessCookie.value}`])
      .send({
        phone: '01011112222',
        requestedSelections: [
          { subjectId: physics.subjectId, gradeId: physics.gradeId },
        ],
      })
      .expect(200);
    await request(app.getHttpServer())
      .put('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${draftTeacher.accessCookie.value}`])
      .set('Content-Type', 'image/png')
      .send(SAMPLE_PNG_BYTES)
      .expect(200);
    const draftAppId = (draftSaveRes.body as { application: { id: string } })
      .application.id;

    // Submitted applicant
    const submittedTeacher = await signInAsTeacher({
      code: 'teacher-submitted-1',
      sub: 'sub-teacher-submitted-1',
      email: 'submitted.teacher@mo3afer.com',
      displayName: 'أستاذ محمود',
    });
    const { applicationId: submittedAppId } = await createSubmittedApplication({
      teacherCookie: submittedTeacher.accessCookie.value,
      phone: '01012345678',
      yearsOfExperience: 9,
      selections: [
        { subjectId: physics.subjectId, gradeId: physics.gradeId },
        { subjectId: chemistry.subjectId, gradeId: chemistry.gradeId },
      ],
    });

    // Signed-out -> 401
    await request(app.getHttpServer())
      .get('/admin/teacher-applications')
      .expect(401);
    await request(app.getHttpServer())
      .get(`/admin/teacher-applications/${submittedAppId}`)
      .expect(401);
    await request(app.getHttpServer())
      .get(`/admin/teacher-applications/${submittedAppId}/national-id`)
      .expect(401);

    // Non-Admin Teacher -> 403 ROLE_FORBIDDEN
    const nonAdminRes = await request(app.getHttpServer())
      .get('/admin/teacher-applications')
      .set('Cookie', [`ma3afer_access=${submittedTeacher.accessCookie.value}`])
      .expect(403);
    expect(nonAdminRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
    });
    await request(app.getHttpServer())
      .get(`/admin/teacher-applications/${submittedAppId}/national-id`)
      .set('Cookie', [`ma3afer_access=${submittedTeacher.accessCookie.value}`])
      .expect(403);

    // Student -> 403 ROLE_FORBIDDEN
    const studentLogin = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'student-admin-check',
      {
        providerId: 'sub-student-admin-check',
        email: 'student.check@mo3afer.com',
        emailVerified: true,
        displayName: 'طالب تجريبي',
        avatarUrl: null,
      },
    );
    await request(app.getHttpServer())
      .post('/onboarding/student')
      .set('Cookie', [`ma3afer_access=${studentLogin.accessCookie.value}`])
      .send({
        fullNameAr: 'طالب تجريبي',
        phone: '01044445555',
        parentPhone: '01166667777',
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
        governorate: 'CAIRO',
      })
      .expect(201);
    await request(app.getHttpServer())
      .get('/admin/teacher-applications')
      .set('Cookie', [`ma3afer_access=${studentLogin.accessCookie.value}`])
      .expect(403);

    // Admin lists all non-draft applications (excludes DRAFT)
    const listAllRes = await request(app.getHttpServer())
      .get('/admin/teacher-applications')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(200);
    const listAll = adminTeacherApplicationListResponseSchema.parse(
      listAllRes.body,
    );
    expect(listAll.counts).toEqual({ submitted: 1, approved: 0, rejected: 0 });
    expect(listAll.applications).toHaveLength(1);
    expect(listAll.applications[0]).toMatchObject({
      id: submittedAppId,
      status: 'SUBMITTED',
      applicant: {
        email: 'submitted.teacher@mo3afer.com',
        displayName: 'أستاذ محمود',
      },
      phone: '+201012345678',
      phoneVerified: false,
      yearsOfExperience: 9,
      requestedSelectionsCount: 2,
      grantedPermissionsCount: 0,
      hasNationalIdDocument: true,
    });

    // Status filter validation & empty bucket
    const approvedFilterRes = await request(app.getHttpServer())
      .get('/admin/teacher-applications?status=APPROVED')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(200);
    expect(
      adminTeacherApplicationListResponseSchema.parse(approvedFilterRes.body),
    ).toEqual({
      applications: [],
      counts: { submitted: 1, approved: 0, rejected: 0 },
    });
    await request(app.getHttpServer())
      .get('/admin/teacher-applications?status=DRAFT')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(400);

    // Unsubmitted DRAFT is hidden from Admin detail and evidence routes -> 404
    const draftDetailRes = await request(app.getHttpServer())
      .get(`/admin/teacher-applications/${draftAppId}`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(404);
    expect(draftDetailRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_FOUND,
    });
    await request(app.getHttpServer())
      .get(`/admin/teacher-applications/${draftAppId}/national-id`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(404);

    // Admin detail for submitted application
    const detailRes = await request(app.getHttpServer())
      .get(`/admin/teacher-applications/${submittedAppId}`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(200);
    const detail = adminTeacherApplicationDetailResponseSchema.parse(
      detailRes.body,
    );
    expect(detail.application).toMatchObject({
      id: submittedAppId,
      status: 'SUBMITTED',
      applicant: {
        email: 'submitted.teacher@mo3afer.com',
        displayName: 'أستاذ محمود',
      },
      phone: '+201012345678',
      phoneVerified: false,
      phoneVerifiedAt: null,
      reviewedAt: null,
      reviewedBy: null,
      rejectionReason: null,
      grantedPermissions: [],
      nationalIdDocument: {
        fileName: 'teacher-id.png',
        mimeType: 'image/png',
      },
    });
    expect(detail.application.requestedSelections).toHaveLength(2);

    // Admin downloads private National ID bytes with non-cacheable & sandbox headers
    const evidenceRes = await request(app.getHttpServer())
      .get(`/admin/teacher-applications/${submittedAppId}/national-id`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(200);
    expect(evidenceRes.headers['cache-control']).toBe('private, no-store');
    expect(evidenceRes.headers['x-content-type-options']).toBe('nosniff');
    expect(evidenceRes.headers['content-security-policy']).toBe(
      "default-src 'none'; sandbox",
    );
    expect(evidenceRes.headers['content-type']).toContain('image/png');
    expect(Buffer.from(evidenceRes.body as Buffer)).toEqual(SAMPLE_PNG_BYTES);
  });

  it('requires manual phone verification and valid catalog permissions to approve atomically, blocks duplicate permissions, and unlocks Teacher Dashboard', async () => {
    const { admin, physics, chemistry } = await seedCatalogOfferings();

    // Seed a third valid SubjectOffering NOT requested by the applicant to test catalog deletion guard on TeachingPermission directly
    const mathSubjectRes = await request(app.getHttpServer())
      .post('/admin/catalog/subjects')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ nameAr: 'الرياضيات البحتة', slug: 'pure-math-review' })
      .expect(201);
    const mathSubjectId = (mathSubjectRes.body as { id: string }).id;
    await request(app.getHttpServer())
      .post('/admin/catalog/subject-offerings')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({
        subjectId: mathSubjectId,
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_MATH,
      })
      .expect(201);

    const teacher = await signInAsTeacher({
      code: 'teacher-approve-1',
      sub: 'sub-teacher-approve-1',
      email: 'approve.teacher@mo3afer.com',
      displayName: 'أستاذ حسن',
    });

    const { applicationId } = await createSubmittedApplication({
      teacherCookie: teacher.accessCookie.value,
      phone: '01055556666',
      yearsOfExperience: 11,
      selections: [
        { subjectId: physics.subjectId, gradeId: physics.gradeId },
        { subjectId: chemistry.subjectId, gradeId: chemistry.gradeId },
      ],
    });

    // Reject missing/false phoneVerified -> 400
    await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${applicationId}/approve`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({
        phoneVerified: false,
        permissions: [
          { subjectId: physics.subjectId, gradeId: physics.gradeId },
        ],
      })
      .expect(400);

    // Reject empty permissions -> 400
    await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${applicationId}/approve`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({
        phoneVerified: true,
        permissions: [],
      })
      .expect(400);

    // Reject invalid Subject-Grade offering -> 400 INVALID_CATALOG_SELECTION
    const invalidCatalogRes = await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${applicationId}/approve`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({
        phoneVerified: true,
        permissions: [
          { subjectId: physics.subjectId, gradeId: GRADE_IDS.SECONDARY_1 },
        ],
      })
      .expect(400);
    expect(invalidCatalogRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.INVALID_CATALOG_SELECTION,
    });

    // Reject untrusted Origin -> 403
    await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${applicationId}/approve`)
      .set('Origin', 'https://evil.example')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({
        phoneVerified: true,
        permissions: [
          { subjectId: physics.subjectId, gradeId: physics.gradeId },
        ],
      })
      .expect(403);

    // Nothing was mutated on failed validation attempts
    expect(await prisma.teachingPermission.count()).toBe(0);
    const stillSubmitted = await prisma.teacherApplication.findUniqueOrThrow({
      where: { id: applicationId },
    });
    expect(stillSubmitted.status).toBe('SUBMITTED');
    expect(stillSubmitted.phoneVerified).toBe(false);
    await notifications(teacher.accessCookie.value).expect(200, []);
    await app.get(NotificationEmails).run(new Date());
    expect(email.send).not.toHaveBeenCalled();

    // Approve with phoneVerified: true, subset of requested permissions + deduplicated duplicate pair + math permission
    fakeClock.advanceMs(5 * 60_000); // within short-lived access token TTL
    const approvedAtIso = fakeClock.now().toISOString();
    const approveRes = await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${applicationId}/approve`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({
        phoneVerified: true,
        permissions: [
          { subjectId: physics.subjectId, gradeId: physics.gradeId },
          { subjectId: physics.subjectId, gradeId: physics.gradeId },
          { subjectId: mathSubjectId, gradeId: GRADE_IDS.SECONDARY_3 },
        ],
      })
      .expect(200);

    const approvedDetail = adminTeacherApplicationDetailResponseSchema.parse(
      approveRes.body,
    );
    expect(approvedDetail.application).toMatchObject({
      id: applicationId,
      status: 'APPROVED',
      phoneVerified: true,
      phoneVerifiedAt: approvedAtIso,
      reviewedAt: approvedAtIso,
      rejectionReason: null,
      reviewedBy: {
        id: admin.userId,
      },
    });
    expect(approvedDetail.application.grantedPermissions).toHaveLength(2);
    expect(await prisma.teachingPermission.count()).toBe(2);

    // Concurrent & sequential repeated approvals cannot duplicate permissions -> 409 APPLICATION_NOT_SUBMITTED
    const [repeatApprove1, repeatApprove2] = await Promise.all([
      request(app.getHttpServer())
        .post(`/admin/teacher-applications/${applicationId}/approve`)
        .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
        .send({
          phoneVerified: true,
          permissions: [
            { subjectId: physics.subjectId, gradeId: physics.gradeId },
          ],
        }),
      request(app.getHttpServer())
        .post(`/admin/teacher-applications/${applicationId}/approve`)
        .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
        .send({
          phoneVerified: true,
          permissions: [
            { subjectId: physics.subjectId, gradeId: physics.gradeId },
          ],
        }),
    ]);
    expect(repeatApprove1.status).toBe(409);
    expect(repeatApprove2.status).toBe(409);
    expect(repeatApprove1.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_SUBMITTED,
    });
    expect(await prisma.teachingPermission.count()).toBe(2);

    const inbox = await notifications(teacher.accessCookie.value)
      .expect('Cache-Control', 'no-store')
      .expect(200);
    expect(inbox.body).toMatchObject([
      {
        messageAr: 'تم قبول طلب انضمامك كمعلم في معافر.',
        href: '/teacher',
        linkLabelAr: 'فتح لوحة تحكم المعلم',
      },
    ]);
    await notifications(admin.accessCookie).expect(200, []);
    await app.get(NotificationEmails).run(new Date());
    expect(email.send.mock.calls).toEqual([
      [
        {
          to: 'approve.teacher@mo3afer.com',
          idempotencyKey: (inbox.body as { id: string }[])[0].id,
          text: 'تم قبول طلب انضمامك كمعلم في معافر.\n\nفتح لوحة تحكم المعلم\nhttp://localhost:3001/teacher',
        },
      ],
    ]);

    // Teacher's GET /auth/me reflects APPROVED status immediately and GET /teacher/dashboard unlocks
    const meRes = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(200);
    expect(currentUserSchema.parse(meRes.body).teacherApplicationStatus).toBe(
      'APPROVED',
    );

    const dashboardRes = await request(app.getHttpServer())
      .get('/teacher/dashboard')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(200);
    expect(dashboardRes.headers['cache-control']).toBe('private, no-store');
    const dashboard = teacherDashboardResponseSchema.parse(dashboardRes.body);
    expect(dashboard.application).toMatchObject({
      id: applicationId,
      status: 'APPROVED',
      phone: '+201055556666',
      phoneVerified: true,
      phoneVerifiedAt: approvedAtIso,
      yearsOfExperience: 11,
      approvedAt: approvedAtIso,
    });
    expect(dashboard.permissions.map((p) => p.subjectId).sort()).toEqual(
      [physics.subjectId, mathSubjectId].sort(),
    );

    // Admin list reflects APPROVED bucket and grantedPermissionsCount = 2
    const approvedListRes = await request(app.getHttpServer())
      .get('/admin/teacher-applications?status=APPROVED')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(200);
    const approvedList = adminTeacherApplicationListResponseSchema.parse(
      approvedListRes.body,
    );
    expect(approvedList.counts).toEqual({
      submitted: 0,
      approved: 1,
      rejected: 0,
    });
    expect(approvedList.applications[0]?.grantedPermissionsCount).toBe(2);

    // Catalog Subject referenced only by TeachingPermission cannot be deleted -> 409 CATALOG_IN_USE
    const deletePermittedSubjectRes = await request(app.getHttpServer())
      .delete(`/admin/catalog/subjects/${mathSubjectId}`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(409);
    expect(deletePermittedSubjectRes.body).toMatchObject({
      code: CATALOG_ERROR_CODES.CATALOG_IN_USE,
    });
  });

  async function rejectFirstSubmission() {
    const { admin, physics } = await seedCatalogOfferings();
    const address = 'applicant@mo3afer.com';
    const applicant = await signInAsTeacher({
      code: 'applicant',
      sub: 'sub-applicant',
      email: address,
      displayName: 'أستاذة سارة',
    });
    const cookie = applicant.accessCookie.value;
    const { applicationId } = await createSubmittedApplication({
      teacherCookie: cookie,
      selections: [{ subjectId: physics.subjectId, gradeId: physics.gradeId }],
    });
    const reject = (submissionNumber: number) =>
      request(app.getHttpServer())
        .post(`/admin/teacher-applications/${applicationId}/reject`)
        .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
        .send({
          submissionNumber,
          reason: 'يرجى رفع صورة أوضح لبطاقة الرقم القومي.',
        });

    await reject(1).expect(200);
    return { address, admin, cookie, reject };
  }

  it('retries a private rejection email with the same delivery key', async () => {
    const { address, cookie, reject } = await rejectFirstSubmission();
    await reject(1).expect(409);
    const first = await notifications(cookie).expect(200);
    const rejection = {
      messageAr: 'تم رفض طلب انضمامك كمعلم في معافر.',
      href: '/teacher/apply',
      linkLabelAr: 'عرض سبب الرفض وتعديل الطلب',
    };
    expect(first.body).toMatchObject([rejection]);
    const job = app.get(NotificationEmails);
    const now = Date.now();
    email.send.mockRejectedValueOnce(new Error('offline'));
    await expect(job.run(new Date(now))).rejects.toThrow();
    await job.run(new Date(now + 120_000));
    const message = {
      to: address,
      idempotencyKey: (first.body as { id: string }[])[0].id,
      text: 'تم رفض طلب انضمامك كمعلم في معافر.\n\nعرض سبب الرفض وتعديل الطلب\nhttp://localhost:3001/teacher/apply',
    };
    expect(email.send.mock.calls).toEqual([[message], [message]]);

    await notifications(cookie).expect(200, first.body);
  });

  it('ignores a delayed decision retry after resubmission and notifies for a fresh decision', async () => {
    const { cookie, reject, address } = await rejectFirstSubmission();
    const first = await notifications(cookie).expect(200);
    // Keep the clock fixed. The same application can receive the same decision again.
    for (const action of ['return-to-draft', 'submit']) {
      await request(app.getHttpServer())
        .post(`/teacher/application/${action}`)
        .set('Cookie', [`ma3afer_access=${cookie}`])
        .expect(200);
      await notifications(cookie).expect(200, first.body);
    }
    await reject(1).expect(409);
    await notifications(cookie).expect(200, first.body);
    await reject(2).expect(200);
    const second = await notifications(cookie).expect(200);
    const notices = second.body as { id: string }[];
    expect(notices).toHaveLength(2);
    expect(notices[0].id).not.toBe(notices[1].id);
    await app.get(NotificationEmails).run(new Date());
    for (const { id } of notices) {
      expect(email.send).toHaveBeenCalledWith(
        expect.objectContaining({ to: address, idempotencyKey: id }),
      );
    }
    expect(email.send).toHaveBeenCalledTimes(2);
  });

  it('keeps the applicant’s inbox private and readable after a role change', async () => {
    const { admin, address, cookie } = await rejectFirstSubmission();
    const inbox = await notifications(cookie).expect(200);
    expect(inbox.body).toHaveLength(1);
    const { user } = await promoteUserToAdmin(prisma, address);
    await notifications(cookie)
      .query({ expectedUserId: user.id })
      .expect(200, inbox.body);
    await notifications(admin.accessCookie)
      .query({ userId: user.id })
      .expect(200, []);
    await notifications(admin.accessCookie)
      .query({ expectedUserId: user.id })
      .expect(409);
    await request(app.getHttpServer()).get('/notifications').expect(401);
  });

  it('supports Admin rejection, returning REJECTED applications to DRAFT, revising, resubmitting, and final approval', async () => {
    const { admin, physics, chemistry } = await seedCatalogOfferings();

    const teacher = await signInAsTeacher({
      code: 'teacher-reject-flow',
      sub: 'sub-teacher-reject-flow',
      email: 'reject.teacher@mo3afer.com',
      displayName: 'أستاذة سارة',
    });

    const { applicationId } = await createSubmittedApplication({
      teacherCookie: teacher.accessCookie.value,
      phone: '01077778888',
      yearsOfExperience: 4,
      sampleVideoUrl: 'https://www.youtube.com/watch?v=first-attempt',
      selections: [{ subjectId: physics.subjectId, gradeId: physics.gradeId }],
    });

    // Cannot return to draft while SUBMITTED -> 409 APPLICATION_NOT_REJECTED
    const returnSubmittedRes = await request(app.getHttpServer())
      .post('/teacher/application/return-to-draft')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(409);
    expect(returnSubmittedRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_REJECTED,
    });

    // Reject requires non-empty reason and trusted origin
    await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${applicationId}/reject`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ reason: '   ' })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${applicationId}/reject`)
      .set('Origin', 'https://evil.example')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ reason: 'سبب الرفض' })
      .expect(403);

    fakeClock.advanceMs(60_000);
    const rejectedAtIso = fakeClock.now().toISOString();
    const rejectionReason =
      'يرجى رفع صورة أوضح لبطاقة الرقم القومي وتحديث رابط الفيديو.';
    const rejectRes = await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${applicationId}/reject`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ reason: `  ${rejectionReason}  ` })
      .expect(200);

    const rejectedDetail = adminTeacherApplicationDetailResponseSchema.parse(
      rejectRes.body,
    );
    expect(rejectedDetail.application).toMatchObject({
      id: applicationId,
      status: 'REJECTED',
      phoneVerified: false,
      phoneVerifiedAt: null,
      reviewedAt: rejectedAtIso,
      rejectionReason,
      reviewedBy: { id: admin.userId },
      grantedPermissions: [],
    });
    expect(await prisma.teachingPermission.count()).toBe(0);

    // Rejected teacher cannot access dashboard and cannot edit directly until returning to DRAFT
    const rejectedMeRes = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(200);
    expect(
      currentUserSchema.parse(rejectedMeRes.body).teacherApplicationStatus,
    ).toBe('REJECTED');

    const rejectedDashRes = await request(app.getHttpServer())
      .get('/teacher/dashboard')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(403);
    expect(rejectedDashRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED,
    });

    const editRejectedRes = await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .send({ yearsOfExperience: 5 })
      .expect(409);
    expect(editRejectedRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_EDITABLE,
    });

    // Repeated reject or approve on REJECTED -> 409 APPLICATION_NOT_SUBMITTED
    const repeatRejectRes = await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${applicationId}/reject`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ reason: 'رفض مكرر' })
      .expect(409);
    expect(repeatRejectRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_SUBMITTED,
    });
    await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${applicationId}/approve`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({
        phoneVerified: true,
        permissions: [
          { subjectId: physics.subjectId, gradeId: physics.gradeId },
        ],
      })
      .expect(409);

    // Return to DRAFT (untrusted origin rejected first)
    await request(app.getHttpServer())
      .post('/teacher/application/return-to-draft')
      .set('Origin', 'https://evil.example')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(403);

    const reopenRes = await request(app.getHttpServer())
      .post('/teacher/application/return-to-draft')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(200);
    const reopened = teacherApplicationResponseSchema.parse(reopenRes.body);
    expect(reopened.application).toMatchObject({
      id: applicationId,
      status: 'DRAFT',
      phone: '+201077778888',
      yearsOfExperience: 4,
      sampleVideoUrl: 'https://www.youtube.com/watch?v=first-attempt',
      submittedAt: null,
      phoneVerified: false,
      phoneVerifiedAt: null,
      rejectionReason,
    });
    expect(reopened.application.nationalIdDocument).not.toBeNull();
    expect(reopened.application.requestedSelections).toHaveLength(1);

    // Returning while already DRAFT -> 409 APPLICATION_NOT_REJECTED
    await request(app.getHttpServer())
      .post('/teacher/application/return-to-draft')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(409);

    // Revise draft fields and resubmit
    await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .send({
        yearsOfExperience: 5,
        sampleVideoUrl: 'https://www.youtube.com/watch?v=revised-attempt',
        requestedSelections: [
          { subjectId: physics.subjectId, gradeId: physics.gradeId },
          { subjectId: chemistry.subjectId, gradeId: chemistry.gradeId },
        ],
      })
      .expect(200);

    fakeClock.advanceMs(60_000);
    const resubmittedAtIso = fakeClock.now().toISOString();
    const resubmitRes = await request(app.getHttpServer())
      .post('/teacher/application/submit')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(200);
    const resubmitted = teacherApplicationResponseSchema.parse(
      resubmitRes.body,
    );
    expect(resubmitted.application).toMatchObject({
      id: applicationId,
      status: 'SUBMITTED',
      submittedAt: resubmittedAtIso,
      phoneVerified: false,
      phoneVerifiedAt: null,
      reviewedAt: null,
      rejectionReason: null,
    });

    // Admin sees resubmitted app in SUBMITTED queue and approves it
    const queueRes = await request(app.getHttpServer())
      .get('/admin/teacher-applications?status=SUBMITTED')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(200);
    const queue = adminTeacherApplicationListResponseSchema.parse(
      queueRes.body,
    );
    expect(queue.counts).toEqual({ submitted: 1, approved: 0, rejected: 0 });
    expect(queue.applications[0]?.id).toBe(applicationId);

    const detailBeforeApproveRes = await request(app.getHttpServer())
      .get(`/admin/teacher-applications/${applicationId}`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(200);
    const detailBeforeApprove =
      adminTeacherApplicationDetailResponseSchema.parse(
        detailBeforeApproveRes.body,
      );
    expect(detailBeforeApprove.application.reviewedBy).toBeNull();
    expect(detailBeforeApprove.application.rejectionReason).toBeNull();
    expect(detailBeforeApprove.application.submissionNumber).toBe(2);

    fakeClock.advanceMs(60_000);
    await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${applicationId}/approve`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({
        submissionNumber: detailBeforeApprove.application.submissionNumber,
        phoneVerified: true,
        permissions: [
          { subjectId: physics.subjectId, gradeId: physics.gradeId },
          { subjectId: chemistry.subjectId, gradeId: chemistry.gradeId },
        ],
      })
      .expect(200);

    // Approved teacher now reaches dashboard and cannot return-to-draft
    const finalDashRes = await request(app.getHttpServer())
      .get('/teacher/dashboard')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(200);
    const finalDash = teacherDashboardResponseSchema.parse(finalDashRes.body);
    expect(finalDash.permissions).toHaveLength(2);

    await request(app.getHttpServer())
      .post('/teacher/application/return-to-draft')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(409);
  });
});
