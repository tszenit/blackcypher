import {
  AccountForm,
  NewPasswordFields,
  usePasswordCheck,
} from "./ui/AccountForm";
import {
  CircleUserRound,
  ChevronRight,
  Trash2,
  Printer,
  FileText,
  LockKeyhole,
} from "lucide-react";
import { useState } from "react";
import { Button, Password, Modal } from "./ui/base";
import { useAccount, manage } from "./store";
import { online, request, message } from "./service";
import { useCase, useNav } from "./nav";
import { label } from "./data/caseSchema";

export function Account() {
  const { user, update, logout } = useAccount();
  const { go } = useNav();
  const [modal, show] = useState(""),
    [error, set] = useState(""),
    [check, input] = useState(""),
    [busy, wait] = useState(false);
  const passwordCheck = usePasswordCheck();
  const deletion = modal === "Borrar cuenta";
  function close() {
    passwordCheck.clear();
    show("");
    input("");
    set("");
  }
  function leave(remove = false) {
    go("Mis Casos", "");
    useNav.setState({ launch: false });
    logout(remove);
  }
  return (
    <div className="narrow stack">
      <div className="card active flex gap-4 items-center">
        <CircleUserRound size={50} className="accent" />
        <div>
          <h2>{user.name}</h2>
          <p>{user.email}</p>
          <small className="badge mt-2">
            {user.owner
              ? "Propietario"
              : online
                ? "Cuenta conectada"
                : "Cuenta local"}
          </small>
          <code className="block mt-2">{user.id}</code>
        </div>
      </div>
      <div className="card">
        {[
          "Mis Casos",
          "Amigos",
          ...(user.owner && online ? ["Administración"] : []),
          "Cambiar contraseña",
          "Notificaciones",
        ].map((t) => (
          <Button
            className="row option w-full"
            key={t}
            onClick={() =>
              t === "Mis Casos" || t === "Amigos" || t === "Administración"
                ? go(t)
                : show(t)
            }
          >
            {t}
            <ChevronRight className="accent" size={18} />
          </Button>
        ))}
      </div>
      <section className="card danger stack">
        <h2>Sesión y privacidad</h2>
        <Button
          onClick={async () => {
            try {
              if (online) await request("logout");
              leave();
            } catch (e) {
              set(message(e));
            }
          }}
        >
          Cerrar sesión
        </Button>
        {!user.owner && (
          <Button className="red danger" onClick={() => show("Borrar cuenta")}>
            <Trash2 size={18} />
            Borrar cuenta
          </Button>
        )}
        {!modal && error && <p role="alert">{error}</p>}
      </section>
      {modal && (
        <Modal title={modal} close={close}>
          {modal === "Notificaciones" ? (
            <Button
              role="switch"
              aria-checked={user.alerts}
              onClick={() => update({ alerts: !user.alerts })}
            >
              Avisos de pistas · {user.alerts ? "Activados" : "Desactivados"}
            </Button>
          ) : (
            <AccountForm
              className="stack"
              noValidate
              onInput={(e) => {
                set("");
                if (!deletion) passwordCheck.preview(e.currentTarget);
              }}
              onAction={async (form) => {
                if (busy) return;
                const data = new FormData(form);
                const invalid = !deletion && passwordCheck.validate(data);
                if (!data.get("old"))
                  return set("Escribe tu contraseña actual.");
                if (invalid) {
                  const field = form.elements.namedItem(invalid);
                  if (field instanceof HTMLInputElement) field.focus();
                  return;
                }
                wait(true);
                try {
                  await manage(
                    user,
                    String(data.get("old")),
                    deletion ? undefined : String(data.get("password")),
                  );
                  if (deletion) leave(true);
                  else {
                    form.reset();
                    passwordCheck.clear();
                    set("Contraseña actualizada.");
                  }
                } catch (err) {
                  set(message(err));
                } finally {
                  wait(false);
                }
              }}
            >
              <Password label="Contraseña actual" name="old" />
              {deletion ? (
                <label>
                  Se borrarán tu cuenta, amistades y notas. Escribe ELIMINAR
                  para continuar.
                  <input
                    value={check}
                    onChange={(e) => input(e.target.value)}
                  />
                </label>
              ) : (
                <NewPasswordFields
                  label="Nueva contraseña"
                  state={passwordCheck.state}
                />
              )}
              {error && <p role="status">{error}</p>}
              <Button
                type="submit"
                disabled={busy || (deletion && check !== "ELIMINAR")}
                className="primary"
              >
                {deletion ? "Eliminar definitivamente" : "Guardar contraseña"}
              </Button>
            </AccountForm>
          )}
        </Modal>
      )}
    </div>
  );
}
export function Backup() {
  const { c, enter } = useCase();
  const [index, set] = useState(-1);
  const doc = c.base[index];
  return (
    <div className="narrow stack">
      <div className="center">
        <h1>Expediente del caso</h1>
        <p className="accent">{label(c)}</p>
      </div>
      <section className="card active center">
        <Printer className="accent" size={38} />
        <h2 className="accent">Documentos iniciales</h2>
        <p>
          Lee el informe antes de empezar. Puedes imprimir una copia o guardar
          los documentos en PDF.
        </p>
      </section>
      {c.base.map((d, i) => (
        <div key={d.title} className="card row">
          <FileText className="red" />
          <b className="flex-1">{d.title}.pdf</b>
          <Button className="gold text-sm" onClick={() => set(i)}>
            Imprimir
          </Button>
        </div>
      ))}
      <div className="card flex gap-4 items-center opacity-70">
        <LockKeyhole />
        <div>
          Evidencias Secretas y Pistas<p>Bloqueado hasta avanzar en la app</p>
        </div>
      </div>
      <Button className="primary" onClick={enter}>
        Entrar al Caso
      </Button>
      {doc && (
        <Modal title="Vista previa A4" close={() => set(-1)}>
          <article className="paper">
            <b>BLACK CYPHER / {label(c)}</b>
            <hr />
            <h2>{doc.title}</h2>
            {doc.plan && (
              <svg viewBox="0 0 620 408">
                <path stroke="#222" strokeWidth={4} fill="none" d={c.plan} />
                {c.rooms.map((a) => (
                  <text
                    key={a.name}
                    textAnchor="middle"
                    x={a.x + "%"}
                    y={a.y + "%"}
                  >
                    {a.name}
                  </text>
                ))}
              </svg>
            )}
            {doc.text}
          </article>
          <Button
            className="primary mt-4 w-full"
            onClick={() => window.print()}
          >
            Imprimir / Guardar PDF
          </Button>
        </Modal>
      )}
    </div>
  );
}
