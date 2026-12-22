import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  MAX_COMMISSION_RATE_BPS,
  MAX_EARNING_HOLD_DAYS,
  MAX_REFUND_WATCH_THRESHOLD_PERCENT,
  MIN_EARNING_HOLD_DAYS,
  MIN_REFUND_WATCH_THRESHOLD_PERCENT,
  PURCHASE_STATUSES,
  REFUND_ELIGIBILITY_REASONS,
  REFUND_INELIGIBILITY_REASONS,
  REFUND_TARGET_TYPES,
  REFUND_WINDOW_DAYS,
  type ConfirmRefundInput,
  type Piasters,
  type PurchaseStatus,
  type RefundEligibilityReason,
  type RefundEligibilityResponse,
  type RefundIneligibilityReason,
  type RefundPolicySettings,
  type RefundTargetType,
  type RefundWatchCoverage,
  type UpdateRefundPolicyInput,
} from '@ma3afer/shared';

export class RefundPolicySettingsDto implements RefundPolicySettings {
  @ApiProperty({
    type: 'integer',
    minimum: MIN_EARNING_HOLD_DAYS,
    maximum: MAX_EARNING_HOLD_DAYS,
    example: 7,
    description:
      'Number of days a Teacher’s net Earning stays pending before settlement (default 7, minimum 3).',
  })
  earningHoldDays!: number;

  @ApiProperty({
    type: 'integer',
    minimum: MIN_REFUND_WATCH_THRESHOLD_PERCENT,
    maximum: MAX_REFUND_WATCH_THRESHOLD_PERCENT,
    nullable: true,
    example: 25,
    description:
      'Maximum watch percentage threshold (strictly below) required for Refund eligibility, or null when not yet configured.',
  })
  refundWatchThresholdPercent!: number | null;
}

export class UpdateRefundPolicyDto implements UpdateRefundPolicyInput {
  @ApiProperty({
    type: 'integer',
    minimum: MIN_EARNING_HOLD_DAYS,
    maximum: MAX_EARNING_HOLD_DAYS,
    example: 7,
    description:
      'Number of days a Teacher’s net Earning stays pending before settlement (minimum 3, maximum 365).',
  })
  earningHoldDays!: number;

  @ApiProperty({
    type: 'integer',
    minimum: MIN_REFUND_WATCH_THRESHOLD_PERCENT,
    maximum: MAX_REFUND_WATCH_THRESHOLD_PERCENT,
    nullable: true,
    example: 25,
    description:
      'Configured Refund watch percentage threshold (1–100), or null to leave unconfigured.',
  })
  refundWatchThresholdPercent!: number | null;
}

export class RefundPurchaseSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  receiptTransactionId!: string;

  @ApiProperty({ format: 'uuid' })
  entitlementId!: string;

  @ApiProperty({ enum: PURCHASE_STATUSES })
  status!: PurchaseStatus;

  @ApiProperty({ type: 'integer', minimum: 1 })
  pricePiasters!: Piasters;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: MAX_COMMISSION_RATE_BPS,
  })
  commissionRateBps!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  commissionPiasters!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  earningPiasters!: number;

  @ApiProperty({ format: 'date-time' })
  purchasedAt!: string;

  @ApiProperty({ format: 'date-time' })
  refundWindowEndsAt!: string;

  @ApiProperty()
  withinRefundWindow!: boolean;

  @ApiProperty()
  earningSettled!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  settledAt!: string | null;
}

export class RefundStudentSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  fullNameAr!: string;

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;

  @ApiProperty({ type: String, nullable: true })
  verifiedPhone!: string | null;
}

export class RefundTeacherSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  displayName!: string | null;

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;
}

export class RefundTargetSummaryDto {
  @ApiProperty({ enum: REFUND_TARGET_TYPES })
  type!: RefundTargetType;

  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  recordedTitle!: string;

  @ApiProperty({ format: 'uuid' })
  courseId!: string;

  @ApiProperty()
  courseTitle!: string;

  @ApiProperty({ type: 'integer', minimum: 0 })
  lectureCount!: number;
}

export class RefundEligibilityPolicyDto {
  @ApiProperty({
    type: 'integer',
    minimum: MIN_EARNING_HOLD_DAYS,
    maximum: MAX_EARNING_HOLD_DAYS,
  })
  earningHoldDays!: number;

  @ApiProperty({ type: 'integer', enum: [REFUND_WINDOW_DAYS] })
  refundWindowDays!: typeof REFUND_WINDOW_DAYS;

  @ApiProperty({
    type: 'integer',
    minimum: MIN_REFUND_WATCH_THRESHOLD_PERCENT,
    maximum: MAX_REFUND_WATCH_THRESHOLD_PERCENT,
    nullable: true,
  })
  refundWatchThresholdPercent!: number | null;
}

export class RefundWatchCoverageDto implements RefundWatchCoverage {
  @ApiProperty({ type: 'integer', minimum: 0, maximum: 100, nullable: true })
  watchedPercent!: number | null;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: 10_000,
    nullable: true,
  })
  watchedPercentBps!: number | null;

  @ApiProperty({ type: 'integer', minimum: 0 })
  watchedMs!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  knownDurationMs!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  videoCount!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  missingDurationVideoCount!: number;

  @ApiProperty()
  coverageDeterminable!: boolean;

  @ApiProperty()
  hasOverlappingAccess!: boolean;

  @ApiProperty({ type: 'integer', minimum: 0 })
  overlappingLectureCount!: number;
}

export class ConfirmRefundDto implements ConfirmRefundInput {
  @ApiProperty({ format: 'uuid' })
  purchaseId!: string;
}

class RefundReceiptDto {
  @ApiProperty({ format: 'uuid' })
  transactionId!: string;

  @ApiProperty({ format: 'uuid' })
  adminId!: string;

  @ApiProperty({ format: 'date-time' })
  refundedAt!: string;
}

export class RefundEligibilityResponseDto implements RefundEligibilityResponse {
  @ApiProperty()
  eligible!: boolean;

  @ApiProperty({ enum: REFUND_ELIGIBILITY_REASONS })
  reasonCode!: RefundEligibilityReason;

  @ApiProperty({ enum: REFUND_INELIGIBILITY_REASONS, isArray: true })
  ineligibilityReasons!: RefundIneligibilityReason[];

  @ApiProperty({ format: 'date-time' })
  evaluatedAt!: string;

  @ApiPropertyOptional({ type: RefundReceiptDto })
  refund?: RefundReceiptDto;

  @ApiProperty({ type: RefundPurchaseSummaryDto })
  purchase!: RefundPurchaseSummaryDto;

  @ApiProperty({ type: RefundStudentSummaryDto })
  student!: RefundStudentSummaryDto;

  @ApiProperty({ type: RefundTeacherSummaryDto })
  teacher!: RefundTeacherSummaryDto;

  @ApiProperty({ type: RefundTargetSummaryDto })
  target!: RefundTargetSummaryDto;

  @ApiProperty({ type: RefundEligibilityPolicyDto })
  policy!: RefundEligibilityPolicyDto;

  @ApiProperty({ type: RefundWatchCoverageDto })
  watchCoverage!: RefundWatchCoverageDto;
}
