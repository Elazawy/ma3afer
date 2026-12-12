import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  trackSystemSchema,
  type AcademicCatalogResponse,
  type AdminGradeItem,
  type AdminGradeTrackItem,
  type AdminGradesResponse,
  type AdminSubjectItem,
  type AdminSubjectOfferingItem,
  type AdminSubjectOfferingsResponse,
  type AdminSubjectsResponse,
  type AdminTrackItem,
  type AdminTracksResponse,
  type AssociateGradeTrackInput,
  type CatalogDeleteResponse,
  type CreateGradeInput,
  type CreateSubjectInput,
  type CreateSubjectOfferingInput,
  type CreateTrackInput,
  type GradeSummary,
  type GradeTrackDeleteResponse,
  type GradeTrackSubjectsResponse,
  type GradeWithOfferedSubjects,
  type GradeWithTracks,
  type SubjectItem,
  type TeachingCatalogResponse,
  type TrackItem,
  type TrackSystem,
  type UpdateGradeInput,
  type UpdateSubjectInput,
  type UpdateSubjectOfferingInput,
  type UpdateTrackInput,
} from '@ma3afer/shared';

export class TrackItemDto implements TrackItem {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'baccalaureate-medicine-life-sciences' })
  slug!: string;

  @ApiProperty({ example: 'مسار الطب وعلوم الحياة' })
  nameAr!: string;

  @ApiProperty({
    enum: [...trackSystemSchema.options],
    example: 'BACCALAUREATE',
  })
  system!: TrackSystem;

  @ApiProperty({ example: 3 })
  sortOrder!: number;
}

export class GradeSummaryDto implements GradeSummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'secondary-2' })
  slug!: string;

  @ApiProperty({ example: 'الصف الثاني الثانوي' })
  nameAr!: string;

  @ApiProperty({ example: 2 })
  sortOrder!: number;
}

export class GradeWithTracksDto
  extends GradeSummaryDto
  implements GradeWithTracks
{
  @ApiProperty({ type: [TrackItemDto] })
  tracks!: TrackItemDto[];
}

export class AcademicCatalogResponseDto implements AcademicCatalogResponse {
  @ApiProperty({ type: [GradeWithTracksDto] })
  grades!: GradeWithTracksDto[];
}

export class CreateGradeDto implements CreateGradeInput {
  @ApiProperty({ example: 'الصف الأول الثانوي' })
  nameAr!: string;

  @ApiPropertyOptional({ example: 'secondary-1' })
  slug?: string;

  @ApiPropertyOptional({ example: 1 })
  sortOrder?: number;
}

export class UpdateGradeDto implements UpdateGradeInput {
  @ApiPropertyOptional({ example: 'الصف الأول الثانوي (محدّث)' })
  nameAr?: string;

  @ApiPropertyOptional({ example: 'secondary-1-updated' })
  slug?: string;

  @ApiPropertyOptional({ example: 1 })
  sortOrder?: number;
}

export class CreateTrackDto implements CreateTrackInput {
  @ApiProperty({ example: 'علمي علوم' })
  nameAr!: string;

  @ApiPropertyOptional({ example: 'scientific-sciences' })
  slug?: string;

  @ApiProperty({
    enum: [...trackSystemSchema.options],
    example: 'GENERAL_SECONDARY',
  })
  system!: TrackSystem;

  @ApiPropertyOptional({ example: 1 })
  sortOrder?: number;
}

export class UpdateTrackDto implements UpdateTrackInput {
  @ApiPropertyOptional({ example: 'علمي علوم (محدّث)' })
  nameAr?: string;

  @ApiPropertyOptional({ example: 'scientific-sciences-updated' })
  slug?: string;

  @ApiPropertyOptional({
    enum: [...trackSystemSchema.options],
    example: 'GENERAL_SECONDARY',
  })
  system?: TrackSystem;

  @ApiPropertyOptional({ example: 2 })
  sortOrder?: number;
}

export class AssociateGradeTrackDto implements AssociateGradeTrackInput {
  @ApiProperty({ format: 'uuid' })
  trackId!: string;

  @ApiPropertyOptional({ example: 1 })
  sortOrder?: number;
}

export class AdminGradeTrackItemDto
  extends TrackItemDto
  implements AdminGradeTrackItem
{
  @ApiProperty({ example: 0 })
  studentCount!: number;

  @ApiProperty({ example: 0 })
  subjectOfferingCount!: number;
}

export class AdminGradeItemDto
  extends GradeSummaryDto
  implements AdminGradeItem
{
  @ApiProperty({ example: 0 })
  studentCount!: number;

  @ApiProperty({ example: 0 })
  subjectOfferingCount!: number;

  @ApiProperty({ type: [AdminGradeTrackItemDto] })
  tracks!: AdminGradeTrackItemDto[];
}

