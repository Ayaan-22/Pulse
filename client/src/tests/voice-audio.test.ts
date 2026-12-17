import { describe, expect, it } from "vitest";
import {
  audioEnvelope,
  formatAudioTime,
  VOICE_BARS,
} from "../utils/voiceAudio";

describe("voice note waveforms", () => {
  it("derives different bar heights from quiet and loud parts of audio", () => {
    const channel = Float32Array.from({ length: VOICE_BARS * 8 }, (_, index) =>
      index < VOICE_BARS * 4 ? 0.125 : -0.5,
    );
    const bars = audioEnvelope([channel]);
    expect(bars).toHaveLength(VOICE_BARS);
    expect(bars.slice(0, VOICE_BARS / 2)).toEqual(
      Array(VOICE_BARS / 2).fill(0.25),
    );
    expect(bars.slice(VOICE_BARS / 2)).toEqual(Array(VOICE_BARS / 2).fill(1));
  });

  it("keeps silence flat and picks up sound from either channel", () => {
    const silence = new Float32Array(VOICE_BARS);
    const speech = new Float32Array(VOICE_BARS);
    speech[VOICE_BARS - 1] = 0.5;
    expect(audioEnvelope([silence])).toEqual(Array(VOICE_BARS).fill(0));
    expect(audioEnvelope([silence, speech]).at(-1)).toBe(1);
    expect(formatAudioTime(65.9)).toBe("1:05");
  });
});
