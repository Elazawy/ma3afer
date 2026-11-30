import { ApiProperty } from '@nestjs/swagger';
import {
  databaseStatusSchema,
  healthStatusSchema,
  type DatabaseStatus,
  type HealthResponse,
  type HealthStatus,
} from '@ma3afer/shared';

export class HealthResponseDto implements HealthResponse {
  @ApiProperty({ enum: [...healthStatusSchema.options], example: 'ok' })
  status!: HealthStatus;

  @ApiProperty({ enum: [...databaseStatusSchema.options], example: 'up' })
  database!: DatabaseStatus;

  @ApiProperty({ format: 'date-time', example: '2026-11-26T12:00:00.000Z' })
  timestamp!: string;
}
