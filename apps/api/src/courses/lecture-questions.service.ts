import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import type { Prisma } from '../generated/prisma/client';
import { accessExpiry, lectureGrants } from '../ledger/entitlements';
import { PrismaService } from '../prisma/prisma.service';
import { publishedLecture } from './published-lecture';
import { studyAccess, type StudyPath } from './quiz-gate';
import { isPrismaUniqueViolation } from './courses-db.helpers';

const select = {
  id: true,
  text: true,
  answer: { select: { text: true } },
} as const;
const orderBy = [
  { createdAt: 'desc' },
  { id: 'desc' },
] satisfies Prisma.LectureQuestionOrderByWithRelationInput[];
type TeacherPath = { courseId: string; lectureId: string; teacherId: string };
type QuestionPath = TeacherPath & { questionId: string };

function ownedLecture({ courseId, lectureId, teacherId }: TeacherPath) {
  return { id: lectureId, section: { courseId, course: { teacherId } } };
}

@Injectable()
export class LectureQuestionsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  private withStudentAccess<T>(
    path: StudyPath,
    action: (tx: Prisma.TransactionClient) => Promise<T>,
  ) {
    return this.prisma.$transaction(
      async (tx) => {
        const { courseId, lectureId, studentId } = path;
        const now = this.clock.now();
        const lecture = await tx.lecture.findFirst({
          where: publishedLecture(courseId, lectureId),
          select: { ...lectureGrants(studentId, now, courseId), isFree: true },
        });
        if (!lecture) throw new NotFoundException('المحاضرة غير متاحة.');
        const { expiresAt } = await studyAccess(tx, path, now, {
          expiry: accessExpiry(lecture),
          isFree: lecture.isFree,
        });
        const result = await action(tx);
        if (expiresAt <= this.clock.now())
          throw new NotFoundException('المحاضرة غير متاحة.');
        return result;
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  async forTeacher(path: TeacherPath) {
    const lecture = await this.prisma.lecture.findFirst({
      where: ownedLecture(path),
      select: { questions: { orderBy, select: { ...select, hidden: true } } },
    });
    if (!lecture) throw new NotFoundException('المحاضرة غير متاحة.');
    return lecture.questions;
  }

  async answer(path: QuestionPath, text: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const question = await tx.lectureQuestion.findFirst({
          where: {
            id: path.questionId,
            lecture: ownedLecture(path),
            hidden: false,
          },
          select: { id: true },
        });
        if (!question) throw new NotFoundException('السؤال غير متاح.');
        return tx.lectureAnswer.create({
          data: { questionId: question.id, teacherId: path.teacherId, text },
          select: { text: true },
        });
      });
    } catch (error) {
      if (isPrismaUniqueViolation(error))
        throw new ConflictException('تمت الإجابة عن هذا السؤال بالفعل.');
      throw error;
    }
  }

  async hide(path: QuestionPath) {
    const { count } = await this.prisma.lectureQuestion.updateMany({
      where: { id: path.questionId, lecture: ownedLecture(path) },
      data: { hidden: true },
    });
    if (!count) throw new NotFoundException('السؤال غير متاح.');
  }

  ask(path: StudyPath, text: string) {
    const { studentId, lectureId } = path;
    return this.withStudentAccess(path, (tx) =>
      tx.lectureQuestion.create({
        data: { studentId, lectureId, text },
        select,
      }),
    );
  }

  list(path: StudyPath) {
    return this.withStudentAccess(path, (tx) =>
      tx.lectureQuestion.findMany({
        where: { lectureId: path.lectureId, hidden: false },
        orderBy,
        select,
      }),
    );
  }

  read(path: StudyPath, id: string) {
    return this.withStudentAccess(path, async (tx) => {
      const question = await tx.lectureQuestion.findFirst({
        where: { id, lectureId: path.lectureId, hidden: false },
        select,
      });
      if (!question) throw new NotFoundException('السؤال غير متاح.');
      return question;
    });
  }
}
