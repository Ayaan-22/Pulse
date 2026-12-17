import type { CSSProperties } from "react";
import { VOICE_BARS } from "../../utils/voiceAudio";

const silence = Array<number>(VOICE_BARS).fill(0);

export default function VoiceWaveform({
  levels = silence,
  progress = 0,
}: {
  levels?: readonly number[];
  progress?: number;
}) {
  return (
    <span className="pulse-voice-wave" aria-hidden="true">
      {levels.map((level, index) => (
        <i
          key={index}
          style={
            {
              "--bar-height": Math.max(10, level * 100) + "%",
              "--bar-played":
                Math.max(0, Math.min(1, progress * levels.length - index)) *
                  100 +
                "%",
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}
