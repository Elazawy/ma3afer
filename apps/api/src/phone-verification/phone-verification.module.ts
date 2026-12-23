import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { AdminPhoneConflictsController } from './admin-phone-conflicts.controller';
import { AdminPhoneConflictsService } from './admin-phone-conflicts.service';
import { PhoneVerificationController } from './phone-verification.controller';
import { PhoneVerificationService } from './phone-verification.service';
import { WhatsAppClient } from './whatsapp.client';

@Module({
  imports: [AuthCoreModule],
  controllers: [PhoneVerificationController, AdminPhoneConflictsController],
  providers: [
    PhoneVerificationService,
    WhatsAppClient,
    AdminPhoneConflictsService,
  ],
  exports: [PhoneVerificationService],
})
export class PhoneVerificationModule {}
