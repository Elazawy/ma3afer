import { Module } from '@nestjs/common';
import { BackgroundJobs } from './background-jobs';
import { AuthModule } from './auth/auth.module';
import { BunnyStorageModule } from './bunny-storage/bunny-storage.module';
import { BunnyStreamModule } from './bunny-stream/bunny-stream.module';
import { CatalogModule } from './catalog/catalog.module';
import { ContentCodesModule } from './content-codes/content-codes.module';
import { CoursesModule } from './courses/courses.module';
import { DevicesModule } from './devices/devices.module';
import { HealthModule } from './health/health.module';
import { LedgerModule } from './ledger/ledger.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OnboardingModule } from './onboarding/onboarding.module';
import { PhoneVerificationModule } from './phone-verification/phone-verification.module';
import { PrismaModule } from './prisma/prisma.module';
import { RechargeCodesModule } from './recharge-codes/recharge-codes.module';
import { StorageModule } from './storage/storage.module';
import { TeacherApplicationModule } from './teacher-applications/teacher-application.module';

@Module({
  providers: [BackgroundJobs],
  imports: [
    PrismaModule,
    RechargeCodesModule,
    LedgerModule,
    NotificationsModule,
    StorageModule,
    BunnyStorageModule,
    BunnyStreamModule,
    AuthModule,
    CatalogModule,
    ContentCodesModule,
    CoursesModule,
    DevicesModule,
    OnboardingModule,
    PhoneVerificationModule,
    TeacherApplicationModule,
    HealthModule,
  ],
})
export class AppModule {}
