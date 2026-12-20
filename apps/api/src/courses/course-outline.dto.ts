import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  MAX_LECTURE_PRICE_PIASTERS,
  MAX_LECTURE_TITLE_LENGTH,
  MAX_SECTION_TITLE_LENGTH,
  MAX_PACKAGE_NAME_LENGTH,
  type CoursePackage,
  type SaveCoursePackageInput,
  MIN_LECTURE_TITLE_LENGTH,
  MIN_SECTION_TITLE_LENGTH,
  type CourseLecture,
  type CourseLectureMutationResponse,
  type CourseOutlineResponse,
  type CourseSection,
  type CourseSectionMutationResponse,
  type CreateCourseSectionInput,
  type CreateSectionLectureInput,
  type ReorderCourseSectionsInput,
  type ReorderSectionLecturesInput,
  type UpdateCourseSectionInput,
  type UpdateSectionLectureInput,
} from '@ma3afer/shared';

import { CourseLectureItemDto } from './lecture-item.dto';

export class SaveCoursePackageDto implements SaveCoursePackageInput {
  @ApiProperty({
    minLength: 1,
    maxLength: MAX_PACKAGE_NAME_LENGTH,
    example: 'باقة نوفمبر',
  })
  name!: string;

  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: MAX_LECTURE_PRICE_PIASTERS,
    example: 5000,
  })
  pricePiasters!: number;

  @ApiProperty({
    type: 'array',
    items: { type: 'string', format: 'uuid' },
    minItems: 1,
    uniqueItems: true,
  })
  lectureIds!: string[];
}

export class CoursePackageDto
  extends SaveCoursePackageDto
  implements CoursePackage
{
  @ApiPropertyOptional({ type: 'integer' })
  accessEndOffsetDays?: number;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    description: 'Defaults to four views per Video when omitted',
  })
  viewLimit?: number;

  @ApiProperty({ format: 'uuid' })
  id!: string;
}

export class CourseLectureDto implements CourseLecture {
  @ApiPropertyOptional({ format: 'uuid' })
  quizGateItemId?: string;

  @ApiPropertyOptional({ type: 'integer' })
  accessEndOffsetDays?: number;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    description: 'Defaults to four views per Video when omitted',
  })
  viewLimit?: number;

  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  sectionId!: string;

  @ApiProperty({ example: 'مقدمة التيار الكهربي' })
  title!: string;

  @ApiProperty({ example: false })
  isFree!: boolean;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 2500,
  })
  pricePiasters!: number | null;

  @ApiProperty({ example: 1 })
  sortOrder!: number;

  @ApiProperty({ example: true })
  isPublished!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  unpublishedAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  unpublishReason!: string | null;

  @ApiProperty({ type: [CourseLectureItemDto] })
  items!: CourseLectureItemDto[];

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class CourseSectionDto implements CourseSection {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  courseId!: string;

  @ApiProperty({ example: 'الوحدة الأولى: الكهربية التيارية' })
  title!: string;

  @ApiProperty({ example: 1 })
  sortOrder!: number;

  @ApiProperty({ type: [CourseLectureDto] })
  lectures!: CourseLectureDto[];

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class CreateCourseSectionDto implements CreateCourseSectionInput {
  @ApiProperty({
    minLength: MIN_SECTION_TITLE_LENGTH,
    maxLength: MAX_SECTION_TITLE_LENGTH,
    example: 'الوحدة الأولى: الكهربية التيارية',
  })
  title!: string;
}

export class UpdateCourseSectionDto implements UpdateCourseSectionInput {
  @ApiPropertyOptional({
    minLength: MIN_SECTION_TITLE_LENGTH,
    maxLength: MAX_SECTION_TITLE_LENGTH,
    example: 'الوحدة الأولى: الكهربية التيارية وقانون أوم',
  })
  title?: string;
}

export class ReorderCourseSectionsDto implements ReorderCourseSectionsInput {
  @ApiProperty({
    type: [String],
    format: 'uuid',
  })
  sectionIds!: string[];
}

export class CreateSectionLectureDto implements CreateSectionLectureInput {
  @ApiProperty({
    minLength: MIN_LECTURE_TITLE_LENGTH,
    maxLength: MAX_LECTURE_TITLE_LENGTH,
    example: 'مقدمة التيار الكهربي',
  })
  title!: string;

  @ApiProperty({ example: false })
  isFree!: boolean;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 1,
    maximum: MAX_LECTURE_PRICE_PIASTERS,
    example: 2500,
  })
  pricePiasters?: number | null;
}

export class UpdateSectionLectureDto implements UpdateSectionLectureInput {
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Select a Quiz in this Lecture, or null to remove the gate.',
  })
  quizGateItemId?: string | null;

  @ApiPropertyOptional({
    minLength: MIN_LECTURE_TITLE_LENGTH,
    maxLength: MAX_LECTURE_TITLE_LENGTH,
    example: 'قانون أوم للدائرة المغلقة — نسخة محدثة',
  })
  title?: string;

  @ApiPropertyOptional({ example: false })
  isFree?: boolean;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 1,
    maximum: MAX_LECTURE_PRICE_PIASTERS,
    example: 3000,
  })
  pricePiasters?: number | null;
}

export class ReorderSectionLecturesDto implements ReorderSectionLecturesInput {
  @ApiProperty({
    type: [String],
    format: 'uuid',
  })
  lectureIds!: string[];
}

export class CourseSectionMutationResponseDto implements CourseSectionMutationResponse {
  @ApiProperty({ type: CourseSectionDto })
  section!: CourseSectionDto;

  @ApiProperty({ type: [CourseSectionDto] })
  sections!: CourseSectionDto[];
}

export class CourseLectureMutationResponseDto implements CourseLectureMutationResponse {
  @ApiProperty({ type: CourseLectureDto })
  lecture!: CourseLectureDto;

  @ApiProperty({ type: [CourseSectionDto] })
  sections!: CourseSectionDto[];
}

export class CourseOutlineResponseDto implements CourseOutlineResponse {
  @ApiProperty({ type: [CourseSectionDto] })
  sections!: CourseSectionDto[];
}
