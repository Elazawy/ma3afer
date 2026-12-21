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
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  courseIdSchema,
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
import { LectureQuestionsService } from './lecture-questions.service';

const pathSchema = z.object({
  courseId: courseIdSchema,
  lectureId: lectureIdSchema,
});
const messageSchema = z.strictObject({
  text: z
    .string()
    .trim()
    .min(1)
    .max(2000)
    .refine((text) => !text.includes('\0')),
});

class LectureMessageDto {
  @ApiProperty({ minLength: 1, maxLength: 2000 })
  text!: string;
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
  read(@CurrentUser() user: User, @Param() params: Record<string, string>) {
    return this.questions.read(
      { ...parseWithZod(pathSchema, params), studentId: user.id },
      parseWithZod(z.uuid(), params.questionId),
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
      parseWithZod(messageSchema, body).text,
    );
  }
}

class TeacherLectureQuestionDto extends LectureQuestionDto {
  @ApiProperty()
  hidden!: boolean;
}

const questionPath = pathSchema.extend({ questionId: z.uuid() });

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
      parseWithZod(messageSchema, body).text,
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
