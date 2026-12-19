import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { LecturePurchasesController } from './lecture-purchases.controller';
import { LecturePurchasesService } from './lecture-purchases.service';
import { LedgerService } from './ledger.service';
import { PaymobClient } from './paymob.client';
import { TopUpsController } from './top-ups.controller';
import { TopUpsService } from './top-ups.service';
import { WalletController } from './wallet.controller';

@Module({
  imports: [AuthCoreModule],
  controllers: [LecturePurchasesController, WalletController, TopUpsController],
  providers: [
    LecturePurchasesService,
    LedgerService,
    TopUpsService,
    PaymobClient,
  ],
  exports: [LedgerService],
})
export class LedgerModule {}
