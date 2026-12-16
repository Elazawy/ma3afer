import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  COURSE_ERROR_CODES,
  COURSE_OUTLINE_ERROR_CODES,
  LECTURE_VIDEO_ERROR_CODES,
  type FreePreviewPlaybackResponse,
  type PublicCourseDetailResponse,
  type PublicCourseResults,
  type PublicCourseQuery,
  type PublicCourseLectureDetailResponse,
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
import {
  CourseStatus,
  LectureItemType,
  VideoStatus,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  PUBLIC_COURSE_DETAIL_INCLUDE,
  PUBLIC_COURSE_LECTURE_WITH_SECTION_INCLUDE,
  toPublicCourseDetail,
  toPublicCourseLectureDetail,
} from './courses.mapper';

@Injectable()
export class PublicCoursesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
    @Inject(BUNNY_STREAM_CLIENT)
    private readonly bunnyStream: BunnyStreamClient,
    @Inject(BUNNY_STREAM_CONFIG)
    private readonly bunnyConfig: BunnyStreamConfig,
  ) {}

  async discoverCourses({
    q,
    ...offering
  }: PublicCourseQuery): Promise<PublicCourseResults> {
    // Prisma's contains uses ILIKE, so escape literal pattern characters.
    const term = q && {
      contains: q.replace(/[\\%_]/g, '\\$&'),
      mode: 'insensitive' as const,
    };
    const name = { select: { nameAr: true } };
    const publicTeacher = {
      role: 'TEACHER',
      teacherApplication: { status: 'APPROVED' },
    } as const;
    const identity = { id: true, displayName: true } as const;
    const directSearch =
      !offering.gradeId && !offering.trackId && !offering.subjectId;
    const [teachers, courses] = await Promise.all([
      term && directSearch
        ? this.prisma.user.findMany({
            where: { ...publicTeacher, displayName: term },
            orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
            select: identity,
          })
        : [],
      this.prisma.course.findMany({
        where: {
          status: CourseStatus.PUBLISHED,
          teacher: publicTeacher,
          subjectOffering: offering,
          ...(term && {
            OR: [
              { title: term },
              { teacher: { displayName: term } },
              { subjectOffering: { subject: { nameAr: term } } },
            ],
          }),
        },
        orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
        select: {
          id: true,
          title: true,
          academicYear: true,
          teacher: { select: identity },
          subjectOffering: {
            select: { grade: name, track: name, subject: name },
          },
        },
      }),
    ]);
    return {
      teachers,
      courses: courses.map(({ subjectOffering, ...course }) => ({
        ...course,
        grade: subjectOffering.grade.nameAr,
        track: subjectOffering.track.nameAr,
        subject: subjectOffering.subject.nameAr,
      })),
    };
  }

  /**
   * Returns a `PUBLISHED` Course alongside its ordered public Sections,
   * published Lectures, and safe public Lecture Item summaries.
   */
  async getPublicCourse(courseId: string): Promise<PublicCourseDetailResponse> {
    const course = await this.prisma.course.findFirst({
      where: {
        id: courseId,
        status: CourseStatus.PUBLISHED,
      },
      include: PUBLIC_COURSE_DETAIL_INCLUDE,
    });

    if (!course) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: COURSE_ERROR_CODES.COURSE_NOT_FOUND,
        message: 'الكورس المطلوب غير متاح أو غير منشور.',
      });
    }

    return toPublicCourseDetail(course);
  }

  /**
   * Returns a published individual Lecture belonging to a `PUBLISHED` Course.
   */
  async getPublicCourseLecture(
    courseId: string,
    lectureId: string,
  ): Promise<PublicCourseLectureDetailResponse> {
    const lecture = await this.prisma.lecture.findFirst({
      where: {
        id: lectureId,
        isPublished: true,
        section: {
          courseId,
          course: {
            status: CourseStatus.PUBLISHED,
          },
        },
      },
      include: PUBLIC_COURSE_LECTURE_WITH_SECTION_INCLUDE,
    });

    if (!lecture) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: COURSE_OUTLINE_ERROR_CODES.LECTURE_NOT_FOUND,
        message: 'المحاضرة المطلوبة غير متاحة أو غير منشورة.',
      });
    }

    return toPublicCourseLectureDetail(courseId, lecture);
  }

  async authorizeFreePreviewPlayback(path: {
    courseId: string;
    lectureId: string;
    itemId: string;
  }): Promise<FreePreviewPlaybackResponse> {
    const { courseId, lectureId, itemId } = path;
    const video = await this.prisma.video.findFirst({
      where: {
        lectureItemId: itemId,
        status: VideoStatus.READY,
        drmReady: true,
        lectureItem: {
          type: LectureItemType.VIDEO,
          lectureId,
          lecture: {
            isFree: true,
            isPublished: true,
            section: { courseId, course: { status: CourseStatus.PUBLISHED } },
          },
        },
      },
      select: { bunnyLibraryId: true, bunnyVideoId: true },
    });

    if (!video) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: LECTURE_VIDEO_ERROR_CODES.LECTURE_ITEM_NOT_FOUND,
        message: 'المعاينة المجانية غير متاحة.',
      });
    }

    return this.bunnyStream.createPlaybackAuthorization({
      libraryId: video.bunnyLibraryId,
      videoId: video.bunnyVideoId,
      expiresAt: new Date(
        this.clock.now().getTime() + this.bunnyConfig.playbackTtlSeconds * 1000,
      ),
    });
  }
}
