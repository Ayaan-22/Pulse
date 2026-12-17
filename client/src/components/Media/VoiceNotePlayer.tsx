import { useEffect, useRef, useState } from "react";
import { Play, Pause } from "lucide-react";
import { useAttachment } from "../../hooks/useAttachment";
import { decodeVoiceNote, formatAudioTime } from "../../utils/voiceAudio";
import VoiceWaveform from "./VoiceWaveform";

const rates = [1, 1.25, 1.5, 2];

export default function VoiceNotePlayer({ url }: { url: string }) {
  const { url: src, blob, failed } = useAttachment(url);
  if (!src)
    return (
      <span className="pulse-voice-status" role="status">
        {failed ? "Voice note unavailable" : "Loading voice note…"}
      </span>
    );
  return <VoiceNoteAudio key={src} src={src} blob={blob} />;
}

export function VoiceNoteAudio({
  src,
  blob,
  estimatedDuration,
}: {
  src: string;
  blob?: Blob;
  estimatedDuration?: number;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const wave = useRef<HTMLDivElement>(null);
  const [decoded, setDecoded] =
    useState<Awaited<ReturnType<typeof decodeVoiceNote>>>();
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [metadataDuration, setMetadataDuration] = useState(0);
  const [rateIndex, setRateIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const duration =
    decoded?.duration || metadataDuration || estimatedDuration || 0;

  useEffect(() => {
    if (!blob) return;
    let current = true;
    const decode = () => {
      void decodeVoiceNote(blob)
        .then((result) => {
          if (current) setDecoded(result);
        })
        .catch(() => {
          /* Playback remains available if audio analysis is unsupported. */
        });
    };
    const element = wave.current;
    const observer =
      element && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              if (!entries.some((entry) => entry.isIntersecting)) return;
              observer?.disconnect();
              decode();
            },
            { rootMargin: "160px" },
          )
        : undefined;
    if (observer && element) observer.observe(element);
    else decode();
    return () => {
      current = false;
      observer?.disconnect();
    };
  }, [blob]);

  function updateDuration(element: HTMLAudioElement) {
    const end = Number.isFinite(element.duration)
      ? element.duration
      : element.seekable.length
        ? element.seekable.end(element.seekable.length - 1)
        : 0;
    if (Number.isFinite(end) && end > 0) setMetadataDuration(end);
  }

  async function toggle() {
    const player = audio.current;
    if (!player) return;
    if (!player.paused) {
      player.pause();
      return;
    }
    try {
      await player.play();
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  function changeSpeed() {
    const next = (rateIndex + 1) % rates.length;
    if (audio.current) audio.current.playbackRate = rates[next];
    setRateIndex(next);
  }

  return (
    <div
      className="pulse-voice-note"
      data-waveform={decoded ? "decoded" : "flat"}
    >
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onLoadedMetadata={(event) => updateDuration(event.currentTarget)}
        onDurationChange={(event) => updateDuration(event.currentTarget)}
        onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={(event) => {
          setPlaying(false);
          updateDuration(event.currentTarget);
          event.currentTarget.currentTime = 0;
          setPosition(0);
        }}
        onError={() => setFailed(true)}
      />
      <button
        type="button"
        onClick={() => void toggle()}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        className="pulse-voice-play"
      >
        {playing ? <Pause size={17} /> : <Play size={17} />}
      </button>
      <div className="pulse-voice-track">
        <div className="pulse-voice-seek" ref={wave}>
          <VoiceWaveform
            levels={decoded?.levels}
            progress={duration ? position / duration : 0}
          />
          <input
            type="range"
            min={0}
            max={duration || 1}
            step="any"
            value={Math.min(position, duration)}
            disabled={!duration}
            aria-label="Voice note position"
            aria-valuetext={
              formatAudioTime(position) +
              (duration ? " of " + formatAudioTime(duration) : "")
            }
            onChange={(event) => {
              const seconds = Number(event.target.value);
              if (audio.current) audio.current.currentTime = seconds;
              setPosition(seconds);
            }}
          />
        </div>
        <p className="pulse-voice-time">
          {failed
            ? "Playback unavailable"
            : formatAudioTime(position) +
              (duration ? " / " + formatAudioTime(duration) : "")}
        </p>
      </div>
      <button
        type="button"
        className="pulse-audio-speed"
        onClick={changeSpeed}
        aria-label={"Playback speed " + rates[rateIndex] + " times"}
      >
        {rates[rateIndex]}×
      </button>
    </div>
  );
}
