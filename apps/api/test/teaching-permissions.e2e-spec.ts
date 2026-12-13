import type { INestApplication } from '@nestjs/common';
import {
  ONBOARDING_ERROR_CODES,
  TEACHER_APPLICATION_ERROR_CODES,
  TEACHING_PERMISSION_ERROR_CODES,
  adminApprovedTeacherListResponseSchema,
  adminTeacherPermissionsResponseSchema,
  grantTeachingPermissionResponseSchema,
  revokeTeachingPermissionResponseSchema,
  teacherDashboardResponseSchema,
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

describe('Admin Teaching Permissions Management after Approval (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let fakeClock: FakeClock;
  let fakeGoogle: FakeGoogleOAuthClient;
  let fakeStorage: FakePrivateEvidenceStorage;

  beforeAll(async () => {
    fakeClock = new FakeClock(new Date('2026-12-12T10:00:00.000Z'));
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
      'physics-perm',
      GRADE_IDS.SECONDARY_3,
      TRACK_IDS.SCIENTIFIC_SCIENCES,
    );
    const chemistry = await createOffering(
      'الكيمياء',
      'chemistry-perm',
      GRADE_IDS.SECONDARY_2,
      TRACK_IDS.SCIENTIFIC,
    );
    const math = await createOffering(
      'الرياضيات البحتة',
      'math-perm',
      GRADE_IDS.SECONDARY_1,
      TRACK_IDS.GENERAL,
    );

    return { admin, physics, chemistry, math };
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
        sampleVideoUrl: 'https://www.youtube.com/watch?v=demo15',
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
    teacherCookie: string;
    phone?: string;
    requestedSelections: Array<{ subjectId: string; gradeId: string }>;
    grantedPermissions?: Array<{ subjectId: string; gradeId: string }>;
  }): Promise<string> {
    const applicationId = await submitTeacherApplication({
      teacherCookie: params.teacherCookie,
      phone: params.phone,
      selections: params.requestedSelections,
    });

    await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${applicationId}/approve`)
      .set('Cookie', [`ma3afer_access=${params.adminCookie}`])
      .send({
        phoneVerified: true,
        permissions: params.grantedPermissions ?? params.requestedSelections,
      })
      .expect(200);

    return applicationId;
  }

  it('lists only APPROVED Teachers with counts, returns active permissions, and enforces Admin RBAC', async () => {
    const { admin, physics, chemistry } = await seedCatalogOfferings();
    const student = await signInAsStudent('rbac');

    const approvedTeacher = await signInAsTeacher({
      code: 'teacher-approved',
      sub: 'sub-teacher-approved',
      email: 'approved.teacher@mo3afer.com',
      displayName: 'أستاذ معتمد',
    });
    await approveTeacher({
      adminCookie: admin.accessCookie,
      teacherCookie: approvedTeacher.accessCookie,
      phone: '01011112222',
      requestedSelections: [
        { subjectId: physics.subjectId, gradeId: physics.gradeId },
        { subjectId: chemistry.subjectId, gradeId: chemistry.gradeId },
      ],
      grantedPermissions: [
        { subjectId: physics.subjectId, gradeId: physics.gradeId },
      ],
    });

    // Unapproved Teachers (SUBMITTED, DRAFT, REJECTED, and no application)
    const submittedTeacher = await signInAsTeacher({
      code: 'teacher-submitted',
      sub: 'sub-teacher-submitted',
      email: 'submitted.teacher@mo3afer.com',
      displayName: 'أستاذ منتظر',
    });
    await submitTeacherApplication({
      teacherCookie: submittedTeacher.accessCookie,
      selections: [{ subjectId: physics.subjectId, gradeId: physics.gradeId }],
    });

    const draftTeacher = await signInAsTeacher({
      code: 'teacher-draft',
      sub: 'sub-teacher-draft',
      email: 'draft.teacher@mo3afer.com',
      displayName: 'أستاذ مسودة',
    });
    await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${draftTeacher.accessCookie}`])
      .send({ phone: '01033334444' })
      .expect(200);

    const rejectedTeacher = await signInAsTeacher({
      code: 'teacher-rejected',
      sub: 'sub-teacher-rejected',
      email: 'rejected.teacher@mo3afer.com',
      displayName: 'أستاذ مرفوض',
    });
    const rejectedAppId = await submitTeacherApplication({
      teacherCookie: rejectedTeacher.accessCookie,
      selections: [{ subjectId: physics.subjectId, gradeId: physics.gradeId }],
    });
    await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${rejectedAppId}/reject`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ reason: 'يرجى توضيح الصورة' })
      .expect(200);

    // Anonymous -> 401
    await request(app.getHttpServer()).get('/admin/teachers').expect(401);
    await request(app.getHttpServer())
      .get(`/admin/teachers/${approvedTeacher.userId}/permissions`)
      .expect(401);

    // Student -> 403 ROLE_FORBIDDEN
    const studentListRes = await request(app.getHttpServer())
      .get('/admin/teachers')
      .set('Cookie', [`ma3afer_access=${student.accessCookie}`])
      .expect(403);
    expect(studentListRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
    });

    // Approved Teacher -> 403 ROLE_FORBIDDEN (even on own ID)
    const teacherListRes = await request(app.getHttpServer())
      .get('/admin/teachers')
      .set('Cookie', [`ma3afer_access=${approvedTeacher.accessCookie}`])
      .expect(403);
    expect(teacherListRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
    });
    const teacherSelfViewRes = await request(app.getHttpServer())
      .get(`/admin/teachers/${approvedTeacher.userId}/permissions`)
      .set('Cookie', [`ma3afer_access=${approvedTeacher.accessCookie}`])
      .expect(403);
    expect(teacherSelfViewRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
    });

    // Admin lists approved teachers -> only approvedTeacher
    const listRes = await request(app.getHttpServer())
      .get('/admin/teachers')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(200);
    expect(listRes.headers['cache-control']).toBe('private, no-store');
    const list = adminApprovedTeacherListResponseSchema.parse(listRes.body);
    expect(list.teachers).toHaveLength(1);
    expect(list.teachers[0]).toMatchObject({
      id: approvedTeacher.userId,
      email: 'approved.teacher@mo3afer.com',
      displayName: 'أستاذ معتمد',
      phone: '+201011112222',
      permissionsCount: 1,
    });

    // Admin views approved teacher permissions
    const permsRes = await request(app.getHttpServer())
      .get(`/admin/teachers/${approvedTeacher.userId}/permissions`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(200);
    expect(permsRes.headers['cache-control']).toBe('private, no-store');
    const perms = adminTeacherPermissionsResponseSchema.parse(permsRes.body);
    expect(perms.teacher.id).toBe(approvedTeacher.userId);
    expect(perms.teacher.permissionsCount).toBe(1);
    expect(perms.permissions).toHaveLength(1);
    expect(perms.permissions[0]).toMatchObject({
      subjectId: physics.subjectId,
      gradeId: physics.gradeId,
      subject: { nameAr: 'الفيزياء' },
      grade: { nameAr: 'الصف الثالث الثانوي' },
    });

    // Malformed UUID -> 400
    await request(app.getHttpServer())
      .get('/admin/teachers/not-a-uuid/permissions')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(400);

    // Unknown UUID or Student/Admin user -> 404 TEACHER_NOT_FOUND
    const unknownRes = await request(app.getHttpServer())
      .get('/admin/teachers/550e8400-e29b-41d4-a716-446655449999/permissions')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(404);
    expect(unknownRes.body).toMatchObject({
      code: TEACHING_PERMISSION_ERROR_CODES.TEACHER_NOT_FOUND,
    });

    const studentTargetRes = await request(app.getHttpServer())
      .get(`/admin/teachers/${student.userId}/permissions`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(404);
    expect(studentTargetRes.body).toMatchObject({
      code: TEACHING_PERMISSION_ERROR_CODES.TEACHER_NOT_FOUND,
    });

    const adminTargetRes = await request(app.getHttpServer())
      .get(`/admin/teachers/${admin.userId}/permissions`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(404);
    expect(adminTargetRes.body).toMatchObject({
      code: TEACHING_PERMISSION_ERROR_CODES.TEACHER_NOT_FOUND,
    });

    // Unapproved Teachers (SUBMITTED / DRAFT / REJECTED) -> 409 TEACHER_NOT_APPROVED
    for (const teacherId of [
      submittedTeacher.userId,
      draftTeacher.userId,
      rejectedTeacher.userId,
    ]) {
      const unapprovedRes = await request(app.getHttpServer())
        .get(`/admin/teachers/${teacherId}/permissions`)
        .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
        .expect(409);
      expect(unapprovedRes.body).toMatchObject({
        code: TEACHING_PERMISSION_ERROR_CODES.TEACHER_NOT_APPROVED,
      });
    }
  });

  it('grants new Subject-Grade permissions atomically, rejects duplicates and invalid catalog pairs, reflects additions on Teacher Dashboard, and blocks Teacher self-granting', async () => {
    const { admin, physics, chemistry, math } = await seedCatalogOfferings();
    const student = await signInAsStudent('grant');

    const teacher = await signInAsTeacher({
      code: 'teacher-grant',
      sub: 'sub-teacher-grant',
      email: 'grant.teacher@mo3afer.com',
      displayName: 'أستاذ طارق',
    });
    const applicationId = await approveTeacher({
      adminCookie: admin.accessCookie,
      teacherCookie: teacher.accessCookie,
      requestedSelections: [
        { subjectId: physics.subjectId, gradeId: physics.gradeId },
      ],
    });

    const submittedTeacher = await signInAsTeacher({
      code: 'teacher-unapproved-grant',
      sub: 'sub-teacher-unapproved-grant',
      email: 'pending.grant@mo3afer.com',
      displayName: 'أستاذ غير معتمد',
    });
    await submitTeacherApplication({
      teacherCookie: submittedTeacher.accessCookie,
      selections: [{ subjectId: physics.subjectId, gradeId: physics.gradeId }],
    });

    // Uppercase UUIDs must resolve to the same catalog pair as lowercase UUIDs.
    fakeClock.advanceMs(60_000);
    const grantedAtIso = fakeClock.now().toISOString();
    const grantRes = await request(app.getHttpServer())
      .post(`/admin/teachers/${teacher.userId}/permissions`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({
        subjectId: chemistry.subjectId.toUpperCase(),
        gradeId: chemistry.gradeId.toUpperCase(),
      })
      .expect(201);
    expect(grantRes.headers['cache-control']).toBe('private, no-store');

    const grantBody = grantTeachingPermissionResponseSchema.parse(
      grantRes.body,
    );
    expect(grantBody.permission).toMatchObject({
      subjectId: chemistry.subjectId,
      gradeId: chemistry.gradeId,
      grantedAt: grantedAtIso,
      subject: { nameAr: 'الكيمياء' },
      grade: { nameAr: 'الصف الثاني الثانوي' },
    });
    expect(grantBody.permissions).toHaveLength(2);
    expect(
      grantBody.permissions.map((p) => `${p.subjectId}:${p.gradeId}`),
    ).toEqual(
      expect.arrayContaining([
        `${physics.subjectId}:${physics.gradeId}`,
        `${chemistry.subjectId}:${chemistry.gradeId}`,
      ]),
    );

    const dbGranted = await prisma.teachingPermission.findUniqueOrThrow({
      where: {
        teacherId_subjectId_gradeId: {
          teacherId: teacher.userId,
          subjectId: chemistry.subjectId,
          gradeId: chemistry.gradeId,
        },
      },
    });
    expect(dbGranted.grantedById).toBe(admin.userId);

    // Teacher Dashboard reflects addition alongside existing permission on next read
    const dashAfterGrantRes = await request(app.getHttpServer())
      .get('/teacher/dashboard')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .expect(200);
    const dashAfterGrant = teacherDashboardResponseSchema.parse(
      dashAfterGrantRes.body,
    );
    expect(dashAfterGrant.permissions).toHaveLength(2);
    expect(
      dashAfterGrant.permissions.map((p) => `${p.subjectId}:${p.gradeId}`),
    ).toEqual(
      expect.arrayContaining([
        `${physics.subjectId}:${physics.gradeId}`,
        `${chemistry.subjectId}:${chemistry.gradeId}`,
      ]),
    );

    // Duplicate grant -> 409 TEACHING_PERMISSION_ALREADY_EXISTS and still 1 row
    const duplicateRes = await request(app.getHttpServer())
      .post(`/admin/teachers/${teacher.userId}/permissions`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ subjectId: chemistry.subjectId, gradeId: chemistry.gradeId })
      .expect(409);
    expect(duplicateRes.body).toMatchObject({
      code: TEACHING_PERMISSION_ERROR_CODES.TEACHING_PERMISSION_ALREADY_EXISTS,
    });
    expect(
      await prisma.teachingPermission.count({
        where: {
          teacherId: teacher.userId,
          subjectId: chemistry.subjectId,
          gradeId: chemistry.gradeId,
        },
      }),
    ).toBe(1);

    // Concurrent duplicate grants for a new Subject-Grade -> one 201, one 409, 1 row in DB
    const [concurrentA, concurrentB] = await Promise.all([
      request(app.getHttpServer())
        .post(`/admin/teachers/${teacher.userId}/permissions`)
        .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
        .send({ subjectId: math.subjectId, gradeId: math.gradeId }),
      request(app.getHttpServer())
        .post(`/admin/teachers/${teacher.userId}/permissions`)
        .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
        .send({ subjectId: math.subjectId, gradeId: math.gradeId }),
    ]);
    const statuses = [concurrentA.status, concurrentB.status].sort(
      (a, b) => a - b,
    );
    expect(statuses).toEqual([201, 409]);
    const failedConcurrent =
      concurrentA.status === 409 ? concurrentA : concurrentB;
    expect(failedConcurrent.body).toMatchObject({
      code: TEACHING_PERMISSION_ERROR_CODES.TEACHING_PERMISSION_ALREADY_EXISTS,
    });
    expect(
      await prisma.teachingPermission.count({
        where: {
          teacherId: teacher.userId,
          subjectId: math.subjectId,
          gradeId: math.gradeId,
        },
      }),
    ).toBe(1);

    // Invalid catalog (subjectId, gradeId) without active SubjectOffering -> 400 INVALID_CATALOG_SELECTION
    const invalidCatalogRes = await request(app.getHttpServer())
      .post(`/admin/teachers/${teacher.userId}/permissions`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ subjectId: physics.subjectId, gradeId: GRADE_IDS.SECONDARY_1 })
      .expect(400);
    expect(invalidCatalogRes.body).toMatchObject({
      code: TEACHING_PERMISSION_ERROR_CODES.INVALID_CATALOG_SELECTION,
    });

    // Unapproved teacher -> 409 TEACHER_NOT_APPROVED
    const unapprovedGrantRes = await request(app.getHttpServer())
      .post(`/admin/teachers/${submittedTeacher.userId}/permissions`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ subjectId: physics.subjectId, gradeId: physics.gradeId })
      .expect(409);
    expect(unapprovedGrantRes.body).toMatchObject({
      code: TEACHING_PERMISSION_ERROR_CODES.TEACHER_NOT_APPROVED,
    });

    // Unknown UUID or Student user -> 404 TEACHER_NOT_FOUND
    await request(app.getHttpServer())
      .post('/admin/teachers/550e8400-e29b-41d4-a716-446655449999/permissions')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ subjectId: physics.subjectId, gradeId: physics.gradeId })
      .expect(404);
    const studentTargetGrantRes = await request(app.getHttpServer())
      .post(`/admin/teachers/${student.userId}/permissions`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ subjectId: physics.subjectId, gradeId: physics.gradeId })
      .expect(404);
    expect(studentTargetGrantRes.body).toMatchObject({
      code: TEACHING_PERMISSION_ERROR_CODES.TEACHER_NOT_FOUND,
    });

    // AC4: Teacher cannot grant themselves another Subject or Grade; only Admin can change permissions
    const extraSubjectRes = await request(app.getHttpServer())
      .post('/admin/catalog/subjects')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ nameAr: 'الأحياء', slug: 'biology-perm' })
      .expect(201);
    const biologyId = (extraSubjectRes.body as { id: string }).id;
    await request(app.getHttpServer())
      .post('/admin/catalog/subject-offerings')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({
        subjectId: biologyId,
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
      })
      .expect(201);

    // Unauthenticated -> 401 on mutating POST
    await request(app.getHttpServer())
      .post(`/admin/teachers/${teacher.userId}/permissions`)
      .send({ subjectId: biologyId, gradeId: GRADE_IDS.SECONDARY_3 })
      .expect(401);

    const selfGrantRes = await request(app.getHttpServer())
      .post(`/admin/teachers/${teacher.userId}/permissions`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ subjectId: biologyId, gradeId: GRADE_IDS.SECONDARY_3 })
      .expect(403);
    expect(selfGrantRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
    });

    const editApprovedAppRes = await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        requestedSelections: [
          { subjectId: physics.subjectId, gradeId: physics.gradeId },
          { subjectId: biologyId, gradeId: GRADE_IDS.SECONDARY_3 },
        ],
      })
      .expect(409);
    expect(editApprovedAppRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_EDITABLE,
    });

    const selfApproveRes = await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${applicationId}/approve`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        phoneVerified: true,
        permissions: [{ subjectId: biologyId, gradeId: GRADE_IDS.SECONDARY_3 }],
      })
      .expect(403);
    expect(selfApproveRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
    });

    const studentGrantRes = await request(app.getHttpServer())
      .post(`/admin/teachers/${teacher.userId}/permissions`)
      .set('Cookie', [`ma3afer_access=${student.accessCookie}`])
      .send({ subjectId: biologyId, gradeId: GRADE_IDS.SECONDARY_3 })
      .expect(403);
    expect(studentGrantRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
    });

    await request(app.getHttpServer())
      .post(`/admin/teachers/${teacher.userId}/permissions`)
      .set('Origin', 'https://evil.example')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ subjectId: biologyId, gradeId: GRADE_IDS.SECONDARY_3 })
      .expect(403);

    // Teacher Dashboard remains strictly at the 3 Admin-granted permissions
    const finalDashRes = await request(app.getHttpServer())
      .get('/teacher/dashboard')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .expect(200);
    const finalDash = teacherDashboardResponseSchema.parse(finalDashRes.body);
    expect(finalDash.permissions).toHaveLength(3);
  });

  it('selectively revokes one permission without affecting other grants or other teachers, reflects revocations on Teacher Dashboard, and enforces Admin RBAC', async () => {
    const { admin, physics, chemistry } = await seedCatalogOfferings();
    const student = await signInAsStudent('revoke');

    const teacherA = await signInAsTeacher({
      code: 'teacher-revoke-a',
      sub: 'sub-teacher-revoke-a',
      email: 'revoke.a@mo3afer.com',
      displayName: 'أستاذة سارة',
    });
    await approveTeacher({
      adminCookie: admin.accessCookie,
      teacherCookie: teacherA.accessCookie,
      requestedSelections: [
        { subjectId: physics.subjectId, gradeId: physics.gradeId },
        { subjectId: chemistry.subjectId, gradeId: chemistry.gradeId },
      ],
    });

    const teacherB = await signInAsTeacher({
      code: 'teacher-revoke-b',
      sub: 'sub-teacher-revoke-b',
      email: 'revoke.b@mo3afer.com',
      displayName: 'أستاذ ياسر',
    });
    await approveTeacher({
      adminCookie: admin.accessCookie,
      teacherCookie: teacherB.accessCookie,
      requestedSelections: [
        { subjectId: physics.subjectId, gradeId: physics.gradeId },
      ],
    });

    const initialTeacherAPerms = adminTeacherPermissionsResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .get(`/admin/teachers/${teacherA.userId}/permissions`)
          .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
          .expect(200)
      ).body,
    );
    const initialTeacherBPerms = adminTeacherPermissionsResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .get(`/admin/teachers/${teacherB.userId}/permissions`)
          .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
          .expect(200)
      ).body,
    );

    const teacherAPhysicsPerm = initialTeacherAPerms.permissions.find(
      (p) => p.subjectId === physics.subjectId,
    )!;
    const teacherAChemistryPerm = initialTeacherAPerms.permissions.find(
      (p) => p.subjectId === chemistry.subjectId,
    )!;
    const teacherBPhysicsPerm = initialTeacherBPerms.permissions[0];

    // Unauthenticated, Teacher (self and cross-teacher), Student, and untrusted Origin cannot grant/revoke permissions
    await request(app.getHttpServer())
      .delete(
        `/admin/teachers/${teacherA.userId}/permissions/${teacherAPhysicsPerm.id}`,
      )
      .expect(401);

    await request(app.getHttpServer())
      .post(`/admin/teachers/${teacherA.userId}/permissions`)
      .set('Cookie', [`ma3afer_access=${teacherB.accessCookie}`])
      .send({ subjectId: chemistry.subjectId, gradeId: chemistry.gradeId })
      .expect(403);

    await request(app.getHttpServer())
      .delete(
        `/admin/teachers/${teacherA.userId}/permissions/${teacherAPhysicsPerm.id}`,
      )
      .set('Cookie', [`ma3afer_access=${teacherB.accessCookie}`])
      .expect(403);

    await request(app.getHttpServer())
      .delete(
        `/admin/teachers/${teacherA.userId}/permissions/${teacherAPhysicsPerm.id}`,
      )
      .set('Cookie', [`ma3afer_access=${teacherA.accessCookie}`])
      .expect(403);

    await request(app.getHttpServer())
      .delete(
        `/admin/teachers/${teacherA.userId}/permissions/${teacherAPhysicsPerm.id}`,
      )
      .set('Cookie', [`ma3afer_access=${student.accessCookie}`])
      .expect(403);

    await request(app.getHttpServer())
      .delete(
        `/admin/teachers/${teacherA.userId}/permissions/${teacherAPhysicsPerm.id}`,
      )
      .set('Origin', 'https://evil.example')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(403);

    // Cross-teacher permissionId under teacherA's URL -> 404 TEACHING_PERMISSION_NOT_FOUND, teacherB untouched
    const crossTeacherRes = await request(app.getHttpServer())
      .delete(
        `/admin/teachers/${teacherA.userId}/permissions/${teacherBPhysicsPerm.id}`,
      )
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(404);
    expect(crossTeacherRes.body).toMatchObject({
      code: TEACHING_PERMISSION_ERROR_CODES.TEACHING_PERMISSION_NOT_FOUND,
    });

    // Unknown permissionId -> 404 TEACHING_PERMISSION_NOT_FOUND
    const missingPermRes = await request(app.getHttpServer())
      .delete(
        `/admin/teachers/${teacherA.userId}/permissions/60000000-0000-4000-8000-000000009999`,
      )
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(404);
    expect(missingPermRes.body).toMatchObject({
      code: TEACHING_PERMISSION_ERROR_CODES.TEACHING_PERMISSION_NOT_FOUND,
    });

    // Admin revokes Physics from teacherA -> Chemistry and teacherB Physics remain intact
    const revokePhysicsRes = await request(app.getHttpServer())
      .delete(
        `/admin/teachers/${teacherA.userId}/permissions/${teacherAPhysicsPerm.id}`,
      )
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(200);
    expect(revokePhysicsRes.headers['cache-control']).toBe('private, no-store');

    const revokePhysicsBody = revokeTeachingPermissionResponseSchema.parse(
      revokePhysicsRes.body,
    );
    expect(revokePhysicsBody.revokedPermissionId).toBe(teacherAPhysicsPerm.id);
    expect(revokePhysicsBody.permissions).toHaveLength(1);
    expect(revokePhysicsBody.permissions[0]?.id).toBe(teacherAChemistryPerm.id);

    // Teacher A dashboard reflects revocation while preserving Chemistry
    const dashAAfterRevoke = teacherDashboardResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .get('/teacher/dashboard')
          .set('Cookie', [`ma3afer_access=${teacherA.accessCookie}`])
          .expect(200)
      ).body,
    );
    expect(dashAAfterRevoke.permissions).toHaveLength(1);
    expect(dashAAfterRevoke.permissions[0]).toMatchObject({
      id: teacherAChemistryPerm.id,
      subjectId: chemistry.subjectId,
      gradeId: chemistry.gradeId,
    });

    // Teacher B dashboard still has their Physics permission untouched
    const dashBAfterRevoke = teacherDashboardResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .get('/teacher/dashboard')
          .set('Cookie', [`ma3afer_access=${teacherB.accessCookie}`])
          .expect(200)
      ).body,
    );
    expect(dashBAfterRevoke.permissions).toHaveLength(1);
    expect(dashBAfterRevoke.permissions[0]?.id).toBe(teacherBPhysicsPerm.id);

    // Re-revoking already deleted permissionId -> 404 TEACHING_PERMISSION_NOT_FOUND
    await request(app.getHttpServer())
      .delete(
        `/admin/teachers/${teacherA.userId}/permissions/${teacherAPhysicsPerm.id}`,
      )
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(404);

    // Revoking the last remaining permission leaves [] cleanly on Teacher Dashboard
    const revokeLastRes = await request(app.getHttpServer())
      .delete(
        `/admin/teachers/${teacherA.userId}/permissions/${teacherAChemistryPerm.id}`,
      )
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .expect(200);
    const revokeLastBody = revokeTeachingPermissionResponseSchema.parse(
      revokeLastRes.body,
    );
    expect(revokeLastBody.revokedPermissionId).toBe(teacherAChemistryPerm.id);
    expect(revokeLastBody.permissions).toEqual([]);

    const dashAEmpty = teacherDashboardResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .get('/teacher/dashboard')
          .set('Cookie', [`ma3afer_access=${teacherA.accessCookie}`])
          .expect(200)
      ).body,
    );
    expect(dashAEmpty.permissions).toEqual([]);

    // Re-granting previously revoked combination succeeds cleanly and reappears on Teacher Dashboard
    fakeClock.advanceMs(60_000);
    const regrantRes = await request(app.getHttpServer())
      .post(`/admin/teachers/${teacherA.userId}/permissions`)
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ subjectId: physics.subjectId, gradeId: physics.gradeId })
      .expect(201);
    const regrantBody = grantTeachingPermissionResponseSchema.parse(
      regrantRes.body,
    );
    expect(regrantBody.permission.id).not.toBe(teacherAPhysicsPerm.id);
    expect(regrantBody.permissions).toHaveLength(1);

    const dashARegranted = teacherDashboardResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .get('/teacher/dashboard')
          .set('Cookie', [`ma3afer_access=${teacherA.accessCookie}`])
          .expect(200)
      ).body,
    );
    expect(dashARegranted.permissions).toHaveLength(1);
    expect(dashARegranted.permissions[0]).toMatchObject({
      subjectId: physics.subjectId,
      gradeId: physics.gradeId,
    });
  });
});
