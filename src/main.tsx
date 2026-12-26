import { Shell } from "./Shell";
import { createRoot } from "react-dom/client";
import { useState, useCallback, useEffect } from "react";
import { AnimatePresence, MotionConfig, useReducedMotion } from "framer-motion";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./styles/theme.css";
import "./styles/studio.css";
import { restore, useStore } from "./store";
import { online, message } from "./service";
import { useNav } from "./nav";
import { AuthScreen } from "./Auth";
import { Change, AppSplashScreen, Button } from "./ui/base";
function App() {
  const reduce = useReducedMotion();
  const [intro, set] = useState(!reduce),
    [ready, loaded] = useState(!online),
    [error, warn] = useState("");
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
              <Shell />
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
createRoot(document.getElementById("root")!).render(<App />);
