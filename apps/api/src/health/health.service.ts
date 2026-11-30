import { Injectable } from '@nestjs/common';
import { healthResponseSchema, type HealthResponse } from '@ma3afer/shared';
import { PrismaService } from '../prisma/prisma.service';

const HEALTH_STATE = {
  healthy: { status: 'ok', database: 'up' },
  degraded: { status: 'degraded', database: 'down' },
} as const;

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthResponse> {
    const state = (await this.prisma.checkHealth())
      ? HEALTH_STATE.healthy
      : HEALTH_STATE.degraded;
    return healthResponseSchema.parse({
      ...state,
      timestamp: new Date().toISOString(),
    });
  }
}
