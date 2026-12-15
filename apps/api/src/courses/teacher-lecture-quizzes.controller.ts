import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  lectureItemIdSchema,
  type CurrentUser as SharedCurrentUser,
} from '@ma3afer/shared';
import type { Request, Response } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, RequireApprovedTeacher, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { parseLecturePathParams } from './lecture-item-controller.helpers';
import {
  SaveLectureQuizItemDto,
  TeacherLectureQuizDetailResponseDto,
  TeacherLectureQuizMutationResponseDto,
} from './lecture-quizzes.dto';
import { TeacherLectureQuizzesService } from './teacher-lecture-quizzes.service';

@ApiTags('teacher-courses')
@Roles(UserRole.TEACHER)
@RequireApprovedTeacher()
@Controller('teacher/courses')
export class TeacherLectureQuizzesController {
  constructor(
    private readonly quizzesService: TeacherLectureQuizzesService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Post(':courseId/sections/:sectionId/lectures/:lectureId/items/quizzes')
  @ApiOperation({
    operationId: 'createLectureQuizItem',
    summary:
      'Create a Quiz Lecture Item with settings, MCQ/True-False questions, and answer keys inside an owned DRAFT Course',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiBody({ type: SaveLectureQuizItemDto })
  @ApiCreatedResponse({ type: TeacherLectureQuizMutationResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid IDs, Quiz settings, questions, or answer keys',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Owned Course, Section, or Lecture not found',
  })
  @ApiConflictResponse({ description: 'Course is no longer in DRAFT status' })
  createLectureQuizItem(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Param('lectureId') rawLectureId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherLectureQuizMutationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const { courseId, sectionId, lectureId } = parseLecturePathParams(
      rawCourseId,
      rawSectionId,
      rawLectureId,
    );
    return this.quizzesService.createQuizItem(
      { teacherId: user.id, courseId, sectionId, lectureId },
      body,
    );
  }

  @Get(':courseId/sections/:sectionId/lectures/:lectureId/items/:itemId/quiz')
  @ApiOperation({
    operationId: 'getTeacherLectureQuiz',
    summary:
      'Retrieve a Quiz Lecture Item with its settings, ordered questions, options, and answer keys for preview or editing',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiParam({ name: 'itemId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: TeacherLectureQuizDetailResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid resource IDs' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Approved Teacher role required' })
  @ApiNotFoundResponse({
    description: 'Owned Course, Section, Lecture, or Quiz Item not found',
  })
  getTeacherLectureQuiz(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Param('lectureId') rawLectureId: string,
    @Param('itemId') rawItemId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherLectureQuizDetailResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    const { courseId, sectionId, lectureId } = parseLecturePathParams(
      rawCourseId,
      rawSectionId,
      rawLectureId,
    );
    const itemId = parseWithZod(lectureItemIdSchema, rawItemId);
    return this.quizzesService.getQuizItem({
      teacherId: user.id,
      courseId,
      sectionId,
      lectureId,
      itemId,
    });
  }

  @Put(':courseId/sections/:sectionId/lectures/:lectureId/items/:itemId/quiz')
  @ApiOperation({
    operationId: 'updateLectureQuizItem',
    summary:
      'Replace a Quiz Lecture Item title, settings, questions, options, and answer keys inside an owned DRAFT Course',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiParam({ name: 'itemId', type: String, format: 'uuid' })
  @ApiBody({ type: SaveLectureQuizItemDto })
  @ApiOkResponse({ type: TeacherLectureQuizMutationResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid IDs, Quiz settings, questions, or answer keys',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Owned Course, Section, Lecture, or Quiz Item not found',
  })
  @ApiConflictResponse({ description: 'Course is no longer in DRAFT status' })
  updateLectureQuizItem(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Param('lectureId') rawLectureId: string,
    @Param('itemId') rawItemId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherLectureQuizMutationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const { courseId, sectionId, lectureId } = parseLecturePathParams(
      rawCourseId,
      rawSectionId,
      rawLectureId,
    );
    const itemId = parseWithZod(lectureItemIdSchema, rawItemId);
    return this.quizzesService.updateQuizItem(
      { teacherId: user.id, courseId, sectionId, lectureId, itemId },
      body,
    );
  }
}
