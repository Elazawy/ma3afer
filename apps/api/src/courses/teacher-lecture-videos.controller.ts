import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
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
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  courseIdSchema,
  lectureIdSchema,
  lectureItemIdSchema,
  type CurrentUser as SharedCurrentUser,
} from '@ma3afer/shared';
import type { Request, Response } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, RequireApprovedTeacher, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { CourseOutlineResponseDto } from './course-outline.dto';
import { parseLecturePathParams } from './lecture-item-controller.helpers';
import {
  CreateLectureVideoItemDto,
  LectureItemMutationResponseDto,
  LectureVideoUploadResponseDto,
  LectureVideoViewCountDto,
  ReorderLectureItemsDto,
  ReportLectureVideoUploadFailureDto,
  RetryLectureVideoUploadDto,
  TeacherVideoPlaybackResponseDto,
} from './lecture-videos.dto';
import { TeacherLectureVideosService } from './teacher-lecture-videos.service';

@ApiTags('teacher-courses')
@Roles(UserRole.TEACHER)
@RequireApprovedTeacher()
@Controller('teacher/courses')
export class TeacherLectureVideosController {
  constructor(
    private readonly lectureVideosService: TeacherLectureVideosService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get(':courseId/lectures/:lectureId/view-counts')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'listLectureVideoViewCounts',
    summary: 'List qualifying Video View Counts for an owned Lecture',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: [LectureVideoViewCountDto] })
  @ApiBadRequestResponse({ description: 'Invalid Course or Lecture ID' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Approved Teacher role required' })
  @ApiNotFoundResponse({ description: 'Owned Lecture not found' })
  listLectureVideoViewCounts(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') courseId: string,
    @Param('lectureId') lectureId: string,
  ): Promise<LectureVideoViewCountDto[]> {
    return this.lectureVideosService.listViewCounts(
      user.id,
      parseWithZod(courseIdSchema, courseId),
      parseWithZod(lectureIdSchema, lectureId),
    );
  }

  @Post(':courseId/sections/:sectionId/lectures/:lectureId/items/videos')
  @ApiOperation({
    operationId: 'createLectureVideoItem',
    summary:
      'Create a Video Lecture Item and issue scoped Bunny Stream direct TUS upload credentials',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiBody({ type: CreateLectureVideoItemDto })
  @ApiCreatedResponse({ type: LectureVideoUploadResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid IDs or Video Lecture Item payload',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Owned Course, Section, or Lecture not found',
  })
  @ApiConflictResponse({ description: 'Course is no longer in DRAFT status' })
  @ApiServiceUnavailableResponse({
    description: 'Bunny Stream provider is unavailable or unconfigured',
  })
  createLectureVideoItem(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Param('lectureId') rawLectureId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LectureVideoUploadResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const { courseId, sectionId, lectureId } = parseLecturePathParams(
      rawCourseId,
      rawSectionId,
      rawLectureId,
    );
    return this.lectureVideosService.createVideoItem(
      user.id,
      courseId,
      sectionId,
      lectureId,
      body,
    );
  }

  @Put(':courseId/sections/:sectionId/lectures/:lectureId/items/reorder')
  @ApiOperation({
    operationId: 'reorderLectureItems',
    summary:
      'Reorder all Lecture Items inside a Lecture of an owned DRAFT Course',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiBody({ type: ReorderLectureItemsDto })
  @ApiOkResponse({ type: CourseOutlineResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid IDs or mismatched Lecture Item IDs',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Owned Course, Section, or Lecture not found',
  })
  @ApiConflictResponse({ description: 'Course is no longer in DRAFT status' })
  reorderLectureItems(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Param('lectureId') rawLectureId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CourseOutlineResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const { courseId, sectionId, lectureId } = parseLecturePathParams(
      rawCourseId,
      rawSectionId,
      rawLectureId,
    );
    return this.lectureVideosService.reorderItems(
      user.id,
      courseId,
      sectionId,
      lectureId,
      body,
    );
  }

  @Post(
    ':courseId/sections/:sectionId/lectures/:lectureId/items/:itemId/video/upload-complete',
  )
  @HttpCode(200)
  @ApiOperation({
    operationId: 'completeLectureVideoUpload',
    summary:
      'Transition an UPLOADING Video Lecture Item to PROCESSING after direct Bunny TUS upload finishes',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiParam({ name: 'itemId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: LectureItemMutationResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid resource IDs' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Owned Course, Section, Lecture, or Video Item not found',
  })
  @ApiConflictResponse({ description: 'Course is no longer in DRAFT status' })
  completeLectureVideoUpload(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Param('lectureId') rawLectureId: string,
    @Param('itemId') rawItemId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LectureItemMutationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const { courseId, sectionId, lectureId } = parseLecturePathParams(
      rawCourseId,
      rawSectionId,
      rawLectureId,
    );
    const itemId = parseWithZod(lectureItemIdSchema, rawItemId);
    return this.lectureVideosService.completeVideoUpload(
      user.id,
      courseId,
      sectionId,
      lectureId,
      itemId,
    );
  }

  @Post(
    ':courseId/sections/:sectionId/lectures/:lectureId/items/:itemId/video/upload-failed',
  )
  @HttpCode(200)
  @ApiOperation({
    operationId: 'failLectureVideoUpload',
    summary:
      'Mark an UPLOADING Video Lecture Item as FAILED when browser direct upload fails',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiParam({ name: 'itemId', type: String, format: 'uuid' })
  @ApiBody({ type: ReportLectureVideoUploadFailureDto, required: false })
  @ApiOkResponse({ type: LectureItemMutationResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid resource IDs or failure reason',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Owned Course, Section, Lecture, or Video Item not found',
  })
  @ApiConflictResponse({ description: 'Course is no longer in DRAFT status' })
  failLectureVideoUpload(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Param('lectureId') rawLectureId: string,
    @Param('itemId') rawItemId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LectureItemMutationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const { courseId, sectionId, lectureId } = parseLecturePathParams(
      rawCourseId,
      rawSectionId,
      rawLectureId,
    );
    const itemId = parseWithZod(lectureItemIdSchema, rawItemId);
    return this.lectureVideosService.failVideoUpload(
      user.id,
      courseId,
      sectionId,
      lectureId,
      itemId,
      body,
    );
  }

  @Post(
    ':courseId/sections/:sectionId/lectures/:lectureId/items/:itemId/video/retry',
  )
  @HttpCode(200)
  @ApiOperation({
    operationId: 'retryLectureVideoUpload',
    summary:
      'Issue fresh Bunny Stream direct upload credentials on the same Video Lecture Item after failure',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiParam({ name: 'itemId', type: String, format: 'uuid' })
  @ApiBody({ type: RetryLectureVideoUploadDto, required: false })
  @ApiOkResponse({ type: LectureVideoUploadResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid resource IDs or retry payload',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Owned Course, Section, Lecture, or Video Item not found',
  })
  @ApiConflictResponse({
    description:
      'Course is no longer in DRAFT status or Video cannot be retried in current state',
  })
  @ApiServiceUnavailableResponse({
    description: 'Bunny Stream provider is unavailable or unconfigured',
  })
  retryLectureVideoUpload(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Param('lectureId') rawLectureId: string,
    @Param('itemId') rawItemId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LectureVideoUploadResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const { courseId, sectionId, lectureId } = parseLecturePathParams(
      rawCourseId,
      rawSectionId,
      rawLectureId,
    );
    const itemId = parseWithZod(lectureItemIdSchema, rawItemId);
    return this.lectureVideosService.retryVideoUpload(
      user.id,
      courseId,
      sectionId,
      lectureId,
      itemId,
      body,
    );
  }

  @Post(
    ':courseId/sections/:sectionId/lectures/:lectureId/items/:itemId/video/sync',
  )
  @HttpCode(200)
  @ApiOperation({
    operationId: 'syncLectureVideoStatus',
    summary:
      'Refresh a Video Lecture Item processing and DRM preparation status from Bunny Stream',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiParam({ name: 'itemId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: LectureItemMutationResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid resource IDs' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Owned Course, Section, Lecture, or Video Item not found',
  })
  @ApiServiceUnavailableResponse({
    description: 'Bunny Stream provider is unavailable or unconfigured',
  })
  syncLectureVideoStatus(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Param('lectureId') rawLectureId: string,
    @Param('itemId') rawItemId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LectureItemMutationResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const { courseId, sectionId, lectureId } = parseLecturePathParams(
      rawCourseId,
      rawSectionId,
      rawLectureId,
    );
    const itemId = parseWithZod(lectureItemIdSchema, rawItemId);
    return this.lectureVideosService.syncVideoStatus(
      user.id,
      courseId,
      sectionId,
      lectureId,
      itemId,
    );
  }

  @Post(
    ':courseId/sections/:sectionId/lectures/:lectureId/items/:itemId/video/playback',
  )
  @HttpCode(200)
  @ApiOperation({
    operationId: 'authorizeTeacherVideoPlayback',
    summary:
      'Authorize signed Bunny Stream embed preview playback for a READY DRM Video owned by the Teacher',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiParam({ name: 'itemId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: TeacherVideoPlaybackResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid resource IDs' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Owned Course, Section, Lecture, or Video Item not found',
  })
  @ApiConflictResponse({
    description: 'Video processing and DRM preparation are not ready yet',
  })
  @ApiServiceUnavailableResponse({
    description: 'Bunny Stream playback signing is unavailable or unconfigured',
  })
  authorizeTeacherVideoPlayback(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Param('lectureId') rawLectureId: string,
    @Param('itemId') rawItemId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherVideoPlaybackResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const { courseId, sectionId, lectureId } = parseLecturePathParams(
      rawCourseId,
      rawSectionId,
      rawLectureId,
    );
    const itemId = parseWithZod(lectureItemIdSchema, rawItemId);
    return this.lectureVideosService.authorizePlayback(
      user.id,
      courseId,
      sectionId,
      lectureId,
      itemId,
    );
  }
}
