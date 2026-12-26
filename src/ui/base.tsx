import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Eye, EyeOff, X } from "lucide-react";

export const spring = {
  type: "spring",
  stiffness: 260,
  damping: 26,
} as const;

export function Button(props: ComponentProps<typeof motion.button>) {
  const reduce = useReducedMotion();
  return (
    <motion.button
      type="button"
      whileHover={reduce ? undefined : { y: -2 }}
      whileTap={reduce ? undefined : { scale: 0.98 }}
      {...props}
    />
  );
}

const strokes = [
  "M55 3 105 32V88L55 117 5 88V32ZM55 3 25 47 5 88 34 86 55 117 85 73 105 32 76 34 55 3M5 32 25 73 55 117M5 32 34 34M105 88 85 47 55 3M105 88 76 86",
  "M55 26 85 43V77L55 94 25 77V43Z",
  "M55 33 78 46V74L55 87 32 74V46Z",
  "M49 73 51 59A8 8 0 1 1 59 59L61 73Z",
];
export function BlackCypherLogo({ size = 40, draw = false }) {
  const id = useId();
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 110 120"
      fill="none"
      stroke={"url(#" + id + ")"}
      strokeWidth="2.6"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id={id} x2=".6" y2="1">
          <stop stopColor="#ffe4a6" />
          <stop offset="1" stopColor="#a37b40" />
        </linearGradient>
      </defs>
      {strokes.map((d, i) => (
        <motion.path
          key={i}
          d={d}
          fill={["#0a0a0b", undefined, "#b01c27", "#0a0a0b"][i]}
          stroke={i === 2 ? "#d9303d" : undefined}
          initial={draw ? { pathLength: 0 } : false}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.9 }}
        />
      ))}
    </svg>
  );
}

export function AppSplashScreen({ done }: { done: () => void }) {
  const [text, set] = useState("");
  useEffect(() => {
    const start = performance.now();
    const scramble = setInterval(() => {
      const shown = (performance.now() - start - 900) / 65;
      if (shown >= 0)
        set(
          Array.from("BLACK CYPHER", (letter, i) =>
            i < shown || letter === " "
              ? letter
              : Math.floor(Math.random() * 16)
                  .toString(16)
                  .toUpperCase(),
          ).join(""),
        );
    }, 45);
    const end = setTimeout(done, 2550);
    return () => {
      clearInterval(scramble);
      clearTimeout(end);
    };
  }, [done]);
  return (
    <motion.div
      className="overlay"
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <motion.div
        className="center"
        animate={{ scale: [1, 1, 1.06], opacity: [1, 1, 0] }}
        transition={{ times: [0, 0.65, 1], duration: 2.55 }}
      >
        <motion.div
          animate={{
            filter: [
              "drop-shadow(0 0 0 #b91c2600)",
              "drop-shadow(0 0 15px #b91c2699)",
              "drop-shadow(0 0 0 #b91c2600)",
            ],
          }}
          transition={{ duration: 1.4 }}
        >
          <BlackCypherLogo size={115} draw />
        </motion.div>
        <h1 className="metal h-10">{text}</h1>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9 }}
        >
          <motion.div
            className="gold h-px my-4"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.9, duration: 1 }}
          />
          <small className="font-mono">Abriendo el archivo…</small>
        </motion.div>
      </motion.div>
      <Button className="link absolute bottom-8" onClick={done}>
        Omitir
      </Button>
    </motion.div>
  );
}

export function Change({ id, children }: { id: string; children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={id}
        initial={reduce ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reduce ? 0 : 0.17 }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

export function Password({
  label = "Contraseña",
  name = "password",
  fresh = false,
  invalid = false,
  description = "",
}) {
  const [visible, show] = useState(false);
  const id = useId();
  return (
    <div className="password-input">
      <label htmlFor={id}>{label}</label>
      <span className="relative block">
        <input
          id={id}
          aria-invalid={invalid || undefined}
          aria-describedby={description || undefined}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={fresh ? "new-password" : "current-password"}
          maxLength={128}
          minLength={fresh ? 10 : 1}
          required
          className="pr-12"
        />
        <Button
          aria-label={(visible ? "Ocultar " : "Mostrar ") + label}
          className="link absolute right-1 top-0"
          onClick={() => show(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </Button>
      </span>
    </div>
  );
}

export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className="card active modal"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="row mb-4">
        <h2>{title}</h2>
        <Button aria-label="Cerrar" className="link" onClick={close}>
          <X />
        </Button>
      </div>
      {children}
    </dialog>
  );
}
