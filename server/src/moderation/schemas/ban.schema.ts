import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

export type BanDocument = HydratedDocument<Ban>;

@Schema({ timestamps: true })
export class Ban {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  bannedBy: Types.ObjectId; // Admin who issued the ban

  @Prop({ required: true })
  reason: string;

  @Prop()
  expiresAt?: Date; // null = permanent ban

  @Prop({ default: false })
  isActive: boolean;

  @Prop()
  revokedAt?: Date;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User' })
  revokedBy?: Types.ObjectId;
}

export const BanSchema = SchemaFactory.createForClass(Ban);

// Indexes
BanSchema.index({ userId: 1, isActive: 1 });
BanSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // Auto-remove expired bans
