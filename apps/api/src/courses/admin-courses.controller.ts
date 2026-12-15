import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  ADMIN_COURSE_FILTER_STATUSES,
  courseIdSchema,
  lectureIdSchema,
  type CurrentUser as SharedCurrentUser,
} from '@ma3afer/shared';
import type { Request, Response } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { AdminCoursesService } from './admin-courses.service';
import {
  AdminCourseDetailResponseDto,
  AdminCourseListResponseDto,
  AdminUnpublishReasonDto,
  RejectCourseDto,
} from './course-moderation.dto';

@ApiTags('admin-courses')
@Roles(UserRole.ADMIN)
@Controller('admin/courses')
export class AdminCoursesController {
  constructor(
    private readonly adminCoursesService: AdminCoursesService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get()
  @ApiOperation({
    operationId: 'listAdminCourses',
    summary:
      'List non-draft Courses (IN_REVIEW, PUBLISHED, REJECTED, UNPUBLISHED) with moderation counts (Admin)',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: [...ADMIN_COURSE_FILTER_STATUSES],
  })
  @ApiOkResponse({ type: AdminCourseListResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid status filter parameter' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  listCourses(
    @Query('status') status: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminCourseListResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    return this.adminCoursesService.listCourses(
      status !== undefined ? { status } : {},
    );
  }

  @Get(':courseId')
  @ApiOperation({
    operationId: 'getAdminCourse',
    summary:
      'Retrieve full moderation details and ordered outline for a non-draft Course (Admin)',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: AdminCourseDetailResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid courseId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  @ApiNotFoundResponse({ description: 'Non-draft Course not found' })
  getCourseDetail(
    @Param('courseId') rawCourseId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminCourseDetailResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    return this.adminCoursesService.getCourseDetail(courseId);
  }

  @Post(':courseId/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'approveAdminCourse',
    summary:
      'Approve an IN_REVIEW Course and transition it to PUBLISHED (Admin)',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: AdminCourseDetailResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid courseId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Non-draft Course not found' })
  @ApiConflictResponse({ description: 'Course is not in IN_REVIEW status' })
  approveCourse(
    @Param('courseId') rawCourseId: string,
    @CurrentUser() admin: SharedCurrentUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminCourseDetailResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    return this.adminCoursesService.approveCourse(admin.id, courseId);
  }

  @Post(':courseId/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'rejectAdminCourse',
    summary:
      'Reject an IN_REVIEW Course with feedback for Teacher editing and resubmission (Admin)',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiBody({ type: RejectCourseDto })
  @ApiOkResponse({ type: AdminCourseDetailResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid courseId or missing rejection reason',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Non-draft Course not found' })
  @ApiConflictResponse({ description: 'Course is not in IN_REVIEW status' })
  rejectCourse(
    @Param('courseId') rawCourseId: string,
    @Body() body: unknown,
    @CurrentUser() admin: SharedCurrentUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminCourseDetailResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    return this.adminCoursesService.rejectCourse(admin.id, courseId, body);
  }

  @Post(':courseId/unpublish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'unpublishAdminCourse',
    summary: 'Unpublish any PUBLISHED Course as an Admin override',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiBody({ type: AdminUnpublishReasonDto, required: false })
  @ApiOkResponse({ type: AdminCourseDetailResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid courseId or reason payload' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Non-draft Course not found' })
  @ApiConflictResponse({ description: 'Course is not in PUBLISHED status' })
  unpublishCourse(
    @Param('courseId') rawCourseId: string,
    @Body() body: unknown,
    @CurrentUser() admin: SharedCurrentUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminCourseDetailResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    return this.adminCoursesService.unpublishCourse(admin.id, courseId, body);
  }

  @Post(':courseId/republish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'republishAdminCourse',
    summary: 'Republish an UNPUBLISHED Course (Admin)',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: AdminCourseDetailResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid courseId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Non-draft Course not found' })
  @ApiConflictResponse({ description: 'Course is not in UNPUBLISHED status' })
  republishCourse(
    @Param('courseId') rawCourseId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminCourseDetailResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    return this.adminCoursesService.republishCourse(courseId);
  }

  @Post(':courseId/lectures/:lectureId/unpublish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'unpublishAdminCourseLecture',
    summary:
      'Unpublish an individual Lecture inside a non-draft Course (Admin)',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiBody({ type: AdminUnpublishReasonDto, required: false })
  @ApiOkResponse({ type: AdminCourseDetailResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid courseId, lectureId, or reason payload',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Non-draft Course or Lecture not found',
  })
  @ApiConflictResponse({ description: 'Lecture is already unpublished' })
  unpublishLecture(
    @Param('courseId') rawCourseId: string,
    @Param('lectureId') rawLectureId: string,
    @Body() body: unknown,
    @CurrentUser() admin: SharedCurrentUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminCourseDetailResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    const lectureId = parseWithZod(lectureIdSchema, rawLectureId);
    return this.adminCoursesService.unpublishLecture(
      admin.id,
      courseId,
      lectureId,
      body,
    );
  }

  @Post(':courseId/lectures/:lectureId/republish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'republishAdminCourseLecture',
    summary:
      'Restore publication of an Admin-unpublished individual Lecture inside a non-draft Course (Admin)',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: AdminCourseDetailResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid courseId or lectureId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Non-draft Course or Lecture not found',
  })
  @ApiConflictResponse({ description: 'Lecture is already published' })
  republishLecture(
    @Param('courseId') rawCourseId: string,
    @Param('lectureId') rawLectureId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminCourseDetailResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const courseId = parseWithZod(courseIdSchema, rawCourseId);
    const lectureId = parseWithZod(lectureIdSchema, rawLectureId);
    return this.adminCoursesService.republishLecture(courseId, lectureId);
  }
}
