import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

export type MuteDocument = HydratedDocument<Mute>;

@Schema({ timestamps: true })
export class Mute {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  mutedBy: Types.ObjectId; // User who muted (can be self-mute or admin mute)

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Conversation' })
  conversationId?: Types.ObjectId; // null = global mute (all conversations)

  @Prop()
  expiresAt?: Date; // null = permanent mute

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  reason?: string; // Optional reason for mute
}

export const MuteSchema = SchemaFactory.createForClass(Mute);

// Indexes
MuteSchema.index({ userId: 1, conversationId: 1, isActive: 1 });
MuteSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // Auto-remove expired mutes
