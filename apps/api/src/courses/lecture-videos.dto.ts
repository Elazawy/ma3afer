import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import {
  MAX_LECTURE_ITEM_TITLE_LENGTH,
  MAX_VIDEO_FAILURE_REASON_LENGTH,
  MAX_VIDEO_FILE_NAME_LENGTH,
  MAX_VIDEO_FILE_SIZE_BYTES,
  MIN_LECTURE_ITEM_TITLE_LENGTH,
  VIDEO_ALLOWED_MIME_TYPES,
  VIDEO_STATUSES,
  type BunnyStreamWebhookPayload,
  type BunnyStreamWebhookResponse,
  type CreateLectureVideoItemInput,
  type FreePreviewPlaybackResponse,
  type LectureItemMutationResponse,
  type LectureVideoUploadResponse,
  type LectureVideoViewCount,
  type ReorderLectureItemsInput,
  type ReportLectureVideoUploadFailureInput,
  type RetryLectureVideoUploadInput,
  type TeacherVideoPlaybackResponse,
  type VideoAllowedMimeType,
  type VideoStatus,
} from '@ma3afer/shared';
import { CourseSectionDto } from './course-outline.dto';
import {
  BunnyDirectUploadAuthorizationDto,
  CourseLectureItemDto,
} from './lecture-item.dto';

export class LectureVideoViewCountDto implements LectureVideoViewCount {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ type: 'integer', minimum: 0 })
  viewCount!: number;
}

export class CreateLectureVideoItemDto implements CreateLectureVideoItemInput {
  @ApiProperty({
    minLength: MIN_LECTURE_ITEM_TITLE_LENGTH,
    maxLength: MAX_LECTURE_ITEM_TITLE_LENGTH,
    example: 'الجزء الأول: شدة التيار الكهربي',
  })
  title!: string;

  @ApiPropertyOptional({
    maxLength: MAX_VIDEO_FILE_NAME_LENGTH,
    example: 'lecture-1.mp4',
  })
  fileName?: string;

  @ApiPropertyOptional({
    enum: [...VIDEO_ALLOWED_MIME_TYPES],
    example: 'video/mp4',
  })
  mimeType?: VideoAllowedMimeType;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_VIDEO_FILE_SIZE_BYTES,
    example: 15_728_640,
  })
  fileSizeBytes?: number;

  @ApiPropertyOptional({
    minLength: 8,
    maxLength: 128,
    example: 'upload-client-attempt-01',
  })
  clientUploadId?: string;
}

export class ReportLectureVideoUploadFailureDto implements ReportLectureVideoUploadFailureInput {
  @ApiPropertyOptional({
    maxLength: MAX_VIDEO_FAILURE_REASON_LENGTH,
    example: 'انقطع الاتصال أثناء رفع الفيديو إلى خادم البث.',
  })
  reason?: string;
}

export class RetryLectureVideoUploadDto implements RetryLectureVideoUploadInput {
  @ApiPropertyOptional({
    maxLength: MAX_VIDEO_FILE_NAME_LENGTH,
    example: 'lecture-1-retry.mp4',
  })
  fileName?: string;

  @ApiPropertyOptional({
    enum: [...VIDEO_ALLOWED_MIME_TYPES],
    example: 'video/mp4',
  })
  mimeType?: VideoAllowedMimeType;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_VIDEO_FILE_SIZE_BYTES,
    example: 15_728_640,
  })
  fileSizeBytes?: number;

  @ApiPropertyOptional({
    minLength: 8,
    maxLength: 128,
    example: 'retry-client-attempt-02',
  })
  clientUploadId?: string;
}

export class ReorderLectureItemsDto implements ReorderLectureItemsInput {
  @ApiProperty({
    type: [String],
    format: 'uuid',
  })
  itemIds!: string[];
}

export class LectureVideoUploadResponseDto implements LectureVideoUploadResponse {
  @ApiProperty({ type: CourseLectureItemDto })
  item!: CourseLectureItemDto;

  @ApiProperty({ type: BunnyDirectUploadAuthorizationDto })
  upload!: BunnyDirectUploadAuthorizationDto;

  @ApiProperty({ type: [CourseSectionDto] })
  sections!: CourseSectionDto[];
}

export class LectureItemMutationResponseDto implements LectureItemMutationResponse {
  @ApiProperty({ type: CourseLectureItemDto })
  item!: CourseLectureItemDto;

  @ApiProperty({ type: [CourseSectionDto] })
  sections!: CourseSectionDto[];
}

export class TeacherVideoPlaybackResponseDto implements TeacherVideoPlaybackResponse {
  @ApiProperty({ format: 'uuid' })
  itemId!: string;

  @ApiProperty({ format: 'uuid' })
  videoId!: string;

  @ApiProperty({ enum: ['BUNNY_STREAM'], example: 'BUNNY_STREAM' })
  provider!: 'BUNNY_STREAM';

  @ApiProperty({
    format: 'uri',
    example:
      'https://iframe.mediadelivery.net/embed/12345/0a1b2c3d?token=abc&expires=1797250000',
  })
  embedUrl!: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;

  @ApiProperty({ example: true })
  drmEnabled!: boolean;

  @ApiProperty({ type: Number, nullable: true, minimum: 0, example: 420 })
  durationSeconds!: number | null;
}

export class FreePreviewPlaybackResponseDto
  extends PickType(TeacherVideoPlaybackResponseDto, [
    'embedUrl',
    'expiresAt',
    'drmEnabled',
  ] as const)
  implements FreePreviewPlaybackResponse {}

export class BunnyStreamWebhookPayloadDto implements BunnyStreamWebhookPayload {
  @ApiProperty({
    oneOf: [{ type: 'integer' }, { type: 'string' }],
    example: 12345,
  })
  VideoLibraryId!: number | string;

  @ApiProperty({ example: '0a1b2c3d-4e5f-6789-abcd-ef0123456789' })
  VideoGuid!: string;

  @ApiProperty({ example: 3 })
  Status!: number;

  @ApiPropertyOptional({ example: 'evt-123' })
  EventId?: string;

  @ApiPropertyOptional({ example: '2026-12-14T10:05:00.000Z' })
  Timestamp?: string;

  @ApiPropertyOptional({ example: false })
  IsLiveStreamWebhook?: boolean;
}

export class BunnyStreamWebhookResponseDto implements BunnyStreamWebhookResponse {
  @ApiProperty({ example: true })
  received!: true;

  @ApiProperty({ example: true })
  applied!: boolean;

  @ApiProperty({
    enum: [...VIDEO_STATUSES],
    nullable: true,
    example: 'READY',
  })
  status!: VideoStatus | null;
}
