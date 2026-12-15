import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  BUNNY_STORAGE_CHECKSUM_PATTERN,
  MAX_LECTURE_ITEM_TITLE_LENGTH,
  MAX_MCQ_OPTIONS,
  MAX_QUIZ_IMAGE_FILE_NAME_LENGTH,
  MAX_QUIZ_IMAGE_FILE_SIZE_BYTES,
  MAX_QUIZ_OPTION_TEXT_LENGTH,
  MAX_QUIZ_PASSING_SCORE_PERCENT,
  MAX_QUIZ_QUESTION_PROMPT_LENGTH,
  MAX_QUIZ_QUESTIONS,
  MAX_QUIZ_TIME_LIMIT_MINUTES,
  MIN_LECTURE_ITEM_TITLE_LENGTH,
  MIN_MCQ_OPTIONS,
  MIN_QUIZ_PASSING_SCORE_PERCENT,
  MIN_QUIZ_QUESTION_PROMPT_LENGTH,
  MIN_QUIZ_QUESTIONS,
  MIN_QUIZ_TIME_LIMIT_MINUTES,
  QUIZ_IMAGE_ALLOWED_MIME_TYPES,
  QUIZ_IMAGE_STATUSES,
  QUIZ_QUESTION_TYPES,
  type CreateLectureQuizImageUploadInput,
  type LectureQuizDetail,
  type LectureQuizImageCompleteResponse,
  type LectureQuizImageFailResponse,
  type LectureQuizImageUploadResponse,
  type QuizImageAllowedMimeType,
  type QuizImageAsset,
  type QuizImageStatus,
  type QuizImageUploadAttemptInput,
  type QuizImageUploadSummary,
  type QuizOption,
  type QuizQuestion,
  type QuizQuestionType,
  type SaveLectureQuizItemInput,
  type SaveQuizOptionInput,
  type SaveQuizQuestionInput,
  type TeacherLectureQuizDetailResponse,
  type TeacherLectureQuizMutationResponse,
} from '@ma3afer/shared';
import { CourseSectionDto } from './course-outline.dto';
import {
  BunnyStorageDirectUploadAuthorizationDto,
  CourseLectureItemDto,
  LectureQuizSummaryDto,
} from './lecture-item.dto';

export class QuizImageAssetDto implements QuizImageAsset {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'circuit-diagram.png' })
  fileName!: string;

  @ApiProperty({
    enum: [...QUIZ_IMAGE_ALLOWED_MIME_TYPES],
    example: 'image/png',
  })
  mimeType!: QuizImageAllowedMimeType;

  @ApiProperty({
    type: Number,
    minimum: 1,
    maximum: MAX_QUIZ_IMAGE_FILE_SIZE_BYTES,
    example: 48_120,
  })
  fileSizeBytes!: number;

  @ApiProperty({
    format: 'uri',
    example:
      'https://cdn.mo3afer.com/courses/1/lectures/2/quiz-images/img.png?token=HS256-abc&expires=1797250000',
  })
  url!: string;

  @ApiProperty({ format: 'date-time' })
  urlExpiresAt!: string;

  @ApiProperty({ format: 'date-time' })
  uploadedAt!: string;
}

export class QuizImageUploadSummaryDto implements QuizImageUploadSummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: [...QUIZ_IMAGE_STATUSES], example: 'UPLOADING' })
  status!: QuizImageStatus;

  @ApiProperty({ example: 'circuit-diagram.png' })
  fileName!: string;

  @ApiProperty({
    enum: [...QUIZ_IMAGE_ALLOWED_MIME_TYPES],
    example: 'image/png',
  })
  mimeType!: QuizImageAllowedMimeType;

  @ApiProperty({
    type: Number,
    minimum: 1,
    maximum: MAX_QUIZ_IMAGE_FILE_SIZE_BYTES,
    example: 48_120,
  })
  fileSizeBytes!: number;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  uploadedAt!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class CreateLectureQuizImageUploadDto implements CreateLectureQuizImageUploadInput {
  @ApiProperty({
    maxLength: MAX_QUIZ_IMAGE_FILE_NAME_LENGTH,
    example: 'circuit-diagram.png',
  })
  fileName!: string;

  @ApiProperty({
    enum: [...QUIZ_IMAGE_ALLOWED_MIME_TYPES],
    example: 'image/png',
  })
  mimeType!: QuizImageAllowedMimeType;

  @ApiProperty({
    minimum: 1,
    maximum: MAX_QUIZ_IMAGE_FILE_SIZE_BYTES,
    example: 48_120,
  })
  fileSizeBytes!: number;

  @ApiProperty({
    pattern: BUNNY_STORAGE_CHECKSUM_PATTERN,
    description: 'Base64-encoded SHA-256 digest of the selected image',
  })
  checksumSha256!: string;

  @ApiPropertyOptional({
    minLength: 8,
    maxLength: 128,
    example: 'quiz-image-client-attempt-01',
  })
  clientUploadId?: string;
}

