import { motion, useReducedMotion } from "framer-motion";
import { useEffect } from "react";
import { BlackCypherLogo } from "./ui/base";
import { useCase, useNav } from "./nav";
export function CaseLaunchOverlay() {
  const { c } = useCase();
  const reduce = useReducedMotion();
  useEffect(() => {
    const id = setTimeout(
      () => useNav.setState({ launch: false }),
      reduce ? 0 : 2100,
    );
    return () => clearTimeout(id);
  }, [reduce]);
  return (
    <motion.div
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="overlay scan font-mono"
    >
      <div className="center relative overflow-hidden p-8">
        <motion.div
          className="seal"
          animate={{ rotate: [-120, -28, -35, 0], scale: [0.8, 1, 1, 1.05] }}
          transition={{ duration: 1 }}
        >
          <BlackCypherLogo size={94} />
        </motion.div>
        <motion.div
          className="accent mt-5 tracking-widest"
          initial={{ clipPath: "inset(0 100% 0 0)" }}
          animate={{ clipPath: "inset(0 0% 0 0)" }}
          transition={{ delay: 0.5, duration: 0.55 }}
        >
          EXPEDIENTE #{c.id}
        </motion.div>
        <motion.div
          className="gold absolute w-full h-px"
          initial={{ y: -150 }}
          animate={{ y: 155 }}
          transition={{ delay: 0.22, duration: 1 }}
        />
        <h1 className="relative">
          {c.title}
          <motion.span
            className="absolute inset-0 bg-black"
            animate={{ x: "120%" }}
            transition={{ delay: 1, duration: 0.45 }}
          />
        </h1>
        <motion.b
          className="stamp"
          initial={{ opacity: 0, scale: 2.4, rotate: -14 }}
          animate={{ opacity: 1, scale: 1, rotate: -7 }}
          transition={{ delay: 1.25, duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        >
          ACCESO CONCEDIDO
        </motion.b>
      </div>
    </motion.div>
  );
}
export function GlitchOverlay({ text }: { text: string }) {
  return (
    <motion.div
      aria-hidden
      className="glitch"
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ duration: 1.4, times: [0, 0.06, 0.8, 1] }}
    >
      <div>
        <span className="tag red-tag">Alerta de seguridad</span>
        <b>{text}</b>
      </div>
    </motion.div>
  );
}
