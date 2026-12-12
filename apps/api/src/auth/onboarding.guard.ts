import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ONBOARDING_ERROR_CODES } from '@ma3afer/shared';
import {
  ALLOW_INCOMPLETE_ONBOARDING_KEY,
  IS_PUBLIC_KEY,
  type RequestWithAuth,
} from './decorators';

@Injectable()
export class OnboardingGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const allowIncomplete = this.reflector.getAllAndOverride<boolean>(
      ALLOW_INCOMPLETE_ONBOARDING_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (allowIncomplete) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const user = request.authUser;
    if (!user || user.role === 'ADMIN') {
      return true;
    }

    if (!user.onboardingCompleted) {
      throw new ForbiddenException({
        statusCode: 403,
        error: 'Forbidden',
        code: ONBOARDING_ERROR_CODES.ONBOARDING_REQUIRED,
        message: 'يجب استكمال بيانات الحساب أولاً قبل المتابعة.',
      });
    }

    return true;
  }
}
