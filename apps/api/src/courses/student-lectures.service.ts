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

type StudyPath = {
  studentId: string;
  courseId: string;
  lectureId: string;
};

@Injectable()
export class StudentLecturesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
    @Inject(BUNNY_STORAGE_CLIENT) private readonly bunny: BunnyStorageClient,
    @Inject(BUNNY_STORAGE_CONFIG) private readonly config: BunnyStorageConfig,
  ) {}

  private async read(
    { studentId, courseId, lectureId }: StudyPath,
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
    if (!lecture || !expiresAt || expiresAt <= this.clock.now()) {
      throw new NotFoundException('المحاضرة غير متاحة.');
    }
    const items = lecture.items.map(({ attachment, ...item }) => ({
      ...item,
      pdf:
        item.type === 'ATTACHMENT' &&
        attachment?.status === 'READY' &&
        attachment.mimeType === 'application/pdf'
          ? attachment
          : null,
    }));
    return { title: lecture.title, items, expiresAt };
  }

  async attachment(path: StudyPath, itemId: string) {
    const { items, expiresAt } = await this.read(path, itemId);
    const pdf = items[0]?.pdf;
    if (!pdf) throw new NotFoundException('الملف غير متاح.');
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

  async study(path: StudyPath) {
    const lecture = await this.read(path);
    return {
      title: lecture.title,
      expiresAt: lecture.expiresAt.toISOString(),
      items: lecture.items.map(({ pdf, ...item }) => ({
        ...item,
        ...(pdf && { fileName: pdf.fileName }),
      })),
    };
  }
}
