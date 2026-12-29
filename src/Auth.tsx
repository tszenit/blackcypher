import { useEffect, useState } from "react";
import {
  AccountForm,
  NewPasswordFields,
  usePasswordCheck,
} from "./ui/AccountForm";
import { motion } from "framer-motion";
import { ShieldCheck, AlertCircle } from "lucide-react";
import { BlackCypherLogo, Button, Password, spring } from "./ui/base";
import { authenticate, connect, temporary } from "./store";
import {
  getConfig,
  inApp,
  message,
  online,
  request,
  trial,
  type Config,
  type Profile,
} from "./service";
import { LegalLinks } from "./Legal";
import { canBrowse, openBrowser } from "./print";

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
    <path
      fill="#4285F4"
      d="M45 24.5c0-1.6-.1-2.7-.4-4H24v7.500h12c-.2 2-1.600 5-4.600 7l7 5.500c4.200-3.900 6.600-9.600 6.600-16z"
    />
    <path
      fill="#34A853"
      d="M24 46c6 0 11-2 14.600-5.300l-7-5.500c-1.900 1.300-4.400 2.200-7.600 2.200-5.900 0-10.800-3.900-12.600-9.200l-7.200 5.600C7.800 41 15.300 46 24 46z"
    />
    <path
      fill="#FBBC05"
      d="M11.400 28.200a13.500 13.500 0 0 1 0-8.500l-7.200-5.600a22 22 0 0 0 0 19.700z"
    />
    <path
      fill="#EA4335"
      d="M24 10.500c4.200 0 7 1.800 8.600 3.300l6.300-6.100C35 4.100 30 2 24 2 15.300 2 7.800 7 4.200 14.100l7.200 5.600c1.800-5.300 6.700-9.200 12.600-9.200z"
    />
  </svg>
);
// La app abre el navegador con la huella de una clave que solo ella conoce;
// el pase que vuelve no le sirve a nadie más.
async function google() {
  if (!inApp) return location.assign("/google");
  const hex = (b: Uint8Array) =>
      Array.from(b, (x) => x.toString(16).padStart(2, "0")).join(""),
    key = hex(crypto.getRandomValues(new Uint8Array(32)));
  localStorage.setItem("bc-google", key);
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key),
  );
  openBrowser(location.origin + "/google?app=" + hex(new Uint8Array(hash)));
}
// Recuperación de contraseña: pide el correo o, con el enlace recibido, la clave nueva.
function Recover({ token, back }: { token: string; back: () => void }) {
  const check = usePasswordCheck();
  const [text, say] = useState(""),
    [busy, wait] = useState(false);
  return (
    <AccountForm
      noValidate
      className="card active stack"
      onInput={(e) => token && check.preview(e.currentTarget)}
      onAction={async (form) => {
        if (busy) return;
        const data = new FormData(form);
        if (token && check.validate(data)) return;
        wait(true);
        try {
          if (token) {
            await connect(
              await request<Profile>("reset", {
                token,
                password: data.get("password"),
              }),
            );
            history.replaceState(null, "", "/");
          } else {
            await request("forgot", { email: data.get("email") });
            say(
              "Si ese correo tiene una cuenta, recibirás un enlace en unos minutos.",
            );
          }
        } catch (e) {
          say(message(e));
        } finally {
          wait(false);
        }
      }}
    >
      <h2>{token ? "Crea una contraseña nueva" : "Recupera tu cuenta"}</h2>
      {token ? (
        <NewPasswordFields state={check.state} />
      ) : (
        <label>
          Correo electrónico
          <input name="email" type="email" autoComplete="username" />
        </label>
      )}
      {text && <p role="status">{text}</p>}
      <Button type="submit" className="primary" disabled={busy}>
        {token ? "Guardar y entrar" : "Enviar enlace"}
      </Button>
      <Button className="link" onClick={back}>
        Volver
      </Button>
    </AccountForm>
  );
}

