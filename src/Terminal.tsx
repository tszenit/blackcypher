import { request, message } from "./service";
import { useState, useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  LockKeyhole,
  Mail,
  Trash2,
  Folder,
  FileText,
  Pause,
  Play,
  ZoomIn,
  RotateCw,
  Monitor,
  ShieldCheck,
} from "lucide-react";
import { Button, Modal, spring, BlackCypherLogo } from "./ui/base";
import { Code } from "./ui/Code";
import { GlitchOverlay } from "./Launch";
import { useCase } from "./nav";

function Desktop({ back }: { back: () => void }) {
  const { c, find, patch, r } = useCase();
  const [file, set] = useState("");
  return (
    <div className="card stack remote">
      <div className="row flex-wrap">
        <h2>Escritorio remoto</h2>
        <Button onClick={back}>Volver a cámaras</Button>
      </div>
      <div className="wallpaper">
        <BlackCypherLogo size={220} />
      </div>
      <div className="flex flex-wrap gap-3 relative">
        {Object.keys(c.desktop!).map((name, i) => {
          const Icon = [Mail, Trash2, Folder, FileText][i] ?? FileText;
          return (
            <Button
              key={name}
              className="flex-col w-32"
              onClick={() => {
                find("file:" + name);
                set(name);
              }}
            >
              <Icon size={36} className="accent" />
              {name}
            </Button>
          );
        })}
      </div>
      <div className="row mt-auto font-mono">
        <Monitor />
        Sesión simulada · Solo lectura
      </div>
      {file && (
        <Modal title={file} close={() => set("")}>
          <div className="stack">
            <p className="font-mono">{c.desktop![file]}</p>
            <Button
              className="gold"
              onClick={() => {
                patch({
                  notes: [r.notes, file + " · " + c.desktop![file]]
                    .filter(Boolean)
                    .join("\n"),
                });
                set("");
              }}
            >
              Anotar pista
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
export function Terminal() {
  const { c, r, find, patch } = useCase();
  const [zoom, magnify] = useState(false),
    [rotate, turn] = useState(false),
    [paused, pause] = useState(false),
    [time, tick] = useState(Date.now),
    [error, set] = useState(false),
    [desktop, open] = useState(r.found.includes("desktop"));
  const connected = !c.keyword || r.found.includes("keyword");
  useEffect(() => {
    if (paused || !connected || desktop) return;
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [paused, connected, desktop]);
  if (!connected)
    return (
      <form
        className="narrow card stack"
        onSubmit={(e) => {
          e.preventDefault();
          const word = String(new FormData(e.currentTarget).get("word"));
          if (word.trim().toUpperCase() === c.keyword) find("keyword");
          else set(true);
        }}
      >
        <LockKeyhole size={44} className="accent mx-auto" />
        <h2>Conexión remota</h2>
        <p>Busca la palabra de acceso en las pistas del tablero.</p>
        <label>
          Palabra clave
          <input name="word" required className="font-mono" />
        </label>
        {error && (
          <p role="alert">Palabra incorrecta. Vuelve a revisar el plano.</p>
        )}
        <Button type="submit" className="primary">
          Conectar
        </Button>
      </form>
    );
  if (desktop) return <Desktop back={() => open(false)} />;
  return (
    <div className="split">
      <div className="stack">
        <div className="card row">
          <h2>Conexión remota</h2>
          <span className="badge gold">CONECTADO</span>
        </div>
        <div className="feeds grow">
          {c.cameras!.map((cam) => (
            <div
              key={cam.name}
              className={"feed scan " + (paused ? "paused" : "")}
            >
              <motion.div
                className={"photo " + cam.photo}
                animate={{ scale: zoom ? 2.5 : 1, rotate: rotate ? 180 : 0 }}
                transition={spring}
              />
              <strong>{cam.name}</strong>
              <time>
                {paused ? "PAUSA" : "REC"} ·{" "}
                {new Date(time).toLocaleTimeString("es-CL", { hour12: false })}
              </time>
            </div>
          ))}
        </div>
        <div className="card controls">
          <Button aria-pressed={paused} onClick={() => pause(!paused)}>
            {paused ? <Play /> : <Pause />}
            {paused ? "Reanudar" : "Pausar"}
          </Button>
          <Button aria-pressed={zoom} onClick={() => magnify(!zoom)}>
            <ZoomIn />
            Zoom 2.5x
          </Button>
          <Button aria-pressed={rotate} onClick={() => turn(!rotate)}>
            <RotateCw />
            Rotar 180°
          </Button>
        </div>
      </div>
      <section className="card stack danger justify-center text-center">
        <LockKeyhole className="accent mx-auto" size={46} />
        <h2>Acceso al escritorio</h2>
        {!c.pin || r.found.includes("desktop") ? (
          <Button
            className="primary"
            onClick={() => {
              find("desktop");
              open(true);
            }}
          >
            Abrir escritorio
          </Button>
        ) : (
          <>
            <p>Ingresar PIN de {c.pin.length} dígitos</p>
            <Code
              action="Desbloquear escritorio"
              answer={c.pin}
              lock={r.pin}
              record={(pin) => patch({ pin })}
              success={() => {
                patch({ pin: undefined });
                find("desktop");
                open(true);
              }}
            />
          </>
        )}
      </section>
    </div>
  );
}
export function Verdict({ close }: { close: () => void }) {
  const { c, r, patch, go } = useCase();
  const [result, set] = useState("");
  const [ending, finish] = useState("");
  const [checking, wait] = useState(false);
  const reduce = useReducedMotion();
  const trap = result === "trap",
    won = result === "won";
  return (
    <Modal
      title={
        won
          ? "Resolviste el caso"
          : trap
            ? "Caíste en la trampa"
            : "Dar mi veredicto"
      }
      close={close}
    >
      {won || trap ? (
        <div className="stack">
          {trap && !reduce && <GlitchOverlay text="EVIDENCIA FALSA" />}
          {won ? (
            <ShieldCheck size={54} className="accent" />
          ) : (
            <code className="red">ERR · COPIA SIN VALIDAR</code>
          )}
          <p className={trap ? "font-mono" : ""}>{ending}</p>
          <Button
            className="primary"
            onClick={() => (won ? go("Mis Casos") : close())}
          >
            {won ? "Volver a mis casos" : "Seguir investigando"}
          </Button>
        </div>
      ) : (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (checking) return;
            wait(true);
            try {
              const { outcome, text } = await request<{
                outcome: string;
                text: string;
              }>("verdict", {
                ...Object.fromEntries(new FormData(e.currentTarget)),
                id: c.id,
              });
              if (outcome === "won") patch({ solved: true });
              finish(text);
              set(outcome === "retry" ? text : outcome);
            } catch (err) {
              set(message(err));
            } finally {
              wait(false);
            }
          }}
        >
          <label>
            Sospechoso
            <select name="person" required defaultValue="">
              <option disabled value="">
                Selecciona a una persona
              </option>
              {c.suspects.map((a) => (
                <option key={a.name}>{a.name}</option>
              ))}
            </select>
          </label>
          {c.hasCode && (
            <label>
              Código final
              <input
                className="font-mono"
                inputMode="numeric"
                required
                pattern={"[0-9]{" + 4 + "}"}
                maxLength={4}
                name="code"
              />
            </label>
          )}
          {result && <p role="alert">{result}</p>}
          <Button type="submit" className="primary" disabled={checking}>
            {r.solved ? "Revisar veredicto" : "Confirmar veredicto"}
          </Button>
        </form>
      )}
    </Modal>
  );
}
