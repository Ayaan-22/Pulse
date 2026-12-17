import type { OAuthIdentity } from './identity';
import type { Request as HttpRequest } from 'express';
import type { AuthenticatedRequest } from './identity';
import {
  Controller,
  Delete,
  Param,
  NotFoundException,
  Post,
  Body,
  Get,
  UseGuards,
  Request,
  Ip,
  Headers,
  Req,
  Res,
  UseFilters,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { AuthGuard } from '@nestjs/passport';
import type { Response } from 'express';
import { OAuthExceptionFilter } from './oauth-exception.filter';
import {
  enabledProviders,
  GoogleOAuthGuard,
  GitHubOAuthGuard,
} from './guards/oauth.guard';
import { Throttle } from '@nestjs/throttler';
import { Matches } from 'class-validator';

class OAuthExchangeDto {
  @Matches(/^[a-f0-9]{64}$/)
  code: string;
}

@Controller('auth')
@UseFilters(OAuthExceptionFilter)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  async login(
    @Body() loginDto: LoginDto,
    @Ip() ipAddress: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.authService.login(loginDto, ipAddress, userAgent);
  }

  @Post('register')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async register(
    @Body() registerDto: RegisterDto,
    @Ip() ipAddress: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.authService.register(registerDto, ipAddress, userAgent);
  }

  @Post('refresh')
  async refresh(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.refreshToken(refreshTokenDto.refresh_token);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('logout')
  async logout(@Request() req: AuthenticatedRequest) {
    const sessionId = req.user.sessionId;
    if (sessionId) {
      await this.authService.revokeSession(sessionId, req.user.userId);
    }
    return { message: 'Logged out successfully' };
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('logout-all')
  async logoutAll(@Request() req: AuthenticatedRequest) {
    await this.authService.revokeAllSessions(req.user.userId);
    return { message: 'All sessions revoked successfully' };
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('sessions')
  async getSessions(@Request() req: AuthenticatedRequest) {
    const sessions = await this.authService.getUserSessions(req.user.userId);
    return sessions.map((session) => ({
      _id: session._id.toString(),
      current: session._id.toString() === req.user.sessionId,
      userAgent: session.userAgent,
      ipAddress: session.ipAddress,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
    }));
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete('sessions/:id')
  async deleteSession(
    @Param('id') id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    if (!(await this.authService.revokeSession(id, req.user.userId))) {
      throw new NotFoundException('Session not found');
    }
    return { revoked: true };
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('profile')
  getProfile(@Request() req: AuthenticatedRequest) {
    // Return basic user info from JWT payload
    // Full profile with admin status should be fetched from /users/me
    return {
      ...req.user,
      _id: req.user.userId,
    };
  }

  @Get('providers')
  getProviders() {
    return enabledProviders();
  }

  @Get('google')
  @UseGuards(GoogleOAuthGuard)
  googleAuth() {}

  @Get('github')
  @UseGuards(GitHubOAuthGuard)
  githubAuth() {}

  @Get('google/callback')
  @UseGuards(GoogleOAuthGuard)
  googleCallback(
    @Req() req: HttpRequest & { user: OAuthIdentity },
    @Res() res: Response,
  ) {
    return this.finishOAuth(req, res);
  }

  @Get('github/callback')
  @UseGuards(GitHubOAuthGuard)
  githubCallback(
    @Req() req: HttpRequest & { user: OAuthIdentity },
    @Res() res: Response,
  ) {
    return this.finishOAuth(req, res);
  }

  @Post('oauth/exchange')
  exchangeOAuth(
    @Body() dto: OAuthExchangeDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.authService.exchangeOAuthCode(dto.code, ip, userAgent);
  }

  private async finishOAuth(
    req: HttpRequest & { user: OAuthIdentity },
    res: Response,
  ) {
    const code = await this.authService.createOAuthCode(req.user);
    const redirect = new URL(
      '/auth/callback',
      process.env.CLIENT_URL || 'http://localhost:5173',
    );
    redirect.hash = new URLSearchParams({ code }).toString();
    res.setHeader('Referrer-Policy', 'no-referrer');
    return res.redirect(redirect.toString());
  }
}
