import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DEFAULT_VIDEO_FAILURE_REASON_AR,
  LECTURE_VIDEO_ERROR_CODES,
  createLectureVideoItemInputSchema,
  reorderLectureItemsInputSchema,
  reportLectureVideoUploadFailureInputSchema,
  retryLectureVideoUploadInputSchema,
  type BunnyDirectUploadAuthorization,
  type BunnyStreamWebhookPayload,
  type BunnyStreamWebhookResponse,
  type CourseLectureItem,
  type CourseOutlineResponse,
  type LectureItemMutationResponse,
  type LectureVideoUploadResponse,
  type LectureVideoViewCount,
  type TeacherVideoPlaybackResponse,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import {
  BUNNY_STREAM_CLIENT,
  type BunnyStreamClient,
} from '../bunny-stream/bunny-stream.client';
import {
  BUNNY_STREAM_CONFIG,
  type BunnyStreamConfig,
} from '../bunny-stream/bunny-stream.config';
import { parseWithZod } from '../common/zod-validation';
import {
  LectureItemType,
  Prisma,
  VideoStatus,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertOwnedLectureHierarchy,
  isPrismaUniqueViolation,
  lockOwnedCourseForUpdate,
  lockOwnedDraftLectureHierarchy,
  type CoursesDbClient,
} from './courses-db.helpers';
import {
  COURSE_LECTURE_ITEM_INCLUDE,
  loadOrderedCourseSections,
  toCourseLectureItem,
  type CourseLectureItemRecord,
} from './courses.mapper';
import {
  applyTwoPhaseSortOrder,
  validateReorderPermutation,
} from './reorder.helpers';
import { consumedViews } from './video-progress';
import {
  mergeWebhookAndSnapshot,
  reconcileVideoState,
} from './video-state-reconciliation';

