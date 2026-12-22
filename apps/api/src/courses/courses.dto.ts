import {
  ApiProperty,
  ApiPropertyOptional,
  IntersectionType,
} from '@nestjs/swagger';
import {
  COURSE_STATUSES,
  MAX_COURSE_DESCRIPTION_LENGTH,
  MAX_COURSE_TITLE_LENGTH,
  MIN_COURSE_TITLE_LENGTH,
  USER_ROLES,
  type ContentLimits,
  type CloneCourseInput,
  type CourseStatus,
  type PublicCourseResults,
  type CreateCourseDraftInput,
  type PermittedSubjectOfferingItem,
  type TeacherCourse,
  type TeacherCourseDetailResponse,
  type TeacherCourseMutationResponse,
  type TeacherCourseStudents,
  type TeacherStudentReport,
  type TeacherCoursesResponse,
  type UpdateCourseDraftInput,
  type UserRole,
} from '@ma3afer/shared';
import {
  GradeSummaryDto,
  SubjectItemDto,
  TrackItemDto,
} from '../catalog/catalog.dto';
import { CoursePackageDto, CourseSectionDto } from './course-outline.dto';

export class PermittedSubjectOfferingItemDto implements PermittedSubjectOfferingItem {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  subjectId!: string;

  @ApiProperty({ format: 'uuid' })
  gradeId!: string;

  @ApiProperty({ format: 'uuid' })
  trackId!: string;

  @ApiProperty({ type: SubjectItemDto })
  subject!: SubjectItemDto;

  @ApiProperty({ type: GradeSummaryDto })
  grade!: GradeSummaryDto;

  @ApiProperty({ type: TrackItemDto })
  track!: TrackItemDto;
}

export class TeacherCourseDto implements TeacherCourse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'الفيزياء الحديثة — المراجعة الشاملة' })
  title!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'شرح شامل لوحدة الفيزياء الحديثة مع تدريبات.',
  })
  description!: string | null;

  @ApiProperty({ example: '2026/2027' })
  academicYear!: string;

  @ApiProperty({
    enum: [...COURSE_STATUSES],
    example: 'DRAFT',
  })
  status!: CourseStatus;

  @ApiProperty({ format: 'uuid' })
  subjectOfferingId!: string;

  @ApiProperty({ type: PermittedSubjectOfferingItemDto })
  subjectOffering!: PermittedSubjectOfferingItemDto;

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

export class CloneCourseDto implements CloneCourseInput {
  @ApiProperty({ example: '2027/2028' })
  academicYear!: string;
}

export class CreateCourseDraftDto implements CreateCourseDraftInput {
  @ApiProperty({ format: 'uuid' })
  subjectOfferingId!: string;

  @ApiProperty({ example: '2026/2027' })
  academicYear!: string;

  @ApiProperty({
    minLength: MIN_COURSE_TITLE_LENGTH,
    maxLength: MAX_COURSE_TITLE_LENGTH,
    example: 'الفيزياء الحديثة — المراجعة الشاملة',
  })
  title!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: MAX_COURSE_DESCRIPTION_LENGTH,
    example: 'شرح شامل لوحدة الفيزياء الحديثة مع تدريبات.',
  })
  description?: string | null;
}

export class UpdateCourseDraftDto implements UpdateCourseDraftInput {
  @ApiPropertyOptional({ format: 'uuid' })
  subjectOfferingId?: string;

  @ApiPropertyOptional({ example: '2026/2027' })
  academicYear?: string;

  @ApiPropertyOptional({
    minLength: MIN_COURSE_TITLE_LENGTH,
    maxLength: MAX_COURSE_TITLE_LENGTH,
    example: 'الفيزياء الحديثة — نسخة محدّثة',
  })
  title?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: MAX_COURSE_DESCRIPTION_LENGTH,
    example: 'وصف محدّث لمحتوى المسودة.',
  })
  description?: string | null;
}

export class TeacherCoursesResponseDto implements TeacherCoursesResponse {
  @ApiProperty({ type: [TeacherCourseDto] })
  courses!: TeacherCourseDto[];

  @ApiProperty({ type: [PermittedSubjectOfferingItemDto] })
  permittedOfferings!: PermittedSubjectOfferingItemDto[];

