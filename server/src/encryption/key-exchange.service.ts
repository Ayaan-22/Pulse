import { Injectable } from '@nestjs/common';
import { createECDH, pbkdf2Sync, randomBytes } from 'crypto';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User } from '../users/schemas/user.schema';

export interface KeyPair {
  publicKey: string;
  privateKey: string;
}

export interface SharedSecret {
  secret: string;
  keyId: string;
}

@Injectable()
export class KeyExchangeService {
  // Using prime256v1 (same as P-256/secp256r1) for Web Crypto API compatibility
  private readonly ALGORITHM = 'prime256v1'; // ECDH curve (P-256)

  constructor(@InjectModel(User.name) private userModel: Model<User>) {}

  /**
   * Generate a new key pair for a user
   */
  generateKeyPair(): KeyPair {
    const ecdh = createECDH(this.ALGORITHM);
    ecdh.generateKeys();

    return {
      publicKey: ecdh.getPublicKey('base64'),
      privateKey: ecdh.getPrivateKey('base64'),
    };
  }

  /**
   * Compute shared secret between two users
   */
  computeSharedSecret(privateKey: string, otherPublicKey: string): Buffer {
    const ecdh = createECDH(this.ALGORITHM);
    ecdh.setPrivateKey(Buffer.from(privateKey, 'base64'));

    return ecdh.computeSecret(Buffer.from(otherPublicKey, 'base64'));
  }

  /**
   * Derive encryption key from shared secret
   */
  deriveEncryptionKey(sharedSecret: Buffer): Buffer {
    // Use HKDF to derive a 32-byte key for AES-256
    return pbkdf2Sync(sharedSecret, 'chat-app-salt', 100000, 32, 'sha256');
  }

  /**
   * Get or create user's public key
   */
  async getUserPublicKey(userId: string): Promise<string | null> {
    const user = await this.userModel
      .findOne({ _id: userId, clientKeyRegistered: true })
      .exec();
    return user?.publicKey || null;
  }

  /**
   * Save user's public key
   */
  async registerClientPublicKey(
    userId: string,
    publicKey: string,
  ): Promise<boolean> {
    const result = await this.userModel.updateOne(
      {
        _id: userId,
        $or: [{ clientKeyRegistered: { $ne: true } }, { publicKey }],
      },
      { $set: { publicKey, clientKeyRegistered: true } },
    );
    return result.matchedCount > 0;
  }

  async saveUserPublicKey(userId: string, publicKey: string): Promise<void> {
    await this.userModel.findByIdAndUpdate(userId, {
      publicKey,
    });
  }

  /**
   * Generate conversation key for group chats
   */
  generateConversationKey(): string {
    return randomBytes(32).toString('base64');
  }
}
