import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  type AttachmentFailureCode,
  LECTURE_ATTACHMENT_ERROR_CODES,
  LECTURE_ITEM_ERROR_CODES,
  MAX_ATTACHMENT_FILE_SIZE_BYTES,
  createLectureAttachmentItemInputSchema,
  attachmentUploadAttemptInputSchema,
  retryLectureAttachmentUploadInputSchema,
  type AttachmentAllowedMimeType,
  type RetryLectureAttachmentUploadInput,
  type LectureAttachmentUploadResponse,
  type LectureItemMutationResponse,
  type TeacherAttachmentAccessResponse,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import {
  BUNNY_STORAGE_CLIENT,
  type BunnyStorageClient,
} from '../bunny-storage/bunny-storage.client';
import {
  BUNNY_STORAGE_CONFIG,
  type BunnyStorageConfig,
} from '../bunny-storage/bunny-storage.config';
import { parseWithZod } from '../common/zod-validation';
import {
  AttachmentStatus,
  LectureItemType,
  type Prisma,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertOwnedLectureHierarchy,
  lockOwnedDraftLectureHierarchy,
  type CoursesDbClient,
} from './courses-db.helpers';
import {
  COURSE_LECTURE_ITEM_INCLUDE,
  loadOrderedCourseSections,
  toCourseLectureItem,
  type CourseLectureItemRecord,
} from './courses.mapper';

type AttachmentLectureItemRecord = CourseLectureItemRecord & {
  attachment: NonNullable<CourseLectureItemRecord['attachment']>;
};

interface OwnedLecture {
  teacherId: string;
  courseId: string;
  sectionId: string;
  lectureId: string;
}
interface OwnedAttachment extends OwnedLecture {
  itemId: string;
}

function rejectAttempt(): never {
  throw new ConflictException({
    statusCode: 409,
    error: 'Conflict',
    code: LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_RETRY_NOT_ALLOWED,
    message: 'محاولة الرفع غير صالحة أو انتهت. يرجى تحديث المحاضرة.',
  });
}

