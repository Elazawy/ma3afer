import { createHash } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import {
  COURSE_ERROR_CODES,
  LECTURE_ITEM_ERROR_CODES,
  ONBOARDING_ERROR_CODES,
  TEACHER_APPLICATION_ERROR_CODES,
  courseOutlineResponseSchema,
  teacherCourseDetailResponseSchema,
  teacherLectureQuizDetailResponseSchema,
  teacherLectureQuizMutationResponseSchema,
} from '@ma3afer/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { promoteUserToAdmin } from '../src/auth/promote-admin';
import { GRADE_IDS, TRACK_IDS } from '../src/catalog/academic-catalog.seed';
import { CourseStatus } from '../src/generated/prisma/client';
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
  '%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n',
  'utf8',
);
const SAMPLE_PDF_CHECKSUM = createHash('sha256')
  .update(SAMPLE_PDF_BYTES)
  .digest('base64');
const PLACEHOLDER_UUID = '70000000-0000-4000-8000-000000000099';

function buildValidQuizPayload(
  overrides: Partial<{
    title: string;
    passingScorePercent: number;
    timeLimitMinutes: number | null;
    shuffleQuestions: boolean;
    shuffleOptions: boolean;
    questions: Array<{
      type: 'MCQ' | 'TRUE_FALSE';
      prompt: string;
      options: Array<{ text: string; isCorrect: boolean }>;
    }>;
  }> = {},
) {
  return {
    title: 'اختبار المحاضرة الأولى',
    passingScorePercent: 60,
    timeLimitMinutes: 25,
    shuffleQuestions: true,
    shuffleOptions: false,
    questions: [
      {
        type: 'MCQ' as const,
        prompt: 'السؤال الأول:\nما وحدة قياس شدة التيار الكهربي؟',
        options: [
          { text: 'الفولت', isCorrect: false },
          { text: 'الأمبير', isCorrect: true },
          { text: 'الأوم', isCorrect: false },
          { text: 'الكولوم', isCorrect: false },
        ],
      },
      {
        type: 'TRUE_FALSE' as const,
        prompt: 'تقاس المقاومة الكهربية بوحدة الأوم.',
        options: [
          { text: 'صح', isCorrect: true },
          { text: 'خطأ', isCorrect: false },
        ],
      },
    ],
    ...overrides,
  };
}

