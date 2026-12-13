import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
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
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  catalogEntityIdSchema,
  type CurrentUser as SharedCurrentUser,
} from '@ma3afer/shared';
import type { Request, Response } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { AdminTeachingPermissionsService } from './admin-teaching-permissions.service';
import {
  AdminApprovedTeacherListResponseDto,
  AdminTeacherPermissionsResponseDto,
  GrantTeachingPermissionDto,
  GrantTeachingPermissionResponseDto,
  RevokeTeachingPermissionResponseDto,
} from './teaching-permissions.dto';

@ApiTags('admin-teaching-permissions')
@Roles(UserRole.ADMIN)
@Controller('admin/teachers')
export class AdminTeachingPermissionsController {
  constructor(
    private readonly adminTeachingPermissionsService: AdminTeachingPermissionsService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get()
  @ApiOperation({
    operationId: 'listAdminApprovedTeachers',
    summary:
      'List approved Teachers with current Teaching Permission counts (Admin)',
  })
  @ApiOkResponse({ type: AdminApprovedTeacherListResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  listApprovedTeachers(
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminApprovedTeacherListResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    return this.adminTeachingPermissionsService.listApprovedTeachers();
  }

  @Get(':teacherId/permissions')
  @ApiOperation({
    operationId: 'getAdminTeacherPermissions',
    summary:
      'Retrieve active Subject-Grade Teaching Permissions for an approved Teacher (Admin)',
  })
  @ApiParam({ name: 'teacherId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: AdminTeacherPermissionsResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid teacherId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  @ApiNotFoundResponse({ description: 'Teacher account not found' })
  @ApiConflictResponse({
    description: 'Teacher Application is not in APPROVED status',
  })
  getTeacherPermissions(
    @Param('teacherId') rawTeacherId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminTeacherPermissionsResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    const teacherId = parseWithZod(catalogEntityIdSchema, rawTeacherId);
    return this.adminTeachingPermissionsService.getTeacherPermissions(
      teacherId,
    );
  }

  @Post(':teacherId/permissions')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    operationId: 'grantTeachingPermission',
    summary:
      'Grant one Subject-Grade Teaching Permission to an approved Teacher (Admin)',
  })
  @ApiParam({ name: 'teacherId', type: String, format: 'uuid' })
  @ApiBody({ type: GrantTeachingPermissionDto })
  @ApiCreatedResponse({ type: GrantTeachingPermissionResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid teacherId/payload or Subject-Grade not in catalog',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Teacher account not found' })
  @ApiConflictResponse({
    description:
      'Teacher is not approved or already holds this Teaching Permission',
  })
  grantPermission(
    @Param('teacherId') rawTeacherId: string,
    @Body() body: unknown,
    @CurrentUser() admin: SharedCurrentUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<GrantTeachingPermissionResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const teacherId = parseWithZod(catalogEntityIdSchema, rawTeacherId);
    return this.adminTeachingPermissionsService.grantPermission(
      admin.id,
      teacherId,
      body,
    );
  }

  @Delete(':teacherId/permissions/:permissionId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'revokeTeachingPermission',
    summary:
      'Revoke one Subject-Grade Teaching Permission from an approved Teacher (Admin)',
  })
  @ApiParam({ name: 'teacherId', type: String, format: 'uuid' })
  @ApiParam({ name: 'permissionId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: RevokeTeachingPermissionResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid teacherId or permissionId' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role required or untrusted origin',
  })
  @ApiNotFoundResponse({
    description: 'Teacher account or Teaching Permission not found',
  })
  @ApiConflictResponse({
    description: 'Teacher Application is not in APPROVED status',
  })
  revokePermission(
    @Param('teacherId') rawTeacherId: string,
    @Param('permissionId') rawPermissionId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<RevokeTeachingPermissionResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');
    assertAllowedOrigin(req, this.config);
    const teacherId = parseWithZod(catalogEntityIdSchema, rawTeacherId);
    const permissionId = parseWithZod(catalogEntityIdSchema, rawPermissionId);
    return this.adminTeachingPermissionsService.revokePermission(
      teacherId,
      permissionId,
    );
  }
}
