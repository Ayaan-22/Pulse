import { useEffect, useLayoutEffect, useRef, useState } from "react";
import api from "../../lib/api";
import { useChatStore } from "../../store/useChatStore";
import { formatCallDuration } from "../../utils/callTime";
import {
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  MonitorUp,
} from "lucide-react";

const defaultIceServers: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
];

function gatherCandidates(peer: RTCPeerConnection, signal: AbortSignal) {
  if (peer.iceGatheringState === "complete" || signal.aborted)
    return Promise.resolve();
  return new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timeout);
      peer.removeEventListener("icegatheringstatechange", onState);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const onState = () => {
      if (peer.iceGatheringState === "complete") finish();
    };
    const timeout = setTimeout(finish, 8_000);
    peer.addEventListener("icegatheringstatechange", onState);
    signal.addEventListener("abort", finish, { once: true });
    onState();
  });
}

function CallTimer({ startedAt }: { startedAt: number }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const tick = () => setElapsed(Math.floor((Date.now() - startedAt) / 1000));
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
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

export default function CallModal() {
  const { call, endCall, socket } = useChatStore();
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [answered, setAnswered] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [peerState, setPeerState] = useState<RTCPeerConnectionState>("new");
  const [connectedAt, setConnectedAt] = useState<number>();
  const [micMuted, setMicMuted] = useState(false);
  const [videoOff, setVideoOff] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [sharingScreen, setSharingScreen] = useState(false);
  const [ice, setIce] = useState<{
    callId: string;
    iceServers?: RTCIceServer[];
  }>();
  const displayTrack = useRef<MediaStreamTrack | null>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const [error, setError] = useState("");
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteMedia = useRef<HTMLVideoElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const active = call.isReceivingCall || call.isCalling;
  const needsMedia = call.isCalling || (call.isReceivingCall && answered);

  useLayoutEffect(() => {
    if (!active) return;
    const dialog = dialogRef.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>("[data-call-title]")?.focus();
    return () => dialog?.close();
  }, [active]);

  useEffect(() => {
    if (!call.callId) return;
    const controller = new AbortController();
    void api
      .get<{ iceServers?: RTCIceServer[] }>("/chat/rtc-config", {
        signal: controller.signal,
      })
      .then(({ data }) => setIce({ callId: call.callId, ...data }))
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Could not load call settings. Start the call again.");
      });
    return () => controller.abort();
  }, [call.callId]);

  useEffect(() => {
    if (!active) return;
    return () => {
      setAnswered(false);
      setAccepted(false);
      setPeerState("new");
      setConnectedAt(undefined);
      setMicMuted(false);
      setVideoOff(false);
      setSpeakerOn(true);
      setError("");
      setSharingScreen(false);
    };
  }, [active]);

  useEffect(() => {
    if (!needsMedia) return;
    let canceled = false;
    let localStream: MediaStream | undefined;
    async function openMedia() {
      try {
        localStream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: call.type === "video",
        });
        if (canceled) localStream.getTracks().forEach((track) => track.stop());
        else setStream(localStream);
      } catch {
        if (!canceled)
          setError(
            "Could not access your microphone or camera. Check browser permissions.",
          );
      }
    }
    void openMedia();
    return () => {
      canceled = true;
      localStream?.getTracks().forEach((track) => track.stop());
      setStream(null);
    };
  }, [needsMedia, call.type]);

  useEffect(() => {
    if (localVideo.current) localVideo.current.srcObject = stream;
  }, [stream]);

  useEffect(() => {
    if (remoteMedia.current) remoteMedia.current.srcObject = remoteStream;
  }, [remoteStream]);

  useEffect(() => {
    if (!socket || !stream || !needsMedia || ice?.callId !== call.callId)
      return;
    const target = call.isCalling ? call.userToCall : call.from;
    if (!target) return;
    const liveSocket = socket;

    let peer: RTCPeerConnection;
    try {
      peer = new RTCPeerConnection({
        iceServers: ice.iceServers ?? defaultIceServers,
      });
    } catch {
      const timer = setTimeout(
        () => setError("This browser could not start a WebRTC connection."),
        0,
      );
      return () => clearTimeout(timer);
    }
    const controller = new AbortController();
    const remote = new MediaStream();
    let connectionReported = false;
    peerRef.current = peer;
    for (const track of stream.getTracks()) peer.addTrack(track, stream);
    peer.ontrack = ({ track, streams }) => {
      if (streams[0]) setRemoteStream(streams[0]);
      else {
        remote.addTrack(track);
        setRemoteStream(remote);
      }
    };
    peer.onconnectionstatechange = () => {
      if (controller.signal.aborted) return;
      setPeerState(peer.connectionState);
      if (peer.connectionState === "connected" && !connectionReported) {
        connectionReported = true;
        setConnectedAt((first) => first ?? Date.now());
        if (liveSocket.connected)
          liveSocket.emit("callConnected", { callId: call.callId });
      }
      if (peer.connectionState === "failed")
        setError("The call could not connect.");
    };
    const accept = ({
      callId,
      from,
      signal,
    }: {
      callId: string;
      from: string;
      signal: RTCSessionDescriptionInit;
    }) => {
      if (
        callId !== call.callId ||
        from !== target ||
        !call.isCalling ||
        controller.signal.aborted
      )
        return;
      if (signal?.type !== "answer" || typeof signal.sdp !== "string") return;
      setAccepted(true);
      void peer.setRemoteDescription(signal).catch(() => {
        if (!controller.signal.aborted) {
          setPeerState("failed");
          setError("Could not open the call answer.");
        }
      });
    };
    socket.on("callAccepted", accept);

    async function exchangeDescription() {
      try {
        if (call.isReceivingCall) {
          if (
            call.signal?.type !== "offer" ||
            typeof call.signal.sdp !== "string"
          )
            throw new Error("Invalid offer");
          await peer.setRemoteDescription(call.signal);
        }
        const description = call.isCalling
          ? await peer.createOffer()
          : await peer.createAnswer();
        await peer.setLocalDescription(description);
        await gatherCandidates(peer, controller.signal);
        if (controller.signal.aborted || !peer.localDescription) return;
        const signal = peer.localDescription.toJSON();
        if (call.isCalling) {
          await liveSocket.timeout(8000).emitWithAck("callUser", {
            callId: call.callId,
            userToCall: target,
            signalData: signal,
            type: call.type,
          });
          if (controller.signal.aborted && liveSocket.connected)
            liveSocket.emit("endCall", { callId: call.callId });
        } else liveSocket.emit("answerCall", { callId: call.callId, signal });
      } catch {
        if (!controller.signal.aborted) {
          setPeerState("failed");
          setError("The call could not connect.");
        }
      }
    }
    void exchangeDescription();

    return () => {
      controller.abort();
      socket.off("callAccepted", accept);
      peer.close();
      peerRef.current = null;
      const shared = displayTrack.current;
      if (shared) {
        shared.onended = null;
        shared.stop();
      }
      displayTrack.current = null;
      setRemoteStream(null);
    };
  }, [
    call.callId,
    call.from,
    call.isCalling,
    call.isReceivingCall,
    call.signal,
    call.type,
    call.userToCall,
    ice,
    needsMedia,
    socket,
    stream,
  ]);

  async function toggleScreenShare() {
    const peer = peerRef.current;
    const camera = stream?.getVideoTracks()[0];
    const activeTrack = displayTrack.current || camera;
    const sender = peer
      ?.getSenders()
      .find((item) => item.track === activeTrack);
    if (!peer || !stream || !camera || !sender) return;
    const stopSharing = async () => {
      const track = displayTrack.current;
      if (!track) return;
      displayTrack.current = null;
      track.onended = null;
      try {
        if (peer.signalingState !== "closed") await sender.replaceTrack(camera);
      } catch {
        setError("Could not return to the camera.");
      } finally {
        track.stop();
        if (localVideo.current) localVideo.current.srcObject = stream;
        setSharingScreen(false);
      }
    };
    if (displayTrack.current) {
      await stopSharing();
      return;
    }
    let track: MediaStreamTrack | undefined;
    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      track = screen.getVideoTracks()[0];
      if (!track) return;
      if (peerRef.current !== peer) {
        track.stop();
        return;
      }
      await sender.replaceTrack(track);
      if (peerRef.current !== peer) {
        track.stop();
        return;
      }
      displayTrack.current = track;
      track.onended = () => void stopSharing();
      if (localVideo.current) localVideo.current.srcObject = screen;
      setSharingScreen(true);
    } catch {
      track?.stop();
      if (peerRef.current === peer) setError("Screen sharing was unavailable.");
    }
  }

  if (!active) return null;
  const title = call.type === "video" ? "Video call" : "Voice call";
  const connected = peerState === "connected";
  let status = call.isReceivingCall ? "Incoming call" : "Calling…";
  if (peerState === "failed" || (error && (!stream || peerState === "new")))
    status = "Call failed";
  else if (connected) status = title + " connected";
  else if (peerState === "disconnected" && connectedAt)
    status = "Reconnecting…";
  else if (answered || accepted) status = "Connecting…";
  else if (call.ringing) status = "Ringing…";

  return (
    <dialog
      ref={dialogRef}
      className="pulse-dialog pulse-call"
      aria-label={title}
      onCancel={(event) => event.preventDefault()}
    >
      <header className="pulse-call-header">
        <h2 data-call-title tabIndex={-1}>
          {title}
        </h2>
        <div className="pulse-call-state" data-connected={connected}>
          <span className="pulse-call-state-dot" aria-hidden="true" />
          <span role="status">{status}</span>
          {connectedAt && <CallTimer startedAt={connectedAt} />}
        </div>
      </header>
      <div className="pulse-call-stage">
        <video
          ref={remoteMedia}
          autoPlay
          playsInline
          muted={!speakerOn}
          className={
            call.type === "video" && remoteStream
              ? "w-full h-full object-contain"
              : "sr-only"
          }
        />
        {(!remoteStream || call.type === "voice") && (
          <div className="text-center p-5">
            <div
              className="pulse-empty-icon pulse-call-icon mx-auto mb-3"
              data-ringing={status === "Ringing…" || status === "Incoming call"}
            >
              {call.type === "video" ? (
                <Video size={27} />
              ) : (
                <Phone size={25} />
              )}
            </div>
            {call.name && (
              <p className="text-lg font-semibold text-text-primary">
                {call.name}
              </p>
            )}
          </div>
        )}
        {call.type === "video" && stream && (
          <video
            ref={localVideo}
            playsInline
            muted
            autoPlay
            className="absolute top-4 right-4 w-24 sm:w-40 aspect-video rounded-xl border border-border bg-surface object-cover"
          />
        )}
      </div>
      {error && (
        <p className="pulse-notice" role="alert">
          {error}
        </p>
      )}
      <div className="pulse-call-controls">
        {call.isReceivingCall && !answered && (
          <button
            className="dui-btn dui-btn-primary pulse-primary"
            onClick={() => setAnswered(true)}
            aria-label="Answer call"
          >
            <Phone size={19} /> Answer
          </button>
        )}
        {stream && (
          <>
            <button
              className="pulse-icon"
              aria-label={micMuted ? "Unmute microphone" : "Mute microphone"}
              onClick={() => {
                stream.getAudioTracks().forEach((track) => {
                  track.enabled = micMuted;
                });
                setMicMuted(!micMuted);
              }}
            >
              {micMuted ? <MicOff size={21} /> : <Mic size={21} />}
            </button>
            {call.type === "video" && (
              <button
                className="pulse-icon"
                aria-label={videoOff ? "Turn camera on" : "Turn camera off"}
                onClick={() => {
                  stream.getVideoTracks().forEach((track) => {
                    track.enabled = videoOff;
                  });
                  setVideoOff(!videoOff);
                }}
              >
                {videoOff ? <VideoOff size={21} /> : <Video size={21} />}
              </button>
            )}
            <button
              className="pulse-icon"
              aria-label={speakerOn ? "Mute speaker" : "Unmute speaker"}
              onClick={() => setSpeakerOn(!speakerOn)}
            >
              {speakerOn ? <Volume2 size={21} /> : <VolumeX size={21} />}
            </button>
          </>
        )}
        {call.type === "video" &&
          remoteStream &&
          typeof navigator.mediaDevices?.getDisplayMedia === "function" && (
            <button
              type="button"
              className="pulse-icon"
              aria-label={
                sharingScreen ? "Stop sharing screen" : "Share screen"
              }
              aria-pressed={sharingScreen}
              onClick={() => void toggleScreenShare()}
            >
              <MonitorUp size={20} />
            </button>
          )}
        <button
          className="pulse-icon pulse-hang-up"
          aria-label={
            call.isReceivingCall && !answered ? "Decline call" : "End call"
          }
          onClick={endCall}
        >
          <PhoneOff size={21} />
        </button>
      </div>
    </dialog>
  );
}
