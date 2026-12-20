import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBody,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiGoneResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  courseIdSchema,
  lectureIdSchema,
  lectureItemIdSchema,
  type CurrentUser as User,
} from '@ma3afer/shared';
import { z } from 'zod';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { assertAllowedOrigin } from '../auth/origin-check';
import { CurrentUser, Roles } from '../auth/decorators';
import { parseWithZod } from '../common/zod-validation';
import { StudyForbiddenDto } from './study-forbidden.dto';
import { UserRole } from '../generated/prisma/client';
import {
  QuizAttemptDto,
  QuizResultDto,
  QuizSubmissionDto,
  quizSubmissionSchema,
} from './quiz-attempts.dto';
import { QuizAttemptsService } from './quiz-attempts.service';

function quizPath(user: User, params: Record<string, string>) {
  return {
    studentId: user.id,
    courseId: parseWithZod(courseIdSchema, params.courseId),
    lectureId: parseWithZod(lectureIdSchema, params.lectureId),
    itemId: parseWithZod(lectureItemIdSchema, params.itemId),
  };
}

@ApiTags('student')
@Roles(UserRole.STUDENT)
@Controller(
  'student/courses/:courseId/lectures/:lectureId/items/:itemId/quiz/attempts',
)
@ApiParam({ name: 'courseId', type: String, format: 'uuid' })
@ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
@ApiParam({ name: 'itemId', type: String, format: 'uuid' })
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({
  description: 'Student role and any required Quiz pass',
  type: StudyForbiddenDto,
})
@ApiBadRequestResponse({ description: 'Invalid identifier or answers' })
@ApiNotFoundResponse({
  description: 'No current access or unknown Quiz Attempt',
})
@ApiConflictResponse({ description: 'Quiz unavailable' })
export class QuizAttemptsController {
  constructor(
    private readonly attempts: QuizAttemptsService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'startQuizAttempt',
    summary: 'Start or resume a Quiz Attempt',
  })
  @ApiQuery({
    name: 'resumeAttemptId',
    type: String,
    format: 'uuid',
    required: false,
  })
  @ApiGoneResponse({ description: 'Quiz Attempt timed out' })
  @ApiOkResponse({ type: QuizAttemptDto })
  start(
    @Req() req: Request,
    @CurrentUser() user: User,
    @Param() params: Record<string, string>,
    @Query('resumeAttemptId') resumeAttemptId?: string,
  ): Promise<QuizAttemptDto> {
    assertAllowedOrigin(req, this.config);
    return this.attempts.start(
      quizPath(user, params),
      parseWithZod(z.uuid().toLowerCase().optional(), resumeAttemptId),
    );
  }

  @Post(':attemptId/submit')
  @ApiGoneResponse({ description: 'Quiz Attempt timed out' })
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'submitQuizAttempt',
    summary: 'Grade a Quiz Attempt once',
  })
  @ApiParam({ name: 'attemptId', type: String, format: 'uuid' })
  @ApiBody({ type: QuizSubmissionDto })
  @ApiOkResponse({ type: QuizResultDto })
  submit(
    @Req() req: Request,
    @CurrentUser() user: User,
    @Param() params: Record<string, string>,
    @Body() body: unknown,
  ): Promise<QuizResultDto> {
    assertAllowedOrigin(req, this.config);
    return this.attempts.submit(
      quizPath(user, params),
      parseWithZod(z.uuid(), params.attemptId),
      parseWithZod(quizSubmissionSchema, body).answers,
    );
  }

  @Get(':attemptId')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'getQuizResult',
    summary: 'Read a completed Quiz Attempt',
  })
  @ApiParam({ name: 'attemptId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: QuizResultDto })
  result(
    @CurrentUser() user: User,
    @Param() params: Record<string, string>,
  ): Promise<QuizResultDto> {
    return this.attempts.result(
      quizPath(user, params),
      parseWithZod(z.uuid(), params.attemptId),
    );
  }
}
