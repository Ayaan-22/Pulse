import type { Request } from 'express';
import type { Server, Socket } from 'socket.io';
type SocketEvents = Record<string, (...args: unknown[]) => void>;

export interface Identity {
  userId: string;
  sessionId: string;
  username: string;
  email: string;
}

export type AuthenticatedRequest = Request & { user: Identity };
export type AuthenticatedServer = Server<
  SocketEvents,
  SocketEvents,
  SocketEvents,
  { user?: Identity }
>;
export type AuthenticatedSocket = Socket<
  SocketEvents,
  SocketEvents,
  SocketEvents,
  { user?: Identity }
>;

export interface OAuthIdentity {
  email: string;
  username: string;
  provider: 'google' | 'github';
  providerId: string;
  picture?: string;
}

export function identityFromClaims(claims: unknown): Identity | null {
  if (!claims || typeof claims !== 'object') return null;
  const { sub, sessionId, username, email } = claims as Record<string, unknown>;
  if (
    typeof sub !== 'string' ||
    typeof sessionId !== 'string' ||
    typeof username !== 'string' ||
    typeof email !== 'string'
  )
    return null;
  return { userId: sub, sessionId, username, email };
}
