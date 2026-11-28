import { Injectable } from '@nestjs/common';
import { healthResponseSchema, type HealthResponse } from '@ma3afer/shared';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthResponse> {
    const databaseUp = await this.prisma.checkHealth();
    return healthResponseSchema.parse({
      status: databaseUp ? 'ok' : 'degraded',
      database: databaseUp ? 'up' : 'down',
      timestamp: new Date().toISOString(),
    });
  }
}
