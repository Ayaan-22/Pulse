import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import type { AuthenticatedSocket } from '../identity';
import { AuthService } from '../auth.service';

@Injectable()
export class WsJwtGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const socket = context.switchToWs().getClient<AuthenticatedSocket>();
    const identity = socket.data.user;
    if (
      identity &&
      (await this.authService.isSessionActive(
        identity.userId,
        identity.sessionId,
      ))
    ) {
      return true;
    }
    socket.disconnect(true);
    throw new WsException('Unauthorized');
  }
}
