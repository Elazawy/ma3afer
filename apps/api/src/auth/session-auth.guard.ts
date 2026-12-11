import {
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AUTH_CONFIG, getCookieNames, type AuthConfig } from './auth.config';
import { readCookie } from './auth-cookies';
import { AuthService } from './auth.service';
import { IS_PUBLIC_KEY, type RequestWithAuth } from './decorators';

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const { access } = getCookieNames(this.config);
    const accessToken = readCookie(request, access);

    const principal =
      await this.authService.authenticateAccessToken(accessToken);
    if (!principal) {
      throw new UnauthorizedException('Authentication required.');
    }

    request.authUser = principal.user;
    request.authSessionId = principal.sessionId;
    request.authDeviceId = principal.deviceId;
    return true;
  }
}
