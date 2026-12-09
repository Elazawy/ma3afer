import {
  ForbiddenException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  AUTH_ERROR_CODES,
  AUTH_ERROR_QUERY_PARAM,
  type CurrentUser as SharedCurrentUser,
} from '@ma3afer/shared';
import type { Request, Response } from 'express';
import { AUTH_CONFIG, getCookieNames, type AuthConfig } from './auth.config';
import {
  clearOAuthStateCookie,
  clearSessionCookies,
  readCookie,
  setOAuthStateCookie,
  setSessionCookies,
} from './auth-cookies';
import { CurrentUserResponseDto, LogoutResponseDto } from './auth.dto';
import { AuthService } from './auth.service';
import { CurrentUser, Public } from './decorators';

function readHeaderString(
  req: Request,
  headerName: string,
): string | undefined {
  const raw = req.headers[headerName];
  return typeof raw === 'string' ? raw : undefined;
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  private assertAllowedOrigin(req: Request): void {
    const rawOrigin = readHeaderString(req, 'origin')?.trim();
    if (!rawOrigin) {
      return;
    }
    const normalizedOrigin = rawOrigin.replace(/\/+$/, '');
    if (!this.config.corsAllowedOrigins.includes(normalizedOrigin)) {
      throw new ForbiddenException('Untrusted request origin.');
    }
  }

  @Public()
  @Get('google')
  @ApiOperation({
    operationId: 'startGoogleAuth',
    summary: 'Initiate Google OAuth sign-in flow',
  })
  @ApiQuery({
    name: 'returnTo',
    required: false,
    type: String,
    description: 'Relative path on the web app to redirect to after sign-in',
  })
  @ApiFoundResponse({
    description: 'Redirects to Google OAuth consent endpoint',
  })
  startGoogleAuth(
    @Query('returnTo') returnTo: string | undefined,
    @Res() res: Response,
  ): void {
    res.setHeader('Cache-Control', 'no-store');
    const { authorizationUrl, stateCookieValue } =
      this.authService.beginGoogleSignIn(returnTo);
    setOAuthStateCookie(res, this.config, stateCookieValue);
    res.redirect(HttpStatus.FOUND, authorizationUrl);
  }

  @Public()
  @Get('google/callback')
  @ApiOperation({
    operationId: 'handleGoogleAuthCallback',
    summary:
      'Handle Google OAuth callback, create/reuse user, and set httpOnly session cookies',
  })
  @ApiQuery({ name: 'code', required: false, type: String })
  @ApiQuery({ name: 'state', required: false, type: String })
  @ApiQuery({ name: 'error', required: false, type: String })
  @ApiFoundResponse({
    description: 'Sets httpOnly session cookies and redirects back to web app',
  })
  @ApiUnauthorizedResponse({
    description: 'OAuth state validation or token exchange failed',
  })
  async handleGoogleAuthCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') oauthError: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');
    const { oauthState } = getCookieNames(this.config);
    const stateCookieValue = readCookie(req, oauthState);
    clearOAuthStateCookie(res, this.config);

    if (oauthError) {
      res.redirect(
        HttpStatus.FOUND,
        `${this.config.webBaseUrl}/?${AUTH_ERROR_QUERY_PARAM}=${AUTH_ERROR_CODES.GOOGLE_CANCELLED}`,
      );
      return;
    }

    const result = await this.authService.completeGoogleSignIn({
      code,
      state,
      stateCookieValue,
      userAgent: readHeaderString(req, 'user-agent'),
    });

    setSessionCookies(res, this.config, {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
    res.redirect(
      HttpStatus.FOUND,
      `${this.config.webBaseUrl}${result.returnTo}`,
    );
  }

  @Get('me')
  @ApiOperation({
    operationId: 'getCurrentUser',
    summary: 'Return the currently authenticated user and onboarding state',
  })
  @ApiOkResponse({ type: CurrentUserResponseDto })
  @ApiUnauthorizedResponse({
    description: 'Missing, expired, or revoked session cookie',
  })
  getCurrentUser(
    @CurrentUser() user: SharedCurrentUser,
    @Res({ passthrough: true }) res: Response,
  ): CurrentUserResponseDto {
    res.setHeader('Cache-Control', 'no-store');
    return user;
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'refreshAuthSession',
    summary: 'Rotate the refresh session and issue fresh httpOnly auth cookies',
  })
  @ApiOkResponse({ type: CurrentUserResponseDto })
  @ApiUnauthorizedResponse({
    description: 'Missing, expired, revoked, or replayed refresh token',
  })
  async refreshAuthSession(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CurrentUserResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    this.assertAllowedOrigin(req);

    const { refresh } = getCookieNames(this.config);
    const refreshToken = readCookie(req, refresh);

    try {
      const result = await this.authService.refreshSession(
        refreshToken,
        readHeaderString(req, 'user-agent'),
      );
      setSessionCookies(res, this.config, {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      });
      return result.user;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        clearSessionCookies(res, this.config);
      }
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'logout',
    summary: 'Revoke the active RefreshSession and clear auth cookies',
  })
  @ApiOkResponse({ type: LogoutResponseDto })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LogoutResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    this.assertAllowedOrigin(req);

    const { access, refresh } = getCookieNames(this.config);
    await this.authService.signOut({
      accessToken: readCookie(req, access),
      refreshToken: readCookie(req, refresh),
    });
    clearSessionCookies(res, this.config);
    return { ok: true };
  }
}