@Injectable()
export class TeacherLectureAttachmentsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
    @Inject(BUNNY_STORAGE_CLIENT)
    private readonly bunnyStorage: BunnyStorageClient,
    @Inject(BUNNY_STORAGE_CONFIG)
    private readonly storageConfig: BunnyStorageConfig,
  ) {}

  private newAttempt(
    { courseId, lectureId }: OwnedLecture,
    input: RetryLectureAttachmentUploadInput,
  ) {
    const uploadAttemptId = randomUUID();
    return {
      storageKey: `courses/${courseId}/lectures/${lectureId}/attachments/${uploadAttemptId}.pdf`,
      uploadAttemptId,
      checksumSha256: input.checksumSha256,
      fileName: input.fileName,
      fileSizeBytes: input.fileSizeBytes,
      mimeType: input.mimeType,
      status: AttachmentStatus.UPLOADING,
      failureReason: null,
      uploadedAt: null,
    };
  }

  private async lockLecture(tx: Prisma.TransactionClient, path: OwnedLecture) {
    await lockOwnedDraftLectureHierarchy(
      tx,
      path.teacherId,
      path.courseId,
      path.sectionId,
      path.lectureId,
    );
  }

  private async lockItem(tx: Prisma.TransactionClient, path: OwnedAttachment) {
    await this.lockLecture(tx, path);
    await tx.$executeRaw`SELECT id FROM attachments WHERE lecture_item_id = ${path.itemId}::uuid FOR UPDATE`;
    return this.findOwnedAttachmentItem(tx, path.lectureId, path.itemId);
  }

  private async deleteObjectIfUnreferenced(storageKey: string): Promise<void> {
    const refCount = await this.prisma.attachment.count({
      where: {
        storageKey,
        status: { not: AttachmentStatus.FAILED },
      },
    });
    if (refCount === 0) {
      await this.bunnyStorage.deleteObject({ storageKey });
    }
  }

  private async findOwnedAttachmentItem(
    db: CoursesDbClient,
    lectureId: string,
    itemId: string,
  ): Promise<AttachmentLectureItemRecord> {
    const item = await db.lectureItem.findFirst({
      where: {
        id: itemId,
        lectureId,
        type: LectureItemType.ATTACHMENT,
      },
      include: COURSE_LECTURE_ITEM_INCLUDE,
    });

    if (!item || !item.attachment) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: LECTURE_ITEM_ERROR_CODES.LECTURE_ITEM_NOT_FOUND,
        message: 'عنصر المرفق المطلوب غير موجود في هذه المحاضرة.',
      });
    }

    return item as AttachmentLectureItemRecord;
  }

  private async mutationResponse(
    tx: Prisma.TransactionClient,
    courseId: string,
    item: CourseLectureItemRecord,
  ): Promise<LectureItemMutationResponse> {
    return {
      item: toCourseLectureItem(item),
      sections: await loadOrderedCourseSections(tx, courseId),
    };
  }

  // Signing is local. If credentials are unavailable, the transaction rolls back.
  private async uploadResponse(
    tx: Prisma.TransactionClient,
    courseId: string,
    item: CourseLectureItemRecord,
    input: RetryLectureAttachmentUploadInput,
  ): Promise<LectureAttachmentUploadResponse> {
    const { attachment } = item;
    if (
      !attachment ||
      attachment.status !== AttachmentStatus.UPLOADING ||
      attachment.checksumSha256 !== input.checksumSha256 ||
      attachment.fileSizeBytes !== input.fileSizeBytes ||
      attachment.fileName !== input.fileName
    )
      rejectAttempt();
    const now = this.clock.now();
    const upload = this.bunnyStorage.createDirectUploadAuthorization({
      storageKey: attachment.storageKey,
      mimeType: attachment.mimeType,
      checksumSha256: attachment.checksumSha256,
      maxSizeBytes: MAX_ATTACHMENT_FILE_SIZE_BYTES,
      now,
      expiresAt: new Date(
        now.getTime() + this.storageConfig.uploadTtlSeconds * 1000,
      ),
    });
    return {
      ...(await this.mutationResponse(tx, courseId, item)),
      attemptId: attachment.uploadAttemptId,
      upload,
    };
  }

  async createAttachmentItem(
    path: OwnedLecture,
    rawBody: unknown,
  ): Promise<LectureAttachmentUploadResponse> {
    const input = parseWithZod(createLectureAttachmentItemInputSchema, rawBody);
    const { courseId, lectureId } = path;
    return this.prisma.$transaction(async (tx) => {
      // All Lecture Item writers take the same Course lock before allocating positions.
      await this.lockLecture(tx, path);
      if (input.clientUploadId) {
        const existing = await tx.lectureItem.findUnique({
          where: {
            lectureId_idempotencyKey: {
              lectureId,
              idempotencyKey: input.clientUploadId,
            },
          },
          include: COURSE_LECTURE_ITEM_INCLUDE,
        });
        if (existing) {
          if (
            existing.attachment?.retryIdempotencyKey ||
            existing.title !== input.title
          )
            rejectAttempt();
          return this.uploadResponse(tx, courseId, existing, input);
        }
      }
      const last = await tx.lectureItem.findFirst({
        where: { lectureId },
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      });
      const now = this.clock.now();
      const item = await tx.lectureItem.create({
        data: {
          lectureId,
          type: LectureItemType.ATTACHMENT,
          title: input.title,
          sortOrder: (last?.sortOrder ?? 0) + 1,
          idempotencyKey: input.clientUploadId ?? null,
          createdAt: now,
          updatedAt: now,
          attachment: {
            create: {
              ...this.newAttempt(path, input),
              createdAt: now,
              updatedAt: now,
            },
          },
        },
        include: COURSE_LECTURE_ITEM_INCLUDE,
      });
      await tx.course.update({
        where: { id: courseId },
        data: { updatedAt: now },
      });
      return this.uploadResponse(tx, courseId, item, input);
    });
  }

  private async updateAttachment(
    tx: Prisma.TransactionClient,
    path: OwnedAttachment,
    item: AttachmentLectureItemRecord,
    data: Prisma.AttachmentUpdateInput,
  ) {
    const now = this.clock.now();
    const attachment = await tx.attachment.update({
      where: { id: item.attachment.id },
      data: { ...data, updatedAt: now },
    });
    await tx.course.update({
      where: { id: path.courseId },
      data: { updatedAt: now },
    });
    return { ...item, attachment };
  }

  private async finishAttachmentAttempt(
    tx: Prisma.TransactionClient,
    path: OwnedAttachment,
    item: AttachmentLectureItemRecord,
    failureReason: AttachmentFailureCode | null,
  ) {
    const outcome = failureReason
      ? { status: AttachmentStatus.FAILED, failureReason }
      : {
          status: AttachmentStatus.READY,
          uploadedAt: this.clock.now(),
          failureReason: null,
        };
    const updated = await this.updateAttachment(tx, path, item, outcome);
    // A clone made mid-upload shares this attempt until either item retries.
    const { storageKey, uploadAttemptId } = item.attachment;
    await tx.attachment.updateMany({
      where: {
        storageKey,
        uploadAttemptId,
        status: AttachmentStatus.UPLOADING,
      },
      data: { ...outcome, updatedAt: this.clock.now() },
    });
    return updated;
  }

  async completeAttachmentUpload(
    path: OwnedAttachment,
    rawBody: unknown,
  ): Promise<LectureItemMutationResponse> {
    const { attemptId } = parseWithZod(
      attachmentUploadAttemptInputSchema,
      rawBody,
    );
    await assertOwnedLectureHierarchy(this.prisma, {
      ...path,
      requireDraft: true,
    });
    const current = await this.findOwnedAttachmentItem(
      this.prisma,
      path.lectureId,
      path.itemId,
    );
    const { attachment } = current;
    if (
      attachment.uploadAttemptId !== attemptId ||
      attachment.status === AttachmentStatus.FAILED
    )
      rejectAttempt();
    if (attachment.status === AttachmentStatus.READY) {
      return this.mutationResponse(this.prisma, path.courseId, current);
    }

    // Don't hold a database lock during the remote HEAD. A retry can win in the meantime.
    const stat = await this.bunnyStorage.statObject({
      storageKey: attachment.storageKey,
    });
    if (!stat)
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        code: LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_UPLOAD_INCOMPLETE,
        message:
          'لم يكتمل رفع ملف PDF إلى وحدة التخزين بعد. يرجى إكمال الرفع أو إعادة المحاولة.',
      });

    let failureCode: AttachmentFailureCode | null = null;
    if (stat.sizeBytes > MAX_ATTACHMENT_FILE_SIZE_BYTES) {
      failureCode = 'ATTACHMENT_FILE_TOO_LARGE';
    } else if (
      stat.sizeBytes !== attachment.fileSizeBytes ||
      stat.contentType !== 'application/pdf'
    ) {
      failureCode = 'ATTACHMENT_INVALID_UPLOADED_FILE';
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const locked = await this.lockItem(tx, path);
      if (
        locked.attachment.uploadAttemptId !== attemptId ||
        locked.attachment.status === AttachmentStatus.FAILED
      )
        rejectAttempt();
      if (locked.attachment.status === AttachmentStatus.READY)
        return this.mutationResponse(tx, path.courseId, locked);
      const updated = await this.finishAttachmentAttempt(
        tx,
        path,
        locked,
        failureCode,
      );
      return failureCode
        ? null
        : this.mutationResponse(tx, path.courseId, updated);
    });
    if (result) return result;
    await this.deleteObjectIfUnreferenced(attachment.storageKey);
    throw new BadRequestException({
      statusCode: 400,
      error: 'Bad Request',
      code: failureCode,
      message:
        failureCode === 'ATTACHMENT_FILE_TOO_LARGE'
          ? 'يتجاوز الملف المرفوع الحد الأقصى المسموح به (50 ميجابايت).'
          : 'الملف المرفوع إلى وحدة التخزين ليس ملف PDF صالحاً.',
    });
  }

  async failAttachmentUpload(
    path: OwnedAttachment,
    rawBody: unknown,
  ): Promise<LectureItemMutationResponse> {
    const { attemptId } = parseWithZod(
      attachmentUploadAttemptInputSchema,
      rawBody,
    );
    const { result, obsoleteKey } = await this.prisma.$transaction(
      async (tx) => {
        const item = await this.lockItem(tx, path);
        if (item.attachment.uploadAttemptId !== attemptId) rejectAttempt();
        const uploading = item.attachment.status === AttachmentStatus.UPLOADING;
        const updated = uploading
          ? await this.finishAttachmentAttempt(
              tx,
              path,
              item,
              'ATTACHMENT_UPLOAD_FAILED',
            )
          : item;
        return {
          result: await this.mutationResponse(tx, path.courseId, updated),
          obsoleteKey: uploading ? item.attachment.storageKey : null,
        };
      },
    );
    if (obsoleteKey) await this.deleteObjectIfUnreferenced(obsoleteKey);
    return result;
  }

  async retryAttachmentUpload(
    path: OwnedAttachment,
    rawBody: unknown,
  ): Promise<LectureAttachmentUploadResponse> {
    const input = parseWithZod(
      retryLectureAttachmentUploadInputSchema,
      rawBody,
    );
    const { result, obsoleteKey } = await this.prisma.$transaction(
      async (tx) => {
        const item = await this.lockItem(tx, path);
        if (item.attachment.status === AttachmentStatus.READY) rejectAttempt();
        const currentId =
          item.attachment.retryIdempotencyKey ?? item.idempotencyKey;
        if (input.clientUploadId && input.clientUploadId === currentId) {
          return {
            result: await this.uploadResponse(tx, path.courseId, item, input),
            obsoleteKey: null,
          };
        }
        if (
          input.clientUploadId &&
          input.clientUploadId === item.idempotencyKey
        )
          rejectAttempt();
        const updated = await this.updateAttachment(tx, path, item, {
          ...this.newAttempt(path, input),
          retryIdempotencyKey: input.clientUploadId ?? randomUUID(),
        });
        return {
          result: await this.uploadResponse(tx, path.courseId, updated, input),
          obsoleteKey: item.attachment.storageKey,
        };
      },
    );
    if (obsoleteKey) await this.deleteObjectIfUnreferenced(obsoleteKey);
    return result;
  }

  async authorizeAttachmentAccess(
    path: OwnedAttachment,
  ): Promise<TeacherAttachmentAccessResponse> {
    await assertOwnedLectureHierarchy(this.prisma, {
      ...path,
      requireDraft: false,
    });
    const item = await this.findOwnedAttachmentItem(
      this.prisma,
      path.lectureId,
      path.itemId,
    );
    if (item.attachment.status !== AttachmentStatus.READY) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        code: LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_NOT_READY,
        message: 'ملف PDF غير جاهز للفتح بعد. يرجى إتمام الرفع أولاً.',
      });
    }

    const access = this.bunnyStorage.createSignedAccessUrl({
      storageKey: item.attachment.storageKey,
      expiresAt: new Date(
        this.clock.now().getTime() + this.storageConfig.accessTtlSeconds * 1000,
      ),
    });

    return {
      itemId: item.id,
      attachmentId: item.attachment.id,
      provider: 'BUNNY_STORAGE',
      url: access.url,
      expiresAt: access.expiresAt,
      fileName: item.attachment.fileName,
      mimeType: item.attachment.mimeType as AttachmentAllowedMimeType,
      fileSizeBytes: item.attachment.fileSizeBytes,
    };
  }
}
