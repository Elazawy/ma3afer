import {
  createParamDecorator,
  SetMetadata,
  type ExecutionContext,
} from '@nestjs/common';
import type { CurrentUser as SharedCurrentUser } from '@ma3afer/shared';
import type { Request } from 'express';

export const IS_PUBLIC_KEY = 'ma3afer:isPublic';

/**
 * Marks a controller or route handler as publicly accessible without a session cookie.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export interface RequestWithAuth extends Request {
  authUser?: SharedCurrentUser;
}

/**
 * Extracts the authenticated user attached by `SessionAuthGuard`.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): SharedCurrentUser | undefined => {
    const request = ctx.switchToHttp().getRequest<RequestWithAuth>();
    return request.authUser;
  },
);
