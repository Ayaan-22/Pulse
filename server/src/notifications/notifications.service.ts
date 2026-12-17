import { BadRequestException, Injectable } from '@nestjs/common';
import * as webpush from 'web-push';
import { UsersService } from '../users/users.service';
import { ConfigService } from '@nestjs/config';
import { PushService } from './push.service';

@Injectable()
export class NotificationsService {
  constructor(
    private usersService: UsersService,
    private configService: ConfigService,
    private pushService: PushService,
  ) {}

  getVapidPublicKey(): string {
    return this.configService.get<string>('VAPID_PRIVATE_KEY')
      ? this.configService.get<string>('VAPID_PUBLIC_KEY') || ''
      : '';
  }

  async registerSubscription(
    userId: string,
    subscription: webpush.PushSubscription,
  ): Promise<void> {
    if (
      !this.allowedEndpoint(subscription?.endpoint) ||
      !/^[\w-]{20,200}$/.test(subscription?.keys?.p256dh || '') ||
      !/^[\w-]{10,100}$/.test(subscription?.keys?.auth || '')
    ) {
      throw new BadRequestException('Invalid push subscription');
    }
    await this.usersService.updatePushSubscription(
      userId,
      JSON.stringify(subscription),
    );
  }

  private allowedEndpoint(value: string): boolean {
    if (typeof value !== 'string' || value.length > 2048) return false;
    try {
      const endpoint = new URL(value);
      const configured =
        this.configService.get<string>('VAPID_PUSH_HOSTS') ||
        'fcm.googleapis.com,updates.push.services.mozilla.com,web.push.apple.com,*.notify.windows.com';
      const hostAllowed = configured
        .split(',')
        .map((host) => host.trim())
        .some((host) =>
          host.startsWith('*.')
            ? endpoint.hostname.endsWith(host.slice(1))
            : endpoint.hostname === host,
        );
      return (
        endpoint.protocol === 'https:' &&
        !endpoint.port &&
        !endpoint.username &&
        !endpoint.password &&
        hostAllowed
      );
    } catch {
      return false;
    }
  }

  async sendToUser(
    userId: string,
    payload: { title: string; body?: string; data?: Record<string, string> },
  ): Promise<void> {
    const subJson = await this.usersService.getPushSubscription(userId);
    if (!subJson) return;
    try {
      const sub = JSON.parse(subJson) as webpush.PushSubscription;
      if (!this.allowedEndpoint(sub.endpoint)) return;
      await this.pushService.send(
        sub,
        JSON.stringify({ title: payload.title, data: payload.data }),
      );
    } catch {
      // Ignore (e.g. expired subscription)
    }
  }
}
