// Página aparte: el servidor la entrega solo al propietario y la app del cliente no la incluye.
import { createRoot } from "react-dom/client";
import { MotionConfig } from "framer-motion";
import "./styles/fonts";
import "./styles/theme.css";
import "./styles/studio.css";
import "./styles/case.css";
import { Panel } from "./Panel";
import { getConfig } from "./service";
import { BlackCypherLogo } from "./ui/base";
window.addEventListener("session-ended", () => location.assign("/"));
getConfig().catch(() => {});
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <div className="shell alone">
      <header>
        <div className="brand">
          <BlackCypherLogo />
          <strong className="metal wordmark">BLACK CYPHER</strong>
        </div>
        <a className="accent" href="/">
          Ver la app
        </a>
      </header>
      <main className="workspace">
        <Panel />
      </main>
    </div>
  </MotionConfig>,
);