describe('Teacher Lecture Quiz Creation, Settings, Reopening & Ownership Checks (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let fakeClock: FakeClock;
  let fakeGoogle: FakeGoogleOAuthClient;
  let fakeEvidenceStorage: FakePrivateEvidenceStorage;
  let fakeBunnyStorage: FakeBunnyStorageClient;
  let fakeBunnyStream: FakeBunnyStreamClient;

  beforeAll(async () => {
    fakeClock = new FakeClock(new Date('2026-12-15T10:00:00.000Z'));
    fakeGoogle = new FakeGoogleOAuthClient();
    fakeEvidenceStorage = new FakePrivateEvidenceStorage();
    fakeBunnyStorage = new FakeBunnyStorageClient();
    fakeBunnyStream = new FakeBunnyStreamClient();
    app = await createTestApp({
      clock: fakeClock,
      googleOAuthClient: fakeGoogle,
      privateEvidenceStorage: fakeEvidenceStorage,
      bunnyStorageClient: fakeBunnyStorage,
      bunnyStreamClient: fakeBunnyStream,
    });
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    fakeGoogle.profilesByCode.clear();
    fakeEvidenceStorage.clear();
    fakeBunnyStorage.clear();
    fakeBunnyStream.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  async function signInAsAdmin(
    suffix = '1',
  ): Promise<{ accessCookie: string; userId: string }> {
    const email = `admin-quiz-${suffix}@mo3afer.com`;
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      `admin-quiz-code-${suffix}`,
      {
        providerId: `admin-quiz-sub-${suffix}`,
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

  async function seedCatalogAndOutline() {
    const admin = await signInAsAdmin('catalog');
    const subjectRes = await request(app.getHttpServer())
      .post('/admin/catalog/subjects')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ nameAr: 'الفيزياء', slug: 'physics-quiz' })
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
    const offeringId = (offeringRes.body as { id: string }).id;

    return { admin, subjectId, offeringId };
  }

  async function approveTeacher(params: {
    adminCookie: string;
    code: string;
    sub: string;
    email: string;
    displayName: string;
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
        phone: '01012345678',
        yearsOfExperience: 7,
        sampleVideoUrl: 'https://www.youtube.com/watch?v=demo20',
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
    return { accessCookie: login.accessCookie.value, userId: user.id };
  }

  async function signInAsOnboardedStudent(): Promise<{ accessCookie: string }> {
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'student-quiz-1',
      {
        providerId: 'student-quiz-sub-1',
        email: 'student-quiz-1@mo3afer.com',
        emailVerified: true,
        displayName: 'طالب تجريبي',
        avatarUrl: null,
      },
    );

    await request(app.getHttpServer())
      .post('/onboarding/student')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .send({
        fullNameAr: 'طالب تجريبي كامل',
        phone: '01022334455',
        parentPhone: '01122334455',
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
        governorate: 'CAIRO',
      })
      .expect(201);

    return { accessCookie: login.accessCookie.value };
  }

  async function signInAsUnapprovedTeacher(): Promise<{
    accessCookie: string;
  }> {
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'unapproved-teacher-quiz-1',
      {
        providerId: 'unapproved-teacher-quiz-sub-1',
        email: 'unapproved-teacher-quiz-1@mo3afer.com',
        emailVerified: true,
        displayName: 'معلم غير معتمد',
        avatarUrl: null,
      },
    );

    await request(app.getHttpServer())
      .post('/onboarding/teacher')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(200);

    return { accessCookie: login.accessCookie.value };
  }

  async function createCourseWithLecture(params: {
    teacherCookie: string;
    offeringId: string;
    isFree?: boolean;
    pricePiasters?: number | null;
  }) {
    const courseRes = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${params.teacherCookie}`])
      .send({
        subjectOfferingId: params.offeringId,
        academicYear: '2026/2027',
        title: 'كورس الفيزياء الحديثة',
      })
      .expect(201);
    const courseId = (courseRes.body as { course: { id: string } }).course.id;

    const sectionRes = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections`)
      .set('Cookie', [`ma3afer_access=${params.teacherCookie}`])
      .send({ title: 'الوحدة الأولى: التيار الكهربي' })
      .expect(201);
    const sectionId = (sectionRes.body as { section: { id: string } }).section
      .id;

    const lectureRes = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections/${sectionId}/lectures`)
      .set('Cookie', [`ma3afer_access=${params.teacherCookie}`])
      .send({
        title: 'المحاضرة الأولى: قانون أوم',
        isFree: params.isFree ?? false,
        pricePiasters: params.isFree ? null : (params.pricePiasters ?? 3500),
      })
      .expect(201);
    const lectureId = (lectureRes.body as { lecture: { id: string } }).lecture
      .id;

    return { courseId, sectionId, lectureId };
  }

  it('round-trips MCQ and TRUE_FALSE questions, independent shuffle settings, passing score, optional time limit, and edit updates', async () => {
    const catalog = await seedCatalogAndOutline();
    const owner = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'owner-quiz-1',
      sub: 'owner-quiz-sub-1',
      email: 'owner-quiz-1@mo3afer.com',
      displayName: 'أستاذ محمود',
      selections: [
        { subjectId: catalog.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
      ],
    });

    const { courseId, sectionId, lectureId } = await createCourseWithLecture({
      teacherCookie: owner.accessCookie,
      offeringId: catalog.offeringId,
    });

    const createPayload = buildValidQuizPayload({
      title: '  اختبار   شامل   على أوم  ',
      passingScorePercent: 70,
      timeLimitMinutes: 30,
      shuffleQuestions: true,
      shuffleOptions: false,
      questions: [
        {
          type: 'MCQ',
          prompt: '  ما وحدة قياس شدة التيار؟\nاختر إجابة واحدة.  ',
          options: [
            { text: 'الفولت', isCorrect: false },
            { text: 'الأمبير', isCorrect: true },
            { text: 'الأوم', isCorrect: false },
            { text: 'الواط', isCorrect: false },
            { text: 'الجول', isCorrect: false },
            { text: 'الكولوم', isCorrect: false },
          ],
        },
        {
          type: 'TRUE_FALSE',
          prompt: '  تزداد المقاومة النوعية بزيادة طول السلك.  ',
          options: [
            { text: 'صح', isCorrect: false },
            { text: 'خطأ', isCorrect: true },
          ],
        },
      ],
    });

    const createRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/quizzes`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send(createPayload)
      .expect(201);

    expect(createRes.headers['cache-control']).toBe('private, no-store');
    const created = teacherLectureQuizMutationResponseSchema.parse(
      createRes.body,
    );

    expect(created.item).toMatchObject({
      type: 'QUIZ',
      title: 'اختبار شامل على أوم',
      sortOrder: 1,
      video: null,
      attachment: null,
      quiz: {
        passingScorePercent: 70,
        timeLimitMinutes: 30,
        shuffleQuestions: true,
        shuffleOptions: false,
        questionCount: 2,
      },
    });
    expect(created.quiz.questions).toHaveLength(2);
    expect(created.quiz.questions[0]).toMatchObject({
      type: 'MCQ',
      prompt: 'ما وحدة قياس شدة التيار؟\nاختر إجابة واحدة.',
      sortOrder: 1,
    });
    expect(created.quiz.questions[0]?.options.map((o) => o.text)).toEqual([
      'الفولت',
      'الأمبير',
      'الأوم',
      'الواط',
      'الجول',
      'الكولوم',
    ]);
    expect(created.quiz.questions[0]?.options.map((o) => o.isCorrect)).toEqual([
      false,
      true,
      false,
      false,
      false,
      false,
    ]);
    expect(created.quiz.questions[1]).toMatchObject({
      type: 'TRUE_FALSE',
      prompt: 'تزداد المقاومة النوعية بزيادة طول السلك.',
      sortOrder: 2,
    });
    expect(
      created.quiz.questions[1]?.options.map((o) => ({
        text: o.text,
        isCorrect: o.isCorrect,
        sortOrder: o.sortOrder,
      })),
    ).toEqual([
      { text: 'صح', isCorrect: false, sortOrder: 1 },
      { text: 'خطأ', isCorrect: true, sortOrder: 2 },
    ]);

    // Reopen full Course outline and verify Lecture Item summary
    const outlineRes = await request(app.getHttpServer())
      .get(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);
    const courseDetail = teacherCourseDetailResponseSchema.parse(
      outlineRes.body,
    );
    expect(courseDetail.sections[0]?.lectures[0]?.items[0]).toMatchObject({
      id: created.item.id,
      type: 'QUIZ',
      title: 'اختبار شامل على أوم',
      sortOrder: 1,
      video: null,
      attachment: null,
      quiz: {
        passingScorePercent: 70,
        timeLimitMinutes: 30,
        shuffleQuestions: true,
        shuffleOptions: false,
        questionCount: 2,
      },
    });

    // Reopen Quiz detail directly via GET .../quiz
    const getRes = await request(app.getHttpServer())
      .get(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/quiz`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);

    expect(getRes.headers['cache-control']).toBe('private, no-store');
    const reopened = teacherLectureQuizDetailResponseSchema.parse(getRes.body);
    expect(reopened.quiz).toEqual(created.quiz);

    // Update settings independently (shuffleQuestions=false, shuffleOptions=true, timeLimitMinutes=null) and replace questions
    const updateRes = await request(app.getHttpServer())
      .put(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/quiz`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: 'اختبار محدث',
        passingScorePercent: 85,
        timeLimitMinutes: null,
        shuffleQuestions: false,
        shuffleOptions: true,
        questions: [
          {
            type: 'TRUE_FALSE',
            prompt: 'يتناسب التيار طردياً مع فرق الجهد عند ثبوت درجة الحرارة.',
            options: [
              { text: 'صح', isCorrect: true },
              { text: 'خطأ', isCorrect: false },
            ],
          },
          {
            type: 'MCQ',
            prompt: 'قيمة المقاومة عند V=10 و I=2:',
            options: [
              { text: '5 أوم', isCorrect: true },
              { text: '20 أوم', isCorrect: false },
            ],
          },
        ],
      })
      .expect(200);

    expect(updateRes.headers['cache-control']).toBe('private, no-store');
    const updated = teacherLectureQuizMutationResponseSchema.parse(
      updateRes.body,
    );
    expect(updated.item).toMatchObject({
      id: created.item.id,
      title: 'اختبار محدث',
      sortOrder: 1,
      quiz: {
        passingScorePercent: 85,
        timeLimitMinutes: null,
        shuffleQuestions: false,
        shuffleOptions: true,
        questionCount: 2,
      },
    });
    expect(updated.quiz.questions).toHaveLength(2);
    expect(updated.quiz.questions[0]?.type).toBe('TRUE_FALSE');
    expect(updated.quiz.questions[1]?.type).toBe('MCQ');
    expect(updated.quiz.questions[1]?.options).toHaveLength(2);

    // Verify GET after update reflects updated settings and replaced questions (no orphan questions)
    const getAfterUpdate = await request(app.getHttpServer())
      .get(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/quiz`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);
    const reopenedUpdated = teacherLectureQuizDetailResponseSchema.parse(
      getAfterUpdate.body,
    );
    expect(reopenedUpdated.quiz).toEqual(updated.quiz);

    const dbQuestionCount = await prisma.quizQuestion.count({
      where: { quizId: updated.quiz.id },
    });
    expect(dbQuestionCount).toBe(2);
  });

  it('retains mixed Video, PDF Attachment, and Quiz position order after reordering and reopening the Course', async () => {
    const catalog = await seedCatalogAndOutline();
    const owner = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'owner-quiz-order',
      sub: 'owner-quiz-order-sub',
      email: 'owner-quiz-order@mo3afer.com',
      displayName: 'أستاذ طارق',
      selections: [
        { subjectId: catalog.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
      ],
    });

    const { courseId, sectionId, lectureId } = await createCourseWithLecture({
      teacherCookie: owner.accessCookie,
      offeringId: catalog.offeringId,
    });

    const videoRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/videos`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ title: 'فيديو الشرح' })
      .expect(201);
    const videoItemId = (videoRes.body as { item: { id: string } }).item.id;

    const attachmentRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/attachments`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: 'ملزمة الشرح',
        fileName: 'notes.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: SAMPLE_PDF_BYTES.byteLength,
        checksumSha256: SAMPLE_PDF_CHECKSUM,
      })
      .expect(201);
    const attachmentItemId = (attachmentRes.body as { item: { id: string } })
      .item.id;

    const quizRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/quizzes`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send(buildValidQuizPayload())
      .expect(201);
    const quizItemId = (quizRes.body as { item: { id: string } }).item.id;

    // Reorder: Quiz first, then Video, then PDF Attachment
    const reorderRes = await request(app.getHttpServer())
      .put(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/reorder`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ itemIds: [quizItemId, videoItemId, attachmentItemId] })
      .expect(200);

    const reordered = courseOutlineResponseSchema.parse(reorderRes.body);
    expect(
      reordered.sections[0]?.lectures[0]?.items.map((item) => ({
        id: item.id,
        type: item.type,
        sortOrder: item.sortOrder,
      })),
    ).toEqual([
      { id: quizItemId, type: 'QUIZ', sortOrder: 1 },
      { id: videoItemId, type: 'VIDEO', sortOrder: 2 },
      { id: attachmentItemId, type: 'ATTACHMENT', sortOrder: 3 },
    ]);

    // Reload Course outline to confirm position persists
    const reloadRes = await request(app.getHttpServer())
      .get(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);
    const reloaded = teacherCourseDetailResponseSchema.parse(reloadRes.body);
    expect(
      reloaded.sections[0]?.lectures[0]?.items.map((item) => ({
        id: item.id,
        type: item.type,
        sortOrder: item.sortOrder,
      })),
    ).toEqual([
      { id: quizItemId, type: 'QUIZ', sortOrder: 1 },
      { id: videoItemId, type: 'VIDEO', sortOrder: 2 },
      { id: attachmentItemId, type: 'ATTACHMENT', sortOrder: 3 },
    ]);
  });

  it('rejects invalid answer keys, invalid question/option counts, and out-of-range settings on create and update without mutating saved data', async () => {
    const catalog = await seedCatalogAndOutline();
    const owner = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'owner-quiz-val',
      sub: 'owner-quiz-val-sub',
      email: 'owner-quiz-val@mo3afer.com',
      displayName: 'أستاذ سامي',
      selections: [
        { subjectId: catalog.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
      ],
    });

    const { courseId, sectionId, lectureId } = await createCourseWithLecture({
      teacherCookie: owner.accessCookie,
      offeringId: catalog.offeringId,
    });

    const createEndpoint = `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/quizzes`;

    const invalidPayloads = [
      // MCQ with 0 correct answers
      buildValidQuizPayload({
        questions: [
          {
            type: 'MCQ',
            prompt: 'سؤال بدون إجابة صحيحة',
            options: [
              { text: 'أ', isCorrect: false },
              { text: 'ب', isCorrect: false },
            ],
          },
        ],
      }),
      // MCQ with 2 correct answers
      buildValidQuizPayload({
        questions: [
          {
            type: 'MCQ',
            prompt: 'سؤال بإجابتين صحيحتين',
            options: [
              { text: 'أ', isCorrect: true },
              { text: 'ب', isCorrect: true },
            ],
          },
        ],
      }),
      // TRUE_FALSE with 0 correct answers
      buildValidQuizPayload({
        questions: [
          {
            type: 'TRUE_FALSE',
            prompt: 'صح أم خطأ بدون إجابة',
            options: [
              { text: 'صح', isCorrect: false },
              { text: 'خطأ', isCorrect: false },
            ],
          },
        ],
      }),
      // TRUE_FALSE with 2 correct answers
      buildValidQuizPayload({
        questions: [
          {
            type: 'TRUE_FALSE',
            prompt: 'صح أم خطأ بإجابتين',
            options: [
              { text: 'صح', isCorrect: true },
              { text: 'خطأ', isCorrect: true },
            ],
          },
        ],
      }),
      // TRUE_FALSE with 3 options
      buildValidQuizPayload({
        questions: [
          {
            type: 'TRUE_FALSE',
            prompt: 'صح أم خطأ بثلاثة اختيارات',
            options: [
              { text: 'صح', isCorrect: true },
              { text: 'خطأ', isCorrect: false },
              { text: 'غير ذلك', isCorrect: false },
            ],
          },
        ],
      }),
      // MCQ with 1 option
      buildValidQuizPayload({
        questions: [
          {
            type: 'MCQ',
            prompt: 'اختيار واحد فقط',
            options: [{ text: 'أ', isCorrect: true }],
          },
        ],
      }),
      // MCQ with 7 options
      buildValidQuizPayload({
        questions: [
          {
            type: 'MCQ',
            prompt: 'سبعة اختيارات',
            options: Array.from({ length: 7 }, (_, i) => ({
              text: `خيار ${i + 1}`,
              isCorrect: i === 0,
            })),
          },
        ],
      }),
      // Empty questions
      buildValidQuizPayload({ questions: [] }),
      // Passing score out of bounds
      buildValidQuizPayload({ passingScorePercent: 0 }),
      buildValidQuizPayload({ passingScorePercent: 101 }),
      buildValidQuizPayload({ passingScorePercent: 55.5 }),
      // Time limit out of bounds
      buildValidQuizPayload({ timeLimitMinutes: 0 }),
      buildValidQuizPayload({ timeLimitMinutes: 301 }),
      buildValidQuizPayload({ timeLimitMinutes: 12.5 }),
    ];

    for (const badPayload of invalidPayloads) {
      const res = await request(app.getHttpServer())
        .post(createEndpoint)
        .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
        .send(badPayload)
        .expect(400);
      expect((res.body as { code: string }).code).toBe(
        ONBOARDING_ERROR_CODES.VALIDATION_ERROR,
      );
    }

    expect(await prisma.quiz.count()).toBe(0);

    // Create valid quiz, then reject invalid PUT update without mutating existing quiz
    const validRes = await request(app.getHttpServer())
      .post(createEndpoint)
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send(buildValidQuizPayload())
      .expect(201);
    const created = teacherLectureQuizMutationResponseSchema.parse(
      validRes.body,
    );

    const badUpdateRes = await request(app.getHttpServer())
      .put(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/quiz`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send(
        buildValidQuizPayload({
          title: 'محاولة تعديل غير صالحة',
          questions: [
            {
              type: 'MCQ',
              prompt: 'سؤال مع إجابتين صحيحتين',
              options: [
                { text: 'أ', isCorrect: true },
                { text: 'ب', isCorrect: true },
              ],
            },
          ],
        }),
      )
      .expect(400);
    expect((badUpdateRes.body as { code: string }).code).toBe(
      ONBOARDING_ERROR_CODES.VALIDATION_ERROR,
    );

    const getRes = await request(app.getHttpServer())
      .get(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/quiz`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);
    expect((getRes.body as { item: { title: string } }).item.title).toBe(
      'اختبار المحاضرة الأولى',
    );

    // DB partial unique index enforces at most 1 correct option per question even under direct SQL
    const firstQuestionId = created.quiz.questions[0].id;
    await expect(
      prisma.$executeRaw`
        INSERT INTO quiz_options (id, question_id, text, is_correct, sort_order, created_at, updated_at)
        VALUES (gen_random_uuid(), ${firstQuestionId}::uuid, 'إجابة ثانية', true, 99, NOW(), NOW())
      `,
    ).rejects.toThrow();
  });

  it('enforces Course ownership, role guards, untrusted origin checks, non-QUIZ item checks, and DRAFT edit locking', async () => {
    const catalog = await seedCatalogAndOutline();
    const owner = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'owner-quiz-auth',
      sub: 'owner-quiz-auth-sub',
      email: 'owner-quiz-auth@mo3afer.com',
      displayName: 'أستاذ وائل',
      selections: [
        { subjectId: catalog.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
      ],
    });
    const otherTeacher = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'other-quiz-auth',
      sub: 'other-quiz-auth-sub',
      email: 'other-quiz-auth@mo3afer.com',
      displayName: 'أستاذ منافس',
      selections: [
        { subjectId: catalog.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
      ],
    });
    const student = await signInAsOnboardedStudent();
    const unapproved = await signInAsUnapprovedTeacher();

    const { courseId, sectionId, lectureId } = await createCourseWithLecture({
      teacherCookie: owner.accessCookie,
      offeringId: catalog.offeringId,
    });

    const createQuizPath = `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/quizzes`;
    const createdQuizRes = await request(app.getHttpServer())
      .post(createQuizPath)
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send(buildValidQuizPayload())
      .expect(201);
    const quizItemId = (createdQuizRes.body as { item: { id: string } }).item
      .id;

    // Create a VIDEO item to verify type-scoped 404 on quiz endpoints
    const createdVideoRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/videos`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ title: 'فيديو مستقل' })
      .expect(201);
    const videoItemId = (createdVideoRes.body as { item: { id: string } }).item
      .id;

    const quizDetailPath = `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${quizItemId}/quiz`;
    const videoAsQuizPath = `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${videoItemId}/quiz`;
    const missingQuizPath = `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${PLACEHOLDER_UUID}/quiz`;

    // Unauthenticated
    await request(app.getHttpServer())
      .post(createQuizPath)
      .send(buildValidQuizPayload())
      .expect(401);
    await request(app.getHttpServer()).get(quizDetailPath).expect(401);
    await request(app.getHttpServer())
      .put(quizDetailPath)
      .send(buildValidQuizPayload())
      .expect(401);

    // Student & unapproved Teacher rejected
    await request(app.getHttpServer())
      .post(createQuizPath)
      .set('Cookie', [`ma3afer_access=${student.accessCookie}`])
      .send(buildValidQuizPayload())
      .expect(403);
    await request(app.getHttpServer())
      .get(quizDetailPath)
      .set('Cookie', [`ma3afer_access=${student.accessCookie}`])
      .expect(403);

    const unapprovedRes = await request(app.getHttpServer())
      .post(createQuizPath)
      .set('Cookie', [`ma3afer_access=${unapproved.accessCookie}`])
      .send(buildValidQuizPayload())
      .expect(403);
    expect((unapprovedRes.body as { code: string }).code).toBe(
      TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED,
    );

    // Untrusted Origin blocked on state-changing routes
    await request(app.getHttpServer())
      .post(createQuizPath)
      .set('Origin', 'https://evil.example.com')
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send(buildValidQuizPayload())
      .expect(403);
    await request(app.getHttpServer())
      .put(quizDetailPath)
      .set('Origin', 'https://evil.example.com')
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send(buildValidQuizPayload())
      .expect(403);

    // Another approved Teacher cannot create, inspect, update, or reorder owner's Course
    const otherCreateRes = await request(app.getHttpServer())
      .post(createQuizPath)
      .set('Cookie', [`ma3afer_access=${otherTeacher.accessCookie}`])
      .send(buildValidQuizPayload())
      .expect(404);
    expect((otherCreateRes.body as { code: string }).code).toBe(
      COURSE_ERROR_CODES.COURSE_NOT_FOUND,
    );

    const otherGetRes = await request(app.getHttpServer())
      .get(quizDetailPath)
      .set('Cookie', [`ma3afer_access=${otherTeacher.accessCookie}`])
      .expect(404);
    expect((otherGetRes.body as { code: string }).code).toBe(
      COURSE_ERROR_CODES.COURSE_NOT_FOUND,
    );

    const otherPutRes = await request(app.getHttpServer())
      .put(quizDetailPath)
      .set('Cookie', [`ma3afer_access=${otherTeacher.accessCookie}`])
      .send(buildValidQuizPayload())
      .expect(404);
    expect((otherPutRes.body as { code: string }).code).toBe(
      COURSE_ERROR_CODES.COURSE_NOT_FOUND,
    );

    // Wrong item type or missing item returns LECTURE_ITEM_NOT_FOUND for owner
    const videoAsQuizRes = await request(app.getHttpServer())
      .get(videoAsQuizPath)
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(404);
    expect((videoAsQuizRes.body as { code: string }).code).toBe(
      LECTURE_ITEM_ERROR_CODES.LECTURE_ITEM_NOT_FOUND,
    );

    const missingItemRes = await request(app.getHttpServer())
      .put(missingQuizPath)
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send(buildValidQuizPayload())
      .expect(404);
    expect((missingItemRes.body as { code: string }).code).toBe(
      LECTURE_ITEM_ERROR_CODES.LECTURE_ITEM_NOT_FOUND,
    );

    // Non-DRAFT Course: create and update return 409 COURSE_NOT_EDITABLE, while GET preview remains 200 for owner
    await prisma.course.update({
      where: { id: courseId },
      data: { status: CourseStatus.IN_REVIEW },
    });

    const nonDraftCreateRes = await request(app.getHttpServer())
      .post(createQuizPath)
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send(buildValidQuizPayload())
      .expect(409);
    expect((nonDraftCreateRes.body as { code: string }).code).toBe(
      COURSE_ERROR_CODES.COURSE_NOT_EDITABLE,
    );

    const nonDraftUpdateRes = await request(app.getHttpServer())
      .put(quizDetailPath)
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send(buildValidQuizPayload())
      .expect(409);
    expect((nonDraftUpdateRes.body as { code: string }).code).toBe(
      COURSE_ERROR_CODES.COURSE_NOT_EDITABLE,
    );

    const nonDraftGetRes = await request(app.getHttpServer())
      .get(quizDetailPath)
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);
    expect(
      teacherLectureQuizDetailResponseSchema.parse(nonDraftGetRes.body).item.id,
    ).toBe(quizItemId);

    // Non-owner still receives 404 even when Course is non-DRAFT
    await request(app.getHttpServer())
      .get(quizDetailPath)
      .set('Cookie', [`ma3afer_access=${otherTeacher.accessCookie}`])
      .expect(404);
  });
});
