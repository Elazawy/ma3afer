import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakeClock, FakeGoogleOAuthClient } from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { FakeBunnyStorageClient } from './helpers/fake-bunny-storage.client';
import { publishedCourse } from './helpers/published-course';
import { studentClient } from './helpers/student-client';
import { resetTestDatabase } from './helpers/test-database';

type Attempt = {
  attemptId: string;
  questions: {
    id: string;
    prompt: string;
    options: { id: string; text: string }[];
  }[];
};

describe('Student Quiz Attempts (PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let client: ReturnType<typeof studentClient>;
  const google = new FakeGoogleOAuthClient();
  const clock = new FakeClock(new Date('2026-12-20T12:00:00Z'));
  const bunny = new FakeBunnyStorageClient();
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp({
      googleOAuthClient: google,
      clock,
      bunnyStorageClient: bunny,
    });
    prisma = app.get(PrismaService);
    client = studentClient(app, google);
  });
  beforeEach(async () => resetTestDatabase(prisma));
  afterAll(async () => app.close());

  async function addQuiz(lectureId: string, sortOrder = 1) {
    const image = await prisma.quizImage.create({
      data: {
        lectureId,
        storageKey: 'private/graph.png',
        status: 'READY',
        fileName: 'graph.png',
        mimeType: 'image/png',
        fileSizeBytes: 123,
        checksumSha256: 'a'.repeat(64),
        uploadedAt: clock.now(),
      },
    });
    return prisma.lectureItem.create({
      data: {
        lectureId,
        sortOrder,
        type: 'QUIZ',
        title: 'اختبار الحركة',
        quiz: {
          create: {
            passingScorePercent: 50,
            questions: {
              create: [
                {
                  sortOrder: 1,
                  type: 'MCQ',
                  prompt: 'احسب $v$',
                  imageId: image.id,
                  options: {
                    create: [
                      { sortOrder: 1, text: '$2$', isCorrect: true },
                      { sortOrder: 2, text: '', imageId: image.id },
                    ],
                  },
                },
                {
                  sortOrder: 2,
                  type: 'TRUE_FALSE',
                  prompt: 'السرعة ثابتة',
                  options: {
                    create: [
                      { sortOrder: 1, text: 'صح' },
                      { sortOrder: 2, text: 'خطأ', isCorrect: true },
                    ],
                  },
                },
              ],
            },
          },
        },
      },
    });
  }

  async function createLectureEntitlement(
    studentId: string,
    lectureId: string,
  ) {
    await prisma.entitlement.create({
      data: {
        studentId,
        lectureId,
        expiresAt: new Date(clock.now().getTime() + 60_000),
      },
    });
  }

  async function setup() {
    const {
      lecture,
      coursePackage,
      cookie: teacher,
    } = await publishedCourse(prisma, client);
    const item = await addQuiz(lecture.id);
    const owner = await client.student('owner');
    await createLectureEntitlement(owner.id, lecture.id);
    const study =
      '/student/courses/' + coursePackage.courseId + '/lectures/' + lecture.id;
    const path = study + '/items/' + item.id + '/quiz/attempts';
    const start = (cookie = owner.cookie) =>
      http().post(path).set('Cookie', cookie);
    const submit = (attempt: Attempt, choices: number[]) =>
      http()
        .post(path + '/' + attempt.attemptId + '/submit')
        .set('Cookie', owner.cookie)
        .send({ answers: answers(attempt, choices) });
    return {
      study,
      path,
      teacher,
      owner,
      start,
      submit,
      lecture,
      item,
      courseId: coursePackage.courseId,
    };
  }

  it('gates the next protected Lecture across Sections only for Students without a pass on the selected Quiz', async () => {
    const { owner, study, courseId, item, lecture, start, submit } =
      await setup();
    const other = await client.student('other', '01112345678');
    const next = await prisma.lecture.create({
      data: {
        title: 'العجلة',
        sortOrder: 1,
        pricePiasters: 3005,
        section: {
          create: { courseId, title: 'الوحدة الثانية', sortOrder: 2 },
        },
      },
    });
    const target = await addQuiz(next.id);
    const direct = '/student/courses/' + courseId + '/lectures/' + next.id;
    const open = (cookie = owner.cookie) =>
      http().get(direct).set('Cookie', cookie);
    const toggle = async (enabled: boolean) =>
      prisma.quiz.update({
        where: { lectureItemId: item.id },
        data: { gateLectureId: enabled ? lecture.id : null },
      });
    await toggle(true);
    await open().expect(404);
    await createLectureEntitlement(owner.id, next.id);
    await createLectureEntitlement(other.id, next.id);
    expect(
      (await http().get(study).set('Cookie', owner.cookie).expect(200)).body,
    ).toMatchObject({
      items: [
        { id: item.id, unlocksLectureId: next.id, passingScorePercent: 50 },
      ],
    });
    const lock = {
      code: 'QUIZ_GATE',
      gate: {
        lectureId: lecture.id,
        itemId: item.id,
        title: item.title,
        passingScorePercent: 50,
      },
    };
    expect((await open().expect(403)).body).toMatchObject(lock);
    const targetQuiz = () =>
      http()
        .post(direct + '/items/' + target.id + '/quiz/attempts')
        .set('Cookie', owner.cookie);
    await targetQuiz().expect(403);
    const extra = await addQuiz(lecture.id, 2);
    const extraPath = study + '/items/' + extra.id + '/quiz/attempts';
    const practice = (
      await http().post(extraPath).set('Cookie', owner.cookie).expect(200)
    ).body as Attempt;
    await http()
      .post(extraPath + '/' + practice.attemptId + '/submit')
      .set('Cookie', owner.cookie)
      .send({ answers: answers(practice, [0, 1]) })
      .expect(200);
    await open().expect(403);
    const fail = (await start().expect(200)).body as Attempt;
    expect((await submit(fail, [1, 0]).expect(200)).body).toMatchObject({
      passed: false,
    });
    expect((await open().expect(403)).body).toMatchObject({
      ...lock,
      gate: { ...lock.gate, failed: true },
    });
    const retry = (await start().expect(200)).body as Attempt;
    expect((await submit(retry, [0, 0]).expect(200)).body).toMatchObject({
      passed: true,
    });
    expect((await open().expect(200)).body).toMatchObject({ title: 'العجلة' });
    await targetQuiz().expect(200);
    expect((await open(other.cookie).expect(403)).body).toMatchObject({
      gate: { needsAccess: true, lectureId: lecture.id },
    });
    await toggle(false);
    await open(other.cookie).expect(200);
    await toggle(true);
    await prisma.lecture.update({
      where: { id: next.id },
      data: { isPublished: false },
    });
    await open().expect(404);
    await prisma.lecture.update({
      where: { id: next.id },
      data: { isPublished: true },
    });
    clock.advanceMs(60_000);
    await open().expect(404);
  });

  it('lists outstanding gates in course order when a Free Preview also has a gate', async () => {
    const { owner, lecture, item, courseId, start, submit, study } =
      await setup();
    const free = await prisma.lecture.findFirstOrThrow({
      where: { sectionId: lecture.sectionId, isFree: true },
    });
    const second = await addQuiz(free.id);
    for (const quiz of [item, second])
      await prisma.quiz.update({
        where: { lectureItemId: quiz.id },
        data: { gateLectureId: quiz.lectureId },
      });
    const next = await prisma.lecture.create({
      data: {
        sectionId: lecture.sectionId,
        title: 'العجلة',
        sortOrder: 3,
        pricePiasters: 3005,
      },
    });
    await createLectureEntitlement(owner.id, next.id);
    const open = () =>
      http()
        .get('/student/courses/' + courseId + '/lectures/' + next.id)
        .set('Cookie', owner.cookie);
    expect((await open().expect(403)).body).toMatchObject({
      gate: { itemId: item.id },
    });
    expect(
      (await http().get(study).set('Cookie', owner.cookie).expect(200)).body,
    ).toMatchObject({
      items: [{ remainingGate: { itemId: second.id, lectureId: free.id } }],
    });
    await submit((await start().expect(200)).body as Attempt, [0, 1]).expect(
      200,
    );
    expect((await open().expect(403)).body).toMatchObject({
      gate: { itemId: second.id },
    });
  });

  it('lets a Student enrolled in the next Lecture take just the gate Quiz on a Free Preview', async () => {
    const { owner, study, lecture, courseId, teacher } = await setup();
    const preview = await prisma.lecture.findFirstOrThrow({
      where: { isFree: true, sectionId: lecture.sectionId },
    });
    await prisma.lecture.update({
      where: { id: lecture.id },
      data: { sortOrder: 3 },
    });
    const gate = await addQuiz(preview.id);
    const extra = await addQuiz(preview.id, 2);
    await prisma.quiz.update({
      where: { lectureItemId: gate.id },
      data: { gateLectureId: preview.id },
    });
    const source = '/student/courses/' + courseId + '/lectures/' + preview.id;
    const url = source + '/items/' + gate.id + '/quiz/attempts';
    await http().get(study).set('Cookie', owner.cookie).expect(403);
    expect(
      (await http().get(source).set('Cookie', owner.cookie).expect(200)).body,
    ).toMatchObject({
      questionsAvailable: false,
      items: [{ id: gate.id, unlocksLectureId: lecture.id }],
    });
    await http()
      .get(source + '/questions')
      .set('Cookie', owner.cookie)
      .expect(404);
    await http()
      .get(study + '/questions')
      .set('Cookie', owner.cookie)
      .expect(403);
    await http()
      .post(source + '/items/' + extra.id + '/quiz/attempts')
      .set('Cookie', owner.cookie)
      .expect(404);
    const attempt = (
      await http().post(url).set('Cookie', owner.cookie).expect(200)
    ).body as Attempt;
    await http()
      .post(url + '/' + attempt.attemptId + '/submit')
      .set('Cookie', owner.cookie)
      .send({ answers: answers(attempt, [0, 1]) })
      .expect(200);
    await http().get(study).set('Cookie', owner.cookie).expect(200);
    const report = await client
      .teacherReport(teacher, courseId, owner.profileId)
      .expect(200);
    expect(report.body).toMatchObject({
      lectures: [
        {
          id: preview.id,
          videos: [],
          quizzes: [{ id: gate.id, attempts: [{ passed: true }] }],
        },
        { id: lecture.id },
      ],
    });
  });

  it('starts one ordered attempt with signed images and no answer keys, even across two tabs', async () => {
    const { start } = await setup();
    const [first, second] = await Promise.all([
      start().expect(200),
      start().expect(200),
    ]);
    expect(first.headers['cache-control']).toContain('no-store');
    expect(first.text).not.toMatch(
      /isCorrect|correctOption|storageKey|checksum/,
    );
    const imageUrl: unknown = expect.stringMatching(/graph\.png\?.*token=/);
    expect(first.body).toMatchObject({
      passingScorePercent: 50,
      questions: [
        {
          type: 'MCQ',
          prompt: 'احسب $v$',
          imageUrl,
          options: [{ text: '$2$' }, { text: '', imageUrl }],
        },
        { type: 'TRUE_FALSE', options: [{ text: 'صح' }, { text: 'خطأ' }] },
      ],
    });
    expect((second.body as Attempt).attemptId).toEqual(
      (first.body as Attempt).attemptId,
    );
  });

  function answers(attempt: Attempt, choices: number[]) {
    return attempt.questions.map((question, index) => ({
      questionId: question.id,
      optionId: question.options[choices[index]].id,
    }));
  }

  it('reports only graded attempts for this Student and keeps a Quiz pass across retakes', async () => {
    const { start, submit, owner, teacher, courseId, lecture, item, path } =
      await setup();
    const other = await client.student('other', '01112345678');
    await createLectureEntitlement(other.id, lecture.id);
    const report = async () => {
      const response = await client
        .teacherReport(teacher, courseId, owner.profileId)
        .expect(200);
      return response.body as unknown;
    };
    const quiz = { id: item.id, title: item.title };
    const first = (await start().expect(200)).body as Attempt;
    expect(await report()).toMatchObject({
      lectures: [{ quizzes: [{ ...quiz, attempts: [] }] }],
    });
    await submit(first, [1, 0]).expect(200);
    const failed = {
      number: 1,
      correctCount: 0,
      questionCount: 2,
      passed: false,
    };
    expect(await report()).toMatchObject({
      lectures: [{ quizzes: [{ ...quiz, attempts: [failed] }] }],
    });
    const retry = (await start().expect(200)).body as Attempt;
    await submit(retry, [0, 0]).expect(200);
    const passed = {
      number: 2,
      correctCount: 1,
      questionCount: 2,
      passed: true,
    };
    const another = (await start(other.cookie).expect(200)).body as Attempt;
    await http()
      .post(`${path}/${another.attemptId}/submit`)
      .set('Cookie', other.cookie)
      .send({ answers: answers(another, [0, 1]) })
      .expect(200);
    expect(await report()).toMatchObject({
      lectures: [
        {
          completed: false,
          quizzes: [{ ...quiz, attempts: [passed, failed] }],
        },
      ],
    });
  });

  it('passes exactly at the threshold once and restores the result on return to the Lecture', async () => {
    const { start, submit, study, owner } = await setup();
    const attempt = (await start().expect(200)).body as Attempt;
    const result = {
      attemptId: attempt.attemptId,
      passingScorePercent: 50,
      correctCount: 1,
      questionCount: 2,
      passed: true,
    };
    const responses = await Promise.all([
      submit(attempt, [0, 0]).expect(200),
      submit(attempt, [0, 0]).expect(200),
    ]);
    for (const response of [
      ...responses,
      await submit(attempt, [1, 0]).expect(200),
    ])
      expect(response.body).toEqual(result);
    expect(
      (await http().get(study).set('Cookie', owner.cookie).expect(200)).body,
    ).toMatchObject({
      quizPassed: true,
      completed: false,
      items: [{ quizResult: result }],
    });
  });

  it('keeps a failed attempt retrievable after a new attempt passes a Teacher’s higher threshold', async () => {
    const { start, submit, study, path, item, owner } = await setup();
    await prisma.quiz.update({
      where: { lectureItemId: item.id },
      data: { passingScorePercent: 75 },
    });
    const first = (await start().expect(200)).body as Attempt;
    const failed = (await submit(first, [0, 0]).expect(200)).body as unknown;
    expect(failed).toMatchObject({
      correctCount: 1,
      passed: false,
      passingScorePercent: 75,
    });
    const reload = async () =>
      (await http().get(study).set('Cookie', owner.cookie).expect(200))
        .body as unknown;
    expect(await reload()).toMatchObject({
      quizPassed: false,
      items: [{ quizResult: failed }],
    });
    const retry = (await start().expect(200)).body as Attempt;
    expect(retry.attemptId).not.toEqual(first.attemptId);
    expect((await submit(retry, [0, 1]).expect(200)).body).toMatchObject({
      correctCount: 2,
      passed: true,
    });
    expect(await reload()).toMatchObject({
      quizPassed: true,
      items: [{ quizResult: { attemptId: retry.attemptId, passed: true } }],
    });
    const saved = await http()
      .get(path + '/' + first.attemptId)
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(saved.body).toEqual(failed);
  });

  it('resumes with server time remaining, refuses late answers and allows a fresh retry', async () => {
    const { item, study, owner, start, submit } = await setup();
    await prisma.entitlement.updateMany({
      data: { expiresAt: new Date(clock.now().getTime() + 600_000) },
    });
    await prisma.quiz.update({
      where: { lectureItemId: item.id },
      data: { timeLimitMinutes: 1 },
    });
    const attempt = (await start().expect(200)).body as Attempt;
    expect(attempt).toMatchObject({
      remainingMs: 60_000,
      questions: [
        { prompt: 'احسب $v$', options: [{ text: '$2$' }, { text: '' }] },
        { prompt: 'السرعة ثابتة' },
      ],
    });
    clock.advanceMs(44_500);
    expect((await start().expect(200)).body).toMatchObject({
      attemptId: attempt.attemptId,
      remainingMs: 15_500,
    });
    expect(
      (await http().get(study).set('Cookie', owner.cookie).expect(200)).body,
    ).toMatchObject({ items: [{ activeAttemptId: attempt.attemptId }] });
    clock.advanceMs(15_500);
    await start().query({ resumeAttemptId: attempt.attemptId }).expect(410);
    await submit(attempt, [0, 1]).expect(410);
    expect(
      (await http().get(study).set('Cookie', owner.cookie).expect(200)).body,
    ).toMatchObject({
      quizPassed: false,
      items: [{ quizAvailable: true, quizTimedOut: true }],
    });
    const retry = (await start().expect(200)).body as Attempt;
    expect(retry.attemptId).not.toBe(attempt.attemptId);
    expect(retry).toMatchObject({ remainingMs: 60_000 });
    await submit(attempt, [0, 1]).expect(410);
    clock.advanceMs(59_999);
    expect((await submit(retry, [0, 1]).expect(200)).body).toMatchObject({
      passed: true,
    });
    clock.advanceMs(2);
    expect((await submit(retry, [1, 0]).expect(200)).body).toMatchObject({
      passed: true,
    });
  });

  it.each([
    { shuffleQuestions: true, shuffleOptions: false, timeLimitMinutes: null },
    { shuffleQuestions: false, shuffleOptions: true, timeLimitMinutes: null },
    { shuffleQuestions: true, shuffleOptions: true, timeLimitMinutes: 1 },
  ])(
    'keeps displayed media, order and grading together on resume for %j',
    async (settings) => {
      const { item, start, submit } = await setup();
      await prisma.quiz.update({
        where: { lectureItemId: item.id },
        data: settings,
      });
      // With two entries per list, drawing index zero swaps both entries.
      const random = jest.spyOn(Math, 'random').mockReturnValue(0);
      const first = await Promise.resolve(start().expect(200)).finally(() =>
        random.mockRestore(),
      );
      const attempt = first.body as Attempt;
      const imageUrl: unknown = expect.stringContaining('graph.png?');
      const math = {
        prompt: 'احسب $v$',
        imageUrl,
        options: [{ text: '$2$' }, { text: '', imageUrl }],
      };
      const truth = {
        prompt: 'السرعة ثابتة',
        options: [{ text: 'صح' }, { text: 'خطأ' }],
      };
      if (settings.shuffleOptions) {
        math.options.reverse();
        truth.options.reverse();
      }
      const questions = settings.shuffleQuestions
        ? [truth, math]
        : [math, truth];
      expect(attempt.questions).toMatchObject(questions);
      clock.advanceMs(12_000);
      const resumed = (await start().expect(200)).body as Attempt;
      expect(resumed.attemptId).toBe(attempt.attemptId);
      expect(resumed.questions).toMatchObject(questions);
      if (settings.timeLimitMinutes)
        expect(resumed).toMatchObject({ remainingMs: 48_000 });
      else expect(resumed).not.toHaveProperty('remainingMs');
      const order = (attempt: Attempt) =>
        attempt.questions.map((q) => [q.id, ...q.options.map((o) => o.id)]);
      expect(order(resumed)).toEqual(order(attempt));
      const choices = resumed.questions.map((q) =>
        q.options.findIndex(
          (o) => o.text === (q.prompt === 'احسب $v$' ? '$2$' : 'خطأ'),
        ),
      );
      expect((await submit(resumed, choices).expect(200)).body).toMatchObject({
        passed: true,
        correctCount: 2,
      });
    },
  );

  it('checks ownership even with shared access and rechecks Entitlements at submission and retrieval', async () => {
    const { start, study, path, lecture, teacher, owner } = await setup();
    const other = await client.student('other', '01112345678');
    await http().post(path).expect(401);
    await start(teacher).expect(403);
    await start(other.cookie).expect(404);
    await createLectureEntitlement(other.id, lecture.id);
    const attempt = (await start().expect(200)).body as Attempt;
    const url = path + '/' + attempt.attemptId;
    const submit = (cookie: string) =>
      http()
        .post(url + '/submit')
        .set('Cookie', cookie)
        .send({ answers: answers(attempt, [0, 1]) });
    await submit(other.cookie).expect(404);
    await submit(owner.cookie).expect(200);
    await http().get(url).set('Cookie', other.cookie).expect(404);
    const otherStudy = await http()
      .get(study)
      .set('Cookie', other.cookie)
      .expect(200);
    expect(otherStudy.body).toMatchObject({
      quizPassed: false,
      items: [{ quizAvailable: true }],
    });
    expect(otherStudy.text).not.toContain('quizResult');
    const otherAttempt = (await start(other.cookie).expect(200))
      .body as Attempt;
    clock.advanceMs(60_000);
    await http()
      .post(path + '/' + otherAttempt.attemptId + '/submit')
      .set('Cookie', other.cookie)
      .send({ answers: answers(otherAttempt, [0, 1]) })
      .expect(404);
    await http().get(url).set('Cookie', owner.cookie).expect(404);
    await start(other.cookie).expect(404);
  });

  it('rejects mixed Quizzes, mismatched options and duplicate or missing answers without consuming the attempt', async () => {
    const { start, study, path, owner, lecture } = await setup();
    const second = await addQuiz(lecture.id, 2);
    const otherPath = study + '/items/' + second.id + '/quiz/attempts';
    const attempt = (await start().expect(200)).body as Attempt;
    const other = (
      await http().post(otherPath).set('Cookie', owner.cookie).expect(200)
    ).body as Attempt;
    const [mcq, tf] = answers(attempt, [0, 1]);
    const submit = (values: (typeof mcq)[], base = path) =>
      http()
        .post(base + '/' + attempt.attemptId + '/submit')
        .set('Cookie', owner.cookie)
        .send({ answers: values });
    await submit([mcq, tf], otherPath).expect(404);
    await submit(answers(other, [0, 1])).expect(400);
    await submit([{ ...mcq, optionId: tf.optionId }, tf]).expect(400);
    await submit([mcq, mcq]).expect(400);
    await submit([mcq]).expect(400);
    expect((await submit([tf, mcq]).expect(200)).body).toMatchObject({
      passed: true,
      correctCount: 2,
    });
    await http()
      .post(otherPath + '/' + other.attemptId + '/submit')
      .set('Cookie', owner.cookie)
      .send({ answers: answers(other, [1, 0]) })
      .expect(200);
    expect(
      (await http().get(study).set('Cookie', owner.cookie).expect(200)).body,
    ).toMatchObject({
      quizPassed: true,
      items: [
        { quizResult: { passed: true } },
        { quizResult: { passed: false } },
      ],
    });
  });

  it('rejects answers from another Quiz even on a replay of a completed attempt', async () => {
    const { start, submit, owner, study, lecture } = await setup();
    const attempt = (await start().expect(200)).body as Attempt;
    await submit(attempt, [0, 1]).expect(200);
    const second = await addQuiz(lecture.id, 2);
    const other = (
      await http()
        .post(study + '/items/' + second.id + '/quiz/attempts')
        .set('Cookie', owner.cookie)
        .expect(200)
    ).body as Attempt;
    await submit({ ...attempt, questions: other.questions }, [0, 1]).expect(
      400,
    );
    expect((await submit(attempt, [1, 0]).expect(200)).body).toMatchObject({
      passed: true,
      correctCount: 2,
    });
  });
});
