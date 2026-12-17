import { ConversationPreference } from './schemas/conversation-preference.schema';
import type { ConversationPreferenceDto } from './dto/conversation-preference.dto';
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, QueryFilter } from 'mongoose';
import { UploadService } from '../upload/upload.service';
import { User, UserDocument } from '../users/schemas/user.schema';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Message, MessagePoll } from './schemas/message.schema';
import {
  Conversation,
  ConversationDocument,
} from './schemas/conversation.schema';
import { Call, callTimelineEntry } from './schemas/call.schema';
import type { CreatePollDto } from './dto/poll.dto';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';
import { ModerationService } from '../moderation/moderation.service';

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(Message.name) private messageModel: Model<Message>,
    @InjectModel(Conversation.name)
    private conversationModel: Model<Conversation>,
    @InjectModel(Call.name) private callModel: Model<Call>,
    private moderationService: ModerationService,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly uploads: UploadService,
    @InjectModel(ConversationPreference.name)
    private readonly preferences: Model<ConversationPreference>,
  ) {}

  async sendMessage(
    payload: {
      conversationId: string;
      content: string;
      senderId: string;
      type: string;
      isEncrypted?: boolean;
      encryptedContent?: string;
      encryptionIv?: string;
      encryptionTag?: string;
      encryptionAlgorithm?: string;
      encryptionEpoch?: string;
      expiresAt?: Date;
      isIncognito?: boolean;
      replyTo?: string;
      mediaUrl?: string;
      poll?: MessagePoll;
      announcement?: boolean;
    },
    forwarding = false,
  ) {
    if (await this.moderationService.isUserBanned(payload.senderId)) {
      throw new ForbiddenException('Your account has been banned');
    }

    const conversation = await this.requireMember(
      payload.conversationId,
      payload.senderId,
    );
    if (
      payload.announcement &&
      (conversation.type !== 'group' ||
        !this.isAdmin(conversation, payload.senderId))
    ) {
      throw new ForbiddenException('Only group admins can send announcements');
    }
    if (payload.isEncrypted && payload.type !== 'text') {
      throw new BadRequestException(
        'Encryption is available for text messages',
      );
    }
    if (
      conversation.type === 'group' &&
      payload.isEncrypted &&
      (!conversation.groupEncryptionEnabled ||
        !payload.encryptionEpoch ||
        payload.encryptionEpoch !== conversation.groupKeyEpoch)
    ) {
      throw new ConflictException(
        'Group encryption keys changed. Refresh and send again.',
      );
    }
    if (conversation.type === 'private' && payload.encryptionEpoch) {
      throw new BadRequestException('Direct messages do not use group keys');
    }
    if (
      payload.isEncrypted &&
      (Buffer.from(payload.encryptionIv || '', 'base64').length !== 12 ||
        Buffer.from(payload.encryptionTag || '', 'base64').length !== 16 ||
        !Buffer.from(payload.encryptedContent || '', 'base64').length)
    ) {
      throw new BadRequestException('Invalid encrypted message');
    }
    if (
      (conversation.type === 'private'
        ? conversation.isEncrypted
        : conversation.groupEncryptionEnabled) &&
      payload.type === 'text' &&
      !payload.isEncrypted
    ) {
      throw new BadRequestException(
        'This conversation requires encryption for text messages',
      );
    }

    if (payload.type !== 'text' && payload.type !== 'poll' && !forwarding) {
      const externalImage =
        payload.type === 'image' && /^https:\/\/[^\s]+$/.test(payload.content);
      if (!externalImage)
        await this.uploads.requireOwnedAttachment(
          payload.content,
          payload.senderId,
        );
    }

    // Check moderation (only for text messages, not encrypted)
    if (
      (payload.type === 'text' || payload.type === 'poll') &&
      !payload.isEncrypted
    ) {
      const moderationCheck =
        await this.moderationService.checkMessageBeforeSend(
          payload.content,
          payload.senderId,
        );

      if (!moderationCheck.allowed) {
        throw new ForbiddenException(
          moderationCheck.reason || 'Message blocked',
        );
      }
    } else {
      await this.moderationService.enforceMessageRate(payload.senderId);
    }

    // Check if user is muted in this conversation
    const isMuted = await this.moderationService.isUserMuted(
      payload.senderId,
      payload.conversationId,
    );
    if (isMuted) {
      throw new ForbiddenException('You are muted in this conversation');
    }

    const messageData: Partial<Message> = {
      conversationId: new Types.ObjectId(payload.conversationId),
      senderId: new Types.ObjectId(payload.senderId),
      content: payload.isEncrypted ? 'Encrypted message' : payload.content,
      type: payload.type || 'text',
      readBy: [new Types.ObjectId(payload.senderId)], // Sender has read it
      expiresAt:
        payload.expiresAt ??
        (conversation.selfDestructTimer
          ? new Date(Date.now() + conversation.selfDestructTimer * 1000)
          : undefined),
      poll: payload.poll,
      announcement: payload.announcement,
      isIncognito: payload.isIncognito || false,
    };

    if (payload.replyTo) {
      const original = await this.messageModel.exists({
        _id: payload.replyTo,
        conversationId: conversation._id,
        deletedAt: null,
      });
      if (!original)
        throw new BadRequestException('Reply message is unavailable');
      messageData.replyTo = new Types.ObjectId(payload.replyTo);
    }
    if (payload.type && payload.type !== 'text' && payload.type !== 'poll') {
      messageData.mediaUrl = payload.mediaUrl || payload.content;
    }

    // Add encryption fields if message is encrypted
    if (payload.isEncrypted) {
      if (conversation.type === 'private' && !conversation.isEncrypted) {
        const registeredKeys = await this.userModel.countDocuments({
          _id: { $in: conversation.participants },
          clientKeyRegistered: true,
        });
        if (registeredKeys !== 2)
          throw new BadRequestException(
            'Both participants need a registered encryption key',
          );
        await this.conversationModel.updateOne(
          { _id: conversation._id },
          { $set: { isEncrypted: true } },
          { timestamps: false },
        );
      }
      messageData.isEncrypted = true;
      messageData.encryptionEpoch = payload.encryptionEpoch;
      messageData.encryptedContent = payload.encryptedContent;
      messageData.encryptionIv = payload.encryptionIv;
      messageData.encryptionTag = payload.encryptionTag;
      messageData.encryptionAlgorithm =
        payload.encryptionAlgorithm || 'aes-256-gcm';
    } else {
      messageData.isEncrypted = false;
    }

    if (
      payload.encryptionEpoch &&
      !(await this.conversationModel.exists({
        _id: conversation._id,
        participants: payload.senderId,
        groupKeyEpoch: payload.encryptionEpoch,
      }))
    )
      throw new ConflictException(
        'Group encryption keys changed. Refresh and send again.',
      );

    const newMessage = new this.messageModel(messageData);
    const savedMessage = await newMessage.save();

    // Update conversation lastMessage
    await this.conversationModel.updateOne(
      {
        _id: payload.conversationId,
        $or: [
          { lastMessageId: null },
          { lastMessageId: { $lt: savedMessage._id } },
        ],
      },
      { $set: { lastMessageId: savedMessage._id } },
    );

    return this.messageModel
      .findById(savedMessage._id)
      .populate('senderId', 'username avatarUrl')
      .populate({
        path: 'replyTo',
        select: 'content senderId type',
        populate: { path: 'senderId', select: 'username avatarUrl' },
      })
      .exec();
  }

  async createConversation(
    createConversationDto: CreateConversationDto,
    creatorId: string,
  ) {
    const { type, participants, name, groupImage } = createConversationDto;
    if (type === 'group' && createConversationDto.isEncrypted) {
      throw new BadRequestException('Group encryption is unavailable');
    }

    // Ensure creator is in participants
    const participantIds = [...new Set([...participants, creatorId])].map(
      (id) => new Types.ObjectId(id),
    );

    if (type === 'private' && participantIds.length !== 2) {
      throw new BadRequestException(
        'Direct chats require exactly two participants',
      );
    }
    if (type === 'group' && (!name?.trim() || participantIds.length < 2)) {
      throw new BadRequestException(
        'Groups require a name and at least two participants',
      );
    }
    if (
      (await this.userModel.countDocuments({
        _id: { $in: participantIds },
      })) !== participantIds.length
    ) {
      throw new BadRequestException('A participant could not be found');
    }

    if (type === 'private') {
      // Check if private chat already exists
      const existing = await this.conversationModel.findOne({
        type: 'private',
        participants: { $all: participantIds, $size: 2 },
      });
      if (existing)
        return this.getConversation(existing._id.toString(), creatorId);
    }

    const data = {
      type,
      participants: participantIds,
      name: name?.trim(),
      groupImage,
      admins: type === 'group' ? [new Types.ObjectId(creatorId)] : [],
      isEncrypted: createConversationDto.isEncrypted || false,
      groupKeys: createConversationDto.groupKeys || new Map(),
      selfDestructTimer: createConversationDto.selfDestructTimer,
      antiForwarding: createConversationDto.antiForwarding || false,
    };

    if (type === 'private') {
      const directKey = participantIds.map(String).sort().join(':');
      let saved;
      try {
        saved = await this.conversationModel.findOneAndUpdate(
          { directKey },
          {
            $setOnInsert: {
              ...data,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          },
          { upsert: true, returnDocument: 'after', timestamps: false },
        );
      } catch (error) {
        if (
          !error ||
          typeof error !== 'object' ||
          !('code' in error) ||
          error.code !== 11000
        )
          throw error;
        saved = await this.conversationModel.findOne({ directKey });
        if (!saved) throw error;
      }
      return this.getConversation(saved._id.toString(), creatorId);
    }
    const saved = await this.conversationModel.create(data);
    return this.getConversation(saved._id.toString(), creatorId);
  }

  private readonly publicParticipants = {
    path: 'participants',
    select: 'username avatarUrl isOnline lastSeen isInvisible hideLastSeen',
    transform: (user: UserDocument | null) =>
      user && {
        _id: user._id,
        username: user.username,
        avatarUrl: user.avatarUrl,
        isOnline: !user.isInvisible && user.isOnline,
        lastSeen:
          user.isInvisible || user.hideLastSeen ? undefined : user.lastSeen,
      },
  };

  private messageForViewer<T extends Pick<Message, 'readBy' | 'privateReadBy'>>(
    value: T,
    viewerId: string,
  ) {
    const { privateReadBy, ...message } = value;
    const privatelyRead = privateReadBy?.some((id) => String(id) === viewerId);
    if (
      privatelyRead &&
      !message.readBy.some((id) => String(id) === viewerId)
    ) {
      return {
        ...message,
        readBy: [...message.readBy, new Types.ObjectId(viewerId)],
      };
    }
    return message;
  }

  async getUserConversations(userId: string) {
    const conversations = await this.conversationModel
      .find({
        participants: new Types.ObjectId(userId),
      })
      .populate(this.publicParticipants)
      .populate({
        path: 'lastMessageId',
        select: '+privateReadBy',
        match: {
          $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
        },
        transform: (message: Message | null) =>
          message ? this.messageForViewer(message, userId) : null,
      })
      .sort({ updatedAt: -1 })
      .lean()
      .exec();
    const ids = conversations.map((conversation) => conversation._id);
    const viewer = new Types.ObjectId(userId);
    const [preferences, unread] = await Promise.all([
      this.preferences.find({ userId, conversationId: { $in: ids } }).lean(),
      this.messageModel.aggregate<{ _id: Types.ObjectId; count: number }>([
        {
          $match: {
            conversationId: { $in: ids },
            senderId: { $ne: viewer },
            readBy: { $ne: viewer },
            privateReadBy: { $ne: viewer },
            deletedAt: null,
            $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
          },
        },
        { $group: { _id: '$conversationId', count: { $sum: 1 } } },
      ]),
    ]);
    const unreadByConversation = new Map(
      unread.map(({ _id, count }) => [String(_id), count]),
    );
    const byConversation = new Map(
      preferences.map((preference) => [
        preference.conversationId.toString(),
        preference,
      ]),
    );
    return conversations
      .map((conversation) => ({
        ...conversation,
        unreadCount: unreadByConversation.get(conversation._id.toString()) ?? 0,
        preferences: this.preferenceView(
          byConversation.get(conversation._id.toString()),
        ),
      }))
      .sort(
        (a, b) => Number(b.preferences.pinned) - Number(a.preferences.pinned),
      );
  }

  private preferenceView(preference?: ConversationPreference | null) {
    return {
      pinned: preference?.pinned ?? false,
      archived: preference?.archived ?? false,
      muted: preference?.muted ?? false,
      folder: preference?.folder ?? '',
    };
  }

  async updatePreferences(
    conversationId: string,
    userId: string,
    values: ConversationPreferenceDto,
  ) {
    await this.requireMember(conversationId, userId);
    const { pinned, archived, muted, folder } = values;
    const update = {
      ...(typeof pinned === 'boolean' && { pinned }),
      ...(typeof archived === 'boolean' && { archived }),
      ...(typeof muted === 'boolean' && { muted }),
      ...(typeof folder === 'string' && { folder: folder.trim() }),
    };
    const preference = await this.preferences.findOneAndUpdate(
      { conversationId, userId },
      { $set: update },
      { upsert: true, returnDocument: 'after' },
    );
    return this.preferenceView(preference);
  }

  async getMutedRecipients(conversationId: string, recipients: string[]) {
    const ids = await this.preferences.distinct('userId', {
      conversationId,
      userId: { $in: recipients },
      muted: true,
    });
    return new Set(ids.map(String));
  }

  private async requireMember(conversationId: string, userId: string) {
    if (!Types.ObjectId.isValid(conversationId))
      throw new BadRequestException('Invalid conversation ID');
    const conversation = await this.conversationModel
      .findById(conversationId)
      .exec();
    if (!conversation) throw new NotFoundException('Conversation not found');
    if (!this.isParticipant(conversation, userId)) {
      throw new ForbiddenException('You are not a member of this conversation');
    }
    return conversation;
  }

  private async getMemberMessage(messageId: string, userId: string) {
    if (!Types.ObjectId.isValid(messageId))
      throw new BadRequestException('Invalid message ID');
    const message = await this.messageModel.findById(messageId);
    if (!message || (message.expiresAt && message.expiresAt <= new Date()))
      throw new NotFoundException('Message not found');
    await this.requireMember(message.conversationId.toString(), userId);
    return message;
  }

  async getMessages(
    conversationId: string,
    userId: string,
    before?: string,
    limit = 50,
    at?: string,
    includeCalls = false,
  ) {
    const conversation = await this.requireMember(conversationId, userId);
    if (
      (before && !Types.ObjectId.isValid(before)) ||
      (at && !Types.ObjectId.isValid(at)) ||
      (before && at)
    ) {
      throw new BadRequestException('Invalid history cursor');
    }
    const filter: QueryFilter<Message> = {
      conversationId,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    };
    const otherId =
      conversation.type === 'private' && includeCalls
        ? conversation.participants.find((id) => id.toString() !== userId)
        : undefined;
    const getMessagesPage = (
      position: QueryFilter<{ _id: Types.ObjectId }>,
      direction: 1 | -1,
      size: number,
    ) =>
      this.messageModel
        .find({ ...filter, ...position })
        .select('+privateReadBy')
        .sort({ _id: direction })
        .limit(size)
        .populate('senderId', 'username avatarUrl')
        .populate({
          path: 'replyTo',
          select: 'content senderId type',
          match: {
            $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
          },
          populate: { path: 'senderId', select: 'username avatarUrl' },
        })
        .lean()
        .exec();
    const getPage = async (
      position: QueryFilter<{ _id: Types.ObjectId }>,
      direction: 1 | -1,
      size: number,
    ) => {
      const [messages, calls] = await Promise.all([
        getMessagesPage(position, direction, size),
        includeCalls && (otherId || conversation.type === 'group')
          ? this.callModel
              .find({
                ...position,
                ...(otherId
                  ? {
                      $or: [
                        { callerId: userId, receiverId: otherId },
                        { callerId: otherId, receiverId: userId },
                      ],
                    }
                  : { conversationId, group: true }),
                status: {
                  $in: ['completed', 'missed', 'cancelled', 'declined'],
                },
              })
              .select(
                '_id callerId receiverId type status duration createdAt group',
              )
              .sort({ _id: direction })
              .limit(size)
              .lean()
              .exec()
          : [],
      ]);
      return [
        ...messages.map((message) => this.messageForViewer(message, userId)),
        ...calls.map((call) => callTimelineEntry(call, conversationId)),
      ]
        .sort(
          (a, b) =>
            direction * a._id.toString().localeCompare(b._id.toString()),
        )
        .slice(0, size);
    };
    if (at) {
      const id = new Types.ObjectId(at);
      if (!(await this.messageModel.exists({ ...filter, _id: id }))) {
        throw new NotFoundException('This message is no longer available');
      }
      const [older, newer] = await Promise.all([
        getPage({ _id: { $lte: id } }, -1, Math.ceil(limit / 2)),
        limit > 1
          ? getPage({ _id: { $gt: id } }, 1, Math.floor(limit / 2))
          : [],
      ]);
      return [...older.reverse(), ...newer];
    }
    const messages = await getPage(
      before ? { _id: { $lt: new Types.ObjectId(before) } } : {},
      -1,
      limit,
    );
    return messages.reverse();
  }

  async getAttachments(
    conversationId: string,
    userId: string,
    before?: string,
  ) {
    await this.requireMember(conversationId, userId);
    if (before && !Types.ObjectId.isValid(before))
      throw new BadRequestException('Invalid media cursor');
    return this.messageModel
      .find({
        conversationId,
        ...(before && { _id: { $lt: new Types.ObjectId(before) } }),
        type: { $in: ['image', 'video', 'audio', 'file'] },
        deletedAt: null,
        $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
      })
      .select('type content createdAt')
      .sort({ _id: -1 })
      .limit(24)
      .lean();
  }

  async markAsRead(messageId: string, userId: string) {
    const message = await this.getMemberMessage(messageId, userId);
    const viewer = await this.userModel
      .findById(userId)
      .select('showReadReceipts')
      .lean();
    const shareReceipt = viewer?.showReadReceipts !== false;
    const field = shareReceipt ? 'readBy' : 'privateReadBy';
    const result = await this.messageModel.updateOne(
      { _id: messageId },
      { $addToSet: { [field]: new Types.ObjectId(userId) } },
    );
    return {
      conversationId: message.conversationId.toString(),
      changed: result.modifiedCount > 0,
      shareReceipt,
    };
  }

  async editMessage(messageId: string, userId: string, content: string) {
    const message = await this.getMemberMessage(messageId, userId);

    if (message.senderId.toString() !== userId) {
      throw new ForbiddenException('Only the sender can change this message');
    }

    if (message.deletedAt || message.type !== 'text' || message.isEncrypted) {
      throw new BadRequestException('This message cannot be edited');
    }
    const check = await this.moderationService.checkMessageBeforeSend(
      content,
      userId,
    );
    if (!check.allowed)
      throw new ForbiddenException(check.reason || 'Message blocked');

    // Check 15-minute time limit
    const fifteenMinutes = 15 * 60 * 1000;
    if (Date.now() - message.createdAt.getTime() > fifteenMinutes) {
      throw new BadRequestException('Edit time limit exceeded');
    }

    message.content = content;
    message.editedAt = new Date();
    return message.save();
  }

  async deleteMessage(messageId: string, userId: string) {
    const message = await this.getMemberMessage(messageId, userId);

    if (message.senderId.toString() !== userId) {
      throw new ForbiddenException('Only the sender can change this message');
    }

    message.deletedAt = new Date();
    message.content = 'This message was deleted';
    message.mediaUrl = undefined;
    message.poll = undefined;
    message.encryptedContent = undefined;
    message.encryptionEpoch = undefined;
    message.encryptionIv = undefined;
    message.encryptionTag = undefined;
    message.isEncrypted = false;
    return message.save();
  }

  async reactToMessage(messageId: string, userId: string, emoji: string) {
    const message = await this.getMemberMessage(messageId, userId);

    if (message.deletedAt)
      throw new BadRequestException('This message was deleted');
    const actor = new Types.ObjectId(userId);
    const updated = await this.messageModel.findOneAndUpdate(
      { _id: messageId, deletedAt: null },
      [
        {
          $set: {
            reactions: {
              $concatArrays: [
                {
                  $filter: {
                    input: { $ifNull: ['$reactions', []] },
                    cond: { $ne: ['$$this.userId', actor] },
                  },
                },
                [
                  {
                    $literal: {
                      _id: new Types.ObjectId(),
                      userId: actor,
                      emoji,
                      createdAt: new Date(),
                    },
                  },
                ],
              ],
            },
          },
        },
      ],
      { returnDocument: 'after', updatePipeline: true },
    );
    if (!updated) throw new NotFoundException('Message not found');
    return updated;
  }

  async forwardMessage(
    messageId: string,
    conversationId: string,
    userId: string,
  ) {
    const original = await this.getMemberMessage(messageId, userId);
    const source = await this.requireMember(
      original.conversationId.toString(),
      userId,
    );
    if (
      original.deletedAt ||
      original.isEncrypted ||
      original.type === 'poll' ||
      original.expiresAt ||
      original.isIncognito ||
      source.antiForwarding
    ) {
      throw new ForbiddenException('This message cannot be forwarded');
    }
    return this.sendMessage(
      {
        conversationId,
        senderId: userId,
        content: original.content,
        type: original.type,
        mediaUrl: original.mediaUrl,
      },
      true,
    );
  }

  async searchMessages(query: string, userId: string, type?: string) {
    if (typeof query !== 'string' || query.length > 200)
      throw new BadRequestException('Invalid search query');
    if (!query.trim()) return [];
    // Find conversations user is part of
    const conversations = await this.conversationModel.find({
      participants: new Types.ObjectId(userId),
    });

    const conversationIds = conversations.map((c) => c._id);

    const filter: QueryFilter<Message> = {
      conversationId: { $in: conversationIds },
      $text: { $search: query },
      deletedAt: null,
      isEncrypted: { $ne: true },
      $and: [
        { $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] },
      ],
    };

    const categories: Record<string, QueryFilter<Message>> = {
      text: { type: 'text' },
      media: { type: 'image' },
      video: { type: 'video' },
      file: { type: 'file' },
      link: { type: 'text', content: /https?:\/\//i },
    };
    const filters = (typeof type === 'string' ? type.split(',') : [])
      .filter((key) => Object.hasOwn(categories, key))
      .map((key) => categories[key]);
    if (filters.length) filter.$or = filters;

    return this.messageModel
      .find(filter)
      .populate('senderId', 'username avatarUrl')
      .populate('conversationId', 'name type')
      .limit(50)
      .sort({ score: { $meta: 'textScore' } })
      .exec();
  }

  // --- Group member management ---

  async getContactIds(userId: string): Promise<string[]> {
    const ids = await this.conversationModel.distinct('participants', {
      participants: userId,
    });
    return ids.map(String).filter((id) => id !== userId);
  }

  async hasDirectConversation(
    userId: string,
    otherId: string,
  ): Promise<boolean> {
    return Boolean(await this.findDirectConversation(userId, otherId));
  }

  private async findDirectConversation(userId: string, otherId: string) {
    if (!Types.ObjectId.isValid(otherId) || userId === otherId) return null;
    return this.conversationModel.exists({
      type: 'private',
      participants: { $all: [userId, otherId], $size: 2 },
    });
  }

  async getParticipantIds(conversationId: string): Promise<string[]> {
    if (!Types.ObjectId.isValid(conversationId)) return [];
    const conv = await this.conversationModel
      .findById(conversationId)
      .select('participants')
      .lean()
      .exec();
    if (!conv) return [];
    return conv.participants.map(String);
  }

  async getConversation(conversationId: string, userId: string) {
    const conv = await this.requireMember(conversationId, userId);
    return conv.populate([
      this.publicParticipants,
      { path: 'admins', select: 'username' },
    ]);
  }

  async requireGroupCallMember(conversationId: string, userId: string) {
    const conversation = await this.requireMember(conversationId, userId);
    if (
      conversation.type !== 'group' ||
      (await this.moderationService.isUserBanned(userId))
    ) {
      throw new ForbiddenException('Group calling is unavailable');
    }
    return conversation.participants.map(String);
  }

  private isAdmin(conv: ConversationDocument, userId: string): boolean {
    const admins = conv.admins || [];
    return admins.some((a) => a?.toString() === userId);
  }

  private isParticipant(conv: ConversationDocument, userId: string): boolean {
    return conv.participants.some((p) => p?.toString() === userId);
  }

  async updateConversation(
    conversationId: string,
    userId: string,
    dto: UpdateConversationDto,
  ) {
    const conv = await this.conversationModel.findById(conversationId).exec();
    if (!conv) throw new NotFoundException('Conversation not found');
    if (conv.type !== 'group') {
      throw new BadRequestException('Only group conversations can be updated');
    }
    if (!this.isParticipant(conv, userId)) {
      throw new ForbiddenException('You are not a member of this conversation');
    }
    if (!this.isAdmin(conv, userId)) {
      throw new ForbiddenException('Only admins can update group settings');
    }

    if (dto.name !== undefined) conv.name = dto.name;
    if (dto.groupImage !== undefined) conv.groupImage = dto.groupImage;
    if (dto.isEncrypted)
      throw new BadRequestException('Group encryption is unavailable');
    if (dto.isEncrypted === false) conv.isEncrypted = false;
    if (dto.groupKeys !== undefined) {
      conv.groupKeys = new Map(Object.entries(dto.groupKeys));
    }
    if (dto.selfDestructTimer !== undefined)
      conv.selfDestructTimer = dto.selfDestructTimer;
    if (dto.antiForwarding !== undefined)
      conv.antiForwarding = dto.antiForwarding;
    return conv.save();
  }

  async addMember(
    conversationId: string,
    requesterId: string,
    newMemberId: string,
  ) {
    const conv = await this.conversationModel.findById(conversationId).exec();
    if (!conv) throw new NotFoundException('Conversation not found');
    if (conv.type !== 'group') {
      throw new BadRequestException('Only group conversations have members');
    }
    if (!this.isParticipant(conv, requesterId)) {
      throw new ForbiddenException('You are not a member of this conversation');
    }
    if (!this.isAdmin(conv, requesterId)) {
      throw new ForbiddenException('Only admins can add members');
    }
    if (this.isParticipant(conv, newMemberId)) {
      throw new BadRequestException('User is already a member');
    }

    if (!(await this.userModel.exists({ _id: newMemberId })))
      throw new NotFoundException('User not found');
    if (
      conv.groupEncryptionEnabled &&
      !(await this.userModel.exists({
        _id: newMemberId,
        clientKeyRegistered: true,
      }))
    ) {
      throw new ConflictException(
        'The new member must first open Pulse and register an encryption key',
      );
    }
    if (conv.groupEncryptionEnabled && conv.participants.length >= 250) {
      throw new BadRequestException(
        'Group encryption supports up to 250 members',
      );
    }
    if (conv.groupEncryptionEnabled) conv.groupKeyEpoch = undefined;
    conv.groupKeyRevision += 1;
    conv.participants.push(new Types.ObjectId(newMemberId));
    return conv.save();
  }

  async removeMember(
    conversationId: string,
    requesterId: string,
    memberToRemoveId: string,
  ) {
    const conv = await this.conversationModel.findById(conversationId).exec();
    if (!conv) throw new NotFoundException('Conversation not found');
    if (conv.type !== 'group') {
      throw new BadRequestException('Only group conversations have members');
    }
    if (!this.isParticipant(conv, requesterId)) {
      throw new ForbiddenException('You are not a member of this conversation');
    }

    if (requesterId !== memberToRemoveId && !this.isAdmin(conv, requesterId)) {
      throw new ForbiddenException('Only admins can remove members');
    }
    if (!this.isParticipant(conv, memberToRemoveId)) {
      throw new BadRequestException('User is not a member');
    }

    conv.participants = conv.participants.filter(
      (id) => id.toString() !== memberToRemoveId,
    );
    conv.admins = (conv.admins || []).filter(
      (id) => id.toString() !== memberToRemoveId,
    );
    if (!conv.admins.length && conv.participants.length) {
      conv.admins = [conv.participants[0]];
    }
    if (conv.groupEncryptionEnabled) conv.groupKeyEpoch = undefined;
    conv.groupKeyRevision += 1;
    return conv.save();
  }

  async setMemberRole(
    conversationId: string,
    requesterId: string,
    targetUserId: string,
    isAdmin: boolean,
  ) {
    const conv = await this.conversationModel.findById(conversationId).exec();
    if (!conv) throw new NotFoundException('Conversation not found');
    if (conv.type !== 'group') {
      throw new BadRequestException('Only group conversations have roles');
    }
    if (!this.isParticipant(conv, requesterId)) {
      throw new ForbiddenException('You are not a member of this conversation');
    }
    if (!this.isAdmin(conv, requesterId)) {
      throw new ForbiddenException('Only admins can change roles');
    }
    if (!this.isParticipant(conv, targetUserId)) {
      throw new BadRequestException('User is not a member');
    }

    const admins = conv.admins || [];
    const targetOid = new Types.ObjectId(targetUserId);
    const hasRole = admins.some((a) => a?.toString() === targetUserId);

    if (isAdmin && !hasRole) {
      conv.admins = [...admins, targetOid];
    } else if (!isAdmin && hasRole) {
      const adminIds = admins.map((a) => a?.toString());
      if (adminIds.length === 1) {
        throw new BadRequestException(
          'Cannot remove the last admin. Assign another admin first.',
        );
      }
      conv.admins = admins.filter((a) => a?.toString() !== targetUserId);
    }

    return conv.save();
  }

  async pinMessage(
    conversationId: string,
    userId: string,
    messageId: string | undefined,
  ) {
    const conv = await this.conversationModel.findById(conversationId).exec();
    if (!conv) throw new NotFoundException('Conversation not found');
    if (!this.isParticipant(conv, userId)) {
      throw new ForbiddenException('You are not a member of this conversation');
    }
    if (conv.type === 'group' && !this.isAdmin(conv, userId)) {
      throw new ForbiddenException('Only admins can pin messages');
    }
    if (messageId) {
      const msg = await this.messageModel.findOne({
        _id: messageId,
        conversationId: new Types.ObjectId(conversationId),
      });
      if (!msg) throw new NotFoundException('Message not found');
      conv.pinnedMessageId = new Types.ObjectId(messageId);
    } else {
      conv.pinnedMessageId = undefined;
    }
    return conv.save();
  }

  async starMessage(messageId: string, userId: string) {
    const msg = await this.getMemberMessage(messageId, userId);
    return this.messageModel.findOneAndUpdate(
      { _id: msg._id, deletedAt: null },
      { $addToSet: { starredBy: new Types.ObjectId(userId) } },
      { returnDocument: 'after' },
    );
  }

  async unstarMessage(messageId: string, userId: string) {
    const msg = await this.getMemberMessage(messageId, userId);
    return this.messageModel.findByIdAndUpdate(
      msg._id,
      { $pull: { starredBy: new Types.ObjectId(userId) } },
      { returnDocument: 'after' },
    );
  }

  async getStarredMessages(userId: string) {
    const conversationIds = (
      await this.conversationModel.distinct('_id', {
        participants: userId,
      })
    ).map(String);
    return this.messageModel
      .find({
        conversationId: { $in: conversationIds },
        starredBy: new Types.ObjectId(userId),
        deletedAt: null,
        $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
      })
      .populate('senderId', 'username avatarUrl')
      .populate('conversationId', 'name type')
      .sort({ updatedAt: -1 })
      .limit(50)
      .exec();
  }

  async createPoll(
    conversationId: string,
    creatorId: string,
    dto: CreatePollDto,
  ) {
    const conversation = await this.requireMember(conversationId, creatorId);
    if (conversation.type !== 'group')
      throw new BadRequestException('Polls require a group');
    const question = dto.question.trim();
    const options = dto.options.map((text) => text.trim());
    if (
      !question ||
      options.some((text) => !text) ||
      new Set(options.map((text) => text.toLowerCase())).size !== options.length
    ) {
      throw new BadRequestException('Enter a question and distinct options');
    }
    return this.sendMessage({
      conversationId,
      senderId: creatorId,
      type: 'poll',
      content: question,
      poll: {
        multiple: Boolean(dto.multiple),
        options: options.map((text) => ({ text, votes: [] })),
      },
    });
  }

  async voteInPoll(messageId: string, userId: string, optionIndexes: number[]) {
    const message = await this.getMemberMessage(messageId, userId);
    if (message.type !== 'poll' || !message.poll || message.deletedAt)
      throw new NotFoundException('Poll not found');
    if (
      optionIndexes.some((index) => index >= message.poll!.options.length) ||
      (!message.poll.multiple && optionIndexes.length > 1)
    ) {
      throw new BadRequestException('Invalid poll selection');
    }
    const user = new Types.ObjectId(userId);
    const updated = await this.messageModel.findOneAndUpdate(
      {
        _id: messageId,
        deletedAt: null,
        'poll.options': { $exists: true },
        $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
      },
      [
        {
          $set: {
            'poll.options': {
              $map: {
                input: { $range: [0, { $size: '$poll.options' }] },
                as: 'index',
                in: {
                  $let: {
                    vars: {
                      option: { $arrayElemAt: ['$poll.options', '$$index'] },
                    },
                    in: {
                      $mergeObjects: [
                        '$$option',
                        {
                          votes: {
                            $concatArrays: [
                              {
                                $filter: {
                                  input: '$$option.votes',
                                  cond: { $ne: ['$$this', user] },
                                },
                              },
                              {
                                $cond: [
                                  { $in: ['$$index', optionIndexes] },
                                  [user],
                                  [],
                                ],
                              },
                            ],
                          },
                        },
                      ],
                    },
                  },
                },
              },
            },
          },
        },
      ],
      { returnDocument: 'after', updatePipeline: true },
    );
    if (!updated?.poll) throw new NotFoundException('Poll not found');
    return {
      _id: messageId,
      conversationId: updated.conversationId.toString(),
      poll: updated.poll,
    };
  }

  async sendAnnouncement(
    conversationId: string,
    senderId: string,
    content: string,
  ) {
    const conversation = await this.requireMember(conversationId, senderId);
    if (
      conversation.type !== 'group' ||
      !this.isAdmin(conversation, senderId)
    ) {
      throw new ForbiddenException('Only group admins can send announcements');
    }
    return this.sendMessage({
      conversationId,
      senderId,
      content,
      type: 'text',
      announcement: true,
    });
  }

  // --- Calling (FR-3.7.3) ---

  async createCall(
    signalId: string,
    callerId: string,
    receiverId: string,
    type: Call['type'],
  ) {
    const conversation = this.validCallId(signalId)
      ? await this.findDirectConversation(callerId, receiverId)
      : null;
    if (!conversation) {
      throw new ForbiddenException('Calls require a valid direct conversation');
    }
    if (await this.moderationService.isUserBanned(callerId)) {
      throw new ForbiddenException('Calling is unavailable for this account');
    }
    return this.callModel.create({
      signalId,
      callerId,
      receiverId,
      conversationId: conversation._id,
      type,
      status: 'ringing',
    });
  }

  async confirmRinging(signalId: string, receiverId: string) {
    if (!this.validCallId(signalId)) return null;
    return this.callModel.findOneAndUpdate(
      {
        signalId,
        receiverId,
        status: 'ringing',
        ringingAt: null,
        createdAt: { $gt: new Date(Date.now() - 45_000) },
      },
      { $set: { ringingAt: new Date() } },
      { returnDocument: 'after' },
    );
  }

  async confirmConnected(signalId: string, userId: string) {
    if (!this.validCallId(signalId)) return;
    await this.callModel.updateOne(
      {
        signalId,
        status: 'active',
        connectedAt: null,
        $or: [{ callerId: userId }, { receiverId: userId }],
      },
      { $set: { connectedAt: new Date() } },
    );
  }

  private validCallId(value: string) {
    return (
      typeof value === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        value,
      )
    );
  }

  async answerCall(signalId: string, userId: string) {
    if (!this.validCallId(signalId)) return null;
    return this.callModel.findOneAndUpdate(
      {
        signalId,
        receiverId: userId,
        status: 'ringing',
        createdAt: { $gt: new Date(Date.now() - 45_000) },
      },
      { $set: { status: 'active', answeredAt: new Date() } },
      { returnDocument: 'after' },
    );
  }

  async endCall(signalId: string, userId: string) {
    if (!this.validCallId(signalId)) return null;
    const actor = new Types.ObjectId(userId);
    const endedAt = new Date();
    return this.callModel.findOneAndUpdate(
      {
        signalId,
        status: { $in: ['active', 'ringing'] },
        $or: [{ callerId: actor }, { receiverId: actor }],
      },
      [
        {
          $set: {
            endedAt,
            duration: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$status', 'active'] },
                    { $ne: ['$answeredAt', null] },
                  ],
                },
                {
                  $max: [
                    0,
                    {
                      $floor: {
                        $divide: [
                          {
                            $subtract: [
                              endedAt,
                              { $ifNull: ['$connectedAt', '$answeredAt'] },
                            ],
                          },
                          1000,
                        ],
                      },
                    },
                  ],
                },
                '$$REMOVE',
              ],
            },
            status: {
              $cond: [
                { $eq: ['$status', 'active'] },
                'completed',
                {
                  $cond: [
                    { $eq: ['$callerId', actor] },
                    'cancelled',
                    'declined',
                  ],
                },
              ],
            },
          },
        },
      ],
      { returnDocument: 'after', updatePipeline: true },
    );
  }

  async expireRingingCalls() {
    const overdue = await this.callModel
      .find({
        status: 'ringing',
        createdAt: { $lte: new Date(Date.now() - 45_000) },
      })
      .select('signalId callerId receiverId')
      .limit(200);
    const expired = await Promise.all(
      overdue.map((call) =>
        this.callModel.findOneAndUpdate(
          { _id: call._id, status: 'ringing' },
          { $set: { status: 'missed', endedAt: new Date() } },
          { returnDocument: 'after' },
        ),
      ),
    );
    return expired.filter((call) => call !== null);
  }

  async getCallHistory(userId: string) {
    return this.callModel
      .find({
        group: { $ne: true },
        $or: [
          { callerId: new Types.ObjectId(userId) },
          { receiverId: new Types.ObjectId(userId) },
        ],
      })
      .populate('callerId receiverId', 'username avatarUrl')
      .sort({ createdAt: -1 })
      .limit(50)
      .exec();
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async cleanupExpiredMessages() {
    const now = new Date();
    const result = await this.messageModel.deleteMany({
      expiresAt: { $lte: now },
    });
    if (result.deletedCount > 0) {
      console.log(`Cleaned up ${result.deletedCount} expired messages`);
    }
  }
}
