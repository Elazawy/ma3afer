import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import {
  BUNNY_STORAGE_CLIENT,
  type BunnyStorageClient,
} from '../bunny-storage/bunny-storage.client';
import {
  BUNNY_STORAGE_CONFIG,
  type BunnyStorageConfig,
} from '../bunny-storage/bunny-storage.config';
import { accessExpiry, lectureGrants } from '../ledger/entitlements';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class StudentLecturesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
    @Inject(BUNNY_STORAGE_CLIENT) private readonly bunny: BunnyStorageClient,
    @Inject(BUNNY_STORAGE_CONFIG) private readonly config: BunnyStorageConfig,
  ) {}

  private async read(
    studentId: string,
    courseId: string,
    lectureId: string,
    itemId?: string,
  ) {
    const now = this.clock.now();
    const lecture = await this.prisma.$transaction(
      (tx) =>
        tx.lecture.findFirst({
          where: {
            id: lectureId,
            isPublished: true,
            section: { courseId, course: { status: 'PUBLISHED' } },
          },
          select: {
            ...lectureGrants(studentId, now, courseId),
            title: true,
            items: {
              where: { id: itemId },
              orderBy: { sortOrder: 'asc' },
              select: {
                id: true,
                title: true,
                type: true,
                attachment: {
                  select: {
                    storageKey: true,
                    fileName: true,
                    status: true,
                    mimeType: true,
                  },
                },
              },
            },
          },
        }),
      { isolationLevel: 'RepeatableRead' },
    );
    const expiresAt = lecture ? accessExpiry(lecture) : undefined;
    if (!lecture || expiresAt === undefined)
      throw new NotFoundException('المحاضرة غير متاحة.');
    return { ...lecture, expiresAt };
  }

  async attachment(
    studentId: string,
    courseId: string,
    lectureId: string,
    itemId: string,
  ) {
    const { items, expiresAt } = await this.read(
      studentId,
      courseId,
      lectureId,
      itemId,
    );
    const item = items[0];
    const pdf = item?.attachment;
    if (
      item?.type !== 'ATTACHMENT' ||
      pdf?.status !== 'READY' ||
      pdf.mimeType !== 'application/pdf'
    ) {
      throw new NotFoundException('الملف غير متاح.');
    }
    return this.bunny.createSignedAccessUrl({
      storageKey: pdf.storageKey,
      expiresAt: new Date(
        Math.min(
          expiresAt.getTime(),
          this.clock.now().getTime() + this.config.accessTtlSeconds * 1000,
        ),
      ),
    });
  }

  async study(studentId: string, courseId: string, lectureId: string) {
    const lecture = await this.read(studentId, courseId, lectureId);
    return {
      title: lecture.title,
      expiresAt: lecture.expiresAt.toISOString(),
      items: lecture.items.map(({ attachment, ...item }) => ({
        ...item,
        ...(item.type === 'ATTACHMENT' &&
          attachment?.status === 'READY' &&
          attachment.mimeType === 'application/pdf' && {
            fileName: attachment.fileName,
          }),
      })),
    };
  }
}
