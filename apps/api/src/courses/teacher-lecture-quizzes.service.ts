import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LECTURE_ITEM_ERROR_CODES,
  MAX_QUIZ_IMAGE_FILE_SIZE_BYTES,
  QUIZ_IMAGE_ERROR_CODES,
  createLectureQuizImageUploadInputSchema,
  quizImageUploadAttemptInputSchema,
  saveLectureQuizItemInputSchema,
  type CreateLectureQuizImageUploadInput,
  type LectureQuizImageCompleteResponse,
  type LectureQuizImageFailResponse,
  type LectureQuizImageUploadResponse,
  type QuizImageAllowedMimeType,
  type SaveLectureQuizItemInput,
  type TeacherLectureQuizDetailResponse,
  type TeacherLectureQuizMutationResponse,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import {
  BUNNY_STORAGE_CLIENT,
  type BunnyStorageAccessAuthorization,
  type BunnyStorageClient,
} from '../bunny-storage/bunny-storage.client';
import {
  BUNNY_STORAGE_CONFIG,
  type BunnyStorageConfig,
} from '../bunny-storage/bunny-storage.config';
import { parseWithZod } from '../common/zod-validation';
import {
  LectureItemType,
  QuizImageStatus,
  type Prisma,
  type QuizImage,
} from '../generated/prisma/client';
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
  toQuizImageAsset,
  toQuizImageUploadSummary,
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

interface OwnedQuizImage extends OwnedLecture {
  imageId: string;
}

const QUIZ_IMAGE_MIME_TO_EXT: Record<QuizImageAllowedMimeType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function rejectQuizImageAttempt(): never {
  throw new ConflictException({
    statusCode: 409,
    error: 'Conflict',
    code: QUIZ_IMAGE_ERROR_CODES.QUIZ_IMAGE_UPLOAD_NOT_ALLOWED,
    message: 'محاولة رفع الصورة غير صالحة أو انتهت. يرجى إعادة المحاولة.',
  });
}

