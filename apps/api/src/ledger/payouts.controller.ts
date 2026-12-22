import {
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiBadRequestResponse,
  ApiBody,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiNotFoundResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  setPayoutMinimumSchema,
  decidePayoutSchema,
  recordPayoutSchema,
  PAYOUT_DECISIONS,
  PAYOUT_REFERENCE_MAX_LENGTH,
  submitPayoutSchema,
  type CurrentUser as User,
} from '@ma3afer/shared';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { Roles, RequireApprovedTeacher, CurrentUser } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import {
  SubmitPayoutDto,
  PayoutRequestDto,
  PendingPayoutDto,
  ApprovedPayoutDto,
  PayoutDecisionReceiptDto,
  PayoutPaymentReceiptDto,
  PayoutMinimumDto,
  SetPayoutMinimumDto,
} from './payouts.dto';
import { PayoutsService } from './payouts.service';

@ApiTags('admin-payouts')
@Roles(UserRole.ADMIN)
@Controller('admin/payouts')
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({ description: 'Admin role required' })
export class AdminPayoutsController {
  constructor(
    private readonly payouts: PayoutsService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get('requests')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: [PendingPayoutDto] })
  pending() {
    return this.payouts.queue('REQUESTED');
  }

  @Get('requests/approved')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: [ApprovedPayoutDto] })
  approved() {
    return this.payouts.queue('APPROVED');
  }

  @Put('requests/:id/decision')
  @Header('Cache-Control', 'private, no-store')
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['status'],
      additionalProperties: false,
      properties: { status: { type: 'string', enum: [...PAYOUT_DECISIONS] } },
    },
  })
  @ApiOkResponse({ type: PayoutDecisionReceiptDto })
  @ApiBadRequestResponse({ description: 'Invalid request ID or decision' })
  @ApiNotFoundResponse({ description: 'Payout Request not found' })
  @ApiConflictResponse({ description: 'Payout Request already reviewed' })
  decide(
    @CurrentUser() admin: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    assertAllowedOrigin(req, this.config);
    return this.payouts.decide(
      id,
      admin.id,
      parseWithZod(decidePayoutSchema, body).status,
    );
  }

  @Put('requests/:id/payment')
  @Header('Cache-Control', 'private, no-store')
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['reference'],
      additionalProperties: false,
      properties: {
        reference: {
          type: 'string',
          minLength: 1,
          maxLength: PAYOUT_REFERENCE_MAX_LENGTH,
        },
      },
    },
  })
  @ApiOkResponse({ type: PayoutPaymentReceiptDto })
  @ApiBadRequestResponse({
    description: 'Invalid request ID or transfer reference',
  })
  @ApiNotFoundResponse({ description: 'Payout Request not found' })
  @ApiConflictResponse({
    description: 'Request not approved or conflicting payment',
  })
  recordPayment(
    @CurrentUser() admin: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    assertAllowedOrigin(req, this.config);
    return this.payouts.recordPayment(
      id,
      admin.id,
      parseWithZod(recordPayoutSchema, body).reference,
    );
  }

  @Get('minimum')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: PayoutMinimumDto })
  minimum() {
    return this.payouts.minimum();
  }

  @Put('minimum')
  @Header('Cache-Control', 'private, no-store')
  @ApiBody({ type: SetPayoutMinimumDto })
  @ApiOkResponse({ type: PayoutMinimumDto })
  @ApiBadRequestResponse({
    description: 'Expected a positive minimum in integer piasters',
  })
  setMinimum(@Body() body: unknown, @Req() req: Request) {
    assertAllowedOrigin(req, this.config);
    return this.payouts.setMinimum(
      parseWithZod(setPayoutMinimumSchema, body).minimumPayoutPiasters,
    );
  }
}

@ApiTags('teacher-payouts')
@Roles(UserRole.TEACHER)
@RequireApprovedTeacher()
@Controller('teacher/payout-requests')
export class TeacherPayoutsController {
  constructor(
    private readonly payouts: PayoutsService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Post()
  @Header('Cache-Control', 'private, no-store')
  @ApiBody({ type: SubmitPayoutDto })
  @ApiCreatedResponse({ type: PayoutRequestDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Approved Teacher submitting their own request required',
  })
  @ApiBadRequestResponse({ description: 'Invalid Payout Request' })
  @ApiConflictResponse({
    description: 'Changed terms, ineligible amount or conflicting retry',
  })
  submit(
    @CurrentUser() user: User,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    assertAllowedOrigin(req, this.config);
    return this.payouts.submit(user.id, parseWithZod(submitPayoutSchema, body));
  }
}
