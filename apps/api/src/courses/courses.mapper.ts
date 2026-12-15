import type {
  CourseLecture,
  CourseLectureItem,
  CourseSection,
  LectureAttachment,
  LectureQuizDetail,
  LectureQuizSummary,
  LectureVideo,
  PermittedSubjectOfferingItem,
  QuizImageAllowedMimeType,
  QuizImageAsset,
  QuizImageUploadSummary,
  QuizOption,
  QuizQuestion,
  TeacherCourse,
} from '@ma3afer/shared';
import type { BunnyStorageAccessAuthorization } from '../bunny-storage/bunny-storage.client';
import type { Prisma } from '../generated/prisma/client';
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

export const COURSE_DETAIL_INCLUDE = {
  ...COURSE_INCLUDE,
  sections: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: COURSE_SECTION_INCLUDE,
  },
} satisfies Prisma.CourseInclude;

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

export function toTeacherCourse(record: CourseRecord): TeacherCourse {
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    academicYear: record.academicYear,
    status: record.status,
    subjectOfferingId: record.subjectOfferingId,
    subjectOffering: toPermittedSubjectOfferingItem(record.subjectOffering),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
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
  return {
    id: record.id,
    sectionId: record.sectionId,
    title: record.title,
    isFree: record.isFree,
    pricePiasters: record.pricePiasters,
    sortOrder: record.sortOrder,
    items: record.items.map(toCourseLectureItem),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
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
