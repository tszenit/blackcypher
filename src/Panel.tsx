import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { printPage } from "./print";
import "./styles/card.css";
import { Admin } from "./Admin";
import { BlackCypherLogo, Button, Modal } from "./ui/base";
import { getConfig, message, pesos, request } from "./service";

type Promo = {
  id: number;
  name: string;
  type: string;
  value: number;
  kind: string;
  cases: string[];
  coupon: string;
  theme: string;
  banner: string;
  starts: number;
  ends: number;
  active: boolean;
};
type Order = {
  id: string;
  email: string;
  name: string | null;
  title: string;
  kind: string;
  amount: number;
  promo: string;
  method: string;
  status: string;
  auth: string | null;
  code: string | null;
  used: number | null;
  delivery: string;
  tracking: string;
  note: string;
  created: number;
  shipping: Record<string, string> | null;
};
type Data = {
  settings: Record<string, string | number>;
  promos: Promo[];
  shown?: number;
  orders: Order[];
  users: {
    id: string;
    name: string;
    email: string;
    owner: number;
    marketing: number;
    google: number;
    created: number | null;
    orders: number;
    spent: number;
    cards?: { title: string; code: string; state: string }[];
  }[];
  codes: {
    code: string;
    caseid: string;
    used: number | null;
    email?: string;
  }[];
  mails: {
    id: number;
    subject: string;
    audience: string;
    sent: number;
    total: number;
    created: number;
  }[];
  cases: {
    id: string;
    title: string;
    price: number;
    kitPrice: number;
    published: boolean;
  }[];
  totals: {
    sales: number;
    orders: number;
    pending: number;
    users: number;
    readers: number;
  };
  ready: { google: boolean; mail: boolean; webpay: string };
};
type Run = (op: string, data: object, done: string) => Promise<boolean>;
const tabs = [
  "Resumen",
  "Casos",
  "Precios",
  "Promociones",
  "Ventas",
  "Códigos",
  "Personas",
  "Correos",
  "Ajustes",
] as const;
const states: Record<string, string> = {
  paid: "PAGADO",
  pending: "PENDIENTE",
  failed: "NO PAGADO",
  refunded: "DEVUELTO",
};
const themes: [string, string][] = [
  ["", "Sin decoración"],
  ["anio-nuevo", "Año Nuevo"],
  ["san-valentin", "San Valentín"],
  ["fiestas-patrias", "Fiestas Patrias"],
  ["halloween", "Halloween"],
  ["cyber", "Cyber"],
  ["navidad", "Navidad"],
];
const day = (n: number | null) =>
  n ? new Date(n).toLocaleDateString("es-CL") : "Antes de la tienda";
// datetime-local trabaja en la hora del dispositivo.
const local = (n: number) =>
  new Date(n - new Date(n).getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
const values = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return new FormData(e.currentTarget);
};
function Badge({ on, children }: { on?: boolean; children: ReactNode }) {
  return <span className={on ? "badge gold" : "badge"}>{children}</span>;
}