export class QuizImageUploadAttemptDto implements QuizImageUploadAttemptInput {
  @ApiProperty({ format: 'uuid' })
  attemptId!: string;
}

export class LectureQuizImageUploadResponseDto implements LectureQuizImageUploadResponse {
  @ApiProperty({ format: 'uuid' })
  attemptId!: string;

  @ApiProperty({ type: QuizImageUploadSummaryDto })
  image!: QuizImageUploadSummaryDto;

  @ApiProperty({ type: BunnyStorageDirectUploadAuthorizationDto })
  upload!: BunnyStorageDirectUploadAuthorizationDto;
}

export class LectureQuizImageCompleteResponseDto implements LectureQuizImageCompleteResponse {
  @ApiProperty({ type: QuizImageAssetDto })
  image!: QuizImageAssetDto;
}

export class LectureQuizImageFailResponseDto implements LectureQuizImageFailResponse {
  @ApiProperty({ type: QuizImageUploadSummaryDto })
  image!: QuizImageUploadSummaryDto;
}

export class SaveQuizOptionDto implements SaveQuizOptionInput {
  @ApiProperty({
    minLength: 0,
    maxLength: MAX_QUIZ_OPTION_TEXT_LENGTH,
    example: 'الأمبير',
  })
  text!: string;

  @ApiProperty({ example: true })
  isCorrect!: boolean;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  imageId?: string | null;
}

export class SaveQuizQuestionDto implements SaveQuizQuestionInput {
  @ApiProperty({
    enum: [...QUIZ_QUESTION_TYPES],
    example: 'MCQ',
  })
  type!: QuizQuestionType;

  @ApiProperty({
    minLength: MIN_QUIZ_QUESTION_PROMPT_LENGTH,
    maxLength: MAX_QUIZ_QUESTION_PROMPT_LENGTH,
    example: 'ما وحدة قياس شدة التيار الكهربي؟',
  })
  prompt!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  imageId?: string | null;

  @ApiProperty({
    type: [SaveQuizOptionDto],
    minItems: MIN_MCQ_OPTIONS,
    maxItems: MAX_MCQ_OPTIONS,
  })
  options!: SaveQuizOptionDto[];
}

export class SaveLectureQuizItemDto implements SaveLectureQuizItemInput {
  @ApiProperty({
    minLength: MIN_LECTURE_ITEM_TITLE_LENGTH,
    maxLength: MAX_LECTURE_ITEM_TITLE_LENGTH,
    example: 'اختبار المحاضرة الأولى على قانون أوم',
  })
  title!: string;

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

  @ApiProperty({
    type: [SaveQuizQuestionDto],
    minItems: MIN_QUIZ_QUESTIONS,
    maxItems: MAX_QUIZ_QUESTIONS,
  })
  questions!: SaveQuizQuestionDto[];
}

export class QuizOptionDto implements QuizOption {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'الأمبير' })
  text!: string;

  @ApiProperty({ type: QuizImageAssetDto, nullable: true })
  image!: QuizImageAssetDto | null;

  @ApiProperty({ example: true })
  isCorrect!: boolean;

  @ApiProperty({ minimum: 1, example: 1 })
  sortOrder!: number;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class QuizQuestionDto implements QuizQuestion {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: [...QUIZ_QUESTION_TYPES], example: 'MCQ' })
  type!: QuizQuestionType;

  @ApiProperty({ example: 'ما وحدة قياس شدة التيار الكهربي؟' })
  prompt!: string;

  @ApiProperty({ type: QuizImageAssetDto, nullable: true })
  image!: QuizImageAssetDto | null;

  @ApiProperty({ minimum: 1, example: 1 })
  sortOrder!: number;

  @ApiProperty({ type: [QuizOptionDto] })
  options!: QuizOptionDto[];

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class LectureQuizDetailDto
  extends LectureQuizSummaryDto
  implements LectureQuizDetail
{
  @ApiProperty({ type: [QuizQuestionDto] })
  questions!: QuizQuestionDto[];
}

export class TeacherLectureQuizDetailResponseDto implements TeacherLectureQuizDetailResponse {
  @ApiProperty({ type: CourseLectureItemDto })
  item!: CourseLectureItemDto;

  @ApiProperty({ type: LectureQuizDetailDto })
  quiz!: LectureQuizDetailDto;
}

export class TeacherLectureQuizMutationResponseDto
  extends TeacherLectureQuizDetailResponseDto
  implements TeacherLectureQuizMutationResponse
{
  @ApiProperty({ type: [CourseSectionDto] })
  sections!: CourseSectionDto[];
}
