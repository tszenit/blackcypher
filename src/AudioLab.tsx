import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Play,
  Pause,
  Repeat2,
  Upload,
  Volume2,
} from "lucide-react";
import { Button } from "./ui/base";
import { useCase } from "./nav";
import type { CaseSchema } from "./data/caseSchema";

function synth(ctx: AudioContext) {
  const sample = ctx.createBuffer(1, 8 * ctx.sampleRate, ctx.sampleRate);
  const data = sample.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const t = i / ctx.sampleRate;
    data[i] =
      0.24 *
        Math.sin(t * 2 * Math.PI * (240 + (Math.floor(t * 3) % 4) * 60)) *
        Math.sin(t * Math.PI * 3) ** 2 +
      0.012 * (Math.random() - 0.5);
  }
  return sample;
}
function flip(ctx: AudioContext, b: AudioBuffer) {
  const out = ctx.createBuffer(b.numberOfChannels, b.length, b.sampleRate);
  for (let i = 0; i < b.numberOfChannels; i++)
    out.getChannelData(i).set(b.getChannelData(i).slice().reverse());
  return out;
}
function draw(
  canvas: HTMLCanvasElement,
  buffer: AudioBuffer | undefined,
  position: number,
  reverse: boolean,
) {
  const ctx = canvas.getContext("2d")!;
  const { width: w, height: h } = canvas;
  const samples = buffer?.getChannelData(0);
  ctx.clearRect(0, 0, w, h);
  const n = 124;
  for (let i = 0; i < n; i++) {
    let peak = 0;
    if (samples) {
      const size = samples.length / n;
      for (
        let j = Math.floor(i * size);
        j < Math.min(samples.length, (i + 1) * size);
        j += Math.max(1, Math.floor(size / 150))
      )
        peak = Math.max(peak, Math.abs(samples[j]));
    } else peak = 0.06 + 0.65 * Math.sin(i * 0.231) ** 4;
    const height = Math.min(h * 0.86, peak * h + 4);
    ctx.fillStyle = reverse
      ? "#ff474c"
      : i / n < position
        ? "#f45951"
        : "#e8bc75";
    ctx.fillRect((i * w) / n, h / 2 - height / 2, 4, height);
  }
  ctx.fillStyle = "#ffe2a0";
  ctx.fillRect(position * (w - 2), 0, 2, h);
}
type Track = NonNullable<CaseSchema["tracks"]>[number] & { file?: File };
export function AudioLab() {
  const { c, find, r } = useCase();
  const [track, choose] = useState<Track>(c.tracks![0]),
    [playing, play] = useState(false),
    [rate, speed] = useState(1),
    [reverse, invert] = useState(false),
    [position, seek] = useState(0),
    [volume, adjust] = useState(0.8),
    [error, setError] = useState("");
  const ctx = useRef<AudioContext>(),
    cache = useRef<{ track: Track; buffer: AudioBuffer }>(),
    offset = useRef(0),
    wave = useRef<HTMLCanvasElement>(null),
    gain = useRef<GainNode>(),
    file = useRef<HTMLInputElement>(null);
  const clue = track.reverse;
  const complete = !!clue && r.found.includes("audio:" + track.name);
  function reset() {
    offset.current = 0;
    seek(0);
  }
  function start() {
    if (!ctx.current) {
      ctx.current = new AudioContext();
      gain.current = ctx.current.createGain();
      gain.current.connect(ctx.current.destination);
    }
    gain.current!.gain.value = volume;
    void ctx.current.resume();
    play(!playing);
  }
  useEffect(
    () => () => {
      void ctx.current?.close();
    },
    [],
  );
  useEffect(() => {
    let stopped = false,
      frame = 0,
      source: AudioBufferSourceNode | undefined;
    const context = ctx.current;
    const cached =
      cache.current?.track === track ? cache.current.buffer : undefined;
    draw(
      wave.current!,
      cached && context && reverse ? flip(context, cached) : cached,
      offset.current,
      reverse,
    );
    if (!context || !playing) return;
    async function run(context: AudioContext) {
      setError("");
      let buffer = cached;
      if (!buffer) {
        try {
          const raw = track.file
            ? await track.file.arrayBuffer()
            : track.src
              ? await (await fetch(track.src)).arrayBuffer()
              : null;
          buffer = raw ? await context.decodeAudioData(raw) : synth(context);
        } catch {
          if (stopped) return;
          if (track.file) {
            setError("Audio no compatible. Elige un WAV o MP3 válido.");
            play(false);
            return;
          }
          buffer = synth(context);
        }
        if (stopped) return;
        cache.current = { track, buffer };
      }
      const actual = reverse ? flip(context, buffer) : buffer;
      const begin = offset.current;
      const at = context.currentTime;
      source = context.createBufferSource();
      source.buffer = actual;
      source.playbackRate.value = rate;
      source.connect(gain.current!);
      source.onended = () => {
        if (stopped) return;
        if (reverse && clue) find("audio:" + track.name);
        play(false);
        reset();
      };
      source.start(0, actual.duration * begin);
      function update() {
        if (stopped) return;
        offset.current = Math.min(
          0.99999,
          begin + ((context.currentTime - at) * rate) / actual.duration,
        );
        seek(offset.current);
        draw(wave.current!, actual, offset.current, reverse);
        frame = requestAnimationFrame(update);
      }
      update();
    }
    void run(context);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      source?.stop();
      source?.disconnect();
    };
  }, [track, playing, rate, reverse]);
  function select(t: Track) {
    reset();
    play(false);
    choose(t);
    invert(false);
    setError("");
  }
  return (
    <div className="split">
      <div className="stack">
        <section className="card stack">
          <h2 className="accent">Mesa de audio</h2>
          <canvas
            aria-label="Onda del audio"
            ref={wave}
            width="1000"
            height="240"
          />
          <div className="flex flex-wrap gap-3 justify-center items-center">
            <Button
              className="gold rounded-full p-3"
              aria-label={playing ? "Pausar" : "Reproducir"}
              onClick={start}
            >
              {playing ? (
                <Pause size={20} />
              ) : (
                <Play size={20} fill="currentColor" />
              )}
            </Button>
            <Button
              aria-pressed={reverse}
              className={"rounded-full " + (reverse ? "primary" : "")}
              onClick={() => {
                reset();
                invert(!reverse);
              }}
            >
              <Repeat2 size={18} />
              Reversa -1x
            </Button>
            <select
              className="w-auto rounded-full gold"
              aria-label="Velocidad"
              value={rate}
              onChange={(e) => speed(Number(e.target.value))}
            >
              {[0.75, 1, 1.25].map((x) => (
                <option className="text-white" key={x} value={x}>
                  {x === 1 ? "1.0" : x}x
                </option>
              ))}
            </select>
            <Volume2 size={20} />
            <input
              aria-label="Volumen"
              className="w-24 p-0"
              type="range"
              step=".01"
              max="1"
              min="0"
              value={volume}
              onChange={(e) => {
                adjust(+e.target.value);
                if (gain.current) gain.current.gain.value = +e.target.value;
              }}
            />
          </div>
          <small className="text-center">
            {track.name} · {Math.floor(position * 100)}%
          </small>
          {error && <p role="alert">{error}</p>}
        </section>
        <section className="card stack grow">
          <h2 className="accent">Audios del caso</h2>
          {c.tracks!.map((t) => (
            <Button
              key={t.name}
              className={
                "justify-start font-normal " +
                (track === t ? (t.reverse ? "danger red" : "active") : "")
              }
              onClick={() => select(t)}
            >
              <AudioLines size={19} />
              {t.name}
              {t.reverse && (
                <span className="badge primary ml-auto">CORRUPTO</span>
              )}
            </Button>
          ))}
          <input
            type="file"
            hidden
            className="hidden"
            accept="audio/*"
            ref={file}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) select({ file: f, name: f.name });
              e.target.value = "";
            }}
          />
          <Button className="link" onClick={() => file.current?.click()}>
            <Upload size={16} />
            Cargar audio local
          </Button>
        </section>
      </div>
      <section className="card stack">
        <h2>Novedades y Transcripción</h2>
        <div className="card center">
          <div className="meter">
            {Array.from({ length: 30 }, (_, i) => (
              <i
                key={i}
                style={{
                  height:
                    12 +
                    Math.abs(
                      Math.sin(i * 0.21 + position * 19) *
                        Math.cos(i * 0.45 + position * 12),
                    ) *
                      85 +
                    "%",
                }}
              />
            ))}
          </div>
          <small>Análisis de voz</small>
        </div>
        {clue && complete ? (
          <>
            <b className="accent">Transcripción completa</b>
            <section className="card active stack">
              <h3 className="accent">Encontraste una pista</h3>
              <code>{clue}</code>
            </section>
          </>
        ) : clue && reverse ? (
          <code>
            {clue.slice(0, Math.ceil(position * clue.length)) ||
              "Reproduce la cinta hasta el final."}
          </code>
        ) : (
          <p>
            {track.file
              ? "Archivo local · Solo reproducción."
              : "Prueba la reversa en el audio corrupto para recuperar el mensaje."}
          </p>
        )}
      </section>
    </div>
  );
}
