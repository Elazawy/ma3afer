import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBody,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  MAX_PLAYBACK_SEGMENTS,
  playbackUpdateSchema,
  courseIdSchema,
  lectureIdSchema,
  lectureItemIdSchema,
  LECTURE_ITEM_TYPES,
  type CurrentUser as User,
  type LectureItemType,
} from '@ma3afer/shared';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { assertAllowedOrigin } from '../auth/origin-check';
import { CurrentDeviceId, CurrentUser, Roles } from '../auth/decorators';
import { parseWithZod } from '../common/zod-validation';
import { QuizGateDto, StudyForbiddenDto } from './study-forbidden.dto';
import { UserRole } from '../generated/prisma/client';
import { QuizResultDto } from './quiz-attempts.dto';
import { StudentLecturesService } from './student-lectures.service';

function studyPath(user: User, courseId: string, lectureId: string) {
  return {
    studentId: user.id,
    courseId: parseWithZod(courseIdSchema, courseId),
    lectureId: parseWithZod(lectureIdSchema, lectureId),
  };
}

class StudyItemDto {
  @ApiPropertyOptional({ type: QuizGateDto })
  remainingGate?: QuizGateDto;

  @ApiPropertyOptional({ format: 'uuid' })
  unlocksLectureId?: string;
  @ApiPropertyOptional()
  passingScorePercent?: number;

  @ApiPropertyOptional()
  quizTimedOut?: boolean;

  @ApiPropertyOptional({ format: 'uuid' })
  activeAttemptId?: string;

  @ApiPropertyOptional()
  quizAvailable?: boolean;

  @ApiPropertyOptional({ type: QuizResultDto })
  quizResult?: QuizResultDto;

  @ApiPropertyOptional({ type: 'integer', minimum: 1 })
  viewLimit?: number;

  @ApiPropertyOptional({ type: 'integer', minimum: 0 })
  remainingViews?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 100 })
  watchedPercent?: number;

  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ enum: LECTURE_ITEM_TYPES })
  type!: LectureItemType;

  @ApiPropertyOptional({
    description: 'Only available on a ready PDF Attachment',
  })
  fileName?: string;
}

class StudyLectureDto {
  @ApiProperty()
  questionsAvailable!: boolean;

  @ApiProperty()
  completed!: boolean;

  @ApiProperty()
  quizPassed!: boolean;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ type: [StudyItemDto] })
  items!: StudyItemDto[];
}

class AttachmentLinkDto {
  @ApiProperty({ format: 'uri' })
  url!: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;
}

class PlaybackForbiddenDto extends StudyForbiddenDto {
  @ApiPropertyOptional({ type: 'integer', minimum: 1 })
  viewLimit?: number;

  @ApiPropertyOptional({ type: 'integer', minimum: 0 })
  remainingViews?: number;
}

class WatchedSegmentDto {
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    description: 'Inclusive start in milliseconds',
  })
  startMs!: number;

  @ApiProperty({
    type: 'integer',
    minimum: 1,
    description: 'Exclusive end in milliseconds, greater than startMs',
  })
  endMs!: number;
}

class PlaybackUpdateDto {
  @ApiPropertyOptional({
    type: [WatchedSegmentDto],
    maxItems: MAX_PLAYBACK_SEGMENTS,
  })
  segments?: WatchedSegmentDto[];

  @ApiProperty({ format: 'uuid' })
  sessionId!: string;

  @ApiPropertyOptional()
  stop?: boolean;
}

class PlaybackLeaseDto {
  @ApiProperty({ type: 'integer', minimum: 1 })
  viewLimit!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  remainingViews!: number;

  @ApiProperty({ minimum: 0, maximum: 100 })
  watchedPercent!: number;

  @ApiProperty()
  validForMs!: number;

  @ApiProperty()
  verifiedPhone!: string;
}

class StudentVideoPlaybackDto extends PlaybackLeaseDto {
  @ApiProperty({ format: 'uuid' })
  sessionId!: string;

  @ApiProperty({ format: 'uri' })
  embedUrl!: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;

  @ApiProperty()
  drmEnabled!: boolean;
}

