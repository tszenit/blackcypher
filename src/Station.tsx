// Sistemas externos y el computador ajeno a pantalla completa.
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Compass, LockKeyhole, X } from "lucide-react";
import { Button, Modal } from "./ui/base";
import type { Dossier, Ending, External } from "./data/caseSchema";
import { message } from "./service";
import { Blocks, Camera, Sound, useClock, useDossier } from "./Pieces";

function Key({
  gate,
  text,
  field,
  button,
  value,
  done,
}: {
  gate: string;
  text: string;
  field: string;
  button: string;
  value?: string;
  done?: (d: Dossier) => void;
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
      const fresh = await send("unlock", { gate, value });
      done?.(fresh);
    } catch (err) {
      warn(message(err));
      wait(false);
    }
  }
  return (
    <form className="key" onSubmit={submit}>
      <p>{text}</p>
      <label>
        {field}
        <input
          name="value"
          required
          defaultValue={value}
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={200}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <Button type="submit" className="primary" disabled={busy}>
        {button}
      </Button>
    </form>
  );
}

// ---------- Ventana de sistemas externos
type Recording = NonNullable<NonNullable<External["content"]>["audio"]>;
const heardKey = (audio: Recording) => "escuchado:" + audio.media.slot;
function Diagnosis({ audio }: { audio: Recording }) {
  const { r, find } = useDossier();
  const [mode, set] = useState<"" | "normal" | "reverse">(""),
    [part, move] = useState(0);
  const element = useRef<HTMLAudioElement>(null);
  const heard = r.found.includes(heardKey(audio));
  function start(next: "normal" | "reverse") {
    // Al cambiar de sentido la pista se vuelve a armar y parte sola.
    if ((mode === "reverse") === (next === "reverse") && element.current) {
      element.current.currentTime = 0;
      void element.current.play();
    }
    move(0);
    set(next);
  }
  const text =
    mode === "reverse" && !heard
      ? audio.reverse.slice(0, Math.ceil(part * audio.reverse.length))
      : heard && mode !== "normal"
        ? audio.reverse
        : audio.normal;
  return (
    <div className="diagnosis">
      <h3>{audio.media.label}</h3>
      <Sound
        bare
        media={audio.media}
        reversed={mode !== "reverse"}
        auto={!!mode}
        element={element}
        onMove={move}
        onEnd={() => mode === "reverse" && find(heardKey(audio))}
      />
      <div className="choices">
        <Button
          aria-pressed={mode === "normal"}
          onClick={() => start("normal")}
        >
          Reproducir normal
        </Button>
        <Button className="danger" onClick={() => start("reverse")}>
          Reversa −1×
        </Button>
        <Button
          onClick={() => {
            element.current?.pause();
            if (element.current) element.current.currentTime = 0;
          }}
        >
          Detener
        </Button>
      </div>
      <p className="heard">{text}</p>
    </div>
  );
}
export function Systems({
  close,
  launch,
}: {
  close: () => void;
  launch: () => void;
}) {
  const { d, r } = useDossier();
  const tabs = d.systems.filter((s) => !(s.station && s.digits));
  const [id, open] = useState(tabs[0].id);
  const system = tabs.find((s) => s.id === id)!,
    next = tabs[tabs.indexOf(system) + 1],
    audio = system.content?.audio;
  return (
    <Modal title="Sistemas externos" close={close}>
      <div className="system-tabs">
        {tabs.map((s) => (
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
          done={system.station ? launch : undefined}
        />
      ) : (
        <>
          {audio && <Diagnosis audio={audio} />}
          {system.station && d.station && (
            <div className="key">
              <p>La sesión con {d.station.name} sigue abierta.</p>
              <Button className="primary" onClick={launch}>
                Entrar a {d.station.name}
              </Button>
            </div>
          )}
          {next && audio && r.found.includes(heardKey(audio)) && (
            <Button className="primary onward" onClick={() => open(next.id)}>
              Ir a {next.title}
            </Button>
          )}
        </>
      )}
    </Modal>
  );
}

// ---------- Pantalla completa
function Lock({
  system,
  clock,
  address,
  opened,
  children,
}: {
  system: External;
  clock: string;
  address: string;
  opened: () => void;
  children: ReactNode;
}) {
  const { send } = useDossier();
  const empty = Array<string>(system.digits!).fill("");
  const [pin, set] = useState(empty),
    [error, warn] = useState(""),
    [until, block] = useState(0),
    [, tick] = useState(0);
  const row = useRef<HTMLDivElement>(null),
    busy = useRef(false);
  const box = (i: number) => row.current?.querySelectorAll("input")[i];
  const left = Math.ceil((until - Date.now()) / 1000);
  useEffect(() => box(0)?.focus(), []);
  useEffect(() => {
    if (!until) return;
    const id = setInterval(() => {
      if (Date.now() < until) return tick((n) => n + 1);
      block(0);
      warn("");
    }, 500);
    return () => {
      clearInterval(id);
      requestAnimationFrame(() => box(0)?.focus());
    };
  }, [until]);
  async function enter(value: string[]) {
    set(value);
    if (busy.current || value.some((x) => !x)) return;
    busy.current = true;
    try {
      await send("unlock", { gate: system.id, value: value.join("") });
      opened();
    } catch (err) {
      const wait = (err as { wait?: number }).wait;
      warn(message(err));
      set(empty);
      box(0)?.focus();
      if (wait) block(Date.now() + wait * 1000);
    } finally {
      busy.current = false;
    }
  }
  function type(i: number, text: string) {
    // Pegar el PIN completo reparte sus cifras.
    const numbers = [...text.replace(/\D/g, "")],
      next = [...pin];
    if (!numbers.length) next[i] = "";
    numbers.slice(0, pin.length - i).forEach((x, j) => (next[i + j] = x));
    if (numbers.length)
      box(Math.min(i + numbers.length, pin.length - 1))?.focus();
    void enter(next);
  }
  return (
    <div className="lock-screen">
      <LockKeyhole size={30} aria-hidden />
      <time>{clock.slice(0, 5)}</time>
      <small>{address}</small>
      <p>{system.text}</p>
      <div className="pin-row" ref={row} role="group" aria-label={system.label}>
        {pin.map((x, i) => (
          <input
            key={i}
            inputMode="numeric"
            autoComplete="off"
            aria-label={"Dígito " + (i + 1)}
            value={x}
            disabled={left > 0}
            onFocus={(e) => e.target.select()}
            onChange={(e) => type(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !x && i) box(i - 1)?.focus();
            }}
          />
        ))}
      </div>
      <p role="alert">
        {left > 0 ? `Bloqueo de seguridad activo: ${left} s` : error}
      </p>
      {children}
    </div>
  );
}
function Desktop({
  system,
  cameras,
  done,
}: {
  system: External;
  cameras?: () => void;
  done: (d: Dossier) => void;
}) {
  const { apps = [], dispatch } = system.content!;
  const [name, open] = useState(""),
    [address, fill] = useState("");
  const app = apps.find((x) => x.name === name);
  return (
    <div className="desktop">
      <div className="icons">
        {apps.map((x) => (
          <Button
            key={x.name}
            aria-pressed={x.name === name}
            onClick={() => open(x.name)}
          >
            {x.name}
          </Button>
        ))}
        {dispatch && (
          <Button
            className="danger"
            aria-pressed={dispatch.name === name}
            onClick={() => open(dispatch.name)}
          >
            {dispatch.name}
          </Button>
        )}
        {cameras && <Button onClick={cameras}>Visor_NVR</Button>}
      </div>
      {name && (
        <section className="window" aria-label={name}>
          <div className="title-bar">
            <h3>{name}</h3>
            <Button
              className="quiet"
              aria-label={"Cerrar " + name}
              onClick={() => open("")}
            >
              <X size={18} />
            </Button>
          </div>
          <div className="reading">
            {app ? (
              <Blocks
                key={name}
                blocks={app.blocks}
                send={
                  dispatch &&
                  ((x) => {
                    fill(x);
                    open(dispatch.name);
                  })
                }
              />
            ) : (
              dispatch && (
                <Key
                  key={address}
                  gate="despacho"
                  text={dispatch.text}
                  field={dispatch.label}
                  button={dispatch.button}
                  value={address}
                  done={done}
                />
              )
            )}
          </div>
        </section>
      )}
    </div>
  );
}
export const camerasClosed = "visor:cerrado";
export function Station({
  close,
  orient,
  finish,
}: {
  close: () => void;
  orient?: () => void;
  finish: (e: Ending) => void;
}) {
  const { d, find } = useDossier();
  const { name, address, clock } = d.station!;
  const own = d.systems.filter((s) => s.station),
    cams = own.find((s) => s.content?.cameras),
    desk = own.find((s) => s.digits);
  const [layer, show] = useState<"cams" | "lock" | "desk">(
    desk?.content ? "desk" : cams ? "cams" : "lock",
  );
  const time = useClock(clock);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="station"
      aria-label={"Estación remota " + name}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="screen">
        {layer === "cams" && cams && (
          <>
            <div className="title-bar">
              <h2>{cams.title}</h2>
              <Button
                className="danger"
                onClick={() => {
                  find(camerasClosed);
                  if (desk) show(desk.content ? "desk" : "lock");
                  else close();
                }}
              >
                <X size={16} />
                Cerrar ventana NVR
              </Button>
            </div>
            <div className="cameras">
              {cams.content!.cameras!.map((x) => (
                <Camera key={x.name} {...x} clock={clock} />
              ))}
            </div>
          </>
        )}
        {layer === "lock" && desk && (
          <Lock
            system={desk}
            clock={time}
            address={address}
            opened={() => show("desk")}
          >
            {cams && (
              <Button onClick={() => show("cams")}>Reabrir el visor NVR</Button>
            )}
          </Lock>
        )}
        {layer === "desk" && desk?.content && (
          <Desktop
            system={desk}
            cameras={cams && (() => show("cams"))}
            done={(fresh) => {
              const last = fresh.endings.at(-1);
              if (last) finish(last);
            }}
          />
        )}
      </div>
      <footer className="taskbar">
        <span>
          <b>{name}</b>{" "}
          {{ cams: cams?.title, lock: "Bloqueado", desk: "Escritorio" }[layer]}
        </span>
        <time>{time.slice(0, 5)}</time>
        {orient && (
          <Button onClick={orient}>
            <Compass size={16} />
            Orientación
          </Button>
        )}
        <Button onClick={close}>Volver al expediente</Button>
      </footer>
    </dialog>
  );
}
