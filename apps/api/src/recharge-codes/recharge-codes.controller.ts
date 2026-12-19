import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { issueRechargeCodeBatchSchema } from '@ma3afer/shared';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { rechargeCsv, rechargePdf } from './recharge-code-exports';
import { RechargeCodesService } from './recharge-codes.service';
import {
  IssueBatchDto,
  BatchListDto,
  RechargeCodeBatchDto,
} from './recharge-codes.dto';

@ApiTags('admin-recharge-codes')
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({ description: 'Admin role required' })
@Roles(UserRole.ADMIN)
@Controller('admin/recharge-code-batches')
export class RechargeCodesController {
  constructor(
    private readonly batches: RechargeCodesService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: BatchListDto })
  list() {
    return this.batches.list();
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  @ApiBody({ type: IssueBatchDto })
  @ApiCreatedResponse({ type: RechargeCodeBatchDto })
  issue(@Body() body: unknown, @Req() req: Request) {
    assertAllowedOrigin(req, this.config);
    return this.batches.issue(parseWithZod(issueRechargeCodeBatchSchema, body));
  }

  @Post(':id/revoke')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: RechargeCodeBatchDto })
  revoke(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    assertAllowedOrigin(req, this.config);
    return this.batches.revoke(id);
  }

  @Get(':id/csv')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    content: { 'text/csv': { schema: { type: 'string', format: 'binary' } } },
  })
  async csv(@Param('id', ParseUUIDPipe) id: string) {
    const batch = await this.batches.detail(id);
    return new StreamableFile(rechargeCsv(batch), {
      type: 'text/csv; charset=utf-8',
      disposition: `attachment; filename="recharge-${id}.csv"`,
    });
  }

  @Get(':id/pdf')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    content: {
      'application/pdf': { schema: { type: 'string', format: 'binary' } },
    },
  })
  async pdf(@Param('id', ParseUUIDPipe) id: string) {
    const batch = await this.batches.detail(id);
    return new StreamableFile(await rechargePdf(batch), {
      type: 'application/pdf',
      disposition: `attachment; filename="recharge-${id}.pdf"`,
    });
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: RechargeCodeBatchDto })
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.batches.detail(id);
  }
}
