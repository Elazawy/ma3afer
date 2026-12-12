import { Module } from '@nestjs/common';
import { AUTH_CONFIG, resolveAuthConfig } from './auth.config';
import { AUTH_CLOCK, systemClock } from './clock';

@Module({
  providers: [
    {
      provide: AUTH_CONFIG,
      useFactory: () => resolveAuthConfig(process.env),
    },
    {
      provide: AUTH_CLOCK,
      useValue: systemClock,
    },
  ],
  exports: [AUTH_CONFIG, AUTH_CLOCK],
})
export class AuthCoreModule {}