export function AuthScreen() {
  const [config, configure] = useState<Config>(),
    [recover, forgot] = useState(false),
    [token, use] = useState(
      online ? (location.hash.match(/^#clave=([0-9a-f]+)$/)?.[1] ?? "") : "",
    );
  useEffect(() => {
    if (online) getConfig().then(configure, () => {});
  }, []);
  const [signup, toggle] = useState(true),
    [error, set] = useState(""),
    [busy, wait] = useState(false),
    [email, changeEmail] = useState("");
  // La app instalada vuelve del navegador con #google=<pase>.
  useEffect(() => {
    const enter = () => {
      const ticket = location.hash.match(/^#google=([0-9a-f]+)$/)?.[1];
      if (!ticket) return;
      history.replaceState(null, "", "/");
      request<Profile>("google", {
        ticket,
        key: localStorage.getItem("bc-google"),
      })
        .then(connect)
        .catch((e) => set(message(e)));
    };
    enter();
    addEventListener("hashchange", enter);
    return () => removeEventListener("hashchange", enter);
  }, []);
  const check = usePasswordCheck();
  const [field, mark] = useState("");
  function change() {
    if (!busy) {
      set("");
      check.clear();
      mark("");
      toggle(!signup);
    }
  }
  async function access(form: HTMLFormElement) {
    if (busy) return;
    const data = new FormData(form);
    const invalidPassword = signup ? check.validate(data) : "";
    function problem(key: string, text = "") {
      mark(key);
      set(text);
      const input = form.elements.namedItem(key);
      if (input instanceof HTMLInputElement) {
        input.focus();
        input.scrollIntoView({ block: "center" });
      }
    }
    const name = String(data.get("name") ?? "").trim(),
      pwd = String(data.get("password")),
      addr = String(data.get("email") ?? email)
        .trim()
        .toLowerCase();
    if (signup && !name) return problem("name", "Elige un nombre de usuario.");
    if (!addr) return problem("email", "Escribe tu correo electrónico.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr))
      return problem(
        "email",
        "Revisa el correo. Usa un formato como nombre@dominio.cl.",
      );
    if (invalidPassword) return problem(invalidPassword);
    if (!pwd) return problem("password", "Ingresa tu contraseña.");
    if (signup && !data.get("terms"))
      return problem(
        "terms",
        "Acepta los Términos y la Política de privacidad para continuar.",
      );
    mark("");
    wait(true);
    set("");
    try {
      await authenticate(signup, name, addr, pwd, data.has("marketing"));
    } catch (err) {
      // El servidor dice cuál dato ya está ocupado: se marca ese campo.
      const text = message(err);
      if (signup && text.includes("nombre de usuario")) problem("name", text);
      else if (signup && text.includes("correo")) problem("email", text);
      else set(text);
    } finally {
      wait(false);
    }
  }
  return (
    <main className="gate">
      <div className="sky">
        <div className="skyCaption">
          <h1>
            La verdad está
            <br />
            en los detalles.
          </h1>
        </div>
      </div>
      <section className="auth stack">
        <div className="center">
          <BlackCypherLogo size={76} />
          <h1 className="metal">BLACK CYPHER</h1>
          <p>
            {signup
              ? "Crea tu cuenta de investigador"
              : "Qué bueno tenerte de vuelta"}
          </p>
        </div>
        {recover || token ? (
          <Recover
            token={token}
            back={() => {
              forgot(false);
              use("");
              history.replaceState(null, "", "/");
            }}
          />
        ) : (
          <>
            <div className="segments">
              {["Iniciar sesión", "Crear cuenta"].map((t, i) => (
                <Button
                  disabled={busy}
                  key={t}
                  aria-pressed={!!i === signup}
                  onClick={() => !!i !== signup && change()}
                >
                  {!!i === signup && (
                    <motion.span
                      className="indicator gold"
                      layoutId="auth"
                      transition={spring}
                    />
                  )}
                  {t}
                </Button>
              ))}
            </div>
            <AccountForm
              noValidate
              className="card active stack"
              onAction={access}
              aria-busy={busy}
              onInput={(e) => {
                set("");
                mark("");
                if (signup) check.preview(e.currentTarget);
              }}
            >
              {signup && (
                <label>
                  Nombre de usuario
                  <input
                    name="name"
                    aria-invalid={field === "name" || undefined}
                    aria-describedby={
                      field === "name" ? "access-error" : undefined
                    }
                    placeholder="Único, de 3 a 20 caracteres"
                    autoComplete="nickname"
                    required
                    maxLength={20}
                  />
                </label>
              )}
              {field === "name" && error && (
                <small id="access-error" className="field-error" role="alert">
                  {error}
                </small>
              )}
              <label>
                Correo electrónico
                <input
                  name="email"
                  aria-invalid={field === "email" || undefined}
                  aria-describedby={
                    field === "email" ? "access-error" : undefined
                  }
                  type="email"
                  value={email}
                  placeholder="nombre@dominio.cl"
                  onChange={(e) => changeEmail(e.target.value)}
                  autoCapitalize="none"
                  required
                  autoComplete="username"
                  maxLength={254}
                />
              </label>
              {field === "email" && error && (
                <small id="access-error" className="field-error" role="alert">
                  {error}
                </small>
              )}
              {signup ? (
                <NewPasswordFields state={check.state} />
              ) : (
                <Password
                  invalid={field === "password"}
                  description={field === "password" ? "access-error" : ""}
                />
              )}
              {signup && (
                <>
                  <label className="check">
                    <input
                      type="checkbox"
                      name="terms"
                      aria-invalid={field === "terms" || undefined}
                    />
                    Tengo 14 años o más y acepto los Términos y la Política de
                    privacidad
                  </label>
                  {online && (
                    <label className="check">
                      <input type="checkbox" name="marketing" />
                      Quiero recibir novedades y promociones por correo
                    </label>
                  )}
                </>
              )}
              {error && field !== "email" && field !== "name" && (
                <div id="access-error" role="alert" className="form-error">
                  <AlertCircle size={18} />
                  {error}
                </div>
              )}
              <Button type="submit" disabled={busy} className="primary">
                {busy
                  ? signup
                    ? "Creando tu cuenta…"
                    : "Verificando…"
                  : signup
                    ? "Crear mi cuenta"
                    : "Entrar a Black Cypher"}
              </Button>
              {config?.google && (!inApp || canBrowse) && (
                <>
                  <div className="divider">o</div>
                  <Button onClick={google}>
                    <GoogleMark />
                    Continuar con Google
                  </Button>
                </>
              )}
              {!signup && config?.mail && (
                <Button className="link" onClick={() => forgot(true)}>
                  Olvidé mi contraseña
                </Button>
              )}
            </AccountForm>
            <small className="text-center">
              {signup ? "¿Ya tienes cuenta?" : "¿Primera vez aquí?"}{" "}
              <Button className="link" onClick={change}>
                {signup ? "Inicia sesión" : "Crea tu cuenta"}
              </Button>
            </small>
          </>
        )}
        <div className="flex justify-center">
          <LegalLinks />
        </div>
        <small className={temporary ? "mode memory-warning" : "mode"}>
          <ShieldCheck size={16} />
          {temporary
            ? "Modo temporal. Al recargar se perderán los datos locales. Para guardarlos, descarga el HTML y ábrelo en tu navegador con el almacenamiento permitido."
            : online && !trial
              ? "Cuenta conectada · Black Cypher"
              : "Cuenta local · Solo en este navegador o dispositivo"}
        </small>
      </section>
    </main>
  );
}
