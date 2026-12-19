import { Global, Module } from '@nestjs/common';
import type { PoolConfig } from 'pg';
import { DB_POOL_CONFIG, resolveDbPoolConfig } from './db-pool.config';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [
    {
      provide: DB_POOL_CONFIG,
      useFactory: (): PoolConfig => resolveDbPoolConfig(process.env),
    },
    PrismaService,
  ],
  exports: [PrismaService, DB_POOL_CONFIG],
})
export class PrismaModule {}
