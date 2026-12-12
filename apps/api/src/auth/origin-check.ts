import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthConfig } from './auth.config';

/**
 * Reads a single string HTTP header value from the Express request.
 */
export function readHeaderString(
  req: Request,
  headerName: string,
): string | undefined {
  const raw = req.headers[headerName];
  return typeof raw === 'string' ? raw : undefined;
}

/**
 * Rejects state-changing cookie requests sent from an untrusted `Origin` header.
 */
export function assertAllowedOrigin(req: Request, config: AuthConfig): void {
  const rawOrigin = readHeaderString(req, 'origin')?.trim();
  if (!rawOrigin) {
    return;
  }
  const normalizedOrigin = rawOrigin.replace(/\/+$/, '');
  if (!config.corsAllowedOrigins.includes(normalizedOrigin)) {
    throw new ForbiddenException('Untrusted request origin.');
  }
}
