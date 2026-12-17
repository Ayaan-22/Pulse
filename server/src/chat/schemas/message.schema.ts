import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  HydratedDocument,
  Schema as MongoSchema,
  SchemaTypes,
  Types,
} from 'mongoose';

export type MessageDocument = HydratedDocument<Message>;
export interface MessagePoll {
  multiple: boolean;
  options: Array<{ text: string; votes: Types.ObjectId[] }>;
}

const pollSchema = new MongoSchema<MessagePoll>(
  {
    multiple: { type: Boolean, default: false },
    options: [{ _id: false, text: String, votes: [SchemaTypes.ObjectId] }],
  },
  { _id: false },
);

@Schema({ timestamps: true })
export class Message {
  createdAt: Date;
  updatedAt: Date;
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Conversation', required: true })
  conversationId: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  senderId: Types.ObjectId;

  @Prop({ required: true })
  content: string;

  // E2EE fields
  @Prop({ default: false })
  isEncrypted: boolean;

  @Prop()
  encryptedContent?: string;

  @Prop()
  encryptionIv?: string;

  @Prop()
  encryptionTag?: string;

  @Prop()
  encryptionAlgorithm?: string;

  @Prop()
  encryptionEpoch?: string;

  @Prop({
    type: String,
    enum: ['text', 'image', 'video', 'audio', 'file', 'poll'],
    default: 'text',
  })
  type: string;

  @Prop()
  mediaUrl?: string;

  @Prop({ default: false })
  announcement?: boolean;

  @Prop({ type: pollSchema })
  poll?: MessagePoll;

  @Prop({ type: [{ type: SchemaTypes.ObjectId, ref: 'User' }] })
  readBy: Types.ObjectId[];

  @Prop({ type: [SchemaTypes.ObjectId], default: [], select: false })
  privateReadBy?: Types.ObjectId[];

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Message' })
  replyTo?: Types.ObjectId;

  @Prop({
    type: [
      {
        userId: { type: SchemaTypes.ObjectId, ref: 'User' },
        emoji: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
    default: [],
  })
  reactions: Array<{
    userId: Types.ObjectId;
    emoji: string;
    createdAt: Date;
  }>;

  @Prop()
  editedAt?: Date;

  @Prop()
  deletedAt?: Date;

  @Prop({ type: [{ type: SchemaTypes.ObjectId, ref: 'User' }], default: [] })
  starredBy: Types.ObjectId[];

  @Prop()
  expiresAt?: Date; // For self-destructing messages (FR-3.11.9)

  @Prop({ default: false })
  isIncognito: boolean; // Incognito chat flag (FR-3.11.10)
}

export const MessageSchema = SchemaFactory.createForClass(Message);

// Create text index for search
MessageSchema.index({ content: 'text' });
MessageSchema.index({ conversationId: 1, _id: -1 });
MessageSchema.index({ senderId: 1, createdAt: -1 });
