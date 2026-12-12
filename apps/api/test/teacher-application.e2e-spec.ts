import type { INestApplication } from '@nestjs/common';
import {
  CATALOG_ERROR_CODES,
  MAX_NATIONAL_ID_SIZE_BYTES,
  ONBOARDING_ERROR_CODES,
  TEACHER_APPLICATION_ERROR_CODES,
  TEACHER_APPLICATION_REQUIRED_FIELDS,
  myTeacherApplicationResponseSchema,
  teacherApplicationResponseSchema,
  teachingCatalogResponseSchema,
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
const SAMPLE_PDF_BYTES = Buffer.from(
  '%PDF-1.7\n1 0 obj\n<<>>\nendobj\n',
  'utf8',
);

describe('Teacher Application Lifecycle & Privacy (e2e)', () => {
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

  async function seedOffering(params: {
    subjectNameAr: string;
    subjectSlug: string;
    gradeId: string;
    trackId: string;
  }) {
    const adminLogin = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      `admin-${params.subjectSlug}`,
      {
        providerId: `admin-sub-${params.subjectSlug}`,
        email: `admin-${params.subjectSlug}@mo3afer.com`,
        emailVerified: true,
        displayName: 'مسؤول المنصة',
        avatarUrl: null,
      },
    );
    await promoteUserToAdmin(prisma, `admin-${params.subjectSlug}@mo3afer.com`);

    const subjectRes = await request(app.getHttpServer())
      .post('/admin/catalog/subjects')
      .set('Cookie', [`ma3afer_access=${adminLogin.accessCookie.value}`])
      .send({ nameAr: params.subjectNameAr, slug: params.subjectSlug })
      .expect(201);

    const subjectId = (subjectRes.body as { id: string }).id;

    const offeringRes = await request(app.getHttpServer())
      .post('/admin/catalog/subject-offerings')
      .set('Cookie', [`ma3afer_access=${adminLogin.accessCookie.value}`])
      .send({
        subjectId,
        gradeId: params.gradeId,
        trackId: params.trackId,
      })
      .expect(201);

    return {
      subjectId,
      offeringId: (offeringRes.body as { id: string }).id,
      adminCookie: adminLogin.accessCookie.value,
    };
  }

  it('serves deduplicated teaching options per Grade, returns null when no draft exists, and enforces auth & Teacher role', async () => {
    const { subjectId } = await seedOffering({
      subjectNameAr: 'الفيزياء',
      subjectSlug: 'physics',
      gradeId: GRADE_IDS.SECONDARY_3,
      trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
    });

    // Also offer same subject on another track in 3rd Secondary -> should still appear once for Secondary 3
    const adminLogin = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'admin-sec-track',
      {
        providerId: 'admin-sub-sec-track',
        email: 'admin-sec@mo3afer.com',
        emailVerified: true,
        displayName: 'مسؤول',
        avatarUrl: null,
      },
    );
    await promoteUserToAdmin(prisma, 'admin-sec@mo3afer.com');
    await request(app.getHttpServer())
      .post('/admin/catalog/subject-offerings')
      .set('Cookie', [`ma3afer_access=${adminLogin.accessCookie.value}`])
      .send({
        subjectId,
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_MATH,
      })
      .expect(201);

    const catalogRes = await request(app.getHttpServer())
      .get('/catalog/teaching-options')
      .expect(200);
    const catalog = teachingCatalogResponseSchema.parse(catalogRes.body);
    const sec3 = catalog.grades.find((g) => g.id === GRADE_IDS.SECONDARY_3);
    expect(sec3?.subjects).toHaveLength(1);
    expect(sec3?.subjects[0]?.id).toBe(subjectId);

    // Signed-out visitor -> 401
    await request(app.getHttpServer()).get('/teacher/application').expect(401);

    // Incomplete onboarding user -> 403
    const incompleteLogin = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'incomplete-user',
      {
        providerId: 'sub-incomplete-user',
        email: 'incomplete.teacher@mo3afer.com',
        emailVerified: true,
        displayName: 'مستخدم جديد',
        avatarUrl: null,
      },
    );
    const incompleteRes = await request(app.getHttpServer())
      .get('/teacher/application')
      .set('Cookie', [`ma3afer_access=${incompleteLogin.accessCookie.value}`])
      .expect(403);
    expect(incompleteRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ONBOARDING_REQUIRED,
    });

    // Student role -> 403 ROLE_FORBIDDEN
    await request(app.getHttpServer())
      .post('/onboarding/student')
      .set('Cookie', [`ma3afer_access=${incompleteLogin.accessCookie.value}`])
      .send({
        fullNameAr: 'طالب مدرسة',
        phone: '01012345678',
        parentPhone: '01198765432',
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
        governorate: 'CAIRO',
      })
      .expect(201);

    const studentRes = await request(app.getHttpServer())
      .get('/teacher/application')
      .set('Cookie', [`ma3afer_access=${incompleteLogin.accessCookie.value}`])
      .expect(403);
    expect(studentRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
    });

    // Teacher applicant with no draft -> { application: null }
    const teacherLogin = await signInAsTeacher({
      code: 'teacher-1',
      sub: 'sub-teacher-1',
      email: 'teacher1@mo3afer.com',
      displayName: 'أستاذ طارق',
    });

    const myAppRes = await request(app.getHttpServer())
      .get('/teacher/application')
      .set('Cookie', [`ma3afer_access=${teacherLogin.accessCookie.value}`])
      .expect(200);
    expect(myTeacherApplicationResponseSchema.parse(myAppRes.body)).toEqual({
      application: null,
    });
  });

  it('retains draft fields, selections, and private National ID document across independent sessions, and cleans up replaced/deleted evidence', async () => {
    const physics = await seedOffering({
      subjectNameAr: 'الفيزياء',
      subjectSlug: 'physics',
      gradeId: GRADE_IDS.SECONDARY_3,
      trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
    });
    const chemistry = await seedOffering({
      subjectNameAr: 'الكيمياء',
      subjectSlug: 'chemistry',
      gradeId: GRADE_IDS.SECONDARY_2,
      trackId: TRACK_IDS.SCIENTIFIC,
    });

    const session1 = await signInAsTeacher({
      code: 'teacher-draft-s1',
      sub: 'sub-teacher-draft',
      email: 'draft.teacher@mo3afer.com',
      displayName: 'أستاذ كريم',
    });

    // Rejects unoffered Subject-Grade pairing
    const invalidSelectionRes = await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${session1.accessCookie.value}`])
      .send({
        requestedSelections: [
          { subjectId: physics.subjectId, gradeId: GRADE_IDS.SECONDARY_1 },
        ],
      })
      .expect(400);
    expect(invalidSelectionRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.INVALID_CATALOG_SELECTION,
    });

    // Rejects non-HTTPS video URL and invalid Egyptian phone
    const invalidFieldsRes = await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${session1.accessCookie.value}`])
      .send({
        phone: '01312345678',
        yearsOfExperience: -1,
        sampleVideoUrl: 'http://youtube.com/watch?v=insecure',
      })
      .expect(400);
    expect(invalidFieldsRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.VALIDATION_ERROR,
      fieldErrors: {
        phone: expect.stringMatching(/[\u0600-\u06FF]/) as unknown,
        yearsOfExperience: expect.stringMatching(/[\u0600-\u06FF]/) as unknown,
        sampleVideoUrl: expect.stringMatching(/[\u0600-\u06FF]/) as unknown,
      },
    });

    // Save partial draft with deduplicated valid Subject-Grade pairs
    const saveDraftRes = await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${session1.accessCookie.value}`])
      .send({
        phone: '٠١٠-١٢٣٤-٥٦٧٨',
        yearsOfExperience: 8,
        sampleVideoUrl: '  https://www.youtube.com/watch?v=physics-demo  ',
        requestedSelections: [
          { subjectId: physics.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
          { subjectId: physics.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
          { subjectId: chemistry.subjectId, gradeId: GRADE_IDS.SECONDARY_2 },
        ],
      })
      .expect(200);

    const saved = teacherApplicationResponseSchema.parse(saveDraftRes.body);
    expect(saved.application).toMatchObject({
      status: 'DRAFT',
      phone: '+201012345678',
      yearsOfExperience: 8,
      sampleVideoUrl: 'https://www.youtube.com/watch?v=physics-demo',
      nationalIdDocument: null,
      submittedAt: null,
    });
    expect(saved.application.requestedSelections).toHaveLength(2);

    // Rejects invalid MIME type (including application/json), spoofed magic bytes, and oversized payload on National ID upload
    const jsonMimeRes = await request(app.getHttpServer())
      .put('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${session1.accessCookie.value}`])
      .set('Content-Type', 'application/json')
      .send({ invalid: true })
      .expect(400);
    expect(jsonMimeRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.UNSUPPORTED_DOCUMENT_TYPE,
    });

    const badMimeRes = await request(app.getHttpServer())
      .put('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${session1.accessCookie.value}`])
      .set('Content-Type', 'text/plain')
      .send('not-an-image')
      .expect(400);
    expect(badMimeRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.UNSUPPORTED_DOCUMENT_TYPE,
    });

    const spoofedBytesRes = await request(app.getHttpServer())
      .put('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${session1.accessCookie.value}`])
      .set('Content-Type', 'image/png')
      .send(Buffer.from('<html>not-png</html>', 'utf8'))
      .expect(400);
    expect(spoofedBytesRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.INVALID_DOCUMENT,
    });

    const oversizedRes = await request(app.getHttpServer())
      .put('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${session1.accessCookie.value}`])
      .set('Content-Type', 'application/pdf')
      .set('Content-Length', String(MAX_NATIONAL_ID_SIZE_BYTES + 1))
      .send(SAMPLE_PDF_BYTES)
      .expect(413);
    expect(oversizedRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.DOCUMENT_TOO_LARGE,
    });

    // Upload valid PNG National ID, then replace with PDF and verify storage cleanup
    await request(app.getHttpServer())
      .put('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${session1.accessCookie.value}`])
      .set('Content-Type', 'image/png')
      .set('X-File-Name', encodeURIComponent('بطاقة-1.png'))
      .send(SAMPLE_PNG_BYTES)
      .expect(200);
    expect(fakeStorage.size).toBe(1);
    const firstKey = fakeStorage.keys()[0];

    const uploadPdfRes = await request(app.getHttpServer())
      .put('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${session1.accessCookie.value}`])
      .set('Content-Type', 'application/pdf')
      .set('X-File-Name', encodeURIComponent('national-id-2.pdf'))
      .send(SAMPLE_PDF_BYTES)
      .expect(200);

    const afterReplace = teacherApplicationResponseSchema.parse(
      uploadPdfRes.body,
    );
    expect(afterReplace.application.nationalIdDocument).toMatchObject({
      fileName: 'national-id-2.pdf',
      mimeType: 'application/pdf',
      sizeBytes: SAMPLE_PDF_BYTES.length,
    });
    expect('nationalIdStorageKey' in afterReplace.application).toBe(false);
    expect(fakeStorage.size).toBe(1);
    expect(fakeStorage.keys()[0]).not.toBe(firstKey);

    // Sign out of session 1 and sign in on a brand-new session 2 -> all draft fields + evidence remain intact
    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', [`ma3afer_access=${session1.accessCookie.value}`])
      .expect(200);

    const session2 = await signInAsTeacher({
      code: 'teacher-draft-s2',
      sub: 'sub-teacher-draft',
      email: 'draft.teacher@mo3afer.com',
      displayName: 'أستاذ كريم',
      completeTeacherOnboarding: false,
    });

    const reloadedRes = await request(app.getHttpServer())
      .get('/teacher/application')
      .set('Cookie', [`ma3afer_access=${session2.accessCookie.value}`])
      .expect(200);
    const reloaded = myTeacherApplicationResponseSchema.parse(reloadedRes.body);
    expect(reloaded.application).toMatchObject({
      id: saved.application.id,
      status: 'DRAFT',
      phone: '+201012345678',
      yearsOfExperience: 8,
      sampleVideoUrl: 'https://www.youtube.com/watch?v=physics-demo',
      nationalIdDocument: {
        fileName: 'national-id-2.pdf',
        mimeType: 'application/pdf',
        sizeBytes: SAMPLE_PDF_BYTES.length,
      },
    });
    expect(reloaded.application?.requestedSelections).toHaveLength(2);

    const downloadRes = await request(app.getHttpServer())
      .get('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${session2.accessCookie.value}`])
      .expect(200);
    expect(downloadRes.headers['cache-control']).toBe('private, no-store');
    expect(downloadRes.headers['x-content-type-options']).toBe('nosniff');
    expect(downloadRes.headers['content-security-policy']).toBe(
      "default-src 'none'; sandbox",
    );
    expect(downloadRes.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(downloadRes.body as Buffer)).toEqual(SAMPLE_PDF_BYTES);

    // Delete National ID clears metadata and storage object
    const deleteDocRes = await request(app.getHttpServer())
      .delete('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${session2.accessCookie.value}`])
      .expect(200);
    expect(
      teacherApplicationResponseSchema.parse(deleteDocRes.body).application
        .nationalIdDocument,
    ).toBeNull();
    expect(fakeStorage.size).toBe(0);
  });

  it('keeps applications and National ID evidence strictly private from signed-out visitors, other applicants, and Students', async () => {
    const physics = await seedOffering({
      subjectNameAr: 'الفيزياء',
      subjectSlug: 'physics-privacy',
      gradeId: GRADE_IDS.SECONDARY_3,
      trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
    });

    const applicantA = await signInAsTeacher({
      code: 'teacher-a',
      sub: 'sub-teacher-a',
      email: 'teacher.a@mo3afer.com',
      displayName: 'معلم أ',
    });

    const draftARes = await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${applicantA.accessCookie.value}`])
      .send({
        phone: '01011112222',
        yearsOfExperience: 4,
        sampleVideoUrl: 'https://vimeo.com/987654321',
        requestedSelections: [
          { subjectId: physics.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
        ],
      })
      .expect(200);
    const appAId = teacherApplicationResponseSchema.parse(draftARes.body)
      .application.id;

    await request(app.getHttpServer())
      .put('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${applicantA.accessCookie.value}`])
      .set('Content-Type', 'image/png')
      .send(SAMPLE_PNG_BYTES)
      .expect(200);

    // Signed-out visitor cannot read application or private evidence
    await request(app.getHttpServer())
      .get(`/teacher/applications/${appAId}`)
      .expect(401);
    await request(app.getHttpServer())
      .get('/teacher/application/national-id')
      .expect(401);
    await request(app.getHttpServer())
      .get(`/teacher/applications/${appAId}/national-id`)
      .expect(401);

    // Applicant B cannot read Applicant A's application or National ID
    const applicantB = await signInAsTeacher({
      code: 'teacher-b',
      sub: 'sub-teacher-b',
      email: 'teacher.b@mo3afer.com',
      displayName: 'معلم ب',
    });

    const myBRes = await request(app.getHttpServer())
      .get('/teacher/application')
      .set('Cookie', [`ma3afer_access=${applicantB.accessCookie.value}`])
      .expect(200);
    expect(myTeacherApplicationResponseSchema.parse(myBRes.body)).toEqual({
      application: null,
    });

    await request(app.getHttpServer())
      .get(`/teacher/applications/${appAId}`)
      .set('Cookie', [`ma3afer_access=${applicantB.accessCookie.value}`])
      .expect(404);
    await request(app.getHttpServer())
      .get(`/teacher/applications/${appAId}/national-id`)
      .set('Cookie', [`ma3afer_access=${applicantB.accessCookie.value}`])
      .expect(404);
    await request(app.getHttpServer())
      .get('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${applicantB.accessCookie.value}`])
      .expect(404);

    // Student cannot read Applicant A's application or evidence
    const student = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'student-privacy',
      {
        providerId: 'sub-student-privacy',
        email: 'student.privacy@mo3afer.com',
        emailVerified: true,
        displayName: 'طالب',
        avatarUrl: null,
      },
    );
    await request(app.getHttpServer())
      .post('/onboarding/student')
      .set('Cookie', [`ma3afer_access=${student.accessCookie.value}`])
      .send({
        fullNameAr: 'طالب مجتهد',
        phone: '01234567890',
        parentPhone: '01198765432',
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
        governorate: 'CAIRO',
      })
      .expect(201);

    await request(app.getHttpServer())
      .get(`/teacher/applications/${appAId}`)
      .set('Cookie', [`ma3afer_access=${student.accessCookie.value}`])
      .expect(403);
    await request(app.getHttpServer())
      .get(`/teacher/applications/${appAId}/national-id`)
      .set('Cookie', [`ma3afer_access=${student.accessCookie.value}`])
      .expect(403);

    // Owner can retrieve via own application ID route
    const ownerById = await request(app.getHttpServer())
      .get(`/teacher/applications/${appAId}/national-id`)
      .set('Cookie', [`ma3afer_access=${applicantA.accessCookie.value}`])
      .expect(200);
    expect(Buffer.from(ownerById.body as Buffer)).toEqual(SAMPLE_PNG_BYTES);
  });

  it('requires complete application and valid catalog selections to submit, handles repeated submissions idempotently, and locks edits post-submit', async () => {
    const physics = await seedOffering({
      subjectNameAr: 'الفيزياء',
      subjectSlug: 'physics-submit',
      gradeId: GRADE_IDS.SECONDARY_3,
      trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
    });
    const chemistry = await seedOffering({
      subjectNameAr: 'الكيمياء',
      subjectSlug: 'chemistry-submit',
      gradeId: GRADE_IDS.SECONDARY_2,
      trackId: TRACK_IDS.SCIENTIFIC,
    });

    const teacher = await signInAsTeacher({
      code: 'teacher-submit',
      sub: 'sub-teacher-submit',
      email: 'submit.teacher@mo3afer.com',
      displayName: 'أستاذ يحيى',
    });

    // Submitting with no draft yet -> 400 APPLICATION_INCOMPLETE with all missing fields
    const emptySubmitRes = await request(app.getHttpServer())
      .post('/teacher/application/submit')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(400);
    expect(emptySubmitRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_INCOMPLETE,
      missingFields: [...TEACHER_APPLICATION_REQUIRED_FIELDS],
    });

    // Save partial draft missing National ID -> 400 APPLICATION_INCOMPLETE ['nationalIdDocument']
    await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .send({
        phone: '01099887766',
        yearsOfExperience: 10,
        sampleVideoUrl: 'https://www.youtube.com/watch?v=submit-demo',
        requestedSelections: [
          { subjectId: physics.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
        ],
      })
      .expect(200);

    const missingIdRes = await request(app.getHttpServer())
      .post('/teacher/application/submit')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(400);
    expect(missingIdRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_INCOMPLETE,
      missingFields: ['nationalIdDocument'],
    });

    // Upload National ID
    await request(app.getHttpServer())
      .put('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .set('Content-Type', 'image/png')
      .send(SAMPLE_PNG_BYTES)
      .expect(200);

    // Admin removes the Physics offering -> existing selection becomes stale and submit is blocked
    await request(app.getHttpServer())
      .delete(`/admin/catalog/subject-offerings/${physics.offeringId}`)
      .set('Cookie', [`ma3afer_access=${physics.adminCookie}`])
      .expect(200);

    // Even after the SubjectOffering is removed, the Subject cannot be deleted while referenced by TeacherApplicationSelection
    const deleteUsedSubjectRes = await request(app.getHttpServer())
      .delete(`/admin/catalog/subjects/${physics.subjectId}`)
      .set('Cookie', [`ma3afer_access=${physics.adminCookie}`])
      .expect(409);
    expect(deleteUsedSubjectRes.body).toMatchObject({
      code: CATALOG_ERROR_CODES.CATALOG_IN_USE,
    });

    const staleReadRes = await request(app.getHttpServer())
      .get('/teacher/application')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(200);
    const staleRead = myTeacherApplicationResponseSchema.parse(
      staleReadRes.body,
    );
    expect(staleRead.application?.requestedSelections[0]?.isCatalogValid).toBe(
      false,
    );

    const staleSubmitRes = await request(app.getHttpServer())
      .post('/teacher/application/submit')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(400);
    expect(staleSubmitRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.INVALID_CATALOG_SELECTION,
    });

    // Untrusted Origin check on mutation
    await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Origin', 'https://evil.example')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .send({
        requestedSelections: [
          { subjectId: chemistry.subjectId, gradeId: GRADE_IDS.SECONDARY_2 },
        ],
      })
      .expect(403);

    // Replace with active Chemistry offering and submit
    await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .send({
        requestedSelections: [
          { subjectId: chemistry.subjectId, gradeId: GRADE_IDS.SECONDARY_2 },
        ],
      })
      .expect(200);

    const submittedRes = await request(app.getHttpServer())
      .post('/teacher/application/submit')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(200);
    const submitted = teacherApplicationResponseSchema.parse(submittedRes.body);
    expect(submitted.application.status).toBe('SUBMITTED');
    expect(submitted.application.submittedAt).toBe('2026-12-12T10:00:00.000Z');

    // Repeated sequential + concurrent submissions return the same SUBMITTED application and never create a second row
    fakeClock.advanceMs(60_000);
    const [repeat1, repeat2] = await Promise.all([
      request(app.getHttpServer())
        .post('/teacher/application/submit')
        .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
        .expect(200),
      request(app.getHttpServer())
        .post('/teacher/application/submit')
        .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
        .expect(200),
    ]);
    expect(
      teacherApplicationResponseSchema.parse(repeat1.body).application,
    ).toMatchObject({
      id: submitted.application.id,
      status: 'SUBMITTED',
      submittedAt: '2026-12-12T10:00:00.000Z',
    });
    expect(
      teacherApplicationResponseSchema.parse(repeat2.body).application.id,
    ).toBe(submitted.application.id);

    const rowCount = await prisma.teacherApplication.count();
    expect(rowCount).toBe(1);

    // Returning applicant across a new session sees the persisted SUBMITTED application via GET /teacher/application
    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie.value}`])
      .expect(200);

    const returningSession = await signInAsTeacher({
      code: 'teacher-submit-return',
      sub: 'sub-teacher-submit',
      email: 'submit.teacher@mo3afer.com',
      displayName: 'أستاذ يحيى',
      completeTeacherOnboarding: false,
    });

    const returnedSubmittedRes = await request(app.getHttpServer())
      .get('/teacher/application')
      .set('Cookie', [`ma3afer_access=${returningSession.accessCookie.value}`])
      .expect(200);
    expect(
      myTeacherApplicationResponseSchema.parse(returnedSubmittedRes.body)
        .application,
    ).toMatchObject({
      id: submitted.application.id,
      status: 'SUBMITTED',
      submittedAt: '2026-12-12T10:00:00.000Z',
    });

    // Mutations after SUBMITTED are rejected with 409 APPLICATION_NOT_EDITABLE
    const editAfterSubmitRes = await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${returningSession.accessCookie.value}`])
      .send({ yearsOfExperience: 12 })
      .expect(409);
    expect(editAfterSubmitRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.APPLICATION_NOT_EDITABLE,
    });

    await request(app.getHttpServer())
      .put('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${returningSession.accessCookie.value}`])
      .set('Content-Type', 'image/png')
      .send(SAMPLE_PNG_BYTES)
      .expect(409);

    await request(app.getHttpServer())
      .delete('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${returningSession.accessCookie.value}`])
      .expect(409);

    // Referenced Grade and Subject cannot be deleted while referenced by a TeacherApplicationSelection
    await request(app.getHttpServer())
      .delete(`/admin/catalog/subjects/${chemistry.subjectId}`)
      .set('Cookie', [`ma3afer_access=${chemistry.adminCookie}`])
      .expect(409);
    await request(app.getHttpServer())
      .delete(`/admin/catalog/grades/${GRADE_IDS.SECONDARY_2}`)
      .set('Cookie', [`ma3afer_access=${chemistry.adminCookie}`])
      .expect(409);
  });
});
