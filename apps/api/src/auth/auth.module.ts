import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AUTH_CONFIG, resolveAuthConfig } from './auth.config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AUTH_CLOCK, systemClock } from './clock';
import {
  GOOGLE_OAUTH_CLIENT,
  HttpGoogleOAuthClient,
} from './google-oauth.client';
import { SessionAuthGuard } from './session-auth.guard';
import { TokenService } from './token.service';

@Module({
  controllers: [AuthController],
  providers: [
    {
      provide: AUTH_CONFIG,
      useFactory: () => resolveAuthConfig(process.env),
    },
    {
      provide: AUTH_CLOCK,
      useValue: systemClock,
    },
    {
      provide: GOOGLE_OAUTH_CLIENT,
      useClass: HttpGoogleOAuthClient,
    },
    TokenService,
    AuthService,
    SessionAuthGuard,
    {
      provide: APP_GUARD,
      useExisting: SessionAuthGuard,
    },
  ],
  exports: [AuthService, AUTH_CONFIG, SessionAuthGuard],
})
export class AuthModule {}
