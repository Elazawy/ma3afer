import {
  RECHARGE_CODE_STATUSES,
  MAX_RECHARGE_CODES_PER_BATCH,
} from '@ma3afer/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class BatchFields {
  @ApiProperty({ type: 'integer', minimum: 1 })
  valuePiasters!: number;

  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: MAX_RECHARGE_CODES_PER_BATCH,
  })
  quantity!: number;

  @ApiProperty({
    format: 'date',
    description: 'Valid through this date in Cairo',
  })
  expiresOn!: string;
}

export class IssueBatchDto extends BatchFields {
  @ApiPropertyOptional({ format: 'uuid' })
  teacherId?: string;
}

class RechargeCodeBatchSummaryDto extends BatchFields {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  teacherId!: string | null;
}

export class BatchListDto {
  @ApiProperty({ type: [RechargeCodeBatchSummaryDto] })
  batches!: RechargeCodeBatchSummaryDto[];
}

class RechargeCodeDto {
  @ApiProperty()
  code!: string;

  @ApiProperty({ enum: [...RECHARGE_CODE_STATUSES] })
  status!: string;
}

export class RechargeCodeBatchDto extends RechargeCodeBatchSummaryDto {
  @ApiProperty({ type: [RechargeCodeDto] })
  codes!: RechargeCodeDto[];
}
