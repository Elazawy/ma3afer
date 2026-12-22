import { ApiProperty } from '@nestjs/swagger';
import {
  CONTENT_CODE_STATUSES,
  CONTENT_CODE_TARGETS,
  MAX_CONTENT_CODES_PER_BATCH,
} from '@ma3afer/shared';

class ContentCodeTargetDto {
  @ApiProperty({ enum: [...CONTENT_CODE_TARGETS] })
  targetType!: string;
  @ApiProperty({ format: 'uuid' })
  targetId!: string;
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 2147483647 })
  pricePiasters!: number;
}

class ContentCodeOfferDto extends ContentCodeTargetDto {
  @ApiProperty()
  title!: string;
  @ApiProperty()
  courseTitle!: string;
}

class ContentCodeTermsDto extends ContentCodeTargetDto {
  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: MAX_CONTENT_CODES_PER_BATCH,
  })
  quantity!: number;
  @ApiProperty({
    format: 'date',
    description: 'Valid through this date in Cairo',
  })
  expiresOn!: string;
  @ApiProperty({ type: 'integer', minimum: 0, maximum: 10000 })
  commissionRateBps!: number;
}

export class IssueContentCodeBatchDto extends ContentCodeTermsDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Keep the same ID when retrying this confirmation.',
  })
  requestId!: string;
}

class ContentCodeSummaryDto extends ContentCodeTermsDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;
  @ApiProperty()
  title!: string;
  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
  @ApiProperty({ type: 'integer', minimum: 0 })
  commissionPiasters!: number;
}

export class ContentCodeWorkspaceDto {
  @ApiProperty({ type: 'integer', minimum: 0, maximum: 10000 })
  commissionRateBps!: number;
  @ApiProperty({
    type: 'integer',
    description: 'Spendable Earnings after reserving open Payout Requests.',
  })
  availablePiasters!: number;
  @ApiProperty({ type: [ContentCodeOfferDto] })
  targets!: ContentCodeOfferDto[];
  @ApiProperty({ type: [ContentCodeSummaryDto] })
  batches!: ContentCodeSummaryDto[];
}

export class RevokeContentCodeDto {
  @ApiProperty({ minLength: 1, maxLength: 64 })
  code!: string;
}

class ContentCodeDto extends RevokeContentCodeDto {
  @ApiProperty({ enum: [...CONTENT_CODE_STATUSES] })
  status!: string;
}

export class ContentCodeBatchDto extends ContentCodeSummaryDto {
  @ApiProperty({ type: [ContentCodeDto] })
  codes!: ContentCodeDto[];
}
