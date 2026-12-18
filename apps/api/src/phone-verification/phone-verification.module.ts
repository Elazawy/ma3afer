import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { PhoneVerificationController } from './phone-verification.controller';
import { PhoneVerificationService } from './phone-verification.service';
import { WhatsAppClient } from './whatsapp.client';

@Module({
  imports: [AuthCoreModule],
  controllers: [PhoneVerificationController],
  providers: [PhoneVerificationService, WhatsAppClient],
  exports: [PhoneVerificationService],
})
export class PhoneVerificationModule {}
