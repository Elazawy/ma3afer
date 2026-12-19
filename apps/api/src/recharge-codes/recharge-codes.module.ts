import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { LedgerModule } from '../ledger/ledger.module';
import { StudentRechargeCodesController } from './student-recharge-codes.controller';
import { RechargeCodesController } from './recharge-codes.controller';
import { RechargeCodesService } from './recharge-codes.service';

@Module({
  imports: [AuthCoreModule, LedgerModule],
  controllers: [RechargeCodesController, StudentRechargeCodesController],
  providers: [RechargeCodesService],
})
export class RechargeCodesModule {}
