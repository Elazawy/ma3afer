import {
  PAYOUT_METHODS,
  type PayoutRequest,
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

export class PayoutRequestDto
  extends PayoutPaymentDto
  implements PayoutRequest
{
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'date-time' })
  submittedAt!: string;

  @ApiProperty({ enum: ['REQUESTED'] })
  status!: 'REQUESTED';
}
