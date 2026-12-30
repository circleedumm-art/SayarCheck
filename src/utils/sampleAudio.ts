// Generates a tiny, valid PCM WAV data URL for Demo Mode Listening playback
// so sample Listening tests work immediately offline with scrubber & speed control.
export function createSampleListeningWavUrl(): string {
  const sampleRate = 8000;
  const durationSec = 4;
  const numSamples = sampleRate * durationSec;
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  // Soft two-part station announcement chime (C5 -> E5 -> G5, pause, G5 -> C6)
  const notes = [
    { start: 0.1, end: 0.45, freq: 523.25 },
    { start: 0.48, end: 0.83, freq: 659.25 },
    { start: 0.86, end: 1.4, freq: 783.99 },
    { start: 2.0, end: 2.4, freq: 783.99 },
    { start: 2.45, end: 3.1, freq: 1046.5 },
  ];

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    let sample = 0;
    for (const note of notes) {
      if (t >= note.start && t <= note.end) {
        const localT = t - note.start;
        const len = note.end - note.start;
        const env = Math.min(1, localT / 0.03) * Math.min(1, (len - localT) / 0.08);
        sample += Math.sin(2 * Math.PI * note.freq * t) * 0.25 * env;
      }
    }
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 32767, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  const b64 = typeof btoa === 'function' ? btoa(binary) : '';
  return `data:audio/wav;base64,${b64}`;
}
