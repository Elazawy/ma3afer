import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import type { PoolConfig } from 'pg';
import type { PgBoss } from 'pg-boss';
import { DB_POOL_CONFIG } from './prisma/db-pool.config';
import { EarningsSettlementService } from './ledger/earnings-settlement.service';
import { LectureMessageImagesService } from './courses/lecture-message-images.service';
import { NotificationEmails } from './notifications/notification-emails';

const emailQueue = 'send-notification-emails';
const settlementQueue = 'settle-teacher-earnings';
const cleanupQueue = 'remove-expired-lecture-images';

@Injectable()
export class BackgroundJobs implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(BackgroundJobs.name);
  private boss?: PgBoss;
  private retry?: NodeJS.Timeout;

  constructor(
    @Inject(DB_POOL_CONFIG) private readonly pool: PoolConfig,
    private readonly settlement: EarningsSettlementService,
    private readonly emails: NotificationEmails,
    private readonly images: LectureMessageImagesService,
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
      for (const queue of [settlementQueue, cleanupQueue, emailQueue]) {
        await boss.createQueue(queue, { retryLimit: 3, retryDelay: 60 });
      }
      await boss.schedule(settlementQueue, '0 * * * *');
      await boss.schedule(cleanupQueue, '*/15 * * * *');
      await boss.schedule(emailQueue, '* * * * *');
      await boss.work(emailQueue, () => this.emails.run(new Date()));
      await boss.work(settlementQueue, () => this.settlement.run(new Date()));
      await boss.work(cleanupQueue, () => this.images.removeAbandonedUploads());
    } catch (error) {
      // Keep the API available in degraded mode during a database outage.
      if (!this.boss) return;
      this.logger.error(
        'Failed to start background jobs, retrying in one minute',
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
