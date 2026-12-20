import {
  BadRequestException,
  ConflictException,
  GoneException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import {
  BUNNY_STORAGE_CLIENT,
  type BunnyStorageClient,
} from '../bunny-storage/bunny-storage.client';
import {
  BUNNY_STORAGE_CONFIG,
  type BunnyStorageConfig,
} from '../bunny-storage/bunny-storage.config';
import type { Prisma } from '../generated/prisma/client';
import { accessExpiry, lectureGrants } from '../ledger/entitlements';
import { PrismaService } from '../prisma/prisma.service';
import type { QuizSubmission } from './quiz-attempts.dto';
import { quizTimedOut, quizResult, resultSelect } from './quiz-result';
import { studyAccess, type StudyPath } from './quiz-gate';
import { publishedLecture } from './published-lecture';

type QuizPath = StudyPath & { itemId: string };
const image = {
  select: { storageKey: true, status: true, lectureId: true },
} as const;

function shuffledIds(rows: { id: string }[]) {
  const ids = rows.map((row) => row.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

function displayOrder(ids: string[]) {
  const rank = new Map(ids.map((id, i) => [id, i]));
  // An empty order keeps the Teacher's original sort order.
  return (a: { id: string }, b: { id: string }) =>
    (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0);
}

@Injectable()
export class QuizAttemptsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
    @Inject(BUNNY_STORAGE_CLIENT) private readonly bunny: BunnyStorageClient,
    @Inject(BUNNY_STORAGE_CONFIG) private readonly config: BunnyStorageConfig,
  ) {}

  private async lockStudent(tx: Prisma.TransactionClient, studentId: string) {
    // Serialize this Student's starts and submissions, including the first start.
    await tx.$executeRaw`SELECT id FROM users WHERE id = ${studentId}::uuid FOR UPDATE`;
  }

  private async authorize(
    tx: Prisma.TransactionClient,
    { studentId, courseId, lectureId, itemId }: QuizPath,
  ) {
    const lecture = await tx.lecture.findFirst({
      where: publishedLecture(courseId, lectureId),
      select: {
        ...lectureGrants(studentId, this.clock.now(), courseId),
        isFree: true,
        items: { where: { id: itemId, type: 'QUIZ' }, select: { quiz: true } },
      },
    });
    const quiz = lecture?.items[0]?.quiz;
    if (!lecture || !quiz) throw new NotFoundException('الاختبار غير متاح.');
    const { expiresAt: expiry } = await studyAccess(
      tx,
      { courseId, lectureId, studentId },
      this.clock.now(),
      {
        expiry: accessExpiry(lecture),
        isFree: lecture.isFree,
        gateItemId:
          lecture.isFree && quiz.gateLectureId === lectureId.toLowerCase()
            ? quiz.lectureItemId
            : undefined,
      },
    );
    if (expiry <= this.clock.now())
      throw new NotFoundException('الاختبار غير متاح.');
    return { quiz, expiry };
  }

  start(path: QuizPath, resumeAttemptId?: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockStudent(tx, path.studentId);
      const { quiz, expiry } = await this.authorize(tx, path);
      const key = { quizId: quiz.id, studentId: path.studentId };
      const latest = await tx.quizAttempt.findFirst({
        where: key,
        orderBy: { number: 'desc' },
      });
      if (
        resumeAttemptId &&
        (latest?.id !== resumeAttemptId || latest.submittedAt)
      )
        throw new ConflictException('المحاولة لم تعد متاحة.');
      if (latest?.passed)
        throw new ConflictException('اجتزت هذا الاختبار بالفعل.');
      const questions = await tx.quizQuestion.findMany({
        where: { quizId: quiz.id },
        orderBy: { sortOrder: 'asc' },
        select: {
          id: true,
          type: true,
          prompt: true,
          image,
          options: {
            orderBy: { sortOrder: 'asc' },
            select: { id: true, text: true, image },
          },
        },
      });
      if (!questions.length) throw new ConflictException('الاختبار غير متاح.');
      const startedAt = this.clock.now();
      const expiresAt = new Date(
        Math.min(
          expiry.getTime(),
          startedAt.getTime() + this.config.accessTtlSeconds * 1000,
        ),
      );
      const imageUrl = (asset: (typeof questions)[number]['image']) => {
        if (!asset) return undefined;
        if (
          asset.status !== 'READY' ||
          asset.lectureId !== path.lectureId.toLowerCase()
        )
          throw new ConflictException('صورة الاختبار غير متاحة.');
        return this.bunny.createSignedAccessUrl({
          storageKey: asset.storageKey,
          expiresAt,
        }).url;
      };
      const expired = latest && quizTimedOut(latest, startedAt);
      if (expired && resumeAttemptId)
        throw new GoneException('انتهى وقت الاختبار.');
      // Retire an expired attempt only when the Student starts a retry.
      if (expired)
        await tx.quizAttempt.update({
          where: { id: latest.id },
          data: { timedOut: true },
        });
      const attempt =
        latest && !latest.submittedAt && !expired
          ? latest
          : await tx.quizAttempt.create({
              data: {
                ...key,
                number: (latest?.number ?? 0) + 1,
                startedAt,
                questionOrder: quiz.shuffleQuestions
                  ? shuffledIds(questions)
                  : [],
                optionOrder: quiz.shuffleOptions
                  ? questions.flatMap((q) => shuffledIds(q.options))
                  : [],
                deadline:
                  quiz.timeLimitMinutes === null
                    ? null
                    : new Date(
                        startedAt.getTime() + quiz.timeLimitMinutes * 60_000,
                      ),
                passingScorePercent: quiz.passingScorePercent,
                questionCount: questions.length,
              },
            });
      questions.sort(displayOrder(attempt.questionOrder));
      const optionOrder = displayOrder(attempt.optionOrder);
      return {
        attemptId: attempt.id,
        ...(attempt.deadline && {
          remainingMs: Math.max(
            0,
            attempt.deadline.getTime() - this.clock.now().getTime(),
          ),
        }),
        passingScorePercent: attempt.passingScorePercent,
        questions: questions.map(({ id, type, prompt, image, options }) => ({
          id,
          type,
          prompt,
          imageUrl: imageUrl(image),
          options: options.sort(optionOrder).map(({ id, text, image }) => ({
            id,
            text,
            imageUrl: imageUrl(image),
          })),
        })),
      };
    });
  }

  submit(
    path: QuizPath,
    attemptId: string,
    answers: QuizSubmission['answers'],
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockStudent(tx, path.studentId);
      const { quiz } = await this.authorize(tx, path);
      const { studentId, lectureId } = path;
      const attempt = await this.ownedAttempt(
        tx,
        attemptId,
        studentId,
        quiz.id,
      );

      const submittedAt = this.clock.now();
      if (quizTimedOut(attempt, submittedAt))
        throw new GoneException('انتهى وقت الاختبار.');
      const questions = await tx.quizQuestion.findMany({
        where: { quizId: quiz.id },
        select: {
          id: true,
          options: { select: { id: true, isCorrect: true } },
        },
      });
      const choices = new Map(answers.map((a) => [a.questionId, a.optionId]));
      if (
        answers.length !== questions.length ||
        choices.size !== questions.length ||
        questions.length !== attempt.questionCount
      )
        throw new BadRequestException('اختر إجابة واحدة لكل سؤال.');
      let correctCount = 0;
      for (const question of questions) {
        const option = question.options.find(
          (o) => o.id === choices.get(question.id),
        );
        if (!option)
          throw new BadRequestException('الإجابة لا تخص هذا السؤال.');
        if (option.isCorrect) correctCount++;
      }
      // A replay still needs valid question/option pairs. Never replace its saved grade.
      if (attempt.passed !== null) return quizResult(attempt);
      const passed =
        correctCount * 100 >=
        attempt.passingScorePercent * attempt.questionCount;
      const result = await tx.quizAttempt.update({
        where: { id: attemptId },
        data: { answers, correctCount, passed, submittedAt },
        select: resultSelect,
      });
      const key = { studentId, lectureId };
      await tx.lectureProgress.upsert({
        where: { studentId_lectureId: key },
        create: { ...key, quizPassed: passed },
        update: passed ? { quizPassed: true } : {},
      });
      return quizResult(result);
    });
  }

  private async ownedAttempt(
    tx: Prisma.TransactionClient,
    attemptId: string,
    studentId: string,
    quizId: string,
  ) {
    const attempt = await tx.quizAttempt.findFirst({
      where: { id: attemptId, studentId, quizId },
      select: resultSelect,
    });
    if (!attempt) throw new NotFoundException('المحاولة غير متاحة.');
    return attempt;
  }

  result(path: QuizPath, attemptId: string) {
    return this.prisma.$transaction(async (tx) => {
      const { quiz } = await this.authorize(tx, path);
      const attempt = await this.ownedAttempt(
        tx,
        attemptId,
        path.studentId,
        quiz.id,
      );
      if (attempt.passed === null)
        throw new NotFoundException('النتيجة غير متاحة.');
      return quizResult(attempt);
    });
  }
}
