import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

export type PollDocument = HydratedDocument<Poll>;

@Schema({ timestamps: true })
export class Poll {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Conversation', required: true })
  conversationId: Types.ObjectId;

  @Prop({ required: true })
  question: string;

  @Prop({
    type: [
      { text: String, votes: [{ type: SchemaTypes.ObjectId, ref: 'User' }] },
    ],
  })
  options: Array<{ text: string; votes: Types.ObjectId[] }>;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  creatorId: Types.ObjectId;

  @Prop({ default: false })
  isMultipleChoice: boolean;

  @Prop()
  expiresAt?: Date;
}

export const PollSchema = SchemaFactory.createForClass(Poll);
