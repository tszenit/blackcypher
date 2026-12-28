// Lee un audio, calcula su onda y, si se pide, lo entrega invertido como WAV.
export async function load(url: string, reversed: boolean) {
  const res = await fetch(url);
  if (!res.ok) throw Error("Audio no disponible.");
  const audio = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(
    await res.arrayBuffer(),
  );
  const data = audio.getChannelData(0).slice();
  if (reversed) data.reverse();
  const size = Math.max(1, Math.floor(data.length / 72)),
    peaks = Array.from({ length: 72 }, (_, i) => {
      let top = 0;
      for (let j = i * size; j < (i + 1) * size; j += 16)
        top = Math.max(top, Math.abs(data[j] ?? 0));
      return top;
    }),
    loudest = Math.max(...peaks) || 1;
  return {
    url: reversed ? URL.createObjectURL(wav(data, audio.sampleRate)) : url,
    peaks: peaks.map((p) => p / loudest),
  };
}
function wav(data: Float32Array, rate: number) {
  const view = new DataView(new ArrayBuffer(44 + data.length * 2));
  const text = (at: number, s: string) =>
    [...s].forEach((x, i) => view.setUint8(at + i, x.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + data.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, data.length * 2, true);
  data.forEach((x, i) =>
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true),
  );
  return new Blob([view], { type: "audio/wav" });
}
