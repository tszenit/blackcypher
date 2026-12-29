// Cinemática de apertura: las viñetas se animan con cámara, capas y clima.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "framer-motion";
import { Pause, Play } from "lucide-react";
import { BlackCypherLogo, Button } from "./ui/base";
import type { Media, Panel } from "./data/caseSchema";
import { Picture, useDossier, useFile } from "./Pieces";
import { buffer, output, rain } from "./sound";

const vars = (x: Record<string, number | string>) => x as CSSProperties;
// Tiempo para mirar la viñeta y leer su texto sin apuro, entre 8 y 17 segundos.
const seconds = (x: Panel) =>
  Math.min(17, Math.max(8, 4 + x.text.split(/\s+/).length / 2.8));

function Rain({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null),
    reduce = useReducedMotion();
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d");
    if (reduce || paused || !ctx) return;
    const fit = () => {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(canvas);
    const drops = Array.from({ length: 110 }, () => ({
      x: Math.random() * 1.1,
      y: Math.random(),
      size: 10 + Math.random() * 22,
      speed: 0.6 + Math.random() * 0.8,
      alpha: 0.06 + Math.random() * 0.22,
    }));
    let id = 0,
      last = performance.now();
    const draw = (now: number) => {
      const { width: w, height: h } = canvas,
        step = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "#b9d8f5";
      for (const p of drops) {
        p.y = p.y > 1 ? -0.05 : p.y + p.speed * step;
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.moveTo(p.x * w - p.y * h * 0.22, p.y * h);
        ctx.lineTo(p.x * w - (p.y * h + p.size) * 0.22, p.y * h + p.size);
        ctx.stroke();
      }
      id = requestAnimationFrame(draw);
    };
    id = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(id);
      watch.disconnect();
    };
  }, [reduce, paused]);
  return <canvas ref={ref} aria-hidden className="drizzle" />;
}
function Layer({ media, to }: { media: Media; to: number[] }) {
  const file = useFile(media);
  return file ? (
    <img
      className="layer"
      src={file.url}
      alt=""
      style={vars({ "--dx": to[0] + "%", "--dy": to[1] + "%", "--ds": to[2] })}
    />
  ) : null;
}
function Shot({
  panel,
  time,
  paused,
}: {
  panel: Panel;
  time: number;
  paused: boolean;
}) {
  // Sin indicaciones, la cámara se acerca un poco al centro.
  const { from, to } = panel.shot ?? { from: [50, 50, 1], to: [50, 45, 1.12] };
  const mood = panel.mood ?? [];
  return (
    <div
      className="shot"
      style={vars({
        "--time": time + "s",
        "--x0": from[0] / 100,
        "--y0": from[1] / 100,
        "--z0": from[2],
        "--x1": to[0] / 100,
        "--y1": to[1] / 100,
        "--z1": to[2],
      })}
    >
      <div className="frame">
        <Picture media={panel.media} />
        {mood.includes("ventana") && <Rain paused={paused} />}
        {panel.layers?.map((x) => (
          <Layer key={x.media.slot} {...x} />
        ))}
      </div>
      {mood.includes("balizas") && <div className="sirens" />}
      {mood.includes("lluvia") && <Rain paused={paused} />}
      {mood.includes("relampago") && <div className="lightning" />}
    </div>
  );
}
type Cut = { at: number; run: number };
const title = 3400;
export function Cinema({ close, hold }: { close: () => void; hold: boolean }) {
  const { d, c } = useDossier();
  const panels = d.intro!;
  const [cuts, set] = useState<Cut[]>([{ at: -1, run: 0 }]);
  const [stopped, stop] = useState(false),
    [hidden, hide] = useState(document.hidden),
    paused = stopped || hold || hidden;
  const { at, run } = cuts.at(-1)!,
    panel = panels[at],
    last = at === panels.length - 1;
  const voices = useRef<(AudioBuffer | undefined)[]>([]),
    clock = useRef({ run: 0, spent: 0 }),
    storm = useRef<ReturnType<typeof rain>>();
  // Con narración, la viñeta dura lo que dura la voz y un respiro. Sin ella, lo que toma leerla.
  const length = (i: number) => {
    const voice = voices.current[i];
    return voice ? voice.duration + 0.7 : seconds(panels[i]);
  };
  const cut = (to: number) =>
    set((all) => [...all.slice(-1), { at: to, run: all.at(-1)!.run + 1 }]);
  useEffect(() => {
    let gone = false;
    storm.current = rain();
    // Imágenes y voces quedan cargadas durante el título para que nada se corte.
    for (const p of panels)
      for (const { media } of [p, ...(p.layers ?? [])]) {
        const file = c.files?.[media.slot];
        if (file) new Image().src = file.url;
      }
    const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
    const loaded = Promise.all(
      panels.map(async (p, i) => {
        const file = p.voice && c.files?.[p.voice.slot];
        // Si un audio falla, su viñeta sigue con el texto.
        if (file)
          voices.current[i] = await buffer(file.url).catch(() => undefined);
      }),
    );
    void Promise.all([Promise.race([loaded, wait(12000)]), wait(title)]).then(
      () => gone || cut(0),
    );
    const watch = () => hide(document.hidden);
    document.addEventListener("visibilitychange", watch);
    return () => {
      gone = true;
      storm.current?.stop();
      document.removeEventListener("visibilitychange", watch);
    };
  }, []);
  useEffect(() => {
    const mood = panel?.mood ?? [];
    if (paused) storm.current?.set(0, 900);
    else if (mood.includes("lluvia")) storm.current?.set(0.05, 2600);
    else storm.current?.set(0.03, 700);
  }, [run, paused]);
  // Un solo reloj mueve la voz y el paso a la viñeta siguiente, y recuerda dónde se pausó.
  useEffect(() => {
    if (at < 0 || paused) return;
    if (clock.current.run !== run) clock.current = { run, spent: 0 };
    const now = clock.current,
      started = performance.now(),
      voice = voices.current[at];
    let source: AudioBufferSourceNode | undefined;
    if (voice && now.spent < voice.duration) {
      const out = output();
      source = out.createBufferSource();
      source.buffer = voice;
      source.connect(out.destination);
      source.start(0, now.spent);
    }
    const id = setTimeout(
      () => (last ? close() : cut(at + 1)),
      Math.max(0, length(at) - now.spent) * 1000,
    );
    return () => {
      clearTimeout(id);
      source?.stop();
      now.spent += (performance.now() - started) / 1000;
    };
  }, [run, paused]);
  // Las palabras se reparten en el tiempo de la voz, como un subtítulo.
  const words = panel?.text.split(/\s+/) ?? [],
    voice = voices.current[at];
  return (
    <div className="cinema" data-paused={paused} onPointerDown={output}>
      <Button className="skip" onClick={close}>
        Omitir intro
      </Button>
      {!panel ? (
        <div className="opening">
          <BlackCypherLogo size={72} />
          <p className="kicker">Expediente {c.id}</p>
          <h1 className="serif">{c.title}</h1>
        </div>
      ) : (
        <>
          <div className="film">
            {cuts
              .filter((x) => x.at >= 0)
              .map((x) => (
                <Shot
                  key={x.run}
                  panel={panels[x.at]}
                  time={length(x.at)}
                  paused={paused || x.run !== run}
                />
              ))}
          </div>
          <div className="caption">
            <div className="kicker">
              <span>{panel.when}</span>
              <span>
                {String(at + 1).padStart(2, "0")} /{" "}
                {String(panels.length).padStart(2, "0")}
              </span>
            </div>
            <div
              aria-live="polite"
              className="telling"
              key={run}
              style={vars({
                "--step": voice
                  ? (voice.duration * 0.92) / words.length + "s"
                  : "0.09s",
              })}
            >
              <h1 className="serif">{panel.title ?? c.title}</h1>
              <p>
                {words.map((word, i) => (
                  <span key={i} style={vars({ "--n": i })}>
                    {word}{" "}
                  </span>
                ))}
              </p>
            </div>
            <div className="line">
              <span className="strokes" aria-hidden>
                {panels.map((x, i) => (
                  <i key={x.media.slot} data-past={i < at}>
                    {i === at && (
                      <b
                        key={run}
                        style={{ animationDuration: length(i) + "s" }}
                      />
                    )}
                  </i>
                ))}
              </span>
              <span className="choices">
                <Button disabled={!at} onClick={() => cut(at - 1)}>
                  Anterior
                </Button>
                <Button
                  aria-label={stopped ? "Reanudar" : "Pausar"}
                  onClick={() => stop(!stopped)}
                >
                  {stopped ? <Play size={17} /> : <Pause size={17} />}
                </Button>
                <Button
                  className="primary"
                  autoFocus
                  onClick={() => (last ? close() : cut(at + 1))}
                >
                  {last ? "Empezar a investigar" : "Siguiente"}
                </Button>
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
