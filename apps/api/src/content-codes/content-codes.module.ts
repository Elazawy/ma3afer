import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { LedgerModule } from '../ledger/ledger.module';
import { ContentCodesController } from './content-codes.controller';
import { ContentCodesService } from './content-codes.service';

@Module({
  imports: [AuthCoreModule, LedgerModule],
  controllers: [ContentCodesController],
  providers: [ContentCodesService],
})
export class ContentCodesModule {}
