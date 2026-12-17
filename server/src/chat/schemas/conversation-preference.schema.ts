import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';

@Schema()
export class ConversationPreference {
  @Prop({ type: SchemaTypes.ObjectId, required: true, ref: 'User' })
  userId: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, required: true, ref: 'Conversation' })
  conversationId: Types.ObjectId;

  @Prop({ default: false })
  pinned: boolean;

  @Prop({ default: false })
  archived: boolean;

  @Prop({ default: false })
  muted: boolean;

  @Prop({ default: '' })
  folder: string;
}

export const ConversationPreferenceSchema = SchemaFactory.createForClass(
  ConversationPreference,
);
ConversationPreferenceSchema.index(
  { userId: 1, conversationId: 1 },
  { unique: true },
);
ConversationPreferenceSchema.index({ conversationId: 1, muted: 1, userId: 1 });
