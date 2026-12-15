import { ApiProperty } from '@nestjs/swagger';
import {
  ATTACHMENT_ALLOWED_MIME_TYPES,
  ATTACHMENT_STATUSES,
  ATTACHMENT_FAILURE_CODES,
  type AttachmentFailureCode,
  LECTURE_ITEM_TYPES,
  MAX_ATTACHMENT_FILE_SIZE_BYTES,
  MAX_QUIZ_PASSING_SCORE_PERCENT,
  MAX_QUIZ_TIME_LIMIT_MINUTES,
  MAX_VIDEO_FILE_SIZE_BYTES,
  MIN_QUIZ_PASSING_SCORE_PERCENT,
  MIN_QUIZ_QUESTIONS,
  MIN_QUIZ_TIME_LIMIT_MINUTES,
  VIDEO_STATUSES,
  type AttachmentAllowedMimeType,
  type AttachmentStatus,
  type BunnyDirectUploadAuthorization,
  type BunnyStorageDirectUploadAuthorization,
  type CourseLectureItem,
  type LectureAttachment,
  type LectureItemType,
  type LectureQuizSummary,
  type LectureVideo,
  type VideoStatus,
} from '@ma3afer/shared';

export class LectureVideoDto implements LectureVideo {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: [...VIDEO_STATUSES], example: 'UPLOADING' })
  status!: VideoStatus;

  @ApiProperty({ example: false })
  drmReady!: boolean;

  @ApiProperty({ minimum: 0, maximum: 100, example: 0 })
  encodeProgress!: number;

  @ApiProperty({ type: Number, nullable: true, minimum: 0, example: 420 })
  durationSeconds!: number | null;

  @ApiProperty({ type: String, nullable: true, example: 'ohm-law.mp4' })
  fileName!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'video/mp4' })
  mimeType!: string | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    minimum: 1,
    maximum: MAX_VIDEO_FILE_SIZE_BYTES,
    example: 15_728_640,
  })
  fileSizeBytes!: number | null;

  @ApiProperty({ type: String, nullable: true, example: null })
  failureReason!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  uploadedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  readyAt!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class LectureAttachmentDto implements LectureAttachment {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: [...ATTACHMENT_STATUSES], example: 'UPLOADING' })
  status!: AttachmentStatus;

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

  @ApiProperty({
    enum: [...ATTACHMENT_FAILURE_CODES],
    nullable: true,
    example: null,
  })
  failureCode!: AttachmentFailureCode | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  uploadedAt!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class LectureQuizSummaryDto implements LectureQuizSummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    minimum: MIN_QUIZ_PASSING_SCORE_PERCENT,
    maximum: MAX_QUIZ_PASSING_SCORE_PERCENT,
    example: 60,
  })
  passingScorePercent!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    minimum: MIN_QUIZ_TIME_LIMIT_MINUTES,
    maximum: MAX_QUIZ_TIME_LIMIT_MINUTES,
    example: 15,
  })
  timeLimitMinutes!: number | null;

  @ApiProperty({ example: true })
  shuffleQuestions!: boolean;

  @ApiProperty({ example: false })
  shuffleOptions!: boolean;

  @ApiProperty({ minimum: MIN_QUIZ_QUESTIONS, example: 5 })
  questionCount!: number;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class CourseLectureItemDto implements CourseLectureItem {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  lectureId!: string;

  @ApiProperty({ enum: [...LECTURE_ITEM_TYPES], example: 'VIDEO' })
  type!: LectureItemType;

  @ApiProperty({ example: 'الجزء الأول: شدة التيار الكهربي' })
  title!: string;

  @ApiProperty({ example: 1 })
  sortOrder!: number;

  @ApiProperty({ type: LectureVideoDto, nullable: true })
  video!: LectureVideoDto | null;

  @ApiProperty({ type: LectureAttachmentDto, nullable: true })
  attachment!: LectureAttachmentDto | null;

  @ApiProperty({ type: LectureQuizSummaryDto, nullable: true })
  quiz!: LectureQuizSummaryDto | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class BunnyDirectUploadAuthorizationDto implements BunnyDirectUploadAuthorization {
  @ApiProperty({ enum: ['BUNNY_STREAM'], example: 'BUNNY_STREAM' })
  provider!: 'BUNNY_STREAM';

  @ApiProperty({ enum: ['TUS'], example: 'TUS' })
  protocol!: 'TUS';

  @ApiProperty({
    format: 'uri',
    example: 'https://video.bunnycdn.com/tusupload',
  })
  endpoint!: string;

  @ApiProperty({ example: '12345' })
  libraryId!: string;

  @ApiProperty({ example: '0a1b2c3d-4e5f-6789-abcd-ef0123456789' })
  videoId!: string;

  @ApiProperty({ example: 'sha256hexsignature' })
  authorizationSignature!: string;

  @ApiProperty({ example: 1797250000 })
  authorizationExpire!: number;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;
}

export class BunnyStorageDirectUploadAuthorizationDto implements BunnyStorageDirectUploadAuthorization {
  @ApiProperty({ enum: ['BUNNY_STORAGE'], example: 'BUNNY_STORAGE' })
  provider!: 'BUNNY_STORAGE';

  @ApiProperty({ enum: ['PUT'], example: 'PUT' })
  method!: 'PUT';

  @ApiProperty({
    format: 'uri',
    example:
      'https://de-s3.storage.bunnycdn.com/ma3afer-zone/courses/1/lectures/2/attachments/file.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256',
  })
  uploadUrl!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    example: { 'Content-Type': 'application/pdf' },
  })
  headers!: Record<string, string>;

  @ApiProperty({
    type: Number,
    minimum: 1,
    example: MAX_ATTACHMENT_FILE_SIZE_BYTES,
  })
  maxSizeBytes!: number;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;
}
