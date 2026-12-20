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
  questions: { id: string; options: { id: string }[] }[];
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
    return { study, path, teacher, owner, start, submit, lecture, item };
  }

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

  it.each([
    { timeLimitMinutes: 10 },
    { shuffleQuestions: true },
    { shuffleOptions: true },
  ])(
    'marks an unsupported Quiz unavailable and blocks direct starts and submissions for %j',
    async (settings) => {
      const { start, path, study, owner, item } = await setup();
      const attempt = (await start().expect(200)).body as Attempt;
      await prisma.quiz.update({
        where: { lectureItemId: item.id },
        data: settings,
      });
      expect(
        (await http().get(study).set('Cookie', owner.cookie).expect(200)).body,
      ).toMatchObject({ items: [{ quizAvailable: false }] });
      await start().expect(409);
      await http()
        .post(path + '/' + attempt.attemptId + '/submit')
        .set('Cookie', owner.cookie)
        .send({ answers: answers(attempt, [0, 1]) })
        .expect(409);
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