@ApiTags('student')
@Roles(UserRole.STUDENT)
@Controller('student/courses/:courseId/lectures/:lectureId')
@ApiParam({ name: 'courseId', type: String, format: 'uuid' })
@ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
@ApiBadRequestResponse({ description: 'Invalid identifier' })
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({
  description: 'Student role and any required Quiz pass',
  type: StudyForbiddenDto,
})
@ApiNotFoundResponse({
  description: 'Content unavailable or no current access',
})
export class StudentLecturesController {
  constructor(
    private readonly lectures: StudentLecturesService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Post('items/:itemId/video/playback')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'authorizeStudentVideoPlayback',
    summary: 'Start protected playback of one paid Video',
  })
  @ApiParam({ name: 'itemId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: StudentVideoPlaybackDto })
  @ApiConflictResponse({ description: 'Video or DRM not ready' })
  @ApiForbiddenResponse({
    description: 'Verified Phone and remaining Video views required',
    type: PlaybackForbiddenDto,
  })
  @ApiServiceUnavailableResponse({
    description: 'Bunny Stream signing unavailable',
  })
  playback(
    @Body() input: unknown,
    @Req() req: Request,
    @CurrentDeviceId() deviceId: string | null,
    @CurrentUser() user: User,
    @Param('courseId') courseId: string,
    @Param('lectureId') lectureId: string,
    @Param('itemId') itemId: string,
  ): Promise<StudentVideoPlaybackDto> {
    assertAllowedOrigin(req, this.config);
    // Starts are bodyless. Never interpret a misrouted update as a takeover.
    if (
      input !== undefined &&
      (input === null ||
        typeof input !== 'object' ||
        Array.isArray(input) ||
        Object.keys(input).length)
    ) {
      throw new BadRequestException('طلب بدء المشاهدة غير صالح.');
    }
    const client = new AbortController();
    req.res?.once('close', () => client.abort());
    return this.lectures.playback(
      {
        ...studyPath(user, courseId, lectureId),
        itemId: parseWithZod(lectureItemIdSchema, itemId),
        deviceId,
      },
      client.signal,
    );
  }

  @Patch('items/:itemId/video/playback')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'updateStudentPlayback',
    summary: 'Renew or stop the current Playback Session',
  })
  @ApiParam({ name: 'itemId', type: String, format: 'uuid' })
  @ApiBody({ type: PlaybackUpdateDto })
  @ApiBadRequestResponse({
    description:
      'Invalid identifier, session ID or intervals, including coverage beyond the Video or twice elapsed time',
  })
  @ApiOkResponse({ type: PlaybackLeaseDto })
  @ApiConflictResponse({
    description: 'Playback Session inactive or Video unavailable',
    type: PlaybackForbiddenDto,
  })
  @ApiForbiddenResponse({
    description: 'Verified Phone and active Registered Device required',
    type: PlaybackForbiddenDto,
  })
  updatePlayback(
    @Req() req: Request,
    @CurrentDeviceId() deviceId: string | null,
    @CurrentUser() user: User,
    @Param('courseId') courseId: string,
    @Param('lectureId') lectureId: string,
    @Param('itemId') itemId: string,
    @Body() input: unknown,
  ): Promise<PlaybackLeaseDto> {
    assertAllowedOrigin(req, this.config);
    return this.lectures.updatePlayback(
      {
        ...studyPath(user, courseId, lectureId),
        itemId: parseWithZod(lectureItemIdSchema, itemId),
        deviceId,
      },
      parseWithZod(playbackUpdateSchema, input),
    );
  }

  @Get('items/:itemId/attachment')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'downloadLectureAttachment',
    summary: 'Authorize a short-lived Bunny download for one ready PDF',
  })
  @ApiParam({ name: 'itemId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: AttachmentLinkDto })
  attachment(
    @CurrentUser() user: User,
    @Param('courseId') courseId: string,
    @Param('lectureId') lectureId: string,
    @Param('itemId') itemId: string,
  ): Promise<AttachmentLinkDto> {
    return this.lectures.attachment(
      studyPath(user, courseId, lectureId),
      parseWithZod(lectureItemIdSchema, itemId),
    );
  }

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'studyLecture',
    summary: 'Read the ordered items of an accessible Lecture',
  })
  @ApiOkResponse({ type: StudyLectureDto })
  study(
    @CurrentUser() user: User,
    @Param('courseId') courseId: string,
    @Param('lectureId') lectureId: string,
  ): Promise<StudyLectureDto> {
    return this.lectures.study(studyPath(user, courseId, lectureId));
  }
}
