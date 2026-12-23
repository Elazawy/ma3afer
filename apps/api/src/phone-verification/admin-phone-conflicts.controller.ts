import { Body, Controller, Header, Inject, Post, Req } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  PHONE_REVIEW_ACTIONS,
  resolvePhoneConflictSchema,
  type CurrentUser as User,
  type ResolvePhoneConflict,
} from '@ma3afer/shared';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { AdminPhoneConflictsService } from './admin-phone-conflicts.service';

class PhoneClaimDto {
  @ApiProperty({ format: 'uuid' })
  claimId!: string;

  @ApiProperty({ format: 'uuid' })
  claimantId!: string;

  @ApiProperty({ format: 'uuid' })
  holderId!: string;

  @ApiProperty()
  phone!: string;

  @ApiProperty({ enum: PHONE_REVIEW_ACTIONS })
  action!: ResolvePhoneConflict['action'];
}

class ResolvePhoneConflictDto extends PhoneClaimDto {
  @ApiPropertyOptional({
    description: 'Required for corrections, omitted for release',
  })
  replacementPhone?: string;
}

class PhoneReviewDto extends PhoneClaimDto {
  @ApiProperty({ format: 'uuid' })
  adminId!: string;

  @ApiProperty({ format: 'date-time' })
  reviewedAt!: string;

  @ApiProperty({ type: String, nullable: true })
  replacementPhone!: string | null;
}

@ApiTags('admin-phone-conflicts')
@Roles(UserRole.ADMIN)
@Controller('admin/phone-conflicts')
export class AdminPhoneConflictsController {
  constructor(
    private readonly service: AdminPhoneConflictsService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Post('resolve')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    operationId: 'resolvePhoneConflict',
    summary:
      'Record a reviewed phone correction without transferring verification',
  })
  @ApiBody({ type: ResolvePhoneConflictDto })
  @ApiCreatedResponse({ type: PhoneReviewDto })
  @ApiBadRequestResponse({
    description: 'Invalid decision or replacement number',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Admin role and trusted origin required',
  })
  @ApiConflictResponse({ description: 'Claim or holder changed since lookup' })
  resolve(
    @CurrentUser() admin: User,
    @Req() req: Request,
    @Body() body: unknown,
  ): Promise<PhoneReviewDto> {
    assertAllowedOrigin(req, this.config);
    return this.service.resolve(
      admin.id,
      parseWithZod(resolvePhoneConflictSchema, body),
    );
  }
}
