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
  StreamableFile,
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
  ApiProduces,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  ADMIN_TEACHER_APPLICATION_FILTER_STATUSES,
  NATIONAL_ID_ALLOWED_MIME_TYPES,
  catalogEntityIdSchema,
  type CurrentUser as SharedCurrentUser,
} from '@ma3afer/shared';
import type { Request, Response } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { AdminTeacherApplicationsService } from './admin-teacher-applications.service';
import { streamPrivateNationalIdResponse } from './national-id-file';
import {
  AdminTeacherApplicationDetailResponseDto,
  AdminTeacherApplicationListResponseDto,
  ApproveTeacherApplicationDto,
  RejectTeacherApplicationDto,
} from './teacher-application.dto';

@ApiTags('admin-teacher-applications')
@Roles(UserRole.ADMIN)
@Controller('admin/teacher-applications')
export class AdminTeacherApplicationsController {
  constructor(
    private readonly adminTeacherApplicationsService: AdminTeacherApplicationsService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get()
  @ApiOperation({
    operationId: 'listAdminTeacherApplications',
    summary:
      'List submitted, approved, and rejected Teacher Applications with status counts (Admin)',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: [...ADMIN_TEACHER_APPLICATION_FILTER_STATUSES],
  })
  @ApiOkResponse({ type: AdminTeacherApplicationListResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid status filter parameter' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  listApplications(
    @Query('status') status: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminTeacherApplicationListResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    return this.adminTeacherApplicationsService.listApplications(
      status !== undefined ? { status } : {},
    );
  }

  @Get(':applicationId')
  @ApiOperation({
    operationId: 'getAdminTeacherApplication',
    summary:
      'Retrieve full review details and requested Subject-Grade selections for a submitted Teacher Application (Admin)',
  })
  @ApiParam({ name: 'applicationId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: AdminTeacherApplicationDetailResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid applicationId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  @ApiNotFoundResponse({
    description: 'Submitted or reviewed Teacher Application not found',
  })
  getApplicationDetail(
    @Param('applicationId') rawApplicationId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminTeacherApplicationDetailResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    const applicationId = parseWithZod(catalogEntityIdSchema, rawApplicationId);
    return this.adminTeacherApplicationsService.getApplicationDetail(
      applicationId,
    );
  }

  @Get(':applicationId/national-id')
  @ApiOperation({
    operationId: 'downloadAdminTeacherApplicationNationalId',
    summary:
      'Retrieve private National ID evidence bytes for Admin review of a non-draft Teacher Application',
  })
  @ApiParam({ name: 'applicationId', type: String, format: 'uuid' })
  @ApiProduces(...NATIONAL_ID_ALLOWED_MIME_TYPES)
  @ApiOkResponse({
    schema: { type: 'string', format: 'binary' },
  })
  @ApiBadRequestResponse({ description: 'Invalid applicationId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  @ApiNotFoundResponse({
    description: 'Application or private National ID document not found',
  })
  async downloadNationalId(
    @Param('applicationId') rawApplicationId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const applicationId = parseWithZod(catalogEntityIdSchema, rawApplicationId);
    const file =
      await this.adminTeacherApplicationsService.getApplicationNationalIdObject(
        applicationId,
      );
    return streamPrivateNationalIdResponse(res, file);
  }

  @Post(':applicationId/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'approveTeacherApplication',
    summary:
      'Confirm manual phone check, approve a SUBMITTED Teacher Application, and grant unique Teaching Permissions (Admin)',
  })
  @ApiParam({ name: 'applicationId', type: String, format: 'uuid' })
  @ApiBody({ type: ApproveTeacherApplicationDto })
  @ApiOkResponse({ type: AdminTeacherApplicationDetailResponseDto })
  @ApiBadRequestResponse({
    description:
      'Validation error (phone check/permissions required) or invalid catalog selection',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Submitted Teacher Application not found',
  })
  @ApiConflictResponse({
    description: 'Submission has changed or is no longer awaiting review',
  })
  approveApplication(
    @Param('applicationId') rawApplicationId: string,
    @Body() body: unknown,
    @CurrentUser() admin: SharedCurrentUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminTeacherApplicationDetailResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const applicationId = parseWithZod(catalogEntityIdSchema, rawApplicationId);
    return this.adminTeacherApplicationsService.approveApplication(
      admin.id,
      applicationId,
      body,
    );
  }

  @Post(':applicationId/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'rejectTeacherApplication',
    summary:
      'Reject a SUBMITTED Teacher Application with feedback so the applicant can revise and resubmit (Admin)',
  })
  @ApiParam({ name: 'applicationId', type: String, format: 'uuid' })
  @ApiBody({ type: RejectTeacherApplicationDto })
  @ApiOkResponse({ type: AdminTeacherApplicationDetailResponseDto })
  @ApiBadRequestResponse({
    description: 'Validation error (rejection reason required)',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Submitted Teacher Application not found',
  })
  @ApiConflictResponse({
    description: 'Submission has changed or is no longer awaiting review',
  })
  rejectApplication(
    @Param('applicationId') rawApplicationId: string,
    @Body() body: unknown,
    @CurrentUser() admin: SharedCurrentUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminTeacherApplicationDetailResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const applicationId = parseWithZod(catalogEntityIdSchema, rawApplicationId);
    return this.adminTeacherApplicationsService.rejectApplication(
      admin.id,
      applicationId,
      body,
    );
  }
}