function buildQuizQuestionsCreateInput(
  questions: SaveLectureQuizItemInput['questions'],
  now: Date,
): Prisma.QuizQuestionCreateWithoutQuizInput[] {
  return questions.map((question, qIndex) => ({
    type: question.type,
    prompt: question.prompt,
    imageId: question.imageId ?? null,
    sortOrder: qIndex + 1,
    createdAt: now,
    updatedAt: now,
    options: {
      create: question.options.map((option, oIndex) => ({
        text: option.text,
        imageId: option.imageId ?? null,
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
    @Inject(BUNNY_STORAGE_CLIENT)
    private readonly bunnyStorage: BunnyStorageClient,
    @Inject(BUNNY_STORAGE_CONFIG)
    private readonly storageConfig: BunnyStorageConfig,
  ) {}

  private signImageAccess(
    storageKey: string,
    now: Date,
  ): BunnyStorageAccessAuthorization {
    return this.bunnyStorage.createSignedAccessUrl({
      storageKey,
      expiresAt: new Date(
        now.getTime() + this.storageConfig.accessTtlSeconds * 1000,
      ),
    });
  }

  private createQuizDetailMapper(now: Date) {
    return (storageKey: string) => this.signImageAccess(storageKey, now);
  }

  private async deleteImageObjectIfUnreferenced(
    storageKey: string,
  ): Promise<void> {
    const refCount = await this.prisma.quizImage.count({
      where: {
        storageKey,
        status: { not: QuizImageStatus.FAILED },
      },
    });
    if (refCount === 0) {
      await this.bunnyStorage.deleteObject({ storageKey });
    }
  }

  private async findOwnedQuizImage(
    db: CoursesDbClient,
    lectureId: string,
    imageId: string,
  ): Promise<QuizImage> {
    const image = await db.quizImage.findFirst({
      where: { id: imageId, lectureId },
    });
    if (!image) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: QUIZ_IMAGE_ERROR_CODES.QUIZ_IMAGE_NOT_FOUND,
        message: 'الصورة المطلوبة غير موجودة في هذه المحاضرة.',
      });
    }
    return image;
  }

  private buildQuizImageUploadResponse(
    image: QuizImage,
  ): LectureQuizImageUploadResponse {
    const now = this.clock.now();
    const upload = this.bunnyStorage.createDirectUploadAuthorization({
      storageKey: image.storageKey,
      mimeType: image.mimeType,
      checksumSha256: image.checksumSha256,
      maxSizeBytes: MAX_QUIZ_IMAGE_FILE_SIZE_BYTES,
      now,
      expiresAt: new Date(
        now.getTime() + this.storageConfig.uploadTtlSeconds * 1000,
      ),
    });
    return {
      attemptId: image.uploadAttemptId,
      image: toQuizImageUploadSummary(image),
      upload,
    };
  }

  private async assertReadyLectureQuizImages(
    db: CoursesDbClient,
    lectureId: string,
    questions: SaveLectureQuizItemInput['questions'],
  ): Promise<void> {
    const referencedIds = new Set<string>();
    for (const question of questions) {
      if (question.imageId) {
        referencedIds.add(question.imageId);
      }
      for (const option of question.options) {
        if (option.imageId) {
          referencedIds.add(option.imageId);
        }
      }
    }
    if (referencedIds.size === 0) {
      return;
    }

    const readyImages = await db.quizImage.findMany({
      where: {
        id: { in: [...referencedIds] },
        lectureId,
        status: QuizImageStatus.READY,
      },
      select: { id: true },
    });
    const readyIds = new Set(readyImages.map((img) => img.id));
    const fieldErrors: Record<string, string> = {};
    const badImageMsg =
      'الصورة المرفقة غير جاهزة أو لا تنتمي إلى هذه المحاضرة.';

    questions.forEach((question, qIndex) => {
      if (question.imageId && !readyIds.has(question.imageId)) {
        fieldErrors[`questions.${qIndex}.imageId`] = badImageMsg;
      }
      question.options.forEach((option, oIndex) => {
        if (option.imageId && !readyIds.has(option.imageId)) {
          fieldErrors[`questions.${qIndex}.options.${oIndex}.imageId`] =
            badImageMsg;
        }
      });
    });

    if (Object.keys(fieldErrors).length > 0) {
      throw new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        code: QUIZ_IMAGE_ERROR_CODES.QUIZ_IMAGE_NOT_READY,
        message:
          'بعض الصور المرفقة غير جاهزة أو لا تنتمي إلى هذه المحاضرة. يرجى إعادة رفعها أو إزالتها.',
        fieldErrors,
      });
    }
  }

  /**
   * Reserves a `QuizImage` record and issues scoped Bunny Storage direct `PUT` credentials inside an owned `DRAFT` Course.
   */
  async createQuizImageUpload(
    path: OwnedLecture,
    rawBody: unknown,
  ): Promise<LectureQuizImageUploadResponse> {
    const input: CreateLectureQuizImageUploadInput = parseWithZod(
      createLectureQuizImageUploadInputSchema,
      rawBody,
    );
    const { teacherId, courseId, sectionId, lectureId } = path;

    return this.prisma.$transaction(async (tx) => {
      await lockOwnedDraftLectureHierarchy(
        tx,
        teacherId,
        courseId,
        sectionId,
        lectureId,
      );

      if (input.clientUploadId) {
        const existing = await tx.quizImage.findUnique({
          where: {
            lectureId_idempotencyKey: {
              lectureId,
              idempotencyKey: input.clientUploadId,
            },
          },
        });
        if (existing) {
          if (
            existing.status !== QuizImageStatus.UPLOADING ||
            existing.fileName !== input.fileName ||
            existing.mimeType !== input.mimeType ||
            existing.fileSizeBytes !== input.fileSizeBytes ||
            existing.checksumSha256 !== input.checksumSha256
          ) {
            rejectQuizImageAttempt();
          }
          return this.buildQuizImageUploadResponse(existing);
        }
      }

      const uploadAttemptId = randomUUID();
      const ext = QUIZ_IMAGE_MIME_TO_EXT[input.mimeType];
      const storageKey = `courses/${courseId}/lectures/${lectureId}/quiz-images/${uploadAttemptId}.${ext}`;
      const now = this.clock.now();

      const image = await tx.quizImage.create({
        data: {
          lectureId,
          storageKey,
          uploadAttemptId,
          checksumSha256: input.checksumSha256,
          status: QuizImageStatus.UPLOADING,
          fileName: input.fileName,
          mimeType: input.mimeType,
          fileSizeBytes: input.fileSizeBytes,
          idempotencyKey: input.clientUploadId ?? null,
          createdAt: now,
          updatedAt: now,
        },
      });

      await tx.course.update({
        where: { id: courseId },
        data: { updatedAt: now },
      });

      return this.buildQuizImageUploadResponse(image);
    });
  }

  /**
   * Verifies a direct Bunny Storage Quiz image upload via `HEAD` and transitions it to `READY` with a signed CDN URL.
   */
  async completeQuizImageUpload(
    path: OwnedQuizImage,
    rawBody: unknown,
  ): Promise<LectureQuizImageCompleteResponse> {
    const { attemptId } = parseWithZod(
      quizImageUploadAttemptInputSchema,
      rawBody,
    );
    await assertOwnedLectureHierarchy(this.prisma, {
      ...path,
      requireDraft: true,
    });
    const current = await this.findOwnedQuizImage(
      this.prisma,
      path.lectureId,
      path.imageId,
    );
    if (
      current.uploadAttemptId !== attemptId ||
      current.status === QuizImageStatus.FAILED
    ) {
      rejectQuizImageAttempt();
    }
    if (current.status === QuizImageStatus.READY) {
      const now = this.clock.now();
      return {
        image: toQuizImageAsset(
          current,
          this.signImageAccess(current.storageKey, now),
        ),
      };
    }

    const stat = await this.bunnyStorage.statObject({
      storageKey: current.storageKey,
    });
    if (!stat) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        code: QUIZ_IMAGE_ERROR_CODES.QUIZ_IMAGE_UPLOAD_INCOMPLETE,
        message:
          'لم يكتمل رفع الصورة إلى وحدة التخزين بعد. يرجى إكمال الرفع أو إعادة المحاولة.',
      });
    }

    const failureCode =
      stat.sizeBytes > MAX_QUIZ_IMAGE_FILE_SIZE_BYTES
        ? QUIZ_IMAGE_ERROR_CODES.QUIZ_IMAGE_FILE_TOO_LARGE
        : stat.sizeBytes !== current.fileSizeBytes ||
            stat.contentType !== current.mimeType
          ? QUIZ_IMAGE_ERROR_CODES.QUIZ_IMAGE_INVALID_UPLOADED_FILE
          : null;

    const result = await this.prisma.$transaction(async (tx) => {
      await lockOwnedDraftLectureHierarchy(
        tx,
        path.teacherId,
        path.courseId,
        path.sectionId,
        path.lectureId,
      );
      await tx.$executeRaw`SELECT id FROM quiz_images WHERE id = ${path.imageId}::uuid FOR UPDATE`;

      const locked = await this.findOwnedQuizImage(
        tx,
        path.lectureId,
        path.imageId,
      );
      if (
        locked.uploadAttemptId !== attemptId ||
        locked.status === QuizImageStatus.FAILED
      ) {
        rejectQuizImageAttempt();
      }
      const now = this.clock.now();
      if (locked.status === QuizImageStatus.READY) {
        return {
          image: toQuizImageAsset(
            locked,
            this.signImageAccess(locked.storageKey, now),
          ),
        };
      }
      if (failureCode) {
        await tx.quizImage.update({
          where: { id: locked.id },
          data: {
            status: QuizImageStatus.FAILED,
            failureReason: failureCode,
            updatedAt: now,
          },
        });
        await tx.course.update({
          where: { id: path.courseId },
          data: { updatedAt: now },
        });
        return null;
      }

      const ready = await tx.quizImage.update({
        where: { id: locked.id },
        data: {
          status: QuizImageStatus.READY,
          uploadedAt: now,
          failureReason: null,
          updatedAt: now,
        },
      });
      await tx.course.update({
        where: { id: path.courseId },
        data: { updatedAt: now },
      });
      return {
        image: toQuizImageAsset(
          ready,
          this.signImageAccess(ready.storageKey, now),
        ),
      };
    });

    if (result) {
      return result;
    }

    await this.deleteImageObjectIfUnreferenced(current.storageKey);
    throw new BadRequestException({
      statusCode: 400,
      error: 'Bad Request',
      code: failureCode,
      message:
        failureCode === QUIZ_IMAGE_ERROR_CODES.QUIZ_IMAGE_FILE_TOO_LARGE
          ? 'يتجاوز حجم الصورة المرفوعة الحد الأقصى المسموح به (5 ميجابايت).'
          : 'الصورة المرفوعة إلى وحدة التخزين غير صالحة أو لا تطابق البيانات المحددة.',
    });
  }

  /**
   * Marks an `UPLOADING` Quiz image upload as `FAILED` when direct browser `PUT` fails and cleans up storage.
   */
  async failQuizImageUpload(
    path: OwnedQuizImage,
    rawBody: unknown,
  ): Promise<LectureQuizImageFailResponse> {
    const { attemptId } = parseWithZod(
      quizImageUploadAttemptInputSchema,
      rawBody,
    );

    const { image, obsoleteKey } = await this.prisma.$transaction(
      async (tx) => {
        await lockOwnedDraftLectureHierarchy(
          tx,
          path.teacherId,
          path.courseId,
          path.sectionId,
          path.lectureId,
        );
        await tx.$executeRaw`SELECT id FROM quiz_images WHERE id = ${path.imageId}::uuid FOR UPDATE`;

        const locked = await this.findOwnedQuizImage(
          tx,
          path.lectureId,
          path.imageId,
        );
        if (locked.uploadAttemptId !== attemptId) {
          rejectQuizImageAttempt();
        }
        if (locked.status !== QuizImageStatus.UPLOADING) {
          return { image: locked, obsoleteKey: null };
        }
        const now = this.clock.now();
        const failed = await tx.quizImage.update({
          where: { id: locked.id },
          data: {
            status: QuizImageStatus.FAILED,
            failureReason: 'QUIZ_IMAGE_UPLOAD_FAILED',
            updatedAt: now,
          },
        });
        await tx.course.update({
          where: { id: path.courseId },
          data: { updatedAt: now },
        });
        return { image: failed, obsoleteKey: locked.storageKey };
      },
    );

    if (obsoleteKey) {
      await this.deleteImageObjectIfUnreferenced(obsoleteKey);
    }

    return {
      image: toQuizImageUploadSummary(image),
    };
  }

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
      await this.assertReadyLectureQuizImages(tx, lectureId, input.questions);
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
        quiz: toLectureQuizDetail(item.quiz, this.createQuizDetailMapper(now)),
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
    const now = this.clock.now();
    return {
      item: toCourseLectureItem(item),
      quiz: toLectureQuizDetail(item.quiz, this.createQuizDetailMapper(now)),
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
      await this.assertReadyLectureQuizImages(tx, lectureId, input.questions);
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
        quiz: toLectureQuizDetail(
          updated.quiz,
          this.createQuizDetailMapper(now),
        ),
        sections: await loadOrderedCourseSections(tx, courseId),
      };
    });
  }
}
