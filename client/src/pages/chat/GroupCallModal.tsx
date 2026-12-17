import { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  PhoneOff,
  UserRound,
  Video,
  VideoOff,
} from "lucide-react";
import Dialog from "../../components/ui/Dialog";
import api, { errorMessage } from "../../lib/api";
import { useChatStore } from "../../store/useChatStore";
import { groupCallPeers } from "../../services/groupCallPeers";
import type {
  GroupCallMember,
  GroupCallRoom,
  GroupCallSignal,
} from "../../utils/groupCall";
import { formatCallDuration } from "../../utils/callTime";

const defaultIceServers = [{ urls: "stun:stun.l.google.com:19302" }];

function CallClock({ startedAt }: { startedAt: number }) {
  const [elapsed, setElapsed] = useState(() => (Date.now() - startedAt) / 1000);
  useEffect(() => {
    const timer = window.setInterval(
      () => setElapsed((Date.now() - startedAt) / 1000),
      500,
    );
    return () => window.clearInterval(timer);
  }, [startedAt]);
  return (
    <span
      className="dui-badge pulse-call-timer"
      role="timer"
      aria-label="Call duration"
    >
      {formatCallDuration(elapsed)}
    </span>
  );
}

function ParticipantTile({
  member,
  stream,
  state,
  local,
}: {
  member: GroupCallMember;
  stream?: MediaStream;
  state?: RTCPeerConnectionState;
  local: boolean;
}) {
  const media = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (media.current) media.current.srcObject = stream ?? null;
  }, [stream]);
  const showVideo = Boolean(stream && member.camera);
  return (
    <article
      className="pulse-group-call-tile"
      aria-label={member.name + (local ? " (you)" : "")}
    >
      <video
        ref={media}
        autoPlay
        playsInline
        muted={local}
        className={showVideo ? "" : "sr-only"}
      />
      {!showVideo && (
        <span className="pulse-group-call-avatar" aria-hidden="true">
          {member.name.charAt(0).toUpperCase() || <UserRound size={22} />}
        </span>
      )}
      <div className="pulse-group-call-member">
        <span>
          {member.name}
          {local ? " (you)" : ""}
        </span>
        {!member.microphone && (
          <MicOff size={15} aria-label="Microphone muted" />
        )}
        {state === "failed" && <small>Connection failed</small>}
      </div>
    </article>
  );
}

type JoinReply = { room: GroupCallRoom; peerId: string } | { error: string };

export default function GroupCallModal() {
  const request = useChatStore((state) => state.groupCallRequest);
  return request && <ActiveGroupCall request={request} />;
}

