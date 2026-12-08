import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import type { Express } from 'express';
import { AUTH_CONFIG, type AuthConfig } from './auth/auth.config';
import { setupOpenApi } from './openapi/openapi';

export interface ConfigureAppOptions {
  env?: NodeJS.ProcessEnv;
  authConfig?: AuthConfig;
}

/**
 * Applies cross-cutting HTTP middleware (proxy trust, cookies, CORS, and OpenAPI docs)
 * identically in production bootstrap and HTTP integration tests.
 */
export function configureApp(
  app: INestApplication,
  options: ConfigureAppOptions = {},
): void {
  const authConfig = options.authConfig ?? app.get<AuthConfig>(AUTH_CONFIG);

  const expressApp = app.getHttpAdapter().getInstance() as Express;
  expressApp.set('trust proxy', 1);

  app.use(cookieParser());
  app.enableCors({
    origin: [...authConfig.corsAllowedOrigins],
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
  });

  setupOpenApi(app, options.env);
}
