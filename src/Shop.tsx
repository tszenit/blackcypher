import { useEffect, useState, type PointerEvent } from "react";
import {
  RefreshCw,
  Package,
  UsersRound,
  ArrowRight,
  FolderOpen,
} from "lucide-react";
import {
  catalog,
  label,
  sectionsOf,
  type CaseSchema,
  type Offer,
} from "./data/caseSchema";
import { BlackCypherLogo, Button } from "./ui/base";
import { Frame, Hero, Money } from "./Hero";
import { useCase, percent, useNav, pageOf } from "./nav";
import { loadCatalog } from "./store";
import { message, online, pesos, useConfig } from "./service";
import { Checkout } from "./Checkout";

const results: Record<string, string> = {
  aprobado: "Pago aprobado. El caso ya es tuyo.",
  sobre:
    "Pago aprobado. Prepararemos tu sobre; revisa el despacho en Mi Cuenta.",
  rechazado: "Webpay rechazó el pago. No se hizo ningún cobro.",
  anulado: "Cancelaste el pago. No se hizo ningún cobro.",
  pendiente:
    "Estamos confirmando tu pago con Webpay. Escríbenos si no aparece en unos minutos.",
};
// Webpay vuelve con ?pago=… y el aviso se muestra una sola vez.
let notice = online
  ? (results[new URLSearchParams(location.search).get("pago") ?? ""] ?? "")
  : "";
if (notice) history.replaceState(null, "", "/");
const pill = (o: Offer) =>
  "−" + Math.round((1 - o.total / o.base) * 100) + "% OFF";
