import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "./ui/base";
import { pesos, useConfig, type Config } from "./service";

// Título y partículas de cada temporada. El nombre, el aviso y las fechas vienen del panel.
const seasons: Record<string, [title: string, mode: string]> = {
  "": ["Descifra el crimen corporativo", "dust"],
  "anio-nuevo": ["Nuevo año, nuevos secretos", "embers"],
  cyber: ["Brecha de seguridad", "cyber"],
  halloween: ["El archivo que nadie debió abrir", "fog"],
  navidad: ["Regala un misterio inolvidable", "bokeh"],
  "san-valentin": ["Una cita bajo sospecha", "aurora"],
  "fiestas-patrias": ["Conspiración en Santiago", "ribbons"],
};
const colors: Record<string, string[]> = {
  cyber: ["255,46,67"],
  fog: ["229,142,38"],
  aurora: ["226,168,168", "142,22,43"],
  ribbons: ["30,58,122", "184,29,43", "212,175,106"],
};
function Particles({ mode }: { mode: string }) {
  const ref = useRef<HTMLCanvasElement>(null),
    reduce = useReducedMotion();
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d");
    if (reduce || !ctx) return;
    const fit = () => {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(canvas);
    const palette = colors[mode] ?? ["255,228,166"],
      fog = mode === "fog",
      cyber = mode === "cyber";
    const list = Array.from({ length: fog ? 14 : cyber ? 28 : 42 }, (_, i) => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: fog ? 40 + Math.random() * 70 : 1 + Math.random() * 2.8,
      vx: (Math.random() - 0.5) * (cyber ? 3.5 : 0.6),
      vy:
        mode === "embers"
          ? -0.6 - Math.random() * 1.4
          : mode === "bokeh"
            ? 0.4 + Math.random() * 0.9
            : (Math.random() - 0.5) * 0.5,
      a: 0.08 + Math.random() * 0.3,
      color: palette[i % palette.length],
    }));
    let id = 0;
    const wrap = (n: number, max: number) =>
      n < -80 ? max + 80 : n > max + 80 ? -80 : n;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of list) {
        p.x = wrap(p.x + p.vx, canvas.width);
        p.y = wrap(p.y + p.vy, canvas.height);
        ctx.fillStyle = `rgba(${p.color},${p.a})`;
        if (cyber) {
          ctx.fillRect(p.x, p.y, 38 + p.r * 16, 1.4);
          continue;
        }
        if (fog) {
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          g.addColorStop(0, `rgba(${p.color},${p.a * 0.3})`);
          g.addColorStop(1, "transparent");
          ctx.fillStyle = g;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, mode === "bokeh" ? p.r * 1.6 : p.r, 0, 7);
        ctx.fill();
      }
      id = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(id);
      watch.disconnect();
    };
  }, [mode, reduce]);
  return <canvas ref={ref} aria-hidden className="particles" />;
}
export function Frame({ children }: { children: ReactNode }) {
  const theme = useConfig((s) => s.config?.theme ?? "");
  return (
    <section className="conic">
      <div className="foil">
        <Particles mode={(seasons[theme] ?? seasons[""])[1]} />
        {children}
      </div>
    </section>
  );
}
type Promo = NonNullable<Config["promo"]>;
const offer = (p: Promo) =>
  p.type === "percent"
    ? p.value + "% OFF"
    : p.type === "amount"
      ? "−" + pesos(p.value)
      : p.type === "price"
        ? "A " + pesos(p.value)
        : "EDICIÓN ESPECIAL";
function Countdown({ promo }: { promo: Promo }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(0, Math.floor((promo.ends - now) / 1000));
  const parts: [number, string][] = [
    [Math.floor(left / 86400), "Días"],
    [Math.floor(left / 3600) % 24, "Hrs"],
    [Math.floor(left / 60) % 60, "Min"],
    [left % 60, "Seg"],
  ];
  return (
    <div className="countdown">
      <div className="row">
        <small>Termina en</small>
        <span className="tag gold-tag">{offer(promo)}</span>
      </div>
      <div className="clock" role="timer" aria-label="Tiempo restante">
        {parts.map(([n, unit]) => (
          <div key={unit}>
            <b key={n}>{String(n).padStart(2, "0")}</b>
            <small>{unit}</small>
          </div>
        ))}
      </div>
    </div>
  );
}
export function Hero() {
  const config = useConfig((s) => s.config);
  const promo = config?.promo;
  return (
    <Frame>
      <div className="hero">
        <div className="stack">
          <div className="flex flex-wrap gap-2">
            <span className="tag red-tag">● Operación activa</span>
            <span className="tag">{promo?.name || "Acceso clasificado"}</span>
          </div>
          <h1>{(seasons[config?.theme ?? ""] ?? seasons[""])[0]}</h1>
          <p>
            {config?.banner ||
              "Expedientes sellados, evidencia digital y una interfaz forense para investigar desde Chile."}
          </p>
          <Button
            className="primary self-start"
            onClick={() =>
              document
                .querySelector(".products")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            Elegir expediente
            <ArrowRight size={18} />
          </Button>
        </div>
        {promo && <Countdown promo={promo} />}
      </div>
    </Frame>
  );
}
// El precio corre hasta el nuevo valor cuando cambia el formato o la promoción.
export function Money({ value }: { value: number }) {
  const ref = useRef<HTMLElement>(null),
    last = useRef(value),
    reduce = useReducedMotion();
  useEffect(() => {
    const from = last.current;
    last.current = value;
    if (reduce || from === value) return;
    const run = animate(from, value, {
      duration: 0.42,
      onUpdate: (n) => {
        if (ref.current) ref.current.textContent = pesos(Math.round(n));
      },
    });
    return () => run.stop();
  }, [value, reduce]);
  return (
    <b ref={ref} className="money metal">
      {pesos(value)}
    </b>
  );
}
