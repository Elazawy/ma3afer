import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  deviceIdSchema,
  type CurrentUser as SharedCurrentUser,
} from '@ma3afer/shared';
import type { Request, Response } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { clearSessionCookies } from '../auth/auth-cookies';
import { CurrentDeviceId, CurrentUser } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import {
  DeviceListResponseDto,
  SelfRemoveDeviceResponseDto,
} from './devices.dto';
import { DevicesService } from './devices.service';

@ApiTags('devices')
@Controller('devices')
export class DevicesController {
  constructor(
    private readonly devicesService: DevicesService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get()
  @ApiOperation({
    operationId: 'listRegisteredDevices',
    summary:
      'List active Registered Devices and 30-day self-removal status for the current user',
  })
  @ApiOkResponse({ type: DeviceListResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Onboarding required' })
  listRegisteredDevices(
    @CurrentUser() user: SharedCurrentUser,
    @CurrentDeviceId() currentDeviceId: string | null,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DeviceListResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    return this.devicesService.listUserDevices(user, currentDeviceId);
  }

  @Delete(':deviceId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'removeRegisteredDevice',
    summary:
      'Self-remove one Registered Device (1 per 30 days for Students) and immediately revoke its sessions',
  })
  @ApiParam({ name: 'deviceId', type: String, format: 'uuid' })
  @ApiOkResponse({ type: SelfRemoveDeviceResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: '30-day self-removal cooldown active or untrusted origin',
  })
  @ApiNotFoundResponse({ description: 'Registered Device not found' })
  async removeRegisteredDevice(
    @Param('deviceId') rawDeviceId: string,
    @CurrentUser() user: SharedCurrentUser,
    @CurrentDeviceId() currentDeviceId: string | null,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SelfRemoveDeviceResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);

    const deviceId = parseWithZod(deviceIdSchema, rawDeviceId);
    const result = await this.devicesService.selfRemoveDevice(
      user.id,
      deviceId,
      currentDeviceId,
    );

    if (result.removedCurrentDevice) {
      clearSessionCookies(res, this.config);
    }

    return result;
  }
}
