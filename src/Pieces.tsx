// Piezas de un expediente continuo: documentos, audios, planos y cámaras.
import { useEffect, useRef, useState, type RefObject } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "./ui/base";
import { useCase } from "./nav";
import type {
  Block,
  Dossier,
  Feed,
  Media,
  Plan,
  Scene,
} from "./data/caseSchema";
import { updateCase } from "./store";
import { request } from "./service";
import { knock, load } from "./sound";

export function useDossier() {
  const all = useCase();
  const { id } = all.c;
  const send = async (action: "unlock" | "restart", data: object = {}) => {
    const next = await request<{ dossier: Dossier }>(action, { id, ...data });
    updateCase(id, next);
    return next.dossier;
  };
  return { ...all, d: all.c.dossier!, send };
}
export function useFile(media?: Media) {
  const { c } = useCase();
  return media && c.files?.[media.slot];
}
export function Picture({ media }: { media: Media }) {
  const file = useFile(media);
  return file ? (
    <img src={file.url} alt={media.label} />
  ) : (
    <p className="soon">Pronto subiremos esta imagen.</p>
  );
}

export function Sound({
  media,
  reversed = false,
  auto = false,
  bare = false,
  element,
  onMove,
  onEnd,
}: {
  media: Media;
  reversed?: boolean;
  auto?: boolean;
  bare?: boolean;
  element?: RefObject<HTMLAudioElement>;
  onMove?: (part: number) => void;
  onEnd?: () => void;
}) {
  const file = useFile(media),
    own = useRef<HTMLAudioElement>(null),
    audio = element ?? own;
  const [track, set] = useState<{ url: string; peaks: number[] }>(),
    [failed, fail] = useState(false),
    [playing, play] = useState(false),
    [at, move] = useState(0);
  const url = file?.url;
  useEffect(() => {
    let made = "",
      gone = false;
    set(undefined);
    fail(false);
    play(false);
    move(0);
    load(url, reversed).then(
      (x) => {
        if (x.url !== url) made = x.url;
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
  const total = audio.current?.duration || 0;
  const follow = () => {
    const now = audio.current?.currentTime ?? 0;
    move(now);
    if (audio.current?.duration) onMove?.(now / audio.current.duration);
  };
  const latest = useRef(follow);
  latest.current = follow;
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => latest.current(), 70);
    return () => clearInterval(id);
  }, [playing]);
  // Si el audio no abre, la transcripción igual tiene que aparecer.
  const finish = useRef(onEnd);
  finish.current = onEnd;
  useEffect(() => {
    if (failed && auto) finish.current?.();
  }, [failed, auto]);
  if (failed)
    return (
      <p role="alert">No pudimos abrir este audio. Vuelve a entrar al caso.</p>
    );
  const clock = (n: number) =>
    Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
  return (
    <>
      <div
        className="sound"
        data-tone={bare && !reversed ? "alert" : undefined}
      >
        {!bare && (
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
        )}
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
          autoPlay={auto}
          onPlay={() => play(true)}
          onPause={() => play(false)}
          onLoadedMetadata={follow}
          onEnded={() => {
            play(false);
            onEnd?.();
          }}
        />
      </div>
      {!file && (
        <small className="pending">
          Pronto subiremos este audio. Por ahora suena una señal provisoria.
        </small>
      )}
    </>
  );
}

// ---------- Morse
export const digits = [
  "-----",
  ".----",
  "..---",
  "...--",
  "....-",
  ".....",
  "-....",
  "--...",
  "---..",
  "----.",
];
export function Morse() {
  return (
    <ul className="morse">
      {digits.map((x, i) => (
        <li key={x}>
          <b>{i}</b>
          {x}
        </li>
      ))}
    </ul>
  );
}
// Marca los golpes de cada cifra y devuelve si en este momento hay uno.
function useKnocks(value: string, on: boolean, slow: boolean) {
  const [lit, set] = useState(false);
  useEffect(() => {
    if (!on || !value) return;
    const beats = [...value].flatMap((digit, i) => {
      const marks = [...digits[Number(digit)]].flatMap((x) => [
        { lit: true, ms: x === "-" ? 360 : 140 },
        { lit: false, ms: 220 },
      ]);
      marks[marks.length - 1].ms = i === value.length - 1 ? 1900 : 1040;
      return marks;
    });
    let i = 0,
      id = 0;
    const step = () => {
      const beat = beats[i++ % beats.length];
      set(beat.lit);
      if (beat.lit) knock(beat.ms > 200);
      id = window.setTimeout(step, beat.ms * (slow ? 2 : 1));
    };
    step();
    return () => {
      clearTimeout(id);
      set(false);
    };
  }, [value, on, slow]);
  return lit;
}

// ---------- Cámaras
export function useClock(start: string, paused = false) {
  const [seconds, set] = useState(() =>
    start.split(":").reduce((n, x) => n * 60 + Number(x), 0),
  );
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => set((n) => (n + 1) % 86400), 1000);
    return () => clearInterval(id);
  }, [paused]);
  return [seconds / 3600, (seconds / 60) % 60, seconds % 60]
    .map((n) => String(Math.floor(n)).padStart(2, "0"))
    .join(":");
}
function Drawing({ scene, lit }: { scene: Scene; lit: boolean }) {
  if (scene.type === "knocks")
    return (
      <svg
        viewBox="0 0 480 300"
        role="img"
        aria-label="Una mano golpea la silla"
      >
        <defs>
          <radialGradient id="cell" cx=".5" cy=".55">
            <stop stopColor="#1c2a42" />
            <stop offset="1" stopColor="#05070c" />
          </radialGradient>
        </defs>
        <rect width="480" height="300" fill="url(#cell)" />
        <path
          d="M0 220 135 185H345L480 220M135 0V185M345 0V185"
          fill="none"
          stroke="#2a3850"
          strokeWidth="2"
        />
        <g stroke="#3b4c69" strokeWidth="1.8">
          <rect x="195" y="135" width="90" height="95" rx="3" fill="#0d1118" />
          <circle cx="240" cy="116" r="21" fill="#141a26" />
          <path d="M210 144Q240 132 270 144L278 215H202Z" fill="#111722" />
          <rect x="178" y="182" width="46" height="10" rx="2" fill="#1c2434" />
        </g>
        <circle
          cx="194"
          cy="182"
          r="7"
          fill="#7db8f5"
          opacity={lit ? 1 : 0.25}
        />
        {lit && (
          <circle
            cx="194"
            cy="182"
            r="16"
            fill="none"
            stroke="#7db8f5"
            strokeWidth="2.5"
          />
        )}
      </svg>
    );
  return (
    <svg viewBox="0 0 480 300" role="img" aria-label="Bodega vista de cabeza">
      <g transform="rotate(180 240 150)">
        <rect width="480" height="300" fill="#080b11" />
        <path
          d="M0 70H480M0 230H480M90 70V230M390 70V230"
          stroke="#1d2739"
          strokeWidth="2"
        />
        <g fill="#0d121c" stroke="#26334b">
          <rect x="40" y="105" width="90" height="120" />
          <rect x="350" y="105" width="90" height="120" />
          <rect x="192" y="142" width="96" height="58" fill="#141b28" />
          <path d="M192 158H288" />
        </g>
        <g textAnchor="middle" fontFamily="monospace">
          <text x="240" y="176" fill="#b7d4f5" fontSize="8.5" fontWeight="700">
            {scene.text}
          </text>
          <text x="240" y="189" fill="#7288ab" fontSize="5.4">
            {scene.small}
          </text>
        </g>
      </g>
    </svg>
  );
}
export function Camera({
  name,
  media,
  scene,
  morse,
  clock = "00:00:00",
}: Feed & { clock?: string }) {
  const file = useFile(media);
  const video = useRef<HTMLVideoElement>(null);
  const [zoom, scale] = useState(false),
    [turned, turn] = useState(false),
    [slow, speed] = useState(false),
    [paused, stop] = useState(false),
    [muted, mute] = useState(true),
    [table, show] = useState(false);
  const time = useClock(clock, paused);
  const film = !!file && !file.type.startsWith("image/"),
    knocks = !file && scene?.type === "knocks" ? scene.value : "";
  const lit = useKnocks(knocks, !paused, slow);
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
        <span className="rec">
          {paused ? "PAUSA" : "REC"} {time}
        </span>
      </figcaption>
      <div className="lens">
        {film ? (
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
        ) : file ? (
          <img src={file.url} alt={media.label} style={style} />
        ) : scene ? (
          <div style={style}>
            <Drawing scene={scene} lit={lit} />
          </div>
        ) : (
          <p className="soon">Pronto subiremos esta grabación.</p>
        )}
      </div>
      {(file || scene) && (
        <div className="choices">
          {toggle(paused, paused ? "Reanudar" : "Pausar", () => {
            if (paused) void video.current?.play();
            else video.current?.pause();
            stop(!paused);
          })}
          {(film || knocks) &&
            toggle(slow, "0,5×", () => {
              if (video.current) video.current.playbackRate = slow ? 1 : 0.5;
              speed(!slow);
            })}
          {film && toggle(!muted, "Sonido", () => mute(!muted))}
          {toggle(turned, "Rotar 180°", () => turn(!turned))}
          {toggle(zoom, "Zoom 2,5×", () => scale(!zoom))}
          {morse && toggle(table, "Tabla Morse", () => show(!table))}
          {knocks && <i className="pulse" data-on={lit} aria-hidden />}
        </div>
      )}
      {table && <Morse />}
      {!file && scene && (
        <small className="pending">
          Pronto subiremos esta grabación. Mientras tanto ves una recreación.
        </small>
      )}
    </figure>
  );
}

