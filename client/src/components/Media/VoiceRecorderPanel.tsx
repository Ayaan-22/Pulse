import { useEffect, useRef, useState } from "react";
import { Send, Square, Trash2 } from "lucide-react";
import type { VoiceCapture } from "../../hooks/useVoiceRecorder";
import { formatAudioTime, VOICE_BARS } from "../../utils/voiceAudio";
import { VoiceNoteAudio } from "./VoiceNotePlayer";
import VoiceWaveform from "./VoiceWaveform";

function LiveMeter({
  analyser,
  startedAt,
}: {
  analyser?: AnalyserNode;
  startedAt: number;
}) {
  const [levels, setLevels] = useState<number[]>();
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const samples = analyser ? new Float32Array(analyser.fftSize) : undefined;
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((performance.now() - startedAt) / 1000));
      if (!analyser || !samples) return;
      analyser.getFloatTimeDomainData(samples);
      const energy = samples.reduce((sum, sample) => sum + sample ** 2, 0);
      const level = Math.min(1, 4 * Math.sqrt(energy / samples.length));
      setLevels((previous) => [
        ...(previous?.slice(1) ?? Array<number>(VOICE_BARS - 1).fill(0)),
        level,
      ]);
    }, 65);
    return () => window.clearInterval(timer);
  }, [analyser, startedAt]);

  return (
    <div className="pulse-voice-live">
      <div className="pulse-voice-live-label">
        <span className="pulse-voice-dot" aria-hidden="true" />
        <span role="status">Recording</span>
        <span className="pulse-voice-elapsed" aria-label="Elapsed time">
          {formatAudioTime(elapsed)}
        </span>
      </div>
      <VoiceWaveform levels={levels} />
    </div>
  );
}

export default function VoiceRecorderPanel({
  capture,
  uploading,
  onDiscard,
  onReview,
  onSend,
}: {
  capture: VoiceCapture;
  uploading: boolean;
  onDiscard: () => void;
  onReview: () => void;
  onSend: () => void;
}) {
  const discard = useRef<HTMLButtonElement>(null);
  const send = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    discard.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (capture.status === "review" && !uploading)
      send.current?.focus({ preventScroll: true });
  }, [capture.status, uploading]);

  return (
    <section
      className="pulse-composer pulse-voice-composer pulse-enter"
      aria-label="Voice note recorder"
      data-phase={capture.status}
      aria-busy={uploading}
    >
      <button
        ref={discard}
        type="button"
        className="pulse-icon pulse-voice-discard"
        aria-label="Discard voice note"
        title="Discard voice note"
        disabled={uploading}
        onClick={onDiscard}
      >
        <Trash2 size={19} />
      </button>
      {capture.status === "recording" ? (
        <LiveMeter analyser={capture.analyser} startedAt={capture.startedAt} />
      ) : capture.status === "review" && !uploading ? (
        <VoiceNoteAudio
          src={capture.url}
          blob={capture.file}
          estimatedDuration={capture.duration}
        />
      ) : (
        <p className="pulse-voice-recorder-status" role="status">
          {uploading
            ? "Sending voice note…"
            : capture.status === "requesting"
              ? "Waiting for microphone…"
              : "Preparing voice note…"}
        </p>
      )}
      {capture.status === "recording" && (
        <button
          type="button"
          className="pulse-icon pulse-voice-stop"
          aria-label="Stop and review voice note"
          title="Stop and review"
          onClick={onReview}
        >
          <Square size={17} />
        </button>
      )}
      <button
        ref={send}
        type="button"
        className="dui-btn dui-btn-primary dui-btn-square pulse-primary pulse-square"
        aria-label={
          capture.status === "recording"
            ? "Stop recording and send"
            : "Send voice note"
        }
        title="Send voice note"
        disabled={
          uploading ||
          (capture.status !== "recording" && capture.status !== "review")
        }
        onClick={onSend}
      >
        <Send size={18} />
      </button>
    </section>
  );
}
