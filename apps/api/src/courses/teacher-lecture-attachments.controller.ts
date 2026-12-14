import {
  Body,
  Controller,
  HttpCode,
  Inject,
  Param,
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
  ApiServiceUnavailableResponse,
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
import {
  CreateLectureAttachmentItemDto,
  LectureAttachmentUploadResponseDto,
  AttachmentUploadAttemptDto,
  RetryLectureAttachmentUploadDto,
  TeacherAttachmentAccessResponseDto,
} from './lecture-attachments.dto';
import { parseLecturePathParams } from './lecture-item-controller.helpers';
import { LectureItemMutationResponseDto } from './lecture-videos.dto';
import { TeacherLectureAttachmentsService } from './teacher-lecture-attachments.service';

@ApiTags('teacher-courses')
@Roles(UserRole.TEACHER)
@RequireApprovedTeacher()
@Controller('teacher/courses')
export class TeacherLectureAttachmentsController {
  constructor(
    private readonly attachmentsService: TeacherLectureAttachmentsService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Post(':courseId/sections/:sectionId/lectures/:lectureId/items/attachments')
  @ApiOperation({
    operationId: 'createLectureAttachmentItem',
    summary:
      'Create a PDF Attachment Lecture Item and issue scoped Bunny Storage direct upload authorization',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiBody({ type: CreateLectureAttachmentItemDto })
  @ApiCreatedResponse({ type: LectureAttachmentUploadResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid IDs or PDF Attachment Lecture Item payload',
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
    description: 'Bunny Storage provider is unavailable or unconfigured',
  })
  createLectureAttachmentItem(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Param('lectureId') rawLectureId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LectureAttachmentUploadResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const { courseId, sectionId, lectureId } = parseLecturePathParams(
      rawCourseId,
      rawSectionId,
      rawLectureId,
    );
    return this.attachmentsService.createAttachmentItem(
      { teacherId: user.id, courseId, sectionId, lectureId },
      body,
    );
  }

  @Post(
    ':courseId/sections/:sectionId/lectures/:lectureId/items/:itemId/attachment/upload-complete',
  )
  @HttpCode(200)
  @ApiOperation({
    operationId: 'completeLectureAttachmentUpload',
    summary:
      'Verify a direct Bunny Storage PDF upload via HEAD and transition the Attachment to READY',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiParam({ name: 'itemId', type: String, format: 'uuid' })
  @ApiBody({ type: AttachmentUploadAttemptDto })
  @ApiOkResponse({ type: LectureItemMutationResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid IDs or uploaded object failed PDF validation',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Owned Course, Section, Lecture, or Attachment Item not found',
  })
  @ApiConflictResponse({
    description:
      'Course is not DRAFT, upload is incomplete in storage, or state forbids completion',
  })
  @ApiServiceUnavailableResponse({
    description: 'Bunny Storage provider is unavailable or unconfigured',
  })
  completeLectureAttachmentUpload(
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
    return this.attachmentsService.completeAttachmentUpload(
      { teacherId: user.id, courseId, sectionId, lectureId, itemId },
      body,
    );
  }

  @Post(
    ':courseId/sections/:sectionId/lectures/:lectureId/items/:itemId/attachment/upload-failed',
  )
  @HttpCode(200)
  @ApiOperation({
    operationId: 'failLectureAttachmentUpload',
    summary:
      'Mark an UPLOADING PDF Attachment Item as FAILED when browser direct upload fails',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiParam({ name: 'itemId', type: String, format: 'uuid' })
  @ApiBody({ type: AttachmentUploadAttemptDto })
  @ApiOkResponse({ type: LectureItemMutationResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid resource IDs or upload attempt ID',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Owned Course, Section, Lecture, or Attachment Item not found',
  })
  @ApiConflictResponse({ description: 'Course is no longer in DRAFT status' })
  failLectureAttachmentUpload(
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
    return this.attachmentsService.failAttachmentUpload(
      { teacherId: user.id, courseId, sectionId, lectureId, itemId },
      body,
    );
  }

  @Post(
    ':courseId/sections/:sectionId/lectures/:lectureId/items/:itemId/attachment/retry',
  )
  @HttpCode(200)
  @ApiOperation({
    operationId: 'retryLectureAttachmentUpload',
    summary:
      'Issue fresh Bunny Storage direct upload credentials on the same Attachment Lecture Item after failure',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiParam({ name: 'itemId', type: String, format: 'uuid' })
  @ApiBody({ type: RetryLectureAttachmentUploadDto })
  @ApiOkResponse({ type: LectureAttachmentUploadResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid resource IDs or retry payload',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Owned Course, Section, Lecture, or Attachment Item not found',
  })
  @ApiConflictResponse({
    description:
      'Course is no longer in DRAFT status or Attachment cannot be retried in current state',
  })
  @ApiServiceUnavailableResponse({
    description: 'Bunny Storage provider is unavailable or unconfigured',
  })
  retryLectureAttachmentUpload(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Param('lectureId') rawLectureId: string,
    @Param('itemId') rawItemId: string,
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LectureAttachmentUploadResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const { courseId, sectionId, lectureId } = parseLecturePathParams(
      rawCourseId,
      rawSectionId,
      rawLectureId,
    );
    const itemId = parseWithZod(lectureItemIdSchema, rawItemId);
    return this.attachmentsService.retryAttachmentUpload(
      { teacherId: user.id, courseId, sectionId, lectureId, itemId },
      body,
    );
  }

  @Post(
    ':courseId/sections/:sectionId/lectures/:lectureId/items/:itemId/attachment/access',
  )
  @HttpCode(200)
  @ApiOperation({
    operationId: 'authorizeTeacherAttachmentAccess',
    summary:
      'Authorize a short-lived signed Bunny CDN access URL for a READY PDF Attachment owned by the Teacher',
  })
  @ApiParam({ name: 'courseId', type: String, format: 'uuid' })
  @ApiParam({ name: 'sectionId', type: String, format: 'uuid' })
  @ApiParam({ name: 'lectureId', type: String, format: 'uuid' })
  @ApiParam({ name: 'itemId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: TeacherAttachmentAccessResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid resource IDs' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Owned Course, Section, Lecture, or Attachment Item not found',
  })
  @ApiConflictResponse({
    description: 'Attachment upload is not complete yet',
  })
  @ApiServiceUnavailableResponse({
    description: 'Bunny CDN signing is unavailable or unconfigured',
  })
  authorizeTeacherAttachmentAccess(
    @CurrentUser() user: SharedCurrentUser,
    @Param('courseId') rawCourseId: string,
    @Param('sectionId') rawSectionId: string,
    @Param('lectureId') rawLectureId: string,
    @Param('itemId') rawItemId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<TeacherAttachmentAccessResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const { courseId, sectionId, lectureId } = parseLecturePathParams(
      rawCourseId,
      rawSectionId,
      rawLectureId,
    );
    const itemId = parseWithZod(lectureItemIdSchema, rawItemId);
    return this.attachmentsService.authorizeAttachmentAccess({
      teacherId: user.id,
      courseId,
      sectionId,
      lectureId,
      itemId,
    });
  }
}
