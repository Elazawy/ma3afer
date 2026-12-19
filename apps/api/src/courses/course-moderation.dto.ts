import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ADMIN_COURSE_FILTER_STATUSES,
  LECTURE_ITEM_TYPES,
  MAX_COURSE_MODERATION_REASON_LENGTH,
  USER_ROLES,
  type AdminCourseActor,
  type AdminCourseCounts,
  type AdminCourseDetail,
  type AdminCourseDetailResponse,
  type AdminCourseFilterStatus,
  type AdminCourseListResponse,
  type AdminCourseSummary,
  type AdminCourseTeacher,
  type AdminUnpublishReasonInput,
  type LectureItemType,
  type PublicCourse,
  type PublicCourseDetailResponse,
  type PublicCourseLecture,
  type PublicCourseLectureAttachmentSummary,
  type PublicCourseLectureDetailResponse,
  type PublicCourseLectureItem,
  type PublicCourseLectureQuizSummary,
  type PublicCourseLectureVideoSummary,
  type PublicCourseSection,
  type PublicCourseSectionSummary,
  type PublicCourseTeacher,
  type RejectCourseInput,
  type UserRole,
} from '@ma3afer/shared';
import { CoursePackageDto, CourseSectionDto } from './course-outline.dto';
import { PermittedSubjectOfferingItemDto } from './courses.dto';

export class RejectCourseDto implements RejectCourseInput {
  @ApiProperty({
    minLength: 1,
    maxLength: MAX_COURSE_MODERATION_REASON_LENGTH,
    example: 'يرجى إضافة وصف أوضح للمحاضرات وإرفاق المعاينة المجانية.',
  })
  reason!: string;
}

export class AdminUnpublishReasonDto implements AdminUnpublishReasonInput {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: MAX_COURSE_MODERATION_REASON_LENGTH,
    example: 'إيقاف مؤقت لمراجعة حقوق المحتوى.',
  })
  reason?: string | null;
}

export class AdminCourseTeacherDto implements AdminCourseTeacher {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'email', nullable: true })
  email!: string | null;

  @ApiProperty({ type: String, nullable: true })
  displayName!: string | null;

  @ApiProperty({ type: String, nullable: true })
  avatarUrl!: string | null;
}

export class AdminCourseActorDto implements AdminCourseActor {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'email', nullable: true })
  email!: string | null;

  @ApiProperty({ type: String, nullable: true })
  displayName!: string | null;
}

export class AdminCourseCountsDto implements AdminCourseCounts {
  @ApiProperty({ example: 2, minimum: 0 })
  inReview!: number;

  @ApiProperty({ example: 4, minimum: 0 })
  published!: number;

  @ApiProperty({ example: 1, minimum: 0 })
  rejected!: number;

  @ApiProperty({ example: 0, minimum: 0 })
  unpublished!: number;
}

export class AdminCourseSummaryDto implements AdminCourseSummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'الفيزياء الحديثة — المراجعة الشاملة' })
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ example: '2026/2027' })
  academicYear!: string;

  @ApiProperty({
    enum: [...ADMIN_COURSE_FILTER_STATUSES],
    example: 'IN_REVIEW',
  })
  status!: AdminCourseFilterStatus;

  @ApiProperty({ format: 'uuid' })
  subjectOfferingId!: string;

  @ApiProperty({ type: PermittedSubjectOfferingItemDto })
  subjectOffering!: PermittedSubjectOfferingItemDto;

  @ApiProperty({ type: AdminCourseTeacherDto })
  teacher!: AdminCourseTeacherDto;

  @ApiProperty({ example: 1, minimum: 0 })
  teacherApprovedCoursesCount!: number;

  @ApiProperty({ example: 3, minimum: 0 })
  sectionsCount!: number;

  @ApiProperty({ example: 12, minimum: 0 })
  lecturesCount!: number;

  @ApiProperty({ example: 0, minimum: 0 })
  unpublishedLecturesCount!: number;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  submittedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  reviewedAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  rejectionReason!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  adminApprovedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  publishedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  unpublishedAt!: string | null;

  @ApiProperty({
    enum: [...USER_ROLES],
    nullable: true,
    example: null,
  })
  unpublishedByRole!: UserRole | null;

  @ApiProperty({ type: String, nullable: true })
  unpublishReason!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class AdminCourseDetailDto
  extends AdminCourseSummaryDto
  implements AdminCourseDetail
{
  @ApiProperty({ type: AdminCourseActorDto, nullable: true })
  reviewedBy!: AdminCourseActorDto | null;

  @ApiProperty({ type: AdminCourseActorDto, nullable: true })
  adminApprovedBy!: AdminCourseActorDto | null;

  @ApiProperty({ type: AdminCourseActorDto, nullable: true })
  unpublishedBy!: AdminCourseActorDto | null;

  @ApiProperty({ type: [CourseSectionDto] })
  sections!: CourseSectionDto[];
}

