import { Module } from '@nestjs/common';
import { AuthCoreModule } from '../auth/auth-core.module';
import { EmailClient } from './email.client';
import { NotificationEmails } from './notification-emails';
import { NotificationsController } from './notifications.controller';

@Module({
  imports: [AuthCoreModule],
  controllers: [NotificationsController],
  providers: [EmailClient, NotificationEmails],
  exports: [NotificationEmails],
})
export class NotificationsModule {}
