import { ApiProperty } from '@nestjs/swagger';
import {
  MAX_COMMISSION_RATE_BPS,
  type PlatformCommissionSettings,
  type SetGlobalCommissionInput,
  type SetTeacherCommissionInput,
  type TeacherCommissionSummary,
  type TeacherPlatformCommissionResponse,
} from '@ma3afer/shared';

export class SetGlobalCommissionDto implements SetGlobalCommissionInput {
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: MAX_COMMISSION_RATE_BPS,
    example: 1000,
    description:
      'Default Platform Commission rate in whole basis points (0–10000).',
  })
  commissionRateBps!: number;
}

export class SetTeacherCommissionDto implements SetTeacherCommissionInput {
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: MAX_COMMISSION_RATE_BPS,
    nullable: true,
    example: 1250,
    description:
      'Per-Teacher Platform Commission override in whole basis points (0–10000), or null to clear and restore the global default.',
  })
  commissionRateBps!: number | null;
}

export class TeacherCommissionSummaryDto implements TeacherCommissionSummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  displayName!: string | null;

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: MAX_COMMISSION_RATE_BPS,
    nullable: true,
  })
  overrideCommissionRateBps!: number | null;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: MAX_COMMISSION_RATE_BPS,
  })
  effectiveCommissionRateBps!: number;
}

export class PlatformCommissionSettingsDto implements PlatformCommissionSettings {
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: MAX_COMMISSION_RATE_BPS,
  })
  globalCommissionRateBps!: number;

  @ApiProperty({ type: [TeacherCommissionSummaryDto] })
  teachers!: TeacherCommissionSummaryDto[];
}

export class TeacherPlatformCommissionResponseDto implements TeacherPlatformCommissionResponse {
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: MAX_COMMISSION_RATE_BPS,
  })
  globalCommissionRateBps!: number;

  @ApiProperty({ type: TeacherCommissionSummaryDto })
  teacher!: TeacherCommissionSummaryDto;
}