// Inclina la ficha hacia el puntero. El movimiento reducido lo anula en CSS.
function tilt(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== "mouse") return;
  const card = e.currentTarget,
    box = card.getBoundingClientRect(),
    x = (e.clientX - box.left) / box.width,
    y = (e.clientY - box.top) / box.height;
  card.style.setProperty("--mx", x * 100 + "%");
  card.style.setProperty("--my", y * 100 + "%");
  card.style.setProperty("--rx", (0.5 - y) * 7 + "deg");
  card.style.setProperty("--ry", (x - 0.5) * 7 + "deg");
}
function level(e: PointerEvent<HTMLElement>) {
  e.currentTarget.style.setProperty("--rx", "0deg");
  e.currentTarget.style.setProperty("--ry", "0deg");
}
function Envelope({ c, status }: { c: CaseSchema; status: string }) {
  return (
    <div className={"dossier " + c.cover}>
      <span className="tag">
        Caso #{c.id}
        {c.level && " · Nivel " + c.level}
      </span>
      <span className="tag red-tag">{status}</span>
      <div className="envelope" aria-hidden>
        <svg viewBox="0 0 256 160" preserveAspectRatio="none">
          <path d="M0 0 128 84 256 0M0 160 98 64M256 160 158 64" />
        </svg>
        <span className="lacre">
          <BlackCypherLogo size={34} />
        </span>
        <span className="hand">Expediente {c.id}</span>
        <i>{c.cover === "tower" ? "Clasificado" : "Reservado"}</i>
      </div>
    </div>
  );
}
export function Shop({ library }: { library: boolean }) {
  const { user, go, update } = useCase();
  const [busy, wait] = useState(false),
    [info, set] = useState(notice),
    [buying, buy] = useState<{ c: CaseSchema; kind: "digital" | "kit" }>();
  const [kit, format] = useState(true);
  const version = useConfig((s) => s.config?.version);
  useEffect(() => {
    notice = "";
  }, []);
  useEffect(() => {
    if (version) loadCatalog().catch(() => {});
  }, [version]);
  const list = catalog.filter(
    (x) => !library || user.cases[x.id] || (x.price > 0 && x.available),
  );
  async function refresh() {
    wait(true);
    try {
      await loadCatalog();
      set(
        catalog.length
          ? "Catálogo actualizado."
          : "Aún no hay expedientes publicados.",
      );
    } catch (e) {
      set(message(e));
    } finally {
      wait(false);
    }
  }
  function view(x: CaseSchema) {
    const record = user.cases[x.id];
    if (!record)
      update({
        cases: {
          ...user.cases,
          [x.id]: {
            ready: true,
            started: false,
            solved: false,
            delivery: false,
            amount: 0,
            method: "Acceso digital",
            date: new Date().toLocaleString("es-CL"),
            notes: "",
            status: {},
            found: [],
          },
        },
      });
    if (record?.started) {
      useNav.setState({ launch: true });
      go(pageOf(sectionsOf(x)[0]), x.id);
    } else go("Respaldo PDF", x.id);
  }
  const kits = !library && list.some((x) => x.kitPrice);
  return (
    <div className="stack">
      {!library && !!list.length && <Hero />}
      <div className="row flex-wrap">
        <div>
          <h1>{library ? "Mis casos" : "Selecciona tu investigación"}</h1>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {kits && (
            <div className="segments format" role="group" aria-label="Formato">
              {(["digital", "kit"] as const).map((k) => {
                const on = kit === (k === "kit"),
                  from = Math.min(
                    ...list.map((x) => x.offers?.[k].total || Infinity),
                  );
                return (
                  <Button
                    key={k}
                    aria-pressed={on}
                    onClick={() => format(k === "kit")}
                  >
                    {on && <span className="indicator" />}
                    {k === "kit" ? "Sobre físico + app" : "Solo digital"}
                    {from < Infinity && <small>desde {pesos(from)}</small>}
                  </Button>
                );
              })}
            </div>
          )}
          {online && (
            <Button
              aria-label="Actualizar"
              title="Actualizar"
              onClick={refresh}
              disabled={busy}
            >
              <RefreshCw size={16} className={busy ? "animate-spin" : ""} />
            </Button>
          )}
        </div>
      </div>
      {info && (
        <div role="status" className="card accent">
          {info}
        </div>
      )}
      {!list.length ? (
        <>
          <Frame>
            <div className="upcoming">
              <div className="case-art" />
              <div className="stack relative">
                <div className="kicker">
                  {catalog.length ? "Expedientes disponibles" : "Próximamente"}
                </div>
                <h2>
                  {library
                    ? "Hola, " + user.name.split(" ")[0] + "."
                    : "Estamos terminando el primer caso."}
                </h2>
                <p>
                  {library
                    ? catalog.length
                      ? "Todavía no empiezas ninguno. Elige uno del catálogo y acá quedará guardado."
                      : "Todavía no hay casos publicados. Mientras tanto, invita a alguien para investigar juntos."
                    : "Falta revisar que cada pista calce. Cuando esté listo, aparecerá acá."}
                </p>
                {catalog.length ? (
                  <Button
                    className="primary self-start"
                    onClick={() => go("Catálogo")}
                  >
                    Ver el catálogo
                    <ArrowRight size={18} />
                  </Button>
                ) : (
                  <Button
                    className="primary self-start"
                    onClick={() => go("Amigos")}
                  >
                    <UsersRound size={19} />
                    Agregar amigos
                  </Button>
                )}
              </div>
            </div>
          </Frame>
          {!online && (
            <small>
              Estás en la versión local. Para recibir casos publicados y jugar
              con amigos desde otros dispositivos, accede a la versión
              conectada.
            </small>
          )}
          <div className="duo">
            <Button
              className="card tile"
              onClick={() => go(library ? "Catálogo" : "Mis Casos")}
            >
              <FolderOpen />
              <span>
                <strong>{library ? "Catálogo de casos" : "Mis casos"}</strong>
                <small>
                  {library
                    ? "Mira lo que hay para investigar."
                    : "Sigue donde quedaste."}
                </small>
              </span>
              <ArrowRight />
            </Button>
            <Button className="card tile" onClick={() => go("Amigos")}>
              <UsersRound />
              <span>
                <strong>Mi equipo</strong>
                <small>Invita a alguien con tu código.</small>
              </span>
              <ArrowRight />
            </Button>
          </div>
        </>
      ) : (
        <div className="products">
          {list.map((x) => {
            const item = user.cases[x.id];
            const kind = kits && kit && x.kitPrice ? "kit" : "digital",
              sale = kind === "kit" || !x.available,
              price = sale ? x.offers?.[kind] : undefined;
            return (
              <section
                key={x.id}
                className="card product"
                onPointerMove={tilt}
                onPointerLeave={level}
              >
                <Envelope
                  c={x}
                  status={
                    !x.available
                      ? "Confidencial"
                      : item?.solved
                        ? "Resuelto"
                        : item?.started
                          ? "En curso"
                          : "Disponible"
                  }
                />
                <div className="stack">
                  <div className="row">
                    <h2>{label(x)}</h2>
                    <small className="hours">{x.hours || x.category}</small>
                  </div>
                  <p>{x.summary}</p>
                  {item?.started && x.available && (
                    <progress
                      aria-label="Avance"
                      value={percent(item)}
                      max={100}
                    />
                  )}
                  <div className="buy">
                    {price && (
                      <div>
                        {price.total < price.base && (
                          <div className="flex items-center gap-2">
                            <s>{pesos(price.base)}</s>
                            <span className="tag red-tag">{pill(price)}</span>
                          </div>
                        )}
                        <Money value={price.total} />{" "}
                        <small className="font-mono">CLP</small>
                      </div>
                    )}
                    {x.available && (
                      <Button className="primary" onClick={() => view(x)}>
                        {item?.started ? "Abrir caso" : "Ver expediente"}
                        <ArrowRight size={17} />
                      </Button>
                    )}
                    {sale && (
                      <Button
                        className={x.available ? "" : "primary"}
                        onClick={() => buy({ c: x, kind })}
                      >
                        {kind === "kit" && <Package size={17} />}
                        {kind === "kit" ? "Pedir sobre" : "Comprar acceso"}
                      </Button>
                    )}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}
      {buying && (
        <Checkout
          {...buying}
          close={() => buy(undefined)}
          done={async (text) => {
            buy(undefined);
            await refresh();
            set(text);
          }}
        />
      )}
    </div>
  );
}
