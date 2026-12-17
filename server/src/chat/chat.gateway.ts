import { Cron } from '@nestjs/schedule';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import {
  HttpException,
  Logger,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { IncomingMessage } from 'node:http';
import {
  identityFromClaims,
  type AuthenticatedServer,
  type AuthenticatedSocket,
} from '../auth/identity';
import { AuthService } from '../auth/auth.service';
import { WsJwtGuard } from '../auth/guards/ws-jwt.guard';
import { NotificationsService } from '../notifications/notifications.service';
import { UsersService } from '../users/users.service';
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/message.dto';
import { CallDocument, callTimelineEntry } from './schemas/call.schema';
import { GroupCallService } from './group-call.service';

@UseGuards(WsJwtGuard)
@WebSocketGateway({
  allowRequest: (
    request: IncomingMessage,
    done: (error: string | null, success: boolean) => void,
  ) => {
    const origin = request.headers.origin;
    done(
      null,
      !origin || origin === (process.env.CLIENT_URL || 'http://localhost:5173'),
    );
  },
  cors: {
    origin: (
      origin: string | undefined,
      done: (err: null, allow: boolean) => void,
    ) =>
      done(
        null,
        !origin ||
          origin === (process.env.CLIENT_URL || 'http://localhost:5173'),
      ),
  },
})
export class ChatGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: AuthenticatedServer;

  private readonly logger = new Logger(ChatGateway.name);
  private readonly messageValidation = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

  constructor(
    private readonly chatService: ChatService,
    private readonly notificationsService: NotificationsService,
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly authService: AuthService,
    private readonly groupCalls: GroupCallService,
  ) {}

  afterInit(server: AuthenticatedServer) {
    server.use((socket, next) => {
      void this.authenticate(socket).then(
        () => next(),
        () => next(new Error('Unauthorized')),
      );
    });
    this.usersService.privacyEvents.on('presence', (userId: string) => {
      void this.refreshPresence(userId);
    });
    this.authService.sessionEvents.on('revoked', (room: string) => {
      server.to(room).emit('sessionRevoked');
      server.in(room).disconnectSockets(true);
    });
  }

  private async refreshPresence(userId: string) {
    try {
      const sockets = await this.server.in('user:' + userId).fetchSockets();
      const presence = await this.usersService.setPresence(
        userId,
        sockets.length > 0,
      );
      if (presence) await this.publishPresence(userId, presence.isOnline, true);
    } catch (error) {
      this.logger.warn('Could not refresh presence: ' + String(error));
    }
  }

  private async authenticate(socket: AuthenticatedSocket) {
    const candidate: unknown =
      socket.handshake.auth?.token ||
      socket.handshake.headers.authorization?.split(' ')[1];
    if (typeof candidate !== 'string') throw new WsException('Unauthorized');
    const identity = identityFromClaims(
      await this.jwtService.verifyAsync(candidate),
    );
    if (
      !identity ||
      !(await this.authService.isSessionActive(
        identity.userId,
        identity.sessionId,
      ))
    ) {
      throw new WsException('Unauthorized');
    }
    socket.data.user = identity;
  }

  private identityOf(client: AuthenticatedSocket) {
    if (!client.data.user) throw new WsException('Unauthorized');
    return client.data.user;
  }

  async handleConnection(client: AuthenticatedSocket) {
    const { userId, sessionId } = this.identityOf(client);
    try {
      await client.join([`user:${userId}`, `session:${sessionId}`]);
      if (!(await this.authService.isSessionActive(userId, sessionId))) {
        client.disconnect(true);
        return;
      }
      const presence = await this.usersService.setPresence(userId, true);
      if (presence && !presence.invisible)
        await this.publishPresence(userId, true);
    } catch {
      client.disconnect(true);
    }
  }

  async handleDisconnect(client: AuthenticatedSocket) {
    const userId = client.data.user?.userId;
    if (!userId) return;
    await this.groupCalls.disconnect(this.server, client.id);
    try {
      const sockets = await this.server.in(`user:${userId}`).fetchSockets();
      if (sockets.length) return;
      const presence = await this.usersService.setPresence(userId, false);
      if (presence && !presence.invisible)
        await this.publishPresence(userId, false);
    } catch (error) {
      this.logger.warn(`Could not update presence: ${String(error)}`);
    }
  }

  async publishPresence(userId: string, isOnline: boolean, refresh = false) {
    const users = await this.chatService.getContactIds(userId);
    if (users.length)
      this.server
        .to(users.map((id) => `user:${id}`))
        .emit('statusChanged', { userId, isOnline, refresh });
  }

  async publishConversationEvent(
    conversationId: string,
    event: string,
    payload: unknown,
  ) {
    try {
      const members = await this.chatService.getParticipantIds(conversationId);
      if (members.length)
        this.server.to(members.map((id) => 'user:' + id)).emit(event, payload);
      return members;
    } catch (error) {
      this.logger.error('Could not broadcast ' + event, error);
      return [];
    }
  }

  async publishNewMessage(
    message: NonNullable<Awaited<ReturnType<ChatService['sendMessage']>>>,
    senderId: string,
  ) {
    const conversationId = message.conversationId.toString();
    const members = await this.publishConversationEvent(
      conversationId,
      'newMessage',
      message,
    );
    if (!this.notificationsService.getVapidPublicKey()) return;
    let muted: Set<string>;
    try {
      muted = await this.chatService.getMutedRecipients(
        conversationId,
        members,
      );
    } catch (error) {
      this.logger.warn(
        'Could not load notification preferences: ' + String(error),
      );
      return;
    }
    const body = message.isEncrypted
      ? 'New encrypted message'
      : message.type === 'text'
        ? message.content.slice(0, 50)
        : `New ${message.type}`;
    for (const userId of members) {
      if (userId !== senderId && !muted.has(userId)) {
        void this.notificationsService
          .sendToUser(userId, {
            title: 'New message',
            body,
            data: { conversationId },
          })
          .catch(() => {});
      }
    }
  }

  @SubscribeMessage('sendMessage')
  async handleMessage(
    @MessageBody() body: unknown,
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    try {
      const payload = (await this.messageValidation.transform(body, {
        type: 'body',
        metatype: SendMessageDto,
      })) as SendMessageDto;
      const senderId = this.identityOf(client).userId;
      const message = await this.chatService.sendMessage({
        ...payload,
        senderId,
      });
      if (message) await this.publishNewMessage(message, senderId);
      return { message };
    } catch (error) {
      if (!(error instanceof HttpException)) this.logger.error(error);
      return {
        error:
          error instanceof HttpException
            ? error.message
            : 'Could not send message',
      };
    }
  }

  @SubscribeMessage('markAsRead')
  async handleMarkAsRead(
    @MessageBody() payload: { messageId: string },
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    const userId = this.identityOf(client).userId;
    const { conversationId, changed, shareReceipt } =
      await this.chatService.markAsRead(payload?.messageId, userId);
    const receipt = { conversationId, messageId: payload.messageId, userId };
    if (changed && shareReceipt) {
      await this.publishConversationEvent(
        conversationId,
        'messageRead',
        receipt,
      );
    } else {
      this.server.to('user:' + userId).emit('messageRead', receipt);
    }
  }

  private async relayTyping(
    client: AuthenticatedSocket,
    conversationId: string,
    event: string,
  ) {
    const userId = this.identityOf(client).userId;
    const participants =
      await this.chatService.getParticipantIds(conversationId);
    if (!participants.includes(userId))
      throw new WsException('Not a participant');
    client.to(participants.map((id) => `user:${id}`)).emit(event, {
      conversationId,
      userId,
      username: this.identityOf(client).username,
    });
  }

  @SubscribeMessage('typing')
  handleTyping(
    @MessageBody() payload: { conversationId: string },
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    return this.relayTyping(client, payload?.conversationId, 'userTyping');
  }

  @SubscribeMessage('stopTyping')
  handleStopTyping(
    @MessageBody() payload: { conversationId: string },
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    return this.relayTyping(
      client,
      payload?.conversationId,
      'userStoppedTyping',
    );
  }

  @SubscribeMessage('callUser')
  async handleCallUser(
    @MessageBody()
    payload: {
      callId: string;
      userToCall: string;
      signalData: unknown;
      type?: 'voice' | 'video';
    },
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    if (!payload?.signalData || typeof payload.signalData !== 'object')
      throw new WsException('Invalid call offer');
    const { userId: from, username: name } = this.identityOf(client);
    const type = payload.type === 'voice' ? 'voice' : 'video';
    const call = await this.chatService.createCall(
      payload.callId,
      from,
      payload.userToCall,
      type,
    );
    this.server.to('user:' + payload.userToCall).emit('incomingCall', {
      callId: call.signalId,
      from,
      name,
      signal: payload.signalData,
      type,
    });
    return { callId: call.signalId };
  }

  @SubscribeMessage('callRinging')
  async handleRinging(
    @MessageBody() payload: { callId: string },
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    const call = await this.chatService.confirmRinging(
      payload?.callId,
      this.identityOf(client).userId,
    );
    if (call)
      this.server
        .to('user:' + call.callerId.toString())
        .emit('callRinging', { callId: call.signalId });
  }

  @SubscribeMessage('callConnected')
  async handleCallConnected(
    @MessageBody() payload: { callId: string },
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    await this.chatService.confirmConnected(
      payload?.callId,
      this.identityOf(client).userId,
    );
    return {};
  }

  @SubscribeMessage('answerCall')
  async handleAnswerCall(
    @MessageBody() payload: { callId: string; signal: unknown },
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    if (!payload?.signal || typeof payload.signal !== 'object')
      throw new WsException('Invalid call answer');
    const from = this.identityOf(client).userId;
    const call = await this.chatService.answerCall(payload.callId, from);
    if (!call) throw new WsException('Call is no longer available');
    this.server.to('user:' + call.callerId.toString()).emit('callAccepted', {
      callId: call.signalId,
      from,
      signal: payload.signal,
    });
    client
      .to('user:' + from)
      .emit('callEnded', { callId: call.signalId, status: 'active' });
  }

  @SubscribeMessage('endCall')
  async handleEndCall(
    @MessageBody() payload: { callId: string },
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    const call = await this.chatService.endCall(
      payload?.callId,
      this.identityOf(client).userId,
    );
    if (call) this.broadcastCallEnded(call);
  }

  @Cron('*/10 * * * * *')
  async expireCalls() {
    for (const call of await this.chatService.expireRingingCalls())
      this.broadcastCallEnded(call);
  }

  private broadcastCallEnded(call: CallDocument) {
    if (!call.receiverId) return;
    const participants = this.server.to([
      'user:' + call.callerId.toString(),
      'user:' + call.receiverId.toString(),
    ]);
    participants.emit('callEnded', {
      callId: call.signalId,
      status: call.status,
    });
    if (call.conversationId) {
      participants.emit(
        'callActivity',
        callTimelineEntry(call, call.conversationId.toString()),
      );
    }
  }

  @SubscribeMessage('groupCallJoin')
  joinGroupCall(
    @MessageBody() body: unknown,
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    return this.groupCalls.join(
      this.server,
      client,
      this.identityOf(client),
      body,
    );
  }

  @SubscribeMessage('groupCallLeave')
  async leaveGroupCall(
    @MessageBody() body: { callId?: string },
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    if (typeof body?.callId === 'string')
      await this.groupCalls.leave(this.server, client.id, body.callId);
    return { ok: true };
  }

  @SubscribeMessage('groupCallCancel')
  async cancelGroupCall(
    @MessageBody() body: { requestId: string },
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    await this.groupCalls.cancel(this.server, client.id, body?.requestId);
    return { ok: true };
  }

  @SubscribeMessage('groupCallSignal')
  relayGroupCallSignal(
    @MessageBody() body: unknown,
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    this.groupCalls.relay(this.server, client.id, body);
  }

  @SubscribeMessage('groupCallMedia')
  updateGroupCallMedia(
    @MessageBody() body: unknown,
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    this.groupCalls.setMedia(this.server, client.id, body);
  }

  @SubscribeMessage('groupCallConnected')
  confirmGroupCallConnection(
    @MessageBody() body: unknown,
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    this.groupCalls.confirmConnected(this.server, client.id, body);
    return { ok: true };
  }

  async removeGroupCallMember(conversationId: string, userId: string) {
    await this.groupCalls.removeMember(this.server, conversationId, userId);
  }
}
