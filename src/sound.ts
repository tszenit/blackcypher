// Lee un audio, calcula su onda y, si se pide, lo entrega invertido como WAV.
// Sin archivo entrega un murmullo provisorio, para que el caso se pueda recorrer.
export async function load(url: string | undefined, reversed: boolean) {
  const [data, rate] = url ? await decode(url) : [murmur(), 11025];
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
    url: url && !reversed ? url : URL.createObjectURL(wav(data, rate)),
    peaks: peaks.map((p) => p / loudest),
  };
}
export async function buffer(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw Error("Audio no disponible.");
  return new OfflineAudioContext(1, 1, 44100).decodeAudioData(
    await res.arrayBuffer(),
  );
}
async function decode(url: string): Promise<[Float32Array, number]> {
  const audio = await buffer(url);
  return [audio.getChannelData(0).slice(), audio.sampleRate];
}
// Siete segundos con el ritmo de una voz detrás de un muro: se nota el habla, no las palabras.
function murmur() {
  const data = new Float32Array(11025 * 7);
  let turn = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / 11025,
      word = Math.max(0, Math.sin(t * 11) * Math.sin(t * 2.3 + 0.6)),
      pitch = 118 + 26 * Math.sin(t * 1.9) + 14 * Math.sin(t * 7);
    turn += (2 * Math.PI * pitch) / 11025;
    data[i] =
      0.34 *
      word *
      (1 - t / 9) *
      (Math.sin(turn) + 0.45 * Math.sin(turn * 2) + 0.2 * Math.sin(turn * 3));
  }
  return data;
}
let speaker: AudioContext | undefined;
// Un solo altavoz para toda la app. En iPhone suena sin más toques si partió con uno,
// por eso se enciende en el clic que abre el caso.
export function output() {
  speaker ??= new AudioContext();
  // Con el teléfono en silencio, la narración se escucha igual que un video.
  const session = (navigator as { audioSession?: { type: string } })
    .audioSession;
  if (session) session.type = "playback";
  if (speaker.state === "suspended") void speaker.resume();
  return speaker;
}
// Lluvia continua hecha con ruido filtrado. Devuelve su volumen y cómo apagarla.
export function rain() {
  const out = output(),
    noise = out.createBuffer(1, out.sampleRate * 4, out.sampleRate),
    data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = out.createBufferSource(),
    filter = out.createBiquadFilter(),
    level = out.createGain();
  source.buffer = noise;
  source.loop = true;
  filter.type = "lowpass";
  level.gain.value = 0;
  source.connect(filter).connect(level).connect(out.destination);
  source.start();
  return {
    // Detrás de una ventana suena más baja y más grave.
    set(volume: number, tone: number) {
      level.gain.setTargetAtTime(volume, out.currentTime, 0.5);
      filter.frequency.setTargetAtTime(tone, out.currentTime, 0.5);
    },
    stop() {
      level.gain.setTargetAtTime(0, out.currentTime, 0.2);
      source.stop(out.currentTime + 1);
    },
  };
}
// Un golpe seco sobre madera.
export function knock(long: boolean) {
  const speaker = output();
  const now = speaker.currentTime,
    tone = speaker.createOscillator(),
    level = speaker.createGain();
  tone.frequency.setValueAtTime(long ? 150 : 210, now);
  tone.frequency.exponentialRampToValueAtTime(60, now + 0.12);
  level.gain.setValueAtTime(0.32, now);
  level.gain.exponentialRampToValueAtTime(0.001, now + (long ? 0.34 : 0.13));
  tone.connect(level).connect(speaker.destination);
  tone.start();
  tone.stop(now + 0.36);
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
