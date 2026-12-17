import {
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';

type Provider = 'google' | 'github';
const providers: Provider[] = ['google', 'github'];

export function enabledProviders() {
  return providers.filter((provider) => {
    const prefix = provider.toUpperCase();
    return [
      process.env[prefix + '_CLIENT_ID'],
      process.env[prefix + '_CLIENT_SECRET'],
    ].every((value) => value && !value.startsWith('your_'));
  });
}

function createOAuthGuard(provider: Provider) {
  @Injectable()
  class ProviderGuard extends AuthGuard(provider) {
    override getAuthenticateOptions(context: ExecutionContext) {
      if (!enabledProviders().includes(provider))
        throw new ServiceUnavailableException(
          'Sign-in provider is unavailable',
        );
      const request = context.switchToHttp().getRequest<Request>();
      const response = context.switchToHttp().getResponse<Response>();
      const cookie = 'pulse_oauth_' + provider;
      const secure = (
        process.env[provider.toUpperCase() + '_CALLBACK_URL'] || ''
      ).startsWith('https:');
      const options = {
        httpOnly: true,
        sameSite: 'lax' as const,
        secure,
        path: '/api/auth/' + provider,
      };
      response.setHeader('Cache-Control', 'no-store');
      if (request.path.endsWith('/callback')) {
        const state = request.query.state;
        const expected = request.headers.cookie
          ?.split(';')
          .map((pair) => pair.trim())
          .find((pair) => pair.startsWith(cookie + '='))
          ?.slice(cookie.length + 1);
        response.clearCookie(cookie, options);
        if (
          typeof state !== 'string' ||
          !expected ||
          !/^[a-f0-9]{64}$/.test(state) ||
          !/^[a-f0-9]{64}$/.test(expected) ||
          !timingSafeEqual(Buffer.from(state), Buffer.from(expected))
        ) {
          throw new UnauthorizedException(
            'This sign-in request expired. Try again.',
          );
        }
        return { session: false };
      }

      const state = randomBytes(32).toString('hex');
      response.cookie(cookie, state, { ...options, maxAge: 10 * 60 * 1000 });
      return { state, session: false };
    }
  }
  return ProviderGuard;
}

@Injectable()
export class GoogleOAuthGuard extends createOAuthGuard('google') {}

@Injectable()
export class GitHubOAuthGuard extends createOAuthGuard('github') {}
