import { Injectable } from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
} from 'crypto';
import { KeyExchangeService } from './key-exchange.service';
import { EncryptedMessageDto } from './dto/encrypted-message.dto';

@Injectable()
export class EncryptionService {
  private readonly ALGORITHM = 'aes-256-gcm';
  private readonly IV_LENGTH = 16; // 128 bits
  private readonly TAG_LENGTH = 16; // 128 bits
  private readonly KEY_LENGTH = 32; // 256 bits

  constructor(private keyExchangeService: KeyExchangeService) {}

  /**
   * Encrypt a message using AES-256-GCM
   */
  encryptMessage(
    plaintext: string,
    encryptionKey: Buffer,
  ): EncryptedMessageDto {
    const iv = randomBytes(this.IV_LENGTH);
    const cipher = createCipheriv(this.ALGORITHM, encryptionKey, iv);

    let encrypted = cipher.update(plaintext, 'utf8');
    encrypted = Buffer.concat([encrypted, cipher.final()]);

    const tag = cipher.getAuthTag();

    return {
      encryptedContent: encrypted.toString('base64'),
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      algorithm: this.ALGORITHM,
    };
  }

  /**
   * Decrypt a message using AES-256-GCM
   */
  decryptMessage(
    encryptedData: EncryptedMessageDto,
    encryptionKey: Buffer,
  ): string {
    const iv = Buffer.from(encryptedData.iv, 'base64');
    const tag = Buffer.from(encryptedData.tag, 'base64');
    const encrypted = Buffer.from(encryptedData.encryptedContent, 'base64');

    const decipher = createDecipheriv(this.ALGORITHM, encryptionKey, iv);
    decipher.setAuthTag(tag);

    let decrypted = decipher.update(encrypted);
    decrypted = Buffer.concat([decrypted, decipher.final()]);

    return decrypted.toString('utf8');
  }

  /**
   * Encrypt message for a specific recipient using their public key
   */
  encryptForRecipient(
    plaintext: string,
    senderPrivateKey: string,
    recipientPublicKey: string,
  ): EncryptedMessageDto {
    // Compute shared secret
    const sharedSecret = this.keyExchangeService.computeSharedSecret(
      senderPrivateKey,
      recipientPublicKey,
    );

    // Derive encryption key
    const encryptionKey =
      this.keyExchangeService.deriveEncryptionKey(sharedSecret);

    // Encrypt message
    return this.encryptMessage(plaintext, encryptionKey);
  }

  /**
   * Decrypt message from a specific sender using their public key
   */
  decryptFromSender(
    encryptedData: EncryptedMessageDto,
    recipientPrivateKey: string,
    senderPublicKey: string,
  ): string {
    // Compute shared secret
    const sharedSecret = this.keyExchangeService.computeSharedSecret(
      recipientPrivateKey,
      senderPublicKey,
    );

    // Derive encryption key
    const encryptionKey =
      this.keyExchangeService.deriveEncryptionKey(sharedSecret);

    // Decrypt message
    return this.decryptMessage(encryptedData, encryptionKey);
  }

  /**
   * Encrypt message for group conversation
   */
  encryptForGroup(
    plaintext: string,
    conversationKey: string,
  ): EncryptedMessageDto {
    const encryptionKey = Buffer.from(conversationKey, 'base64');
    return this.encryptMessage(plaintext, encryptionKey);
  }

  /**
   * Decrypt message from group conversation
   */
  decryptFromGroup(
    encryptedData: EncryptedMessageDto,
    conversationKey: string,
  ): string {
    const encryptionKey = Buffer.from(conversationKey, 'base64');
    return this.decryptMessage(encryptedData, encryptionKey);
  }

  /**
   * Encrypt binary data (for files)
   */
  encryptBinary(data: Buffer, encryptionKey: Buffer): EncryptedMessageDto {
    const iv = randomBytes(this.IV_LENGTH);
    const cipher = createCipheriv(this.ALGORITHM, encryptionKey, iv);

    let encrypted = cipher.update(data);
    encrypted = Buffer.concat([encrypted, cipher.final()]);

    const tag = cipher.getAuthTag();

    return {
      encryptedContent: encrypted.toString('base64'),
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      algorithm: this.ALGORITHM,
    };
  }

  /**
   * Decrypt binary data (for files)
   */
  decryptBinary(
    encryptedData: EncryptedMessageDto,
    encryptionKey: Buffer,
  ): Buffer {
    const iv = Buffer.from(encryptedData.iv, 'base64');
    const tag = Buffer.from(encryptedData.tag, 'base64');
    const encrypted = Buffer.from(encryptedData.encryptedContent, 'base64');

    const decipher = createDecipheriv(this.ALGORITHM, encryptionKey, iv);
    decipher.setAuthTag(tag);

    let decrypted = decipher.update(encrypted);
    decrypted = Buffer.concat([decrypted, decipher.final()]);

    return decrypted;
  }

  /**
   * Hash a key for storage/identification
   */
  hashKey(key: string): string {
    return createHash('sha256').update(key).digest('base64');
  }
}
