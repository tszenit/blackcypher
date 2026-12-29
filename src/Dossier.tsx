// Expediente continuo: papeles del sobre, cómic, mesa de trabajo, informe y finales.
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  Check,
  ChevronLeft,
  Clapperboard,
  Compass,
  FileText,
  MonitorSmartphone,
  Printer,
  RotateCcw,
  Save,
  Scale,
  Users,
  X,
} from "lucide-react";
import { Button, Change, Modal } from "./ui/base";
import { useCase, useNav } from "./nav";
import { label } from "./data/caseSchema";
import type { Dossier as Data, Ending, Hint } from "./data/caseSchema";
import { useStore, type RecordData } from "./store";
import { message, request } from "./service";
import { printPage } from "./print";
import { Blocks, digits, Morse, Picture, useDossier, useFile } from "./Pieces";
import { Station, Systems } from "./Station";
import { Team } from "./Social";
import "./styles/dossier.css";

type Item = Data["items"][number];

// ---------- Volver atrás sin salir del caso
let back = () => {};
// Cada pantalla decide qué hace el botón Atrás del teléfono, del navegador o de Windows.
function useBack(act: () => void) {
  useEffect(() => {
    back = act;
  });
}
function useHistory() {
  useEffect(() => {
    const hold = () => history.pushState({ case: true }, "");
    const pop = () => {
      hold();
      back();
    };
    hold();
    addEventListener("popstate", pop);
    return () => {
      removeEventListener("popstate", pop);
      history.back();
    };
  }, []);
}

// ---------- Guardado
type Progress = Pick<
  RecordData,
  "doc" | "solved" | "notes" | "status" | "found"
