import { Team } from "./Social";
import { Terminal, Verdict } from "./Terminal";
import { AudioLab } from "./AudioLab";
import { useState, useEffect, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AudioLines,
  FolderClosed,
  MonitorSmartphone,
  KeyRound,
  MapPin,
  FileText,
  Minus,
  Plus,
  UserRound,
  Printer,
} from "lucide-react";
import { Button, Modal, spring, Change } from "./ui/base";
import { GlitchOverlay } from "./Launch";
import { useCase, type Page, percent, pageOf } from "./nav";
import { sectionsOf } from "./data/caseSchema";
import "./styles/case.css";
import type { CaseSchema, Doc } from "./data/caseSchema";

function Panel({
  children,
  style = "",
}: {
  children: ReactNode;
  style?: string;
}) {
  return (
    <motion.section
      className={"card stack " + style}
      variants={{
        hidden: { opacity: 0, y: 16 },
        visible: { opacity: 1, y: 0, transition: spring },
      }}
    >
      {children}
    </motion.section>
  );
}
function Board({
  search,
  onVerdict,
}: {
  search: ReactNode;
  onVerdict: () => void;
}) {
  const { c, go, r, patch, find } = useCase();
  const [room, pick] = useState<NonNullable<CaseSchema["rooms"]>[number]>();
  const links = [
    { icon: AudioLines, t: "Audios del caso", page: "Audios" },
    { icon: FolderClosed, t: "Archivos abiertos", page: "Evidencias" },
    { icon: MonitorSmartphone, t: "Conexión remota", page: "Terminal" },
  ] as const;
  const available = sectionsOf(c).map(pageOf);
  return (
    <div className="board">
      <div className="stack">
        {search}
        <Panel style="plan-panel grow">
          <h2 className="accent">Plano del lugar</h2>
          <div className="plan">
            <svg
              viewBox="0 0 620 408"
              fill="none"
              stroke="currentColor"
              aria-label="Plano del caso"
            >
              <path d={c.plan} strokeWidth="4" />
              <path d={c.details} strokeWidth="1" />
              {c.rooms!.map((a) => (
                <circle
                  key={a.name}
                  cx={a.x + "%"}
                  cy={a.y + "%"}
                  r="36"
                  fill="url(#light)"
                  stroke="none"
                />
              ))}
              <defs>
                <radialGradient id="light">
                  <stop stopColor="#e64444" stopOpacity=".22" />
                  <stop offset="1" stopColor="#e64444" stopOpacity="0" />
                </radialGradient>
              </defs>
            </svg>
            {c.rooms!.map((a) => (
              <span
                key={a.name}
                style={{ left: a.x + "%", top: a.y + "%" }}
                className="pin"
              >
                <Button
                  onClick={() => {
                    pick(a);
                    find("room:" + a.name);
                  }}
                >
                  <MapPin
                    className={
                      r.found.includes("room:" + a.name) ? "visited" : ""
                    }
                  />
                  {a.name}
                </Button>
              </span>
            ))}
          </div>
        </Panel>
        <div className="shortcuts">
          {links
            .filter((x) => available.includes(x.page))
            .map(({ icon: Icon, t, page }) => (
              <Button className="card" key={t} onClick={() => go(page)}>
                <Icon size={27} />
                {t}
              </Button>
            ))}
        </div>
      </div>
      <div className="stack">
        <Panel>
          <h2>Cuánto llevas</h2>
          <div className="row accent">
            <progress className="flex-1" value={percent(r)} max={100} />
            {percent(r)}%
          </div>
        </Panel>
        <Panel style="grow">
          <h2>Mis notas</h2>
          <textarea
            aria-label="Mis notas"
            value={r.notes}
            onChange={(e) => patch({ notes: e.target.value })}
          />
        </Panel>
        {c.category === "Cooperativo" && <Team />}
        <Button className="primary" onClick={onVerdict}>
          Dar mi veredicto
        </Button>
      </div>
      {room && (
        <Modal title={room.name} close={() => pick(undefined)}>
          <p>{room.text}</p>
          <Button
            className="gold mt-5"
            onClick={() => {
              patch({
                notes: [r.notes, room.name + " · " + room.text]
                  .filter(Boolean)
                  .join("\n"),
              });
              pick(undefined);
            }}
          >
            Anotar pista
          </Button>
        </Modal>
      )}
    </div>
  );
}
const states = ["En Revisión", "Coartada Rota", "Descartado"];
// Las partidas guardan estos nombres: solo cambia cómo se muestran.
const plain = (s: string) => s[0] + s.slice(1).toLowerCase();
function Suspects({ compact = false }) {
  const { c, r, patch, find } = useCase();
  const [person, set] = useState<CaseSchema["suspects"][number]>();
  return (
    <Panel>
      <h2>Sospechosos</h2>
      <div className={"people " + (compact ? "small" : "")}>
        {c.suspects.map((a) => {
          const status = r.status[a.name] ?? states[0];
          return (
            <Button
              key={a.name}
              className="stack person"
              onClick={() => set(a)}
            >
              <span>
                <UserRound strokeWidth={1} fill="#161515" />
              </span>
              {a.name}
              <small className={"badge state" + states.indexOf(status)}>
                {plain(status)}
              </small>
            </Button>
          );
        })}
      </div>
      {person && (
        <Modal title={person.name} close={() => set(undefined)}>
          <div className="stack">
            <b className="accent">{person.role}</b>
            <p>«{person.story}»</p>
            {states.map((t) => (
              <Button
                key={t}
                className={
                  (r.status[person.name] ?? states[0]) === t ? "gold" : ""
                }
                onClick={() => {
                  patch({ status: { ...r.status, [person.name]: t } });
                  find("interview");
                  set(undefined);
                }}
              >
                {plain(t)}
              </Button>
            ))}
          </div>
        </Modal>
      )}
    </Panel>
  );
}
function Evidence({ docs }: { docs: Doc[] }) {
  const { c, r, patch, find } = useCase();
  const [title, select] = useState(""),
    [zoom, scale] = useState(1);
  const doc = docs.find((d) => d.title === title) ?? docs[0];
  const quote = doc && doc.title + " · " + doc.text;
  return (
    <div className="evidence">
      <Panel>
        <h2 className="accent">Papeles del caso</h2>
        <div className="stack gap-3">
          {!doc && <p>Sin coincidencias.</p>}
          {docs.map((d) => (
            <Button
              className={
                "justify-start text-left font-normal " +
                (doc === d ? "active" : "")
              }
              key={d.title}
              onClick={() => {
                select(d.title);
                scale(1);
              }}
            >
              <FileText className="red" />
              {d.title}.pdf
            </Button>
          ))}
        </div>
      </Panel>
      <Panel>
        <div className="row flex-wrap">
          <h2>Sobre la mesa</h2>
          <div className="flex gap-2">
            <Button
              className="p-2"
              aria-label="Alejar"
              disabled={zoom <= 0.8}
              onClick={() => scale(zoom - 0.2)}
            >
              <Minus size={16} />
            </Button>
            <Button
              className="p-2"
              aria-label="Acercar"
              disabled={zoom >= 1.99}
              onClick={() => scale(zoom + 0.2)}
            >
              <Plus size={16} />
            </Button>
            {doc && (
              <Button
                className="gold text-xs"
                disabled={r.notes.includes(quote)}
                onClick={() => {
                  patch({
                    notes: [r.notes, quote].filter(Boolean).join("\n\n"),
                  });
                  find("quote");
                }}
              >
                {r.notes.includes(quote) ? "Guardada" : "Guardar cita"}
              </Button>
            )}
          </div>
        </div>
        {doc ? (
          <Change id={doc.title}>
            <article className="document" style={{ fontSize: zoom + "em" }}>
              <small className="font-mono">
                BLACK CYPHER / #{String(docs.indexOf(doc) + 1).padStart(2, "0")}
              </small>
              <h3 className="accent my-5 text-[1.2em]">{doc.title}</h3>
              {doc.text}
            </article>
          </Change>
        ) : (
          <p>Prueba con otra palabra.</p>
        )}
      </Panel>
      {sectionsOf(c).some((s) => s.kind === "Sospechosos") && (
        <Suspects compact />
      )}
    </div>
  );
}
function normalize(s: string) {
  return s
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
export function Investigation({ page }: { page: Page }) {
  const { c, r, find, go, user } = useCase();
  const reduce = useReducedMotion();
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>(".tabs");
    const selected = bar?.querySelector<HTMLElement>("[aria-current]");
    if (bar && selected)
      bar.scrollLeft =
        selected.offsetLeft + selected.offsetWidth / 2 - bar.clientWidth / 2;
  }, [page]);
  const [query, set] = useState(""),
    [flash, show] = useState(false),
    [verdict, send] = useState(false);
  useEffect(() => {
    if (flash) {
      const id = setTimeout(() => show(false), 2400);
      return () => clearTimeout(id);
    }
  }, [flash]);
  const sections = sectionsOf(c);
  const own = sections.find((s) => pageOf(s) === page)?.docs;
  const docs = (own ?? c.docs ?? []).filter(
    (d) =>
      (!("secret" in d && d.secret) || r.found.includes("keyword")) &&
      normalize(d.title + " " + d.text).includes(normalize(query)),
  );
  function search(s: string) {
    if (c.keyword && normalize(s) === normalize(c.keyword)) {
      find("keyword");
      show(true);
      set("");
    } else set(s);
  }
  const bar = (
    <div className="search">
      <KeyRound />
      <input
        aria-label="Buscar pista"
        autoFocus={!!query}
        value={query}
        type="search"
        placeholder="Busca una pista o escribe una palabra clave"
        onChange={(e) => search(e.target.value)}
      />
    </div>
  );
  return (
    <motion.div
      className="stack"
      initial={reduce ? false : "hidden"}
      animate="visible"
      variants={{ visible: { transition: { staggerChildren: 0.07 } } }}
    >
      <div className="lg:hidden stack">
        <div className="row">
          <h1>Tu investigación</h1>
          <span className="badge gold">{percent(r)}%</span>
        </div>
        <div className="tabs">
          {sections.map((s) => {
            const t = pageOf(s);
            return (
              <Button
                key={t}
                aria-current={t === page ? "page" : undefined}
                className={t === page ? "gold" : ""}
                onClick={() => go(t)}
              >
                {s.title}
              </Button>
            );
          })}
          <Button onClick={() => go("Respaldo PDF")}>
            <Printer size={16} />
            Respaldo PDF
          </Button>
        </div>
      </div>
      {page === "Tablero" && !query ? (
        <Board search={bar} onVerdict={() => send(true)} />
      ) : own || page === "Evidencias" || page === "Tablero" ? (
        <>
          {bar}
          <Evidence key={page} docs={docs} />
        </>
      ) : page === "Audios" ? (
        <AudioLab />
      ) : page === "Sospechosos" ? (
        <Suspects />
      ) : (
        <Terminal />
      )}
      {!sections.some((s) => s.kind === "Tablero") && (
        <Button className="primary" onClick={() => send(true)}>
          Dar mi veredicto
        </Button>
      )}
      {flash && (
        <>
          {!reduce && <GlitchOverlay text="ACCESO LIBERADO" />}
          {user.alerts && (
            <div role="status" className="toast card active">
              Bien visto. Se abrieron la terminal y las evidencias secretas
            </div>
          )}
        </>
      )}
      {verdict && <Verdict close={() => send(false)} />}
    </motion.div>
  );
}
