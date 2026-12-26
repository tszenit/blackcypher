import { useState } from "react";
import {
  AccountForm,
  NewPasswordFields,
  usePasswordCheck,
} from "./ui/AccountForm";
import { motion } from "framer-motion";
import { ArrowRight, ShieldCheck, AlertCircle } from "lucide-react";
import { BlackCypherLogo, Button, Password, spring } from "./ui/base";
import { authenticate, temporary } from "./store";
import { message, online } from "./service";

export function AuthScreen() {
  const [signup, toggle] = useState(true),
    [error, set] = useState(""),
    [busy, wait] = useState(false),
    [email, changeEmail] = useState("");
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
    if (signup && !name) return problem("name", "Escribe tu nombre o alias.");
    if (!addr) return problem("email", "Escribe tu correo electrónico.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr))
      return problem(
        "email",
        "Revisa el correo. Usa un formato como nombre@dominio.cl.",
      );
    if (invalidPassword) return problem(invalidPassword);
    if (!pwd) return problem("password", "Ingresa tu contraseña.");
    mark("");
    wait(true);
    set("");
    try {
      await authenticate(signup, name, addr, pwd);
    } catch (err) {
      set(message(err));
    } finally {
      wait(false);
    }
  }
  return (
    <main className="gate">
      <div className="sky">
        <div className="skyCaption">
          <span className="kicker">BLACK CYPHER / INVESTIGACIONES</span>
          <h1>
            La verdad está
            <br />
            en los detalles.
          </h1>
          <div className="beam" />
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
              Nombre o alias
              <input
                name="name"
                aria-invalid={field === "name" || undefined}
                aria-describedby={field === "name" ? "access-error" : undefined}
                placeholder="Cómo quieres que te llamemos"
                autoComplete="nickname"
                required
                maxLength={60}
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
              aria-describedby={field === "email" ? "access-error" : undefined}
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
            <ArrowRight size={18} />
          </Button>
        </AccountForm>
        <small className="text-center">
          {signup ? "¿Ya tienes cuenta?" : "¿Primera vez aquí?"}{" "}
          <Button className="link" onClick={change}>
            {signup ? "Inicia sesión" : "Crea tu cuenta"}
          </Button>
        </small>
        <small className={temporary ? "mode memory-warning" : "mode"}>
          <ShieldCheck size={16} />
          {temporary
            ? "Modo temporal. Al recargar se perderán los datos locales. Para guardarlos, descarga el HTML y ábrelo en tu navegador con el almacenamiento permitido."
            : online
              ? "Cuenta conectada · Black Cypher"
              : "Cuenta local · Solo en este navegador o dispositivo"}
        </small>
      </section>
    </main>
  );
}
