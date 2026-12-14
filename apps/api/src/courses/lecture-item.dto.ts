import { ApiProperty } from '@nestjs/swagger';
import {
  LECTURE_ITEM_TYPES,
  MAX_VIDEO_FILE_SIZE_BYTES,
  VIDEO_STATUSES,
  type BunnyDirectUploadAuthorization,
  type CourseLectureItem,
  type LectureItemType,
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
