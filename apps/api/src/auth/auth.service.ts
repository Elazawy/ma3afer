import { randomUUID, timingSafeEqual } from 'node:crypto';
import {
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import {
  DEVICE_ERROR_CODES,
  sanitizeReturnTo,
  type CurrentUser,
  type DeviceLimitBlockedResponse,
  type SelfRemoveDeviceResponse,
} from '@ma3afer/shared';
import { formatDeviceLabel, normalizeUserAgent } from '../devices/device-label';
import { DevicesService } from '../devices/devices.service';
import {
  AuthProvider,
  DeviceStatus,
  Prisma,
  TeacherApplicationStatus,
  UserRole,
  type User,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AUTH_CONFIG, type AuthConfig } from './auth.config';
import { AUTH_CLOCK, type AuthClock } from './clock';
import {
  GOOGLE_OAUTH_CLIENT,
  type GoogleOAuthClient,
  type GoogleOAuthProfile,
} from './google-oauth.client';
import { TokenService, type DeviceChallengeClaims } from './token.service';

export interface AuthenticatedPrincipal {
  readonly sessionId: string;
  readonly deviceId: string | null;
  readonly user: CurrentUser;
}

export interface AuthSessionResult {
  readonly user: CurrentUser;
  readonly accessToken: string;
  readonly refreshToken: string;
}

export type CompleteGoogleSignInResult =
  | (AuthSessionResult & {
      readonly status: 'ok';
      readonly returnTo: string;
      readonly deviceIdentifier: string;
    })
  | {
      readonly status: 'device_limit_blocked';
      readonly returnTo: string;
      readonly payload: DeviceLimitBlockedResponse;
      readonly challengeToken: string;
      readonly deviceIdentifier: string;
    };

export type UserWithApplicationStatus = User & {
  teacherApplication?: { status: TeacherApplicationStatus } | null;
};

/**
 * Maps a persisted Prisma `User` record to the public `CurrentUser` API contract.
 */
export function toCurrentUser(user: UserWithApplicationStatus): CurrentUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    role: user.role,
    onboardingCompleted: user.onboardingCompletedAt !== null,
    teacherApplicationStatus: user.teacherApplication?.status ?? null,
  };
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenService: TokenService,
    private readonly devicesService: DevicesService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
    @Inject(GOOGLE_OAUTH_CLIENT)
    private readonly googleOAuthClient: GoogleOAuthClient,
  ) {}

  private getGoogleCallbackUrl(): string {
    return `${this.config.apiPublicUrl}/auth/google/callback`;
  }

  /**
   * Starts the Google OAuth PKCE flow and produces the authorization redirect URL and signed state cookie.
   */
  beginGoogleSignIn(
    rawReturnTo?: string,
    deviceId: string = randomUUID(),
  ): {
    authorizationUrl: string;
    stateCookieValue: string;
  } {
    const returnTo = sanitizeReturnTo(rawReturnTo);
    const state = this.tokenService.generateOpaqueToken();
    const { codeVerifier, codeChallenge } =
      this.tokenService.generatePkcePair();

    const authorizationUrl = this.googleOAuthClient.buildAuthorizationUrl({
      state,
      codeChallenge,
      redirectUri: this.getGoogleCallbackUrl(),
    });

    const stateCookieValue = this.tokenService.signOAuthStatePayload({
      state,
      codeVerifier,
      returnTo,
      deviceId,
    });

    return { authorizationUrl, stateCookieValue };
  }

  /**
   * Completes the Google OAuth callback, enforces the Student 2-device limit,
   * creates or reuses the User + AuthIdentity + Device, and issues a RefreshSession.
   */
  async completeGoogleSignIn(params: {
    code?: string;
    state?: string;
    stateCookieValue?: string;
    userAgent?: string;
  }): Promise<CompleteGoogleSignInResult> {
    if (!params.code || !params.state || !params.stateCookieValue) {
      throw new UnauthorizedException(
        'Missing OAuth callback code or state parameters.',
      );
    }

    const statePayload = this.tokenService.verifyOAuthStatePayload(
      params.stateCookieValue,
    );
    if (
      !statePayload ||
      !constantTimeEquals(params.state, statePayload.state)
    ) {
      throw new UnauthorizedException('Invalid or expired OAuth state.');
    }

    const profile = await this.googleOAuthClient.exchangeCodeForProfile({
      code: params.code,
      codeVerifier: statePayload.codeVerifier,
      redirectUri: this.getGoogleCallbackUrl(),
    });

    if (!profile.emailVerified) {
      throw new UnauthorizedException('Google account email is not verified.');
    }

    const user = await this.findOrCreateGoogleUser(profile);
    const now = this.clock.now();
    const rawRefreshToken = this.tokenService.generateOpaqueToken();
    const tokenHash = this.tokenService.hashToken(rawRefreshToken);
    const expiresAt = new Date(
      now.getTime() + this.config.refreshTokenTtlDays * 86_400_000,
    );
    const normalizedReturnTo = sanitizeReturnTo(statePayload.returnTo);

    const outcome = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;

      const lockedUser = await tx.user.findUniqueOrThrow({
        where: { id: user.id },
        include: { teacherApplication: { select: { status: true } } },
      });

      const deviceResult =
        await this.devicesService.authorizeAndRegisterDeviceInTx(tx, {
          user: lockedUser,
          deviceIdentifier: statePayload.deviceId,
          userAgent: params.userAgent,
          now,
        });

      if (!deviceResult.allowed) {
        return {
          status: 'device_limit_blocked' as const,
          payload: deviceResult.payload,
        };
      }

      const session = await tx.refreshSession.create({
        data: {
          userId: lockedUser.id,
          deviceId: deviceResult.device.id,
          familyId: randomUUID(),
          tokenHash,
          expiresAt,
          userAgent: normalizeUserAgent(params.userAgent),
        },
      });

      return {
        status: 'ok' as const,
        user: lockedUser,
        session,
      };
    });

    if (outcome.status === 'device_limit_blocked') {
      const challengeToken = this.tokenService.signDeviceChallengeToken({
        userId: user.id,
        deviceIdentifier: statePayload.deviceId,
        returnTo: normalizedReturnTo,
      });

      return {
        status: 'device_limit_blocked',
        returnTo: normalizedReturnTo,
        payload: outcome.payload,
        challengeToken,
        deviceIdentifier: statePayload.deviceId,
      };
    }

    const accessToken = this.tokenService.signAccessToken({
      userId: outcome.user.id,
      sessionId: outcome.session.id,
    });

    return {
      status: 'ok',
      user: toCurrentUser(outcome.user),
      accessToken,
      refreshToken: rawRefreshToken,
      returnTo: normalizedReturnTo,
      deviceIdentifier: statePayload.deviceId,
    };
  }

  private async findOrCreateGoogleUser(
    profile: GoogleOAuthProfile,
  ): Promise<User> {
    const normalizedEmail = profile.email.trim().toLowerCase();

    const syncExistingIdentity = async (
      identityId: string,
      existingIdentityEmail: string | null,
      user: User,
    ): Promise<User> => {
      if (existingIdentityEmail !== normalizedEmail) {
        await this.prisma.authIdentity.update({
          where: { id: identityId },
          data: { email: normalizedEmail },
        });
      }

      const userUpdates: Prisma.UserUpdateInput = {};
      if (user.email === null) {
        userUpdates.email = normalizedEmail;
      }
      if (user.displayName === null && profile.displayName !== null) {
        userUpdates.displayName = profile.displayName;
      }
      if (profile.avatarUrl !== null && user.avatarUrl !== profile.avatarUrl) {
        userUpdates.avatarUrl = profile.avatarUrl;
      }

      if (Object.keys(userUpdates).length > 0) {
        return this.prisma.user.update({
          where: { id: user.id },
          data: userUpdates,
        });
      }
      return user;
    };

    const existingIdentity = await this.prisma.authIdentity.findUnique({
      where: {
        provider_providerId: {
          provider: AuthProvider.GOOGLE,
          providerId: profile.providerId,
        },
      },
      include: { user: true },
    });

    if (existingIdentity) {
      return syncExistingIdentity(
        existingIdentity.id,
        existingIdentity.email,
        existingIdentity.user,
      );
    }

    try {
      return await this.prisma.user.create({
        data: {
          email: normalizedEmail,
          displayName: profile.displayName,
          avatarUrl: profile.avatarUrl,
          role: UserRole.STUDENT,
          authIdentities: {
            create: {
              provider: AuthProvider.GOOGLE,
              providerId: profile.providerId,
              email: normalizedEmail,
            },
          },
        },
      });
    } catch (error) {
      if (!isUniqueConstraintError(error)) {
        throw error;
      }

      const racedIdentity = await this.prisma.authIdentity.findUnique({
        where: {
          provider_providerId: {
            provider: AuthProvider.GOOGLE,
            providerId: profile.providerId,
          },
        },
        include: { user: true },
      });
      if (racedIdentity) {
        return racedIdentity.user;
      }

      throw new ConflictException('An account with this email already exists.');
    }
  }

  /**
   * Validates an access JWT and confirms its backing `RefreshSession` and `Device` are active.
   */
  async authenticateAccessToken(
    accessToken: string | undefined,
  ): Promise<AuthenticatedPrincipal | null> {
    if (!accessToken) {
      return null;
    }

    const claims = this.tokenService.verifyAccessToken(accessToken);
    if (!claims) {
      return null;
    }

    const session = await this.prisma.refreshSession.findUnique({
      where: { id: claims.sessionId },
      include: {
        user: {
          include: {
            teacherApplication: { select: { status: true } },
          },
        },
        device: true,
      },
    });

    const now = this.clock.now();
    if (
      !session ||
      session.userId !== claims.userId ||
      session.revokedAt !== null ||
      session.expiresAt.getTime() <= now.getTime() ||
      (session.device !== null &&
        session.device.status === DeviceStatus.REVOKED)
    ) {
      return null;
    }

    return {
      sessionId: session.id,
      deviceId: session.deviceId,
      user: toCurrentUser(session.user),
    };
  }

  /**
   * Rotates a valid `RefreshSession` and revokes the entire session family if replay is detected.
   */
  async refreshSession(
    rawRefreshToken: string | undefined,
    userAgent?: string,
  ): Promise<AuthSessionResult> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Missing refresh token.');
    }

    const tokenHash = this.tokenService.hashToken(rawRefreshToken);
    const existing = await this.prisma.refreshSession.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            teacherApplication: { select: { status: true } },
          },
        },
        device: true,
      },
    });

    if (!existing) {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    const now = this.clock.now();

    if (existing.revokedAt !== null) {
      await this.prisma.refreshSession.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: now },
      });
      throw new UnauthorizedException('Refresh token has been revoked.');
    }

    if (
      existing.device !== null &&
      existing.device.status === DeviceStatus.REVOKED
    ) {
      throw new UnauthorizedException('Registered device has been revoked.');
    }

    if (existing.expiresAt.getTime() <= now.getTime()) {
      await this.prisma.refreshSession.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: { revokedAt: now },
      });
      throw new UnauthorizedException('Refresh token has expired.');
    }

    const nextRawRefreshToken = this.tokenService.generateOpaqueToken();
    const nextTokenHash = this.tokenService.hashToken(nextRawRefreshToken);
    const nextExpiresAt = new Date(
      now.getTime() + this.config.refreshTokenTtlDays * 86_400_000,
    );
    const normalizedUa = normalizeUserAgent(userAgent);

    const rotationResult = await this.prisma.$transaction(async (tx) => {
      // Serialize rotation with device removal before claiming the old session.
      await tx.$executeRaw`SELECT id FROM users WHERE id = ${existing.userId}::uuid FOR UPDATE`;
      const claimed = await tx.refreshSession.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: { revokedAt: now },
      });

      if (claimed.count !== 1) {
        await tx.refreshSession.updateMany({
          where: { familyId: existing.familyId, revokedAt: null },
          data: { revokedAt: now },
        });
        return { rotated: false as const };
      }

      const nextSession = await tx.refreshSession.create({
        data: {
          userId: existing.userId,
          deviceId: existing.deviceId,
          familyId: existing.familyId,
          tokenHash: nextTokenHash,
          expiresAt: nextExpiresAt,
          userAgent: normalizedUa ?? existing.userAgent,
        },
      });

      await tx.refreshSession.update({
        where: { id: existing.id },
        data: { replacedById: nextSession.id },
      });

      if (existing.deviceId) {
        await tx.device.updateMany({
          where: { id: existing.deviceId, status: DeviceStatus.ACTIVE },
          data: {
            lastActiveAt: now,
            ...(normalizedUa
              ? {
                  userAgent: normalizedUa,
                  label: formatDeviceLabel(normalizedUa),
                }
              : {}),
          },
        });
      }

      return { rotated: true as const, nextSession };
    });

    if (!rotationResult.rotated) {
      throw new UnauthorizedException('Refresh token replay detected.');
    }

    const accessToken = this.tokenService.signAccessToken({
      userId: existing.userId,
      sessionId: rotationResult.nextSession.id,
    });

    return {
      user: toCurrentUser(existing.user),
      accessToken,
      refreshToken: nextRawRefreshToken,
    };
  }

  private verifyChallengeTokenOrThrow(
    challengeToken: string | undefined,
  ): DeviceChallengeClaims {
    if (!challengeToken) {
      throw new UnauthorizedException({
        statusCode: 401,
        error: 'Unauthorized',
        code: DEVICE_ERROR_CODES.DEVICE_CHALLENGE_REQUIRED,
        message: 'لا توجد جلسة تحقق نشطة للأجهزة. يرجى إعادة تسجيل الدخول.',
      });
    }

    const claims = this.tokenService.verifyDeviceChallengeToken(challengeToken);
    if (!claims) {
      throw new UnauthorizedException({
        statusCode: 401,
        error: 'Unauthorized',
        code: DEVICE_ERROR_CODES.DEVICE_CHALLENGE_REQUIRED,
        message:
          'انتهت صلاحية جلسة التحقق من الأجهزة. يرجى إعادة تسجيل الدخول.',
      });
    }

    return claims;
  }

  /**
   * Returns active Registered Devices and cooldown status for a blocked-device challenge cookie.
   */
  getDeviceLimitStatus(
    challengeToken: string | undefined,
  ): Promise<DeviceLimitBlockedResponse> {
    const claims = this.verifyChallengeTokenOrThrow(challengeToken);
    return this.devicesService.getDeviceLimitStatusForUser(claims.userId);
  }

  /**
   * Self-removes one Registered Device on behalf of a blocked-device challenge session.
   */
  selfRemoveFromDeviceLimitChallenge(
    challengeToken: string | undefined,
    targetDeviceId: string,
  ): Promise<SelfRemoveDeviceResponse> {
    const claims = this.verifyChallengeTokenOrThrow(challengeToken);
    return this.devicesService.selfRemoveDevice(
      claims.userId,
      targetDeviceId,
      null,
    );
  }

  /**
   * Revokes the active session family in PostgreSQL using either the refresh or access cookie.
   * Does not revoke the Registered Device record itself.
   */
  async signOut(tokens: {
    accessToken?: string;
    refreshToken?: string;
  }): Promise<void> {
    let familyId: string | null = null;

    if (tokens.refreshToken) {
      const tokenHash = this.tokenService.hashToken(tokens.refreshToken);
      const refreshRow = await this.prisma.refreshSession.findUnique({
        where: { tokenHash },
        select: { familyId: true },
      });
      if (refreshRow) {
        familyId = refreshRow.familyId;
      }
    }

    if (!familyId && tokens.accessToken) {
      const claims = this.tokenService.verifyAccessToken(tokens.accessToken);
      if (claims) {
        const sessionRow = await this.prisma.refreshSession.findUnique({
          where: { id: claims.sessionId },
          select: { familyId: true, userId: true },
        });
        if (sessionRow && sessionRow.userId === claims.userId) {
          familyId = sessionRow.familyId;
        }
      }
    }

    if (!familyId) {
      return;
    }

    await this.prisma.refreshSession.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: this.clock.now() },
    });
  }
}
