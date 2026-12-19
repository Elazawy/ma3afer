import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import type { PoolConfig } from 'pg';
import type { PgBoss } from 'pg-boss';
import { DB_POOL_CONFIG } from '../prisma/db-pool.config';
import { EarningsSettlementService } from './earnings-settlement.service';

const queue = 'settle-teacher-earnings';

@Injectable()
export class EarningsSettlementJob
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(EarningsSettlementJob.name);
  private boss?: PgBoss;
  private retry?: NodeJS.Timeout;

  constructor(
    @Inject(DB_POOL_CONFIG) private readonly pool: PoolConfig,
    private readonly settlement: EarningsSettlementService,
  ) {}

  async onApplicationBootstrap() {
    const { PgBoss } = await import('pg-boss');
    const boss = new PgBoss({ ...this.pool, max: 2 });
    this.boss = boss;
    boss.on('error', (error) => this.logger.error(error.message));
    await this.start(boss);
  }

  private async start(boss: PgBoss) {
    try {
      await boss.start();
      await boss.createQueue(queue, { retryLimit: 3, retryDelay: 60 });
      await boss.schedule(queue, '0 * * * *');
      await boss.work(queue, () => this.settlement.run(new Date()));
    } catch (error) {
      // Keep the API available in degraded mode during a database outage.
      if (!this.boss) return;
      this.logger.error(
        'Failed to start Earning settlement, retrying in one minute',
        error,
      );
      this.retry = setTimeout(() => void this.start(boss), 60_000).unref();
    }
  }

  async onModuleDestroy() {
    clearTimeout(this.retry);
    const boss = this.boss;
    this.boss = undefined;
    await boss?.stop();
  }
}
