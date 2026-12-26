import { useId, useState, type ComponentProps } from "react";
import { Check } from "lucide-react";
import { Password } from "./base";
import { online } from "../service";

// En modo local, algunos visores bloquean el envío de formularios.
// El clic y Enter se atienden aquí sin depender del evento submit.
export function AccountForm({
  onAction,
  ...props
}: Omit<ComponentProps<"form">, "onSubmit"> & {
  onAction: (form: HTMLFormElement) => void;
}) {
  return (
    <form
      {...props}
      method="post"
      onSubmit={(e) => {
        e.preventDefault();
        onAction(e.currentTarget);
      }}
      onClick={(e) => {
        if (online || !(e.target instanceof Element)) return;
        const button = e.target.closest<HTMLButtonElement>(
          'button[type="submit"]',
        );
        if (!button || button.form !== e.currentTarget) return;
        e.preventDefault();
        if (
          !button.disabled &&
          (e.currentTarget.noValidate || e.currentTarget.reportValidity())
        )
          onAction(e.currentTarget);
      }}
      onKeyDown={(e) => {
        if (
          online ||
          e.key !== "Enter" ||
          e.nativeEvent.isComposing ||
          !(e.target instanceof HTMLInputElement)
        )
          return;
        e.preventDefault();
        if (!e.repeat)
          e.currentTarget
            .querySelector<HTMLButtonElement>('button[type="submit"]')
            ?.click();
      }}
    />
  );
}

type PasswordState = {
  error: string;
  mismatch: string;
  matching: boolean;
  remaining: number;
};
function inspect(data: FormData, final: boolean): PasswordState {
  const password = String(data.get("password") ?? ""),
    repeat = String(data.get("repeat") ?? "");
  const short = password.trim().length < 10;
  return {
    error:
      final && !password
        ? "Escribe una contraseña."
        : short && (final || repeat)
          ? "Usa al menos 10 caracteres sin contar los espacios de los extremos."
          : "",
    mismatch: repeat
      ? password !== repeat
        ? "Las contraseñas no coinciden."
        : ""
      : final
        ? "Repite tu contraseña para confirmarla."
        : "",
    matching: !!repeat && !short && password === repeat,
    remaining: Math.max(0, 10 - password.trim().length),
  };
}
export function usePasswordCheck() {
  const [state, set] = useState<PasswordState>();
  return {
    state,
    clear: () => set(undefined),
    preview: (form: HTMLFormElement) => set(inspect(new FormData(form), false)),
    validate: (data: FormData) => {
      const next = inspect(data, true);
      set(next);
      return next.error ? "password" : next.mismatch ? "repeat" : "";
    },
  };
}
export function NewPasswordFields({
  state,
  label = "Contraseña",
}: {
  state?: PasswordState;
  label?: string;
}) {
  const id = useId(),
    left = state?.remaining ?? 10;
  return (
    <>
      <Password
        fresh
        label={label}
        invalid={!!state?.error}
        description={id + "-size"}
      />
      <small
        id={id + "-size"}
        className={state?.error ? "field-error" : "length-hint"}
        role={state?.error ? "alert" : undefined}
      >
        {state?.error ||
          (left === 10
            ? "Usa al menos 10 caracteres."
            : left === 0
              ? "Longitud suficiente."
              : left === 1
                ? "Falta 1 carácter."
                : "Faltan " + left + " caracteres.")}
      </small>
      <Password
        name="repeat"
        label="Repite tu contraseña"
        fresh
        invalid={!!state?.mismatch}
        description={id + "-match"}
      />
      <div
        className="match-feedback"
        id={id + "-match"}
        aria-live="polite"
        aria-atomic="true"
      >
        {state?.mismatch ? (
          <span className="field-error" role="alert">
            {state.mismatch}
          </span>
        ) : state?.matching ? (
          <span className="match-ok">
            <Check size={16} />
            Las contraseñas coinciden.
          </span>
        ) : null}
      </div>
    </>
  );
}