  @ApiProperty({ example: 1, minimum: 0 })
  approvedCoursesCount!: number;
}

export class ViewLimitBoundsDto {
  @ApiProperty({ type: 'integer', minimum: 1 })
  minViewLimit!: number;

  @ApiProperty({ type: 'integer', minimum: 1 })
  maxViewLimit!: number;
}

export class AccessExpiryBoundsDto {
  @ApiProperty({ type: 'integer', minimum: 0, maximum: 3650 })
  maxEarlyExpiryDays!: number;

  @ApiProperty({ type: 'integer', minimum: 0, maximum: 3650 })
  maxLateExpiryDays!: number;
}

export class ContentLimitsDto
  extends IntersectionType(AccessExpiryBoundsDto, ViewLimitBoundsDto)
  implements ContentLimits
{
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 2147483647 })
  minPricePiasters!: number;
}

export class TeacherCourseDetailResponseDto implements TeacherCourseDetailResponse {
  @ApiPropertyOptional({ type: AccessExpiryBoundsDto })
  accessExpiryBounds?: AccessExpiryBoundsDto;

  @ApiPropertyOptional({ type: ViewLimitBoundsDto })
  viewLimitBounds?: ViewLimitBoundsDto;

  @ApiProperty({ type: TeacherCourseDto })
  course!: TeacherCourseDto;

  @ApiProperty({ type: [PermittedSubjectOfferingItemDto] })
  permittedOfferings!: PermittedSubjectOfferingItemDto[];

  @ApiProperty({ type: [CourseSectionDto] })
  sections!: CourseSectionDto[];

  @ApiProperty({ type: [CoursePackageDto] })
  packages!: CoursePackageDto[];

  @ApiProperty({ example: 1000 })
  minLecturePricePiasters!: number;

  @ApiProperty({ example: 1, minimum: 0 })
  approvedCoursesCount!: number;
}

class EnrolledStudentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  fullNameAr!: string;
}

export class TeacherCourseStudentsDto implements TeacherCourseStudents {
  @ApiProperty({ type: 'integer', minimum: 0 })
  count!: number;

  @ApiProperty({ type: [EnrolledStudentDto] })
  students!: EnrolledStudentDto[];
}

class ReportVideoDto {
  @ApiProperty()
  started!: boolean;

  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ type: 'integer', minimum: 0, maximum: 100 })
  watchedPercent!: number;
}

class ReportAttemptDto {
  @ApiProperty({ type: 'integer', minimum: 1 })
  number!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  correctCount!: number;

  @ApiProperty({ type: 'integer', minimum: 1 })
  questionCount!: number;

  @ApiProperty()
  passed!: boolean;
}

class ReportQuizDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({
    type: [ReportAttemptDto],
    description: 'Graded attempts, newest first',
  })
  attempts!: ReportAttemptDto[];
}

class ReportLectureDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  sectionTitle!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  completed!: boolean;

  @ApiProperty({ type: [ReportVideoDto] })
  videos!: ReportVideoDto[];

  @ApiProperty({ type: [ReportQuizDto] })
  quizzes!: ReportQuizDto[];
}

export class TeacherStudentReportDto implements TeacherStudentReport {
  @ApiProperty()
  studentName!: string;

  @ApiProperty()
  courseTitle!: string;

  @ApiProperty({ type: String, nullable: true })
  packageName!: string | null;

  @ApiProperty({ type: [ReportLectureDto] })
  lectures!: ReportLectureDto[];
}

export class TeacherCourseMutationResponseDto implements TeacherCourseMutationResponse {
  @ApiProperty({ type: TeacherCourseDto })
  course!: TeacherCourseDto;
}

class CatalogTeacherDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  displayName!: string | null;
}

class CatalogCourseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  academicYear!: string;

  @ApiProperty({ type: CatalogTeacherDto })
  teacher!: CatalogTeacherDto;

  @ApiProperty()
  grade!: string;

  @ApiProperty()
  track!: string;

  @ApiProperty()
  subject!: string;
}

export class PublicCourseResultsDto implements PublicCourseResults {
  @ApiProperty({ type: [CatalogTeacherDto] })
  teachers!: CatalogTeacherDto[];

  @ApiProperty({ type: [CatalogCourseDto] })
  courses!: CatalogCourseDto[];
}
