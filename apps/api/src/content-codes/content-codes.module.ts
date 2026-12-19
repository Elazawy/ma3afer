import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { LedgerModule } from '../ledger/ledger.module';
import { ContentCodesController } from './content-codes.controller';
import { ContentCodesService } from './content-codes.service';
import { ContentCodeRedemptionService } from './content-code-redemption.service';
import { StudentContentCodesController } from './student-content-codes.controller';

@Module({
  imports: [AuthCoreModule, LedgerModule],
  controllers: [ContentCodesController, StudentContentCodesController],
  providers: [ContentCodesService, ContentCodeRedemptionService],
})
export class ContentCodesModule {}
