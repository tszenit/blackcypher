// Cinemática de apertura: las viñetas se animan con cámara, capas y clima.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "framer-motion";
import { Pause, Play } from "lucide-react";
import { BlackCypherLogo, Button } from "./ui/base";
import type { Media, Panel } from "./data/caseSchema";
import { Picture, useDossier, useFile } from "./Pieces";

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
function Shot({ panel, paused }: { panel: Panel; paused: boolean }) {
  // Sin indicaciones, la cámara se acerca un poco al centro.
  const { from, to } = panel.shot ?? { from: [50, 50, 1], to: [50, 45, 1.12] };
  const mood = panel.mood ?? [];
  return (
    <div
      className="shot"
      style={vars({
        "--time": seconds(panel) + "s",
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
export function Cinema({ close, hold }: { close: () => void; hold: boolean }) {
  const { d, c, r } = useDossier();
  const reduce = useReducedMotion();
  const panels = d.intro!;
  // La primera vez abre con el título; al repetirla parte en la primera viñeta.
  const [cuts, set] = useState<Cut[]>([
    { at: reduce || r.found.includes("intro") ? 0 : -1, run: 0 },
  ]);
  const [stopped, stop] = useState(false),
    paused = stopped || hold;
  const { at, run } = cuts.at(-1)!,
    panel = panels[at],
    last = at === panels.length - 1;
  const cut = (to: number) =>
    set((all) => [...all.slice(-1), { at: to, run: all.at(-1)!.run + 1 }]);
  useEffect(() => {
    // Todas las viñetas quedan cargadas para que el corte sea limpio.
    for (const p of panels)
      for (const { media } of [p, ...(p.layers ?? [])]) {
        const file = c.files?.[media.slot];
        if (file) new Image().src = file.url;
      }
  }, []);
  return (
    <div className="cinema" data-paused={paused}>
      <Button className="skip" onClick={close}>
        Omitir intro
      </Button>
      {!panel ? (
        <div
          className="opening"
          onAnimationEnd={(e) => e.target === e.currentTarget && cut(0)}
        >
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
            <div aria-live="polite" className="telling" key={run}>
              <h1 className="serif">{panel.title ?? c.title}</h1>
              <p>
                {panel.text.split(/\s+/).map((word, i) => (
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
                        style={{ animationDuration: seconds(x) + "s" }}
                        onAnimationEnd={() => last || cut(at + 1)}
                      />
                    )}
                  </i>
                ))}
              </span>
              <span className="choices">
                <Button disabled={!at} onClick={() => cut(at - 1)}>
                  Anterior
                </Button>
                {!reduce && (
                  <Button
                    aria-label={stopped ? "Reanudar" : "Pausar"}
                    onClick={() => stop(!stopped)}
                  >
                    {stopped ? <Play size={17} /> : <Pause size={17} />}
                  </Button>
                )}
                <Button
                  className="primary"
                  autoFocus
                  onClick={() => (last ? close() : cut(at + 1))}
                >
                  {last ? "Abrir expediente" : "Siguiente"}
                </Button>
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
