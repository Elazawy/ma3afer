import {
  Body,
  Controller,
  Header,
  HttpCode,
  Inject,
  Query,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBody,
  ApiProperty,
  ApiTags,
  ApiCreatedResponse,
  ApiOperation,
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiBadRequestResponse,
  ApiServiceUnavailableResponse,
  ApiConflictResponse,
} from '@nestjs/swagger';
import {
  TOP_UP_METHODS,
  startTopUpSchema,
  type CurrentUser as User,
  type StartTopUp,
} from '@ma3afer/shared';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, Public, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { paymobWebhookSchema } from './paymob-webhook';
import { TopUpDto } from './wallet.controller';
import { TopUpsService } from './top-ups.service';

class StartTopUpDto {
  @ApiProperty({ enum: TOP_UP_METHODS })
  method!: StartTopUp['method'];

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 2147483647 })
  amountPiasters!: number;
}

@ApiTags('student')
@Controller()
export class TopUpsController {
  constructor(
    private readonly topUps: TopUpsService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Post('student/top-ups')
  @Roles(UserRole.STUDENT)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'startTopUp',
    summary: 'Create a pending Paymob sandbox Top-Up',
  })
  @ApiCreatedResponse({ type: TopUpDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiBadRequestResponse({ description: 'Invalid amount or method' })
  @ApiForbiddenResponse({
    description: 'Verified Phone, Student role and trusted origin required',
  })
  @ApiServiceUnavailableResponse({
    description: 'Sandbox checkout unavailable',
  })
  @ApiBody({ type: StartTopUpDto })
  start(@CurrentUser() user: User, @Body() body: unknown, @Req() req: Request) {
    assertAllowedOrigin(req, this.config);
    return this.topUps.start(user, parseWithZod(startTopUpSchema, body));
  }

  @Public()
  @Post('webhooks/paymob')
  @HttpCode(200)
  @ApiOperation({
    operationId: 'processPaymobWebhook',
    summary: 'Process a signed Paymob transaction callback',
  })
  @ApiUnauthorizedResponse({ description: 'Invalid signature' })
  @ApiBadRequestResponse({ description: 'Invalid or mismatched transaction' })
  @ApiConflictResponse({
    description: 'Transaction ID belongs to another Top-Up',
  })
  @ApiOkResponse({ description: 'Callback processed or already handled' })
  @ApiBody({ schema: paymobWebhookSchema as { type: 'object' } })
  webhook(@Body() body: unknown, @Query('hmac') hmac: string) {
    return this.topUps.process(body, hmac);
  }
}
