import { Injectable, OnModuleInit } from '@nestjs/common';
import * as webpush from 'web-push';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class PushService implements OnModuleInit {
  constructor(private configService: ConfigService) {}

  onModuleInit() {
    const publicKey = this.configService.get<string>('VAPID_PUBLIC_KEY');
    const privateKey = this.configService.get<string>('VAPID_PRIVATE_KEY');
    if (publicKey && privateKey) {
      webpush.setVapidDetails(
        'mailto:support@example.com',
        publicKey,
        privateKey,
      );
    }
  }

  async send(
    subscription: webpush.PushSubscription,
    payload: string,
  ): Promise<void> {
    await webpush.sendNotification(subscription, payload);
  }
}