function ActiveGroupCall({
  request,
}: {
  request: NonNullable<
    ReturnType<typeof useChatStore.getState>["groupCallRequest"]
  >;
}) {
  const socket = useChatStore((state) => state.socket);
  const close = useChatStore((state) => state.closeGroupCall);
  const [session, setSession] = useState<{
    room: GroupCallRoom;
    peerId: string;
    stream: MediaStream;
  }>();
  const [streams, setStreams] = useState<Record<string, MediaStream>>({});
  const [peerStates, setPeerStates] = useState<
    Record<string, RTCPeerConnectionState>
  >({});
  const [error, setError] = useState("");
  const [mic, setMic] = useState(true);
  const [camera, setCamera] = useState(true);

  useEffect(() => {
    if (!socket) return;
    const controller = new AbortController();
    const requestId = crypto.randomUUID();
    let joinSent = false;
    const earlySignals: GroupCallSignal[] = [];
    let callId: string | undefined;
    let stream: MediaStream | undefined;
    let mesh: ReturnType<typeof groupCallPeers> | undefined;
    let latest: GroupCallRoom | undefined;
    const release = () => {
      mesh?.close();
      stream?.getTracks().forEach((track) => track.stop());
      if (socket.connected && callId) socket.emit("groupCallLeave", { callId });
      else if (socket.connected && joinSent)
        socket.emit("groupCallCancel", { requestId });
      joinSent = false;
      callId = undefined;
    };
    const fail = (message: string) => {
      if (controller.signal.aborted) return;
      controller.abort();
      release();
      setSession(undefined);
      setError(message);
    };
    const changed = ({
      conversationId,
      room,
    }: {
      conversationId: string;
      room: GroupCallRoom | null;
    }) => {
      if (
        controller.signal.aborted ||
        conversationId !== request.conversationId ||
        !room
      )
        return;
      latest = room;
      if (room.id === callId) {
        mesh?.sync(room);
        setSession((current) => (current ? { ...current, room } : current));
      }
    };
    const signal = (event: GroupCallSignal) => {
      if (controller.signal.aborted) return;
      if (mesh) mesh.receive(event);
      else if (earlySignals.length < 256) earlySignals.push(event);
    };
    const media = ({
      callId: id,
      ...member
    }: GroupCallMember & { callId: string }) => {
      if (latest?.id === id)
        latest = {
          ...latest,
          members: latest.members.map((item) =>
            item.peerId === member.peerId ? member : item,
          ),
        };
      if (controller.signal.aborted || id !== callId) return;
      setSession((current) =>
        current
          ? {
              ...current,
              room: {
                ...current.room,
                members: current.room.members.map((item) =>
                  item.peerId === member.peerId ? member : item,
                ),
              },
            }
          : current,
      );
    };
    const removed = ({ callId: id }: { callId: string }) => {
      if (id === callId || id === latest?.id)
        fail("You were removed from the group call.");
    };
    const disconnected = () =>
      fail("Connection lost. Close this window and join again.");
    socket.on("groupCallChanged", changed);
    socket.on("groupCallSignal", signal);
    socket.on("groupCallMedia", media);
    socket.on("groupCallRemoved", removed);
    socket.on("disconnect", disconnected);

    async function join() {
      if (!socket?.connected) return;
      try {
        const { data } = await api.get<{ iceServers?: RTCIceServer[] }>(
          "/chat/rtc-config",
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        if (
          !navigator.mediaDevices?.getUserMedia ||
          typeof RTCPeerConnection === "undefined"
        ) {
          throw new Error("Group calls are unavailable in this browser.");
        }
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video:
              request.type === "video"
                ? {
                    width: { ideal: 640 },
                    height: { ideal: 360 },
                    frameRate: { ideal: 24, max: 24 },
                  }
                : false,
          });
        } catch {
          throw new Error(
            "Could not access your microphone or camera. Check browser permissions.",
          );
        }
        if (controller.signal.aborted) {
          release();
          return;
        }
        joinSent = true;
        const reply: JoinReply = await socket
          .timeout(8000)
          .emitWithAck("groupCallJoin", { ...request, requestId });
        if ("error" in reply) throw new Error(reply.error);
        callId = reply.room.id;
        if (controller.signal.aborted) {
          release();
          return;
        }
        const room = latest?.id === callId ? latest : reply.room;
        mesh = groupCallPeers(
          socket,
          reply.peerId,
          stream,
          data.iceServers ?? defaultIceServers,
          (id, remote) => {
            setStreams((current) => {
              if (remote) return { ...current, [id]: remote };
              const next = { ...current };
              delete next[id];
              return next;
            });
          },
          (id, state) => {
            setPeerStates((current) => ({ ...current, [id]: state }));
            if (state === "connected" && socket.connected)
              socket.emit("groupCallConnected", { callId, to: id });
          },
        );
        mesh.sync(room);
        earlySignals.forEach((event) => mesh?.receive(event));
        setSession({ room, peerId: reply.peerId, stream });
      } catch (reason) {
        fail(errorMessage(reason, "Could not join the group call."));
      }
    }
    void join();
    return () => {
      controller.abort();
      socket.off("groupCallChanged", changed);
      socket.off("groupCallSignal", signal);
      socket.off("groupCallMedia", media);
      socket.off("groupCallRemoved", removed);
      socket.off("disconnect", disconnected);
      release();
    };
  }, [request, socket]);

  const title =
    request.type === "video" ? "Group video call" : "Group voice call";
  const count = session?.room.members.length ?? 0;
  const connected = session?.room.members.some(
    (member) => peerStates[member.peerId] === "connected",
  );
  const status = error
    ? "Call unavailable"
    : !session
      ? "Joining…"
      : count < 2
        ? "Waiting for others"
        : connected
          ? "Connected"
          : "Connecting…";

  function setMedia(microphone: boolean, video: boolean) {
    if (!session) return;
    setMic(microphone);
    setCamera(video);
    for (const track of session.stream.getAudioTracks())
      track.enabled = microphone;
    for (const track of session.stream.getVideoTracks()) track.enabled = video;
    socket?.emit("groupCallMedia", {
      callId: session.room.id,
      microphone,
      camera: video,
    });
  }

  return (
    <Dialog title={title} onClose={close} wide closeLabel="Close group call">
      <div className="pulse-dialog-body pulse-group-call">
        <div className="pulse-group-call-heading">
          <div>
            <strong>{request.name}</strong>
            <p role="status">{status}</p>
          </div>
          {session?.room.connectedAt && (
            <CallClock startedAt={session.room.connectedAt} />
          )}
        </div>
        {error && (
          <p
            className="dui-alert dui-alert-error pulse-auth-error"
            role="alert"
          >
            {error}
          </p>
        )}
        {session && (
          <div className="pulse-group-call-grid" aria-label="Call participants">
            {session.room.members.map((member) => {
              const local = member.peerId === session.peerId;
              return (
                <ParticipantTile
                  key={member.peerId}
                  member={
                    local
                      ? {
                          ...member,
                          microphone: mic,
                          camera: request.type === "video" && camera,
                        }
                      : member
                  }
                  stream={local ? session.stream : streams[member.peerId]}
                  state={peerStates[member.peerId]}
                  local={local}
                />
              );
            })}
          </div>
        )}
      </div>
      <div className="pulse-call-controls">
        {session && (
          <>
            <button
              type="button"
              className="pulse-icon"
              aria-label={mic ? "Mute microphone" : "Unmute microphone"}
              onClick={() => setMedia(!mic, camera)}
            >
              {mic ? <Mic size={20} /> : <MicOff size={20} />}
            </button>
            {request.type === "video" && (
              <button
                type="button"
                className="pulse-icon"
                aria-label={camera ? "Turn camera off" : "Turn camera on"}
                onClick={() => setMedia(mic, !camera)}
              >
                {camera ? <Video size={20} /> : <VideoOff size={20} />}
              </button>
            )}
          </>
        )}
        <button
          type="button"
          className="dui-btn dui-btn-error pulse-button"
          onClick={close}
        >
          <PhoneOff size={18} />
          {session ? "Leave call" : "Close"}
        </button>
      </div>
    </Dialog>
  );
}
