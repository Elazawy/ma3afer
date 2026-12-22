import { randomUUID } from 'node:crypto';
import {
  Body,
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
  ApiBody,
  ApiForbiddenResponse,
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
  deviceIdentifierSchema,
  selfRemoveDeviceInputSchema,
  type CurrentUser as SharedCurrentUser,
} from '@ma3afer/shared';
import type { Request, Response } from 'express';
import { parseWithZod } from '../common/zod-validation';
import {
  DeviceLimitBlockedResponseDto,
  SelfRemoveDeviceInputDto,
  SelfRemoveDeviceResponseDto,
} from '../devices/devices.dto';
import { AUTH_CONFIG, getCookieNames, type AuthConfig } from './auth.config';
import {
  clearDeviceChallengeCookie,
  clearOAuthStateCookie,
  clearSessionCookies,
  readCookie,
  setDeviceChallengeCookie,
  setDeviceCookie,
  setOAuthStateCookie,
  setSessionCookies,
} from './auth-cookies';
import { CurrentUserResponseDto, LogoutResponseDto } from './auth.dto';
import { AuthService } from './auth.service';
import { AllowIncompleteOnboarding, CurrentUser, Public } from './decorators';
import { assertAllowedOrigin, readHeaderString } from './origin-check';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  private resolveDeviceIdentifier(
    req: Request,
    queryDeviceId: string | undefined,
  ): string {
    const explicit =
      queryDeviceId?.trim() || readHeaderString(req, 'x-device-id')?.trim();
    if (explicit) {
      return parseWithZod(deviceIdentifierSchema, explicit);
    }

    const { device } = getCookieNames(this.config);
    const cookieDevice = readCookie(req, device);
    if (cookieDevice) {
      const parsedCookie = deviceIdentifierSchema.safeParse(cookieDevice);
      if (parsedCookie.success) {
        return parsedCookie.data;
      }
    }

    return randomUUID();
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
  @ApiQuery({
    name: 'deviceId',
    required: false,
    type: String,
    description: 'Browser-persisted Registered Device identifier',
  })
  @ApiFoundResponse({
    description: 'Redirects to Google OAuth consent endpoint',
  })
  startGoogleAuth(
    @Query('returnTo') returnTo: string | undefined,
    @Query('deviceId') deviceId: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ): void {
    res.setHeader('Cache-Control', 'no-store');
    const resolvedDeviceId = this.resolveDeviceIdentifier(req, deviceId);
    const { authorizationUrl, stateCookieValue } =
      this.authService.beginGoogleSignIn(returnTo, resolvedDeviceId);
    setOAuthStateCookie(res, this.config, stateCookieValue);
    res.redirect(HttpStatus.FOUND, authorizationUrl);
  }

  @Public()
  @Get('google/callback')
  @ApiOperation({
    operationId: 'handleGoogleAuthCallback',
    summary:
      'Handle Google OAuth callback, enforce Student Registered Device limit, and set httpOnly session cookies',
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
  @ApiForbiddenResponse({
    type: DeviceLimitBlockedResponseDto,
    description:
      'Student has reached the maximum of 2 active Registered Devices',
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

    if (result.status === 'device_limit_blocked') {
      clearSessionCookies(res, this.config);
      setDeviceCookie(res, this.config, result.deviceIdentifier);
      setDeviceChallengeCookie(res, this.config, result.challengeToken);

      const acceptHeader = readHeaderString(req, 'accept') ?? '';
      if (acceptHeader.includes('text/html')) {
        const blocked = new URL(`${this.config.webBaseUrl}/devices/blocked`);
        if (result.returnTo.startsWith('/student/courses/')) {
          blocked.searchParams.set('returnTo', result.returnTo);
        }
        res.redirect(HttpStatus.FOUND, blocked.toString());
        return;
      }

      res.status(HttpStatus.FORBIDDEN).json({
        statusCode: HttpStatus.FORBIDDEN,
        error: 'Forbidden',
        ...result.payload,
      });
      return;
    }

    setSessionCookies(res, this.config, {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
    setDeviceCookie(res, this.config, result.deviceIdentifier);
    clearDeviceChallengeCookie(res, this.config);
    res.redirect(
      HttpStatus.FOUND,
      `${this.config.webBaseUrl}${result.returnTo}`,
    );
  }

  @Public()
  @Get('device-limit')
  @ApiOperation({
    operationId: 'getDeviceLimitStatus',
    summary:
      'Return the 2 active Registered Devices and cooldown status for a blocked Student sign-in',
  })
  @ApiOkResponse({ type: DeviceLimitBlockedResponseDto })
  @ApiUnauthorizedResponse({
    description: 'Missing or expired device-limit challenge cookie',
  })
  getDeviceLimitStatus(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DeviceLimitBlockedResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    const { deviceChallenge } = getCookieNames(this.config);
    const challengeToken = readCookie(req, deviceChallenge);
    return this.authService.getDeviceLimitStatus(challengeToken);
  }

  @Public()
  @Post('device-limit/self-remove')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'selfRemoveBlockedDevice',
    summary:
      'Self-remove 1 Registered Device from a blocked-device challenge session (once every 30 days)',
  })
  @ApiBody({ type: SelfRemoveDeviceInputDto })
  @ApiOkResponse({ type: SelfRemoveDeviceResponseDto })
  @ApiUnauthorizedResponse({
    description: 'Missing or expired device-limit challenge cookie',
  })
  @ApiForbiddenResponse({
    description: '30-day self-removal cooldown active or untrusted origin',
  })
  selfRemoveBlockedDevice(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SelfRemoveDeviceResponseDto> {
    res.setHeader('Cache-Control', 'no-store');
    assertAllowedOrigin(req, this.config);

    const input = parseWithZod(selfRemoveDeviceInputSchema, body);
    const { deviceChallenge } = getCookieNames(this.config);
    const challengeToken = readCookie(req, deviceChallenge);
    return this.authService.selfRemoveFromDeviceLimitChallenge(
      challengeToken,
      input.deviceId,
    );
  }

  @AllowIncompleteOnboarding()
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
    assertAllowedOrigin(req, this.config);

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
    assertAllowedOrigin(req, this.config);

    const { access, refresh } = getCookieNames(this.config);
    await this.authService.signOut({
      accessToken: readCookie(req, access),
      refreshToken: readCookie(req, refresh),
    });
    clearSessionCookies(res, this.config);
    return { ok: true };
  }
}
