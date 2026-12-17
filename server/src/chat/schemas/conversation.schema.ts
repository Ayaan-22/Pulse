import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

export type ConversationDocument = HydratedDocument<Conversation>;

@Schema({ timestamps: true, optimisticConcurrency: true })
export class Conversation {
  @Prop({ type: String, enum: ['private', 'group'], default: 'private' })
  type: string;

  @Prop({ unique: true, sparse: true, select: false })
  directKey?: string;

  @Prop({ type: [{ type: SchemaTypes.ObjectId, ref: 'User' }] })
  participants: Types.ObjectId[];

  @Prop()
  name?: string;

  @Prop()
  groupImage?: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Message' })
  lastMessageId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Message' })
  pinnedMessageId?: Types.ObjectId;

  @Prop({ type: [{ type: SchemaTypes.ObjectId, ref: 'User' }] })
  admins?: Types.ObjectId[];

  @Prop({ default: false })
  isEncrypted: boolean; // Direct text encryption

  @Prop({ default: false })
  groupEncryptionEnabled: boolean;

  @Prop({ default: 0 })
  groupKeyRevision: number;

  @Prop()
  groupKeyEpoch?: string;

  @Prop({ type: Map, of: String })
  groupKeys?: Map<string, string>; // Encrypted group keys: userId -> encryptedKey

  @Prop()
  selfDestructTimer?: number; // Time in seconds for self-destruction (FR-3.11.9)

  @Prop({ default: false })
  antiForwarding?: boolean; // Prevent forwarding (FR-3.11.11)
}

export const ConversationSchema = SchemaFactory.createForClass(Conversation);
ConversationSchema.index({ participants: 1, updatedAt: -1 });
