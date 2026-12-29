import { useEffect, useState } from "react";
import {
  RefreshCw,
  Package,
  Printer,
  UsersRound,
  ArrowRight,
  FolderOpen,
} from "lucide-react";
import { catalog, label, type CaseSchema, type Offer } from "./data/caseSchema";
import { BlackCypherLogo, Button, Modal } from "./ui/base";
import { Frame, Hero, Money } from "./Hero";
import { openCase, percent, stage, useCase } from "./nav";
import { loadCatalog } from "./store";
import { message, online, pesos, request, useConfig } from "./service";
import { Checkout } from "./Checkout";
import { Receipt, type Purchase } from "./Account";

const before = "Si quieres los papeles en mano, imprímelos antes de empezar.";
const results: Record<string, string> = {
  aprobado: "Pago aprobado. El caso ya es tuyo. " + before,
  sobre:
    "Pago aprobado. Prepararemos tu sobre. Puedes jugar ahora o esperar a que llegue; el despacho está en Mi Cuenta.",
  rechazado:
    "Webpay rechazó el pago y no se hizo ningún cobro. Revisa los datos y el cupo de tu tarjeta, o prueba con otra.",
  anulado: "Cancelaste el pago. No se hizo ningún cobro.",
  pendiente:
    "Estamos confirmando tu pago con Webpay. Escríbenos si no aparece en unos minutos.",
};
// Webpay vuelve con ?pago=… y el aviso se muestra una sola vez.
const back = new URLSearchParams(online ? location.search : "");
let notice = results[back.get("pago") ?? ""] ?? "",
  order = notice && back.get("orden");
if (notice) history.replaceState(null, "", "/");
const pill = (o: Offer) =>
  "−" + Math.round((1 - o.total / o.base) * 100) + "% OFF";
function Cover({ c }: { c: CaseSchema }) {
  const [broken, fail] = useState("");
  if (c.photo && c.photo !== broken)
    return (
      <div className="dossier portrait" aria-hidden>
        <img src={c.photo} alt="" onError={() => fail(c.photo!)} />
        <span className="lacre">
          <BlackCypherLogo size={34} />
        </span>
      </div>
    );
  return (
    <div className={"dossier " + c.cover} aria-hidden>
      <div className="envelope">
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
  const { user, go } = useCase();
  const [busy, wait] = useState(false),
    [info, set] = useState(notice),
    [bought, keep] = useState<Purchase>(),
    [turn] = useState(order),
    [early, start] = useState<CaseSchema>(),
    [buying, buy] = useState<{ c: CaseSchema; kind: "digital" | "kit" }>();
  const [kit, format] = useState(true);
  const version = useConfig((s) => s.config?.version);
  useEffect(() => {
    notice = order = "";
    if (turn)
      request<Purchase[]>("purchases").then(
        (list) => keep(list.find((o) => o.id === turn)),
        () => {},
      );
  }, []);
  useEffect(() => {
    if (version) loadCatalog().catch(() => {});
  }, [version]);
  const list = catalog.filter(
    (x) =>
      !library ||
      user.cases[x.id] ||
      x.waiting ||
      (x.available && !!(x.price || x.kitPrice)),
  );
  async function play(c: CaseSchema) {
    wait(true);
    try {
      await request("play", { id: c.id });
      await loadCatalog();
      set("El caso ya es tuyo. " + before);
    } catch (e) {
      set(message(e));
    } finally {
      start(undefined);
      wait(false);
    }
  }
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
  const kits = !library && list.some((x) => x.kitPrice);
  return (
    <div className="stack">
      {!library && !!list.length && <Hero />}
      <div className="row flex-wrap">
        <div className="flex items-center gap-2">
          <h1>{library ? "Mis casos" : "Selecciona tu investigación"}</h1>
          {online && (
            <Button
              aria-label="Actualizar"
              title="Actualizar"
              className="link"
              onClick={refresh}
              disabled={busy}
            >
              <RefreshCw size={16} className={busy ? "animate-spin" : ""} />
            </Button>
          )}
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
        </div>
      </div>
      {info && (
        <div role="status" className="card accent">
          {info}
          {turn && !bought && <small className="block">Orden {turn}</small>}
          {bought && <Receipt o={bought} />}
        </div>
      )}
      {!list.length ? (
        <>
          <Frame>
            <div className="upcoming">
              <div className="case-art" />
              <div className="stack relative">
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
            const item = user.cases[x.id],
              now = stage(x, item);
            const kind =
                x.kitPrice && (!x.price || (kits && kit)) ? "kit" : "digital",
              sale = !x.waiting && !x.available,
              price = sale ? x.offers?.[kind] : undefined;
            return (
              <section key={x.id} className="card product">
                <Cover c={x} />
                <div className="stack">
                  <div>
                    <h2>{label(x)}</h2>
                    <small>
                      {[
                        x.level && "Nivel " + x.level.toLowerCase(),
                        x.hours || x.category,
                        x.available
                          ? now.note
                          : x.waiting && "ya compraste el sobre",
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </small>
                  </div>
                  <p>{x.summary}</p>
                  {item?.started && x.available && !x.dossier && (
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
                            <small className="off">{pill(price)}</small>
                          </div>
                        )}
                        <Money value={price.total} />{" "}
                        <small className="font-mono">CLP</small>
                      </div>
                    )}
                    {x.available && (
                      <Button className="primary" onClick={() => openCase(x)}>
                        {now.action}
                      </Button>
                    )}
                    {x.waiting && !x.available && (
                      <Button className="primary" onClick={() => start(x)}>
                        Jugar ahora
                      </Button>
                    )}
                    {x.available && x.dossier && (
                      <Button onClick={() => openCase(x, "Respaldo PDF")}>
                        <Printer size={17} />
                        Ver expediente
                      </Button>
                    )}
                    {sale && (
                      <Button
                        className="primary"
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
      {early && (
        <Modal
          title="Jugar sin esperar el sobre"
          close={() => start(undefined)}
        >
          <p>
            Tu sobre va en camino. Si juegas ahora, el caso queda en tu cuenta y
            el código del sobre se da por usado. Si es un regalo, mejor espera a
            que llegue.
          </p>
          <Button
            className="primary mt-5 w-full"
            disabled={busy}
            onClick={() => play(early)}
          >
            Jugar ahora
          </Button>
        </Modal>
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
