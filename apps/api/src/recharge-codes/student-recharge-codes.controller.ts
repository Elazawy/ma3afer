import { Body, Controller, Header, Inject, Post, Req } from '@nestjs/common';
import {
  ApiBody,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  redeemRechargeCodeSchema,
  type CurrentUser as User,
} from '@ma3afer/shared';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { StudentWalletDto } from '../ledger/wallet.controller';
import { RechargeCodesService } from './recharge-codes.service';

class RedeemRechargeCodeDto {
  @ApiProperty()
  code!: string;
}

@ApiTags('student')
@Controller('student/recharge-codes')
export class StudentRechargeCodesController {
  constructor(
    private readonly codes: RechargeCodesService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Post('redeem')
  @Roles(UserRole.STUDENT)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ operationId: 'redeemRechargeCode' })
  @ApiBody({ type: RedeemRechargeCodeDto })
  @ApiBadRequestResponse({ description: 'Invalid Recharge Code or request' })
  @ApiConflictResponse({
    description: 'Already redeemed, revoked or expired Recharge Code',
  })
  @ApiCreatedResponse({ type: StudentWalletDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description:
      'Onboarded Student, trusted origin and Verified Phone required',
  })
  redeem(
    @CurrentUser() user: User,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    assertAllowedOrigin(req, this.config);
    const { code } = parseWithZod(redeemRechargeCodeSchema, body);
    return this.codes.redeem(user.id, code);
  }
}
