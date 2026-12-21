import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  MAX_LECTURE_MESSAGE_LENGTH,
  MAX_LECTURE_MESSAGE_IMAGES,
  MAX_LECTURE_MESSAGE_IMAGE_BYTES,
  LECTURE_MESSAGE_IMAGE_TYPES,
  BUNNY_STORAGE_CHECKSUM_PATTERN,
  lectureImageUploadSchema,
  courseIdSchema,
  lectureMessageSchema,
  lectureIdSchema,
  type CurrentUser as User,
} from '@ma3afer/shared';
import type { Request } from 'express';
import { z } from 'zod';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, RequireApprovedTeacher, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { BunnyStorageDirectUploadAuthorizationDto } from './lecture-item.dto';
import { LectureQuestionsService } from './lecture-questions.service';

const pathSchema = z.object({
  courseId: courseIdSchema,
  lectureId: lectureIdSchema,
});
const questionPath = pathSchema.extend({ questionId: z.uuid() });

const imagePath = questionPath.extend({ imageId: z.uuid() });

class LectureImageInputDto {
  @ApiProperty({ enum: [...LECTURE_MESSAGE_IMAGE_TYPES] })
  mimeType!: string;
  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: MAX_LECTURE_MESSAGE_IMAGE_BYTES,
  })
  fileSizeBytes!: number;
  @ApiProperty({ pattern: BUNNY_STORAGE_CHECKSUM_PATTERN })
  checksumSha256!: string;
}

class LectureImageUploadDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;
  @ApiProperty({ type: BunnyStorageDirectUploadAuthorizationDto })
  upload!: BunnyStorageDirectUploadAuthorizationDto;
}

class LectureMessageDto {
  @ApiPropertyOptional({ maxLength: MAX_LECTURE_MESSAGE_LENGTH })
  text?: string;
  @ApiPropertyOptional({
    type: 'array',
    items: { type: 'string', format: 'uuid' },
    maxItems: MAX_LECTURE_MESSAGE_IMAGES,
    uniqueItems: true,
  })
  imageIds?: string[];
}

class LectureQuestionDto extends LectureMessageDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;
  @ApiProperty({ type: LectureMessageDto, nullable: true })
  answer!: LectureMessageDto | null;
}

@ApiTags('student')
@Roles(UserRole.STUDENT)
@Controller('student/courses/:courseId/lectures/:lectureId/questions')
@ApiParam({ name: 'courseId', type: String, format: 'uuid' })
@ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({
  description: 'Student role and any required Quiz pass',
})
@ApiBadRequestResponse({ description: 'Invalid identifier or message' })
@ApiNotFoundResponse({ description: 'No current access or unknown question' })
export class StudentQuestionsController {
  constructor(
    private readonly questions: LectureQuestionsService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'listLectureQuestions' })
  @ApiOkResponse({ type: [LectureQuestionDto] })
  list(@CurrentUser() user: User, @Param() params: unknown) {
    return this.questions.list({
      ...parseWithZod(pathSchema, params),
      studentId: user.id,
    });
  }

  @Get(':questionId')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'getLectureQuestion' })
  @ApiParam({ name: 'questionId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: LectureQuestionDto })
  read(@CurrentUser() user: User, @Param() params: unknown) {
    const { questionId, ...path } = parseWithZod(questionPath, params);
    return this.questions.read({ ...path, studentId: user.id }, questionId);
  }

  @Post('images')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'uploadLectureQuestionImage' })
  @ApiBody({ type: LectureImageInputDto })
  @ApiCreatedResponse({ type: LectureImageUploadDto })
  reserve(
    @Req() req: Request,
    @CurrentUser() user: User,
    @Param() params: unknown,
    @Body() body: unknown,
  ) {
    assertAllowedOrigin(req, this.config);
    return this.questions.reserveQuestionImage(
      { ...parseWithZod(pathSchema, params), studentId: user.id },
      parseWithZod(lectureImageUploadSchema, body),
    );
  }

  @Get(':questionId/images/:imageId')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'getStudentLectureImage' })
  @ApiParam({ name: 'questionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'imageId', type: String, format: 'uuid' })
  @ApiProduces(...LECTURE_MESSAGE_IMAGE_TYPES)
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  image(@CurrentUser() user: User, @Param() params: unknown) {
    const { questionId, imageId, ...path } = parseWithZod(imagePath, params);
    return this.questions.studentImage(
      { ...path, studentId: user.id },
      questionId,
      imageId,
    );
  }

  @Post()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'askLectureQuestion' })
  @ApiBody({ type: LectureMessageDto })
  @ApiCreatedResponse({ type: LectureQuestionDto })
  ask(
    @Req() req: Request,
    @CurrentUser() user: User,
    @Param() params: unknown,
    @Body() body: unknown,
  ) {
    assertAllowedOrigin(req, this.config);
    return this.questions.ask(
      { ...parseWithZod(pathSchema, params), studentId: user.id },
      parseWithZod(lectureMessageSchema, body),
    );
  }
}

