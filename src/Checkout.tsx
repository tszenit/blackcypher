import { useEffect, useState, type FormEvent } from "react";
import { CreditCard } from "lucide-react";
import { Button, Modal } from "./ui/base";
import { LegalLinks } from "./Legal";
import { getConfig, message, pesos, request, type Config } from "./service";
import { label, type CaseSchema } from "./data/caseSchema";

type Quote = { base: number; delivery: number; total: number; promo: string };
const regions = [
  "Arica y Parinacota",
  "Tarapacá",
  "Antofagasta",
  "Atacama",
  "Coquimbo",
  "Valparaíso",
  "Metropolitana",
  "O'Higgins",
  "Maule",
  "Ñuble",
  "Biobío",
  "La Araucanía",
  "Los Ríos",
  "Los Lagos",
  "Aysén",
  "Magallanes",
];
export function Checkout({
  c,
  kind,
  close,
  done,
}: {
  c: CaseSchema;
  kind: "digital" | "kit";
  close: () => void;
  done: (text: string) => void;
}) {
  const [quote, set] = useState<Quote>(),
    [config, configure] = useState<Config>(),
    [coupon, type] = useState(""),
    [applied, apply] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    getConfig().then(configure, () => {});
  }, []);
  useEffect(() => {
    let live = true;
    request<Quote>("quote", { id: c.id, kind, coupon: applied })
      .then((q) => live && set(q))
      .catch((e) => live && fail(message(e)));
    return () => {
      live = false;
    };
  }, [c.id, kind, applied]);
  const closed = config?.webpay === "" && quote?.total !== 0;
  async function pay(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !quote) return;
    const shipping = Object.fromEntries(new FormData(e.currentTarget));
    wait(true);
    fail("");
    try {
      const r = await request<{ done?: true; url: string; token: string }>(
        "buy",
        { id: c.id, kind, coupon: applied, total: quote.total, shipping },
      );
      if (r.done)
        return done(
          kind === "kit"
            ? "Pedido recibido. Puedes jugar ahora o esperar el sobre; el despacho está en Mi Cuenta."
            : "Listo. El caso ya es tuyo.",
        );
      // Webpay exige recibir el token por POST.
      const form = document.createElement("form");
      form.method = "post";
      form.action = r.url;
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = "token_ws";
      input.value = r.token;
      form.append(input);
      document.body.append(form);
      form.submit();
    } catch (err) {
      fail(message(err));
      wait(false);
    }
  }
  return (
    <Modal
      title={kind === "kit" ? "Pedir sobre físico" : "Comprar acceso digital"}
      close={close}
    >
      <form className="stack checkout" onSubmit={pay}>
        <b>{label(c)}</b>
        {closed && (
          <p role="status" className="accent">
            Las ventas abren pronto. Por ahora no se puede pagar.
          </p>
        )}
        {kind === "kit" && (
          <>
            <div className="kit-photo" />
            <small>
              Recibes el expediente impreso y un código para abrir el caso en la
              app. Si no quieres esperar, puedes jugar apenas pagues.
            </small>
            <label>
              Nombre de quien recibe
              <input name="name" required maxLength={80} autoComplete="name" />
            </label>
            <label>
              Teléfono
              <input
                name="phone"
                type="tel"
                required
                maxLength={20}
                pattern="\+?[0-9 ]{8,}"
                placeholder="+56 9 1234 5678"
                autoComplete="tel"
              />
            </label>
            <label>
              Dirección
              <input
                name="address"
                required
                maxLength={160}
                placeholder="Calle, número, depto."
                autoComplete="street-address"
              />
            </label>
            <div className="pair">
              <label>
                Comuna
                <input name="comuna" required maxLength={60} />
              </label>
              <label>
                Región
                <select name="region" defaultValue="Metropolitana">
                  {regions.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>
          </>
        )}
        <div className="row items-end">
          <label className="flex-1">
            Cupón
            <input
              value={coupon}
              maxLength={24}
              placeholder="Opcional"
              onChange={(e) => type(e.target.value.toUpperCase())}
            />
          </label>
          <Button
            disabled={!coupon.trim() || coupon.trim() === applied}
            onClick={() => apply(coupon.trim())}
          >
            Aplicar
          </Button>
        </div>
        {quote && (
          <div className="card stack gap-3">
            <div className="row">
              Precio
              <span>{pesos(quote.base)}</span>
            </div>
            {quote.promo && (
              <div className="row accent">
                {quote.promo}
                <span>
                  −{pesos(quote.base - (quote.total - quote.delivery))}
                </span>
              </div>
            )}
            {applied && !quote.promo && (
              <small className="red">El cupón no aplica a este producto.</small>
            )}
            {!!quote.delivery && (
              <div className="row">
                Despacho
                <span>{pesos(quote.delivery)}</span>
              </div>
            )}
            <div className="row">
              <strong>Total</strong>
              <strong className="accent text-lg">{pesos(quote.total)}</strong>
            </div>
          </div>
        )}
        {config?.webpay === "integration" && (
          <small className="accent">
            Modo de prueba: Webpay no hará cobros reales.
          </small>
        )}
        {error && <p role="alert">{error}</p>}
        <Button
          type="submit"
          className="primary"
          disabled={busy || !quote || closed}
        >
          <CreditCard size={18} />
          {busy
            ? "Conectando…"
            : quote?.total === 0
              ? "Confirmar sin costo"
              : "Pagar con Webpay"}
        </Button>
        <small className="text-center">
          Al comprar confirmas las condiciones de venta.
          <span className="flex justify-center">
            <LegalLinks />
          </span>
        </small>
      </form>
    </Modal>
  );
}
