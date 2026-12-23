import {
  Body,
  Controller,
  Header,
  HttpCode,
  Inject,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  studentDeviceSearchSchema,
  resetStudentDevicesSchema,
  type CurrentUser as User,
} from '@ma3afer/shared';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { AdminStudentDevicesService } from './admin-student-devices.service';
import {
  ResetStudentDevicesDto,
  StudentDeviceAccountDto,
  StudentDeviceSearchDto,
  StudentDeviceSearchResultDto,
} from './devices.dto';

@ApiTags('admin-student-devices')
@Roles(UserRole.ADMIN)
@Controller('admin/student-devices')
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({ description: 'Admin role and trusted origin required' })
export class AdminStudentDevicesController {
  constructor(
    private readonly service: AdminStudentDevicesService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  // Keep phone numbers and email addresses out of request URLs.
  @Post('search')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'searchStudentDevices',
    summary: 'Find Students and their active Registered Devices',
  })
  @ApiBody({ type: StudentDeviceSearchDto })
  @ApiOkResponse({ type: StudentDeviceSearchResultDto })
  @ApiBadRequestResponse({ description: 'Invalid search term' })
  search(
    @Req() req: Request,
    @Body() body: unknown,
  ): Promise<StudentDeviceSearchResultDto> {
    assertAllowedOrigin(req, this.config);
    return this.service.search(
      parseWithZod(studentDeviceSearchSchema, body).query,
    );
  }

  @Post('reset')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'resetStudentDevices',
    summary:
      'Revoke selected Registered Devices without changing the self-removal cooldown',
  })
  @ApiBody({ type: ResetStudentDevicesDto })
  @ApiOkResponse({ type: StudentDeviceAccountDto })
  @ApiBadRequestResponse({ description: 'Invalid Student or device selection' })
  @ApiNotFoundResponse({
    description: 'Student or active Registered Device not found',
  })
  reset(
    @CurrentUser() admin: User,
    @Req() req: Request,
    @Body() body: unknown,
  ): Promise<StudentDeviceAccountDto> {
    assertAllowedOrigin(req, this.config);
    return this.service.reset(
      admin.id,
      parseWithZod(resetStudentDevicesSchema, body),
    );
  }
}
