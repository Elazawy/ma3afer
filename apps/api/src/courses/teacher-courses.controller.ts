import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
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
  courseIdSchema,
  type CurrentUser as SharedCurrentUser,
} from '@ma3afer/shared';
import type { Request, Response } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, RequireApprovedTeacher, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import {
  CloneCourseDto,
  CreateCourseDraftDto,
  TeacherCourseDetailResponseDto,
  TeacherCourseMutationResponseDto,
  TeacherCoursesResponseDto,
  UpdateCourseDraftDto,
} from './courses.dto';
import { TeacherCoursesService } from './teacher-courses.service';

@ApiTags('teacher-courses')
@Roles(UserRole.TEACHER)
@RequireApprovedTeacher()
@Controller('teacher/courses')
export class TeacherCoursesController {
  constructor(
    private readonly teacherCoursesService: TeacherCoursesService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get()
  @ApiOperation({
    operationId: 'listTeacherCourses',
    summary:
      'List the approved Teacher owned Courses and currently permitted Subject Offerings',
  })
  @ApiOkResponse({ type: TeacherCoursesResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description:
      'Teacher role and APPROVED Teacher Application status required',
  })
  listTeacherCourses(
    @CurrentUser() user: SharedCurrentUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherCoursesResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    return this.teacherCoursesService.listCourses(user.id);
  }

  @Post()
  @ApiOperation({
    operationId: 'createTeacherCourse',
    summary:
      'Create a new DRAFT Course for a permitted Subject Offering and Academic Year',
  })
  @ApiBody({ type: CreateCourseDraftDto })
  @ApiCreatedResponse({ type: TeacherCourseMutationResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid payload or unknown Subject Offering',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description:
      'Approved Teacher Application and matching Subject-Grade Teaching Permission required, or untrusted origin',
  })
  createTeacherCourse(
    @CurrentUser() user: SharedCurrentUser,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherCourseMutationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    return this.teacherCoursesService.createDraft(user.id, body);
  }

  @Post(':courseId/clone')
  @ApiOperation({
    operationId: 'cloneTeacherCourse',
    summary: 'Copy an owned Course to a draft for another Academic Year',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiBody({ type: CloneCourseDto })
  @ApiCreatedResponse({ type: TeacherCourseMutationResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid Course ID or Academic Year' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description:
      'Approved Teacher and matching Teaching Permission required, or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Owned Course not found' })
  cloneTeacherCourse(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherCourseMutationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    return this.teacherCoursesService.cloneCourse(
      user.id,
      parseWithZod(courseIdSchema, rawCourseId),
      body,
    );
  }

  @Get(':courseId')
  @ApiOperation({
    operationId: 'getTeacherCourse',
    summary:
      'Retrieve an owned Course draft for editing alongside permitted Subject Offerings',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: TeacherCourseDetailResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid courseId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description:
      'Teacher role and APPROVED Teacher Application status required',
  })
  @ApiNotFoundResponse({ description: 'Owned Course not found' })
  getTeacherCourse(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherCourseDetailResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    return this.teacherCoursesService.getCourse(user.id, courseId);
  }

  @Patch(':courseId')
  @ApiOperation({
    operationId: 'updateTeacherCourse',
    summary:
      'Update an owned DRAFT Course metadata, Academic Year, or Offering',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiBody({ type: UpdateCourseDraftDto })
  @ApiOkResponse({ type: TeacherCourseMutationResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid courseId, payload, or unknown Subject Offering',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description:
      'Approved Teacher and matching Teaching Permission required when changing Subject Offering, or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Owned Course not found' })
  @ApiConflictResponse({ description: 'Course is no longer in DRAFT status' })
  updateTeacherCourse(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherCourseMutationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    return this.teacherCoursesService.updateDraft(user.id, courseId, body);
  }

  @Post(':courseId/submit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'submitTeacherCourse',
    summary:
      'Submit an owned DRAFT Course for Admin review or immediate publication after 3 distinct approvals',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: TeacherCourseMutationResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid courseId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Owned Course not found' })
  @ApiConflictResponse({ description: 'Course is not in DRAFT status' })
  submitTeacherCourse(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherCourseMutationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    return this.teacherCoursesService.submitCourse(user.id, courseId);
  }

  @Post(':courseId/return-to-draft')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'returnTeacherCourseToDraft',
    summary:
      'Return an owned REJECTED Course back to DRAFT for editing and resubmission',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: TeacherCourseMutationResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid courseId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Owned Course not found' })
  @ApiConflictResponse({ description: 'Course is not in REJECTED status' })
  returnTeacherCourseToDraft(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherCourseMutationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    return this.teacherCoursesService.returnToDraft(user.id, courseId);
  }

  @Post(':courseId/unpublish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'unpublishTeacherCourse',
    summary: 'Unpublish an owned PUBLISHED Course',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: TeacherCourseMutationResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid courseId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Owned Course not found' })
  @ApiConflictResponse({ description: 'Course is not in PUBLISHED status' })
  unpublishTeacherCourse(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherCourseMutationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    return this.teacherCoursesService.unpublishCourse(user.id, courseId);
  }

  @Post(':courseId/republish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'republishTeacherCourse',
    summary:
      'Republish an owned UNPUBLISHED Course if it was unpublished by its owning Teacher',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: TeacherCourseMutationResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid courseId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description:
      'Approved Teacher role required, untrusted origin, or Course was unpublished by Admin',
  })
  @ApiNotFoundResponse({ description: 'Owned Course not found' })
  @ApiConflictResponse({ description: 'Course is not in UNPUBLISHED status' })
  republishTeacherCourse(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherCourseMutationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    return this.teacherCoursesService.republishCourse(user.id, courseId);
  }
}
