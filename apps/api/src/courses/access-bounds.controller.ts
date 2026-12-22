import {
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Put,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  contentLimitsSchema,
  accessExpiryBoundsSchema,
  viewLimitBoundsSchema,
  PLATFORM_SETTING_DEFAULT_ID,
} from '@ma3afer/shared';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { contentLimitsQuery } from './platform-settings';
import {
  AccessExpiryBoundsDto,
  ContentLimitsDto,
  ViewLimitBoundsDto,
} from './courses.dto';

const bounds = {
  where: { id: PLATFORM_SETTING_DEFAULT_ID },
  select: { maxEarlyExpiryDays: true, maxLateExpiryDays: true },
} as const;

const viewBounds = {
  where: bounds.where,
  select: { minViewLimit: true, maxViewLimit: true },
} as const;

@ApiTags('admin-courses')
@Roles(UserRole.ADMIN)
@Controller('admin')
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({ description: 'Admin role required' })
export class AccessBoundsController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get('content-limits')
  @ApiOkResponse({ type: ContentLimitsDto })
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'getContentLimits' })
  readContentLimits() {
    return this.prisma.platformSetting.findUniqueOrThrow(contentLimitsQuery);
  }

  @Put('content-limits')
  @ApiOkResponse({ type: ContentLimitsDto })
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'setContentLimits' })
  @ApiBody({ type: ContentLimitsDto })
  @ApiBadRequestResponse({
    description: 'Invalid price, expiry or view limits',
  })
  updateContentLimits(@Req() req: Request, @Body() body: unknown) {
    assertAllowedOrigin(req, this.config);
    return this.prisma.platformSetting.update({
      ...contentLimitsQuery,
      data: parseWithZod(contentLimitsSchema, body),
    });
  }

  @Get('access-expiry-bounds')
  @ApiOkResponse({ type: AccessExpiryBoundsDto })
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'getAccessExpiryBounds' })
  read() {
    return this.prisma.platformSetting.findUniqueOrThrow(bounds);
  }

  @Put('access-expiry-bounds')
  @ApiOkResponse({ type: AccessExpiryBoundsDto })
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'setAccessExpiryBounds',
    summary:
      'Limit future Teacher edits relative to the end of the Academic Year',
  })
  @ApiBody({ type: AccessExpiryBoundsDto })
  @ApiBadRequestResponse({ description: 'Invalid number of days' })
  update(@Req() req: Request, @Body() body: unknown) {
    assertAllowedOrigin(req, this.config);
    return this.prisma.platformSetting.update({
      ...bounds,
      data: parseWithZod(accessExpiryBoundsSchema, body),
    });
  }

  @Get('view-limit-bounds')
  @ApiOkResponse({ type: ViewLimitBoundsDto })
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'getViewLimitBounds' })
  readViewBounds() {
    return this.prisma.platformSetting.findUniqueOrThrow(viewBounds);
  }

  @Put('view-limit-bounds')
  @ApiOkResponse({ type: ViewLimitBoundsDto })
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'setViewLimitBounds',
    summary: 'Bound future Teacher edits to per-Video view limits',
  })
  @ApiBody({ type: ViewLimitBoundsDto })
  @ApiBadRequestResponse({ description: 'Invalid view limit range' })
  updateViewBounds(@Req() req: Request, @Body() body: unknown) {
    assertAllowedOrigin(req, this.config);
    return this.prisma.platformSetting.update({
      ...viewBounds,
      data: parseWithZod(viewLimitBoundsSchema, body),
    });
  }
}