export class AdminGradesResponseDto implements AdminGradesResponse {
  @ApiProperty({ type: [AdminGradeItemDto] })
  grades!: AdminGradeItemDto[];
}

export class AdminTrackItemDto extends TrackItemDto implements AdminTrackItem {
  @ApiProperty({ example: 1 })
  gradeCount!: number;

  @ApiProperty({ example: 0 })
  studentCount!: number;

  @ApiProperty({ example: 0 })
  subjectOfferingCount!: number;
}

export class AdminTracksResponseDto implements AdminTracksResponse {
  @ApiProperty({ type: [AdminTrackItemDto] })
  tracks!: AdminTrackItemDto[];
}

export class CatalogDeleteResponseDto implements CatalogDeleteResponse {
  @ApiProperty({ enum: [true], example: true })
  deleted!: true;

  @ApiProperty({ format: 'uuid' })
  id!: string;
}

export class GradeTrackDeleteResponseDto implements GradeTrackDeleteResponse {
  @ApiProperty({ enum: [true], example: true })
  deleted!: true;

  @ApiProperty({ format: 'uuid' })
  gradeId!: string;

  @ApiProperty({ format: 'uuid' })
  trackId!: string;
}

export class SubjectItemDto implements SubjectItem {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'physics' })
  slug!: string;

  @ApiProperty({ example: 'الفيزياء' })
  nameAr!: string;

  @ApiProperty({ example: 1 })
  sortOrder!: number;
}

export class CreateSubjectDto implements CreateSubjectInput {
  @ApiProperty({ example: 'الفيزياء' })
  nameAr!: string;

  @ApiPropertyOptional({ example: 'physics' })
  slug?: string;

  @ApiPropertyOptional({ example: 1 })
  sortOrder?: number;
}

export class UpdateSubjectDto implements UpdateSubjectInput {
  @ApiPropertyOptional({ example: 'الفيزياء الحديثة' })
  nameAr?: string;

  @ApiPropertyOptional({ example: 'modern-physics' })
  slug?: string;

  @ApiPropertyOptional({ example: 2 })
  sortOrder?: number;
}

export class AdminSubjectItemDto
  extends SubjectItemDto
  implements AdminSubjectItem
{
  @ApiProperty({ example: 2 })
  offeringCount!: number;
}

export class AdminSubjectsResponseDto implements AdminSubjectsResponse {
  @ApiProperty({ type: [AdminSubjectItemDto] })
  subjects!: AdminSubjectItemDto[];
}

export class CreateSubjectOfferingDto implements CreateSubjectOfferingInput {
  @ApiProperty({ format: 'uuid' })
  subjectId!: string;

  @ApiProperty({ format: 'uuid' })
  gradeId!: string;

  @ApiProperty({ format: 'uuid' })
  trackId!: string;

  @ApiPropertyOptional({ example: 1 })
  sortOrder?: number;
}

export class UpdateSubjectOfferingDto implements UpdateSubjectOfferingInput {
  @ApiPropertyOptional({ format: 'uuid' })
  subjectId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  gradeId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  trackId?: string;

  @ApiPropertyOptional({ example: 2 })
  sortOrder?: number;
}

export class AdminSubjectOfferingItemDto implements AdminSubjectOfferingItem {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  subjectId!: string;

  @ApiProperty({ format: 'uuid' })
  gradeId!: string;

  @ApiProperty({ format: 'uuid' })
  trackId!: string;

  @ApiProperty({ example: 1 })
  sortOrder!: number;

  @ApiProperty({ type: SubjectItemDto })
  subject!: SubjectItemDto;

  @ApiProperty({ type: GradeSummaryDto })
  grade!: GradeSummaryDto;

  @ApiProperty({ type: TrackItemDto })
  track!: TrackItemDto;
}

export class AdminSubjectOfferingsResponseDto implements AdminSubjectOfferingsResponse {
  @ApiProperty({ type: [AdminSubjectOfferingItemDto] })
  offerings!: AdminSubjectOfferingItemDto[];
}

export class GradeTrackSubjectsResponseDto implements GradeTrackSubjectsResponse {
  @ApiProperty({ type: GradeSummaryDto })
  grade!: GradeSummaryDto;

  @ApiProperty({ type: TrackItemDto })
  track!: TrackItemDto;

  @ApiProperty({ type: [SubjectItemDto] })
  subjects!: SubjectItemDto[];
}

export class GradeWithOfferedSubjectsDto
  extends GradeSummaryDto
  implements GradeWithOfferedSubjects
{
  @ApiProperty({ type: [SubjectItemDto] })
  subjects!: SubjectItemDto[];
}

export class TeachingCatalogResponseDto implements TeachingCatalogResponse {
  @ApiProperty({ type: [GradeWithOfferedSubjectsDto] })
  grades!: GradeWithOfferedSubjectsDto[];
}
