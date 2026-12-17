import { GroupEncryptionService } from './group-encryption.service';
import { GroupKey, GroupKeySchema } from './schemas/group-key.schema';
import {
  ConversationPreference,
  ConversationPreferenceSchema,
} from './schemas/conversation-preference.schema';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from '../users/schemas/user.schema';
import { Call, CallSchema } from './schemas/call.schema';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';
import {
  Conversation,
  ConversationSchema,
} from './schemas/conversation.schema';
import { Message, MessageSchema } from './schemas/message.schema';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { EncryptionModule } from '../encryption/encryption.module';
import { ModerationModule } from '../moderation/moderation.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { UploadModule } from '../upload/upload.module';
import { ChatController } from './chat.controller';
import { GroupCallService } from './group-call.service';

@Module({
  imports: [
    AuthModule,
    UploadModule,
    UsersModule,
    EncryptionModule,
    ModerationModule,
    NotificationsModule,
    MongooseModule.forFeature([
      { name: Conversation.name, schema: ConversationSchema },
      { name: GroupKey.name, schema: GroupKeySchema },
      {
        name: ConversationPreference.name,
        schema: ConversationPreferenceSchema,
      },
      { name: User.name, schema: UserSchema },
      { name: Message.name, schema: MessageSchema },
      { name: Call.name, schema: CallSchema },
    ]),
  ],
  providers: [
    ChatGateway,
    ChatService,
    GroupEncryptionService,
    GroupCallService,
  ],
  controllers: [ChatController],
})
export class ChatModule {}
