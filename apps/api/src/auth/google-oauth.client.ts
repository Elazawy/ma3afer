import {
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { AUTH_CONFIG, type AuthConfig } from './auth.config';

export interface GoogleOAuthProfile {
  readonly providerId: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly displayName: string | null;
  readonly avatarUrl: string | null;
}

export interface GoogleOAuthClient {
  buildAuthorizationUrl(params: {
    state: string;
    codeChallenge: string;
    redirectUri: string;
  }): string;
  exchangeCodeForProfile(params: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }): Promise<GoogleOAuthProfile>;
}

export const GOOGLE_OAUTH_CLIENT = Symbol('GOOGLE_OAUTH_CLIENT');

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_ENDPOINT =
  'https://openidconnect.googleapis.com/v1/userinfo';
const OAUTH_HTTP_TIMEOUT_MS = 10_000;

@Injectable()
export class HttpGoogleOAuthClient implements GoogleOAuthClient {
  constructor(@Inject(AUTH_CONFIG) private readonly config: AuthConfig) {}

  private requireClientCredentials(): {
    clientId: string;
    clientSecret: string;
  } {
    if (!this.config.googleClientId || !this.config.googleClientSecret) {
      throw new ServiceUnavailableException(
        'Google OAuth is not configured on the API server.',
      );
    }
    return {
      clientId: this.config.googleClientId,
      clientSecret: this.config.googleClientSecret,
    };
  }

  private async fetchJson(
    url: string,
    init: RequestInit,
    messages: {
      networkError: string;
      statusError: string;
      parseError: string;
    },
  ): Promise<Record<string, unknown>> {
    let response: Response;
    try {
      response = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(OAUTH_HTTP_TIMEOUT_MS),
      });
    } catch {
      throw new UnauthorizedException(messages.networkError);
    }

    if (!response.ok) {
      throw new UnauthorizedException(messages.statusError);
    }

    try {
      return (await response.json()) as Record<string, unknown>;
    } catch {
      throw new UnauthorizedException(messages.parseError);
    }
  }

  buildAuthorizationUrl(params: {
    state: string;
    codeChallenge: string;
    redirectUri: string;
  }): string {
    const { clientId } = this.requireClientCredentials();
    const url = new URL(GOOGLE_AUTH_ENDPOINT);
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', params.redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'openid email profile');
    url.searchParams.set('state', params.state);
    url.searchParams.set('code_challenge', params.codeChallenge);
    url.searchParams.set('code_challenge_method', 'S256');
    url.searchParams.set('prompt', 'select_account');
    return url.toString();
  }

  async exchangeCodeForProfile(params: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }): Promise<GoogleOAuthProfile> {
    const { clientId, clientSecret } = this.requireClientCredentials();

    const tokenBody = new URLSearchParams({
      code: params.code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: params.redirectUri,
      grant_type: 'authorization_code',
      code_verifier: params.codeVerifier,
    });

    const tokenJson = await this.fetchJson(
      GOOGLE_TOKEN_ENDPOINT,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          accept: 'application/json',
        },
        body: tokenBody.toString(),
      },
      {
        networkError: 'Failed to exchange Google authorization code.',
        statusError: 'Google rejected the authorization code.',
        parseError: 'Google returned an unreadable token response.',
      },
    );

    const accessToken = tokenJson.access_token;
    if (typeof accessToken !== 'string' || accessToken.length === 0) {
      throw new UnauthorizedException(
        'Google token response did not include an access token.',
      );
    }

    const profileJson = await this.fetchJson(
      GOOGLE_USERINFO_ENDPOINT,
      {
        method: 'GET',
        headers: {
          authorization: `Bearer ${accessToken}`,
          accept: 'application/json',
        },
      },
      {
        networkError: 'Failed to fetch Google user profile.',
        statusError: 'Google userinfo request failed.',
        parseError: 'Google returned an unreadable userinfo response.',
      },
    );

    const providerId = profileJson.sub;
    const email = profileJson.email;

    if (
      typeof providerId !== 'string' ||
      providerId.trim().length === 0 ||
      typeof email !== 'string' ||
      email.trim().length === 0
    ) {
      throw new UnauthorizedException(
        'Google userinfo response is missing required identity claims.',
      );
    }

    const rawName = profileJson.name;
    const rawPicture = profileJson.picture;

    return {
      providerId: providerId.trim(),
      email: email.trim(),
      emailVerified: profileJson.email_verified === true,
      displayName:
        typeof rawName === 'string' && rawName.trim().length > 0
          ? rawName.trim()
          : null,
      avatarUrl:
        typeof rawPicture === 'string' && rawPicture.trim().length > 0
          ? rawPicture.trim()
          : null,
    };
  }
}
