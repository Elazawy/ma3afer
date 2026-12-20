import { DEFAULT_VIEW_LIMIT } from '@ma3afer/shared';
import type {
  AdminCourseDetail,
  AdminCourseFilterStatus,
  AdminCourseSummary,
  CourseLecture,
  CourseLectureItem,
  CourseSection,
  CoursePackage,
  LectureAttachment,
  LectureQuizDetail,
  LectureQuizSummary,
  LectureVideo,
  PermittedSubjectOfferingItem,
  PublicCourseDetailResponse,
  PublicCourseLecture,
  PublicCourseLectureDetailResponse,
  PublicCourseLectureItem,
  PublicCourseSection,
  QuizImageAllowedMimeType,
  QuizImageAsset,
  QuizImageUploadSummary,
  QuizOption,
  QuizQuestion,
  TeacherCourse,
} from '@ma3afer/shared';
import type { BunnyStorageAccessAuthorization } from '../bunny-storage/bunny-storage.client';
import {
  AttachmentStatus,
  VideoStatus,
  type Prisma,
} from '../generated/prisma/client';
import type { CoursesDbClient } from './courses-db.helpers';

export const PERMITTED_SUBJECT_OFFERING_INCLUDE = {
  subject: true,
  grade: true,
  track: true,
} satisfies Prisma.SubjectOfferingInclude;

export const PERMITTED_SUBJECT_OFFERING_ORDER_BY = [
  { grade: { sortOrder: 'asc' } },
  { gradeTrack: { sortOrder: 'asc' } },
  { sortOrder: 'asc' },
  { subject: { sortOrder: 'asc' } },
  { subject: { nameAr: 'asc' } },
] satisfies Prisma.SubjectOfferingOrderByWithRelationInput[];

export const COURSE_INCLUDE = {
  subjectOffering: {
    include: PERMITTED_SUBJECT_OFFERING_INCLUDE,
  },
} satisfies Prisma.CourseInclude;

export const COURSE_LECTURE_ITEM_INCLUDE = {
  video: true,
  attachment: true,
  quiz: {
    include: {
      _count: {
        select: { questions: true },
      },
    },
  },
} satisfies Prisma.LectureItemInclude;

