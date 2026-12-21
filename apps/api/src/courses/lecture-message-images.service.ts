import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Inject,
  Injectable,
  StreamableFile,
  NotFoundException,
} from '@nestjs/common';
import {
  MAX_LECTURE_MESSAGE_IMAGE_BYTES,
  type LectureImageUpload,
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
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type Target = { lectureId: string; uploaderId: string; questionId?: string };
const extensions = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};
const invalidImage = () =>
  new BadRequestException('الصورة غير صالحة أو لم يكتمل رفعها. أعد المحاولة.');

type StoredImage = {
  storageKey: string;
  mimeType: string;
  fileSizeBytes: number;
};

@Injectable()
export class LectureMessageImagesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
    @Inject(BUNNY_STORAGE_CLIENT) private readonly bunny: BunnyStorageClient,
    @Inject(BUNNY_STORAGE_CONFIG) private readonly config: BunnyStorageConfig,
  ) {}

  async removeAbandonedUploads() {
    // Wait until signed PUTs have expired, including time for in-flight requests.
    const expired = {
      sortOrder: null,
      expiresAt: { lt: new Date(this.clock.now().getTime() - 60 * 60_000) },
    };
    const pending = await this.prisma.lectureMessageImage.findMany({
      where: expired,
      orderBy: { expiresAt: 'asc' },
      take: 25,
      select: { id: true, storageKey: true },
    });
    for (const { id, storageKey } of pending) {
      await this.bunny.deleteObject({ storageKey });
      // The storage client's deletion is best effort. Retry on the next sweep.
      if (!(await this.bunny.statObject({ storageKey }))) {
        await this.prisma.lectureMessageImage.deleteMany({
          where: { id, ...expired },
        });
      }
    }
  }

  async reserve(
    tx: Prisma.TransactionClient,
    target: Target,
    input: LectureImageUpload,
    deadline?: Date,
  ) {
    const now = this.clock.now();
    const expiresAt = new Date(
      Math.min(
        now.getTime() + this.config.uploadTtlSeconds * 1000,
        deadline?.getTime() ?? Infinity,
      ),
    );
    if (expiresAt.getTime() - now.getTime() < 1000)
      throw new NotFoundException('المحاضرة غير متاحة.');
    const id = randomUUID();
    const storageKey =
      'lecture-questions/' +
      target.lectureId +
      '/' +
      id +
      '.' +
      extensions[input.mimeType];
    const upload = this.bunny.createDirectUploadAuthorization({
      storageKey,
      mimeType: input.mimeType,
      checksumSha256: input.checksumSha256,
      maxSizeBytes: MAX_LECTURE_MESSAGE_IMAGE_BYTES,
      now,
      expiresAt,
    });
    await tx.lectureMessageImage.create({
      data: {
        ...target,
        id,
        storageKey,
        mimeType: input.mimeType,
        fileSizeBytes: input.fileSizeBytes,
        isAnswer: !!target.questionId,
        expiresAt,
      },
    });
    return { id, upload };
  }

  private pending(target: Target) {
    return {
      ...target,
      questionId: target.questionId ?? null,
      isAnswer: !!target.questionId,
      sortOrder: null,
      expiresAt: { gt: this.clock.now() },
    };
  }

  // Perform storage I/O before opening the publishing transaction.
  async verify(target: Target, ids: string[]) {
    if (!ids.length) return;
    const images = await this.prisma.lectureMessageImage.findMany({
      where: { ...this.pending(target), id: { in: ids } },
    });
    if (images.length !== ids.length) throw invalidImage();
    // Decode one at a time. A small compressed file can still contain millions of pixels.
    for (const image of images) {
      const actual = await this.bunny.statObject({
        storageKey: image.storageKey,
      });
      if (
        !actual ||
        actual.contentType !== image.mimeType ||
        actual.sizeBytes !== image.fileSizeBytes
      )
        throw invalidImage();
      const bytes = await this.bunny.readImage(
        image.storageKey,
        image.fileSizeBytes,
      );
      try {
        const decoder = sharp(bytes, {
          limitInputPixels: 25_000_000,
          failOn: 'warning',
        });
        const { format, pages } = await decoder.metadata();
        if ('image/' + format !== image.mimeType || (pages ?? 1) !== 1)
          throw invalidImage();
        await decoder.resize(1, 1).toBuffer();
      } catch {
        throw invalidImage();
      }
    }
  }

  async attach(
    tx: Prisma.TransactionClient,
    target: Target,
    ids: string[],
    questionId: string,
  ) {
    for (const [index, id] of ids.entries()) {
      try {
        const { count } = await tx.lectureMessageImage.updateMany({
          where: { id, ...this.pending(target) },
          data: { questionId, sortOrder: index + 1 },
        });
        if (!count) throw invalidImage();
      } catch (error) {
        // A concurrent claim under Repeatable Read conflicts instead of updating zero rows.
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2034'
        )
          throw invalidImage();
        throw error;
      }
    }
  }

  async find(
    tx: Prisma.TransactionClient,
    id: string,
    question: Prisma.LectureQuestionWhereInput,
  ) {
    const image = await tx.lectureMessageImage.findFirst({
      where: { id, sortOrder: { not: null }, question },
      select: { storageKey: true, mimeType: true, fileSizeBytes: true },
    });
    if (!image) throw new NotFoundException('الصورة غير متاحة.');
    return image;
  }

  async open(image: StoredImage) {
    const bytes = await this.bunny.readImage(
      image.storageKey,
      image.fileSizeBytes,
    );
    return new StreamableFile(bytes, { type: image.mimeType });
  }
}
