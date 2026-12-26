import { Shell } from "./Shell";
import { createRoot } from "react-dom/client";
import { useState, useCallback, useEffect } from "react";
import { AnimatePresence, MotionConfig, useReducedMotion } from "framer-motion";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource/caveat/latin-600.css";
import "./styles/theme.css";
import "./styles/studio.css";
import { restore, useAccount, useStore } from "./store";
import { online, message, request, type Profile } from "./service";
import { Legal, LegalLinks, legalTitles, type LegalPage } from "./Legal";
import { useNav } from "./nav";
import { AuthScreen } from "./Auth";
import { Change, AppSplashScreen, Button } from "./ui/base";
const legal = online && (location.pathname.slice(1) as LegalPage);
// Quien entra con Google o tenía cuenta antes acepta aquí la versión vigente.
function Consent() {
  const { user, update, logout } = useAccount();
  const [error, set] = useState("");
  return (
    <main className="narrow stack p-8">
      <h1>Antes de entrar</h1>
      <p>
        Revisa y acepta los Términos y la Política de privacidad de Black
        Cypher.
      </p>
      <div className="flex">
        <LegalLinks />
      </div>
      {error && <p role="alert">{error}</p>}
      <Button
        className="primary"
        onClick={async () => {
          try {
            update(await request<Profile>("preferences", { terms: true }));
          } catch (e) {
            set(message(e));
          }
        }}
      >
        Tengo 14 años o más y acepto
      </Button>
      <Button
        onClick={async () => {
          await request("logout").catch(() => {});
          logout();
        }}
      >
        Salir de {user.email}
      </Button>
    </main>
  );
}
// app.blackcypher.cl/panel abre Administración. El permiso lo decide siempre el servidor.
const panel =
  online && (location.pathname === "/panel" || location.hash === "#panel");
function Home() {
  const { user } = useAccount();
  useEffect(() => {
    if (panel && user.owner) useNav.getState().go("Administración");
  }, [user.owner]);
  return online && !user.terms ? <Consent /> : <Shell />;
}
function App() {
  const reduce = useReducedMotion();
  const [intro, set] = useState(!reduce),
    [ready, loaded] = useState(!online),
    [error, warn] = useState(
      online && location.search === "?google=error"
        ? "No pudimos entrar con Google. Inténtalo de nuevo."
        : "",
    );
  const done = useCallback(() => set(false), []);
  const current = useStore((s) => s.current);
  useEffect(() => {
    function end() {
      useNav.setState({ launch: false });
      useNav.getState().go("Mis Casos", "");
      useStore.getState().logout();
      warn("Tu sesión terminó. Vuelve a iniciar sesión.");
    }
    window.addEventListener("session-ended", end);
    restore()
      .catch((err) => warn(message(err)))
      .finally(() => loaded(true));
    return () => window.removeEventListener("session-ended", end);
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {intro && <AppSplashScreen done={done} />}
      </AnimatePresence>
      {!intro &&
        (ready ? (
          <Change key={current} id={current}>
            {current ? (
              <Home />
            ) : (
              <>
                {error && (
                  <Button className="w-full red" onClick={() => warn("")}>
                    {error} ×
                  </Button>
                )}
                <AuthScreen />
              </>
            )}
          </Change>
        ) : (
          <div className="overlay">Conectando…</div>
        ))}
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(
  legal && legal in legalTitles ? (
    <main className="narrow stack p-8">
      <h1>{legalTitles[legal]}</h1>
      <Legal page={legal} />
      <a className="accent" href="/">
        Volver a Black Cypher
      </a>
    </main>
  ) : (
    <App />
  ),
);
