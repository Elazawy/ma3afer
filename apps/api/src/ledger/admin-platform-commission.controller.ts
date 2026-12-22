import {
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  Put,
  Req,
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
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  catalogEntityIdSchema,
  setGlobalCommissionSchema,
  setTeacherCommissionSchema,
} from '@ma3afer/shared';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { AdminPlatformCommissionService } from './admin-platform-commission.service';
import {
  PlatformCommissionSettingsDto,
  SetGlobalCommissionDto,
  SetTeacherCommissionDto,
  TeacherPlatformCommissionResponseDto,
} from './platform-commission.dto';

@ApiTags('admin-platform-commission')
@Roles(UserRole.ADMIN)
@Controller('admin/platform-commission')
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({ description: 'Admin role required' })
export class AdminPlatformCommissionController {
  constructor(
    private readonly commissionService: AdminPlatformCommissionService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'getPlatformCommissionSettings',
    summary:
      'Read global Platform Commission rate and per-Teacher overrides/effective rates (Admin)',
  })
  @ApiOkResponse({ type: PlatformCommissionSettingsDto })
  getSettings(): Promise<PlatformCommissionSettingsDto> {
    return this.commissionService.getSettings();
  }

  @Put()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'setGlobalPlatformCommission',
    summary: 'Update the global default Platform Commission rate (Admin)',
  })
  @ApiBody({ type: SetGlobalCommissionDto })
  @ApiOkResponse({ type: PlatformCommissionSettingsDto })
  @ApiBadRequestResponse({
    description: 'Invalid Platform Commission rate in basis points',
  })
  setGlobalRate(
    @Req() req: Request,
    @Body() body: unknown,
  ): Promise<PlatformCommissionSettingsDto> {
    assertAllowedOrigin(req, this.config);
    return this.commissionService.setGlobalRate(
      parseWithZod(setGlobalCommissionSchema, body),
    );
  }

  @Put('teachers/:teacherId')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'setTeacherPlatformCommission',
    summary:
      'Add, update, or clear (null) a per-Teacher Platform Commission override (Admin)',
  })
  @ApiParam({ name: 'teacherId', type: String, format: 'uuid' })
  @ApiBody({ type: SetTeacherCommissionDto })
  @ApiOkResponse({ type: TeacherPlatformCommissionResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid teacherId or Platform Commission rate',
  })
  @ApiNotFoundResponse({ description: 'Teacher account not found' })
  @ApiConflictResponse({
    description: 'Teacher Application is not in APPROVED status',
  })
  setTeacherOverride(
    @Param('teacherId') rawTeacherId: string,
    @Req() req: Request,
    @Body() body: unknown,
  ): Promise<TeacherPlatformCommissionResponseDto> {
    assertAllowedOrigin(req, this.config);
    const teacherId = parseWithZod(catalogEntityIdSchema, rawTeacherId);
    const input = parseWithZod(setTeacherCommissionSchema, body);
    return this.commissionService.setTeacherOverride(teacherId, input);
  }
}
