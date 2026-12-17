import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ModerationController } from './moderation.controller';
import { ModerationService } from './moderation.service';
import { SpamDetectionService } from './spam-detection.service';
import { AbuseFilterService } from './abuse-filter.service';
import { AdminGuard } from './guards/admin.guard';
import { ModeratorGuard } from './guards/moderator.guard';
import { Report, ReportSchema } from './schemas/report.schema';
import { Ban, BanSchema } from './schemas/ban.schema';
import { Mute, MuteSchema } from './schemas/mute.schema';
import { Message, MessageSchema } from '../chat/schemas/message.schema';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    UsersModule,
    MongooseModule.forFeature([
      { name: Report.name, schema: ReportSchema },
      { name: Ban.name, schema: BanSchema },
      { name: Mute.name, schema: MuteSchema },
      { name: Message.name, schema: MessageSchema },
    ]),
  ],
  controllers: [ModerationController],
  providers: [
    ModerationService,
    SpamDetectionService,
    AbuseFilterService,
    AdminGuard,
    ModeratorGuard,
  ],
  exports: [ModerationService, SpamDetectionService, AbuseFilterService],
})
export class ModerationModule {}
