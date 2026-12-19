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
} from '@nestjs/common';
import { z } from 'zod';
import {
  ContentCodeBatchDto,
  ContentCodeWorkspaceDto,
  IssueContentCodeBatchDto,
  RevokeContentCodeDto,
} from './content-codes.dto';
import {
  ApiTags,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiBody,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiConflictResponse,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import {
  issueContentCodeBatchSchema,
  type CurrentUser as User,
} from '@ma3afer/shared';
import { CurrentUser, RequireApprovedTeacher, Roles } from '../auth/decorators';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { ContentCodesService } from './content-codes.service';

@ApiTags('teacher-content-codes')
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({ description: 'Approved Teacher required' })
@RequireApprovedTeacher()
@Roles(UserRole.TEACHER)
@Controller('teacher/content-code-batches')
export class ContentCodesController {
  constructor(
    private readonly batches: ContentCodesService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: ContentCodeWorkspaceDto })
  list(@CurrentUser() user: User) {
    return this.batches.list(user.id);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: ContentCodeBatchDto })
  @ApiNotFoundResponse({ description: 'Batch not found' })
  detail(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.batches.detail(user.id, id);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  @ApiBody({ type: IssueContentCodeBatchDto })
  @ApiCreatedResponse({ type: ContentCodeBatchDto })
  @ApiBadRequestResponse({ description: 'Invalid batch terms or expiry' })
  @ApiConflictResponse({
    description:
      'Offer changed, insufficient available Earnings or conflicting retry',
  })
  issue(@CurrentUser() user: User, @Body() body: unknown, @Req() req: Request) {
    assertAllowedOrigin(req, this.config);
    return this.batches.issue(
      user.id,
      parseWithZod(issueContentCodeBatchSchema, body),
    );
  }

  @Post(':id/revoke')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiBody({ type: RevokeContentCodeDto })
  @ApiOkResponse({ type: ContentCodeBatchDto })
  @ApiNotFoundResponse({ description: 'No matching active code' })
  revoke(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    assertAllowedOrigin(req, this.config);
    const { code } = parseWithZod(
      z.strictObject({ code: z.string().min(1).max(64) }),
      body,
    );
    return this.batches.revoke(user.id, id, code);
  }
}
