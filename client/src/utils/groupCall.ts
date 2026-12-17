export type CallType = "voice" | "video";

export interface GroupCallMember {
  peerId: string;
  userId: string;
  name: string;
  microphone: boolean;
  camera: boolean;
}

export interface GroupCallRoom {
  id: string;
  conversationId: string;
  type: CallType;
  startedAt: string;
  connectedAt?: number;
  members: GroupCallMember[];
}

export interface GroupCallSignal {
  callId: string;
  from: string;
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}
