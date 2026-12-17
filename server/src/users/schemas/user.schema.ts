import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true })
  username: string;

  @Prop({ required: true, unique: true })
  email: string;

  @Prop({ select: false })
  passwordHash?: string;

  @Prop({ unique: true, sparse: true, select: false })
  oauthIdentity?: string;

  @Prop()
  avatarUrl: string;

  @Prop()
  bio: string;

  @Prop({ default: false })
  isOnline: boolean;

  @Prop()
  lastSeen: Date;

  @Prop()
  status: string;

  @Prop()
  fcmToken: string;

  @Prop({ select: false })
  pushSubscription: string; // Web Push subscription JSON

  @Prop()
  publicKey: string;

  @Prop({ default: false })
  clientKeyRegistered: boolean;

  @Prop({ default: false })
  isAdmin: boolean; // Admin role for moderation

  @Prop({ default: false })
  isModerator: boolean; // Moderator role

  @Prop({ default: false })
  isInvisible: boolean; // Invisible mode (FR-3.1.7)

  @Prop({ default: false })
  hideLastSeen: boolean;

  @Prop({ default: true })
  showReadReceipts: boolean;

  @Prop({ select: false })
  chatLockPin: string; // Hashed PIN for chat locking (FR-3.11.8)

  @Prop({
    type: {
      message: String,
      expiresAt: Date,
    },
    _id: false,
  })
  temporaryStatus: {
    message: string;
    expiresAt: Date;
  }; // Temporary status (FR-3.1.8)
}

export const UserSchema = SchemaFactory.createForClass(User);
