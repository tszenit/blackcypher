import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Button } from "./base";
import type { Lock } from "../store";

export function Code({
  answer,
  action,
  lock = { fails: 0, until: 0 },
  record,
  success,
}: {
  answer: string;
  action: string;
  lock?: Lock;
  record: (lock: Lock) => void;
  success: () => void;
}) {
  const [digits, set] = useState<string[]>(Array(answer.length).fill("")),
    [state, mark] = useState<"" | "ok" | "bad">(""),
    [now, tick] = useState(Date.now);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const form = useRef<HTMLFormElement>(null);
  const reduce = useReducedMotion();
  const wait = Math.max(0, Math.ceil((lock.until - now) / 1000));
  useEffect(() => {
    if (lock.until <= Date.now()) return;
    const id = setInterval(() => {
      tick(Date.now());
      if (Date.now() >= lock.until) clearInterval(id);
    }, 300);
    return () => clearInterval(id);
  }, [lock.until]);
  function type(i: number, value: string) {
    const next = [...digits];
    if (!value) next[i] = "";
    else {
      const numbers = value.replace(/\D/g, "");
      if (!numbers) return;
      for (const n of numbers) if (i < answer.length) next[i++] = n;
    }
    set(next);
    mark("");
    form.current
      ?.querySelectorAll("input")
      [Math.min(i, answer.length - 1)].focus();
  }
  return (
    <form
      className="stack"
      ref={form}
      onSubmit={(e) => {
        e.preventDefault();
        if (wait || state === "ok") return;
        if (digits.join("") === answer) {
          mark("ok");
          timer.current = window.setTimeout(success, reduce ? 0 : 420);
          return;
        }
        const fails = lock.fails + 1;
        record(
          fails === 3
            ? { fails: 0, until: Date.now() + 30000 }
            : { fails, until: 0 },
        );
        tick(Date.now());
        mark("bad");
        set(digits.map(() => ""));
        form.current?.querySelector("input")?.focus();
      }}
    >
      <motion.div
        className={"digits " + state}
        animate={{ x: state === "bad" && !reduce ? [0, -9, 8, -5, 3, 0] : 0 }}
        transition={{ duration: 0.32 }}
      >
        {digits.map((digit, i) => (
          <input
            key={i}
            aria-label={"Dígito " + (i + 1)}
            inputMode="numeric"
            disabled={!!wait || state === "ok"}
            value={digit}
            onFocus={(e) => e.target.select()}
            onPaste={(e) => {
              e.preventDefault();
              type(i, e.clipboardData.getData("text"));
            }}
            onChange={(e) =>
              type(
                i,
                e.target.value.length === answer.length
                  ? e.target.value
                  : e.target.value.slice(-1),
              )
            }
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !digit && i) {
                e.preventDefault();
                type(i - 1, "");
              }
            }}
          />
        ))}
      </motion.div>
      <Button
        type="submit"
        className="primary"
        disabled={!!wait || digits.includes("") || state === "ok"}
      >
        {action}
      </Button>
      <small aria-live="polite" className="red text-center">
        {wait
          ? "Bloqueado por " + wait + " s"
          : state === "ok"
            ? "Acceso concedido"
            : (state === "bad" ? "Código incorrecto · " : "") +
              (3 - lock.fails) +
              (lock.fails === 2 ? " intento restante" : " intentos restantes")}
      </small>
    </form>
  );
}
