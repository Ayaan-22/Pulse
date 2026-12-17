import type { AuthenticatedRequest } from '../auth/identity';
import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private notificationsService: NotificationsService) {}

  @Get('vapid-public-key')
  getVapidPublicKey() {
    return { publicKey: this.notificationsService.getVapidPublicKey() };
  }

  @Post('subscribe')
  @UseGuards(AuthGuard('jwt'))
  async subscribe(
    @Request() req: AuthenticatedRequest,
    @Body()
    body: {
      subscription: {
        endpoint: string;
        keys: { p256dh: string; auth: string };
      };
    },
  ) {
    if (!body?.subscription) return { ok: false };
    await this.notificationsService.registerSubscription(
      req.user.userId,
      body.subscription,
    );
    return { ok: true };
  }
}
