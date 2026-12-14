import type { INestApplication } from '@nestjs/common';
import {
  COURSE_ERROR_CODES,
  COURSE_OUTLINE_ERROR_CODES,
  ONBOARDING_ERROR_CODES,
  TEACHER_APPLICATION_ERROR_CODES,
  courseLectureMutationResponseSchema,
  courseOutlineResponseSchema,
  courseSectionMutationResponseSchema,
  teacherCourseDetailResponseSchema,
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

describe('Teacher Course Outline (Sections, Lectures, Free Previews & Pricing) (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let fakeClock: FakeClock;
  let fakeGoogle: FakeGoogleOAuthClient;
  let fakeStorage: FakePrivateEvidenceStorage;

  beforeAll(async () => {
    fakeClock = new FakeClock(new Date('2026-12-14T10:00:00.000Z'));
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
    const email = `admin-outline-${suffix}@mo3afer.com`;
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      `admin-outline-code-${suffix}`,
      {
        providerId: `admin-outline-sub-${suffix}`,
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

  async function seedCatalogOfferings() {
    const admin = await signInAsAdmin('catalog');
    const subjectRes = await request(app.getHttpServer())
      .post('/admin/catalog/subjects')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ nameAr: 'الفيزياء', slug: 'physics-outline' })
      .expect(201);
    const physicsSubjectId = (subjectRes.body as { id: string }).id;

    const offeringRes = await request(app.getHttpServer())
      .post('/admin/catalog/subject-offerings')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({
        subjectId: physicsSubjectId,
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
      })
      .expect(201);

    return {
      admin,
      physicsSec3Science: {
        offeringId: (offeringRes.body as { id: string }).id,
        subjectId: physicsSubjectId,
        gradeId: GRADE_IDS.SECONDARY_3,
      },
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
        yearsOfExperience: 5,
        sampleVideoUrl: 'https://www.youtube.com/watch?v=demo17',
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

  async function createCourseDraft(params: {
    teacherCookie: string;
    subjectOfferingId: string;
    title: string;
  }): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${params.teacherCookie}`])
      .send({
        subjectOfferingId: params.subjectOfferingId,
        academicYear: '2026/2027',
        title: params.title,
      })
      .expect(201);
    return (res.body as { course: { id: string } }).course.id;
  }

  it('allows the owner to add, edit, and reorder Sections within a DRAFT Course, preserves order on reopen, and leaves saved Sections intact on invalid reorder payloads', async () => {
    const catalog = await seedCatalogOfferings();
    const teacher = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'outline-slice1',
      sub: 'outline-slice1-sub',
      email: 'outline-slice1@mo3afer.com',
      displayName: 'أستاذ شريف',
      selections: [
        {
          subjectId: catalog.physicsSec3Science.subjectId,
          gradeId: catalog.physicsSec3Science.gradeId,
        },
      ],
    });

    const courseId = await createCourseDraft({
      teacherCookie: teacher.accessCookie,
      subjectOfferingId: catalog.physicsSec3Science.offeringId,
      title: 'كورس الفيزياء الكامل',
    });
    const otherCourseId = await createCourseDraft({
      teacherCookie: teacher.accessCookie,
      subjectOfferingId: catalog.physicsSec3Science.offeringId,
      title: 'كورس المراجعة النهائية',
    });

    const sec1Res = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ title: '  الوحدة   الأولى: الكهربية  ' })
      .expect(201);
    expect(sec1Res.headers['cache-control']).toBe('private, no-store');
    const sec1 = courseSectionMutationResponseSchema.parse(sec1Res.body);
    expect(sec1.section).toMatchObject({
      courseId,
      title: 'الوحدة الأولى: الكهربية',
      sortOrder: 1,
      lectures: [],
    });

    fakeClock.advanceMs(5_000);
    const sec2Res = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ title: 'الوحدة الثانية: المغناطيسية' })
      .expect(201);
    const sec2 = courseSectionMutationResponseSchema.parse(sec2Res.body);
    expect(sec2.section.sortOrder).toBe(2);

    fakeClock.advanceMs(5_000);
    const sec3Res = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ title: 'الوحدة الثالثة: الحث الكهرومغناطيسي' })
      .expect(201);
    const sec3 = courseSectionMutationResponseSchema.parse(sec3Res.body);
    expect(sec3.sections.map((s) => [s.id, s.sortOrder])).toEqual([
      [sec1.section.id, 1],
      [sec2.section.id, 2],
      [sec3.section.id, 3],
    ]);

    // Edit Section 2 title
    const editRes = await request(app.getHttpServer())
      .patch(`/teacher/courses/${courseId}/sections/${sec2.section.id}`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ title: 'الوحدة الثانية: التأثير المغناطيسي للتيار' })
      .expect(200);
    const edited = courseSectionMutationResponseSchema.parse(editRes.body);
    expect(edited.section.title).toBe(
      'الوحدة الثانية: التأثير المغناطيسي للتيار',
    );

    // Reject empty PATCH and short title
    await request(app.getHttpServer())
      .patch(`/teacher/courses/${courseId}/sections/${sec2.section.id}`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({})
      .expect(400);
    await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ title: 'أ' })
      .expect(400);

    // Reorder Sections [3, 1, 2]
    const reorderRes = await request(app.getHttpServer())
      .put(`/teacher/courses/${courseId}/sections/reorder`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        sectionIds: [sec3.section.id, sec1.section.id, sec2.section.id],
      })
      .expect(200);
    const reordered = courseOutlineResponseSchema.parse(reorderRes.body);
    expect(reordered.sections.map((s) => [s.id, s.sortOrder])).toEqual([
      [sec3.section.id, 1],
      [sec1.section.id, 2],
      [sec2.section.id, 3],
    ]);

    // Reject invalid reorder payloads (missing ID, duplicate ID, foreign Section ID)
    const foreignSecRes = await request(app.getHttpServer())
      .post(`/teacher/courses/${otherCourseId}/sections`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ title: 'وحدة في كورس آخر' })
      .expect(201);
    const foreignSectionId = courseSectionMutationResponseSchema.parse(
      foreignSecRes.body,
    ).section.id;

    const missingIdRes = await request(app.getHttpServer())
      .put(`/teacher/courses/${courseId}/sections/reorder`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ sectionIds: [sec3.section.id, sec1.section.id] })
      .expect(400);
    expect(missingIdRes.body).toMatchObject({
      code: COURSE_OUTLINE_ERROR_CODES.INVALID_REORDER_IDS,
    });

    const duplicateIdRes = await request(app.getHttpServer())
      .put(`/teacher/courses/${courseId}/sections/reorder`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ sectionIds: [sec3.section.id, sec3.section.id, sec2.section.id] })
      .expect(400);
    expect(duplicateIdRes.body).toMatchObject({
      code: ONBOARDING_ERROR_CODES.VALIDATION_ERROR,
    });

    const foreignIdRes = await request(app.getHttpServer())
      .put(`/teacher/courses/${courseId}/sections/reorder`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        sectionIds: [sec3.section.id, sec1.section.id, foreignSectionId],
      })
      .expect(400);
    expect(foreignIdRes.body).toMatchObject({
      code: COURSE_OUTLINE_ERROR_CODES.INVALID_REORDER_IDS,
    });

    // Reopen Course and confirm saved order & edited title persisted
    const detailRes = await request(app.getHttpServer())
      .get(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .expect(200);
    const detail = teacherCourseDetailResponseSchema.parse(detailRes.body);
    expect(detail.minLecturePricePiasters).toBe(1000);
    expect(detail.sections.map((s) => [s.id, s.sortOrder, s.title])).toEqual([
      [sec3.section.id, 1, 'الوحدة الثالثة: الحث الكهرومغناطيسي'],
      [sec1.section.id, 2, 'الوحدة الأولى: الكهربية'],
      [sec2.section.id, 3, 'الوحدة الثانية: التأثير المغناطيسي للتيار'],
    ]);
  });

  it('allows the owner to add, edit, and reorder Free Preview and paid Lectures within a Section and preserves order on reopen', async () => {
    const catalog = await seedCatalogOfferings();
    const teacher = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'outline-slice2',
      sub: 'outline-slice2-sub',
      email: 'outline-slice2@mo3afer.com',
      displayName: 'أستاذ كريم',
      selections: [
        {
          subjectId: catalog.physicsSec3Science.subjectId,
          gradeId: catalog.physicsSec3Science.gradeId,
        },
      ],
    });

    const courseId = await createCourseDraft({
      teacherCookie: teacher.accessCookie,
      subjectOfferingId: catalog.physicsSec3Science.offeringId,
      title: 'كورس الفيزياء الحديثة',
    });

    const sec1 = courseSectionMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${courseId}/sections`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .send({ title: 'الوحدة الأولى: إشعاع الجسم الأسود' })
          .expect(201)
      ).body,
    ).section;

    const sec2 = courseSectionMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${courseId}/sections`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .send({ title: 'الوحدة الثانية: الأطياف الذرية' })
          .expect(201)
      ).body,
    ).section;

    // Add a Free Preview and two paid Lectures to Section 1
    const lec1Res = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections/${sec1.id}/lectures`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        title: '  مقدمة   تمهيدية  ',
        isFree: true,
      })
      .expect(201);
    expect(lec1Res.headers['cache-control']).toBe('private, no-store');
    const lec1 = courseLectureMutationResponseSchema.parse(
      lec1Res.body,
    ).lecture;
    expect(lec1).toMatchObject({
      sectionId: sec1.id,
      title: 'مقدمة تمهيدية',
      isFree: true,
      pricePiasters: null,
      sortOrder: 1,
    });

    const lec2 = courseLectureMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${courseId}/sections/${sec1.id}/lectures`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .send({
            title: 'منحنى بلانك والتأثير الكهروضوئي',
            isFree: false,
            pricePiasters: 1500,
          })
          .expect(201)
      ).body,
    ).lecture;
    expect(lec2).toMatchObject({
      isFree: false,
      pricePiasters: 1500,
      sortOrder: 2,
    });

    const lec3 = courseLectureMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${courseId}/sections/${sec1.id}/lectures`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .send({
            title: 'ظاهرة كومتون وطبيعة الفوتون',
            isFree: false,
            pricePiasters: 2000,
          })
          .expect(201)
      ).body,
    ).lecture;
    expect(lec3.sortOrder).toBe(3);

    // Add a Lecture to Section 2 so we also verify cross-section isolation during reorder
    const otherSecLec = courseLectureMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${courseId}/sections/${sec2.id}/lectures`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .send({
            title: 'طيف ذرة الهيدروجين',
            isFree: true,
            pricePiasters: null,
          })
          .expect(201)
      ).body,
    ).lecture;

    // Edit Lecture 2 title and price
    const editLecRes = await request(app.getHttpServer())
      .patch(
        `/teacher/courses/${courseId}/sections/${sec1.id}/lectures/${lec2.id}`,
      )
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        title: 'التأثير الكهروضوئي ودالة الشغل',
        pricePiasters: 2500,
      })
      .expect(200);
    const editedLec = courseLectureMutationResponseSchema.parse(
      editLecRes.body,
    ).lecture;
    expect(editedLec).toMatchObject({
      id: lec2.id,
      title: 'التأثير الكهروضوئي ودالة الشغل',
      isFree: false,
      pricePiasters: 2500,
    });

    // Reorder Section 1 Lectures [lec3, lec1, lec2]
    const reorderRes = await request(app.getHttpServer())
      .put(`/teacher/courses/${courseId}/sections/${sec1.id}/lectures/reorder`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ lectureIds: [lec3.id, lec1.id, lec2.id] })
      .expect(200);
    const reordered = courseOutlineResponseSchema.parse(reorderRes.body);
    expect(
      reordered.sections[0]?.lectures.map((l) => [l.id, l.sortOrder]),
    ).toEqual([
      [lec3.id, 1],
      [lec1.id, 2],
      [lec2.id, 3],
    ]);

    // Reject cross-section lecture ID during reorder
    const badReorderRes = await request(app.getHttpServer())
      .put(`/teacher/courses/${courseId}/sections/${sec1.id}/lectures/reorder`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ lectureIds: [lec3.id, lec1.id, otherSecLec.id] })
      .expect(400);
    expect(badReorderRes.body).toMatchObject({
      code: COURSE_OUTLINE_ERROR_CODES.INVALID_REORDER_IDS,
    });

    // Reopen Course and confirm saved order and pricing survived
    const detail = teacherCourseDetailResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .get(`/teacher/courses/${courseId}`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .expect(200)
      ).body,
    );
    expect(
      detail.sections[0]?.lectures.map((l) => ({
        id: l.id,
        title: l.title,
        isFree: l.isFree,
        pricePiasters: l.pricePiasters,
        sortOrder: l.sortOrder,
      })),
    ).toEqual([
      {
        id: lec3.id,
        title: 'ظاهرة كومتون وطبيعة الفوتون',
        isFree: false,
        pricePiasters: 2000,
        sortOrder: 1,
      },
      {
        id: lec1.id,
        title: 'مقدمة تمهيدية',
        isFree: true,
        pricePiasters: null,
        sortOrder: 2,
      },
      {
        id: lec2.id,
        title: 'التأثير الكهروضوئي ودالة الشغل',
        isFree: false,
        pricePiasters: 2500,
        sortOrder: 3,
      },
    ]);
    expect(detail.sections[1]?.lectures.map((l) => l.id)).toEqual([
      otherSecLec.id,
    ]);
  });

  it('validates Free Preview and paid integer piaster prices against live PlatformSetting.minPricePiasters without losing saved outline', async () => {
    const catalog = await seedCatalogOfferings();
    const teacher = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'outline-slice3',
      sub: 'outline-slice3-sub',
      email: 'outline-slice3@mo3afer.com',
      displayName: 'أستاذة داليا',
      selections: [
        {
          subjectId: catalog.physicsSec3Science.subjectId,
          gradeId: catalog.physicsSec3Science.gradeId,
        },
      ],
    });

    const courseId = await createCourseDraft({
      teacherCookie: teacher.accessCookie,
      subjectOfferingId: catalog.physicsSec3Science.offeringId,
      title: 'فيزياء التفوق',
    });

    const sec1 = courseSectionMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${courseId}/sections`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .send({ title: 'الوحدة الأساسية' })
          .expect(201)
      ).body,
    ).section;

    const freeLec = courseLectureMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${courseId}/sections/${sec1.id}/lectures`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .send({ title: 'محاضرة معاينة أولى', isFree: true })
          .expect(201)
      ).body,
    ).lecture;

    const paidLec = courseLectureMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${courseId}/sections/${sec1.id}/lectures`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .send({
            title: 'محاضرة مدفوعة أساسية',
            isFree: false,
            pricePiasters: 1000,
          })
          .expect(201)
      ).body,
    ).lecture;

    // Invalid paid payloads: 0, negative, float, missing price, null price, below default minimum (999)
    for (const badBody of [
      { title: 'سعر صفري', isFree: false, pricePiasters: 0 },
      { title: 'سعر سالب', isFree: false, pricePiasters: -100 },
      { title: 'سعر كسري', isFree: false, pricePiasters: 1000.5 },
      { title: 'سعر مفقود', isFree: false },
      { title: 'سعر فارغ', isFree: false, pricePiasters: null },
      { title: 'أقل من الحد', isFree: false, pricePiasters: 999 },
    ]) {
      const res = await request(app.getHttpServer())
        .post(`/teacher/courses/${courseId}/sections/${sec1.id}/lectures`)
        .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
        .send(badBody)
        .expect(400);
      if (badBody.pricePiasters === 999) {
        expect(res.body).toMatchObject({
          code: COURSE_OUTLINE_ERROR_CODES.LECTURE_PRICE_BELOW_MINIMUM,
          minPricePiasters: 1000,
        });
      }
    }

    // Reject Free Preview with explicit price (0 or 1500)
    for (const badPrice of [0, 1500]) {
      await request(app.getHttpServer())
        .post(`/teacher/courses/${courseId}/sections/${sec1.id}/lectures`)
        .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
        .send({
          title: 'معاينة بسعر',
          isFree: true,
          pricePiasters: badPrice,
        })
        .expect(400);
    }

    // Reject adding price to Free Preview without switching isFree: false, and switching to paid without price
    const priceOnFreeRes = await request(app.getHttpServer())
      .patch(
        `/teacher/courses/${courseId}/sections/${sec1.id}/lectures/${freeLec.id}`,
      )
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ pricePiasters: 1500 })
      .expect(400);
    expect(priceOnFreeRes.body).toMatchObject({
      code: COURSE_OUTLINE_ERROR_CODES.INVALID_LECTURE_PRICING,
    });

    const paidNoPriceRes = await request(app.getHttpServer())
      .patch(
        `/teacher/courses/${courseId}/sections/${sec1.id}/lectures/${freeLec.id}`,
      )
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ isFree: false })
      .expect(400);
    expect(paidNoPriceRes.body).toMatchObject({
      code: COURSE_OUTLINE_ERROR_CODES.INVALID_LECTURE_PRICING,
    });

    // Switch Free Preview -> Paid (1500), and Paid -> Free Preview (clears pricePiasters to null)
    const promotedPaid = courseLectureMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .patch(
            `/teacher/courses/${courseId}/sections/${sec1.id}/lectures/${freeLec.id}`,
          )
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .send({ isFree: false, pricePiasters: 1500 })
          .expect(200)
      ).body,
    ).lecture;
    expect(promotedPaid).toMatchObject({ isFree: false, pricePiasters: 1500 });

    const demotedFree = courseLectureMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .patch(
            `/teacher/courses/${courseId}/sections/${sec1.id}/lectures/${paidLec.id}`,
          )
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .send({ isFree: true })
          .expect(200)
      ).body,
    ).lecture;
    expect(demotedFree).toMatchObject({ isFree: true, pricePiasters: null });

    // Raise PlatformSetting.minPricePiasters dynamically to 2500
    await prisma.platformSetting.update({
      where: { id: 'default' },
      data: { minPricePiasters: 2500 },
    });

    const updatedDetail = teacherCourseDetailResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .get(`/teacher/courses/${courseId}`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .expect(200)
      ).body,
    );
    expect(updatedDetail.minLecturePricePiasters).toBe(2500);

    // 2000 is now rejected on both create and price update, while title-only edit on promotedPaid (1500) still succeeds
    const belowUpdatedMinCreate = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections/${sec1.id}/lectures`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ title: 'سعر أقل من الجديد', isFree: false, pricePiasters: 2000 })
      .expect(400);
    expect(belowUpdatedMinCreate.body).toMatchObject({
      code: COURSE_OUTLINE_ERROR_CODES.LECTURE_PRICE_BELOW_MINIMUM,
      minPricePiasters: 2500,
    });

    const belowUpdatedMinPatch = await request(app.getHttpServer())
      .patch(
        `/teacher/courses/${courseId}/sections/${sec1.id}/lectures/${promotedPaid.id}`,
      )
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ pricePiasters: 2000 })
      .expect(400);
    expect(belowUpdatedMinPatch.body).toMatchObject({
      code: COURSE_OUTLINE_ERROR_CODES.LECTURE_PRICE_BELOW_MINIMUM,
      minPricePiasters: 2500,
    });

    await request(app.getHttpServer())
      .patch(
        `/teacher/courses/${courseId}/sections/${sec1.id}/lectures/${promotedPaid.id}`,
      )
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({ title: 'محاضرة معاينة سابقة بعنوان محدّث' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections/${sec1.id}/lectures`)
      .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
      .send({
        title: 'محاضرة بالسعر الجديد',
        isFree: false,
        pricePiasters: 2500,
      })
      .expect(201);

    // Saved outline remains completely intact with all valid edits and zero invalid entries
    const finalDetail = teacherCourseDetailResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .get(`/teacher/courses/${courseId}`)
          .set('Cookie', [`ma3afer_access=${teacher.accessCookie}`])
          .expect(200)
      ).body,
    );
    expect(
      finalDetail.sections[0]?.lectures.map((l) => [
        l.title,
        l.isFree,
        l.pricePiasters,
        l.sortOrder,
      ]),
    ).toEqual([
      ['محاضرة معاينة سابقة بعنوان محدّث', false, 1500, 1],
      ['محاضرة مدفوعة أساسية', true, null, 2],
      ['محاضرة بالسعر الجديد', false, 2500, 3],
    ]);
  });

  it('blocks attempted outline edits by another Teacher with the same permission, enforces auth/role/origin/cross-resource checks, and locks non-DRAFT courses', async () => {
    const catalog = await seedCatalogOfferings();
    const sharedSelection = [
      {
        subjectId: catalog.physicsSec3Science.subjectId,
        gradeId: catalog.physicsSec3Science.gradeId,
      },
    ];

    const owner = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'outline-owner',
      sub: 'outline-owner-sub',
      email: 'outline-owner@mo3afer.com',
      displayName: 'أستاذ مالك',
      phone: '01055551111',
      selections: sharedSelection,
    });

    const otherTeacher = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'outline-other',
      sub: 'outline-other-sub',
      email: 'outline-other@mo3afer.com',
      displayName: 'أستاذ آخر',
      phone: '01055552222',
      selections: sharedSelection,
    });

    const courseId = await createCourseDraft({
      teacherCookie: owner.accessCookie,
      subjectOfferingId: catalog.physicsSec3Science.offeringId,
      title: 'كورس محمي للمالك',
    });
    const otherCourseId = await createCourseDraft({
      teacherCookie: owner.accessCookie,
      subjectOfferingId: catalog.physicsSec3Science.offeringId,
      title: 'كورس ثانٍ للمالك',
    });

    const sec1 = courseSectionMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${courseId}/sections`)
          .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
          .send({ title: 'الوحدة الأصلية' })
          .expect(201)
      ).body,
    ).section;

    const lec1 = courseLectureMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${courseId}/sections/${sec1.id}/lectures`)
          .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
          .send({
            title: 'المحاضرة الأصلية',
            isFree: false,
            pricePiasters: 1500,
          })
          .expect(201)
      ).body,
    ).lecture;

    const otherCourseSection = courseSectionMutationResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(`/teacher/courses/${otherCourseId}/sections`)
          .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
          .send({ title: 'وحدة الكورس الثاني' })
          .expect(201)
      ).body,
    ).section;

    // Another Teacher with the exact same Teaching Permission receives 404 COURSE_NOT_FOUND across all outline mutations
    for (const attempt of [
      request(app.getHttpServer())
        .post(`/teacher/courses/${courseId}/sections`)
        .set('Cookie', [`ma3afer_access=${otherTeacher.accessCookie}`])
        .send({ title: 'وحدة متطفل' }),
      request(app.getHttpServer())
        .patch(`/teacher/courses/${courseId}/sections/${sec1.id}`)
        .set('Cookie', [`ma3afer_access=${otherTeacher.accessCookie}`])
        .send({ title: 'تعديل متطفل' }),
      request(app.getHttpServer())
        .put(`/teacher/courses/${courseId}/sections/reorder`)
        .set('Cookie', [`ma3afer_access=${otherTeacher.accessCookie}`])
        .send({ sectionIds: [sec1.id] }),
      request(app.getHttpServer())
        .post(`/teacher/courses/${courseId}/sections/${sec1.id}/lectures`)
        .set('Cookie', [`ma3afer_access=${otherTeacher.accessCookie}`])
        .send({ title: 'محاضرة متطفل', isFree: true }),
      request(app.getHttpServer())
        .patch(
          `/teacher/courses/${courseId}/sections/${sec1.id}/lectures/${lec1.id}`,
        )
        .set('Cookie', [`ma3afer_access=${otherTeacher.accessCookie}`])
        .send({ title: 'تعديل محاضرة متطفل' }),
      request(app.getHttpServer())
        .put(
          `/teacher/courses/${courseId}/sections/${sec1.id}/lectures/reorder`,
        )
        .set('Cookie', [`ma3afer_access=${otherTeacher.accessCookie}`])
        .send({ lectureIds: [lec1.id] }),
    ]) {
      const res = await attempt.expect(404);
      expect(res.body).toMatchObject({
        code: COURSE_ERROR_CODES.COURSE_NOT_FOUND,
      });
    }

    // Anonymous -> 401; Admin -> 403; Unapproved Teacher -> 403; Untrusted Origin -> 403
    await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections`)
      .send({ title: 'بدون تسجيل' })
      .expect(401);

    await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections`)
      .set('Cookie', [`ma3afer_access=${catalog.admin.accessCookie}`])
      .send({ title: 'بصلاحية مسؤول' })
      .expect(403);

    const unapprovedLogin = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'outline-unapproved',
      {
        providerId: 'outline-unapproved-sub',
        email: 'outline-unapproved@mo3afer.com',
        emailVerified: true,
        displayName: 'متقدم غير معتمد',
        avatarUrl: null,
      },
    );
    await request(app.getHttpServer())
      .post('/onboarding/teacher')
      .set('Cookie', [`ma3afer_access=${unapprovedLogin.accessCookie.value}`])
      .expect(200);
    const unapprovedRes = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections`)
      .set('Cookie', [`ma3afer_access=${unapprovedLogin.accessCookie.value}`])
      .send({ title: 'محاولة قبل الاعتماد' })
      .expect(403);
    expect(unapprovedRes.body).toMatchObject({
      code: TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED,
    });

    await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections`)
      .set('Origin', 'https://evil.example')
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ title: 'مصدر غير موثوق' })
      .expect(403);

    // Cross-course Section ID and unknown Lecture ID -> 404
    const crossCourseSecRes = await request(app.getHttpServer())
      .patch(`/teacher/courses/${courseId}/sections/${otherCourseSection.id}`)
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ title: 'تعديل عبر كورس آخر' })
      .expect(404);
    expect(crossCourseSecRes.body).toMatchObject({
      code: COURSE_OUTLINE_ERROR_CODES.SECTION_NOT_FOUND,
    });

    const missingLecRes = await request(app.getHttpServer())
      .patch(
        `/teacher/courses/${courseId}/sections/${sec1.id}/lectures/${PLACEHOLDER_UUID}`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ title: 'محاضرة غير موجودة' })
      .expect(404);
    expect(missingLecRes.body).toMatchObject({
      code: COURSE_OUTLINE_ERROR_CODES.LECTURE_NOT_FOUND,
    });

    // Non-DRAFT Course locks outline mutations with 409 while GET still returns the saved outline
    await prisma.course.update({
      where: { id: courseId },
      data: { status: 'IN_REVIEW' },
    });

    const nonDraftRes = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections`)
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ title: 'وحدة بعد الإرسال' })
      .expect(409);
    expect(nonDraftRes.body).toMatchObject({
      code: COURSE_ERROR_CODES.COURSE_NOT_EDITABLE,
    });

    const readAfterLock = teacherCourseDetailResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .get(`/teacher/courses/${courseId}`)
          .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
          .expect(200)
      ).body,
    );
    expect(readAfterLock.sections).toHaveLength(1);
    expect(readAfterLock.sections[0]?.title).toBe('الوحدة الأصلية');
    expect(readAfterLock.sections[0]?.lectures[0]?.title).toBe(
      'المحاضرة الأصلية',
    );
  });
});
