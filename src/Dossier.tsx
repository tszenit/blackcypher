import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  ChevronLeft,
  FileText,
  LockKeyhole,
  MonitorSmartphone,
  NotebookPen,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Scale,
  Users,
} from "lucide-react";
import { BlackCypherLogo, Button, Change, Modal } from "./ui/base";
import { useCase, useNav } from "./nav";
import { label } from "./data/caseSchema";
import type {
  Block,
  Dossier as Data,
  Ending,
  External,
  Media,
  Plan,
} from "./data/caseSchema";
import { updateCase } from "./store";
import { message, request } from "./service";
import { printPage } from "./print";
import { load } from "./sound";
import { Team } from "./Social";
import "./styles/dossier.css";

type Item = Data["items"][number];
function useDossier() {
  const all = useCase();
  const { id } = all.c;
  const send = async (action: "unlock" | "restart", data: object = {}) => {
    const next = await request<{ dossier: Data }>(action, { id, ...data });
    updateCase(id, next);
    return next.dossier;
  };
  return { ...all, d: all.c.dossier!, send };
}
function useFile(media?: Media) {
  const { c } = useCase();
  return media && c.files?.[media.slot];
}
function Soon({ media }: { media: Media }) {
  const text = {
    audio: "Pronto subiremos este audio.",
    image: "Pronto subiremos esta imagen.",
    video: "Pronto subiremos esta grabación.",
  }[media.kind];
  return <p className="soon">{text}</p>;
}

