import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User } from '../users/schemas/user.schema';
import { Conversation } from './schemas/conversation.schema';
import { GroupKey } from './schemas/group-key.schema';
import type { InstallGroupKeyDto } from './dto/group-key.dto';

@Injectable()
export class GroupEncryptionService {
  constructor(
    @InjectModel(Conversation.name)
    private readonly conversations: Model<Conversation>,
    @InjectModel(GroupKey.name) private readonly keys: Model<GroupKey>,
    @InjectModel(User.name) private readonly users: Model<User>,
  ) {}

  private async groupFor(conversationId: string, userId: string) {
    const group = await this.conversations.findOne({
      _id: conversationId,
      type: 'group',
      participants: userId,
    });
    if (!group) throw new NotFoundException('Group not found');
    return group;
  }

  private async directory(ids: Types.ObjectId[]) {
    return this.users
      .find({ _id: { $in: ids }, clientKeyRegistered: true })
      .select('publicKey')
      .lean();
  }

  private canInstall(group: Conversation, userId: string) {
    return (
      group.groupEncryptionEnabled ||
      group.admins?.some((id) => id.toString() === userId)
    );
  }

  async setup(conversationId: string, userId: string) {
    const group = await this.groupFor(conversationId, userId);
    if (!this.canInstall(group, userId))
      throw new ForbiddenException('Only a group admin can enable encryption');
    if (group.participants.length > 250)
      throw new BadRequestException(
        'Group encryption supports up to 250 members',
      );
    const users = await this.directory(group.participants);
    if (users.length !== group.participants.length) {
      throw new ConflictException(
        'Every member must open Pulse on a browser with a registered key before encryption can start',
      );
    }
    return {
      revision: group.groupKeyRevision,
      epoch: group.groupKeyEpoch || null,
      members: users.map((user) => ({
        userId: user._id.toString(),
        publicKey: user.publicKey,
      })),
    };
  }

  async install(
    conversationId: string,
    userId: string,
    dto: InstallGroupKeyDto,
  ) {
    const group = await this.groupFor(conversationId, userId);
    if (!this.canInstall(group, userId))
      throw new ForbiddenException('Only a group admin can enable encryption');
    if (group.groupKeyRevision !== dto.revision)
      throw new ConflictException('Group membership changed. Try again.');
    if (group.groupKeyEpoch)
      return { epoch: group.groupKeyEpoch, installed: false };

    const members = new Set(group.participants.map(String));
    const receivers = new Set(
      dto.envelopes.map((wrap) => wrap.userId.toLowerCase()),
    );
    if (
      receivers.size !== members.size ||
      dto.envelopes.length !== members.size ||
      [...receivers].some((id) => !members.has(id))
    ) {
      throw new BadRequestException('Provide one wrapped key for every member');
    }
    const users = await this.directory(group.participants);
    const sender = users.find((user) => user._id.toString() === userId);
    if (users.length !== members.size || !sender?.publicKey) {
      throw new ConflictException('Every group member needs a registered key');
    }
    const key = await this.keys.create({
      conversationId: group._id,
      epoch: dto.epoch,
      senderPublicKey: sender.publicKey,
      envelopes: dto.envelopes,
    });
    const saved = await this.conversations.updateOne(
      {
        _id: group._id,
        participants: userId,
        groupKeyEpoch: null,
        ...(dto.revision === 0
          ? {
              $or: [
                { groupKeyRevision: 0 },
                { groupKeyRevision: { $exists: false } },
              ],
            }
          : { groupKeyRevision: dto.revision }),
        ...(group.groupEncryptionEnabled
          ? { groupEncryptionEnabled: true }
          : { admins: userId }),
      },
      {
        $set: {
          groupEncryptionEnabled: true,
          groupKeyEpoch: dto.epoch,
          groupKeyRevision: dto.revision,
        },
        $inc: { __v: 1 },
      },
      { timestamps: false },
    );
    if (saved.modifiedCount) return { epoch: dto.epoch, installed: true };

    await this.keys.deleteOne({ _id: key._id });
    const updated = await this.groupFor(conversationId, userId);
    if (updated.groupKeyEpoch)
      return { epoch: updated.groupKeyEpoch, installed: false };
    throw new ConflictException('Group membership changed. Try again.');
  }

  async envelope(conversationId: string, epoch: string, userId: string) {
    await this.groupFor(conversationId, userId);
    const key = await this.keys
      .findOne(
        { conversationId, epoch, 'envelopes.userId': userId },
        {
          senderPublicKey: 1,
          envelopes: { $elemMatch: { userId: new Types.ObjectId(userId) } },
        },
      )
      .lean();
    const envelope = key?.envelopes[0];
    if (!key || !envelope)
      throw new NotFoundException(
        'No encryption key is available for this message',
      );
    return {
      senderPublicKey: key.senderPublicKey,
      encryptedContent: envelope.encryptedContent,
      iv: envelope.iv,
      tag: envelope.tag,
    };
  }
}