function Summary({
  d,
  go,
}: {
  d: Data;
  go: (t: (typeof tabs)[number]) => void;
}) {
  const s = d.settings;
  const steps: [string, boolean][] = [
    [
      "Datos legales del vendedor",
      !!(s.business && s.rut && s.address && s.contact),
    ],
    ["Webpay con cobros reales", d.ready.webpay === "production"],
    ["Correo", d.ready.mail],
    ["Ingreso con Google", d.ready.google],
    ["Un caso publicado", d.cases.some((c) => c.published)],
  ];
  return (
    <>
      <div className="figures">
        {[
          ["Ventas", pesos(d.totals.sales)],
          ["Pedidos pagados", d.totals.orders],
          ["Sobres por preparar", d.totals.pending],
          ["Personas", d.totals.users],
        ].map(([t, v]) => (
          <div className="card" key={t}>
            <small>{t}</small>
            <strong className="block text-lg accent">{v}</strong>
          </div>
        ))}
      </div>
      <section className="card stack">
        <h2>Para abrir la tienda</h2>
        {steps.map(([t, ok]) => (
          <div className="row" key={t}>
            {t}
            <Badge on={ok}>{ok ? "LISTO" : "PENDIENTE"}</Badge>
          </div>
        ))}
        <small>
          Webpay, Google y el correo se activan con claves en el servidor. Nunca
          las escribas en el panel ni en un chat.
        </small>
        <Button className="gold self-start" onClick={() => go("Ajustes")}>
          Completar datos legales
        </Button>
      </section>
    </>
  );
}
function Prices({ d, run, busy }: { d: Data; run: Run; busy: boolean }) {
  if (!d.cases.length)
    return <p className="card">Crea un caso para definir sus precios.</p>;
  return d.cases.map((c) => (
    <form
      key={c.id + c.price + "-" + c.kitPrice}
      className="card stack"
      onSubmit={(e) => {
        const f = values(e);
        void run(
          "price",
          {
            id: c.id,
            price: Number(f.get("price")),
            kitPrice: Number(f.get("kitPrice")),
          },
          "Precio actualizado.",
        );
      }}
    >
      <div className="row">
        <h2>
          {c.id} · {c.title}
        </h2>
        <Badge>{c.published ? "PUBLICADO" : "BORRADOR"}</Badge>
      </div>
      <div className="duo">
        <label>
          Acceso digital (CLP) · 0 no se vende
          <input
            name="price"
            type="number"
            min={0}
            max={2000000}
            defaultValue={c.price}
            required
          />
        </label>
        <label>
          Sobre físico (CLP) · 0 no se vende
          <input
            name="kitPrice"
            type="number"
            min={0}
            max={2000000}
            defaultValue={c.kitPrice}
            required
          />
        </label>
      </div>
      <small>
        Con los dos en 0 y publicado, el caso es gratis para todas las cuentas.
      </small>
      <Button type="submit" className="gold self-start" disabled={busy}>
        Guardar precios
      </Button>
    </form>
  ));
}
function Promotions({ d, run, busy }: { d: Data; run: Run; busy: boolean }) {
  const [edit, open] = useState<Partial<Promo>>();
  const now = Date.now();
  if (edit)
    return (
      <form
        className="card stack"
        onSubmit={async (e) => {
          const f = values(e),
            get = (k: string) => String(f.get(k) ?? "");
          if (
            await run(
              "promo",
              {
                data: {
                  id: edit.id,
                  name: get("name"),
                  type: get("type"),
                  value: Number(get("value")),
                  kind: get("kind"),
                  cases: f.getAll("cases"),
                  coupon: get("coupon"),
                  theme: get("theme"),
                  banner: get("banner"),
                  starts: new Date(get("starts")).getTime(),
                  ends: new Date(get("ends")).getTime(),
                  active: f.has("active"),
                },
              },
              "Promoción guardada.",
            )
          )
            open(undefined);
        }}
      >
        <h2>{edit.id ? "Editar promoción" : "Nueva promoción"}</h2>
        <div className="duo">
          <label>
            Nombre
            <input
              name="name"
              required
              maxLength={60}
              defaultValue={edit.name}
              placeholder="Ej. Navidad detective"
            />
          </label>
          <label>
            Temporada
            <select name="theme" defaultValue={edit.theme}>
              {themes.map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tipo
            <select name="type" defaultValue={edit.type ?? "percent"}>
              <option value="percent">Porcentaje de descuento</option>
              <option value="amount">Monto de descuento (CLP)</option>
              <option value="price">Precio fijo (CLP)</option>
              <option value="none">Solo decoración y aviso</option>
            </select>
          </label>
          <label>
            Valor
            <input
              name="value"
              type="number"
              min={0}
              required
              defaultValue={edit.value ?? 20}
            />
          </label>
          <label>
            Aplica a
            <select name="kind" defaultValue={edit.kind}>
              <option value="all">Digital y sobres</option>
              <option value="digital">Solo digital</option>
              <option value="kit">Solo sobres</option>
            </select>
          </label>
          <label>
            Cupón · opcional
            <input
              name="coupon"
              maxLength={24}
              defaultValue={edit.coupon}
              placeholder="Vacío: se aplica a todos"
            />
          </label>
          <label>
            Desde
            <input
              name="starts"
              type="datetime-local"
              required
              defaultValue={local(edit.starts ?? now)}
            />
          </label>
          <label>
            Hasta
            <input
              name="ends"
              type="datetime-local"
              required
              defaultValue={local(edit.ends ?? now + 7 * 86400000)}
            />
          </label>
        </div>
        <label>
          Aviso en la app · opcional
          <input
            name="banner"
            maxLength={160}
            defaultValue={edit.banner}
            placeholder="Ej. 20 % en todos los casos hasta el domingo"
          />
        </label>
        {!!d.cases.length && (
          <fieldset className="stack gap-3">
            <legend>Casos · sin marcar aplica a todos</legend>
            {d.cases.map((c) => (
              <label key={c.id} className="check">
                <input
                  type="checkbox"
                  name="cases"
                  value={c.id}
                  defaultChecked={edit.cases?.includes(c.id)}
                />
                {c.title}
              </label>
            ))}
          </fieldset>
        )}
        <label className="check">
          <input
            type="checkbox"
            name="active"
            defaultChecked={edit.active ?? true}
          />
          Activa
        </label>
        <div className="pair">
          <Button onClick={() => open(undefined)}>Cancelar</Button>
          <Button type="submit" className="gold" disabled={busy}>
            Guardar promoción
          </Button>
        </div>
      </form>
    );
  return (
    <>
      <Button className="primary self-start" onClick={() => open({})}>
        Nueva promoción
      </Button>
      <small>
        La app muestra una sola promoción, con su contador: la activa que
        termina antes. Las demás quedan en espera y no cambian los precios. Los
        cupones funcionan aparte.
      </small>
      {!d.promos.length && (
        <p className="card">Aún no hay promociones programadas.</p>
      )}
      {d.promos.map((p) => (
        <section className="card stack" key={p.id}>
          <div className="row flex-wrap">
            <h2>{p.name}</h2>
            <Badge on={p.id === d.shown}>
              {!p.active
                ? "PAUSADA"
                : now < p.starts
                  ? "PROGRAMADA"
                  : now < p.ends
                    ? p.id === d.shown
                      ? "EN LA APP"
                      : p.coupon
                        ? "CUPÓN ACTIVO"
                        : "EN ESPERA"
                    : "TERMINADA"}
            </Badge>
          </div>
          <p>
            {p.type === "percent"
              ? p.value + " % de descuento"
              : p.type === "amount"
                ? pesos(p.value) + " de descuento"
                : p.type === "price"
                  ? "Precio fijo " + pesos(p.value)
                  : "Decoración y aviso"}
            {p.coupon && " · Cupón " + p.coupon} · {day(p.starts)} al{" "}
            {day(p.ends)}
          </p>
          <div className="flex gap-3">
            <Button className="gold" onClick={() => open(p)}>
              Editar
            </Button>
            <Button
              disabled={busy}
              onClick={() =>
                run("promo-delete", { id: p.id }, "Promoción eliminada.")
              }
            >
              Eliminar
            </Button>
          </div>
        </section>
      ))}
    </>
  );
}
// El folleto del sobre se imprime en una hoja y se dobla por la mitad.
function Card({ o }: { o: Order }) {
  return (
    <div className="leaflet">
      <div className="face front">
        <BlackCypherLogo size={46} />
        <strong>BLACK CYPHER</strong>
        <span>Código personal</span>
        <b>{o.code}</b>
      </div>
      <div className="face back">
        <strong>{o.title}</strong>
        <ol>
          <li>Abre la app Black Cypher o entra a {location.host}.</li>
          <li>Crea tu cuenta o inicia sesión.</li>
          <li>En Mi Cuenta escribe el código de esta tarjeta.</li>
        </ol>
        <small>Sirve una sola vez y en una sola cuenta.</small>
      </div>
    </div>
  );
}
function Sales({ d, run, busy }: { d: Data; run: Run; busy: boolean }) {
  const [adding, add] = useState(false),
    [refund, ask] = useState(""),
    [card, show] = useState<Order>();
  return (
    <>
      {card && (
        <Modal title="Folleto con el código" close={() => show(undefined)}>
          <Card o={card} />
          <Button className="primary mt-5 w-full" onClick={printPage}>
            Imprimir o guardar en PDF
          </Button>
          {createPortal(
            <div className="cardprint" aria-hidden>
              <Card o={card} />
            </div>,
            document.body,
          )}
        </Modal>
      )}
      <Button className="primary self-start" onClick={() => add(!adding)}>
        {adding ? "Cerrar registro" : "Registrar pago manual"}
      </Button>
      {adding && (
        <form
          className="card stack"
          onSubmit={async (e) => {
            const f = values(e);
            if (
              await run(
                "order",
                { ...Object.fromEntries(f), amount: Number(f.get("amount")) },
                "Pago registrado y producto asignado.",
              )
            )
              add(false);
          }}
        >
          <div className="duo">
            <label>
              Correo de la cuenta
              <input name="email" type="email" required />
            </label>
            <label>
              Caso
              <select name="id" required>
                {d.cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Producto
              <select name="kind">
                <option value="digital">Acceso digital</option>
                <option value="kit">Sobre físico</option>
              </select>
            </label>
            <label>
              Medio
              <select name="method">
                <option>Transferencia</option>
                <option>Efectivo</option>
                <option>Regalo</option>
              </select>
            </label>
            <label>
              Monto (CLP)
              <input name="amount" type="number" min={0} required />
            </label>
            <label>
              Nota
              <input name="note" maxLength={300} />
            </label>
          </div>
          <Button type="submit" className="gold" disabled={busy}>
            Registrar pago
          </Button>
        </form>
      )}
      {!d.orders.length && <p className="card">Aún no hay ventas.</p>}
      {d.orders.map((o) => (
        <section className="card stack gap-3" key={o.id}>
          <div className="row flex-wrap">
            <b>
              {o.title} · {o.kind === "kit" ? "Sobre" : "Digital"}
            </b>
            <Badge on={o.status === "paid"}>{states[o.status]}</Badge>
          </div>
          <p>
            <strong className="accent">{pesos(o.amount)}</strong> · {o.method} ·{" "}
            {new Date(o.created).toLocaleString("es-CL")}
            {o.promo && " · " + o.promo}
          </p>
          <small>
            {o.name ? o.name + " · " : ""}
            {o.email} · {o.id}
            {o.auth ? " · Autorización " + o.auth : ""}
            {o.note && " · " + o.note}
          </small>
          {o.kind === "kit" && o.status === "paid" && (
            <form
              className="stack gap-3"
              onSubmit={(e) =>
                run(
                  "ship",
                  { id: o.id, ...Object.fromEntries(values(e)) },
                  "Despacho actualizado.",
                )
              }
            >
              {o.shipping && (
                <p>
                  {o.shipping.name} · {o.shipping.phone}
                  <br />
                  {o.shipping.address}, {o.shipping.comuna}, {o.shipping.region}
                </p>
              )}
              <p>
                Código del folleto: <code className="accent">{o.code}</code>
                {o.used && " · Ya se usó: el caso está abierto en una cuenta."}
              </p>
              <Button className="self-start" onClick={() => show(o)}>
                Imprimir folleto
              </Button>
              <div className="duo">
                <select
                  name="delivery"
                  aria-label="Estado del despacho"
                  defaultValue={o.delivery}
                >
                  <option>Por preparar</option>
                  <option>Despachado</option>
                  <option>Entregado</option>
                </select>
                <input
                  name="tracking"
                  aria-label="Número de seguimiento"
                  placeholder="Número de seguimiento"
                  defaultValue={o.tracking}
                />
              </div>
              <Button type="submit" className="gold self-start" disabled={busy}>
                Guardar despacho
              </Button>
            </form>
          )}
          {o.status === "pending" && o.method === "Webpay" && (
            <Button
              className="self-start"
              disabled={busy}
              onClick={() => run("check", { id: o.id }, "Pago confirmado.")}
            >
              Verificar en Webpay
            </Button>
          )}
          {o.status === "paid" &&
            (refund === o.id ? (
              <div className="stack gap-3">
                <small>
                  Primero devuelve el dinero en el portal de Transbank o por
                  transferencia. Aquí se registra y se quita el acceso.
                </small>
                <div className="flex gap-3">
                  <Button
                    className="danger red"
                    disabled={busy}
                    onClick={() =>
                      run("refund", { id: o.id }, "Devolución registrada.")
                    }
                  >
                    Confirmar devolución
                  </Button>
                  <Button onClick={() => ask("")}>Cancelar</Button>
                </div>
              </div>
            ) : (
              <Button className="link self-start" onClick={() => ask(o.id)}>
                Registrar devolución
              </Button>
            ))}
        </section>
      ))}
    </>
  );
}
function Codes({ d, run, busy }: { d: Data; run: Run; busy: boolean }) {
  return (
    <>
      <form
        className="card stack"
        onSubmit={(e) => {
          const f = values(e);
          void run(
            "codes",
            { id: f.get("id"), count: Number(f.get("count")) },
            "Códigos creados.",
          );
        }}
      >
        <h2>Crear códigos para tarjetas o regalos</h2>
        <small>
          Cada pedido de sobre ya recibe su propio código en Ventas. Usa estos
          para ferias, tiendas o regalos.
        </small>
        <div className="duo">
          <label>
            Caso
            <select name="id" required>
              {d.cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Cantidad
            <input
              name="count"
              type="number"
              min={1}
              max={200}
              defaultValue={10}
            />
          </label>
        </div>
        <Button type="submit" className="gold" disabled={busy}>
          Crear códigos
        </Button>
      </form>
      {!!d.codes.length && (
        <section className="card stack gap-3">
          {d.codes.map((c) => (
            <div className="row" key={c.code}>
              <code>{c.code}</code>
              <small className="flex-1">{c.caseid}</small>
              <Badge on={!c.used}>
                {c.used ? "USADO" + (c.email ? " · " + c.email : "") : "LIBRE"}
              </Badge>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
function People({ d, write }: { d: Data; write: (id: string) => void }) {
  const [text, search] = useState("");
  const list = d.users.filter((u) =>
    (u.name + " " + u.email + " " + u.id)
      .toLowerCase()
      .includes(text.toLowerCase()),
  );
  return (
    <>
      <input
        type="search"
        aria-label="Buscar persona"
        placeholder="Buscar por nombre, correo o código"
        value={text}
        onChange={(e) => search(e.target.value)}
      />
      <small>
        {d.totals.users} personas · {d.totals.readers} aceptan novedades
      </small>
      {list.map((u) => (
        <section className="card row flex-wrap" key={u.id}>
          <div className="flex-1">
            <b>{u.name}</b>
            <small className="block">
              {u.email} · {u.id}
            </small>
            <small className="block">
              {day(u.created)} · {u.google ? "Google" : "Correo"} · {u.orders}{" "}
              compras · {pesos(u.spent)}
            </small>
          </div>
          {!!u.owner && <Badge on>PROPIETARIO</Badge>}
          {!!u.marketing && <Badge>NOVEDADES</Badge>}
          <Button onClick={() => write(u.id)}>Escribir</Button>
          {!!u.cards?.length && (
            <details className="w-full">
              <summary>Sus códigos</summary>
              <small className="block my-2">
                Cada código empieza a funcionar cuando compra el sobre.
              </small>
              {u.cards.map((c) => (
                <div className="row" key={c.title}>
                  <code>{c.code}</code>
                  <small className="flex-1">{c.title}</small>
                  <small>{c.state}</small>
                </div>
              ))}
            </details>
          )}
        </section>
      ))}
    </>
  );
}
function Mails({
  d,
  run,
  busy,
  to,
}: {
  d: Data;
  run: Run;
  busy: boolean;
  to: string;
}) {
  const person = d.users.find((u) => u.id === to);
  const [audience, select] = useState(to || "test"),
    [sure, confirm] = useState(false);
  return (
    <>
      <form
        className="card stack"
        onSubmit={(e) => {
          const f = values(e);
          if (audience === "marketing" && !sure) return confirm(true);
          confirm(false);
          void run(
            "mail",
            {
              audience,
              data: { subject: f.get("subject"), body: f.get("body") },
            },
            "Correo enviado.",
          );
        }}
      >
        <h2>Enviar correo</h2>
        {!d.ready.mail && (
          <p role="alert">Falta configurar el correo en el servidor.</p>
        )}
        <label>
          Para
          <select
            value={audience}
            onChange={(e) => {
              select(e.target.value);
              confirm(false);
            }}
          >
            <option value="test">Solo a mí, para probar</option>
            <option value="marketing">
              Quienes aceptan novedades ({d.totals.readers})
            </option>
            {person && (
              <option value={person.id}>
                {person.name} · {person.email}
              </option>
            )}
          </select>
        </label>
        <label>
          Asunto
          <input name="subject" required maxLength={120} />
        </label>
        <label>
          Mensaje
          <textarea
            name="body"
            rows={8}
            required
            maxLength={8000}
            placeholder="Hola, {nombre}. Tenemos un caso nuevo…"
          />
        </label>
        <small>
          {"{nombre}"} se reemplaza por el nombre de cada persona. Las novedades
          incluyen un enlace para dejar de recibirlas.
        </small>
        <Button
          type="submit"
          className={sure ? "primary" : "gold"}
          disabled={busy || !d.ready.mail}
        >
          {sure
            ? "Confirmar envío a " + d.totals.readers + " personas"
            : "Enviar"}
        </Button>
      </form>
      {d.mails.map((m) => (
        <section className="card row" key={m.id}>
          <div>
            <b>{m.subject}</b>
            <small className="block">
              {m.audience} · {new Date(m.created).toLocaleString("es-CL")}
            </small>
          </div>
          <Badge on={m.sent === m.total}>
            {m.sent} de {m.total}
          </Badge>
        </section>
      ))}
    </>
  );
}
function Settings({ d, run, busy }: { d: Data; run: Run; busy: boolean }) {
  const fields: [string, string, string][] = [
    ["business", "Nombre o razón social", "text"],
    ["rut", "RUT", "text"],
    ["address", "Dirección comercial", "text"],
    ["contact", "Correo de contacto", "email"],
    ["shipping", "Costo de despacho (CLP)", "number"],
    ["banner", "Aviso general en la app", "text"],
  ];
  return (
    <form
      className="card stack"
      onSubmit={(e) => {
        const f = Object.fromEntries(values(e));
        void run(
          "settings",
          { data: { ...f, shipping: Number(f.shipping) } },
          "Ajustes guardados.",
        );
      }}
    >
      <h2>Datos del negocio</h2>
      <small>
        Aparecen en los Términos y la Política de privacidad. Sin ellos no se
        puede vender.
      </small>
      {fields.map(([name, title, type]) => (
        <label key={name}>
          {title}
          <input
            name={name}
            type={type}
            min={type === "number" ? 0 : undefined}
            defaultValue={d.settings[name]}
          />
        </label>
      ))}
      <Button type="submit" className="gold" disabled={busy}>
        Guardar ajustes
      </Button>
    </form>
  );
}
export function Panel() {
  const [d, set] = useState<Data>(),
    [tab, go] = useState<(typeof tabs)[number]>("Resumen"),
    [status, tell] = useState(""),
    [to, address] = useState(""),
    [busy, wait] = useState(false);
  const run: Run = async (op, data, done) => {
    wait(true);
    tell("");
    try {
      set(await request<Data>("panel", { op, ...data }));
      tell(done);
      if (done) {
        await getConfig(true);
      }
      return true;
    } catch (e) {
      tell(message(e));
      return false;
    } finally {
      wait(false);
    }
  };
  // Al volver a una pestaña se piden datos frescos: el editor de casos usa otra acción.
  useEffect(() => {
    void run("", {}, "");
  }, [tab]);
  return (
    <div className="stack studio">
      <h1>Administración</h1>
      <div className="tabs">
        {tabs.map((t) => (
          <Button
            key={t}
            aria-current={t === tab ? "page" : undefined}
            className={t === tab ? "gold" : ""}
            onClick={() => {
              address("");
              go(t);
            }}
          >
            {t}
          </Button>
        ))}
      </div>
      {status && (
        <div role="status" className="card accent">
          {status}
        </div>
      )}
      {tab === "Casos" ? (
        <Admin />
      ) : !d ? (
        <p>Cargando…</p>
      ) : tab === "Resumen" ? (
        <Summary d={d} go={go} />
      ) : tab === "Precios" ? (
        <Prices d={d} run={run} busy={busy} />
      ) : tab === "Promociones" ? (
        <Promotions d={d} run={run} busy={busy} />
      ) : tab === "Ventas" ? (
        <Sales d={d} run={run} busy={busy} />
      ) : tab === "Códigos" ? (
        <Codes d={d} run={run} busy={busy} />
      ) : tab === "Personas" ? (
        <People
          d={d}
          write={(id) => {
            address(id);
            go("Correos");
          }}
        />
      ) : tab === "Correos" ? (
        <Mails key={to} d={d} run={run} busy={busy} to={to} />
      ) : (
        <Settings d={d} run={run} busy={busy} />
      )}
    </div>
  );
}