export class AdminCourseListResponseDto implements AdminCourseListResponse {
  @ApiProperty({ type: [AdminCourseSummaryDto] })
  courses!: AdminCourseSummaryDto[];

  @ApiProperty({ type: AdminCourseCountsDto })
  counts!: AdminCourseCountsDto;
}

export class AdminCourseDetailResponseDto implements AdminCourseDetailResponse {
  @ApiProperty({ type: AdminCourseDetailDto })
  course!: AdminCourseDetailDto;
}

export class PublicCourseTeacherDto implements PublicCourseTeacher {
  @ApiProperty()
  hasPublicProfile!: boolean;

  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true, example: 'أستاذ عمر' })
  displayName!: string | null;

  @ApiProperty({ type: String, nullable: true, example: null })
  avatarUrl!: string | null;
}

export class PublicCourseLectureVideoSummaryDto implements PublicCourseLectureVideoSummary {
  @ApiProperty({ type: Number, nullable: true, minimum: 0, example: 420 })
  durationSeconds!: number | null;

  @ApiProperty({ example: true })
  isReady!: boolean;
}

export class PublicCourseLectureAttachmentSummaryDto implements PublicCourseLectureAttachmentSummary {
  @ApiProperty({ example: true })
  isReady!: boolean;
}

export class PublicCourseLectureQuizSummaryDto implements PublicCourseLectureQuizSummary {
  @ApiProperty({ example: 10, minimum: 0 })
  questionCount!: number;

  @ApiProperty({ type: Number, nullable: true, minimum: 1, example: 15 })
  timeLimitMinutes!: number | null;
}

export class PublicCourseLectureItemDto implements PublicCourseLectureItem {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: [...LECTURE_ITEM_TYPES], example: 'VIDEO' })
  type!: LectureItemType;

  @ApiProperty({ example: 'شرح قانون أوم' })
  title!: string;

  @ApiProperty({ example: 1, minimum: 1 })
  sortOrder!: number;

  @ApiProperty({ type: PublicCourseLectureVideoSummaryDto, nullable: true })
  video!: PublicCourseLectureVideoSummaryDto | null;

  @ApiProperty({
    type: PublicCourseLectureAttachmentSummaryDto,
    nullable: true,
  })
  attachment!: PublicCourseLectureAttachmentSummaryDto | null;

  @ApiProperty({ type: PublicCourseLectureQuizSummaryDto, nullable: true })
  quiz!: PublicCourseLectureQuizSummaryDto | null;
}

export class PublicCourseLectureDto implements PublicCourseLecture {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  sectionId!: string;

  @ApiProperty({ example: 'مقدمة التيار الكهربي' })
  title!: string;

  @ApiProperty({ example: true })
  isFree!: boolean;

  @ApiProperty({ type: Number, nullable: true, example: null })
  pricePiasters!: number | null;

  @ApiPropertyOptional({ type: 'integer' })
  accessEndOffsetDays?: number;

  @ApiProperty({ example: 1, minimum: 1 })
  sortOrder!: number;

  @ApiProperty({ type: [PublicCourseLectureItemDto] })
  items!: PublicCourseLectureItemDto[];
}

export class PublicCourseSectionDto implements PublicCourseSection {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'الوحدة الأولى: الكهربية التيارية' })
  title!: string;

  @ApiProperty({ example: 1, minimum: 1 })
  sortOrder!: number;

  @ApiProperty({ type: [PublicCourseLectureDto] })
  lectures!: PublicCourseLectureDto[];
}

export class PublicCourseDto implements PublicCourse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'الفيزياء الحديثة — المراجعة الشاملة' })
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ example: '2026/2027' })
  academicYear!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  publishedAt!: string | null;

  @ApiProperty({ type: PermittedSubjectOfferingItemDto })
  subjectOffering!: PermittedSubjectOfferingItemDto;

  @ApiProperty({ type: PublicCourseTeacherDto })
  teacher!: PublicCourseTeacherDto;
}

export class PublicCourseDetailResponseDto implements PublicCourseDetailResponse {
  @ApiProperty({ type: PublicCourseDto })
  course!: PublicCourseDto;

  @ApiProperty({ type: [PublicCourseSectionDto] })
  sections!: PublicCourseSectionDto[];

  @ApiProperty({ type: [CoursePackageDto] })
  packages!: CoursePackageDto[];
}

export class PublicCourseSectionSummaryDto implements PublicCourseSectionSummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'الوحدة الأولى: الكهربية التيارية' })
  title!: string;

  @ApiProperty({ example: 1, minimum: 1 })
  sortOrder!: number;
}

export class PublicCourseLectureDetailResponseDto implements PublicCourseLectureDetailResponse {
  @ApiProperty({ format: 'uuid' })
  courseId!: string;

  @ApiProperty({ type: PublicCourseSectionSummaryDto })
  section!: PublicCourseSectionSummaryDto;

  @ApiProperty({ type: PublicCourseLectureDto })
  lecture!: PublicCourseLectureDto;
}
