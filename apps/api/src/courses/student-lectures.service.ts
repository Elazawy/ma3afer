import {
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
import {
  BUNNY_STREAM_CLIENT,
  type BunnyStreamClient,
} from '../bunny-stream/bunny-stream.client';
import {
  BUNNY_STREAM_CONFIG,
  type BunnyStreamConfig,
} from '../bunny-stream/bunny-stream.config';
import { accessExpiry, lectureGrants } from '../ledger/entitlements';
import { requireVerifiedPhone } from '../phone-verification/require-verified-phone';
import { PrismaService } from '../prisma/prisma.service';

type StudyPath = {
  studentId: string;
  courseId: string;
  lectureId: string;
};

function publishedLecture(courseId: string, lectureId: string) {
  return {
    id: lectureId,
    isPublished: true,
    section: { courseId, course: { status: 'PUBLISHED' as const } },
  };
}

@Injectable()
export class StudentLecturesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
    @Inject(BUNNY_STORAGE_CLIENT) private readonly bunny: BunnyStorageClient,
    @Inject(BUNNY_STORAGE_CONFIG) private readonly config: BunnyStorageConfig,
    @Inject(BUNNY_STREAM_CLIENT) private readonly stream: BunnyStreamClient,
    @Inject(BUNNY_STREAM_CONFIG)
    private readonly streamConfig: BunnyStreamConfig,
  ) {}

  private async read(
    { studentId, courseId, lectureId }: StudyPath,
    itemId?: string,
  ) {
    const now = this.clock.now();
    const lecture = await this.prisma.$transaction(
      (tx) =>
        tx.lecture.findFirst({
          where: publishedLecture(courseId, lectureId),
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

  async playback(
    { studentId, courseId, lectureId }: StudyPath,
    itemId: string,
  ) {
    const { video, verifiedPhone, expiry } = await this.prisma.$transaction(
      async (tx) => {
        const lecture = await tx.lecture.findFirst({
          where: { ...publishedLecture(courseId, lectureId), isFree: false },
          select: {
            ...lectureGrants(studentId, this.clock.now(), courseId),
            items: {
              where: { id: itemId, type: 'VIDEO' },
              select: {
                video: {
                  select: {
                    status: true,
                    drmReady: true,
                    bunnyLibraryId: true,
                    bunnyVideoId: true,
                  },
                },
              },
            },
          },
        });
        const expiry = lecture && accessExpiry(lecture);
        const video = lecture?.items[0]?.video;
        if (!expiry || !video) throw new NotFoundException('الفيديو غير متاح.');
        if (video.status !== 'READY' || !video.drmReady) {
          throw new ConflictException('الفيديو غير جاهز للمشاهدة بعد.');
        }
        return {
          video,
          expiry,
          verifiedPhone: await requireVerifiedPhone(tx, studentId),
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
    const now = this.clock.now().getTime();
    // Bunny signs whole Unix seconds. Never advertise a longer lifetime.
    const deadline = Math.min(
      expiry.getTime(),
      now + this.streamConfig.playbackTtlSeconds * 1000,
    );
    const expiresAt = new Date(Math.floor(deadline / 1000) * 1000);
    if (expiresAt.getTime() <= now)
      throw new NotFoundException('المحاضرة غير متاحة.');
    return {
      ...this.stream.createPlaybackAuthorization({
        libraryId: video.bunnyLibraryId,
        videoId: video.bunnyVideoId,
        expiresAt,
      }),
      verifiedPhone,
      validForMs: expiresAt.getTime() - now,
    };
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
