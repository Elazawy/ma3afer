import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  LECTURE_ITEM_ERROR_CODES,
  saveLectureQuizItemInputSchema,
  type SaveLectureQuizItemInput,
  type TeacherLectureQuizDetailResponse,
  type TeacherLectureQuizMutationResponse,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { parseWithZod } from '../common/zod-validation';
import { LectureItemType, type Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertOwnedLectureHierarchy,
  lockOwnedDraftLectureHierarchy,
  type CoursesDbClient,
} from './courses-db.helpers';
import {
  COURSE_LECTURE_QUIZ_DETAIL_INCLUDE,
  loadOrderedCourseSections,
  toCourseLectureItem,
  toLectureQuizDetail,
  type CourseLectureQuizDetailItemRecord,
} from './courses.mapper';

type QuizLectureItemRecord = CourseLectureQuizDetailItemRecord & {
  quiz: NonNullable<CourseLectureQuizDetailItemRecord['quiz']>;
};

interface OwnedLecture {
  teacherId: string;
  courseId: string;
  sectionId: string;
  lectureId: string;
}

interface OwnedQuiz extends OwnedLecture {
  itemId: string;
}

function buildQuizQuestionsCreateInput(
  questions: SaveLectureQuizItemInput['questions'],
  now: Date,
): Prisma.QuizQuestionCreateWithoutQuizInput[] {
  return questions.map((question, qIndex) => ({
    type: question.type,
    prompt: question.prompt,
    sortOrder: qIndex + 1,
    createdAt: now,
    updatedAt: now,
    options: {
      create: question.options.map((option, oIndex) => ({
        text: option.text,
        isCorrect: option.isCorrect,
        sortOrder: oIndex + 1,
        createdAt: now,
        updatedAt: now,
      })),
    },
  }));
}

@Injectable()
export class TeacherLectureQuizzesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  private async findOwnedQuizItem(
    db: CoursesDbClient,
    lectureId: string,
    itemId: string,
  ): Promise<QuizLectureItemRecord> {
    const item = await db.lectureItem.findFirst({
      where: {
        id: itemId,
        lectureId,
        type: LectureItemType.QUIZ,
      },
      include: COURSE_LECTURE_QUIZ_DETAIL_INCLUDE,
    });

    if (!item || !item.quiz) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: LECTURE_ITEM_ERROR_CODES.LECTURE_ITEM_NOT_FOUND,
        message: 'عنصر الاختبار المطلوب غير موجود في هذه المحاضرة.',
      });
    }

    return item as QuizLectureItemRecord;
  }

  /**
   * Creates an ordered `QUIZ` Lecture Item with its settings, questions, and options inside an owned `DRAFT` Course.
   */
  async createQuizItem(
    path: OwnedLecture,
    rawBody: unknown,
  ): Promise<TeacherLectureQuizMutationResponse> {
    const input = parseWithZod(saveLectureQuizItemInputSchema, rawBody);
    const { teacherId, courseId, sectionId, lectureId } = path;

    return this.prisma.$transaction(async (tx) => {
      await lockOwnedDraftLectureHierarchy(
        tx,
        teacherId,
        courseId,
        sectionId,
        lectureId,
      );

      const last = await tx.lectureItem.findFirst({
        where: { lectureId },
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      });
      const now = this.clock.now();

      const item = (await tx.lectureItem.create({
        data: {
          lectureId,
          type: LectureItemType.QUIZ,
          title: input.title,
          sortOrder: (last?.sortOrder ?? 0) + 1,
          createdAt: now,
          updatedAt: now,
          quiz: {
            create: {
              passingScorePercent: input.passingScorePercent,
              timeLimitMinutes: input.timeLimitMinutes,
              shuffleQuestions: input.shuffleQuestions,
              shuffleOptions: input.shuffleOptions,
              createdAt: now,
              updatedAt: now,
              questions: {
                create: buildQuizQuestionsCreateInput(input.questions, now),
              },
            },
          },
        },
        include: COURSE_LECTURE_QUIZ_DETAIL_INCLUDE,
      })) as QuizLectureItemRecord;

      await tx.course.update({
        where: { id: courseId },
        data: { updatedAt: now },
      });

      return {
        item: toCourseLectureItem(item),
        quiz: toLectureQuizDetail(item.quiz),
        sections: await loadOrderedCourseSections(tx, courseId),
      };
    });
  }

  /**
   * Retrieves the full Quiz configuration, ordered questions, and answer keys for an owned Course Lecture Item.
   */
  async getQuizItem(
    path: OwnedQuiz,
  ): Promise<TeacherLectureQuizDetailResponse> {
    await assertOwnedLectureHierarchy(this.prisma, {
      ...path,
      requireDraft: false,
    });
    const item = await this.findOwnedQuizItem(
      this.prisma,
      path.lectureId,
      path.itemId,
    );
    return {
      item: toCourseLectureItem(item),
      quiz: toLectureQuizDetail(item.quiz),
    };
  }

  /**
   * Atomically updates a Quiz Lecture Item's title, settings, questions, and answer keys in an owned `DRAFT` Course.
   */
  async updateQuizItem(
    path: OwnedQuiz,
    rawBody: unknown,
  ): Promise<TeacherLectureQuizMutationResponse> {
    const input = parseWithZod(saveLectureQuizItemInputSchema, rawBody);
    const { teacherId, courseId, sectionId, lectureId, itemId } = path;

    return this.prisma.$transaction(async (tx) => {
      await lockOwnedDraftLectureHierarchy(
        tx,
        teacherId,
        courseId,
        sectionId,
        lectureId,
      );
      await tx.$executeRaw`SELECT id FROM quizzes WHERE lecture_item_id = ${itemId}::uuid FOR UPDATE`;

      const existing = await this.findOwnedQuizItem(tx, lectureId, itemId);
      const now = this.clock.now();

      await tx.quizQuestion.deleteMany({
        where: { quizId: existing.quiz.id },
      });

      const updated = (await tx.lectureItem.update({
        where: { id: existing.id },
        data: {
          title: input.title,
          updatedAt: now,
          quiz: {
            update: {
              passingScorePercent: input.passingScorePercent,
              timeLimitMinutes: input.timeLimitMinutes,
              shuffleQuestions: input.shuffleQuestions,
              shuffleOptions: input.shuffleOptions,
              updatedAt: now,
              questions: {
                create: buildQuizQuestionsCreateInput(input.questions, now),
              },
            },
          },
        },
        include: COURSE_LECTURE_QUIZ_DETAIL_INCLUDE,
      })) as QuizLectureItemRecord;

      await tx.course.update({
        where: { id: courseId },
        data: { updatedAt: now },
      });

      return {
        item: toCourseLectureItem(updated),
        quiz: toLectureQuizDetail(updated.quiz),
        sections: await loadOrderedCourseSections(tx, courseId),
      };
    });
  }
}
