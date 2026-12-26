import { Investigation } from "./Investigation";
import { CaseLaunchOverlay } from "./Launch";
import { AnimatePresence, LayoutGroup } from "framer-motion";
import { useState } from "react";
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
} from "lucide-react";
import { BlackCypherLogo, Button, Change, Modal, spring } from "./ui/base";
import { useNav, tabs, useCase } from "./nav";
import { label } from "./data/caseSchema";
import { Account, Backup } from "./Account";
import { Admin } from "./Admin";
import { Friends } from "./Social";
import { online } from "./service";
import { ShieldCheck } from "lucide-react";
import { Shop } from "./Shop";
const main = [
  "Mis Casos",
  ...tabs,
  "Respaldo PDF",
  "Catálogo",
  "Mi Cuenta",
  "Amigos",
] as const;
const icons = [
  Folder,
  LayoutGrid,
  FolderOpen,
  AudioLines,
  Users,
  SquareTerminal,
  FileText,
  LibraryBig,
  CircleUserRound,
  Users,
];
export function Shell() {
  const { page, launch, id } = useNav();
  const { c, r: record, user, go } = useCase();
  const r = c?.id === id ? record : undefined;
  const [mini, minimize] = useState(false),
    [focus, expand] = useState(false);
  const playing = tabs.some((x) => x === page);
  const back = "Mis Casos";
  function item(i: number, mobile = false) {
    const t = main[i],
      Icon = icons[i];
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
        {mobile && i === 8 ? "Perfil" : t}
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
          {item(0)}
          {item(7)}
          {item(9)}
          {r?.started && [1, 2, 3, 4, 5, 6].map((i) => item(i))}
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
          {item(8)}
        </aside>
      </LayoutGroup>
      <main className="workspace">
        <Change id={page}>
          {page === "Mi Cuenta" ? (
            <Account />
          ) : page === "Amigos" ? (
            <Friends />
          ) : page === "Administración" && user.owner && online ? (
            <Admin />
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
        <nav>{[0, 7, 9, 8].map((i) => item(i, true))}</nav>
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
