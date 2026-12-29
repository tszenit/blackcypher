import {
  AccountForm,
  NewPasswordFields,
  usePasswordCheck,
} from "./ui/AccountForm";
import {
  CircleUserRound,
  ChevronRight,
  Trash2,
  Printer,
  FileText,
  LockKeyhole,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Password, Modal } from "./ui/base";
import { useAccount, manage, loadCatalog } from "./store";
import {
  online,
  request,
  message,
  pesos,
  trial,
  type Profile,
} from "./service";
import { LegalLinks } from "./Legal";
import { printPage } from "./print";
import { stage, useCase, useNav } from "./nav";
import { label } from "./data/caseSchema";

export type Purchase = {
  id: string;
  title: string;
  kind: string;
  amount: number;
  status: string;
  delivery: string;
  tracking: string;
  created: number;
  paid: number | null;
  auth: string | null;
  receipt: {
    type?: string;
    shares: number;
    each: number;
    card?: string;
  } | null;
};
const payments: Record<string, string> = {
  VD: "Débito",
  VP: "Prepago",
  VN: "Crédito, sin cuotas",
  VC: "Crédito, en cuotas",
  SI: "Crédito, 3 cuotas sin interés",
  S2: "Crédito, 2 cuotas sin interés",
  NC: "Crédito, cuotas sin interés",
};
// Webpay ya no muestra su propio comprobante: Transbank pide que lo muestre la tienda.
export function Receipt({ o }: { o: Purchase }) {
  const { receipt: r } = o;
  const rows = [
    ["Comercio", "Black Cypher"],
    ["Orden de compra", o.id],
    [
      "Producto",
      o.title + (o.kind === "kit" ? ", sobre físico" : ", acceso digital"),
    ],
    ["Monto", pesos(o.amount) + " CLP"],
    ["Fecha", new Date(o.paid ?? o.created).toLocaleString("es-CL")],
    ["Código de autorización", o.auth],
    ["Tipo de pago", r?.type && (payments[r.type] ?? r.type)],
    ["Cuotas", !!r?.shares && `${r.shares} de ${pesos(r.each)}`],
    ["Tarjeta", r?.card && "terminada en " + r.card.slice(-4)],
  ].filter(([, value]) => value);
  return (
    <dl className="receipt-list">
      {rows.map(([name, value]) => (
        <div key={String(name)}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
function Purchases() {
  const [list, set] = useState<Purchase[]>([]),
    [text, say] = useState("");
  useEffect(() => {
    request<Purchase[]>("purchases").then(set, (e) => say(message(e)));
  }, []);
  return (
    <section className="card stack">
      <h2>Mis compras</h2>
      <AccountForm
        className="stack gap-3"
        onAction={async (form) => {
          try {
            await request("redeem", { code: new FormData(form).get("code") });
            await loadCatalog();
            form.reset();
            say("Código aceptado. El caso está en el catálogo.");
          } catch (e) {
            say(message(e));
          }
        }}
      >
        <label>
          ¿Tienes un código del sobre?
          <input
            name="code"
            required
            pattern="[A-Z0-9]{5}-[A-Z0-9]{5}"
            title="Son 10 letras o números, como ABCDE-23456"
            maxLength={11}
            placeholder="ABCDE-23456"
            autoCapitalize="characters"
            spellCheck={false}
            onChange={(e) => {
              // El guion se pone solo y las minúsculas pasan a mayúsculas.
              const x = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
              e.target.value =
                x.slice(0, 5) + (x.length > 5 ? "-" + x.slice(5, 10) : "");
            }}
            className="font-mono"
            autoComplete="off"
          />
        </label>
        <Button type="submit" className="gold">
          Canjear código
        </Button>
      </AccountForm>
      {text && <p role="status">{text}</p>}
      {list.map((o) => (
        <div className="row flex-wrap" key={o.id}>
          <div>
            <b>{o.title}</b>
            <small className="block">
              {o.kind === "kit" ? "Sobre físico" : "Acceso digital"} ·{" "}
              {new Date(o.created).toLocaleDateString("es-CL")} · {o.id}
            </small>
            {o.delivery && (
              <small className="block accent">
                {o.delivery}
                {o.tracking && " · " + o.tracking}
              </small>
            )}
          </div>
          <span>{o.status === "refunded" ? "Devuelto" : pesos(o.amount)}</span>
          {o.auth && (
            <details className="w-full">
              <summary>Ver comprobante</summary>
              <Receipt o={o} />
            </details>
          )}
        </div>
      ))}
    </section>
  );
}
export function Account() {
  const { user, update, logout } = useAccount();
  const { go } = useNav();
  const [modal, show] = useState(""),
    [error, set] = useState(""),
    [check, input] = useState(""),
    [busy, wait] = useState(false);
  const passwordCheck = usePasswordCheck();
  const deletion = modal === "Borrar cuenta";
  function close() {
    passwordCheck.clear();
    show("");
    input("");
    set("");
  }
  function leave(remove = false) {
    go("Mis Casos", "");
    useNav.setState({ launch: false });
    logout(remove);
  }
  return (
    <div className="narrow stack">
      <div className="card active flex gap-4 items-center">
        <CircleUserRound size={50} className="accent" />
        <div>
          <h2>{user.name}</h2>
          <p>{user.email}</p>
          <small className="badge">
            {online && !trial ? "Cuenta conectada" : "Cuenta local"}
          </small>
          <code className="block mt-2">{user.id}</code>
        </div>
      </div>
      <div className="card">
        {[
          "Mis Casos",
          "Amigos",
          ...(!online || user.password ? ["Cambiar contraseña"] : []),
          "Notificaciones",
        ].map((t) => (
          <Button
            className="row option w-full"
            key={t}
            onClick={() =>
              t === "Mis Casos" || t === "Amigos" ? go(t) : show(t)
            }
          >
            {t}
            <ChevronRight className="accent" size={18} />
          </Button>
        ))}
      </div>
      {online && <Purchases />}
      <section className="card danger stack">
        <h2>Sesión y privacidad</h2>
        <Button
          onClick={async () => {
            try {
              if (online) await request("logout");
              leave();
            } catch (e) {
              set(message(e));
            }
          }}
        >
          Cerrar sesión
        </Button>
        <Button className="red danger" onClick={() => show("Borrar cuenta")}>
          <Trash2 size={18} />
          Borrar cuenta
        </Button>

        <div className="flex justify-center">
          <LegalLinks />
        </div>
        {!modal && error && <p role="alert">{error}</p>}
      </section>
      {modal && (
        <Modal title={modal} close={close}>
          {modal === "Notificaciones" ? (
            <div className="stack gap-3">
              <Button
                role="switch"
                aria-checked={user.alerts}
                onClick={() => update({ alerts: !user.alerts })}
              >
                Avisos de pistas · {user.alerts ? "Activados" : "Desactivados"}
              </Button>
              {online && (
                <Button
                  role="switch"
                  aria-checked={!!user.marketing}
                  onClick={async () => {
                    try {
                      update(
                        await request<Profile>("preferences", {
                          marketing: !user.marketing,
                        }),
                      );
                    } catch (e) {
                      set(message(e));
                    }
                  }}
                >
                  Novedades por correo ·{" "}
                  {user.marketing ? "Activadas" : "Desactivadas"}
                </Button>
              )}
              {error && <p role="alert">{error}</p>}
            </div>
          ) : (
            <AccountForm
              className="stack"
              noValidate
              onInput={(e) => {
                set("");
                if (!deletion) passwordCheck.preview(e.currentTarget);
              }}
              onAction={async (form) => {
                if (busy) return;
                const data = new FormData(form);
                const invalid = !deletion && passwordCheck.validate(data);
                const known = !(online && deletion && !user.password);
                if (known && !data.get("old"))
                  return set("Escribe tu contraseña actual.");
                if (invalid) {
                  const field = form.elements.namedItem(invalid);
                  if (field instanceof HTMLInputElement) field.focus();
                  return;
                }
                wait(true);
                try {
                  await manage(
                    user,
                    String(data.get("old")),
                    deletion ? undefined : String(data.get("password")),
                  );
                  if (deletion) leave(true);
                  else {
                    form.reset();
                    passwordCheck.clear();
                    set("Contraseña actualizada.");
                  }
                } catch (err) {
                  set(message(err));
                } finally {
                  wait(false);
                }
              }}
            >
              {!(online && deletion && !user.password) && (
                <Password label="Contraseña actual" name="old" />
              )}
              {deletion ? (
                <label>
                  Se borrarán tu cuenta, amistades y notas. Escribe ELIMINAR
                  para continuar.
                  <input
                    value={check}
                    onChange={(e) => input(e.target.value)}
                  />
                </label>
              ) : (
                <NewPasswordFields
                  label="Nueva contraseña"
                  state={passwordCheck.state}
                />
              )}
              {error && <p role="status">{error}</p>}
              <Button
                type="submit"
                disabled={busy || (deletion && check !== "ELIMINAR")}
                className="primary"
              >
                {deletion ? "Eliminar definitivamente" : "Guardar contraseña"}
              </Button>
            </AccountForm>
          )}
        </Modal>
      )}
    </div>
  );
}
export function Backup() {
  const { c, r, enter } = useCase();
  const [index, set] = useState(-1);
  const doc = c.base[index];
  return (
    <div className="narrow stack">
      <div className="center">
        <h1>Expediente del caso</h1>
        <p className="accent">{label(c)}</p>
      </div>
      <section className="card active center">
        <Printer className="accent" size={38} />
        <h2 className="accent">Documentos iniciales</h2>
        <p>
          Lee el informe antes de empezar. Puedes imprimir una copia o guardar
          los documentos en PDF.
        </p>
      </section>
      {c.base.map((d, i) => (
        <div key={d.title} className="card row">
          <FileText className="red" />
          <b className="flex-1">{d.title}.pdf</b>
          <Button className="gold text-sm" onClick={() => set(i)}>
            Imprimir
          </Button>
        </div>
      ))}
      <div className="card flex gap-4 items-center opacity-70">
        <LockKeyhole />
        <div>
          Evidencias secretas y pistas<p>Bloqueado hasta avanzar en la app</p>
        </div>
      </div>
      <Button className="primary" onClick={enter}>
        {stage(c, r).action}
      </Button>
      {doc && (
        <Modal title="Vista previa A4" close={() => set(-1)}>
          <article className="paper">
            <b>BLACK CYPHER / {label(c)}</b>
            <hr />
            <h2>{doc.title}</h2>
            {doc.plan && c.plan && (
              <svg viewBox="0 0 620 408">
                <path stroke="#222" strokeWidth={4} fill="none" d={c.plan} />
                {c.rooms?.map((a) => (
                  <text
                    key={a.name}
                    textAnchor="middle"
                    x={a.x + "%"}
                    y={a.y + "%"}
                  >
                    {a.name}
                  </text>
                ))}
              </svg>
            )}
            {doc.text}
          </article>
          <Button className="primary mt-4 w-full" onClick={printPage}>
            Imprimir / Guardar PDF
          </Button>
        </Modal>
      )}
    </div>
  );
}
