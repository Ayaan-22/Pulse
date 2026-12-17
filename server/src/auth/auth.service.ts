import type { OAuthIdentity } from './identity';
import { publicAccount } from '../users/public-account';
import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { EventEmitter } from 'node:events';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { UserDocument } from '../users/schemas/user.schema';
import { Session, SessionDocument } from './schemas/session.schema';

@Injectable()
export class AuthService {
  readonly sessionEvents = new EventEmitter();
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    @InjectModel(Session.name) private sessionModel: Model<Session>,
  ) {}

  async validateUser(
    email: string,
    pass: string,
  ): Promise<UserDocument | null> {
    const user = await this.usersService.findByEmail(email);
    if (user?.passwordHash && (await bcrypt.compare(pass, user.passwordHash))) {
      return user;
    }
    return null;
  }

  private generateRefreshToken(): string {
    return crypto.randomBytes(64).toString('hex');
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  async isSessionActive(userId: string, sessionId: string): Promise<boolean> {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(sessionId))
      return false;
    return Boolean(
      await this.sessionModel.exists({
        _id: sessionId,
        userId,
        isActive: true,
        expiresAt: { $gt: new Date() },
      }),
    );
  }

  private async createSession(
    userId: string,
    ipAddress: string,
    userAgent: string,
  ): Promise<{ id: string; token: string }> {
    const refreshToken = this.generateRefreshToken();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30 days

    const session = new this.sessionModel({
      userId: new Types.ObjectId(userId),
      refreshToken: this.hashToken(refreshToken),
      ipAddress,
      userAgent,
      expiresAt,
      isActive: true,
    });

    await session.save();
    return { id: session._id.toString(), token: refreshToken };
  }

  async login(loginDto: LoginDto, ipAddress?: string, userAgent?: string) {
    const user = await this.validateUser(loginDto.email, loginDto.password);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Create session
    const session = await this.createSession(
      user._id.toString(),
      ipAddress || 'unknown',
      userAgent || 'unknown',
    );

    const payload = {
      username: user.username,
      email: user.email,
      sub: user._id.toString(),
      sessionId: session.id,
    };

    const access_token = this.jwtService.sign(payload);

    return {
      access_token,
      refresh_token: session.token,
      user: publicAccount(user),
    };
  }

  async register(
    registerDto: RegisterDto,
    ipAddress?: string,
    userAgent?: string,
  ) {
    if (Buffer.byteLength(registerDto.password, 'utf8') > 72) {
      throw new BadRequestException('Password must be 72 bytes or fewer');
    }
    const hashedPassword = await bcrypt.hash(registerDto.password, 10);
    const newUser = await this.usersService.create({
      email: registerDto.email,
      username: registerDto.username,
      passwordHash: hashedPassword,
    });

    // Create session
    const session = await this.createSession(
      newUser._id.toString(),
      ipAddress || 'unknown',
      userAgent || 'unknown',
    );

    const payload = {
      username: newUser.username,
      email: newUser.email,
      sub: newUser._id.toString(),
      sessionId: session.id,
    };

    const access_token = this.jwtService.sign(payload);
    return {
      access_token,
      refresh_token: session.token,
      user: publicAccount(newUser),
    };
  }

  async refreshToken(refreshToken: string): Promise<{ access_token: string }> {
    if (!/^[a-f0-9]{128}$/.test(refreshToken))
      throw new UnauthorizedException('Invalid refresh token');
    const session = await this.sessionModel.findOne({
      refreshToken: { $in: [this.hashToken(refreshToken), refreshToken] },
      isActive: true,
    });

    if (!session || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (session.refreshToken === refreshToken) {
      await this.sessionModel.updateOne(
        { _id: session._id, refreshToken, isActive: true },
        { $set: { refreshToken: this.hashToken(refreshToken) } },
      );
    }

    const user = await this.usersService.findById(session.userId.toString());
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const payload = {
      username: user.username,
      email: user.email,
      sub: user._id.toString(),
      sessionId: session._id.toString(),
    };

    return {
      access_token: this.jwtService.sign(payload),
    };
  }

  async revokeSession(sessionId: string, userId: string): Promise<boolean> {
    if (!Types.ObjectId.isValid(sessionId)) return false;
    const result = await this.sessionModel.updateOne(
      {
        _id: sessionId,
        userId,
        isActive: true,
      },
      { $set: { isActive: false, revokedAt: new Date() } },
    );

    if (result.modifiedCount) {
      this.sessionEvents.emit('revoked', `session:${sessionId}`);
    }
    return result.modifiedCount > 0;
  }

  async revokeAllSessions(userId: string): Promise<void> {
    await this.sessionModel.updateMany(
      { userId: new Types.ObjectId(userId), isActive: true },
      {
        isActive: false,
        revokedAt: new Date(),
      },
    );
    this.sessionEvents.emit('revoked', `user:${userId}`);
  }

  async getUserSessions(userId: string): Promise<SessionDocument[]> {
    return this.sessionModel
      .find({
        userId: new Types.ObjectId(userId),
        isActive: true,
        expiresAt: { $gt: new Date() },
      })
      .select('-refreshToken')
      .sort({ createdAt: -1 })
      .exec();
  }

  async createOAuthCode(user: OAuthIdentity) {
    const dbUser = await this.usersService.findOrCreateOAuthUser({
      email: user.email,
      username: user.username,
      provider: user.provider,
      providerId: user.providerId,
      avatarUrl: user.picture,
    });
    const code = crypto.randomBytes(32).toString('hex');
    await this.sessionModel.create({
      userId: dbUser._id,
      refreshToken: this.hashToken(code),
      ipAddress: 'oauth',
      isActive: false,
      expiresAt: new Date(Date.now() + 120_000),
    });
    return code;
  }

  async exchangeOAuthCode(code: string, ipAddress: string, userAgent: string) {
    const exchange = await this.sessionModel.findOneAndDelete({
      refreshToken: this.hashToken(code),
      isActive: false,
      ipAddress: 'oauth',
      expiresAt: { $gt: new Date() },
    });
    if (!exchange)
      throw new UnauthorizedException(
        'This sign-in request expired. Try again.',
      );
    const user = await this.usersService.findById(exchange.userId.toString());
    if (!user) throw new UnauthorizedException();
    const session = await this.createSession(
      user._id.toString(),
      ipAddress || 'unknown',
      userAgent || 'unknown',
    );
    return {
      access_token: this.jwtService.sign({
        username: user.username,
        email: user.email,
        sub: user._id.toString(),
        sessionId: session.id,
      }),
      refresh_token: session.token,
      user: publicAccount(user),
    };
  }
}
