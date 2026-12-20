import {
  BadRequestException,
  ConflictException,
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
import { quizAvailable, quizResult, resultSelect } from './quiz-result';
import { publishedLecture } from './published-lecture';

type QuizPath = {
  studentId: string;
  courseId: string;
  lectureId: string;
  itemId: string;
};
const image = {
  select: { storageKey: true, status: true, lectureId: true },
} as const;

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
        items: { where: { id: itemId, type: 'QUIZ' }, select: { quiz: true } },
      },
    });
    const expiry = lecture && accessExpiry(lecture);
    const quiz = lecture?.items[0]?.quiz;
    if (!quiz || !expiry || expiry <= this.clock.now())
      throw new NotFoundException('الاختبار غير متاح.');
    if (!quizAvailable(quiz))
      throw new ConflictException(
        'الاختبارات المؤقتة أو ذات الترتيب العشوائي غير متاحة حاليًا.',
      );
    return { quiz, expiry };
  }

  start(path: QuizPath) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockStudent(tx, path.studentId);
      const { quiz, expiry } = await this.authorize(tx, path);
      const key = { quizId: quiz.id, studentId: path.studentId };
      const latest = await tx.quizAttempt.findFirst({
        where: key,
        orderBy: { number: 'desc' },
      });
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
        if (asset.status !== 'READY' || asset.lectureId !== path.lectureId)
          throw new ConflictException('صورة الاختبار غير متاحة.');
        return this.bunny.createSignedAccessUrl({
          storageKey: asset.storageKey,
          expiresAt,
        }).url;
      };
      const attempt =
        latest && !latest.submittedAt
          ? latest
          : await tx.quizAttempt.create({
              data: {
                ...key,
                number: (latest?.number ?? 0) + 1,
                startedAt,
                passingScorePercent: quiz.passingScorePercent,
                questionCount: questions.length,
              },
            });
      return {
        attemptId: attempt.id,
        passingScorePercent: attempt.passingScorePercent,
        questions: questions.map(({ id, type, prompt, image, options }) => ({
          id,
          type,
          prompt,
          imageUrl: imageUrl(image),
          options: options.map(({ id, text, image }) => ({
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
        data: { answers, correctCount, passed, submittedAt: this.clock.now() },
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
