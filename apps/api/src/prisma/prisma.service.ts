import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool, type PoolConfig } from 'pg';
import { PrismaClient } from '../generated/prisma/client';
import { DB_POOL_CONFIG } from './db-pool.config';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);
  private readonly pool: Pool;

  constructor(@Inject(DB_POOL_CONFIG) poolConfig: PoolConfig) {
    // PrismaPg writes UTC clock values without an offset and reads timestamptz
    // as UTC. A local session zone would shift the Cairo expiry boundary.
    const pool = new Pool({
      ...poolConfig,
      options: [poolConfig.options, '-c timezone=UTC']
        .filter(Boolean)
        .join(' '),
    });
    super({ adapter: new PrismaPg(pool) });
    this.pool = pool;
    this.pool.on('error', (error) => {
      this.logger.warn(`PostgreSQL pool idle client error: ${error.message}`);
    });
  }

  async onModuleInit(): Promise<void> {
    const healthy = await this.checkHealth();
    if (healthy) {
      this.logger.log('Connected to PostgreSQL');
    } else {
      this.logger.warn(
        'Initial PostgreSQL health check failed; continuing in degraded state',
      );
    }
  }

  async checkHealth(): Promise<boolean> {
    try {
      await this.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`PostgreSQL health check failed: ${message}`);
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    await this.pool.end();
  }
}
