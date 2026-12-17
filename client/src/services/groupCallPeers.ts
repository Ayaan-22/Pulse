import type { Socket } from "socket.io-client";
import type { GroupCallRoom, GroupCallSignal } from "../utils/groupCall";

interface Peer {
  connection: RTCPeerConnection;
  candidates: RTCIceCandidateInit[];
  busy: Promise<void>;
}

export function groupCallPeers(
  socket: Socket,
  self: string,
  stream: MediaStream,
  iceServers: RTCIceServer[],
  onStream: (peerId: string, stream: MediaStream | null) => void,
  onState: (peerId: string, state: RTCPeerConnectionState) => void,
) {
  const peers = new Map<string, Peer>();
  let room: GroupCallRoom | undefined;

  function relay(
    to: string,
    payload: {
      description?: RTCSessionDescriptionInit;
      candidate?: RTCIceCandidateInit;
    },
  ) {
    if (socket.connected && room)
      socket.emit("groupCallSignal", { callId: room.id, to, ...payload });
  }

  function enqueue(id: string, peer: Peer, action: () => Promise<void>) {
    peer.busy = peer.busy
      .then(async () => {
        if (peers.get(id) === peer) await action();
      })
      .catch(() => {
        if (peers.get(id) === peer) onState(id, "failed");
      });
  }

  function createPeer(id: string) {
    const connection = new RTCPeerConnection({ iceServers });
    const peer: Peer = { connection, candidates: [], busy: Promise.resolve() };
    peers.set(id, peer);
    const remote = new MediaStream();
    for (const track of stream.getTracks()) connection.addTrack(track, stream);
    connection.ontrack = ({ track, streams }) => {
      if (peers.get(id) !== peer) return;
      if (streams[0]) onStream(id, streams[0]);
      else {
        remote.addTrack(track);
        onStream(id, remote);
      }
    };
    connection.onicecandidate = ({ candidate }) => {
      if (candidate && peers.get(id) === peer)
        relay(id, { candidate: candidate.toJSON() });
    };
    connection.onconnectionstatechange = () => {
      if (peers.get(id) === peer) onState(id, connection.connectionState);
    };
    return peer;
  }

  function remove(id: string) {
    const peer = peers.get(id);
    if (!peer) return;
    peers.delete(id);
    peer.connection.close();
    onStream(id, null);
    onState(id, "closed");
  }

  return {
    sync(snapshot: GroupCallRoom) {
      room = snapshot;
      const active = new Set(snapshot.members.map((member) => member.peerId));
      for (const id of peers.keys()) if (!active.has(id)) remove(id);
      for (const id of active) {
        if (id === self || peers.has(id)) continue;
        const peer = createPeer(id);
        // A stable ordering gives each pair exactly one offerer, even on simultaneous joins.
        if (self < id)
          enqueue(id, peer, async () => {
            await peer.connection.setLocalDescription(
              await peer.connection.createOffer(),
            );
            if (peers.get(id) === peer && peer.connection.localDescription) {
              relay(id, {
                description: peer.connection.localDescription.toJSON(),
              });
            }
          });
      }
    },
    receive({ callId, from, description, candidate }: GroupCallSignal) {
      if (room?.id !== callId) return;
      const peer = peers.get(from);
      if (!peer) return;
      enqueue(from, peer, async () => {
        const { connection } = peer;
        if (description) {
          await connection.setRemoteDescription(description);
          for (const queued of peer.candidates.splice(0))
            await connection.addIceCandidate(queued);
          if (description.type === "offer") {
            await connection.setLocalDescription(
              await connection.createAnswer(),
            );
            if (peers.get(from) === peer && connection.localDescription) {
              relay(from, {
                description: connection.localDescription.toJSON(),
              });
            }
          }
        } else if (candidate) {
          if (connection.remoteDescription)
            await connection.addIceCandidate(candidate);
          else if (peer.candidates.length < 128)
            peer.candidates.push(candidate);
        }
      });
    },
    close() {
      room = undefined;
      for (const id of peers.keys()) {
        peers.get(id)?.connection.close();
        peers.delete(id);
      }
    },
  };
}
