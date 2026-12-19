import {
  Body,
  ConflictException,
  Controller,
  Header,
  Inject,
  Post,
  Req,
} from '@nestjs/common';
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
  CONTENT_CODE_TARGETS,
  MAX_CONTENT_CODE_LENGTH,
  redeemContentCodeSchema,
  type CurrentUser as User,
} from '@ma3afer/shared';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { ContentCodeRedemptionService } from './content-code-redemption.service';

class RedeemContentCodeDto {
  @ApiProperty({ minLength: 1, maxLength: MAX_CONTENT_CODE_LENGTH })
  code!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Student shown when the code was entered. Must match the session if supplied.',
  })
  expectedUserId?: string;
}

class ContentCodeErrorDto {
  @ApiPropertyOptional()
  code?: string;

  @ApiProperty()
  message!: string;
}

class ContentCodeRedemptionDto {
  @ApiProperty({ enum: [...CONTENT_CODE_TARGETS] })
  targetType!: string;
  @ApiProperty({ format: 'uuid' })
  targetId!: string;
  @ApiProperty()
  title!: string;
  @ApiProperty({ format: 'uuid' })
  courseId!: string;
  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;
}

@ApiTags('student')
@Controller('student/content-codes')
export class StudentContentCodesController {
  constructor(
    private readonly codes: ContentCodeRedemptionService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Post('redeem')
  @Roles(UserRole.STUDENT)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ operationId: 'redeemContentCode' })
  @ApiBody({ type: RedeemContentCodeDto })
  @ApiCreatedResponse({ type: ContentCodeRedemptionDto })
  @ApiUnauthorizedResponse({
    type: ContentCodeErrorDto,
    description: 'Authentication required',
  })
  @ApiForbiddenResponse({
    type: ContentCodeErrorDto,
    description: 'Student, trusted origin and Verified Phone required',
  })
  @ApiBadRequestResponse({
    type: ContentCodeErrorDto,
    description: 'Invalid Content Code or request',
  })
  @ApiConflictResponse({
    type: ContentCodeErrorDto,
    description: 'Code or target unavailable',
  })
  redeem(
    @CurrentUser() user: User,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    assertAllowedOrigin(req, this.config);
    const { code, expectedUserId } = parseWithZod(
      redeemContentCodeSchema,
      body,
    );
    if (expectedUserId && expectedUserId !== user.id) {
      throw new ConflictException({
        code: 'ACCOUNT_CHANGED',
        message: 'تغيّر الحساب. حدّث الصفحة قبل تفعيل الكود.',
      });
    }
    return this.codes.redeem(user.id, code);
  }
}
