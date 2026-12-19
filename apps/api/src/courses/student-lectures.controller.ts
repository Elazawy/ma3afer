import { Controller, Get, Header, HttpCode, Param, Post } from '@nestjs/common';
import {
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
  courseIdSchema,
  lectureIdSchema,
  lectureItemIdSchema,
  LECTURE_ITEM_TYPES,
  type CurrentUser as User,
  type LectureItemType,
} from '@ma3afer/shared';
import { CurrentUser, Roles } from '../auth/decorators';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { StudentLecturesService } from './student-lectures.service';

function studyPath(user: User, courseId: string, lectureId: string) {
  return {
    studentId: user.id,
    courseId: parseWithZod(courseIdSchema, courseId),
    lectureId: parseWithZod(lectureIdSchema, lectureId),
  };
}

class StudyItemDto {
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

class PlaybackForbiddenDto {
  @ApiProperty()
  statusCode!: number;

  @ApiPropertyOptional()
  code?: string;

  @ApiProperty()
  message!: string;
}

class StudentVideoPlaybackDto {
  @ApiProperty({ format: 'uri' })
  embedUrl!: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;

  @ApiProperty({
    description: 'Remaining token lifetime at issuance, in milliseconds',
  })
  validForMs!: number;

  @ApiProperty()
  drmEnabled!: boolean;

  @ApiProperty()
  verifiedPhone!: string;
}

@ApiTags('student')
@Roles(UserRole.STUDENT)
@Controller('student/courses/:courseId/lectures/:lectureId')
@ApiParam({ name: 'courseId', type: String, format: 'uuid' })
@ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
@ApiBadRequestResponse({ description: 'Invalid identifier' })
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({ description: 'Student role required' })
@ApiNotFoundResponse({
  description: 'Content unavailable or no current access',
})
export class StudentLecturesController {
  constructor(private readonly lectures: StudentLecturesService) {}

  @Post('items/:itemId/video/playback')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'authorizeStudentVideoPlayback',
    summary: 'Start or renew protected playback of one paid Video',
  })
  @ApiParam({ name: 'itemId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: StudentVideoPlaybackDto })
  @ApiConflictResponse({ description: 'Video or DRM not ready' })
  @ApiForbiddenResponse({
    description: 'Student with a Verified Phone required',
    type: PlaybackForbiddenDto,
  })
  @ApiServiceUnavailableResponse({
    description: 'Bunny Stream signing unavailable',
  })
  playback(
    @CurrentUser() user: User,
    @Param('courseId') courseId: string,
    @Param('lectureId') lectureId: string,
    @Param('itemId') itemId: string,
  ): Promise<StudentVideoPlaybackDto> {
    return this.lectures.playback(
      studyPath(user, courseId, lectureId),
      parseWithZod(lectureItemIdSchema, itemId),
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