// ---------- Cómic de apertura
function Rain() {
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
    const drops = Array.from({ length: 90 }, () => ({
      x: Math.random(),
      y: Math.random(),
      size: 10 + Math.random() * 18,
      speed: 0.008 + Math.random() * 0.01,
      alpha: 0.06 + Math.random() * 0.2,
    }));
    let id = 0;
    const draw = () => {
      const { width: w, height: h } = canvas;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "#b9d8f5";
      for (const p of drops) {
        p.y = p.y > 1 ? -0.05 : p.y + p.speed;
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.moveTo(p.x * w, p.y * h);
        ctx.lineTo(p.x * w - p.size * 0.22, p.y * h + p.size);
        ctx.stroke();
      }
      id = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(id);
      watch.disconnect();
    };
  }, [reduce]);
  return <canvas ref={ref} aria-hidden className="drizzle" />;
}
function Picture({ media, className }: { media: Media; className?: string }) {
  const file = useFile(media);
  return file ? (
    <img className={className} src={file.url} alt={media.label} />
  ) : (
    <Soon media={media} />
  );
}
function Intro() {
  const { d, c, find } = useDossier();
  const [index, set] = useState(0);
  const scenes = d.intro!,
    scene = scenes[index],
    last = index === scenes.length - 1;
  const next = () => (last ? find("intro") : set(index + 1));
  return (
    <div className="comic">
      <Rain />
      <div className="comic-page">
        <div className="line">
          <span>{c.title}</span>
          <Button className="quiet" onClick={() => find("intro")}>
            Omitir
          </Button>
        </div>
        <div className="panel-art" onClick={next}>
          {/* Todas las viñetas quedan cargadas para que el corte sea limpio. */}
          {scenes.map((s, i) => (
            <div
              key={s.media.slot}
              data-on={i === index}
              aria-hidden={i !== index}
            >
              <Picture media={s.media} />
            </div>
          ))}
        </div>
        <div className="caption" aria-live="polite">
          <Change id={String(index)}>
            <p className="serif">{scene.text}</p>
            <small>{scene.when}</small>
          </Change>
        </div>
        <div className="line">
          <span
            className="strokes"
            aria-label={`Viñeta ${index + 1} de ${scenes.length}`}
            role="img"
          >
            {scenes.map((s, i) => (
              <i key={s.media.slot} data-on={i === index} />
            ))}
          </span>
          <Button className="primary" autoFocus onClick={next}>
            {last ? "Abrir el expediente" : "Continuar"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ---------- Contenido de los documentos
function Sound({
  media,
  reversed = false,
}: {
  media: Media;
  reversed?: boolean;
}) {
  const file = useFile(media);
  const audio = useRef<HTMLAudioElement>(null);
  const [track, set] = useState<{ url: string; peaks: number[] }>(),
    [failed, fail] = useState(false),
    [playing, play] = useState(false),
    [at, move] = useState(0);
  const url = file?.url;
  useEffect(() => {
    if (!url) return;
    let made = "",
      gone = false;
    set(undefined);
    fail(false);
    play(false);
    move(0);
    load(url, reversed).then(
      (x) => {
        if (reversed) made = x.url;
        if (gone) URL.revokeObjectURL(made);
        else set(x);
      },
      () => gone || fail(true),
    );
    return () => {
      gone = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [url, reversed]);
  if (!file) return <Soon media={media} />;
  if (failed)
    return (
      <p role="alert">No pudimos abrir este audio. Vuelve a entrar al caso.</p>
    );
  const total = audio.current?.duration || 0;
  const clock = (n: number) =>
    Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
  return (
    <div className="sound">
      <Button
        className="play"
        disabled={!track}
        aria-label={(playing ? "Pausar " : "Reproducir ") + media.label}
        onClick={() => {
          const a = audio.current!;
          if (playing) a.pause();
          else a.play().catch(() => fail(true));
        }}
      >
        {playing ? <Pause /> : <Play />}
      </Button>
      <div className="wave">
        {(track?.peaks ?? Array<number>(72).fill(0.08)).map((p, i, all) => (
          <i
            key={i}
            data-on={total > 0 && i / all.length < at / total}
            style={{ height: Math.max(6, p * 100) + "%" }}
          />
        ))}
        <input
          type="range"
          aria-label="Posición del audio"
          min={0}
          max={total || 1}
          step="any"
          value={at}
          onChange={(e) => {
            audio.current!.currentTime = Number(e.target.value);
            move(Number(e.target.value));
          }}
        />
      </div>
      <time>{clock(at)}</time>
      <audio
        ref={audio}
        src={track?.url}
        onPlay={() => play(true)}
        onPause={() => play(false)}
        onEnded={() => play(false)}
        onTimeUpdate={(e) => move(e.currentTarget.currentTime)}
      />
    </div>
  );
}
function Table({ block }: { block: Extract<Block, { type: "table" }> }) {
  const [query, set] = useState("");
  const plain = (s: string) =>
    s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const rows = block.rows.filter((r) =>
    plain(r.join(" ")).includes(plain(query.trim())),
  );
  return (
    <div className="records">
      {block.search && (
        <input
          type="search"
          aria-label={block.search}
          placeholder={block.search}
          value={query}
          onChange={(e) => set(e.target.value)}
        />
      )}
      <table>
        <thead>
          <tr>
            {block.columns.map((x) => (
              <th key={x}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((x, j) => (
                <td key={j}>{x}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>No hay registros con ese dato.</p>}
    </div>
  );
}
function Floor({ plan, paper }: { plan: Plan; paper?: boolean }) {
  const [index, pick] = useState(-1);
  const zone = plan.zones[index];
  return (
    <div className="floor">
      <svg
        viewBox={`0 0 ${plan.width} ${plan.height}`}
        role="group"
        aria-label="Plano"
      >
        <path className="details" d={plan.details} />
        <path className="walls" d={plan.walls} />
        <path className="accents" d={plan.accents} />
        {plan.zones.map((z, i) => (
          <g key={z.name} data-on={i === index} onClick={() => pick(i)}>
            <rect x={z.x} y={z.y} width={z.w} height={z.h} />
            <text className="number" x={z.x + z.w / 2} y={z.y + z.h / 2}>
              {i + 1}
            </text>
          </g>
        ))}
      </svg>
      <ol className="zones">
        {plan.zones.map((z, i) => (
          <li key={z.name}>
            {paper ? (
              <p>
                <b>{z.name}.</b> {z.text}
              </p>
            ) : (
              <button
                type="button"
                aria-pressed={i === index}
                onClick={() => pick(i)}
              >
                {z.name}
              </button>
            )}
          </li>
        ))}
      </ol>
      {!paper && (
        <p className="zone" aria-live="polite">
          {zone ? (
            <>
              <b>{zone.name}.</b> {zone.text}
            </>
          ) : (
            "Toca un recinto para revisar sus accesos."
          )}
        </p>
      )}
    </div>
  );
}
function Blocks({ blocks, paper }: { blocks: Block[]; paper?: boolean }) {
  return blocks.map((b, i) => {
    switch (b.type) {
      case "text":
        return <p key={i}>{b.text}</p>;
      case "facts":
        return (
          <dl key={i}>
            {b.items.map((x) => (
              <div key={x.name}>
                <dt>{x.name}</dt>
                <dd>{x.text}</dd>
              </div>
            ))}
          </dl>
        );
      case "table":
        return (
          <Table key={i} block={paper ? { ...b, search: undefined } : b} />
        );
      case "mail":
        return (
          <article key={i} className="mail">
            <h3>{b.subject}</h3>
            <small>
              {b.from}
              <span>{b.date}</span>
            </small>
            <p>{b.text}</p>
          </article>
        );
      case "chat":
        return (
          <ul key={i} className="chat">
            {b.messages.map((m, j) => (
              <li key={j} data-alert={m.alert}>
                <small>{m.from}</small>
                {m.text}
              </li>
            ))}
          </ul>
        );
      case "verse":
        return (
          <blockquote key={i}>
            <p className="serif">{b.text}</p>
            {b.note && <footer>{b.note}</footer>}
          </blockquote>
        );
      case "media":
        // En papel no hay nada que reproducir.
        return paper ? null : (
          <div key={i} className="medium">
            {b.media.kind === "audio" ? (
              <Sound media={b.media} />
            ) : b.media.kind === "video" ? (
              <Camera name={b.media.label} media={b.media} />
            ) : (
              <Picture media={b.media} />
            )}
            {b.transcript && (
              <details>
                <summary>Leer la transcripción</summary>
                <p>{b.transcript}</p>
              </details>
            )}
          </div>
        );
      case "plan":
        return <Floor key={i} plan={b} paper={paper} />;
    }
  });
}

// ---------- Papeles del sobre, antes de abrir el caso
function Sheets({ items }: { items: Item[] }) {
  const { c } = useCase();
  return (
    <div className="sheets">
      {items.map((x) => (
        <article className="paper sheet" key={x.id}>
          <div className="line">
            <b>Black Cypher</b>
            <span>{label(c)}</span>
          </div>
          <h2 className="serif">{x.title}</h2>
          <Blocks blocks={x.blocks} paper />
        </article>
      ))}
    </div>
  );
}
function Papers() {
  const { d, c, r, enter, go } = useDossier();
  const [open, show] = useState<Item[]>();
  const papers = d.items.filter((x) => x.print);
  return (
    <div className="papers">
      <Button className="quiet" onClick={() => go("Mis Casos")}>
        <ChevronLeft size={18} />
        Mis casos
      </Button>
      <div className="papers-head">
        <h1 className="serif">{c.title}</h1>
        <p>{c.summary}</p>
        <Button className="primary" onClick={enter}>
          {r.started ? "Volver al caso" : "Abrir el caso"}
        </Button>
      </div>
      <div className="papers-list">
        <div className="line">
          <h2>Los papeles del sobre</h2>
          <Button onClick={() => show(papers)}>
            <Printer size={17} />
            Imprimir todos
          </Button>
        </div>
        <p>
          Son los mismos que llegan a tu casa. Puedes leerlos aquí, imprimirlos
          o guardarlos en PDF. También estarán dentro del caso.
        </p>
        <ul>
          {papers.map((x) => (
            <li key={x.id}>
              <button type="button" onClick={() => show([x])}>
                <FileText size={19} />
                <span>
                  {x.title}
                  <small>{x.about}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {open && (
        <Modal
          title={open.length > 1 ? "Todos los papeles" : open[0].title}
          close={() => show(undefined)}
        >
          <Button className="primary print" onClick={printPage}>
            <Printer size={17} />
            Imprimir o guardar en PDF
          </Button>
          <Sheets items={open} />
          {/* Las ventanas no se imprimen por páginas: el papel usa esta copia, invisible en pantalla. */}
          {createPortal(
            <div className="expediente printout" aria-hidden>
              <Sheets items={open} />
            </div>,
            document.body,
          )}
        </Modal>
      )}
    </div>
  );
}

// ---------- Sistemas externos
function Camera({
  name,
  media,
  help,
}: {
  name: string;
  media: Media;
  help?: string;
}) {
  const file = useFile(media);
  const video = useRef<HTMLVideoElement>(null);
  const [zoom, scale] = useState(false),
    [turned, turn] = useState(false),
    [slow, speed] = useState(false),
    [paused, stop] = useState(false),
    [muted, mute] = useState(true);
  const still = file?.type.startsWith("image/");
  const style = {
    transform: `rotate(${turned ? 180 : 0}deg) scale(${zoom ? 2.5 : 1})`,
  };
  const toggle = (on: boolean, text: string, act: () => void) => (
    <Button aria-pressed={on} onClick={act}>
      {text}
    </Button>
  );
  return (
    <figure className="camera">
      <figcaption>
        {name}
        <span className="rec">REC</span>
      </figcaption>
      <div className="lens">
        {!file ? (
          <Soon media={media} />
        ) : still ? (
          <img src={file.url} alt={media.label} style={style} />
        ) : (
          <video
            ref={video}
            src={file.url}
            aria-label={media.label}
            style={style}
            autoPlay
            loop
            playsInline
            muted={muted}
          />
        )}
      </div>
      <div className="choices" hidden={!file}>
        {!still && (
          <>
            {toggle(paused, paused ? "Seguir" : "Pausar", () => {
              if (paused) void video.current?.play();
              else video.current?.pause();
              stop(!paused);
            })}
            {toggle(slow, "0,5×", () => {
              if (video.current) video.current.playbackRate = slow ? 1 : 0.5;
              speed(!slow);
            })}
            {toggle(!muted, "Sonido", () => mute(!muted))}
          </>
        )}
        {toggle(zoom, "Zoom 2,5×", () => scale(!zoom))}
        {toggle(turned, "Girar 180°", () => turn(!turned))}
      </div>
      {help && (
        <details>
          <summary>Tabla de referencia</summary>
          <p className="font-mono whitespace-pre-wrap">{help}</p>
        </details>
      )}
    </figure>
  );
}
function Key({
  gate,
  text,
  field,
  button,
  digits,
  done,
}: {
  gate: string;
  text: string;
  field: string;
  button: string;
  digits?: number;
  done: (d: Data) => void;
}) {
  const { send } = useDossier();
  const [error, warn] = useState(""),
    [busy, wait] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const value = new FormData(e.currentTarget).get("value");
    wait(true);
    warn("");
    try {
      done(await send("unlock", { gate, value }));
    } catch (err) {
      warn(message(err));
      wait(false);
    }
  }
  return (
    <form className={"key" + (digits ? " pin-entry" : "")} onSubmit={submit}>
      {digits && <LockKeyhole size={34} aria-hidden />}
      <p>{text}</p>
      <label>
        {field}
        <input
          name="value"
          required
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={digits ?? 200}
          inputMode={digits ? "numeric" : undefined}
          pattern={digits ? `[0-9]{${digits}}` : undefined}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <Button type="submit" className="primary" disabled={busy}>
        {button}
      </Button>
    </form>
  );
}
function Desktop({
  system,
  done,
}: {
  system: External;
  done: (d: Data) => void;
}) {
  const { apps = [], dispatch } = system.content!;
  const [name, open] = useState(apps[0]?.name ?? dispatch?.name);
  const app = apps.find((x) => x.name === name);
  return (
    <div className="desktop">
      <div className="icons">
        {[...apps.map((x) => x.name), dispatch?.name]
          .filter((x) => x !== undefined)
          .map((x) => (
            <Button key={x} aria-pressed={x === name} onClick={() => open(x)}>
              {x}
            </Button>
          ))}
      </div>
      <section className="window" aria-label={name}>
        <h3>{name}</h3>
        <div className="reading">
          {app ? (
            <Blocks key={name} blocks={app.blocks} />
          ) : (
            dispatch && (
              <Key
                gate="despacho"
                text={dispatch.text}
                field={dispatch.label}
                button={dispatch.button}
                done={done}
              />
            )
          )}
        </div>
      </section>
    </div>
  );
}
function Systems({
  back,
  finish,
}: {
  back: () => void;
  finish: (e: Ending) => void;
}) {
  const { d } = useDossier();
  const [id, open] = useState(d.systems[0].id),
    [reverse, invert] = useState(false);
  const system = d.systems.find((s) => s.id === id) ?? d.systems[0];
  const { audio, cameras, apps } = system.content ?? {};
  const next = d.systems[d.systems.indexOf(system) + 1];
  const reached = (fresh: Data) => {
    const ending = fresh.endings.at(-1);
    if (ending && fresh.endings.length > d.endings.length) finish(ending);
  };
  return (
    <div className="systems">
      <Button className="quiet" onClick={back}>
        <ChevronLeft size={18} />
        Expediente
      </Button>
      <h1>Sistemas externos</h1>
      <div className="system-tabs">
        {d.systems.map((s) => (
          <Button
            key={s.id}
            aria-pressed={s === system}
            onClick={() => open(s.id)}
          >
            {s.title}
          </Button>
        ))}
      </div>
      {!system.content ? (
        <Key
          key={system.id}
          gate={system.id}
          text={system.text}
          field={system.label}
          button={system.button}
          digits={system.digits}
          done={reached}
        />
      ) : (
        <>
          {audio && (
            <div className="reading">
              <h2>{audio.media.label}</h2>
              <Sound media={audio.media} reversed={!reverse} />
              <div className="choices">
                <Button aria-pressed={!reverse} onClick={() => invert(false)}>
                  Normal 1×
                </Button>
                <Button aria-pressed={reverse} onClick={() => invert(true)}>
                  Reversa −1×
                </Button>
              </div>
              <p className={reverse ? "heard" : ""} aria-live="polite">
                {reverse ? audio.reverse : audio.normal}
              </p>
            </div>
          )}
          {cameras && (
            <div className="cameras">
              {cameras.map((x) => (
                <Camera key={x.name} {...x} />
              ))}
            </div>
          )}
          {(apps || system.content.dispatch) && (
            <Desktop key={system.id} system={system} done={reached} />
          )}
          {next && (
            <Button className="onward" onClick={() => open(next.id)}>
              Ir a {next.title}
            </Button>
          )}
        </>
      )}
    </div>
  );
}

// ---------- Finales
function Final({
  ending,
  close,
  children,
}: {
  ending: Ending;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    reduce = useReducedMotion();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    // El foco automático bajaría hasta el botón y se perdería el comienzo.
    dialog.focus();
    dialog.scrollTop = 0;
    return () => dialog.close();
  }, []);
  const pace = reduce ? 0 : 1.4;
  const shown = (i: number) => ({
    initial: reduce ? false : { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: 0.9 + i * pace, duration: 0.9 },
  });
  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      className={"final " + ending.tone}
      aria-label={ending.label}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div>
        <p className="status">{ending.status}</p>
        {ending.lines.map((x, i) => (
          <motion.p key={i} className="serif" {...shown(i)}>
            {x}
          </motion.p>
        ))}
        {ending.note && (
          <motion.p {...shown(ending.lines.length)}>{ending.note}</motion.p>
        )}
        <motion.div className="line" {...shown(ending.lines.length + 1)}>
          <b>{ending.label}</b>
          <span className="choices">{children}</span>
        </motion.div>
      </div>
    </dialog>
  );
}

// ---------- Escritorio del investigador
function Person({
  s,
}: {
  s: ReturnType<typeof useDossier>["c"]["suspects"][number];
}) {
  const file = useFile(s.media);
  return (
    <details className="person-card">
      <summary>
        {file ? (
          <img src={file.url} alt="" />
        ) : (
          <span aria-hidden>
            {s.name
              .split(" ")
              .map((x) => x[0])
              .slice(0, 2)
              .join("")}
          </span>
        )}
        <b>
          {s.name}
          <small>{s.role}</small>
        </b>
      </summary>
      <p>{s.story}</p>
    </details>
  );
}
type View = "list" | "doc" | "people" | "systems";
function Desk() {
  const { d, c, r, find, patch, go, send } = useDossier();
  const [view, look] = useState<View>("list"),
    [id, read] = useState(d.items[0].id),
    [sheet, open] = useState<"notes" | "report" | "restart" | "">(""),
    [ending, finish] = useState<Ending>(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const item = d.items.find((x) => x.id === id) ?? d.items[0];
  const place = d.items.indexOf(item);
  const top = useRef<HTMLDivElement>(null);
  const show = (v: View) => {
    look(v);
    window.scrollTo(0, 0);
  };
  const choose = (x: Item) => {
    read(x.id);
    find("doc:" + x.id);
    show("doc");
    top.current?.focus({ preventScroll: true });
  };
  const close = () => {
    open("");
    warn("");
  };
  const reached = (e: Ending) => {
    close();
    if (e.tone === "truth") patch({ solved: true });
    finish(e);
  };
  async function run(work: () => Promise<void>) {
    if (busy) return;
    wait(true);
    warn("");
    try {
      await work();
    } catch (err) {
      warn(message(err));
    } finally {
      wait(false);
    }
  }
  const restart = () =>
    run(async () => {
      await send("restart");
      patch({ found: [], notes: "", solved: false });
    });
  const lastEnding = d.endings.at(-1);
  const phone: [View, string, typeof Users][] = [
    ["list", "Expediente", FileText],
    ["people", "Implicados", Users],
  ];
  // En el teléfono los sistemas van en la barra de abajo, donde hay espacio para el nombre.
  if (d.systems.length)
    phone.push(["systems", "Sistemas externos", MonitorSmartphone]);
  return (
    <>
      <div className="top" role="banner">
        <Button
          className="quiet"
          aria-label="Volver a mis casos"
          onClick={() => go("Mis Casos")}
        >
          <ChevronLeft size={20} />
        </Button>
        <BlackCypherLogo size={30} />
        <strong>{c.title}</strong>
        {lastEnding && (
          <Button className="quiet reached" onClick={() => finish(lastEnding)}>
            {lastEnding.label}
          </Button>
        )}
        <span className="tools">
          {d.systems.length > 0 && (
            <Button
              className="quiet not-phone"
              aria-pressed={view === "systems"}
              onClick={() => show("systems")}
            >
              <MonitorSmartphone size={18} />
              <span>Sistemas externos</span>
            </Button>
          )}
          <Button className="quiet" onClick={() => open("notes")}>
            <NotebookPen size={18} />
            <span>Notas</span>
          </Button>
          <Button className="quiet" onClick={() => open("restart")}>
            <RotateCcw size={18} />
            <span>Reiniciar caso</span>
          </Button>
        </span>
      </div>
      {view === "systems" && d.systems.length ? (
        <Systems back={() => show("list")} finish={reached} />
      ) : (
        <div className="desk" data-view={view}>
          <section className="files" aria-labelledby="files">
            <h2 id="files">Expediente</h2>
            <ul>
              {d.items.map((x) => (
                <li key={x.id}>
                  <button
                    type="button"
                    aria-current={x === item || undefined}
                    data-new={!r.found.includes("doc:" + x.id)}
                    onClick={() => choose(x)}
                  >
                    {x.title}
                    <small>{x.about}</small>
                  </button>
                </li>
              ))}
            </ul>
            <Button className="quiet" onClick={() => go("Respaldo PDF")}>
              <Printer size={17} />
              Imprimir los papeles
            </Button>
          </section>
          <section
            className="sheet-view"
            ref={top}
            tabIndex={-1}
            aria-label={item.title}
          >
            <Button className="quiet only-phone" onClick={() => show("list")}>
              <ChevronLeft size={18} />
              Expediente
            </Button>
            <Change id={item.id}>
              <h1 className="serif">{item.title}</h1>
              <small>{item.about}</small>
              <div className="reading">
                <Blocks blocks={item.blocks} />
              </div>
            </Change>
            {d.items[place + 1] && (
              <Button
                className="onward"
                onClick={() => choose(d.items[place + 1])}
              >
                Siguiente: {d.items[place + 1].title}
              </Button>
            )}
          </section>
          <section className="people-view" aria-labelledby="people">
            <h2 id="people">Implicados</h2>
            {c.suspects.map((s) => (
              <Person key={s.name} s={s} />
            ))}
            <Button className="primary" onClick={() => open("report")}>
              Emitir informe final
            </Button>
          </section>
        </div>
      )}
      <div
        className="phone-bar"
        role="navigation"
        aria-label="Secciones del caso"
      >
        {phone.map(([v, text, Icon]) => (
          <button
            type="button"
            key={v}
            aria-current={
              view === v || (v === "list" && view === "doc") || undefined
            }
            onClick={() => show(v)}
          >
            <Icon size={20} />
            {text}
          </button>
        ))}
        <button type="button" onClick={() => open("report")}>
          <Scale size={20} />
          Informe final
        </button>
      </div>
      {sheet === "notes" && (
        <Modal title="Notas" close={close}>
          <textarea
            aria-label="Mis notas"
            rows={12}
            value={r.notes}
            placeholder="Horas, patentes, firmas, lo que no calza…"
            onChange={(e) => patch({ notes: e.target.value })}
          />
          {c.category === "Cooperativo" && <Team />}
        </Modal>
      )}
      {sheet === "report" && (
        <Modal title="Informe final" close={close}>
          <form
            className="report"
            onSubmit={(e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              if (!data.person) return warn("Elige a la persona responsable.");
              void run(async () => {
                const { endings } = await send("unlock", {
                  gate: "informe",
                  ...data,
                });
                reached(endings[0]);
              });
            }}
          >
            <p>{d.report.text}</p>
            <fieldset>
              <legend>Responsable</legend>
              {c.suspects.map((s) => (
                <label key={s.name}>
                  <input type="radio" name="person" value={s.name} />
                  <span>
                    {s.name}
                    <small>{s.role}</small>
                  </span>
                </label>
              ))}
            </fieldset>
            <label>
              {d.report.label}
              <input name="value" required maxLength={120} autoComplete="off" />
            </label>
            {error && <p role="alert">{error}</p>}
            <Button type="submit" className="primary" disabled={busy}>
              Transmitir informe
            </Button>
          </form>
        </Modal>
      )}
      {sheet === "restart" && (
        <Modal title="Reiniciar el caso" close={close}>
          <p>
            Vuelves al comienzo. Se borran tus notas y todo lo que abriste en
            este caso.
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="choices">
            <Button className="primary" disabled={busy} onClick={restart}>
              Reiniciar
            </Button>
            <Button onClick={close}>Seguir investigando</Button>
          </div>
        </Modal>
      )}
      {ending && (
        <Final ending={ending} close={() => finish(undefined)}>
          {ending.tone === "truth" && (
            <Button onClick={() => go("Mis Casos")}>Mis casos</Button>
          )}
          <Button
            className="primary"
            onClick={() => {
              finish(undefined);
              show("list");
            }}
          >
            Volver al expediente
          </Button>
        </Final>
      )}
    </>
  );
}
export function Dossier() {
  const { d, r } = useDossier();
  const page = useNav((s) => s.page);
  return (
    <main className="expediente">
      {page === "Respaldo PDF" ? (
        <Papers />
      ) : d.intro && !r.found.includes("intro") ? (
        <Intro />
      ) : (
        <Desk />
      )}
    </main>
  );
}
