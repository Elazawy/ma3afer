import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { DevicesModule } from '../devices/devices.module';
import { ApprovedTeacherGuard } from './approved-teacher.guard';
import { AuthCoreModule } from './auth-core.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import {
  GOOGLE_OAUTH_CLIENT,
  HttpGoogleOAuthClient,
} from './google-oauth.client';
import { OnboardingGuard } from './onboarding.guard';
import { RolesGuard } from './roles.guard';
import { SessionAuthGuard } from './session-auth.guard';
import { TokenService } from './token.service';

@Module({
  imports: [AuthCoreModule, DevicesModule],
  controllers: [AuthController],
  providers: [
    {
      provide: GOOGLE_OAUTH_CLIENT,
      useClass: HttpGoogleOAuthClient,
    },
    TokenService,
    AuthService,
    SessionAuthGuard,
    OnboardingGuard,
    RolesGuard,
    ApprovedTeacherGuard,
    {
      provide: APP_GUARD,
      useExisting: SessionAuthGuard,
    },
    {
      provide: APP_GUARD,
      useExisting: OnboardingGuard,
    },
    {
      provide: APP_GUARD,
      useExisting: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useExisting: ApprovedTeacherGuard,
    },
  ],
  exports: [AuthService, SessionAuthGuard],
})
export class AuthModule {}
