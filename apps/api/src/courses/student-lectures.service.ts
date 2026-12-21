import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { lectureCompleted, type PlaybackUpdate } from '@ma3afer/shared';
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
import type { Prisma } from '../generated/prisma/client';
import {
  accessExpiry,
  activeViewLimit,
  lectureGrants,
} from '../ledger/entitlements';
import { requireVerifiedPhone } from '../phone-verification/require-verified-phone';
import { PrismaService } from '../prisma/prisma.service';
import { studyAccess, type StudyPath } from './quiz-gate';
import { publishedLecture } from './published-lecture';
import { quizTimedOut, quizResult, resultSelect } from './quiz-result';
import {
  PLAYBACK_LEASE_MS,
  recordViewing,
  watchedPercent,
  consumedViews,
  viewAllowance,
} from './video-progress';

type PlaybackPath = StudyPath & { itemId: string; deviceId: string | null };

function studyVideo(studentId: string) {
  return {
    id: true,
    status: true,
    drmReady: true,
    durationSeconds: true,
    progress: {
      where: { studentId },
      select: { segments: true, pendingSegments: true, viewCount: true },
    },
    bunnyLibraryId: true,
    bunnyVideoId: true,
  } satisfies Prisma.VideoSelect;
}

function quizStatus(
  attempt: Prisma.QuizAttemptGetPayload<{ select: typeof resultSelect }>,
  now: Date,
) {
  if (attempt.passed !== null) return { quizResult: quizResult(attempt) };
  return quizTimedOut(attempt, now)
    ? { quizTimedOut: true }
    : { activeAttemptId: attempt.id };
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
    const { lecture, expiresAt, unlocksLectureId, remainingGate, onlyItemId } =
      await this.prisma.$transaction(
        async (tx) => {
          const record = await tx.lecture.findFirst({
            where: publishedLecture(courseId, lectureId),
            select: {
              ...lectureGrants(studentId, now, courseId),
              isFree: true,
              quizGate: {
                select: { lectureItemId: true, passingScorePercent: true },
              },
              title: true,
              progress: { where: { studentId }, select: { quizPassed: true } },
              items: {
                where: { id: itemId },
                orderBy: { sortOrder: 'asc' },
                select: {
                  id: true,
                  title: true,
                  type: true,
                  video: { select: studyVideo(studentId) },
                  quiz: {
                    select: {
                      attempts: {
                        where: { studentId },
                        orderBy: { number: 'desc' },
                        take: 1,
                        select: resultSelect,
                      },
                    },
                  },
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
          });
          if (!record) throw new NotFoundException('المحاضرة غير متاحة.');
          const access = await studyAccess(
            tx,
            { courseId, lectureId, studentId },
            now,
            {
              expiry: accessExpiry(record),
              isFree: record.isFree,
              gateItemId: record.quizGate?.lectureItemId,
            },
          );
          if (access.onlyItemId)
            record.items = record.items.filter(
              (item) => item.id === access.onlyItemId,
            );
          return { lecture: record, ...access };
        },
        { isolationLevel: 'RepeatableRead' },
      );
    if (!expiresAt || expiresAt <= this.clock.now()) {
      throw new NotFoundException('المحاضرة غير متاحة.');
    }
    // Some READY uploads lack a duration. Reconcile on return, outside the
    // transaction, only for accessible Videos with saved viewing intervals.
    await Promise.all(
      lecture.items.map(async ({ video }) => {
        if (
          !video ||
          video.status !== 'READY' ||
          video.durationSeconds ||
          !video.progress.length
        )
          return;
        const { id, bunnyLibraryId, bunnyVideoId } = video;
        const snapshot = await this.stream
          .getVideoSnapshot({
            libraryId: bunnyLibraryId,
            videoId: bunnyVideoId,
          })
          .catch(() => null);
        if (!snapshot?.durationSeconds) return;
        const { durationSeconds } = video;
        video.durationSeconds = snapshot.durationSeconds;
        await this.prisma.video.updateMany({
          where: { id, bunnyLibraryId, bunnyVideoId, durationSeconds },
          data: { durationSeconds: video.durationSeconds },
        });
      }),
    );
    if (expiresAt <= this.clock.now())
      throw new NotFoundException('المحاضرة غير متاحة.');
    const viewLimit = activeViewLimit(lecture, this.clock.now());
    const items = lecture.items.map(({ attachment, video, quiz, ...item }) => ({
      ...(item.type === 'QUIZ' && {
        quizAvailable: !!quiz,
        ...(unlocksLectureId &&
          lecture.quizGate?.lectureItemId === item.id && {
            unlocksLectureId,
            remainingGate,
            passingScorePercent: lecture.quizGate.passingScorePercent,
          }),
      }),
      ...(quiz?.attempts[0] && quizStatus(quiz.attempts[0], this.clock.now())),
      ...(item.type === 'VIDEO' && {
        ...(!lecture.isFree &&
          viewAllowance(viewLimit, video ? consumedViews(video) : 0)),
        watchedPercent: video ? watchedPercent(video) : 0,
      }),
      ...item,
      pdf:
        item.type === 'ATTACHMENT' &&
        attachment?.status === 'READY' &&
        attachment.mimeType === 'application/pdf'
          ? attachment
          : null,
    }));
    return {
      title: lecture.title,
      items,
      questionsAvailable: !onlyItemId,
      expiresAt,
      quizPassed: lecture.progress[0]?.quizPassed ?? false,
    };
  }

  private async authorize(
    tx: Prisma.TransactionClient,
    { studentId, courseId, lectureId, itemId, deviceId }: PlaybackPath,
  ) {
    // Serialize starts, updates and device removal even before the first lease exists.
    await tx.$executeRaw`SELECT id FROM users WHERE id = ${studentId}::uuid FOR UPDATE`;
    if (
      !deviceId ||
      !(await tx.device.findFirst({
        where: { id: deviceId, userId: studentId, status: 'ACTIVE' },
        select: { id: true },
      }))
    ) {
      throw new ForbiddenException('هذا الجهاز غير مسجّل.');
    }
    const lecture = await tx.lecture.findFirst({
      where: { ...publishedLecture(courseId, lectureId), isFree: false },
      select: {
        ...lectureGrants(studentId, this.clock.now(), courseId),
        items: {
          where: { id: itemId, type: 'VIDEO' },
          select: {
            video: { select: studyVideo(studentId) },
          },
        },
      },
    });
    const expiry = lecture && accessExpiry(lecture);
    const video = lecture?.items[0]?.video;
    if (!lecture || !expiry || !video)
      throw new NotFoundException('الفيديو غير متاح.');
    await studyAccess(
      tx,
      { courseId, lectureId, studentId },
      this.clock.now(),
      { expiry, isFree: false },
    );
    if (video.status !== 'READY' || !video.drmReady) {
      throw new ConflictException('الفيديو غير جاهز للمشاهدة بعد.');
    }

    const verifiedPhone = await requireVerifiedPhone(tx, studentId);
    const now = this.clock.now().getTime();
    // Bound both the lease and the signed navigation URL to 30 seconds.
    const deadline = Math.min(
      expiry.getTime(),
      now + PLAYBACK_LEASE_MS,
      now + this.streamConfig.playbackTtlSeconds * 1000,
    );
    const expiresAt = new Date(Math.floor(deadline / 1000) * 1000);
    if (expiresAt.getTime() <= now)
      throw new NotFoundException('المحاضرة غير متاحة.');
    return {
      viewLimit: activeViewLimit(lecture, new Date(now)),
      video,
      deviceId,
      now,
      expiresAt,
      verifiedPhone,
      validForMs: expiresAt.getTime() - now,
    };
  }

  async playback(path: PlaybackPath, signal: AbortSignal) {
    const started = await this.startPlayback(path, signal);
    if (started) return started;

    // A direct start can bypass the study page. Refresh missing metadata
    // outside the Student lock and recheck access before replacing a lease.
    await this.read(path, path.itemId);
    const retried = await this.startPlayback(path, signal);
    if (!retried)
      throw new ConflictException('لم تتوفر مدة الفيديو بعد. حاول لاحقًا.');
    return retried;
  }

  private startPlayback(path: PlaybackPath, signal: AbortSignal) {
    return this.prisma.$transaction(async (tx) => {
      const {
        video,
        viewLimit,
        deviceId,
        now,
        expiresAt,
        verifiedPhone,
        validForMs,
      } = await this.authorize(tx, path);
      if (signal.aborted) throw new ConflictException('أُلغي طلب المشاهدة.');
      if (!video.durationSeconds && video.progress.length) return null;
      // Check before replacing a lease so the last viewing can still finish.
      const viewCount = consumedViews(video);
      const allowance = viewAllowance(viewLimit, viewCount);
      if (!allowance.remainingViews)
        throw new ForbiddenException({
          statusCode: 403,
          code: 'VIEW_LIMIT_REACHED',
          message: 'استنفدت المشاهدات المتاحة لهذا الفيديو.',
          ...allowance,
        });
      const session = {
        id: randomUUID(),
        counted: false,
        creditFrom: new Date(now),
        deviceId,
        videoId: video.id,
        expiresAt,
      };
      const { studentId } = path;
      if (viewCount > (video.progress[0]?.viewCount ?? 0)) {
        // Settle a late duration before replacing the previous viewing.
        await tx.videoProgress.update({
          where: { studentId_videoId: { studentId, videoId: video.id } },
          data: { viewCount, pendingSegments: [] },
        });
      }
      await tx.playbackSession.upsert({
        where: { studentId },
        create: { studentId, ...session },
        update: session,
      });
      if (signal.aborted) throw new ConflictException('أُلغي طلب المشاهدة.');
      return {
        ...this.stream.createPlaybackAuthorization({
          libraryId: video.bunnyLibraryId,
          videoId: video.bunnyVideoId,
          expiresAt,
        }),
        sessionId: session.id,
        ...allowance,
        watchedPercent: watchedPercent(video),
        verifiedPhone,
        validForMs,
      };
    });
  }

  updatePlayback(path: PlaybackPath, update: PlaybackUpdate) {
    return this.prisma.$transaction(async (tx) => {
      const {
        video,
        viewLimit,
        deviceId,
        now,
        expiresAt,
        verifiedPhone,
        validForMs,
      } = await this.authorize(tx, path);
      const where = {
        studentId: path.studentId,
        id: update.sessionId,
        deviceId,
        videoId: video.id,
        expiresAt: { gt: new Date(now) },
      };
      const session = await tx.playbackSession.findFirst({ where });
      if (!session)
        throw new ConflictException({
          statusCode: 409,
          code: 'PLAYBACK_INACTIVE',
          message: 'انتهت جلسة المشاهدة أو بدأ التشغيل في مكان آخر.',
        });
      const progress = recordViewing(
        video,
        update.segments ?? [],
        session,
        now,
      );
      if (progress.changed) {
        const key = { studentId: path.studentId, videoId: video.id };
        const { segments, pendingSegments, viewCount } = progress;
        const data = { segments, pendingSegments, viewCount };
        await tx.videoProgress.upsert({
          where: { studentId_videoId: key },
          create: { ...key, ...data },
          update: data,
        });
      }
      if (update.stop)
        await tx.playbackSession.delete({ where: { id: session.id } });
      else
        await tx.playbackSession.update({
          where: { id: session.id },
          data: {
            expiresAt,
            creditFrom: progress.creditFrom,
            counted: progress.counted,
          },
        });
      return {
        verifiedPhone,
        ...viewAllowance(viewLimit, progress.viewCount),
        watchedPercent: progress.watchedPercent,
        validForMs: update.stop ? 0 : validForMs,
      };
    });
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
      quizPassed: lecture.quizPassed,
      questionsAvailable: lecture.questionsAvailable,
      completed: lectureCompleted(lecture.items),
      expiresAt: lecture.expiresAt.toISOString(),
      items: lecture.items.map(({ pdf, ...item }) => ({
        ...item,
        ...(pdf && { fileName: pdf.fileName }),
      })),
    };
  }
}
