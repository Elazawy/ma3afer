import type { INestApplication } from '@nestjs/common';
import {
  CATALOG_ERROR_CODES,
  ONBOARDING_ERROR_CODES,
  academicCatalogResponseSchema,
  adminGradeItemSchema,
  adminGradesResponseSchema,
  adminSubjectItemSchema,
  adminSubjectOfferingItemSchema,
  adminSubjectOfferingsResponseSchema,
  adminSubjectsResponseSchema,
  adminTrackItemSchema,
  adminTracksResponseSchema,
  catalogDeleteResponseSchema,
  gradeTrackDeleteResponseSchema,
  gradeTrackSubjectsResponseSchema,
  studentHomeResponseSchema,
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

describe('Admin Academic Catalog & Subject Offerings (e2e)', () => {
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

  async function signInAsAdmin(email = 'admin.catalog@mo3afer.com') {
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      `code-${email}`,
      {
        providerId: `sub-${email}`,
        email,
        emailVerified: true,
        displayName: 'مسؤول الكتالوج',
        avatarUrl: null,
      },
    );
    await promoteUserToAdmin(prisma, email);
    return login.accessCookie.value;
  }

  async function signInAsStudent(email = 'student.catalog@mo3afer.com') {
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      `code-${email}`,
      {
        providerId: `sub-${email}`,
        email,
        emailVerified: true,
        displayName: 'طالب اختبار',
        avatarUrl: null,
      },
    );
    await request(app.getHttpServer())
      .post('/onboarding/student')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .send({
        fullNameAr: 'طالب اختبار الكتالوج',
        phone: '01012345678',
        parentPhone: '01198765432',
        gradeId: GRADE_IDS.SECONDARY_2,
        trackId: TRACK_IDS.BACCALAUREATE_MEDICINE_LIFE_SCIENCES,
        governorate: 'CAIRO',
      })
      .expect(201);
    return login.accessCookie.value;
  }

  async function signInAsTeacher(email = 'teacher.catalog@mo3afer.com') {
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      `code-${email}`,
      {
        providerId: `sub-${email}`,
        email,
        emailVerified: true,
        displayName: 'معلم اختبار',
        avatarUrl: null,
      },
    );
    await request(app.getHttpServer())
      .post('/onboarding/teacher')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(200);
    return login.accessCookie.value;
  }

  describe('Slice 3a: Auth, Admin role enforcement, and origin checks', () => {
    it('rejects unauthenticated requests to Admin catalog endpoints with 401', async () => {
      await request(app.getHttpServer())
        .get('/admin/catalog/grades')
        .expect(401);
      await request(app.getHttpServer())
        .get('/admin/catalog/tracks')
        .expect(401);
      await request(app.getHttpServer())
        .get('/admin/catalog/subjects')
        .expect(401);
      await request(app.getHttpServer())
        .get('/admin/catalog/subject-offerings')
        .expect(401);
      await request(app.getHttpServer())
        .post('/admin/catalog/grades')
        .send({ nameAr: 'صف تجريبي' })
        .expect(401);
      await request(app.getHttpServer())
        .post('/admin/catalog/subjects')
        .send({ nameAr: 'الفيزياء' })
        .expect(401);
    });

    it('denies non-Admin (Student and Teacher) access to Admin catalog reads and writes with 403 ROLE_FORBIDDEN', async () => {
      const studentCookie = await signInAsStudent();
      const teacherCookie = await signInAsTeacher();

      for (const cookie of [studentCookie, teacherCookie]) {
        const gradesGet = await request(app.getHttpServer())
          .get('/admin/catalog/grades')
          .set('Cookie', [`ma3afer_access=${cookie}`])
          .expect(403);
        expect(gradesGet.body).toMatchObject({
          code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
        });

        const gradeCreate = await request(app.getHttpServer())
          .post('/admin/catalog/grades')
          .set('Cookie', [`ma3afer_access=${cookie}`])
          .send({ nameAr: 'صف إضافي' })
          .expect(403);
        expect(gradeCreate.body).toMatchObject({
          code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
        });

        const trackCreate = await request(app.getHttpServer())
          .post('/admin/catalog/tracks')
          .set('Cookie', [`ma3afer_access=${cookie}`])
          .send({ nameAr: 'شعبة إضافية', system: 'GENERAL_SECONDARY' })
          .expect(403);
        expect(trackCreate.body).toMatchObject({
          code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
        });

        const pairRes = await request(app.getHttpServer())
          .post(`/admin/catalog/grades/${GRADE_IDS.SECONDARY_1}/tracks`)
          .set('Cookie', [`ma3afer_access=${cookie}`])
          .send({ trackId: TRACK_IDS.GENERAL })
          .expect(403);
        expect(pairRes.body).toMatchObject({
          code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
        });

        const subjectCreate = await request(app.getHttpServer())
          .post('/admin/catalog/subjects')
          .set('Cookie', [`ma3afer_access=${cookie}`])
          .send({ nameAr: 'الكيمياء' })
          .expect(403);
        expect(subjectCreate.body).toMatchObject({
          code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
        });

        const offeringCreate = await request(app.getHttpServer())
          .post('/admin/catalog/subject-offerings')
          .set('Cookie', [`ma3afer_access=${cookie}`])
          .send({
            subjectId: '30000000-0000-4000-8000-000000000001',
            gradeId: GRADE_IDS.SECONDARY_1,
            trackId: TRACK_IDS.GENERAL,
          })
          .expect(403);
        expect(offeringCreate.body).toMatchObject({
          code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
        });

        for (const [method, path] of [
          ['patch', `/admin/catalog/grades/${GRADE_IDS.SECONDARY_1}`],
          ['delete', `/admin/catalog/grades/${GRADE_IDS.SECONDARY_1}`],
          ['patch', `/admin/catalog/tracks/${TRACK_IDS.GENERAL}`],
          ['delete', `/admin/catalog/tracks/${TRACK_IDS.GENERAL}`],
          [
            'delete',
            `/admin/catalog/grades/${GRADE_IDS.SECONDARY_1}/tracks/${TRACK_IDS.GENERAL}`,
          ],
          [
            'patch',
            '/admin/catalog/subjects/30000000-0000-4000-8000-000000000001',
          ],
          [
            'delete',
            '/admin/catalog/subjects/30000000-0000-4000-8000-000000000001',
          ],
          [
            'patch',
            '/admin/catalog/subject-offerings/40000000-0000-4000-8000-000000000001',
          ],
          [
            'delete',
            '/admin/catalog/subject-offerings/40000000-0000-4000-8000-000000000001',
          ],
        ] as const) {
          const res = await request(app.getHttpServer())
            [method](path)
            .set('Cookie', [`ma3afer_access=${cookie}`])
            .send(method === 'patch' ? { nameAr: 'تعديل مرفوض' } : undefined)
            .expect(403);
          expect(res.body).toMatchObject({
            code: ONBOARDING_ERROR_CODES.ROLE_FORBIDDEN,
          });
        }
      }
    });

    it('rejects Admin writes from an untrusted Origin header with 403', async () => {
      const adminCookie = await signInAsAdmin();

      await request(app.getHttpServer())
        .post('/admin/catalog/grades')
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .set('Origin', 'https://evil.example.com')
        .send({ nameAr: 'صف خارجي' })
        .expect(403);

      await request(app.getHttpServer())
        .post('/admin/catalog/subjects')
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .set('Origin', 'https://evil.example.com')
        .send({ nameAr: 'مادة خارجية' })
        .expect(403);
    });
  });

  describe('Slice 3b: Grades, Tracks, pairings CRUD and onboarding propagation', () => {
    it('lets an Admin list, create (with explicit or auto slug), rename, pair, disassociate, and remove unused Grades & Tracks and propagates to Student onboarding', async () => {
      const adminCookie = await signInAsAdmin();

      const initialGradesRes = await request(app.getHttpServer())
        .get('/admin/catalog/grades')
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .expect(200);
      const initialGrades = adminGradesResponseSchema.parse(
        initialGradesRes.body,
      );
      expect(initialGrades.grades).toHaveLength(3);

      const initialTracksRes = await request(app.getHttpServer())
        .get('/admin/catalog/tracks')
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .expect(200);
      const initialTracks = adminTracksResponseSchema.parse(
        initialTracksRes.body,
      );
      expect(initialTracks.tracks).toHaveLength(10);

      // Create Grade with omitted slug (auto-generated) and Track with explicit slug
      const createdGradeRes = await request(app.getHttpServer())
        .post('/admin/catalog/grades')
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({ nameAr: 'الصف التمهيدي الثانوي' })
        .expect(201);
      const createdGrade = adminGradeItemSchema.parse(createdGradeRes.body);
      expect(createdGrade.nameAr).toBe('الصف التمهيدي الثانوي');
      expect(createdGrade.slug).toMatch(/^grade-[0-9a-f]{8}$/);
      expect(createdGrade.sortOrder).toBe(4);
      expect(createdGrade.tracks).toEqual([]);

      const createdTrackRes = await request(app.getHttpServer())
        .post('/admin/catalog/tracks')
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({
          nameAr: 'مسار الحوسبة التطبيقية',
          slug: 'applied-computing',
          system: 'BACCALAUREATE',
        })
        .expect(201);
      const createdTrack = adminTrackItemSchema.parse(createdTrackRes.body);
      expect(createdTrack.slug).toBe('applied-computing');
      expect(createdTrack.system).toBe('BACCALAUREATE');
      expect(createdTrack.sortOrder).toBe(11);

      // Create another Track with omitted slug
      const autoSlugTrackRes = await request(app.getHttpServer())
        .post('/admin/catalog/tracks')
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({
          nameAr: 'مسار اللغات',
          system: 'GENERAL_SECONDARY',
        })
        .expect(201);
      const autoSlugTrack = adminTrackItemSchema.parse(autoSlugTrackRes.body);
      expect(autoSlugTrack.slug).toMatch(/^track-[0-9a-f]{8}$/);

      // Rename Grade and Track
      const renamedGradeRes = await request(app.getHttpServer())
        .patch(`/admin/catalog/grades/${createdGrade.id}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({ nameAr: 'الصف التحضيري للثانوية' })
        .expect(200);
      expect(adminGradeItemSchema.parse(renamedGradeRes.body).nameAr).toBe(
        'الصف التحضيري للثانوية',
      );
      expect(adminGradeItemSchema.parse(renamedGradeRes.body).slug).toBe(
        createdGrade.slug,
      );

      const renamedTrackRes = await request(app.getHttpServer())
        .patch(`/admin/catalog/tracks/${createdTrack.id}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({ nameAr: 'مسار الذكاء الاصطناعي والبرمجة' })
        .expect(200);
      expect(adminTrackItemSchema.parse(renamedTrackRes.body).nameAr).toBe(
        'مسار الذكاء الاصطناعي والبرمجة',
      );

      // Associate both Tracks with the new Grade
      const pairedRes = await request(app.getHttpServer())
        .post(`/admin/catalog/grades/${createdGrade.id}/tracks`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({ trackId: createdTrack.id, sortOrder: 1 })
        .expect(201);
      expect(adminGradeItemSchema.parse(pairedRes.body).tracks).toHaveLength(1);

      await request(app.getHttpServer())
        .post(`/admin/catalog/grades/${createdGrade.id}/tracks`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({ trackId: autoSlugTrack.id, sortOrder: 2 })
        .expect(201);

      // Public catalog immediately reflects the renamed Grade, Tracks, and pairings
      const publicCatalogRes = await request(app.getHttpServer())
        .get('/catalog/grades')
        .expect(200);
      const publicCatalog = academicCatalogResponseSchema.parse(
        publicCatalogRes.body,
      );
      const publicGrade = publicCatalog.grades.find(
        (g) => g.id === createdGrade.id,
      );
      expect(publicGrade?.nameAr).toBe('الصف التحضيري للثانوية');
      expect(publicGrade?.tracks.map((t) => t.nameAr)).toEqual([
        'مسار الذكاء الاصطناعي والبرمجة',
        'مسار اللغات',
      ]);

      // Disassociate autoSlugTrack -> Student onboarding must now reject that pairing
      const disassociateRes = await request(app.getHttpServer())
        .delete(
          `/admin/catalog/grades/${createdGrade.id}/tracks/${autoSlugTrack.id}`,
        )
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .expect(200);
      expect(
        gradeTrackDeleteResponseSchema.parse(disassociateRes.body),
      ).toEqual({
        deleted: true,
        gradeId: createdGrade.id,
        trackId: autoSlugTrack.id,
      });

      const studentLogin = await completeGoogleSignInFlow(
        app,
        fakeGoogle,
        'code-onboarding-propagation',
        {
          providerId: 'sub-onboarding-propagation',
          email: 'student.propagated@mo3afer.com',
          emailVerified: true,
          displayName: 'طالب تجريبي',
          avatarUrl: null,
        },
      );

      // Disassociated pairing is rejected by onboarding
      const rejectedOnboardRes = await request(app.getHttpServer())
        .post('/onboarding/student')
        .set('Cookie', [`ma3afer_access=${studentLogin.accessCookie.value}`])
        .send({
          fullNameAr: 'طارق عماد الدين',
          phone: '01022223333',
          parentPhone: '01144445555',
          gradeId: createdGrade.id,
          trackId: autoSlugTrack.id,
          governorate: 'GIZA',
        })
        .expect(400);
      expect(rejectedOnboardRes.body).toMatchObject({
        code: ONBOARDING_ERROR_CODES.INVALID_GRADE_TRACK,
      });

      // Active saved pairing succeeds in Student onboarding
      const acceptedOnboardRes = await request(app.getHttpServer())
        .post('/onboarding/student')
        .set('Cookie', [`ma3afer_access=${studentLogin.accessCookie.value}`])
        .send({
          fullNameAr: 'طارق عماد الدين',
          phone: '01022223333',
          parentPhone: '01144445555',
          gradeId: createdGrade.id,
          trackId: createdTrack.id,
          governorate: 'GIZA',
        })
        .expect(201);
      const onboarded = studentHomeResponseSchema.parse(
        acceptedOnboardRes.body,
      );
      expect(onboarded.profile.grade.nameAr).toBe('الصف التحضيري للثانوية');
      expect(onboarded.profile.track.nameAr).toBe(
        'مسار الذكاء الاصطناعي والبرمجة',
      );

      // Delete the unused autoSlugTrack and an unused Grade cleanly
      const deletedTrackRes = await request(app.getHttpServer())
        .delete(`/admin/catalog/tracks/${autoSlugTrack.id}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .expect(200);
      expect(catalogDeleteResponseSchema.parse(deletedTrackRes.body)).toEqual({
        deleted: true,
        id: autoSlugTrack.id,
      });

      const unusedGradeRes = await request(app.getHttpServer())
        .post('/admin/catalog/grades')
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({ nameAr: 'صف مؤقت للحذف' })
        .expect(201);
      const unusedGrade = adminGradeItemSchema.parse(unusedGradeRes.body);

      const deletedGradeRes = await request(app.getHttpServer())
        .delete(`/admin/catalog/grades/${unusedGrade.id}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .expect(200);
      expect(catalogDeleteResponseSchema.parse(deletedGradeRes.body)).toEqual({
        deleted: true,
        id: unusedGrade.id,
      });

      const afterDeleteCatalog = academicCatalogResponseSchema.parse(
        (await request(app.getHttpServer()).get('/catalog/grades').expect(200))
          .body,
      );
      expect(
        afterDeleteCatalog.grades.some((g) => g.id === unusedGrade.id),
      ).toBe(false);
    });

    it('returns 409 CATALOG_DUPLICATE on duplicate slug or Grade-Track pairing and 404 CATALOG_NOT_FOUND on missing IDs', async () => {
      const adminCookie = await signInAsAdmin();
      const missingId = '99999999-9999-4999-8999-999999999999';

      const dupGradeRes = await request(app.getHttpServer())
        .post('/admin/catalog/grades')
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({ nameAr: 'صف مكرر', slug: 'secondary-1' })
        .expect(409);
      expect(dupGradeRes.body).toMatchObject({
        code: CATALOG_ERROR_CODES.CATALOG_DUPLICATE,
      });

      const dupTrackRes = await request(app.getHttpServer())
        .post('/admin/catalog/tracks')
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({
          nameAr: 'مسار مكرر',
          slug: 'general',
          system: 'GENERAL_SECONDARY',
        })
        .expect(409);
      expect(dupTrackRes.body).toMatchObject({
        code: CATALOG_ERROR_CODES.CATALOG_DUPLICATE,
      });

      const dupPairRes = await request(app.getHttpServer())
        .post(`/admin/catalog/grades/${GRADE_IDS.SECONDARY_1}/tracks`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({ trackId: TRACK_IDS.GENERAL })
        .expect(409);
      expect(dupPairRes.body).toMatchObject({
        code: CATALOG_ERROR_CODES.CATALOG_DUPLICATE,
      });

      const missingGradeRes = await request(app.getHttpServer())
        .patch(`/admin/catalog/grades/${missingId}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({ nameAr: 'غير موجود' })
        .expect(404);
      expect(missingGradeRes.body).toMatchObject({
        code: CATALOG_ERROR_CODES.CATALOG_NOT_FOUND,
      });

      const missingTrackRes = await request(app.getHttpServer())
        .delete(`/admin/catalog/tracks/${missingId}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .expect(404);
      expect(missingTrackRes.body).toMatchObject({
        code: CATALOG_ERROR_CODES.CATALOG_NOT_FOUND,
      });

      const missingPairRes = await request(app.getHttpServer())
        .delete(
          `/admin/catalog/grades/${GRADE_IDS.SECONDARY_1}/tracks/${TRACK_IDS.SCIENTIFIC_MATH}`,
        )
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .expect(404);
      expect(missingPairRes.body).toMatchObject({
        code: CATALOG_ERROR_CODES.CATALOG_NOT_FOUND,
      });
    });
  });

  describe('Slice 3c: Protecting Student profiles on delete and preserving references on rename', () => {
    it('refuses removing a Grade, Track, or pairing used by a Student profile with actionable 409 CATALOG_IN_USE and preserves the profile', async () => {
      const adminCookie = await signInAsAdmin();
      const studentCookie = await signInAsStudent(
        'student.protected@mo3afer.com',
      );

      // Student in signInAsStudent uses SECONDARY_2 + BACCALAUREATE_MEDICINE_LIFE_SCIENCES
      const deleteGradeRes = await request(app.getHttpServer())
        .delete(`/admin/catalog/grades/${GRADE_IDS.SECONDARY_2}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .expect(409);
      expect(deleteGradeRes.body).toMatchObject({
        code: CATALOG_ERROR_CODES.CATALOG_IN_USE,
        message: expect.stringMatching(/[\u0600-\u06FF]/) as unknown,
      });

      const deleteTrackRes = await request(app.getHttpServer())
        .delete(
          `/admin/catalog/tracks/${TRACK_IDS.BACCALAUREATE_MEDICINE_LIFE_SCIENCES}`,
        )
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .expect(409);
      expect(deleteTrackRes.body).toMatchObject({
        code: CATALOG_ERROR_CODES.CATALOG_IN_USE,
        message: expect.stringMatching(/[\u0600-\u06FF]/) as unknown,
      });

      const deletePairingRes = await request(app.getHttpServer())
        .delete(
          `/admin/catalog/grades/${GRADE_IDS.SECONDARY_2}/tracks/${TRACK_IDS.BACCALAUREATE_MEDICINE_LIFE_SCIENCES}`,
        )
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .expect(409);
      expect(deletePairingRes.body).toMatchObject({
        code: CATALOG_ERROR_CODES.CATALOG_IN_USE,
        message: expect.stringMatching(/[\u0600-\u06FF]/) as unknown,
      });

      // Student profile and public catalog remain intact
      const homeRes = await request(app.getHttpServer())
        .get('/student/home')
        .set('Cookie', [`ma3afer_access=${studentCookie}`])
        .expect(200);
      const studentHome = studentHomeResponseSchema.parse(homeRes.body);
      expect(studentHome.profile.grade.id).toBe(GRADE_IDS.SECONDARY_2);
      expect(studentHome.profile.track.id).toBe(
        TRACK_IDS.BACCALAUREATE_MEDICINE_LIFE_SCIENCES,
      );

      const publicCatalog = academicCatalogResponseSchema.parse(
        (await request(app.getHttpServer()).get('/catalog/grades').expect(200))
          .body,
      );
      const sec2 = publicCatalog.grades.find(
        (g) => g.id === GRADE_IDS.SECONDARY_2,
      );
      expect(
        sec2?.tracks.some(
          (t) => t.id === TRACK_IDS.BACCALAUREATE_MEDICINE_LIFE_SCIENCES,
        ),
      ).toBe(true);

      // Renaming an in-use Grade and Track succeeds and propagates to Student home
      await request(app.getHttpServer())
        .patch(`/admin/catalog/grades/${GRADE_IDS.SECONDARY_2}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({ nameAr: 'ثانية ثانوي (محدّث)' })
        .expect(200);

      await request(app.getHttpServer())
        .patch(
          `/admin/catalog/tracks/${TRACK_IDS.BACCALAUREATE_MEDICINE_LIFE_SCIENCES}`,
        )
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({ nameAr: 'مسار الطب وعلوم الحياة (محدّث)' })
        .expect(200);

      const updatedHome = studentHomeResponseSchema.parse(
        (
          await request(app.getHttpServer())
            .get('/student/home')
            .set('Cookie', [`ma3afer_access=${studentCookie}`])
            .expect(200)
        ).body,
      );
      expect(updatedHome.profile.grade.nameAr).toBe('ثانية ثانوي (محدّث)');
      expect(updatedHome.profile.track.nameAr).toBe(
        'مسار الطب وعلوم الحياة (محدّث)',
      );
    });
  });

  describe('Slice 3d: Subjects and Subject Offerings CRUD + invariants', () => {
    it('lets an Admin list, create, edit, and remove unused Subjects and Subject Offerings, and filters offerings', async () => {
      const adminCookie = await signInAsAdmin();

      // Initially unseeded
      const initialSubjects = adminSubjectsResponseSchema.parse(
        (
          await request(app.getHttpServer())
            .get('/admin/catalog/subjects')
            .set('Cookie', [`ma3afer_access=${adminCookie}`])
            .expect(200)
        ).body,
      );
      expect(initialSubjects.subjects).toEqual([]);

      // Create Physics (explicit slug) and Chemistry (auto slug)
      const physics = adminSubjectItemSchema.parse(
        (
          await request(app.getHttpServer())
            .post('/admin/catalog/subjects')
            .set('Cookie', [`ma3afer_access=${adminCookie}`])
            .send({ nameAr: 'الفيزياء', slug: 'physics', sortOrder: 1 })
            .expect(201)
        ).body,
      );
      expect(physics.slug).toBe('physics');
      expect(physics.offeringCount).toBe(0);

      const chemistry = adminSubjectItemSchema.parse(
        (
          await request(app.getHttpServer())
            .post('/admin/catalog/subjects')
            .set('Cookie', [`ma3afer_access=${adminCookie}`])
            .send({ nameAr: 'الكيمياء' })
            .expect(201)
        ).body,
      );
      expect(chemistry.slug).toMatch(/^subject-[0-9a-f]{8}$/);
      expect(chemistry.sortOrder).toBe(2);

      // Edit Chemistry name & slug
      const editedChem = adminSubjectItemSchema.parse(
        (
          await request(app.getHttpServer())
            .patch(`/admin/catalog/subjects/${chemistry.id}`)
            .set('Cookie', [`ma3afer_access=${adminCookie}`])
            .send({ nameAr: 'الكيمياء العامة', slug: 'chemistry-general' })
            .expect(200)
        ).body,
      );
      expect(editedChem.nameAr).toBe('الكيمياء العامة');
      expect(editedChem.slug).toBe('chemistry-general');

      // Create two offerings for valid Grade-Track pairings
      const offering1 = adminSubjectOfferingItemSchema.parse(
        (
          await request(app.getHttpServer())
            .post('/admin/catalog/subject-offerings')
            .set('Cookie', [`ma3afer_access=${adminCookie}`])
            .send({
              subjectId: physics.id,
              gradeId: GRADE_IDS.SECONDARY_3,
              trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
            })
            .expect(201)
        ).body,
      );
      expect(offering1.sortOrder).toBe(1);
      expect(offering1.subject.nameAr).toBe('الفيزياء');

      const offering2 = adminSubjectOfferingItemSchema.parse(
        (
          await request(app.getHttpServer())
            .post('/admin/catalog/subject-offerings')
            .set('Cookie', [`ma3afer_access=${adminCookie}`])
            .send({
              subjectId: editedChem.id,
              gradeId: GRADE_IDS.SECONDARY_2,
              trackId: TRACK_IDS.SCIENTIFIC,
              sortOrder: 3,
            })
            .expect(201)
        ).body,
      );

      // List all offerings and filter by gradeId & trackId
      const allOfferings = adminSubjectOfferingsResponseSchema.parse(
        (
          await request(app.getHttpServer())
            .get('/admin/catalog/subject-offerings')
            .set('Cookie', [`ma3afer_access=${adminCookie}`])
            .expect(200)
        ).body,
      );
      expect(allOfferings.offerings).toHaveLength(2);

      const filteredOfferings = adminSubjectOfferingsResponseSchema.parse(
        (
          await request(app.getHttpServer())
            .get(
              `/admin/catalog/subject-offerings?gradeId=${GRADE_IDS.SECONDARY_3}&trackId=${TRACK_IDS.SCIENTIFIC_SCIENCES}`,
            )
            .set('Cookie', [`ma3afer_access=${adminCookie}`])
            .expect(200)
        ).body,
      );
      expect(filteredOfferings.offerings.map((o) => o.id)).toEqual([
        offering1.id,
      ]);

      // Edit offering2: move to SECONDARY_3 + SCIENTIFIC_MATH and update sortOrder
      const updatedOffering2 = adminSubjectOfferingItemSchema.parse(
        (
          await request(app.getHttpServer())
            .patch(`/admin/catalog/subject-offerings/${offering2.id}`)
            .set('Cookie', [`ma3afer_access=${adminCookie}`])
            .send({
              gradeId: GRADE_IDS.SECONDARY_3,
              trackId: TRACK_IDS.SCIENTIFIC_MATH,
              sortOrder: 2,
            })
            .expect(200)
        ).body,
      );
      expect(updatedOffering2.gradeId).toBe(GRADE_IDS.SECONDARY_3);
      expect(updatedOffering2.trackId).toBe(TRACK_IDS.SCIENTIFIC_MATH);
      expect(updatedOffering2.sortOrder).toBe(2);

      // Remove offering2 and then remove unused Chemistry subject
      const removedOfferingRes = await request(app.getHttpServer())
        .delete(`/admin/catalog/subject-offerings/${offering2.id}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .expect(200);
      expect(
        catalogDeleteResponseSchema.parse(removedOfferingRes.body),
      ).toEqual({ deleted: true, id: offering2.id });

      const removedSubjectRes = await request(app.getHttpServer())
        .delete(`/admin/catalog/subjects/${editedChem.id}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .expect(200);
      expect(catalogDeleteResponseSchema.parse(removedSubjectRes.body)).toEqual(
        {
          deleted: true,
          id: editedChem.id,
        },
      );
    });

    it('enforces valid Grade-Track pairings, rejects duplicate offerings, and protects Subjects/Grades/Tracks/pairings used by Subject Offerings', async () => {
      const adminCookie = await signInAsAdmin();

      const physics = adminSubjectItemSchema.parse(
        (
          await request(app.getHttpServer())
            .post('/admin/catalog/subjects')
            .set('Cookie', [`ma3afer_access=${adminCookie}`])
            .send({ nameAr: 'الفيزياء', slug: 'physics' })
            .expect(201)
        ).body,
      );

      // Invalid/unpaired Grade-Track on create
      const invalidPairCreateRes = await request(app.getHttpServer())
        .post('/admin/catalog/subject-offerings')
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({
          subjectId: physics.id,
          gradeId: GRADE_IDS.SECONDARY_1,
          trackId: TRACK_IDS.SCIENTIFIC_MATH,
        })
        .expect(400);
      expect(invalidPairCreateRes.body).toMatchObject({
        code: CATALOG_ERROR_CODES.INVALID_GRADE_TRACK_PAIRING,
      });

      // Create valid offering
      const offering = adminSubjectOfferingItemSchema.parse(
        (
          await request(app.getHttpServer())
            .post('/admin/catalog/subject-offerings')
            .set('Cookie', [`ma3afer_access=${adminCookie}`])
            .send({
              subjectId: physics.id,
              gradeId: GRADE_IDS.SECONDARY_1,
              trackId: TRACK_IDS.GENERAL,
            })
            .expect(201)
        ).body,
      );

      // Invalid/unpaired Grade-Track on edit
      const invalidPairUpdateRes = await request(app.getHttpServer())
        .patch(`/admin/catalog/subject-offerings/${offering.id}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({
          gradeId: GRADE_IDS.SECONDARY_1,
          trackId: TRACK_IDS.LITERARY,
        })
        .expect(400);
      expect(invalidPairUpdateRes.body).toMatchObject({
        code: CATALOG_ERROR_CODES.INVALID_GRADE_TRACK_PAIRING,
      });

      // Duplicate Subject Offering
      const duplicateOfferingRes = await request(app.getHttpServer())
        .post('/admin/catalog/subject-offerings')
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({
          subjectId: physics.id,
          gradeId: GRADE_IDS.SECONDARY_1,
          trackId: TRACK_IDS.GENERAL,
        })
        .expect(409);
      expect(duplicateOfferingRes.body).toMatchObject({
        code: CATALOG_ERROR_CODES.CATALOG_DUPLICATE,
      });

      // Moving another offering onto the same (subject, grade, track) is also duplicate
      const secondOffering = adminSubjectOfferingItemSchema.parse(
        (
          await request(app.getHttpServer())
            .post('/admin/catalog/subject-offerings')
            .set('Cookie', [`ma3afer_access=${adminCookie}`])
            .send({
              subjectId: physics.id,
              gradeId: GRADE_IDS.SECONDARY_3,
              trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
            })
            .expect(201)
        ).body,
      );
      const duplicateMoveRes = await request(app.getHttpServer())
        .patch(`/admin/catalog/subject-offerings/${secondOffering.id}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({
          gradeId: GRADE_IDS.SECONDARY_1,
          trackId: TRACK_IDS.GENERAL,
        })
        .expect(409);
      expect(duplicateMoveRes.body).toMatchObject({
        code: CATALOG_ERROR_CODES.CATALOG_DUPLICATE,
      });

      // Deleting Subject, Grade, Track, or Grade-Track pairing with active offerings is refused with 409 CATALOG_IN_USE
      for (const endpoint of [
        `/admin/catalog/subjects/${physics.id}`,
        `/admin/catalog/grades/${GRADE_IDS.SECONDARY_1}`,
        `/admin/catalog/tracks/${TRACK_IDS.GENERAL}`,
        `/admin/catalog/grades/${GRADE_IDS.SECONDARY_1}/tracks/${TRACK_IDS.GENERAL}`,
      ]) {
        const res = await request(app.getHttpServer())
          .delete(endpoint)
          .set('Cookie', [`ma3afer_access=${adminCookie}`])
          .expect(409);
        expect(res.body).toMatchObject({
          code: CATALOG_ERROR_CODES.CATALOG_IN_USE,
          message: expect.stringMatching(/[\u0600-\u06FF]/) as unknown,
        });
      }

      // After removing both offerings, removing the Subject succeeds
      await request(app.getHttpServer())
        .delete(`/admin/catalog/subject-offerings/${offering.id}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .expect(200);
      await request(app.getHttpServer())
        .delete(`/admin/catalog/subject-offerings/${secondOffering.id}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .expect(200);

      await request(app.getHttpServer())
        .delete(`/admin/catalog/subjects/${physics.id}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .expect(200);
    });
  });

  describe('Slice 3e: Public Grade-Track Subject catalog read', () => {
    it('serves current Subjects once each in sortOrder for a valid Grade-Track pairing, reflects edits and removals, and returns 404 for unknown or unpaired combinations', async () => {
      const adminCookie = await signInAsAdmin();

      // Create Physics (sortOrder 2) and Arabic (sortOrder 1)
      const physics = adminSubjectItemSchema.parse(
        (
          await request(app.getHttpServer())
            .post('/admin/catalog/subjects')
            .set('Cookie', [`ma3afer_access=${adminCookie}`])
            .send({ nameAr: 'الفيزياء', slug: 'physics', sortOrder: 1 })
            .expect(201)
        ).body,
      );
      const arabic = adminSubjectItemSchema.parse(
        (
          await request(app.getHttpServer())
            .post('/admin/catalog/subjects')
            .set('Cookie', [`ma3afer_access=${adminCookie}`])
            .send({ nameAr: 'اللغة العربية', slug: 'arabic', sortOrder: 2 })
            .expect(201)
        ).body,
      );

      // Initially 0 subjects offered for SECONDARY_3 + SCIENTIFIC_SCIENCES
      const emptyPublicRes = await request(app.getHttpServer())
        .get(
          `/catalog/grades/${GRADE_IDS.SECONDARY_3}/tracks/${TRACK_IDS.SCIENTIFIC_SCIENCES}/subjects`,
        )
        .expect(200);
      const emptyParsed = gradeTrackSubjectsResponseSchema.parse(
        emptyPublicRes.body,
      );
      expect(emptyParsed.grade.id).toBe(GRADE_IDS.SECONDARY_3);
      expect(emptyParsed.track.id).toBe(TRACK_IDS.SCIENTIFIC_SCIENCES);
      expect(emptyParsed.subjects).toEqual([]);

      // Offer Physics (sortOrder 2) and Arabic (sortOrder 1)
      const physicsOffering = adminSubjectOfferingItemSchema.parse(
        (
          await request(app.getHttpServer())
            .post('/admin/catalog/subject-offerings')
            .set('Cookie', [`ma3afer_access=${adminCookie}`])
            .send({
              subjectId: physics.id,
              gradeId: GRADE_IDS.SECONDARY_3,
              trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
              sortOrder: 2,
            })
            .expect(201)
        ).body,
      );

      await request(app.getHttpServer())
        .post('/admin/catalog/subject-offerings')
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({
          subjectId: arabic.id,
          gradeId: GRADE_IDS.SECONDARY_3,
          trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
          sortOrder: 1,
        })
        .expect(201);

      // Also offer Physics on another Grade-Track to ensure no cross-pairing leak or duplicates
      await request(app.getHttpServer())
        .post('/admin/catalog/subject-offerings')
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({
          subjectId: physics.id,
          gradeId: GRADE_IDS.SECONDARY_1,
          trackId: TRACK_IDS.GENERAL,
          sortOrder: 1,
        })
        .expect(201);

      const listedRes = await request(app.getHttpServer())
        .get(
          `/catalog/grades/${GRADE_IDS.SECONDARY_3}/tracks/${TRACK_IDS.SCIENTIFIC_SCIENCES}/subjects`,
        )
        .expect(200);
      const listed = gradeTrackSubjectsResponseSchema.parse(listedRes.body);
      expect(listed.subjects.map((s) => s.id)).toEqual([arabic.id, physics.id]);
      expect(listed.subjects.map((s) => s.nameAr)).toEqual([
        'اللغة العربية',
        'الفيزياء',
      ]);

      // Edit Subject name -> public endpoint returns updated name
      await request(app.getHttpServer())
        .patch(`/admin/catalog/subjects/${arabic.id}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .send({ nameAr: 'اللغة العربية (تطوير)' })
        .expect(200);

      // Remove Physics offering -> only Arabic remains once
      await request(app.getHttpServer())
        .delete(`/admin/catalog/subject-offerings/${physicsOffering.id}`)
        .set('Cookie', [`ma3afer_access=${adminCookie}`])
        .expect(200);

      const afterRemovalRes = await request(app.getHttpServer())
        .get(
          `/catalog/grades/${GRADE_IDS.SECONDARY_3}/tracks/${TRACK_IDS.SCIENTIFIC_SCIENCES}/subjects`,
        )
        .expect(200);
      const afterRemoval = gradeTrackSubjectsResponseSchema.parse(
        afterRemovalRes.body,
      );
      expect(afterRemoval.subjects).toHaveLength(1);
      expect(afterRemoval.subjects[0]).toMatchObject({
        id: arabic.id,
        nameAr: 'اللغة العربية (تطوير)',
      });

      // Unknown Grade, unknown Track, or unpaired Grade-Track -> 404 CATALOG_NOT_FOUND
      const missingId = '99999999-9999-4999-8999-999999999999';
      for (const path of [
        `/catalog/grades/${missingId}/tracks/${TRACK_IDS.GENERAL}/subjects`,
        `/catalog/grades/${GRADE_IDS.SECONDARY_1}/tracks/${missingId}/subjects`,
        `/catalog/grades/${GRADE_IDS.SECONDARY_1}/tracks/${TRACK_IDS.LITERARY}/subjects`,
      ]) {
        const res = await request(app.getHttpServer()).get(path).expect(404);
        expect(res.body).toMatchObject({
          code: CATALOG_ERROR_CODES.CATALOG_NOT_FOUND,
        });
      }
    });
  });
});
