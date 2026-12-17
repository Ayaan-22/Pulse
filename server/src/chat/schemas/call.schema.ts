import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

export type CallDocument = HydratedDocument<Call>;

@Schema({ timestamps: true })
export class Call {
  createdAt: Date;

  @Prop({ unique: true, sparse: true })
  signalId?: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Conversation' })
  conversationId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  callerId: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User' })
  receiverId?: Types.ObjectId;

  @Prop({ default: false })
  group?: boolean;

  @Prop({ type: String, enum: ['voice', 'video'], default: 'voice' })
  type: 'voice' | 'video';

  @Prop({
    type: String,
    enum: ['ringing', 'active', 'missed', 'completed', 'cancelled', 'declined'],
    default: 'missed',
  })
  status:
    | 'ringing'
    | 'active'
    | 'missed'
    | 'completed'
    | 'cancelled'
    | 'declined';

  @Prop()
  duration?: number; // In seconds

  @Prop()
  answeredAt?: Date;

  @Prop()
  ringingAt?: Date;

  @Prop()
  connectedAt?: Date;

  @Prop()
  endedAt?: Date;
}

export const CallSchema = SchemaFactory.createForClass(Call);
CallSchema.index({ callerId: 1, createdAt: -1 });
CallSchema.index({ receiverId: 1, createdAt: -1 });
CallSchema.index({ status: 1, createdAt: 1 });
CallSchema.index({ callerId: 1, receiverId: 1, _id: -1 });
CallSchema.index({ conversationId: 1, _id: -1 });

export function callTimelineEntry(
  call: Pick<
    Call,
    | 'callerId'
    | 'receiverId'
    | 'type'
    | 'status'
    | 'duration'
    | 'createdAt'
    | 'group'
  > & { _id: Types.ObjectId },
  conversationId: string,
) {
  return {
    kind: 'call' as const,
    _id: call._id,
    conversationId,
    callerId: call.callerId,
    receiverId: call.receiverId,
    ...(call.group && { group: true }),
    type: call.type,
    status: call.status,
    duration: call.duration,
    createdAt: call.createdAt,
  };
}
