import type { INestApplication } from '@nestjs/common';
import {
  ONBOARDING_ERROR_CODES,
  academicCatalogResponseSchema,
  currentUserSchema,
  deviceListResponseSchema,
  studentHomeResponseSchema,
  teacherOnboardingResponseSchema,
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
import { resetTestDatabase } from './helpers/test-database';

describe('Academic Catalog & Mandatory Onboarding Gate (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let fakeClock: FakeClock;
  let fakeGoogle: FakeGoogleOAuthClient;

  beforeAll(async () => {
    fakeClock = new FakeClock();
    fakeGoogle = new FakeGoogleOAuthClient();
    app = await createTestApp({
      clock: fakeClock,
      googleOAuthClient: fakeGoogle,
    });
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    fakeGoogle.profilesByCode.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves seeded Egyptian General Secondary Grades and 4 Baccalaureate tracks for 2nd & 3rd Secondary', async () => {
    const res = await request(app.getHttpServer())
      .get('/catalog/grades')
      .expect(200);

    const catalog = academicCatalogResponseSchema.parse(res.body);
    expect(catalog.grades.map((g) => g.slug)).toEqual([
      'secondary-1',
      'secondary-2',
      'secondary-3',
    ]);

    const [sec1, sec2, sec3] = catalog.grades;
    expect(sec1?.nameAr).toBe('الصف الأول الثانوي');
    expect(sec1?.tracks.map((t) => t.nameAr)).toEqual([
      'عام',
      'البكالوريا المصرية (السنة التمهيدية)',
    ]);

    expect(sec2?.nameAr).toBe('الصف الثاني الثانوي');
    expect(sec2?.tracks.map((t) => t.nameAr)).toEqual([
      'علمي',
      'أدبي',
      'مسار الطب وعلوم الحياة',
      'مسار الهندسة وعلوم الحاسب',
      'مسار الأعمال',
      'مسار الآداب والفنون',
    ]);

    expect(sec3?.nameAr).toBe('الصف الثالث الثانوي');
    expect(sec3?.tracks.map((t) => t.nameAr)).toEqual([
      'علمي علوم',
      'علمي رياضة',
      'أدبي',
      'مسار الطب وعلوم الحياة',
      'مسار الهندسة وعلوم الحاسب',
      'مسار الأعمال',
      'مسار الآداب والفنون',
    ]);
  });

  it('blocks incomplete users from authenticated endpoints until onboarding completes, while keeping /auth/me accessible', async () => {
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'code-incomplete',
      {
        providerId: 'google-sub-incomplete',
        email: 'incomplete@mo3afer.com',
        emailVerified: true,
        displayName: 'طالب جديد',
        avatarUrl: null,
      },
    );

    const meRes = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(200);
    expect(currentUserSchema.parse(meRes.body).onboardingCompleted).toBe(false);

    const homeRes = await request(app.getHttpServer())
      .get('/student/home')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(403);
    expect(homeRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ONBOARDING_REQUIRED,
    });

    const devicesRes = await request(app.getHttpServer())
      .get('/devices')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(403);
    expect(devicesRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ONBOARDING_REQUIRED,
    });
  });

  it('rejects invalid Egyptian mobile numbers, non-Arabic names, and mismatched Grade/Track pairs with Arabic validation errors', async () => {
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'code-invalid',
      {
        providerId: 'google-sub-invalid',
        email: 'invalid@mo3afer.com',
        emailVerified: true,
        displayName: 'طالب اختبار',
        avatarUrl: null,
      },
    );

    const invalidPhonesRes = await request(app.getHttpServer())
      .post('/onboarding/student')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .send({
        fullNameAr: 'English Name',
        phone: '01312345678',
        parentPhone: '0223456789',
        gradeId: GRADE_IDS.SECONDARY_2,
        trackId: TRACK_IDS.BACCALAUREATE_MEDICINE_LIFE_SCIENCES,
        governorate: 'CAIRO',
      })
      .expect(400);

    expect(invalidPhonesRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.VALIDATION_ERROR,
      fieldErrors: {
        fullNameAr: expect.stringMatching(/[\u0600-\u06FF]/) as unknown,
        phone: expect.stringMatching(/[\u0600-\u06FF]/) as unknown,
        parentPhone: expect.stringMatching(/[\u0600-\u06FF]/) as unknown,
      },
    });

    const mismatchedGradeTrackRes = await request(app.getHttpServer())
      .post('/onboarding/student')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .send({
        fullNameAr: 'سيف الدين محمود',
        phone: '01012345678',
        parentPhone: '01198765432',
        gradeId: GRADE_IDS.SECONDARY_1,
        trackId: TRACK_IDS.BACCALAUREATE_MEDICINE_LIFE_SCIENCES,
        governorate: 'CAIRO',
      })
      .expect(400);

    expect(mismatchedGradeTrackRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.INVALID_GRADE_TRACK,
    });
  });

  it('persists StudentProfile with phoneVerified=false, unlocks Student home, and rejects duplicate onboarding', async () => {
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'code-student-ok',
      {
        providerId: 'google-sub-student-ok',
        email: 'student.ok@mo3afer.com',
        emailVerified: true,
        displayName: 'Old Name',
        avatarUrl: null,
      },
    );

    const submitRes = await request(app.getHttpServer())
      .post('/onboarding/student')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .send({
        fullNameAr: '  يوسف   خالد   إبراهيم ',
        phone: '٠١٠-١٢٣٤-٥٦٧٨',
        parentPhone: '01555551234',
        gradeId: GRADE_IDS.SECONDARY_2,
        trackId: TRACK_IDS.BACCALAUREATE_ENGINEERING_CS,
        governorate: 'ALEXANDRIA',
      })
      .expect(201);

    const parsedSubmit = studentHomeResponseSchema.parse(submitRes.body);
    expect(parsedSubmit.user.onboardingCompleted).toBe(true);
    expect(parsedSubmit.user.displayName).toBe('يوسف خالد إبراهيم');
    expect(parsedSubmit.profile).toMatchObject({
      fullNameAr: 'يوسف خالد إبراهيم',
      phone: '+201012345678',
      phoneVerified: false,
      parentPhone: '+201555551234',
      governorate: 'ALEXANDRIA',
      governorateNameAr: 'الإسكندرية',
      grade: {
        id: GRADE_IDS.SECONDARY_2,
        slug: 'secondary-2',
        nameAr: 'الصف الثاني الثانوي',
      },
      track: {
        id: TRACK_IDS.BACCALAUREATE_ENGINEERING_CS,
        slug: 'baccalaureate-engineering-cs',
        nameAr: 'مسار الهندسة وعلوم الحاسب',
        system: 'BACCALAUREATE',
      },
    });

    const dbProfile = await prisma.studentProfile.findUniqueOrThrow({
      where: { userId: parsedSubmit.user.id },
    });
    expect(dbProfile.phoneVerified).toBe(false);
    expect(dbProfile.verifiedPhone).toBeNull();

    // Student home is now unlocked
    const homeRes = await request(app.getHttpServer())
      .get('/student/home')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(200);
    expect(studentHomeResponseSchema.parse(homeRes.body).profile.id).toBe(
      dbProfile.id,
    );

    // Duplicate submissions (student or teacher) are rejected with 409 Conflict
    const dupStudentRes = await request(app.getHttpServer())
      .post('/onboarding/student')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .send({
        fullNameAr: 'يوسف خالد إبراهيم',
        phone: '01012345678',
        parentPhone: '01555551234',
        gradeId: GRADE_IDS.SECONDARY_2,
        trackId: TRACK_IDS.BACCALAUREATE_ENGINEERING_CS,
        governorate: 'ALEXANDRIA',
      })
      .expect(409);
    expect(dupStudentRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ONBOARDING_ALREADY_COMPLETED,
    });

    await request(app.getHttpServer())
      .post('/onboarding/teacher')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(409);
  });

  it('records Teacher role intent on Teacher onboarding path and blocks Student-only endpoints', async () => {
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'code-teacher',
      {
        providerId: 'google-sub-teacher',
        email: 'teacher@mo3afer.com',
        emailVerified: true,
        displayName: 'أستاذ محمود حسن',
        avatarUrl: null,
      },
    );

    const teacherRes = await request(app.getHttpServer())
      .post('/onboarding/teacher')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(200);

    const parsedTeacher = teacherOnboardingResponseSchema.parse(
      teacherRes.body,
    );
    expect(parsedTeacher.user.role).toBe('TEACHER');
    expect(parsedTeacher.user.onboardingCompleted).toBe(true);
    expect(parsedTeacher.nextRoute).toBe('/teacher/apply');

    // Teacher cannot access Student home
    const studentHomeRes = await request(app.getHttpServer())
      .get('/student/home')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(403);
    expect(studentHomeRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
    });

    // Duplicate onboarding rejected
    await request(app.getHttpServer())
      .post('/onboarding/teacher')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(409);
  });

  it('allows promoted Admin users to bypass Student onboarding cleanly', async () => {
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'code-admin',
      {
        providerId: 'google-sub-admin-bypass',
        email: 'admin.bypass@mo3afer.com',
        emailVerified: true,
        displayName: 'مسؤول المنصة',
        avatarUrl: null,
      },
    );

    await promoteUserToAdmin(prisma, 'admin.bypass@mo3afer.com');

    // Onboarding is still null, yet Admin cleanly bypasses OnboardingGuard
    const devicesRes = await request(app.getHttpServer())
      .get('/devices')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(200);
    expect(deviceListResponseSchema.parse(devicesRes.body).exempt).toBe(true);

    // Admin cannot submit Student or Teacher onboarding
    const adminOnboardRes = await request(app.getHttpServer())
      .post('/onboarding/student')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .send({
        fullNameAr: 'مسؤول المنصة',
        phone: '01012345678',
        parentPhone: '01198765432',
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
        governorate: 'CAIRO',
      })
      .expect(403);
    expect(adminOnboardRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ADMIN_ONBOARDING_NOT_APPLICABLE,
    });
  });
});
