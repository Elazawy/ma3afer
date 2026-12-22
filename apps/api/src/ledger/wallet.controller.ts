import { Controller, Get, Header } from '@nestjs/common';
import {
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  PURCHASE_STATUSES,
  TOP_UP_STATUSES,
  TOP_UP_METHODS,
  type PurchaseStatus,
  type WalletTopUp,
  type CurrentUser as User,
  type StudentWallet,
} from '@ma3afer/shared';
import { CurrentUser, Roles } from '../auth/decorators';
import { UserRole } from '../generated/prisma/client';
import { LedgerService } from './ledger.service';

class PurchaseReceiptDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: PURCHASE_STATUSES })
  status!: PurchaseStatus;

  @ApiProperty({ format: 'uuid' })
  entitlementId!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  lectureId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  packageId?: string;
}

class WalletActivityDto {
  @ApiPropertyOptional({ format: 'uuid' })
  refundOfTransactionId?: string;

  @ApiPropertyOptional({ type: PurchaseReceiptDto })
  purchase?: PurchaseReceiptDto;

  @ApiProperty({ format: 'uuid' })
  transactionId!: string;

  @ApiProperty({ format: 'date-time' })
  postedAt!: string;

  @ApiPropertyOptional({ enum: ['RECHARGE_CODE'] })
  topUpMethod?: 'RECHARGE_CODE';

  @ApiProperty()
  descriptionAr!: string;

  @ApiProperty({
    type: 'integer',
    description: 'Positive credit or negative debit in EGP piasters',
  })
  amountPiasters!: number;
}

export class TopUpDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: 'integer', minimum: 1 })
  amountPiasters!: number;

  @ApiProperty({ enum: TOP_UP_METHODS })
  method!: WalletTopUp['method'];

  @ApiProperty({ enum: TOP_UP_STATUSES })
  status!: WalletTopUp['status'];

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;

  @ApiPropertyOptional({ format: 'uri' })
  checkoutUrl?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  transactionId?: string;
}

class StudentAccessDto {
  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'string', format: 'date-time' },
  })
  lectureExpiresAt?: Record<string, string>;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'string', format: 'date-time' },
  })
  packageExpiresAt?: Record<string, string>;

  @ApiProperty({ type: [String] })
  lectureIds!: string[];

  @ApiProperty({ type: [String] })
  packageIds!: string[];
}

export class StudentWalletDto {
  @ApiPropertyOptional({
    type: StudentAccessDto,
    description: 'Current access through direct and live Package Entitlements',
  })
  access?: StudentAccessDto;

  @ApiPropertyOptional({ enum: TOP_UP_METHODS, isArray: true })
  topUpMethods?: WalletTopUp['method'][];

  @ApiPropertyOptional({ type: [TopUpDto] })
  topUps?: TopUpDto[];

  @ApiProperty({ type: 'integer' })
  balancePiasters!: number;

  @ApiProperty({ type: [WalletActivityDto] })
  activity!: WalletActivityDto[];
}

@ApiTags('student')
@Controller('student')
export class WalletController {
  constructor(private readonly ledger: LedgerService) {}

  @Get('wallet')
  @Roles(UserRole.STUDENT)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'getStudentWallet',
    summary: 'Read the signed-in Student’s Wallet and activity, newest first',
  })
  @ApiOkResponse({ type: StudentWalletDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Onboarding incomplete or Student role required',
  })
  getStudentWallet(@CurrentUser() user: User): Promise<StudentWallet> {
    return this.ledger.wallet(user.id);
  }
}