export const COURSE_LECTURE_QUIZ_DETAIL_INCLUDE = {
  video: true,
  attachment: true,
  quiz: {
    include: {
      _count: {
        select: { questions: true },
      },
      questions: {
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        include: {
          image: true,
          options: {
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
            include: {
              image: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.LectureItemInclude;

export const COURSE_LECTURE_INCLUDE = {
  items: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: COURSE_LECTURE_ITEM_INCLUDE,
  },
} satisfies Prisma.LectureInclude;

export const COURSE_SECTION_INCLUDE = {
  lectures: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: COURSE_LECTURE_INCLUDE,
  },
} satisfies Prisma.SectionInclude;

export const COURSE_PACKAGE_SELECT = {
  viewLimit: true,
  accessEndOffsetDays: true,
  id: true,
  name: true,
  pricePiasters: true,
  lectures: {
    select: { lectureId: true },
    orderBy: [
      { lecture: { section: { sortOrder: 'asc' } } },
      { lecture: { sortOrder: 'asc' } },
    ],
  },
} satisfies Prisma.PackageSelect;

export const COURSE_PACKAGES = {
  select: COURSE_PACKAGE_SELECT,
  orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
} satisfies Prisma.PackageFindManyArgs;

export function toCoursePackage(
  record: Prisma.PackageGetPayload<{ select: typeof COURSE_PACKAGE_SELECT }>,
): CoursePackage {
  const { lectures, viewLimit, accessEndOffsetDays, ...details } = record;
  return {
    ...details,
    ...(viewLimit !== DEFAULT_VIEW_LIMIT && { viewLimit }),
    ...(accessEndOffsetDays && { accessEndOffsetDays }),
    lectureIds: lectures.map(({ lectureId }) => lectureId),
  };
}

export const COURSE_DETAIL_INCLUDE = {
  ...COURSE_INCLUDE,
  sections: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: COURSE_SECTION_INCLUDE,
  },
} satisfies Prisma.CourseInclude;

export const ADMIN_COURSE_USER_SELECT = {
  id: true,
  email: true,
  displayName: true,
} as const satisfies Prisma.UserSelect;

export const ADMIN_COURSE_TEACHER_SELECT = {
  ...ADMIN_COURSE_USER_SELECT,
  avatarUrl: true,
} as const satisfies Prisma.UserSelect;

export const ADMIN_COURSE_LIST_INCLUDE = {
  ...COURSE_INCLUDE,
  teacher: { select: ADMIN_COURSE_TEACHER_SELECT },
  sections: {
    select: {
      lectures: {
        select: { isPublished: true },
      },
    },
  },
} satisfies Prisma.CourseInclude;

export const ADMIN_COURSE_DETAIL_INCLUDE = {
  ...COURSE_DETAIL_INCLUDE,
  teacher: { select: ADMIN_COURSE_TEACHER_SELECT },
  reviewedBy: { select: ADMIN_COURSE_USER_SELECT },
  adminApprovedBy: { select: ADMIN_COURSE_USER_SELECT },
  unpublishedBy: { select: ADMIN_COURSE_USER_SELECT },
} satisfies Prisma.CourseInclude;

export const PUBLIC_COURSE_TEACHER_SELECT = {
  role: true,
  teacherApplication: { select: { status: true } },
  id: true,
  displayName: true,
  avatarUrl: true,
} as const satisfies Prisma.UserSelect;

export const PUBLIC_COURSE_LECTURE_INCLUDE = {
  items: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      type: true,
      title: true,
      sortOrder: true,
      video: {
        select: {
          status: true,
          durationSeconds: true,
        },
      },
      attachment: {
        select: {
          status: true,
        },
      },
      quiz: {
        select: {
          timeLimitMinutes: true,
          _count: {
            select: { questions: true },
          },
        },
      },
    },
  },
} satisfies Prisma.LectureInclude;

export const PUBLIC_COURSE_DETAIL_INCLUDE = {
  packages: COURSE_PACKAGES,
  ...COURSE_INCLUDE,
  teacher: { select: PUBLIC_COURSE_TEACHER_SELECT },
  sections: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: {
      lectures: {
        where: { isPublished: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        include: PUBLIC_COURSE_LECTURE_INCLUDE,
      },
    },
  },
} satisfies Prisma.CourseInclude;

export const PUBLIC_COURSE_LECTURE_WITH_SECTION_INCLUDE = {
  ...PUBLIC_COURSE_LECTURE_INCLUDE,
  section: {
    select: {
      id: true,
      title: true,
      sortOrder: true,
    },
  },
} satisfies Prisma.LectureInclude;

export type PermittedSubjectOfferingRecord = Prisma.SubjectOfferingGetPayload<{
  include: typeof PERMITTED_SUBJECT_OFFERING_INCLUDE;
}>;

export type CourseRecord = Prisma.CourseGetPayload<{
  include: typeof COURSE_INCLUDE;
}>;

export type LectureVideoRecord = Prisma.VideoGetPayload<Record<string, never>>;

export type LectureAttachmentRecord = Prisma.AttachmentGetPayload<
  Record<string, never>
>;

export type LectureQuizSummaryRecord = Prisma.QuizGetPayload<{
  include: {
    _count: {
      select: { questions: true };
    };
  };
}>;

export type QuizImageRecord = Prisma.QuizImageGetPayload<Record<string, never>>;

export type LectureQuizDetailRecord = Prisma.QuizGetPayload<{
  include: {
    _count: {
      select: { questions: true };
    };
    questions: {
      include: {
        image: true;
        options: {
          include: {
            image: true;
          };
        };
      };
    };
  };
}>;

export type QuizQuestionRecord = LectureQuizDetailRecord['questions'][number];
export type QuizOptionRecord = QuizQuestionRecord['options'][number];

export type CourseLectureItemRecord = Prisma.LectureItemGetPayload<{
  include: typeof COURSE_LECTURE_ITEM_INCLUDE;
}>;

export type CourseLectureQuizDetailItemRecord = Prisma.LectureItemGetPayload<{
  include: typeof COURSE_LECTURE_QUIZ_DETAIL_INCLUDE;
}>;

export type CourseLectureRecord = Prisma.LectureGetPayload<{
  include: typeof COURSE_LECTURE_INCLUDE;
}>;

export type CourseSectionRecord = Prisma.SectionGetPayload<{
  include: typeof COURSE_SECTION_INCLUDE;
}>;

export type CourseDetailRecord = Prisma.CourseGetPayload<{
  include: typeof COURSE_DETAIL_INCLUDE;
}>;

export type AdminCourseListRecord = Prisma.CourseGetPayload<{
  include: typeof ADMIN_COURSE_LIST_INCLUDE;
}>;

export type AdminCourseDetailRecord = Prisma.CourseGetPayload<{
  include: typeof ADMIN_COURSE_DETAIL_INCLUDE;
}>;

export type PublicCourseDetailRecord = Prisma.CourseGetPayload<{
  include: typeof PUBLIC_COURSE_DETAIL_INCLUDE;
}>;

export type PublicCourseLectureRecord = Prisma.LectureGetPayload<{
  include: typeof PUBLIC_COURSE_LECTURE_INCLUDE;
}>;

export type PublicCourseLectureWithSectionRecord = Prisma.LectureGetPayload<{
  include: typeof PUBLIC_COURSE_LECTURE_WITH_SECTION_INCLUDE;
}>;

export function toPermittedSubjectOfferingItem(
  record: PermittedSubjectOfferingRecord,
): PermittedSubjectOfferingItem {
  return {
    id: record.id,
    subjectId: record.subjectId,
    gradeId: record.gradeId,
    trackId: record.trackId,
    subject: {
      id: record.subject.id,
      slug: record.subject.slug,
      nameAr: record.subject.nameAr,
      sortOrder: record.subject.sortOrder,
    },
    grade: {
      id: record.grade.id,
      slug: record.grade.slug,
      nameAr: record.grade.nameAr,
      sortOrder: record.grade.sortOrder,
    },
    track: {
      id: record.track.id,
      slug: record.track.slug,
      nameAr: record.track.nameAr,
      system: record.track.system,
      sortOrder: record.track.sortOrder,
    },
  };
}

function toCourseModerationMetadata(record: CourseRecord) {
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    academicYear: record.academicYear,
    subjectOfferingId: record.subjectOfferingId,
    subjectOffering: toPermittedSubjectOfferingItem(record.subjectOffering),
    submittedAt: record.submittedAt ? record.submittedAt.toISOString() : null,
    reviewedAt: record.reviewedAt ? record.reviewedAt.toISOString() : null,
    rejectionReason: record.rejectionReason,
    adminApprovedAt: record.adminApprovedAt
      ? record.adminApprovedAt.toISOString()
      : null,
    publishedAt: record.publishedAt ? record.publishedAt.toISOString() : null,
    unpublishedAt: record.unpublishedAt
      ? record.unpublishedAt.toISOString()
      : null,
    unpublishedByRole: record.unpublishedByRole,
    unpublishReason: record.unpublishReason,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toTeacherCourse(record: CourseRecord): TeacherCourse {
  return {
    ...toCourseModerationMetadata(record),
    status: record.status,
  };
}

function summarizeSectionLectures(
  sections: ReadonlyArray<{
    lectures: ReadonlyArray<{ isPublished: boolean }>;
  }>,
): {
  sectionsCount: number;
  lecturesCount: number;
  unpublishedLecturesCount: number;
} {
  let lecturesCount = 0;
  let unpublishedLecturesCount = 0;
  for (const section of sections) {
    for (const lecture of section.lectures) {
      lecturesCount += 1;
      if (!lecture.isPublished) {
        unpublishedLecturesCount += 1;
      }
    }
  }
  return {
    sectionsCount: sections.length,
    lecturesCount,
    unpublishedLecturesCount,
  };
}

export function toAdminCourseSummary(
  record: AdminCourseListRecord,
  teacherApprovedCoursesCount: number,
): AdminCourseSummary {
  return {
    ...toCourseModerationMetadata(record),
    status: record.status as AdminCourseFilterStatus,
    teacher: record.teacher,
    teacherApprovedCoursesCount,
    ...summarizeSectionLectures(record.sections),
  };
}

export function toAdminCourseDetail(
  record: AdminCourseDetailRecord,
  teacherApprovedCoursesCount: number,
): AdminCourseDetail {
  return {
    ...toCourseModerationMetadata(record),
    status: record.status as AdminCourseFilterStatus,
    teacher: record.teacher,
    teacherApprovedCoursesCount,
    ...summarizeSectionLectures(record.sections),
    reviewedBy: record.reviewedBy,
    adminApprovedBy: record.adminApprovedBy,
    unpublishedBy: record.unpublishedBy,
    sections: record.sections.map(toCourseSection),
  };
}

export function toLectureVideo(record: LectureVideoRecord): LectureVideo {
  return {
    id: record.id,
    status: record.status,
    drmReady: record.drmReady,
    encodeProgress: record.encodeProgress,
    durationSeconds: record.durationSeconds,
    fileName: record.fileName,
    mimeType: record.mimeType,
    fileSizeBytes:
      record.fileSizeBytes === null ? null : Number(record.fileSizeBytes),
    failureReason: record.failureReason,
    uploadedAt: record.uploadedAt ? record.uploadedAt.toISOString() : null,
    readyAt: record.readyAt ? record.readyAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toLectureAttachment(
  record: LectureAttachmentRecord,
): LectureAttachment {
  return {
    id: record.id,
    status: record.status,
    fileName: record.fileName,
    mimeType: record.mimeType as LectureAttachment['mimeType'],
    fileSizeBytes: record.fileSizeBytes,
    // Old rows may contain localized or caller-provided text. Never expose it as UI copy.
    failureCode:
      record.status !== 'FAILED'
        ? null
        : record.failureReason === 'ATTACHMENT_FILE_TOO_LARGE' ||
            record.failureReason === 'ATTACHMENT_INVALID_UPLOADED_FILE'
          ? record.failureReason
          : 'ATTACHMENT_UPLOAD_FAILED',
    uploadedAt: record.uploadedAt ? record.uploadedAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toLectureQuizSummary(
  record: LectureQuizSummaryRecord,
): LectureQuizSummary {
  return {
    id: record.id,
    passingScorePercent: record.passingScorePercent,
    timeLimitMinutes: record.timeLimitMinutes,
    shuffleQuestions: record.shuffleQuestions,
    shuffleOptions: record.shuffleOptions,
    questionCount: record._count.questions,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toQuizImageUploadSummary(
  record: QuizImageRecord,
): QuizImageUploadSummary {
  return {
    id: record.id,
    status: record.status,
    fileName: record.fileName,
    mimeType: record.mimeType as QuizImageAllowedMimeType,
    fileSizeBytes: record.fileSizeBytes,
    uploadedAt: record.uploadedAt ? record.uploadedAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toQuizImageAsset(
  record: QuizImageRecord,
  access: BunnyStorageAccessAuthorization,
): QuizImageAsset {
  return {
    id: record.id,
    fileName: record.fileName,
    mimeType: record.mimeType as QuizImageAllowedMimeType,
    fileSizeBytes: record.fileSizeBytes,
    url: access.url,
    urlExpiresAt: access.expiresAt,
    uploadedAt: (record.uploadedAt ?? record.updatedAt).toISOString(),
  };
}

export function toQuizOption(
  record: QuizOptionRecord,
  signImageAccess: (storageKey: string) => BunnyStorageAccessAuthorization,
): QuizOption {
  return {
    id: record.id,
    text: record.text,
    image: record.image
      ? toQuizImageAsset(record.image, signImageAccess(record.image.storageKey))
      : null,
    isCorrect: record.isCorrect,
    sortOrder: record.sortOrder,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toQuizQuestion(
  record: QuizQuestionRecord,
  signImageAccess: (storageKey: string) => BunnyStorageAccessAuthorization,
): QuizQuestion {
  return {
    id: record.id,
    type: record.type,
    prompt: record.prompt,
    image: record.image
      ? toQuizImageAsset(record.image, signImageAccess(record.image.storageKey))
      : null,
    sortOrder: record.sortOrder,
    options: record.options.map((option) =>
      toQuizOption(option, signImageAccess),
    ),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toLectureQuizDetail(
  record: LectureQuizDetailRecord,
  signImageAccess: (storageKey: string) => BunnyStorageAccessAuthorization,
): LectureQuizDetail {
  const signedCache = new Map<string, BunnyStorageAccessAuthorization>();
  const memoizedSign = (
    storageKey: string,
  ): BunnyStorageAccessAuthorization => {
    const cached = signedCache.get(storageKey);
    if (cached) {
      return cached;
    }
    const fresh = signImageAccess(storageKey);
    signedCache.set(storageKey, fresh);
    return fresh;
  };

  return {
    ...toLectureQuizSummary(record),
    questions: record.questions.map((question) =>
      toQuizQuestion(question, memoizedSign),
    ),
  };
}

export function toCourseLectureItem(
  record: CourseLectureItemRecord,
): CourseLectureItem {
  return {
    id: record.id,
    lectureId: record.lectureId,
    type: record.type,
    title: record.title,
    sortOrder: record.sortOrder,
    video: record.video ? toLectureVideo(record.video) : null,
    attachment: record.attachment
      ? toLectureAttachment(record.attachment)
      : null,
    quiz: record.quiz ? toLectureQuizSummary(record.quiz) : null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toCourseLecture(record: CourseLectureRecord): CourseLecture {
  const gate = record.items.find(
    (item) => item.quiz?.gateLectureId === record.id,
  );
  return {
    ...(gate && { quizGateItemId: gate.id }),
    id: record.id,
    sectionId: record.sectionId,
    title: record.title,
    isFree: record.isFree,
    pricePiasters: record.pricePiasters,
    sortOrder: record.sortOrder,
    isPublished: record.isPublished,
    ...(!record.isFree &&
      record.viewLimit !== DEFAULT_VIEW_LIMIT && {
        viewLimit: record.viewLimit,
      }),
    ...(record.accessEndOffsetDays && {
      accessEndOffsetDays: record.accessEndOffsetDays,
    }),
    unpublishedAt: record.unpublishedAt
      ? record.unpublishedAt.toISOString()
      : null,
    unpublishReason: record.unpublishReason,
    items: record.items.map(toCourseLectureItem),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toPublicCourseLectureItem(
  record: PublicCourseLectureRecord['items'][number],
): PublicCourseLectureItem {
  return {
    id: record.id,
    type: record.type,
    title: record.title,
    sortOrder: record.sortOrder,
    video: record.video
      ? {
          durationSeconds: record.video.durationSeconds,
          isReady: record.video.status === VideoStatus.READY,
        }
      : null,
    attachment: record.attachment
      ? {
          isReady: record.attachment.status === AttachmentStatus.READY,
        }
      : null,
    quiz: record.quiz
      ? {
          questionCount: record.quiz._count.questions,
          timeLimitMinutes: record.quiz.timeLimitMinutes,
        }
      : null,
  };
}

export function toPublicCourseLecture(
  record: PublicCourseLectureRecord,
): PublicCourseLecture {
  return {
    id: record.id,
    sectionId: record.sectionId,
    title: record.title,
    isFree: record.isFree,
    pricePiasters: record.pricePiasters,
    sortOrder: record.sortOrder,
    ...(record.accessEndOffsetDays && {
      accessEndOffsetDays: record.accessEndOffsetDays,
    }),
    items: record.isFree ? record.items.map(toPublicCourseLectureItem) : [],
  };
}

export function toPublicCourseSection(
  record: PublicCourseDetailRecord['sections'][number],
): PublicCourseSection {
  return {
    id: record.id,
    title: record.title,
    sortOrder: record.sortOrder,
    lectures: record.lectures.map(toPublicCourseLecture),
  };
}

export function toPublicCourseDetail(
  record: PublicCourseDetailRecord,
): PublicCourseDetailResponse {
  const visibleIds = new Set(
    record.sections.flatMap((section) =>
      section.lectures.map((lecture) => lecture.id),
    ),
  );
  const packages = record.packages
    .map(toCoursePackage)
    .map((pkg) => ({
      ...pkg,
      lectureIds: pkg.lectureIds.filter((id) => visibleIds.has(id)),
    }))
    .filter((pkg) => pkg.lectureIds.length > 0);
  return {
    packages,
    course: {
      id: record.id,
      title: record.title,
      description: record.description,
      academicYear: record.academicYear,
      publishedAt: record.publishedAt ? record.publishedAt.toISOString() : null,
      subjectOffering: toPermittedSubjectOfferingItem(record.subjectOffering),
      teacher: {
        id: record.teacher.id,
        displayName: record.teacher.displayName,
        avatarUrl: record.teacher.avatarUrl,
        hasPublicProfile:
          record.teacher.role === 'TEACHER' &&
          record.teacher.teacherApplication?.status === 'APPROVED',
      },
    },
    sections: record.sections.map(toPublicCourseSection),
  };
}

export function toPublicCourseLectureDetail(
  courseId: string,
  record: PublicCourseLectureWithSectionRecord,
): PublicCourseLectureDetailResponse {
  return {
    courseId,
    section: record.section,
    lecture: toPublicCourseLecture(record),
  };
}

export function toCourseSection(record: CourseSectionRecord): CourseSection {
  return {
    id: record.id,
    courseId: record.courseId,
    title: record.title,
    sortOrder: record.sortOrder,
    lectures: record.lectures.map(toCourseLecture),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

/**
 * Loads the ordered Sections and nested ordered Lectures for a Course.
 */
export async function loadOrderedCourseSections(
  db: CoursesDbClient,
  courseId: string,
): Promise<CourseSection[]> {
  const sections = await db.section.findMany({
    where: { courseId },
    include: COURSE_SECTION_INCLUDE,
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  return sections.map(toCourseSection);
}