class TeacherLectureQuestionDto extends LectureQuestionDto {
  @ApiProperty()
  hidden!: boolean;
}

@ApiTags('teacher-courses')
@Roles(UserRole.TEACHER)
@RequireApprovedTeacher()
@Controller('teacher/courses/:courseId/lectures/:lectureId/questions')
@ApiParam({ name: 'courseId', type: String, format: 'uuid' })
@ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({ description: 'Approved Teacher required' })
@ApiBadRequestResponse({ description: 'Invalid identifier or message' })
@ApiNotFoundResponse({ description: 'Owned Lecture or question not found' })
export class TeacherQuestionsController {
  constructor(
    private readonly questions: LectureQuestionsService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'listTeacherLectureQuestions' })
  @ApiOkResponse({ type: [TeacherLectureQuestionDto] })
  list(@CurrentUser() user: User, @Param() params: unknown) {
    return this.questions.forTeacher({
      ...parseWithZod(pathSchema, params),
      teacherId: user.id,
    });
  }

  @Post(':questionId/answer/images')
  @ApiParam({ name: 'questionId', type: String, format: 'uuid' })
  @ApiConflictResponse({ description: 'Already answered' })
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'uploadLectureAnswerImage' })
  @ApiBody({ type: LectureImageInputDto })
  @ApiCreatedResponse({ type: LectureImageUploadDto })
  reserve(
    @Req() req: Request,
    @CurrentUser() user: User,
    @Param() params: unknown,
    @Body() body: unknown,
  ) {
    assertAllowedOrigin(req, this.config);
    return this.questions.reserveAnswerImage(
      { ...parseWithZod(questionPath, params), teacherId: user.id },
      parseWithZod(lectureImageUploadSchema, body),
    );
  }

  @Get(':questionId/images/:imageId')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'getTeacherLectureImage' })
  @ApiParam({ name: 'questionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'imageId', type: String, format: 'uuid' })
  @ApiProduces(...LECTURE_MESSAGE_IMAGE_TYPES)
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  image(@CurrentUser() user: User, @Param() params: unknown) {
    const { questionId, imageId, ...path } = parseWithZod(imagePath, params);
    return this.questions.teacherImage(
      { ...path, teacherId: user.id, questionId },
      imageId,
    );
  }

  @Post(':questionId/answer')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'answerLectureQuestion' })
  @ApiParam({ name: 'questionId', type: String, format: 'uuid' })
  @ApiBody({ type: LectureMessageDto })
  @ApiCreatedResponse({ type: LectureMessageDto })
  @ApiConflictResponse({ description: 'Already answered' })
  answer(
    @Req() req: Request,
    @CurrentUser() user: User,
    @Param() params: unknown,
    @Body() body: unknown,
  ) {
    assertAllowedOrigin(req, this.config);
    return this.questions.answer(
      { ...parseWithZod(questionPath, params), teacherId: user.id },
      parseWithZod(lectureMessageSchema, body),
    );
  }

  @Post(':questionId/hide')
  @HttpCode(204)
  @ApiOperation({ operationId: 'hideLectureQuestion' })
  @ApiParam({ name: 'questionId', type: String, format: 'uuid' })
  @ApiNoContentResponse({ description: 'Hidden from Students' })
  hide(
    @Req() req: Request,
    @CurrentUser() user: User,
    @Param() params: unknown,
  ) {
    assertAllowedOrigin(req, this.config);
    return this.questions.hide({
      ...parseWithZod(questionPath, params),
      teacherId: user.id,
    });
  }
}
