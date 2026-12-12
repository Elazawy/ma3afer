import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  NATIONAL_ID_ALLOWED_MIME_TYPES,
  TEACHER_APPLICATION_STATUSES,
  type MyTeacherApplicationResponse,
  type NationalIdDocumentSummary,
  type NationalIdMimeType,
  type SaveTeacherApplicationDraftInput,
  type TeacherApplication,
  type TeacherApplicationResponse,
  type TeacherApplicationSelectionInput,
  type TeacherApplicationSelectionItem,
  type TeacherApplicationStatus,
} from '@ma3afer/shared';
import { GradeSummaryDto, SubjectItemDto } from '../catalog/catalog.dto';

export class TeacherApplicationSelectionInputDto implements TeacherApplicationSelectionInput {
  @ApiProperty({ format: 'uuid' })
  subjectId!: string;

  @ApiProperty({ format: 'uuid' })
  gradeId!: string;
}

export class SaveTeacherApplicationDraftDto implements SaveTeacherApplicationDraftInput {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '+201012345678',
  })
  phone?: string | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: 6,
    minimum: 0,
    maximum: 60,
  })
  yearsOfExperience?: number | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  })
  sampleVideoUrl?: string | null;

  @ApiPropertyOptional({
    type: [TeacherApplicationSelectionInputDto],
  })
  requestedSelections?: TeacherApplicationSelectionInputDto[];
}

export class NationalIdDocumentSummaryDto implements NationalIdDocumentSummary {
  @ApiProperty({ example: 'national-id.png' })
  fileName!: string;

  @ApiProperty({
    enum: [...NATIONAL_ID_ALLOWED_MIME_TYPES],
    example: 'image/png',
  })
  mimeType!: NationalIdMimeType;

  @ApiProperty({ example: 102400 })
  sizeBytes!: number;

  @ApiProperty({ format: 'date-time' })
  uploadedAt!: string;
}

export class TeacherApplicationSelectionItemDto implements TeacherApplicationSelectionItem {
  @ApiProperty({ format: 'uuid' })
  subjectId!: string;

  @ApiProperty({ format: 'uuid' })
  gradeId!: string;

  @ApiProperty({ type: SubjectItemDto })
  subject!: SubjectItemDto;

  @ApiProperty({ type: GradeSummaryDto })
  grade!: GradeSummaryDto;

  @ApiProperty({ example: true })
  isCatalogValid!: boolean;
}

export class TeacherApplicationDto implements TeacherApplication {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    enum: [...TEACHER_APPLICATION_STATUSES],
    example: 'DRAFT',
  })
  status!: TeacherApplicationStatus;

  @ApiProperty({ type: String, nullable: true, example: '+201012345678' })
  phone!: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 6 })
  yearsOfExperience!: number | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  })
  sampleVideoUrl!: string | null;

  @ApiProperty({
    type: NationalIdDocumentSummaryDto,
    nullable: true,
  })
  nationalIdDocument!: NationalIdDocumentSummaryDto | null;

  @ApiProperty({ type: [TeacherApplicationSelectionItemDto] })
  requestedSelections!: TeacherApplicationSelectionItemDto[];

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  submittedAt!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class MyTeacherApplicationResponseDto implements MyTeacherApplicationResponse {
  @ApiProperty({ type: TeacherApplicationDto, nullable: true })
  application!: TeacherApplicationDto | null;
}

export class TeacherApplicationResponseDto implements TeacherApplicationResponse {
  @ApiProperty({ type: TeacherApplicationDto })
  application!: TeacherApplicationDto;
}
