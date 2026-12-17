import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from './schemas/user.schema';
import { EventEmitter } from 'node:events';
import type { UpdatePrivacyDto } from './dto/update-privacy.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  readonly privacyEvents = new EventEmitter();
  constructor(@InjectModel(User.name) private userModel: Model<User>) {}

  async create(
    createUserDto: Pick<User, 'email' | 'username' | 'passwordHash'>,
  ): Promise<UserDocument> {
    const createdUser = new this.userModel(createUserDto);
    try {
      return await createdUser.save();
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 11000
      ) {
        throw new ConflictException('Email or username is already in use');
      }
      throw error;
    }
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email }).select('+passwordHash').exec();
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).exec();
  }

  async search(query: string): Promise<UserDocument[]> {
    if (typeof query !== 'string' || query.length > 100) {
      throw new BadRequestException('Search must be 100 characters or fewer');
    }
    const term = query.trim();
    if (!term) return [];
    const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return this.userModel
      .find({
        $or: [
          { username: { $regex: literal, $options: 'i' } },
          { email: { $regex: literal, $options: 'i' } },
        ],
      })
      .select('username avatarUrl email')
      .limit(10)
      .exec();
  }

  async updateProfile(
    userId: string,
    dto: { avatarUrl?: string; bio?: string; status?: string },
  ): Promise<UserDocument | null> {
    const user = await this.userModel.findById(userId).exec();
    if (!user) return null;
    if (dto.avatarUrl !== undefined) user.avatarUrl = dto.avatarUrl;
    if (dto.bio !== undefined) user.bio = dto.bio;
    if (dto.status !== undefined) user.status = dto.status;
    return user.save();
  }

  async updatePushSubscription(
    userId: string,
    subscription: string,
  ): Promise<void> {
    await this.userModel.findByIdAndUpdate(userId, {
      pushSubscription: subscription,
    });
  }

  async getPushSubscription(userId: string): Promise<string | null> {
    const u = await this.userModel
      .findById(userId)
      .select('+pushSubscription')
      .lean()
      .exec();
    return u?.pushSubscription ?? null;
  }

  async getPublicProfile(userId: string): Promise<Partial<User> | null> {
    const user = await this.userModel
      .findById(userId)
      .select(
        'username avatarUrl bio status isOnline lastSeen isInvisible hideLastSeen temporaryStatus',
      )
      .exec();
    if (!user) return null;
    return user.toObject();
  }

  async findOrCreateOAuthUser(oauthData: {
    email: string;
    username: string;
    provider: string;
    providerId: string;
    avatarUrl?: string;
  }): Promise<UserDocument> {
    const oauthIdentity = oauthData.provider + ':' + oauthData.providerId;
    const existing = await this.userModel.findOne({ oauthIdentity });
    if (existing) return existing;

    // Legacy OAuth-only accounts did not store a provider identifier.
    const legacy = await this.userModel.findOneAndUpdate(
      {
        email: oauthData.email,
        oauthIdentity: { $exists: false },
        $or: [{ passwordHash: '' }, { passwordHash: { $exists: false } }],
      },
      { $set: { oauthIdentity } },
      { returnDocument: 'after' },
    );
    if (legacy) return legacy;

    if (await this.userModel.exists({ email: oauthData.email })) {
      throw new ConflictException(
        'This email already has a Pulse account. Use your original sign-in method.',
      );
    }
    const username =
      oauthData.username.trim().slice(0, 30) || oauthData.provider;
    const duplicate = await this.userModel.exists({ username });
    return this.userModel.create({
      email: oauthData.email,
      oauthIdentity,
      username: duplicate
        ? username + '_' + crypto.randomUUID().slice(0, 8)
        : username,
      avatarUrl: oauthData.avatarUrl,
    });
  }

  async setPresence(
    userId: string,
    online: boolean,
  ): Promise<{ isOnline: boolean; invisible: boolean } | null> {
    const user = await this.userModel.findById(userId).exec();
    if (!user) return null;

    if (user.isInvisible) {
      user.isOnline = false;
      user.lastSeen = new Date();
      await user.save();
      return { isOnline: false, invisible: true };
    }

    user.isOnline = online;
    if (!online) user.lastSeen = new Date();
    await user.save();
    return { isOnline: online, invisible: false };
  }

  async updatePrivacy(
    userId: string,
    dto: UpdatePrivacyDto,
  ): Promise<UserDocument | null> {
    const user = await this.userModel.findById(userId).exec();
    if (!user) return null;

    if (dto.isInvisible !== undefined) {
      user.isInvisible = dto.isInvisible;
      if (dto.isInvisible) user.isOnline = false;
    }
    if (dto.hideLastSeen !== undefined) user.hideLastSeen = dto.hideLastSeen;
    if (dto.showReadReceipts !== undefined)
      user.showReadReceipts = dto.showReadReceipts;
    if (dto.chatLockPin !== undefined) {
      user.chatLockPin = await bcrypt.hash(dto.chatLockPin, 10);
    }
    if (dto.statusMessage !== undefined) {
      user.temporaryStatus = {
        message: dto.statusMessage,
        expiresAt: dto.statusExpiry
          ? new Date(Date.now() + dto.statusExpiry * 60000)
          : new Date(Date.now() + 24 * 60 * 60000), // Default 24h
      };
    }

    await user.save();
    if (dto.isInvisible !== undefined || dto.hideLastSeen !== undefined)
      this.privacyEvents.emit('presence', userId);
    return user;
  }
}
