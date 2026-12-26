import { Investigation } from "./Investigation";
import { CaseLaunchOverlay } from "./Launch";
import { AnimatePresence, LayoutGroup } from "framer-motion";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Folder,
  LayoutGrid,
  FolderOpen,
  AudioLines,
  Users,
  SquareTerminal,
  FileText,
  LibraryBig,
  CircleUserRound,
  ChevronLeft,
  Minus,
  Square,
  X,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { BlackCypherLogo, Button, Change, Modal, spring } from "./ui/base";
import { useNav, pageOf, useCase, type Page } from "./nav";
import { catalog, label, sectionsOf } from "./data/caseSchema";
import { Account, Backup } from "./Account";
import { Panel } from "./Panel";
import { Friends } from "./Social";
import { getConfig, online, useConfig } from "./service";
import { ShieldCheck } from "lucide-react";
import { Shop } from "./Shop";
const sectionIcons = {
  Tablero: LayoutGrid,
  Evidencias: FolderOpen,
  Audios: AudioLines,
  Sospechosos: Users,
  Terminal: SquareTerminal,
  Documentos: FileText,
};
type Item = [page: Page, icon: LucideIcon, title?: string, mobile?: string];
const home: Item = ["Mis Casos", Folder],
  store: Item = ["Catálogo", LibraryBig],
  account: Item = ["Mi Cuenta", CircleUserRound, undefined, "Perfil"],
  friends: Item = ["Amigos", Users];
function Banner() {
  const text = useConfig((s) => s.config?.banner);
  return text ? (
    <div className="season card" role="note">
      <Sparkles size={18} />
      {text}
    </div>
  ) : null;
}
// Precios, promociones y temporadas llegan solos: al abrir, al volver a la app y cada minuto.
function useLive() {
  useEffect(() => {
    if (!online) return;
    const check = () => {
      if (!document.hidden) getConfig(true).catch(() => {});
    };
    check();
    const id = setInterval(check, 60000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
}
export function Shell() {
  useLive();
  const { page, launch, id } = useNav();
  const { c, r: record, user, go } = useCase();
  const r = c?.id === id ? record : undefined;
  const [mini, minimize] = useState(false),
    [focus, expand] = useState(false);
  const sections = c?.id === id && r ? sectionsOf(c) : [];
  const playing = sections.some((x) => pageOf(x) === page);
  const back = "Mis Casos";
  function item([t, Icon, title, short]: Item, mobile = false) {
    const selected = page === t;
    return (
      <Button
        key={t}
        aria-current={selected ? "page" : undefined}
        onClick={() => go(t)}
      >
        {selected && (
          <motion.span
            className="indicator"
            layoutId="activeNavIndicator"
            transition={spring}
          />
        )}
        <Icon />
        {(mobile && short) || title || t}
      </Button>
    );
  }
  return (
    <div className={focus ? "shell focus" : "shell"}>
      <AnimatePresence>
        {launch && c && r && <CaseLaunchOverlay />}
      </AnimatePresence>
      <header>
        <div className="brand">
          {!["Mis Casos", "Catálogo", "Mi Cuenta"].includes(page) && (
            <Button
              aria-label="Volver"
              className="link"
              onClick={() => go(back)}
            >
              <ChevronLeft />
            </Button>
          )}
          <BlackCypherLogo />
          <strong className="metal">BLACK CYPHER</strong>
        </div>
        <span className="hidden lg:block">
          {r && playing ? label(c) : page}
        </span>
        <div className="window hidden lg:flex">
          <Button aria-label="Minimizar" onClick={() => minimize(true)}>
            <Minus />
          </Button>
          <Button
            aria-label="Maximizar o restaurar"
            onClick={() => expand(!focus)}
          >
            <Square />
          </Button>
          <Button
            aria-label="Cerrar vista"
            onClick={() => {
              if (page === "Mis Casos") minimize(true);
              else go("Mis Casos");
            }}
          >
            <X />
          </Button>
        </div>
        <div className="lg:hidden">
          <Button
            className="link"
            aria-label="Mi Cuenta"
            onClick={() => go("Mi Cuenta")}
          >
            <CircleUserRound />
          </Button>
        </div>
      </header>
      <LayoutGroup id="desktop">
        <aside>
          {[home, store, friends].map((x) => item(x))}
          {r?.started && (
            <>
              {sections.map((x) =>
                item([pageOf(x), sectionIcons[x.kind], x.title]),
              )}
              {item(["Respaldo PDF", FileText])}
            </>
          )}
          <div className="flex-1" />
          {online && user.owner && (
            <Button
              aria-current={page === "Administración" ? "page" : undefined}
              className={page === "Administración" ? "gold" : ""}
              onClick={() => go("Administración")}
            >
              <ShieldCheck />
              Administración
            </Button>
          )}
          {item(account)}
        </aside>
      </LayoutGroup>
      <main className="workspace">
        {!playing &&
          page !== "Administración" &&
          !(page === "Catálogo" && catalog.length) && <Banner />}
        <Change id={page}>
          {page === "Mi Cuenta" ? (
            <Account />
          ) : page === "Amigos" ? (
            <Friends />
          ) : page === "Administración" && user.owner && online ? (
            <Panel />
          ) : page === "Respaldo PDF" && c && r ? (
            <Backup />
          ) : playing && c && r ? (
            !launch && <Investigation page={page} />
          ) : (
            <Shop library={page !== "Catálogo"} />
          )}
        </Change>
      </main>
      {["Mis Casos", "Catálogo", "Mi Cuenta", "Amigos"].includes(page) && (
        <nav>{[home, store, friends, account].map((x) => item(x, true))}</nav>
      )}
      {mini && (
        <Modal title="Black Cypher" close={() => minimize(false)}>
          <Button className="gold w-full" onClick={() => minimize(false)}>
            Restaurar ventana
          </Button>
        </Modal>
      )}
    </div>
  );
}
