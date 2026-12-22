import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Inject,
  Put,
  Query,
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
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  confirmRefundSchema,
  type CurrentUser as User,
  refundReceiptQuerySchema,
  updateRefundPolicySchema,
} from '@ma3afer/shared';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { AdminRefundsService } from './admin-refunds.service';
import {
  ConfirmRefundDto,
  RefundEligibilityResponseDto,
  RefundPolicySettingsDto,
  UpdateRefundPolicyDto,
} from './refunds.dto';

@ApiTags('admin-refunds')
@Roles(UserRole.ADMIN)
@Controller('admin/refunds')
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({ description: 'Admin role required' })
export class AdminRefundsController {
  constructor(
    private readonly refundsService: AdminRefundsService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get('policy')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'getRefundPolicySettings',
    summary:
      'Read Earning hold days and configured Refund watch percentage threshold (Admin)',
  })
  @ApiOkResponse({ type: RefundPolicySettingsDto })
  getPolicy(): Promise<RefundPolicySettingsDto> {
    return this.refundsService.getPolicy();
  }

  @Put('policy')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'updateRefundPolicySettings',
    summary:
      'Update Earning hold days and Refund watch percentage threshold (Admin)',
  })
  @ApiBody({ type: UpdateRefundPolicyDto })
  @ApiOkResponse({ type: RefundPolicySettingsDto })
  @ApiBadRequestResponse({
    description: 'Invalid Earning hold period or Refund watch threshold',
  })
  updatePolicy(
    @Req() req: Request,
    @Body() body: unknown,
  ): Promise<RefundPolicySettingsDto> {
    assertAllowedOrigin(req, this.config);
    return this.refundsService.updatePolicy(
      parseWithZod(updateRefundPolicySchema, body),
    );
  }

  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'confirmPurchaseRefund',
    summary:
      'Recheck eligibility and refund a Purchase to the Student Wallet (Admin)',
  })
  @ApiBody({ type: ConfirmRefundDto })
  @ApiOkResponse({ type: RefundEligibilityResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid Purchase ID' })
  @ApiNotFoundResponse({ description: 'Purchase not found' })
  @ApiConflictResponse({
    description: 'Purchase no longer eligible for a Refund',
  })
  confirmRefund(
    @CurrentUser() admin: User,
    @Req() req: Request,
    @Body() body: unknown,
  ): Promise<RefundEligibilityResponseDto> {
    assertAllowedOrigin(req, this.config);
    const { purchaseId } = parseWithZod(confirmRefundSchema, body);
    return this.refundsService.confirmRefund(admin.id, purchaseId);
  }

  @Get('eligibility')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'checkPurchaseRefundEligibility',
    summary:
      'Check Refund eligibility for a Lecture or Package Purchase by receipt without mutating state (Admin)',
  })
  @ApiQuery({
    name: 'receipt',
    type: String,
    required: true,
    description:
      'Purchase receipt Transaction ID, Purchase ID, or Content Code (excluded).',
  })
  @ApiOkResponse({ type: RefundEligibilityResponseDto })
  @ApiBadRequestResponse({
    description: 'Missing or invalid receipt identifier',
  })
  @ApiNotFoundResponse({
    description: 'Purchase receipt not found',
  })
  @ApiConflictResponse({
    description:
      'Content Code redemption or Purchase inconsistent with its Ledger Entries',
  })
  checkEligibility(
    @Query('receipt') rawReceipt: string | undefined,
  ): Promise<RefundEligibilityResponseDto> {
    const { receipt } = parseWithZod(refundReceiptQuerySchema, {
      receipt: rawReceipt ?? '',
    });
    return this.refundsService.checkEligibility(receipt);
  }
}