@Injectable()
export class TeacherLectureVideosService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
    @Inject(BUNNY_STREAM_CLIENT)
    private readonly bunnyStream: BunnyStreamClient,
    @Inject(BUNNY_STREAM_CONFIG)
    private readonly bunnyConfig: BunnyStreamConfig,
  ) {}

  async listViewCounts(
    teacherId: string,
    courseId: string,
    lectureId: string,
  ): Promise<LectureVideoViewCount[]> {
    const lecture = await this.prisma.lecture.findFirst({
      where: { id: lectureId, section: { courseId, course: { teacherId } } },
      select: {
        items: {
          where: { type: LectureItemType.VIDEO },
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            title: true,
            video: {
              select: {
                durationSeconds: true,
                progress: {
                  select: { viewCount: true, pendingSegments: true },
                },
              },
            },
          },
        },
      },
    });
    if (!lecture) throw new NotFoundException('المحاضرة غير موجودة.');
    return lecture.items.map(({ id, title, video }) => ({
      id,
      title,
      viewCount: video ? consumedViews(video) : 0,
    }));
  }

  private buildUploadExpiry(now: Date): Date {
    return new Date(now.getTime() + this.bunnyConfig.uploadTtlSeconds * 1000);
  }

  private buildPlaybackExpiry(now: Date): Date {
    return new Date(now.getTime() + this.bunnyConfig.playbackTtlSeconds * 1000);
  }

  private issueUploadAuth(
    libraryId: string,
    videoId: string,
    now: Date,
  ): BunnyDirectUploadAuthorization {
    return this.bunnyStream.createDirectUploadAuthorization({
      libraryId,
      videoId,
      expiresAt: this.buildUploadExpiry(now),
    });
  }

  private async lockVideoRowForItemUpdate(
    tx: Prisma.TransactionClient,
    itemId: string,
  ): Promise<void> {
    await tx.$executeRaw`SELECT id FROM videos WHERE lecture_item_id = ${itemId}::uuid FOR UPDATE`;
  }

  private assertRetryAllowed(status: VideoStatus): void {
    if (status === VideoStatus.PROCESSING || status === VideoStatus.READY) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        code: LECTURE_VIDEO_ERROR_CODES.VIDEO_RETRY_NOT_ALLOWED,
        message:
          'لا يمكن إعادة رفع الفيديو أثناء المعالجة أو بعد جاهزيته للتشغيل.',
      });
    }
  }

  private async findOwnedVideoItem(
    db: CoursesDbClient,
    lectureId: string,
    itemId: string,
  ): Promise<
    CourseLectureItemRecord & {
      video: NonNullable<CourseLectureItemRecord['video']>;
    }
  > {
    const item = await db.lectureItem.findFirst({
      where: {
        id: itemId,
        lectureId,
        type: LectureItemType.VIDEO,
      },
      include: COURSE_LECTURE_ITEM_INCLUDE,
    });

    if (!item || !item.video) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: LECTURE_VIDEO_ERROR_CODES.LECTURE_ITEM_NOT_FOUND,
        message: 'عنصر الفيديو المطلوب غير موجود في هذه المحاضرة.',
      });
    }

    return item as CourseLectureItemRecord & {
      video: NonNullable<CourseLectureItemRecord['video']>;
    };
  }

  private async buildUploadResponseForExistingItem(
    db: CoursesDbClient,
    courseId: string,
    itemRecord: CourseLectureItemRecord & {
      video: NonNullable<CourseLectureItemRecord['video']>;
    },
    now: Date,
  ): Promise<LectureVideoUploadResponse> {
    if (itemRecord.video.status !== VideoStatus.UPLOADING) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        code: LECTURE_VIDEO_ERROR_CODES.VIDEO_RETRY_NOT_ALLOWED,
        message:
          'تم إكمال محاولة الرفع هذه مسبقاً ولا يمكن إعادة استخدام تصريح الرفع نفسه.',
      });
    }
    const sections = await loadOrderedCourseSections(db, courseId);
    const upload = this.issueUploadAuth(
      itemRecord.video.bunnyLibraryId,
      itemRecord.video.bunnyVideoId,
      now,
    );
    return {
      item: toCourseLectureItem(itemRecord),
      upload,
      sections,
    };
  }

  /**
   * Creates a new ordered Video Lecture Item (`UPLOADING`) in an owned `DRAFT`
   * Course and returns scoped Bunny Stream direct TUS upload credentials.
   * Reusing `clientUploadId` for the same Lecture is idempotent and never creates
   * duplicate Lecture Items.
   */
  async createVideoItem(
    teacherId: string,
    courseId: string,
    sectionId: string,
    lectureId: string,
    rawBody: unknown,
  ): Promise<LectureVideoUploadResponse> {
    const input = parseWithZod(createLectureVideoItemInputSchema, rawBody);
    const now = this.clock.now();

    await assertOwnedLectureHierarchy(this.prisma, {
      teacherId,
      courseId,
      sectionId,
      lectureId,
      requireDraft: true,
    });

    if (input.clientUploadId) {
      const existing = await this.prisma.lectureItem.findUnique({
        where: {
          lectureId_idempotencyKey: {
            lectureId,
            idempotencyKey: input.clientUploadId,
          },
        },
        include: COURSE_LECTURE_ITEM_INCLUDE,
      });
      if (existing?.video) {
        return this.buildUploadResponseForExistingItem(
          this.prisma,
          courseId,
          existing as CourseLectureItemRecord & {
            video: NonNullable<CourseLectureItemRecord['video']>;
          },
          now,
        );
      }
    }

    const remoteVideo = await this.bunnyStream.createVideo({
      title: input.title,
    });

    let createdRecord:
      | (CourseLectureItemRecord & {
          video: NonNullable<CourseLectureItemRecord['video']>;
        })
      | null = null;
    let sectionsResult: LectureVideoUploadResponse['sections'] | null = null;
    let duplicatedByRace = false;

    try {
      const txResult = await this.prisma.$transaction(async (tx) => {
        await lockOwnedDraftLectureHierarchy(
          tx,
          teacherId,
          courseId,
          sectionId,
          lectureId,
        );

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
          if (existing?.video) {
            if (existing.video.status !== VideoStatus.UPLOADING) {
              throw new ConflictException({
                statusCode: 409,
                error: 'Conflict',
                code: LECTURE_VIDEO_ERROR_CODES.VIDEO_RETRY_NOT_ALLOWED,
                message:
                  'تم إكمال محاولة الرفع هذه مسبقاً ولا يمكن إعادة استخدام تصريح الرفع نفسه.',
              });
            }
            const sections = await loadOrderedCourseSections(tx, courseId);
            return {
              item: existing as CourseLectureItemRecord & {
                video: NonNullable<CourseLectureItemRecord['video']>;
              },
              sections,
              reusedExisting: true,
            };
          }
        }

        const lastItem = await tx.lectureItem.findFirst({
          where: { lectureId },
          orderBy: { sortOrder: 'desc' },
          select: { sortOrder: true },
        });
        const nextSortOrder = (lastItem?.sortOrder ?? 0) + 1;

        const created = await tx.lectureItem.create({
          data: {
            lectureId,
            type: LectureItemType.VIDEO,
            title: input.title,
            sortOrder: nextSortOrder,
            idempotencyKey: input.clientUploadId ?? null,
            createdAt: now,
            updatedAt: now,
            video: {
              create: {
                bunnyLibraryId: remoteVideo.libraryId,
                bunnyVideoId: remoteVideo.videoId,
                status: VideoStatus.UPLOADING,
                drmReady: false,
                encodeProgress: 0,
                fileName: input.fileName ?? null,
                mimeType: input.mimeType ?? null,
                fileSizeBytes:
                  input.fileSizeBytes !== undefined
                    ? BigInt(input.fileSizeBytes)
                    : null,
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

        const sections = await loadOrderedCourseSections(tx, courseId);
        return {
          item: created as CourseLectureItemRecord & {
            video: NonNullable<CourseLectureItemRecord['video']>;
          },
          sections,
          reusedExisting: false,
        };
      });

      createdRecord = txResult.item;
      sectionsResult = txResult.sections;
      duplicatedByRace = txResult.reusedExisting;
    } catch (error) {
      await this.bunnyStream.deleteVideo(remoteVideo);
      if (input.clientUploadId && isPrismaUniqueViolation(error)) {
        const winner = await this.prisma.lectureItem.findUnique({
          where: {
            lectureId_idempotencyKey: {
              lectureId,
              idempotencyKey: input.clientUploadId,
            },
          },
          include: COURSE_LECTURE_ITEM_INCLUDE,
        });
        if (winner?.video) {
          return this.buildUploadResponseForExistingItem(
            this.prisma,
            courseId,
            winner as CourseLectureItemRecord & {
              video: NonNullable<CourseLectureItemRecord['video']>;
            },
            now,
          );
        }
      }
      throw error;
    }

    if (duplicatedByRace) {
      await this.bunnyStream.deleteVideo(remoteVideo);
    }

    return {
      item: toCourseLectureItem(createdRecord),
      upload: this.issueUploadAuth(
        createdRecord.video.bunnyLibraryId,
        createdRecord.video.bunnyVideoId,
        now,
      ),
      sections: sectionsResult,
    };
  }

  /**
   * Reconciles an `UPLOADING` Video with Bunny Stream after direct browser TUS
   * upload finishes, preventing a wedge in `PROCESSING` if Bunny has not yet
   * received the upload or already reported failure/completion.
   */
  async completeVideoUpload(
    teacherId: string,
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
  ): Promise<LectureItemMutationResponse> {
    const now = this.clock.now();

    await assertOwnedLectureHierarchy(this.prisma, {
      teacherId,
      courseId,
      sectionId,
      lectureId,
      requireDraft: true,
    });
    const currentItem = await this.findOwnedVideoItem(
      this.prisma,
      lectureId,
      itemId,
    );

    if (currentItem.video.status !== VideoStatus.UPLOADING) {
      const sections = await loadOrderedCourseSections(this.prisma, courseId);
      return {
        item: toCourseLectureItem(currentItem),
        sections,
      };
    }

    const expectedBunnyVideoId = currentItem.video.bunnyVideoId;
    const snapshot = await this.bunnyStream.getVideoSnapshot({
      libraryId: currentItem.video.bunnyLibraryId,
      videoId: expectedBunnyVideoId,
    });

    return this.prisma.$transaction(async (tx) => {
      await lockOwnedDraftLectureHierarchy(
        tx,
        teacherId,
        courseId,
        sectionId,
        lectureId,
      );
      await this.lockVideoRowForItemUpdate(tx, itemId);
      const item = await this.findOwnedVideoItem(tx, lectureId, itemId);

      let updatedItem: CourseLectureItem = toCourseLectureItem(item);
      if (
        item.video.status === VideoStatus.UPLOADING &&
        item.video.bunnyVideoId === expectedBunnyVideoId &&
        snapshot
      ) {
        const reconciliation = reconcileVideoState(item.video, snapshot, now);
        if (reconciliation.changed) {
          const updatedVideo = await tx.video.update({
            where: { id: item.video.id },
            data: {
              ...reconciliation.patch,
              updatedAt: now,
            },
          });
          await tx.course.update({
            where: { id: courseId },
            data: { updatedAt: now },
          });
          updatedItem = toCourseLectureItem({
            ...item,
            video: updatedVideo,
          });
        }
      }

      const sections = await loadOrderedCourseSections(tx, courseId);
      return {
        item: updatedItem,
        sections,
      };
    });
  }

  /**
   * Marks an `UPLOADING` Video as `FAILED` so the Teacher can recover and re-upload.
   */
  async failVideoUpload(
    teacherId: string,
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
    rawBody: unknown,
  ): Promise<LectureItemMutationResponse> {
    const input = parseWithZod(
      reportLectureVideoUploadFailureInputSchema,
      rawBody ?? {},
    );
    const now = this.clock.now();

    return this.prisma.$transaction(async (tx) => {
      await lockOwnedDraftLectureHierarchy(
        tx,
        teacherId,
        courseId,
        sectionId,
        lectureId,
      );
      await this.lockVideoRowForItemUpdate(tx, itemId);
      const item = await this.findOwnedVideoItem(tx, lectureId, itemId);

      let updatedItem: CourseLectureItem = toCourseLectureItem(item);
      if (item.video.status === VideoStatus.UPLOADING) {
        const updatedVideo = await tx.video.update({
          where: { id: item.video.id },
          data: {
            status: VideoStatus.FAILED,
            drmReady: false,
            failureReason: input.reason ?? DEFAULT_VIDEO_FAILURE_REASON_AR,
            updatedAt: now,
          },
        });
        await tx.course.update({
          where: { id: courseId },
          data: { updatedAt: now },
        });
        updatedItem = toCourseLectureItem({
          ...item,
          video: updatedVideo,
        });
      }

      const sections = await loadOrderedCourseSections(tx, courseId);
      return {
        item: updatedItem,
        sections,
      };
    });
  }

  /**
   * Issues fresh Bunny Stream direct upload credentials on the **same** Video
   * Lecture Item when recovering from a `FAILED` or interrupted `UPLOADING` attempt.
   * Never creates a duplicate Lecture Item.
   */
  async retryVideoUpload(
    teacherId: string,
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
    rawBody: unknown,
  ): Promise<LectureVideoUploadResponse> {
    const input = parseWithZod(
      retryLectureVideoUploadInputSchema,
      rawBody ?? {},
    );
    const now = this.clock.now();

    await assertOwnedLectureHierarchy(this.prisma, {
      teacherId,
      courseId,
      sectionId,
      lectureId,
      requireDraft: true,
    });
    const currentItem = await this.findOwnedVideoItem(
      this.prisma,
      lectureId,
      itemId,
    );

    this.assertRetryAllowed(currentItem.video.status);

    if (
      currentItem.video.status === VideoStatus.UPLOADING &&
      input.clientUploadId &&
      (currentItem.video.retryIdempotencyKey === input.clientUploadId ||
        currentItem.idempotencyKey === input.clientUploadId)
    ) {
      return this.buildUploadResponseForExistingItem(
        this.prisma,
        courseId,
        currentItem,
        now,
      );
    }

    const remoteVideo = await this.bunnyStream.createVideo({
      title: currentItem.title,
    });

    let previousRemote: { libraryId: string; videoId: string } | null = null;
    let resultPayload: LectureVideoUploadResponse;

    try {
      const txResult = await this.prisma.$transaction(async (tx) => {
        await lockOwnedDraftLectureHierarchy(
          tx,
          teacherId,
          courseId,
          sectionId,
          lectureId,
        );
        await this.lockVideoRowForItemUpdate(tx, itemId);
        const lockedItem = await this.findOwnedVideoItem(tx, lectureId, itemId);

        this.assertRetryAllowed(lockedItem.video.status);

        if (
          lockedItem.video.status === VideoStatus.UPLOADING &&
          input.clientUploadId &&
          (lockedItem.video.retryIdempotencyKey === input.clientUploadId ||
            lockedItem.idempotencyKey === input.clientUploadId)
        ) {
          const sections = await loadOrderedCourseSections(tx, courseId);
          return {
            item: lockedItem,
            sections,
            reusedExisting: true,
            oldRemote: null,
          };
        }

        const oldRemote = {
          libraryId: lockedItem.video.bunnyLibraryId,
          videoId: lockedItem.video.bunnyVideoId,
        };

        const updatedVideo = await tx.video.update({
          where: { id: lockedItem.video.id },
          data: {
            bunnyLibraryId: remoteVideo.libraryId,
            bunnyVideoId: remoteVideo.videoId,
            status: VideoStatus.UPLOADING,
            drmReady: false,
            encodeProgress: 0,
            durationSeconds: null,
            failureReason: null,
            uploadedAt: null,
            readyAt: null,
            ...(input.fileName !== undefined
              ? { fileName: input.fileName }
              : {}),
            ...(input.mimeType !== undefined
              ? { mimeType: input.mimeType }
              : {}),
            ...(input.fileSizeBytes !== undefined
              ? { fileSizeBytes: BigInt(input.fileSizeBytes) }
              : {}),
            retryIdempotencyKey: input.clientUploadId ?? null,
            updatedAt: now,
          },
        });

        await tx.course.update({
          where: { id: courseId },
          data: { updatedAt: now },
        });

        const sections = await loadOrderedCourseSections(tx, courseId);
        return {
          item: {
            ...lockedItem,
            video: updatedVideo,
          },
          sections,
          reusedExisting: false,
          oldRemote,
        };
      });

      previousRemote = txResult.reusedExisting
        ? remoteVideo
        : txResult.oldRemote;
      resultPayload = {
        item: toCourseLectureItem(txResult.item),
        upload: this.issueUploadAuth(
          txResult.item.video.bunnyLibraryId,
          txResult.item.video.bunnyVideoId,
          now,
        ),
        sections: txResult.sections,
      };
    } catch (error) {
      await this.bunnyStream.deleteVideo(remoteVideo);
      throw error;
    }

    if (
      previousRemote &&
      !(await this.prisma.video.findFirst({
        where: {
          bunnyLibraryId: previousRemote.libraryId,
          bunnyVideoId: previousRemote.videoId,
        },
        select: { id: true },
      }))
    ) {
      await this.bunnyStream.deleteVideo(previousRemote);
    }

    return resultPayload;
  }

  /**
   * Synchronizes the Video's processing and DRM state from Bunny Stream.
   */
  async syncVideoStatus(
    teacherId: string,
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
  ): Promise<LectureItemMutationResponse> {
    const now = this.clock.now();

    await assertOwnedLectureHierarchy(this.prisma, {
      teacherId,
      courseId,
      sectionId,
      lectureId,
      requireDraft: false,
    });
    const currentItem = await this.findOwnedVideoItem(
      this.prisma,
      lectureId,
      itemId,
    );

    if (
      currentItem.video.status === VideoStatus.READY ||
      currentItem.video.status === VideoStatus.FAILED
    ) {
      const sections = await loadOrderedCourseSections(this.prisma, courseId);
      return {
        item: toCourseLectureItem(currentItem),
        sections,
      };
    }

    const expectedBunnyVideoId = currentItem.video.bunnyVideoId;
    const snapshot = await this.bunnyStream.getVideoSnapshot({
      libraryId: currentItem.video.bunnyLibraryId,
      videoId: expectedBunnyVideoId,
    });

    if (!snapshot) {
      const sections = await loadOrderedCourseSections(this.prisma, courseId);
      return {
        item: toCourseLectureItem(currentItem),
        sections,
      };
    }

    return this.prisma.$transaction(async (tx) => {
      await lockOwnedCourseForUpdate(tx, courseId, teacherId);
      await assertOwnedLectureHierarchy(tx, {
        teacherId,
        courseId,
        sectionId,
        lectureId,
        requireDraft: false,
      });
      await this.lockVideoRowForItemUpdate(tx, itemId);
      const lockedItem = await this.findOwnedVideoItem(tx, lectureId, itemId);

      if (lockedItem.video.bunnyVideoId !== expectedBunnyVideoId) {
        const sections = await loadOrderedCourseSections(tx, courseId);
        return {
          item: toCourseLectureItem(lockedItem),
          sections,
        };
      }

      const reconciliation = reconcileVideoState(
        lockedItem.video,
        snapshot,
        now,
      );

      let resultItem = lockedItem;
      if (reconciliation.changed) {
        const updatedVideo = await tx.video.update({
          where: { id: lockedItem.video.id },
          data: {
            ...reconciliation.patch,
            updatedAt: now,
          },
        });
        resultItem = {
          ...lockedItem,
          video: updatedVideo,
        };
      }

      const sections = await loadOrderedCourseSections(tx, courseId);
      return {
        item: toCourseLectureItem(resultItem),
        sections,
      };
    });
  }

  /**
   * Issues a short-lived Bunny Stream signed embed playback authorization
   * for the owning Teacher only when transcoding and DRM preparation are complete.
   */
  async authorizePlayback(
    teacherId: string,
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
  ): Promise<TeacherVideoPlaybackResponse> {
    const now = this.clock.now();

    await assertOwnedLectureHierarchy(this.prisma, {
      teacherId,
      courseId,
      sectionId,
      lectureId,
      requireDraft: false,
    });
    const item = await this.findOwnedVideoItem(this.prisma, lectureId, itemId);

    if (item.video.status !== VideoStatus.READY || !item.video.drmReady) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        code: LECTURE_VIDEO_ERROR_CODES.VIDEO_NOT_READY,
        message:
          'الفيديو غير جاهز للمعاينة بعد. يجب اكتمال المعالجة وتجهيز حماية DRM أولاً.',
      });
    }

    const playback = this.bunnyStream.createPlaybackAuthorization({
      libraryId: item.video.bunnyLibraryId,
      videoId: item.video.bunnyVideoId,
      expiresAt: this.buildPlaybackExpiry(now),
    });

    return {
      itemId: item.id,
      videoId: item.video.id,
      provider: 'BUNNY_STREAM',
      embedUrl: playback.embedUrl,
      expiresAt: playback.expiresAt,
      drmEnabled: playback.drmEnabled,
      durationSeconds: item.video.durationSeconds,
    };
  }

  /**
   * Atomically reorders all Lecture Items inside a Lecture of an owned `DRAFT` Course.
   */
  async reorderItems(
    teacherId: string,
    courseId: string,
    sectionId: string,
    lectureId: string,
    rawBody: unknown,
  ): Promise<CourseOutlineResponse> {
    const input = parseWithZod(reorderLectureItemsInputSchema, rawBody);
    const now = this.clock.now();

    return this.prisma.$transaction(async (tx) => {
      await lockOwnedDraftLectureHierarchy(
        tx,
        teacherId,
        courseId,
        sectionId,
        lectureId,
      );

      const existing = await tx.lectureItem.findMany({
        where: { lectureId },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, sortOrder: true },
      });

      const { changed, maxSortOrder } = validateReorderPermutation(
        existing,
        input.itemIds,
        'قائمة عناصر المحاضرة المرسلة لا تطابق العناصر الحالية.',
      );

      if (changed) {
        await applyTwoPhaseSortOrder(
          input.itemIds,
          maxSortOrder,
          async (id, sortOrder, finalPhase) => {
            await tx.lectureItem.update({
              where: { id },
              data: finalPhase ? { sortOrder, updatedAt: now } : { sortOrder },
            });
          },
        );

        await tx.course.update({
          where: { id: courseId },
          data: { updatedAt: now },
        });
      }

      const sections = await loadOrderedCourseSections(tx, courseId);
      return { sections };
    });
  }

  /**
   * Reconciles a verified Bunny Stream webhook notification with the database
   * idempotently and monotonically, verifying DRM readiness via the Bunny API
   * before transitioning any Video to `READY`.
   */
  async handleBunnyWebhook(
    payload: BunnyStreamWebhookPayload,
  ): Promise<BunnyStreamWebhookResponse> {
    const libraryId = String(payload.VideoLibraryId);
    const videoId = payload.VideoGuid;
    const now = this.clock.now();

    const where = { bunnyLibraryId: libraryId, bunnyVideoId: videoId };
    const references = await this.prisma.video.findMany({
      where,
      select: { status: true },
    });
    const existing = references.find(
      ({ status }) =>
        status === VideoStatus.UPLOADING || status === VideoStatus.PROCESSING,
    );
    if (!existing)
      return {
        received: true,
        applied: false,
        status: references[0]?.status ?? null,
      };

    const needsSnapshot =
      payload.Status !== 5 &&
      payload.Status !== 8 &&
      payload.Status !== 9 &&
      payload.Status !== 10;

    const snapshot = needsSnapshot
      ? await this.bunnyStream.getVideoSnapshot({ libraryId, videoId })
      : null;

    const providerUpdate = mergeWebhookAndSnapshot(
      payload.Status,
      snapshot,
      libraryId,
      videoId,
    );
    if (!providerUpdate) {
      return { received: true, applied: false, status: existing.status };
    }

    return this.prisma.$transaction(async (tx) => {
      // One Bunny upload can now back several independently editable Lecture Items.
      await tx.$executeRaw`SELECT id FROM videos WHERE bunny_video_id = ${videoId} AND bunny_library_id = ${libraryId} ORDER BY id FOR UPDATE`;
      const videos = await tx.video.findMany({ where });
      let status = videos[0]?.status ?? null;
      let applied = false;
      for (const video of videos) {
        const reconciliation = reconcileVideoState(video, providerUpdate, now);
        if (!reconciliation.changed) continue;
        await tx.video.update({
          where: { id: video.id },
          data: { ...reconciliation.patch, updatedAt: now },
        });
        status = reconciliation.patch.status;
        applied = true;
      }
      return { received: true, applied, status };
    });
  }
}
