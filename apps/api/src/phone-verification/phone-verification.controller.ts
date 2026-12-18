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
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  PHONE_CODE_LENGTH,
  confirmPhoneSchema,
  type CurrentUser as User,
} from '@ma3afer/shared';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { PhoneVerificationService } from './phone-verification.service';

class PhoneVerificationErrorDto {
  @ApiProperty()
  statusCode!: number;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  message!: string;
}

class PhoneVerificationDto {
  @ApiProperty({ format: 'uuid' })
  profileId!: string;

  @ApiProperty()
  phone!: string;

  @ApiProperty()
  phoneVerified!: boolean;
}

class ConfirmPhoneDto {
  @ApiProperty({ minLength: PHONE_CODE_LENGTH, maxLength: PHONE_CODE_LENGTH })
  code!: string;
}

@ApiTags('student')
@Controller('student/phone-verification')
@Roles(UserRole.STUDENT)
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({
  description: 'Onboarded Student and trusted origin required',
})
export class PhoneVerificationController {
  constructor(
    private readonly verification: PhoneVerificationService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Post('request')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'requestPhoneVerification',
    summary:
      'Send a WhatsApp code unless the Student already has a Verified Phone',
  })
  @ApiOkResponse({ type: PhoneVerificationDto })
  @ApiTooManyRequestsResponse({
    type: PhoneVerificationErrorDto,
    description: 'Wait before requesting another code',
  })
  @ApiServiceUnavailableResponse({
    type: PhoneVerificationErrorDto,
    description: 'WhatsApp delivery unavailable',
  })
  request(@CurrentUser() user: User, @Req() req: Request) {
    assertAllowedOrigin(req, this.config);
    return this.verification.request(user.id);
  }

  @Post('confirm')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'confirmPhoneVerification',
    summary: 'Claim the challenged phone with a one-time code',
  })
  @ApiBody({ type: ConfirmPhoneDto })
  @ApiOkResponse({ type: PhoneVerificationDto })
  @ApiBadRequestResponse({
    type: PhoneVerificationErrorDto,
    description: 'Invalid or expired code',
  })
  @ApiConflictResponse({
    type: PhoneVerificationErrorDto,
    description: 'Phone already verified by another Student',
  })
  confirm(
    @CurrentUser() user: User,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    assertAllowedOrigin(req, this.config);
    return this.verification.confirm(
      user.id,
      parseWithZod(confirmPhoneSchema, body).code,
    );
  }
}
