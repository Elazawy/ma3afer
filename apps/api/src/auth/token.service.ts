import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import jwt from 'jsonwebtoken';
import type { JwtPayload } from 'jsonwebtoken';
import { AUTH_CONFIG, type AuthConfig } from './auth.config';
import { AUTH_CLOCK, type AuthClock } from './clock';

export interface AccessTokenClaims {
  readonly userId: string;
  readonly sessionId: string;
}

export interface OAuthStateClaims {
  readonly state: string;
  readonly codeVerifier: string;
  readonly returnTo: string;
  readonly deviceId: string;
}

export interface DeviceChallengeClaims {
  readonly userId: string;
  readonly deviceIdentifier: string;
  readonly returnTo: string;
}

const OAUTH_STATE_AUDIENCE = 'oauth-state';
const DEVICE_CHALLENGE_AUDIENCE = 'device-limit';

@Injectable()
export class TokenService {
  constructor(
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  private nowSeconds(): number {
    return Math.floor(this.clock.now().getTime() / 1000);
  }

  /**
   * Signs a short-lived HS256 JWT access token bound to a user and RefreshSession ID.
   */
  signAccessToken(claims: AccessTokenClaims): string {
    const issuedAt = this.nowSeconds();
    return jwt.sign(
      {
        sid: claims.sessionId,
        typ: 'access',
        iat: issuedAt,
        exp: issuedAt + this.config.accessTokenTtlSeconds,
      },
      this.config.jwtSecret,
      {
        algorithm: 'HS256',
        issuer: this.config.jwtIssuer,
        subject: claims.userId,
        noTimestamp: true,
      },
    );
  }

  /**
   * Verifies an HS256 JWT access token against the configured issuer, signature, and clock.
   */
  verifyAccessToken(token: string): AccessTokenClaims | null {
    try {
      const decoded = jwt.verify(token, this.config.jwtSecret, {
        algorithms: ['HS256'],
        issuer: this.config.jwtIssuer,
        clockTimestamp: this.nowSeconds(),
      });
      if (!decoded || typeof decoded === 'string') {
        return null;
      }
      const payload = decoded as JwtPayload & { sid?: unknown; typ?: unknown };
      if (
        payload.typ !== 'access' ||
        typeof payload.sub !== 'string' ||
        typeof payload.sid !== 'string'
      ) {
        return null;
      }
      return {
        userId: payload.sub,
        sessionId: payload.sid,
      };
    } catch {
      return null;
    }
  }

  /**
   * Signs the short-lived OAuth state + PKCE code verifier payload stored in the httpOnly state cookie.
   */
  signOAuthStatePayload(claims: OAuthStateClaims): string {
    const issuedAt = this.nowSeconds();
    return jwt.sign(
      {
        state: claims.state,
        codeVerifier: claims.codeVerifier,
        returnTo: claims.returnTo,
        deviceId: claims.deviceId,
        typ: 'oauth_state',
        iat: issuedAt,
        exp: issuedAt + this.config.oauthStateTtlSeconds,
      },
      this.config.jwtSecret,
      {
        algorithm: 'HS256',
        issuer: this.config.jwtIssuer,
        audience: OAUTH_STATE_AUDIENCE,
        noTimestamp: true,
      },
    );
  }

  /**
   * Verifies and decodes the signed OAuth state cookie payload.
   */
  verifyOAuthStatePayload(token: string): OAuthStateClaims | null {
    try {
      const decoded = jwt.verify(token, this.config.jwtSecret, {
        algorithms: ['HS256'],
        issuer: this.config.jwtIssuer,
        audience: OAUTH_STATE_AUDIENCE,
        clockTimestamp: this.nowSeconds(),
      });
      if (!decoded || typeof decoded === 'string') {
        return null;
      }
      const payload = decoded as JwtPayload & {
        state?: unknown;
        codeVerifier?: unknown;
        returnTo?: unknown;
        deviceId?: unknown;
        typ?: unknown;
      };
      if (
        payload.typ !== 'oauth_state' ||
        typeof payload.state !== 'string' ||
        typeof payload.codeVerifier !== 'string' ||
        typeof payload.returnTo !== 'string' ||
        typeof payload.deviceId !== 'string'
      ) {
        return null;
      }
      return {
        state: payload.state,
        codeVerifier: payload.codeVerifier,
        returnTo: payload.returnTo,
        deviceId: payload.deviceId,
      };
    } catch {
      return null;
    }
  }

  /**
   * Signs a short-lived device-limit challenge token scoped strictly to device-limit recovery endpoints.
   */
  signDeviceChallengeToken(claims: DeviceChallengeClaims): string {
    const issuedAt = this.nowSeconds();
    return jwt.sign(
      {
        did: claims.deviceIdentifier,
        returnTo: claims.returnTo,
        typ: 'device_limit_challenge',
        iat: issuedAt,
        exp: issuedAt + this.config.deviceChallengeTtlSeconds,
      },
      this.config.jwtSecret,
      {
        algorithm: 'HS256',
        issuer: this.config.jwtIssuer,
        audience: DEVICE_CHALLENGE_AUDIENCE,
        subject: claims.userId,
        noTimestamp: true,
      },
    );
  }

  /**
   * Verifies and decodes a device-limit challenge token.
   */
  verifyDeviceChallengeToken(token: string): DeviceChallengeClaims | null {
    try {
      const decoded = jwt.verify(token, this.config.jwtSecret, {
        algorithms: ['HS256'],
        issuer: this.config.jwtIssuer,
        audience: DEVICE_CHALLENGE_AUDIENCE,
        clockTimestamp: this.nowSeconds(),
      });
      if (!decoded || typeof decoded === 'string') {
        return null;
      }
      const payload = decoded as JwtPayload & {
        did?: unknown;
        returnTo?: unknown;
        typ?: unknown;
      };
      if (
        payload.typ !== 'device_limit_challenge' ||
        typeof payload.sub !== 'string' ||
        typeof payload.did !== 'string' ||
        typeof payload.returnTo !== 'string'
      ) {
        return null;
      }
      return {
        userId: payload.sub,
        deviceIdentifier: payload.did,
        returnTo: payload.returnTo,
      };
    } catch {
      return null;
    }
  }

  generateOpaqueToken(): string {
    return randomBytes(32).toString('base64url');
  }

  hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
    const codeVerifier = randomBytes(32).toString('base64url');
    const codeChallenge = createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');
    return { codeVerifier, codeChallenge };
  }
}
