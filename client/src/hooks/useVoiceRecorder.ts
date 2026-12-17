import { useEffect, useRef, useState } from "react";

export type VoiceCapture =
  | { conversationId: string; status: "requesting" | "preparing" }
  | {
      conversationId: string;
      status: "recording";
      startedAt: number;
      analyser?: AnalyserNode;
    }
  | {
      conversationId: string;
      status: "review";
      file: File;
      url: string;
      duration: number;
    };

interface RecordingSession {
  conversationId: string;
  stream?: MediaStream;
  recorder?: MediaRecorder;
  context?: AudioContext;
  settle?: (file: File | null) => void;
}

function release(session: RecordingSession) {
  if (session.recorder) {
    const recorder = session.recorder;
    recorder.ondataavailable = recorder.onstop = recorder.onerror = null;
    if (recorder.state !== "inactive") recorder.stop();
  }
  session.stream?.getTracks().forEach((track) => track.stop());
  void session.context?.close().catch(() => {});
}

const audioFormats = [
  ["audio/webm;codecs=opus", "webm"],
  ["audio/ogg;codecs=opus", "ogg"],
  ["audio/mp4", "m4a"],
] as const;

export function useVoiceRecorder(
  conversationId: string | undefined,
  onError: (message: string) => void,
) {
  const current = useRef<RecordingSession | null>(null);
  const [capture, setCapture] = useState<VoiceCapture | null>(null);
  const visible = capture?.conversationId === conversationId ? capture : null;
  if (capture && !visible) setCapture(null);
  const reviewUrl = visible?.status === "review" ? visible.url : undefined;

  useEffect(
    () => () => {
      if (reviewUrl) URL.revokeObjectURL(reviewUrl);
    },
    [reviewUrl],
  );

  useEffect(() => {
    return () => {
      const session = current.current;
      if (!session || session.conversationId !== conversationId) return;
      current.current = null;
      release(session);
      session.settle?.(null);
    };
  }, [conversationId]);

  function discard() {
    const session = current.current;
    current.current = null;
    if (session) {
      release(session);
      session.settle?.(null);
    }
    setCapture(null);
  }

  async function start() {
    if (!conversationId || current.current || visible) return;
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      onError("Voice recording is unavailable in this browser.");
      return;
    }

    const session: RecordingSession = { conversationId };
    current.current = session;
    setCapture({ conversationId, status: "requesting" });

    try {
      session.context = new AudioContext();
      void session.context.resume().catch(() => {});
    } catch {
      // Recording is still available without a live microphone meter.
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (current.current !== session) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      session.stream = stream;
      const format = audioFormats.find(([mimeType]) =>
        MediaRecorder.isTypeSupported(mimeType),
      );
      const recorder = new MediaRecorder(
        stream,
        format ? { mimeType: format[0] } : undefined,
      );
      session.recorder = recorder;
      let analyser: AnalyserNode | undefined;
      if (session.context) {
        try {
          const meter = session.context.createAnalyser();
          meter.fftSize = 512;
          session.context.createMediaStreamSource(stream).connect(meter);
          analyser = meter;
        } catch {
          // Keep recording if microphone analysis is unavailable.
        }
      }

      const chunks: Blob[] = [];
      const startedAt = performance.now();
      recorder.ondataavailable = ({ data }) => {
        if (data.size) chunks.push(data);
      };
      recorder.onstop = () => {
        if (current.current !== session) return;
        current.current = null;
        release(session);

        if (!chunks.length) {
          setCapture(null);
          session.settle?.(null);
          onError("No audio was recorded. Try again.");
          return;
        }
        const mime =
          recorder.mimeType || chunks[0].type || format?.[0] || "audio/webm";
        const extension =
          audioFormats.find(([type]) =>
            mime.startsWith(type.split(";")[0]),
          )?.[1] ?? "webm";
        const file = new File(chunks, "voice-note." + extension, {
          type: mime,
        });
        setCapture({
          conversationId,
          status: "review",
          file,
          url: URL.createObjectURL(file),
          duration: (performance.now() - startedAt) / 1000,
        });
        session.settle?.(file);
      };
      recorder.onerror = () => {
        if (current.current !== session) return;
        discard();
        onError("Recording stopped unexpectedly. Try again.");
      };
      recorder.start(1000);
      setCapture({ conversationId, status: "recording", startedAt, analyser });
    } catch {
      if (current.current !== session) return;
      const hasMicrophone = Boolean(session.stream);
      discard();
      onError(
        hasMicrophone
          ? "This browser could not start audio recording."
          : "Could not access your microphone. Check browser permissions.",
      );
    }
  }

  async function finish(): Promise<File | null> {
    if (visible?.status === "review") return visible.file;
    const session = current.current;
    const recorder = session?.recorder;
    if (!session || !recorder || recorder.state !== "recording") return null;
    setCapture({ conversationId: session.conversationId, status: "preparing" });
    return new Promise((resolve) => {
      session.settle = resolve;
      recorder.stop();
    });
  }

  return { capture: visible, start, finish, discard };
}
