import {
  createParamDecorator,
  SetMetadata,
  type ExecutionContext,
} from '@nestjs/common';
import type {
  CurrentUser as SharedCurrentUser,
  UserRole,
} from '@ma3afer/shared';
import type { Request } from 'express';

export const IS_PUBLIC_KEY = 'ma3afer:isPublic';
export const ALLOW_INCOMPLETE_ONBOARDING_KEY =
  'ma3afer:allowIncompleteOnboarding';
export const ROLES_KEY = 'ma3afer:roles';
export const REQUIRE_APPROVED_TEACHER_KEY = 'ma3afer:requireApprovedTeacher';

/**
 * Marks a controller or route handler as publicly accessible without a session cookie.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/**
 * Allows authenticated users who have not yet completed onboarding to access the route.
 */
export const AllowIncompleteOnboarding = () =>
  SetMetadata(ALLOW_INCOMPLETE_ONBOARDING_KEY, true);

/**
 * Restricts an authenticated route to users holding one of the specified roles.
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

/**
 * Restricts a Teacher route to applicants whose Teacher Application has been APPROVED.
 */
export const RequireApprovedTeacher = () =>
  SetMetadata(REQUIRE_APPROVED_TEACHER_KEY, true);

export interface RequestWithAuth extends Request {
  authUser?: SharedCurrentUser;
  authSessionId?: string;
  authDeviceId?: string | null;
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

/**
 * Extracts the current Registered Device ID bound to the active session.
 */
export const CurrentDeviceId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string | null => {
    const request = ctx.switchToHttp().getRequest<RequestWithAuth>();
    return request.authDeviceId ?? null;
  },
);
