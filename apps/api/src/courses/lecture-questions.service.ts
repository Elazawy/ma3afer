import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { LectureMessage, LectureImageUpload } from '@ma3afer/shared';
import { LectureMessageImagesService } from './lecture-message-images.service';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import type { Prisma } from '../generated/prisma/client';
import { accessExpiry, lectureGrants } from '../ledger/entitlements';
import { notifyLectureAnswer } from '../notifications/notify';
import { PrismaService } from '../prisma/prisma.service';
import { publishedLecture } from './published-lecture';
import { studyAccess, type StudyPath } from './quiz-gate';
import { isPrismaUniqueViolation } from './courses-db.helpers';

const select = {
  id: true,
  text: true,
  answer: { select: { text: true } },
  images: {
    where: { sortOrder: { not: null } },
    orderBy: { sortOrder: 'asc' },
    select: { id: true, isAnswer: true },
  },
} as const;

function messageImages(imageIds: string[]) {
  return imageIds.length ? { imageIds } : {};
}

function withImages<
  T extends Prisma.LectureQuestionGetPayload<{ select: typeof select }>,
>({ images, answer, ...question }: T) {
  const imageIds = images
    .filter((image) => !image.isAnswer)
    .map((image) => image.id);
  const answerIds = images
    .filter((image) => image.isAnswer)
    .map((image) => image.id);
  return {
    ...question,
    ...messageImages(imageIds),
    answer: answer && {
      ...answer,
      ...messageImages(answerIds),
    },
  };
}

const orderBy = [
  { createdAt: 'desc' },
  { id: 'desc' },
] satisfies Prisma.LectureQuestionOrderByWithRelationInput[];
type TeacherPath = { courseId: string; lectureId: string; teacherId: string };
type QuestionPath = TeacherPath & { questionId: string };

function answerTarget({ lectureId, teacherId, questionId }: QuestionPath) {
  return { lectureId, uploaderId: teacherId, questionId };
}

function ownedLecture({ courseId, lectureId, teacherId }: TeacherPath) {
  return { id: lectureId, section: { courseId, course: { teacherId } } };
}

@Injectable()
export class LectureQuestionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: LectureMessageImagesService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  private withStudentAccess<T>(
    path: StudyPath,
    action: (tx: Prisma.TransactionClient, expiresAt: Date) => Promise<T>,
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
        const result = await action(tx, expiresAt);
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
    return lecture.questions.map(withImages);
  }

  private async unanswered(tx: Prisma.TransactionClient, path: QuestionPath) {
    const question = await tx.lectureQuestion.findFirst({
      where: {
        id: path.questionId,
        lecture: ownedLecture(path),
        hidden: false,
      },
      select: {
        id: true,
        studentId: true,
        lectureId: true,
        answer: { select: { questionId: true } },
      },
    });
    if (!question) throw new NotFoundException('السؤال غير متاح.');
    if (question.answer)
      throw new ConflictException('تمت الإجابة عن هذا السؤال بالفعل.');
    return question;
  }

  reserveAnswerImage(path: QuestionPath, input: LectureImageUpload) {
    return this.prisma.$transaction(async (tx) => {
      await this.unanswered(tx, path);
      return this.images.reserve(tx, answerTarget(path), input);
    });
  }

  async teacherImage(path: QuestionPath, imageId: string) {
    const image = await this.images.find(this.prisma, imageId, {
      id: path.questionId,
      lecture: ownedLecture(path),
    });
    return this.images.open(image);
  }

  async answer(path: QuestionPath, { text, imageIds }: LectureMessage) {
    const target = answerTarget(path);
    await this.images.verify(target, imageIds);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const question = await this.unanswered(tx, path);
        await tx.lectureAnswer.create({
          data: {
            questionId: path.questionId,
            teacherId: path.teacherId,
            text,
          },
        });
        await this.images.attach(tx, target, imageIds, path.questionId);
        await notifyLectureAnswer(tx, path.courseId, question);
        return { text, ...messageImages(imageIds) };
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

  reserveQuestionImage(path: StudyPath, input: LectureImageUpload) {
    return this.withStudentAccess(path, (tx, expiresAt) =>
      this.images.reserve(
        tx,
        { lectureId: path.lectureId, uploaderId: path.studentId },
        input,
        expiresAt,
      ),
    );
  }

  async studentImage(path: StudyPath, questionId: string, imageId: string) {
    const image = await this.withStudentAccess(path, (tx) =>
      this.images.find(tx, imageId, {
        id: questionId,
        hidden: false,
        lectureId: path.lectureId,
      }),
    );
    return this.images.open(image);
  }

  async ask(path: StudyPath, { text, imageIds }: LectureMessage) {
    const { studentId, lectureId } = path;
    const target = { lectureId, uploaderId: studentId };
    await this.images.verify(target, imageIds);
    return this.withStudentAccess(path, async (tx) => {
      const question = await tx.lectureQuestion.create({
        data: { studentId, lectureId, text },
        select: { id: true, text: true },
      });
      await this.images.attach(tx, target, imageIds, question.id);
      return {
        ...question,
        answer: null,
        ...messageImages(imageIds),
      };
    });
  }

  list(path: StudyPath) {
    return this.withStudentAccess(path, (tx) =>
      tx.lectureQuestion.findMany({
        where: { lectureId: path.lectureId, hidden: false },
        orderBy,
        select,
      }),
    ).then((questions) => questions.map(withImages));
  }

  read(path: StudyPath, id: string) {
    return this.withStudentAccess(path, async (tx) => {
      const question = await tx.lectureQuestion.findFirst({
        where: { id, lectureId: path.lectureId, hidden: false },
        select,
      });
      if (!question) throw new NotFoundException('السؤال غير متاح.');
      return withImages(question);
    });
  }
}
