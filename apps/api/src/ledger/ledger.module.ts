import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { EarningsSettlementService } from './earnings-settlement.service';
import { PurchasesController } from './purchases.controller';
import { PurchasesService } from './purchases.service';
import { LedgerService } from './ledger.service';
import { PaymobClient } from './paymob.client';
import { TopUpsController } from './top-ups.controller';
import { TopUpsService } from './top-ups.service';
import { WalletController } from './wallet.controller';

@Module({
  imports: [AuthCoreModule],
  controllers: [PurchasesController, WalletController, TopUpsController],
  providers: [
    EarningsSettlementService,
    PurchasesService,
    LedgerService,
    TopUpsService,
    PaymobClient,
  ],
  exports: [LedgerService, EarningsSettlementService],
})
export class LedgerModule {}