// ---------- Documentos
function Table({ block }: { block: Extract<Block, { type: "table" }> }) {
  const [query, set] = useState("");
  const plain = (s: string) =>
    s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const rows = block.rows
    .map((cells, i) => ({ cells, marked: block.marked?.includes(i) }))
    .filter((x) => plain(x.cells.join(" ")).includes(plain(query.trim())));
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
          {rows.map((x, i) => (
            <tr key={i} data-marked={x.marked}>
              {x.cells.map((cell, j) => (
                <td key={j}>{cell}</td>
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
  const [index, pick] = useState(0);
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
        <p className="slab zone" aria-live="polite">
          <b>{zone.name}</b>
          {zone.text}
        </p>
      )}
    </div>
  );
}
export function Blocks({
  blocks,
  paper,
  send,
}: {
  blocks: Block[];
  paper?: boolean;
  send?: (address: string) => void;
}) {
  return blocks.map((b, i) => {
    switch (b.type) {
      case "text":
        return (
          <p key={i} className="slab">
            {b.text}
          </p>
        );
      case "facts":
        return (
          <dl key={i} className={"slab" + (b.grid ? " grid-facts" : "")}>
            {b.items.map((x) => (
              <div key={x.name} data-live={!!x.send}>
                <dt>{x.name}</dt>
                <dd>{x.text}</dd>
                {x.send && send && (
                  <Button className="primary" onClick={() => send(x.send!)}>
                    Enviar dirección al despacho
                  </Button>
                )}
              </div>
            ))}
          </dl>
        );
      case "receipt":
        return (
          <div key={i} className="receipt">
            <b>{b.title}</b>
            {b.lines.map((x) => (
              <p key={x}>{x}</p>
            ))}
          </div>
        );
      case "morse":
        return (
          <div key={i} className="slab">
            <h3>{b.title}</h3>
            <Morse />
          </div>
        );
      case "table":
        return (
          <Table key={i} block={paper ? { ...b, search: undefined } : b} />
        );
      case "mail":
        return (
          <article key={i} className="mail">
            <div className="mail-head">
              <h3>{b.subject}</h3>
              <small>
                {b.from}
                <span>{b.date}</span>
              </small>
            </div>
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
            <p className="serif">
              {b.initials
                ? b.text.split("\n").map((line, j) => (
                    <span key={j}>
                      <b>{line[0]}</b>
                      {line.slice(1) + "\n"}
                    </span>
                  ))
                : b.text}
            </p>
            {b.note && <footer className="serif">{b.note}</footer>}
          </blockquote>
        );
      case "media":
        // En papel no hay nada que reproducir.
        return paper ? null : (
          <div key={i} className="slab medium">
            {b.media.kind !== "video" && <h3>{b.media.label}</h3>}
            {b.media.kind === "audio" ? (
              <Sound media={b.media} />
            ) : b.media.kind === "video" ? (
              <Camera name={b.media.label} media={b.media} />
            ) : (
              <Picture media={b.media} />
            )}
            {b.transcript && (
              <details open>
                <summary>Transcripción</summary>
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