> & { hints: Hint[] };
const snapshot = (r: RecordData): Progress => ({
  doc: r.doc,
  solved: r.solved,
  notes: r.notes.slice(0, 20000),
  status: r.status,
  found: r.found,
  hints: r.hints ?? [],
});
// Todo queda de inmediato en el equipo; un segundo después de cada cambio va a la cuenta.
function useSaving() {
  const { c, r, patch } = useCase();
  const { id } = c,
    email = useStore((s) => s.current);
  const [state, set] = useState<"" | "saving" | "failed">("saving"),
    [round, again] = useState(0);
  const sent = useRef(""),
    busy = useRef(false),
    write = useRef(patch);
  write.current = patch;
  const text = JSON.stringify(snapshot(r));
  const save = useCallback(async () => {
    const live = () => useStore.getState().accounts[email]?.cases[id];
    const now = live();
    if (busy.current || !now) return false;
    busy.current = true;
    set("saving");
    const data = snapshot(now);
    try {
      const next = await request<{
        saved: number;
        merged: boolean;
        data: Progress;
      }>("save", { id, base: now.saved, data });
      const still = live();
      if (!still) return false;
      const same = JSON.stringify(snapshot(still)) === JSON.stringify(data);
      // Si llegó avance de otro equipo mientras se escribía, el próximo guardado lo une.
      if (!next.merged) write.current({ saved: next.saved });
      else if (same) write.current({ ...next.data, saved: next.saved });
      sent.current = JSON.stringify(next.merged && same ? next.data : data);
      set("");
      return true;
    } catch {
      set("failed");
      return false;
    } finally {
      busy.current = false;
      again((n) => n + 1);
    }
  }, [id, email]);
  // Al entrar se trae lo que haya en la cuenta.
  useEffect(() => void save(), [save]);
  useEffect(() => {
    if (busy.current || text === sent.current) return;
    const wait = setTimeout(save, state === "failed" ? 8000 : 1000);
    return () => clearTimeout(wait);
  }, [text, round, state, save]);
  const pending = text !== sent.current;
  const flush = useRef(() => {});
  flush.current = () => pending && void save();
  useEffect(() => {
    const leave = () => document.hidden && flush.current();
    document.addEventListener("visibilitychange", leave);
    return () => {
      document.removeEventListener("visibilitychange", leave);
      flush.current();
    };
  }, []);
  const hour = new Date(r.saved ?? 0).toLocaleTimeString("es-CL", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return {
    save,
    failed: state === "failed",
    note:
      state === "failed"
        ? "Sin conexión. Guardado en este equipo"
        : state === "saving" || pending || !r.saved
          ? "Guardando…"
          : "Guardado a las " + hour,
  };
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
function Intro({ close }: { close: () => void }) {
  const { d, c } = useDossier();
  const [index, set] = useState(0);
  const scenes = d.intro!,
    scene = scenes[index],
    last = index === scenes.length - 1;
  return (
    <div className="comic">
      <Rain />
      <div className="comic-page">
        <div className="panel-art">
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
        <div className="caption">
          <div className="kicker">
            <span>{scene.when}</span>
            <span>
              {String(index + 1).padStart(2, "0")} /{" "}
              {String(scenes.length).padStart(2, "0")}
            </span>
          </div>
          <div aria-live="polite">
            <Change id={String(index)}>
              <h1 className="serif">{scene.title ?? c.title}</h1>
              <p>{scene.text}</p>
            </Change>
          </div>
          <div className="line">
            <span className="strokes" aria-hidden>
              {scenes.map((s, i) => (
                <i key={s.media.slot} data-on={i === index} />
              ))}
            </span>
            <span className="choices">
              <Button disabled={!index} onClick={() => set(index - 1)}>
                Anterior
              </Button>
              {!last && <Button onClick={close}>Omitir intro</Button>}
              <Button
                className="primary"
                autoFocus
                onClick={() => (last ? close() : set(index + 1))}
              >
                {last ? "Abrir expediente" : "Siguiente"}
              </Button>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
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
  useBack(() => go("Mis Casos"));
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
  const shown = (i: number) => ({
    initial: reduce ? false : { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: 0.7 + i * 0.7, duration: 0.8 },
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
        <p className="kicker">{ending.label}</p>
        <p className="status">{ending.status}</p>
        {ending.title && <h1 className="serif">{ending.title}</h1>}
        {ending.lines.map((x, i) => (
          <motion.p key={i} {...shown(i)}>
            {x}
          </motion.p>
        ))}
        {ending.note && (
          <motion.p className="aside" {...shown(ending.lines.length)}>
            {ending.note}
          </motion.p>
        )}
        <motion.div className="choices" {...shown(ending.lines.length + 0.5)}>
          {children}
        </motion.div>
      </div>
    </dialog>
  );
}

// ---------- Orientación
function Orientation({ close }: { close: () => void }) {
  const { c, r, patch } = useDossier();
  const [now, set] = useState<Hint & { more: boolean }>(),
    [error, warn] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  async function ask(direct: boolean) {
    warn("");
    try {
      const next = await request<Hint & { more: boolean }>("hint", {
        id: c.id,
        found: r.found,
        direct,
      });
      const past = r.hints ?? [],
        same = past.find((h) => h.label === next.label);
      set(next);
      patch({
        hints: [
          {
            label: next.label,
            text: next.text,
            direct: next.direct ?? same?.direct,
          },
          ...past.filter((h) => h !== same),
        ],
      });
    } catch (err) {
      warn(message(err));
    }
  }
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    void ask(false);
    return () => dialog.close();
  }, []);
  const clue = r.hints?.find((h) => h.label === now?.label)?.direct,
    past = r.hints?.filter((h) => h.label !== now?.label) ?? [];
  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-label="Orientación pericial"
      onClick={(e) => e.target === ref.current && close()}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div>
        <div className="line">
          <h2 className="serif">Orientación pericial</h2>
          <Button className="quiet" aria-label="Cerrar" onClick={close}>
            <X size={20} />
          </Button>
        </div>
        {error && <p role="alert">{error}</p>}
        {now && (
          <>
            <p className="kicker">{now.label}</p>
            <p className="tip">{now.text}</p>
            {clue ? (
              <p className="tip direct">{clue}</p>
            ) : (
              now.more && (
                <Button onClick={() => ask(true)}>
                  Solicitar pista directa
                </Button>
              )
            )}
          </>
        )}
        {past.length > 0 && (
          <details>
            <summary>Notas consultadas antes ({past.length})</summary>
            {past.map((h) => (
              <div key={h.label} className="past">
                <b>{h.label}</b>
                <p>{h.text}</p>
                {h.direct && <p>{h.direct}</p>}
              </div>
            ))}
          </details>
        )}
      </div>
    </dialog>
  );
}

// ---------- Implicados y libreta
const statuses = ["En revisión", "Coartada verificada", "Inconsistencia"];
function Person({
  s,
}: {
  s: ReturnType<typeof useDossier>["c"]["suspects"][number];
}) {
  const { r, patch } = useDossier();
  const file = useFile(s.media);
  const status = r.status[s.name] ?? statuses[0],
    at = statuses.indexOf(status);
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
          {s.code && <small className="mono">{s.code}</small>}
        </b>
        <i data-status={at} aria-hidden />
      </summary>
      <p>{s.story}</p>
      <Button
        className="state"
        data-status={at}
        aria-label={`${s.name}: ${status}. Cambiar`}
        onClick={() =>
          patch({
            status: { ...r.status, [s.name]: statuses[(at + 1) % 3] },
          })
        }
      >
        {status}
      </Button>
    </details>
  );
}
function Notebook() {
  const { c, r, patch } = useDossier();
  const [code, set] = useState("");
  const read = code
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((x) => {
      const i = digits.indexOf(x.replaceAll("·", ".").replaceAll("—", "--"));
      return i < 0 ? "?" : i;
    })
    .join("");
  return (
    <div className="notebook">
      <label>
        Libreta de campo
        <textarea
          rows={6}
          maxLength={20000}
          value={r.notes}
          placeholder="Anota horarios, credenciales, coartadas o códigos…"
          onChange={(e) => patch({ notes: e.target.value })}
        />
      </label>
      <details>
        <summary>Traductor Morse (0–9)</summary>
        <label>
          Puntos y rayas, con un espacio entre cifras
          <input
            className="mono"
            value={code}
            placeholder="..--- ....-"
            autoComplete="off"
            autoCorrect="off"
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <output className="mono">Resultado: {read || "—"}</output>
        <Morse />
      </details>
      {c.category === "Cooperativo" && <Team />}
    </div>
  );
}

