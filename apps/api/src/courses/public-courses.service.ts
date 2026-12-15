import { Injectable, NotFoundException } from '@nestjs/common';
import {
  COURSE_ERROR_CODES,
  COURSE_OUTLINE_ERROR_CODES,
  type PublicCourseDetailResponse,
  type PublicCourseLectureDetailResponse,
} from '@ma3afer/shared';
import { CourseStatus } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  PUBLIC_COURSE_DETAIL_INCLUDE,
  PUBLIC_COURSE_LECTURE_WITH_SECTION_INCLUDE,
  toPublicCourseDetail,
  toPublicCourseLectureDetail,
} from './courses.mapper';

@Injectable()
export class PublicCoursesService {
  constructor(private readonly prisma: PrismaService) {}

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
}
