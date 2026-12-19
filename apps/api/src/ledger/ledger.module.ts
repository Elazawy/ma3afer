import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { LedgerService } from './ledger.service';
import { PaymobClient } from './paymob.client';
import { TopUpsController } from './top-ups.controller';
import { TopUpsService } from './top-ups.service';
import { WalletController } from './wallet.controller';

@Module({
  imports: [AuthCoreModule],
  controllers: [WalletController, TopUpsController],
  providers: [LedgerService, TopUpsService, PaymobClient],
  exports: [LedgerService],
})
export class LedgerModule {}