// ---------- Escritorio del investigador
type View = "list" | "doc" | "people";
type Sheet = "" | "report" | "restart" | "leave" | "systems";
function Desk() {
  const { d, c, r, find, patch, go, send } = useDossier();
  const { save, note, failed } = useSaving();
  const [view, look] = useState<View>("list"),
    [sheet, open] = useState<Sheet>(""),
    [station, enter] = useState(false),
    [orienting, orient] = useState(false),
    [replay, play] = useState(false),
    [ending, finish] = useState<Ending>(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [stamped, stamp] = useState(false);
  const item = d.items.find((x) => x.id === r.doc) ?? d.items[0],
    place = d.items.indexOf(item);
  const intro = !!d.intro && (replay || !r.found.includes("intro"));
  const top = useRef<HTMLDivElement>(null);
  const show = (v: View) => {
    look(v);
    window.scrollTo(0, 0);
  };
  const choose = (x: Item) => {
    find("doc:" + x.id);
    patch({ doc: x.id });
    show("doc");
    top.current?.scrollTo(0, 0);
    top.current?.focus({ preventScroll: true });
  };
  const close = () => {
    open("");
    warn("");
  };
  useBack(() => {
    if (sheet === "leave") return close();
    if (orienting) return orient(false);
    if (ending) return finish(undefined);
    if (sheet) return close();
    if (station) return enter(false);
    if (replay) return play(false);
    if (!intro && view !== "list" && matchMedia("(max-width: 720px)").matches)
      return show("list");
    open("leave");
  });
  const reached = (e: Ending) => {
    close();
    enter(false);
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
      patch({
        found: [],
        notes: "",
        solved: false,
        status: {},
        doc: undefined,
        hints: [],
        saved: undefined,
      });
      close();
      finish(undefined);
      show("list");
    });
  const keep = async () => {
    if (!(await save())) return;
    stamp(true);
    setTimeout(() => stamp(false), 1800);
  };
  const last = d.endings.at(-1),
    waiting = !!d.endings.length && !d.systems[0]?.content;
  const phone: [View, string, typeof Users][] = [
    ["list", "Expediente", FileText],
    ["people", "Implicados", Users],
  ];
  const { point } = d.report;
  return (
    <>
      {intro ? (
        <Intro
          close={() => {
            find("intro");
            play(false);
          }}
        />
      ) : (
        <div className="room">
          <div className="top" role="banner">
            <Button
              className="quiet"
              aria-label="Cerrar el caso"
              onClick={() => open("leave")}
            >
              <ChevronLeft size={20} />
            </Button>
            <div className="case-name">
              <strong>
                <span className="mono">BLACK CYPHER</span> Expediente {c.id} ·{" "}
                {c.title}
              </strong>
              <small role="status" data-failed={failed}>
                {note}
              </small>
            </div>
            <span className="tools">
              {d.intro && (
                <Button className="quiet" onClick={() => play(true)}>
                  <Clapperboard size={17} />
                  <span>Ver intro</span>
                </Button>
              )}
              {d.systems.length > 0 && (
                <Button className="not-phone" onClick={() => open("systems")}>
                  <i className="light" data-tone={waiting ? "alert" : "calm"} />
                  Sistemas externos
                </Button>
              )}
              {d.hints && (
                <Button onClick={() => orient(true)}>
                  <Compass size={17} />
                  <span>Orientación</span>
                </Button>
              )}
              <Button className="keep" onClick={keep}>
                {stamped ? <Check size={17} /> : <Save size={17} />}
                <span>{stamped ? "Guardado" : "Guardar"}</span>
              </Button>
              <Button className="quiet" onClick={() => open("restart")}>
                <RotateCcw size={17} />
                <span>Reiniciar</span>
              </Button>
            </span>
          </div>
          <div className="desk" data-view={view}>
            <section className="files" aria-labelledby="files">
              <div className="bar">
                <h2 id="files">Línea de diligencias</h2>
                <small>{d.items.length} piezas</small>
              </div>
              <div className="scroll">
                <ol>
                  {d.items.map((x) => (
                    <li key={x.id}>
                      <button
                        type="button"
                        aria-current={x === item || undefined}
                        data-new={!r.found.includes("doc:" + x.id)}
                        data-alert={waiting && last?.doc === x.id}
                        onClick={() => choose(x)}
                      >
                        {x.title}
                      </button>
                    </li>
                  ))}
                </ol>
                {last && (
                  <Button className="quiet" onClick={() => finish(last)}>
                    <Scale size={17} />
                    {last.label}
                  </Button>
                )}
                <Button className="quiet" onClick={() => go("Respaldo PDF")}>
                  <Printer size={17} />
                  Imprimir los papeles
                </Button>
                {/* En el teléfono la barra de arriba no tiene espacio para estos dos. */}
                {d.intro && (
                  <Button
                    className="quiet only-phone"
                    onClick={() => play(true)}
                  >
                    <Clapperboard size={17} />
                    Ver intro
                  </Button>
                )}
                <Button
                  className="quiet only-phone"
                  onClick={() => open("restart")}
                >
                  <RotateCcw size={17} />
                  Reiniciar
                </Button>
              </div>
            </section>
            <section className="sheet-view" aria-label={item.title}>
              <div className="bar">
                <Button
                  className="quiet only-phone"
                  onClick={() => show("list")}
                >
                  <ChevronLeft size={18} />
                  Diligencias
                </Button>
                <h2>
                  Pieza {String(place + 1).padStart(2, "0")}
                  {item.kind && " · " + item.kind}
                </h2>
                <small className="mono">{item.ref}</small>
              </div>
              <div className="scroll" ref={top} tabIndex={-1}>
                <Change id={item.id}>
                  <article className="leaf">
                    <p className="kicker">{item.about}</p>
                    <h1 className="serif">{item.title}</h1>
                    {item.note && <p className="lead">{item.note}</p>}
                    <div className="reading">
                      <Blocks blocks={item.blocks} />
                    </div>
                    {d.items[place + 1] && (
                      <Button
                        className="onward"
                        onClick={() => choose(d.items[place + 1])}
                      >
                        Siguiente: {d.items[place + 1].title}
                      </Button>
                    )}
                  </article>
                </Change>
              </div>
            </section>
            <section className="people-view" aria-labelledby="people">
              <div className="bar">
                <h2 id="people">Directorio de implicados</h2>
                <small>{c.suspects.length}</small>
              </div>
              <div className="scroll">
                {c.suspects.map((s) => (
                  <Person key={s.name} s={s} />
                ))}
                <Notebook />
              </div>
              <footer>
                <Button className="primary" onClick={() => open("report")}>
                  Emitir informe final
                </Button>
              </footer>
            </section>
          </div>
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
            {d.systems.length > 0 && (
              <button
                type="button"
                data-alert={waiting}
                onClick={() => open("systems")}
              >
                <MonitorSmartphone size={20} />
                Sistemas externos
              </button>
            )}
            <button type="button" onClick={() => open("report")}>
              <Scale size={20} />
              Informe final
            </button>
          </div>
        </div>
      )}
      {sheet === "systems" && (
        <Systems
          close={close}
          launch={() => {
            close();
            enter(true);
          }}
        />
      )}
      {station && (
        <Station
          close={() => enter(false)}
          orient={d.hints ? () => orient(true) : undefined}
          finish={reached}
        />
      )}
      {sheet === "report" && (
        <Modal title="Emitir informe final" close={close}>
          <form
            className="report"
            onSubmit={(e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              if (!data.person || !data.value)
                return warn("Elige a la persona y escribe su código.");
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
            <label>
              Implicado principal
              <select name="person" defaultValue="">
                <option value="" disabled>
                  Elige a una persona
                </option>
                {c.suspects.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name}, {s.role}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {d.report.label}
              <input
                name="value"
                className="mono"
                maxLength={120}
                autoComplete="off"
                autoCapitalize="characters"
                placeholder={d.report.hint}
              />
            </label>
            {point && (
              <label>
                {point.label}
                <input
                  name="point"
                  className="mono"
                  maxLength={120}
                  autoComplete="off"
                  autoCapitalize="characters"
                  placeholder={point.hint}
                />
              </label>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="choices">
              <Button type="submit" className="primary" disabled={busy}>
                Transmitir informe
              </Button>
              <Button onClick={close}>Cancelar</Button>
            </div>
          </form>
        </Modal>
      )}
      {ending && (
        <Final ending={ending} close={() => finish(undefined)}>
          {ending.tone === "trap" && d.systems.length > 0 && (
            <Button
              className="danger"
              onClick={() => {
                finish(undefined);
                open("systems");
              }}
            >
              Abrir Sistemas externos
            </Button>
          )}
          {ending.doc && (
            <Button
              onClick={() => {
                finish(undefined);
                choose(d.items.find((x) => x.id === ending.doc)!);
              }}
            >
              Leer «{d.items.find((x) => x.id === ending.doc)?.title}»
            </Button>
          )}
          {ending.tone === "truth" && (
            <Button className="primary" onClick={() => go("Mis Casos")}>
              Mis casos
            </Button>
          )}
          <Button onClick={() => finish(undefined)}>Revisar expediente</Button>
          {ending.tone === "truth" && (
            <Button className="quiet" onClick={() => open("restart")}>
              Reiniciar caso
            </Button>
          )}
        </Final>
      )}
      {sheet === "restart" && (
        <Modal title="¿Reiniciar el caso?" close={close}>
          <p>
            Vuelves al comienzo. Se borran tus apuntes, las pistas que
            consultaste y todo lo que abriste, también en tu cuenta.
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="choices">
            <Button className="danger" disabled={busy} onClick={restart}>
              Reiniciar ahora
            </Button>
            <Button onClick={close}>Seguir investigando</Button>
          </div>
        </Modal>
      )}
      {orienting && <Orientation close={() => orient(false)} />}
      {sheet === "leave" && (
        <Modal
          title="¿Estás seguro de que quieres cerrar el caso?"
          close={close}
        >
          <p>
            {failed
              ? "No hay conexión con tu cuenta. Tu avance quedó guardado en este equipo y se subirá cuando vuelvas a abrir el caso."
              : "Tu avance queda guardado. Puedes seguir desde aquí cuando quieras."}
          </p>
          <div className="choices">
            <Button className="primary" onClick={close}>
              Seguir investigando
            </Button>
            <Button onClick={() => go("Mis Casos")}>Cerrar el caso</Button>
          </div>
        </Modal>
      )}
    </>
  );
}
export function Dossier() {
  const page = useNav((s) => s.page);
  useHistory();
  return (
    <main className="expediente">
      {page === "Respaldo PDF" ? <Papers /> : <Desk />}
    </main>
  );
}
