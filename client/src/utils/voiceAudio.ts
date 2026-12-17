export const VOICE_BARS = 36;

export function formatAudioTime(seconds: number) {
  const rounded = Math.max(0, Math.floor(seconds));
  return Math.floor(rounded / 60) + ":" + String(rounded % 60).padStart(2, "0");
}

export function audioEnvelope(channels: readonly Float32Array[]) {
  const length = channels[0]?.length ?? 0;
  const levels = Array.from({ length: VOICE_BARS }, (_, index) => {
    const start = Math.floor((index * length) / VOICE_BARS);
    const end = Math.floor(((index + 1) * length) / VOICE_BARS);
    let energy = 0;
    let samples = 0;
    for (const channel of channels) {
      const step = Math.max(1, Math.floor((end - start) / 128));
      for (let offset = start; offset < end; offset += step) {
        energy += channel[offset] ** 2;
        samples++;
      }
    }
    return samples ? Math.sqrt(energy / samples) : 0;
  });
  const reference = Math.max(0.02, ...levels);
  return levels.map((level) => level / reference);
}

let decoder: OfflineAudioContext | undefined;

export async function decodeVoiceNote(blob: Blob) {
  decoder ??= new OfflineAudioContext(1, 1, 16000);
  const audio = await decoder.decodeAudioData(await blob.arrayBuffer());
  const channels = Array.from({ length: audio.numberOfChannels }, (_, index) =>
    audio.getChannelData(index),
  );
  return { levels: audioEnvelope(channels), duration: audio.duration };
}
