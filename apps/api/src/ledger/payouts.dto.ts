import {
  PAYOUT_METHODS,
  PAYOUT_DECISIONS,
  PAYOUT_STATUSES,
  type PayoutDecision,
  type PayoutDecisionReceipt,
  type PayoutPaymentReceipt,
  type PayoutRequest,
  type PendingPayout,
  type ApprovedPayout,
  type SubmitPayout,
} from '@ma3afer/shared';
import { ApiProperty } from '@nestjs/swagger';

const payoutAmount = {
  type: 'integer',
  minimum: 1,
  maximum: 2147483647,
} as const;

export class PayoutMinimumDto {
  @ApiProperty({ ...payoutAmount, nullable: true })
  minimumPayoutPiasters!: number | null;
}

export class SetPayoutMinimumDto {
  @ApiProperty(payoutAmount)
  minimumPayoutPiasters!: number;
}

class PayoutPaymentDto {
  @ApiProperty(payoutAmount)
  amountPiasters!: number;

  @ApiProperty({ enum: PAYOUT_METHODS })
  method!: PayoutRequest['method'];
}

export class SubmitPayoutDto extends PayoutPaymentDto implements SubmitPayout {
  @ApiProperty({ format: 'uuid' })
  teacherId!: string;

  @ApiProperty({ format: 'uuid' })
  requestId!: string;

  @ApiProperty(payoutAmount)
  minimumPayoutPiasters!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  spendablePiasters!: number;
}

class SubmittedPayoutDto extends PayoutPaymentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'date-time' })
  submittedAt!: string;
}

export class PayoutRequestDto
  extends SubmittedPayoutDto
  implements PayoutRequest
{
  @ApiProperty({ enum: PAYOUT_STATUSES })
  status!: PayoutRequest['status'];
}

class AdminPayoutDto extends SubmittedPayoutDto {
  @ApiProperty({ format: 'uuid' })
  teacherId!: string;

  @ApiProperty({ type: String, nullable: true })
  teacherName!: string | null;
}

export class PendingPayoutDto extends AdminPayoutDto implements PendingPayout {
  @ApiProperty({ enum: ['REQUESTED'] })
  status!: 'REQUESTED';
}

export class ApprovedPayoutDto
  extends AdminPayoutDto
  implements ApprovedPayout
{
  @ApiProperty({ enum: ['APPROVED'] })
  status!: 'APPROVED';
}

export class PayoutDecisionReceiptDto implements PayoutDecisionReceipt {
  @ApiProperty({ enum: PAYOUT_DECISIONS })
  status!: PayoutDecision;

  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  reviewedById!: string;

  @ApiProperty({ format: 'date-time' })
  reviewedAt!: string;
}

export class PayoutPaymentReceiptDto
  extends SubmittedPayoutDto
  implements PayoutPaymentReceipt
{
  @ApiProperty({ enum: ['PAID'] })
  status!: 'PAID';

  @ApiProperty({ format: 'uuid' })
  paidById!: string;

  @ApiProperty({ format: 'date-time' })
  paidAt!: string;
}
