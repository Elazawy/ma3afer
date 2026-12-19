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
  ApiBody,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  lecturePurchaseSchema,
  packagePurchaseSchema,
  type CurrentUser as User,
} from '@ma3afer/shared';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { StudentWalletDto } from './wallet.controller';
import { PurchasesService } from './purchases.service';

class PurchaseDto {
  @ApiPropertyOptional({
    format: 'date',
    description: 'Last day of access reviewed in Cairo',
  })
  accessEndsOn?: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'Signed-in Student at price review. Must match the authenticated session.',
  })
  expectedUserId!: string;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 2147483647 })
  pricePiasters!: number;
}

class LecturePurchaseDto extends PurchaseDto {
  @ApiProperty({ format: 'uuid' })
  lectureId!: string;
}

class PackagePurchaseDto extends PurchaseDto {
  @ApiProperty({ format: 'uuid' })
  packageId!: string;

  @ApiProperty({
    type: [String],
    minItems: 1,
    description: 'Published Lectures shown at confirmation',
  })
  lectureIds!: string[];

  @ApiProperty({
    type: [String],
    description: 'Included Lectures already accessible at review',
  })
  overlapLectureIds!: string[];
}

@ApiTags('student')
@Controller('student')
@Roles(UserRole.STUDENT)
@ApiOkResponse({ type: StudentWalletDto })
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({
  description: 'Verified Phone, Student role and trusted origin required',
})
export class PurchasesController {
  constructor(
    private readonly purchases: PurchasesService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Post('lecture-purchases')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'purchaseLecture',
    summary:
      'Confirm the displayed Lecture price and return the Wallet with receipt',
  })
  @ApiBody({ type: LecturePurchaseDto })
  @ApiBadRequestResponse({ description: 'Invalid Lecture or price' })
  @ApiConflictResponse({
    description:
      'Changed account or price, unavailable Lecture or insufficient Wallet balance',
  })
  purchaseLecture(
    @CurrentUser() user: User,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    assertAllowedOrigin(req, this.config);
    const confirmation = parseWithZod(lecturePurchaseSchema, body);
    return this.purchases.purchase(user.id, confirmation);
  }

  @Post('package-purchases')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'purchasePackage',
    summary:
      'Confirm the full Package price and included Lectures and return the Wallet with receipt',
  })
  @ApiBody({ type: PackagePurchaseDto })
  @ApiBadRequestResponse({ description: 'Invalid Package confirmation' })
  @ApiConflictResponse({
    description:
      'Changed account, offer or overlap, or insufficient Wallet balance',
  })
  purchasePackage(
    @CurrentUser() user: User,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    assertAllowedOrigin(req, this.config);
    return this.purchases.purchase(
      user.id,
      parseWithZod(packagePurchaseSchema, body),
    );
  }
}
