import type { OAuthIdentity } from '../identity';
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-github2';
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
export class GitHubStrategy extends PassportStrategy(Strategy, 'github') {
  constructor(configService: ConfigService) {
    const clientID = configService.get<string>('GITHUB_CLIENT_ID');
    const clientSecret = configService.get<string>('GITHUB_CLIENT_SECRET');
    const callbackURL =
      configService.get<string>('GITHUB_CALLBACK_URL') ||
      'http://localhost:3000/api/auth/github/callback';

    // GitHub OAuth is optional, only throw error if partially configured
    if ((clientID && !clientSecret) || (!clientID && clientSecret)) {
      throw new Error(
        'GitHub OAuth credentials are incomplete. Please set both GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in your .env file, or remove both.',
      );
    }

    // If credentials are not set, provide defaults (OAuth won't work but app will start)
    // User should set credentials to enable GitHub OAuth
    const finalClientID = clientID || 'not-configured';
    const finalClientSecret = clientSecret || 'not-configured';

    super({
      clientID: finalClientID,
      clientSecret: finalClientSecret,
      callbackURL,
      scope: ['user:email'],
      allRawEmails: true,
    });
  }

  validate(...[, , profile]: [string, string, ProviderProfile]): OAuthIdentity {
    const email = profile.emails?.find(
      (entry) => entry.verified && entry.primary,
    )?.value;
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
      provider: 'github',
      providerId: profile.id,
      picture: profile.photos?.[0]?.value,
    };
  }
}
