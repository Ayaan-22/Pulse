import type { OAuthIdentity } from '../identity';
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-google-oauth20';
import { ConfigService } from '@nestjs/config';

interface ProviderProfile {
  id?: string;
  username?: string;
  displayName?: string;
  emails?: Array<{ value: string; verified?: boolean; primary?: boolean }>;
  photos?: Array<{ value: string }>;
  name?: { givenName?: string; familyName?: string };
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(configService: ConfigService) {
    const clientID = configService.get<string>('GOOGLE_CLIENT_ID');
    const clientSecret = configService.get<string>('GOOGLE_CLIENT_SECRET');
    const callbackURL =
      configService.get<string>('GOOGLE_CALLBACK_URL') ||
      'http://localhost:3000/api/auth/google/callback';

    // OAuth is optional. Missing credentials must not prevent the API from booting.
    if ((clientID && !clientSecret) || (!clientID && clientSecret)) {
      throw new Error(
        'Google OAuth credentials are incomplete. Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither.',
      );
    }

    super({
      clientID: clientID || 'not-configured',
      clientSecret: clientSecret || 'not-configured',
      callbackURL,
      scope: ['email', 'profile'],
    });
  }

  validate(...[, , profile]: [string, string, ProviderProfile]): OAuthIdentity {
    const email = profile.emails?.find((entry) => entry.verified)?.value;
    if (!email || !profile.id)
      throw new Error('OAuth provider did not return a verified account');
    const username =
      profile.displayName ||
      profile.username ||
      [profile.name?.givenName, profile.name?.familyName]
        .filter(Boolean)
        .join(' ');
    return {
      email,
      username: username.trim() || email.split('@')[0] || 'user',
      provider: 'google',
      providerId: profile.id,
      picture: profile.photos?.[0]?.value,
    };
  }
}
