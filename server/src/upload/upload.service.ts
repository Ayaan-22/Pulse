import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { createHmac, randomBytes } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { Conversation } from '../chat/schemas/conversation.schema';
import { Message } from '../chat/schemas/message.schema';
import { EncryptionService } from '../encryption/encryption.service';
import { User } from '../users/schemas/user.schema';
import { FileMetadata } from './schemas/file-metadata.schema';

const filenamePattern =
  /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}(?:\.[a-zA-Z0-9]{1,16})?$/;
const inlineTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/avif',
  'video/mp4',
  'video/webm',
  'video/ogg',
  'audio/webm',
  'audio/ogg',
  'audio/mpeg',
  'audio/mp4',
  'audio/wav',
  'audio/x-wav',
]);

@Injectable()
export class UploadService {
  private readonly uploadsDir = resolve(process.env.UPLOAD_DIR || './uploads');
  private readonly encryptionKey: Buffer;

  constructor(
    @InjectModel(FileMetadata.name)
    private readonly fileMetadataModel: Model<FileMetadata>,
    @InjectModel(Conversation.name)
    private readonly conversations: Model<Conversation>,
    @InjectModel(Message.name) private readonly messages: Model<Message>,
    @InjectModel(User.name) private readonly users: Model<User>,
    private readonly encryptionService: EncryptionService,
  ) {
    const configured = process.env.MEDIA_ENCRYPTION_KEY;
    if (configured) {
      this.encryptionKey = Buffer.from(configured, 'base64');
      if (this.encryptionKey.length !== 32)
        throw new Error('MEDIA_ENCRYPTION_KEY must decode to 32 bytes');
    } else {
      this.encryptionKey = createHmac('sha256', process.env.JWT_SECRET!)
        .update('pulse:media:v1')
        .digest();
    }
  }

  async saveEncryptedFile(
    file: Express.Multer.File,
    userId: string,
    encrypt = true,
    avatar = false,
  ) {
    let buffer = file.buffer;
    let mimetype = file.mimetype.split(';')[0];
    let extension = file.originalname
      .match(/\.([a-zA-Z0-9]{1,16})$/)?.[1]
      ?.toLowerCase();
    if (avatar) {
      try {
        buffer = await sharp(buffer, { limitInputPixels: 20_000_000 })
          .rotate()
          .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
          .webp()
          .toBuffer();
      } catch {
        throw new BadRequestException('Choose a valid profile image');
      }
      mimetype = 'image/webp';
      extension = 'webp';
    }
    const filename = [randomBytes(20).toString('hex'), extension]
      .filter(Boolean)
      .join('.');
    const filePath = join(this.uploadsDir, filename);
    const metadata: Partial<FileMetadata> = {
      filename,
      originalName: file.originalname,
      mimetype,
      size: buffer.length,
      uploadedBy: userId,
      isEncrypted: encrypt,
    };

    if (encrypt) {
      const encrypted = this.encryptionService.encryptBinary(
        buffer,
        this.encryptionKey,
      );
      buffer = Buffer.from(encrypted.encryptedContent, 'base64');
      metadata.encryptionIv = encrypted.iv;
      metadata.encryptionTag = encrypted.tag;
      metadata.encryptionAlgorithm = encrypted.algorithm;
    }
    await mkdir(this.uploadsDir, { recursive: true });
    await writeFile(filePath, buffer, { flag: 'wx' });
    try {
      await this.fileMetadataModel.create(metadata);
    } catch (error) {
      await unlink(filePath).catch(() => {});
      throw error;
    }

    return { url: `/uploads/${filename}`, filename, mimetype };
  }

  async requireOwnedAttachment(url: string, userId: string) {
    const filename = url.match(/^\/(?:api\/)?uploads\/([^/]+)$/)?.[1];
    if (
      !filename ||
      !filenamePattern.test(filename) ||
      !(await this.fileMetadataModel.exists({ filename, uploadedBy: userId }))
    ) {
      throw new BadRequestException('Attach a file you uploaded');
    }
  }

  async getFileMetadata(filename: string, userId: string, ownerOnly = false) {
    if (!filenamePattern.test(filename))
      throw new NotFoundException('File not found');
    const metadata = await this.fileMetadataModel.findOne({ filename }).exec();
    if (!metadata) throw new NotFoundException('File not found');
    if (metadata.uploadedBy === userId) return metadata;

    if (!ownerOnly) {
      const paths = [`/uploads/${filename}`, `/api/uploads/${filename}`];
      if (
        Types.ObjectId.isValid(metadata.uploadedBy) &&
        inlineTypes.has(metadata.mimetype) &&
        (await this.users.exists({
          _id: metadata.uploadedBy,
          avatarUrl: { $in: paths },
        }))
      )
        return metadata;
      const memberships = (
        await this.conversations.distinct('_id', { participants: userId })
      ).map(String);
      const groupImage =
        Types.ObjectId.isValid(metadata.uploadedBy) &&
        (await this.conversations.exists({
          _id: { $in: memberships },
          admins: metadata.uploadedBy,
          groupImage: { $in: paths },
        }));
      if (
        groupImage ||
        (await this.messages.exists({
          conversationId: { $in: memberships },
          type: { $in: ['image', 'audio', 'video', 'file'] },
          deletedAt: null,
          $and: [
            { $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] },
            {
              $or: [{ mediaUrl: { $in: paths } }, { content: { $in: paths } }],
            },
          ],
        }))
      )
        return metadata;
    }
    throw new NotFoundException('File not found');
  }

  async getDecryptedFile(filename: string, userId: string) {
    const metadata = await this.getFileMetadata(filename, userId);
    let buffer: Buffer;
    try {
      buffer = await readFile(join(this.uploadsDir, filename));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT')
        throw new NotFoundException('File not found');
      throw error;
    }
    if (metadata.isEncrypted) {
      buffer = this.encryptionService.decryptBinary(
        {
          encryptedContent: buffer.toString('base64'),
          iv: metadata.encryptionIv || '',
          tag: metadata.encryptionTag || '',
          algorithm: metadata.encryptionAlgorithm || 'aes-256-gcm',
        },
        this.encryptionKey,
      );
    }
    // Older encrypted image uploads were stored as JPEG regardless of the input MIME type.
    const mimetype =
      buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
        ? 'image/jpeg'
        : metadata.mimetype;
    return {
      buffer,
      originalName: metadata.originalName,
      mimetype: inlineTypes.has(mimetype)
        ? mimetype
        : 'application/octet-stream',
    };
  }

  async deleteFile(filename: string, userId: string) {
    const metadata = await this.getFileMetadata(filename, userId, true);
    await unlink(join(this.uploadsDir, filename)).catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT') throw error;
      },
    );
    await this.fileMetadataModel.deleteOne({ _id: metadata._id });
  }
}
