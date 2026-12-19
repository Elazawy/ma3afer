import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { RechargeCodesController } from './recharge-codes.controller';
import { RechargeCodesService } from './recharge-codes.service';

@Module({
  imports: [AuthCoreModule],
  controllers: [RechargeCodesController],
  providers: [RechargeCodesService],
})
export class RechargeCodesModule {}
