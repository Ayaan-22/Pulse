import { HttpException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { randomUUID } from 'node:crypto';
import type {
  AuthenticatedServer,
  AuthenticatedSocket,
  Identity,
} from '../auth/identity';
import { ChatService } from './chat.service';
import { Call, callTimelineEntry } from './schemas/call.schema';

const participantLimit = 6;

interface Member {
  peerId: string;
  userId: string;
  name: string;
  microphone: boolean;
  camera: boolean;
}

interface Room {
  id: string;
  conversationId: string;
  type: Call['type'];
  creator: string;
  startedAt: Date;
  connectedAt?: number;
  members: Map<string, Member>;
}

function fields(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : {};
}

@Injectable()
export class GroupCallService {
  private readonly rooms = new Map<string, Room>();
  private readonly joined = new Map<string, Room>();
  private readonly logger = new Logger(GroupCallService.name);

  constructor(
    private readonly chat: ChatService,
    @InjectModel(Call.name) private readonly calls: Model<Call>,
  ) {}

  private snapshot(room: Room) {
    return {
      id: room.id,
      conversationId: room.conversationId,
      type: room.type,
      startedAt: room.startedAt.toISOString(),
      connectedAt: room.connectedAt,
      members: [...room.members.values()].map((member) => ({ ...member })),
    };
  }

  private publish(server: AuthenticatedServer, room: Room, audience: string[]) {
    if (!audience.length) return;
    server.to(audience.map((id) => 'user:' + id)).emit('groupCallChanged', {
      conversationId: room.conversationId,
      room: room.members.size ? this.snapshot(room) : null,
    });
  }

  async status(conversationId: string, userId: string) {
    await this.chat.requireGroupCallMember(conversationId, userId);
    const room = this.rooms.get(conversationId);
    return room ? this.snapshot(room) : null;
  }

  async join(
    server: AuthenticatedServer,
    socket: AuthenticatedSocket,
    identity: Identity,
    body: unknown,
  ) {
    const { conversationId, callId, type, requestId } = fields(body);
    if (
      typeof conversationId !== 'string' ||
      (type !== 'voice' && type !== 'video') ||
      typeof requestId !== 'string' ||
      requestId.length > 64 ||
      !requestId ||
      (callId !== undefined && typeof callId !== 'string')
    ) {
      return { error: 'Invalid group call request' };
    }

    let audience: string[];
    try {
      audience = await this.chat.requireGroupCallMember(
        conversationId,
        identity.userId,
      );
    } catch (error) {
      if (error instanceof HttpException)
        return { error: 'Group calling is unavailable' };
      this.logger.error('Could not authorize group call', error);
      return { error: 'Could not open the group call' };
    }
    if (!socket.connected) return { error: 'The connection closed' };
    if (this.cancelled.get(socket.id) === requestId)
      return { error: 'The call was closed' };

    const alreadyJoined = this.joined.get(socket.id);
    if (alreadyJoined && alreadyJoined.conversationId !== conversationId)
      return { error: 'Leave your current group call first' };
    let room = this.rooms.get(conversationId);
    if (callId && room?.id !== callId)
      return { error: 'This group call has ended' };
    if (alreadyJoined && room)
      return { room: this.snapshot(room), peerId: socket.id };
    if (room && room.type !== type)
      return {
        error:
          'A group call is already live. Close this window and choose Join call.',
      };
    if (room?.members.size === participantLimit)
      return { error: 'This group call is full (6 participants)' };
    if (
      room &&
      [...room.members.values()].some(
        (member) => member.userId === identity.userId,
      )
    ) {
      return { error: 'You already joined on another device' };
    }
    if (!room) {
      room = {
        id: randomUUID(),
        conversationId,
        type,
        creator: identity.userId,
        startedAt: new Date(),
        members: new Map(),
      };
      this.rooms.set(conversationId, room);
    }

    const { userId, username: name } = identity;
    room.members.set(socket.id, {
      peerId: socket.id,
      userId,
      name,
      microphone: true,
      camera: room.type === 'video',
    });
    this.joined.set(socket.id, room);
    this.requests.set(socket.id, requestId);
    this.publish(server, room, audience);
    return { room: this.snapshot(room), peerId: socket.id };
  }

  async leave(server: AuthenticatedServer, peerId: string, callId?: string) {
    const room = this.joined.get(peerId);
    if (!room || (callId && callId !== room.id)) return;
    this.joined.delete(peerId);
    this.requests.delete(peerId);
    room.members.delete(peerId);
    const finished = room.members.size === 0;
    if (finished) this.rooms.delete(room.conversationId);
    const endedAt = new Date();
    try {
      const audience = await this.chat.getParticipantIds(room.conversationId);
      if (finished) {
        // A newer call may already have started while this one was closing.
        if (!this.rooms.has(room.conversationId))
          this.publish(server, room, audience);
        const record = await this.calls.create({
          signalId: room.id,
          conversationId: room.conversationId,
          group: true,
          callerId: room.creator,
          type: room.type,
          status: room.connectedAt ? 'completed' : 'cancelled',
          createdAt: room.startedAt,
          endedAt,
          duration: room.connectedAt
            ? Math.floor((endedAt.getTime() - room.connectedAt) / 1000)
            : undefined,
        });
        if (audience.length)
          server
            .to(audience.map((id) => 'user:' + id))
            .emit(
              'callActivity',
              callTimelineEntry(record, room.conversationId),
            );
      } else if (this.rooms.get(room.conversationId) === room) {
        this.publish(server, room, audience);
      }
    } catch (error) {
      this.logger.error('Could not publish group call update', error);
    }
  }

  private readonly requests = new Map<string, string>();
  private readonly cancelled = new Map<string, string>();

  async cancel(server: AuthenticatedServer, peerId: string, requestId: string) {
    if (typeof requestId !== 'string' || !requestId || requestId.length > 64)
      return;
    this.cancelled.set(peerId, requestId);
    if (this.requests.get(peerId) === requestId)
      await this.leave(server, peerId);
  }

  async disconnect(server: AuthenticatedServer, peerId: string) {
    this.cancelled.delete(peerId);
    await this.leave(server, peerId);
  }

  async removeMember(
    server: AuthenticatedServer,
    conversationId: string,
    userId: string,
  ) {
    const room = this.rooms.get(conversationId);
    const member =
      room && [...room.members.values()].find((item) => item.userId === userId);
    if (!room || !member) return;
    server.to(member.peerId).emit('groupCallRemoved', { callId: room.id });
    await this.leave(server, member.peerId, room.id);
  }

  setMedia(server: AuthenticatedServer, peerId: string, body: unknown) {
    const { callId, microphone, camera } = fields(body);
    const room = this.joined.get(peerId);
    const member = room?.members.get(peerId);
    if (
      !room ||
      !member ||
      room.id !== callId ||
      typeof microphone !== 'boolean' ||
      typeof camera !== 'boolean'
    )
      return;
    member.microphone = microphone;
    member.camera = room.type === 'video' && camera;
    server
      .to([...room.members.keys()])
      .emit('groupCallMedia', { callId, ...member });
  }

  confirmConnected(server: AuthenticatedServer, from: string, body: unknown) {
    const { callId, to } = fields(body);
    const room = this.joined.get(from);
    if (
      !room ||
      room.id !== callId ||
      room.connectedAt ||
      typeof to !== 'string' ||
      from === to ||
      !room.members.has(to)
    )
      return;
    room.connectedAt = Date.now();
    server.to([...room.members.keys()]).emit('groupCallChanged', {
      conversationId: room.conversationId,
      room: this.snapshot(room),
    });
  }

  relay(server: AuthenticatedServer, from: string, body: unknown) {
    const { callId, to, description, candidate } = fields(body);
    const room = this.joined.get(from);
    if (
      !room ||
      room.id !== callId ||
      typeof to !== 'string' ||
      from === to ||
      !room.members.has(to)
    )
      return;
    const { type, sdp } = fields(description);
    if (
      (type === 'offer' || type === 'answer') &&
      typeof sdp === 'string' &&
      sdp.length <= 60000
    ) {
      server
        .to(to)
        .emit('groupCallSignal', { callId, from, description: { type, sdp } });
    } else {
      const {
        candidate: value,
        sdpMid,
        sdpMLineIndex,
        usernameFragment,
      } = fields(candidate);
      if (
        typeof value !== 'string' ||
        value.length > 2048 ||
        (sdpMid != null && typeof sdpMid !== 'string') ||
        (sdpMLineIndex != null &&
          (!Number.isInteger(sdpMLineIndex) ||
            Number(sdpMLineIndex) < 0 ||
            Number(sdpMLineIndex) > 16))
      )
        return;
      server.to(to).emit('groupCallSignal', {
        callId,
        from,
        candidate: {
          candidate: value,
          sdpMid,
          sdpMLineIndex,
          usernameFragment:
            typeof usernameFragment === 'string'
              ? usernameFragment.slice(0, 256)
              : undefined,
        },
      });
    }
  }
}
