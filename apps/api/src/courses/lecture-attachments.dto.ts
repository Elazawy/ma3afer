import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ATTACHMENT_ALLOWED_MIME_TYPES,
  ATTACHMENT_CHECKSUM_PATTERN,
  MAX_ATTACHMENT_FILE_NAME_LENGTH,
  MAX_ATTACHMENT_FILE_SIZE_BYTES,
  MAX_LECTURE_ITEM_TITLE_LENGTH,
  MIN_LECTURE_ITEM_TITLE_LENGTH,
  type AttachmentAllowedMimeType,
  type CreateLectureAttachmentItemInput,
  type LectureAttachmentUploadResponse,
  type AttachmentUploadAttemptInput,
  type RetryLectureAttachmentUploadInput,
  type TeacherAttachmentAccessResponse,
} from '@ma3afer/shared';
import { CourseSectionDto } from './course-outline.dto';
import {
  BunnyStorageDirectUploadAuthorizationDto,
  CourseLectureItemDto,
} from './lecture-item.dto';

export class RetryLectureAttachmentUploadDto implements RetryLectureAttachmentUploadInput {
  @ApiProperty({
    maxLength: MAX_ATTACHMENT_FILE_NAME_LENGTH,
    example: 'ohm-law-summary.pdf',
  })
  fileName!: string;

  @ApiProperty({
    enum: [...ATTACHMENT_ALLOWED_MIME_TYPES],
    example: 'application/pdf',
  })
  mimeType!: AttachmentAllowedMimeType;

  @ApiProperty({
    minimum: 1,
    maximum: MAX_ATTACHMENT_FILE_SIZE_BYTES,
    example: 1_048_576,
  })
  fileSizeBytes!: number;

  @ApiProperty({
    pattern: ATTACHMENT_CHECKSUM_PATTERN,
    description: 'Base64-encoded SHA-256 digest of the selected PDF',
  })
  checksumSha256!: string;

  @ApiPropertyOptional({
    minLength: 8,
    maxLength: 128,
    example: 'pdf-upload-client-attempt-01',
  })
  clientUploadId?: string;
}

export class CreateLectureAttachmentItemDto
  extends RetryLectureAttachmentUploadDto
  implements CreateLectureAttachmentItemInput
{
  @ApiProperty({
    minLength: MIN_LECTURE_ITEM_TITLE_LENGTH,
    maxLength: MAX_LECTURE_ITEM_TITLE_LENGTH,
    example: 'ملخص قانون أوم ومسائل الفصل الأول',
  })
  title!: string;
}

export class AttachmentUploadAttemptDto implements AttachmentUploadAttemptInput {
  @ApiProperty({ format: 'uuid' })
  attemptId!: string;
}

export class LectureAttachmentUploadResponseDto implements LectureAttachmentUploadResponse {
  @ApiProperty({ format: 'uuid' })
  attemptId!: string;

  @ApiProperty({ type: CourseLectureItemDto })
  item!: CourseLectureItemDto;

  @ApiProperty({ type: BunnyStorageDirectUploadAuthorizationDto })
  upload!: BunnyStorageDirectUploadAuthorizationDto;

  @ApiProperty({ type: [CourseSectionDto] })
  sections!: CourseSectionDto[];
}

export class TeacherAttachmentAccessResponseDto implements TeacherAttachmentAccessResponse {
  @ApiProperty({ format: 'uuid' })
  itemId!: string;

  @ApiProperty({ format: 'uuid' })
  attachmentId!: string;

  @ApiProperty({ enum: ['BUNNY_STORAGE'], example: 'BUNNY_STORAGE' })
  provider!: 'BUNNY_STORAGE';

  @ApiProperty({
    format: 'uri',
    example:
      'https://cdn.mo3afer.com/courses/1/lectures/2/attachments/file.pdf?token=HS256-abc&expires=1797250000',
  })
  url!: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;

  @ApiProperty({ example: 'ohm-law-summary.pdf' })
  fileName!: string;

  @ApiProperty({
    enum: [...ATTACHMENT_ALLOWED_MIME_TYPES],
    example: 'application/pdf',
  })
  mimeType!: AttachmentAllowedMimeType;

  @ApiProperty({
    type: Number,
    minimum: 1,
    maximum: MAX_ATTACHMENT_FILE_SIZE_BYTES,
    example: 1_048_576,
  })
  fileSizeBytes!: number;
}
