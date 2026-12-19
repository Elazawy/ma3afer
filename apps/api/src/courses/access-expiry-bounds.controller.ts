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
  accessExpiryBoundsSchema,
  PLATFORM_SETTING_DEFAULT_ID,
} from '@ma3afer/shared';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AccessExpiryBoundsDto } from './courses.dto';

const bounds = {
  where: { id: PLATFORM_SETTING_DEFAULT_ID },
  select: { maxEarlyExpiryDays: true, maxLateExpiryDays: true },
} as const;

@ApiTags('admin-courses')
@Roles(UserRole.ADMIN)
@Controller('admin/access-expiry-bounds')
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({ description: 'Admin role required' })
export class AccessExpiryBoundsController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get()
  @ApiOkResponse({ type: AccessExpiryBoundsDto })
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ operationId: 'getAccessExpiryBounds' })
  read() {
    return this.prisma.platformSetting.findUniqueOrThrow(bounds);
  }

  @Put()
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
}
