import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';

export interface GroupKeyEnvelope {
  userId: Types.ObjectId;
  encryptedContent: string;
  iv: string;
  tag: string;
}

@Schema({ timestamps: true })
export class GroupKey {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Conversation', required: true })
  conversationId: Types.ObjectId;

  @Prop({ required: true, unique: true })
  epoch: string;

  @Prop({ required: true })
  senderPublicKey: string;

  @Prop({
    type: [
      {
        _id: false,
        userId: SchemaTypes.ObjectId,
        encryptedContent: String,
        iv: String,
        tag: String,
      },
    ],
  })
  envelopes: GroupKeyEnvelope[];
}

export const GroupKeySchema = SchemaFactory.createForClass(GroupKey);
