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
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  lecturePurchaseSchema,
  type CurrentUser as User,
} from '@ma3afer/shared';
import type { Request } from 'express';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { CurrentUser, Roles } from '../auth/decorators';
import { assertAllowedOrigin } from '../auth/origin-check';
import { parseWithZod } from '../common/zod-validation';
import { UserRole } from '../generated/prisma/client';
import { StudentWalletDto } from './wallet.controller';
import { LecturePurchasesService } from './lecture-purchases.service';

class LecturePurchaseDto {
  @ApiProperty({ format: 'uuid' })
  lectureId!: string;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 2147483647 })
  pricePiasters!: number;
}

@ApiTags('student')
@Controller('student/lecture-purchases')
export class LecturePurchasesController {
  constructor(
    private readonly purchases: LecturePurchasesService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Post()
  @HttpCode(200)
  @Roles(UserRole.STUDENT)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'purchaseLecture',
    summary:
      'Confirm the displayed Lecture price and return the Wallet with receipt',
  })
  @ApiBody({ type: LecturePurchaseDto })
  @ApiOkResponse({ type: StudentWalletDto })
  @ApiBadRequestResponse({ description: 'Invalid Lecture or price' })
  @ApiConflictResponse({
    description:
      'Unavailable Lecture, changed price or insufficient Wallet balance',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Verified Phone, Student role and trusted origin required',
  })
  purchase(
    @CurrentUser() user: User,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    assertAllowedOrigin(req, this.config);
    return this.purchases.purchase(
      user.id,
      parseWithZod(lecturePurchaseSchema, body),
    );
  }
}
