import { Dossier } from "./Dossier";
import { Investigation } from "./Investigation";
import { CaseLaunchOverlay } from "./Launch";
import { AnimatePresence, LayoutGroup } from "framer-motion";
import { useEffect } from "react";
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
  type LucideIcon,
} from "lucide-react";
import { BlackCypherLogo, Button, Change, spring } from "./ui/base";
import { useNav, pageOf, useCase, type Page } from "./nav";
import { label, sectionsOf } from "./data/caseSchema";
import { Account, Backup } from "./Account";
import { Friends } from "./Social";
import { getConfig, online, useConfig } from "./service";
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
    <p className="season" role="note">
      {text}
    </p>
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
  const { c, r: record, go, patch } = useCase();
  const r = c?.id === id ? record : undefined;
  const sections = c?.id === id && r ? sectionsOf(c) : [];
  const playing = sections.some((x) => pageOf(x) === page);
  // Al continuar, el caso se abre en la última sección que se estaba mirando.
  useEffect(() => {
    if (playing && r && r.page !== page) patch({ page });
  }, [playing, page]);
  if (c?.dossier && r && c.id === id)
    if (page === "Respaldo PDF" || page === "Expediente") return <Dossier />;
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
    <div className="shell">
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
          <strong className="metal wordmark">BLACK CYPHER</strong>
        </div>
        <span className="hidden lg:block">
          {r && playing ? label(c) : page}
        </span>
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
          {item(account)}
        </aside>
      </LayoutGroup>
      <main className="workspace">
        {page === "Mis Casos" && <Banner />}
        <Change id={page}>
          {page === "Mi Cuenta" ? (
            <Account />
          ) : page === "Amigos" ? (
            <Friends />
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
    </div>
  );
}
