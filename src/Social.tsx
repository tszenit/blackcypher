import { AccountForm } from "./ui/AccountForm";
import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  UserPlus,
  UsersRound,
  BookOpen,
  Send,
} from "lucide-react";
import { Button, Modal } from "./ui/base";
import { read, write, localAccounts, useAccount } from "./store";
import { online, request, message } from "./service";
import { useCase } from "./nav";

type Friend = {
  name: string;
  id: string;
  state: "received" | "sent" | "friend";
};
type Link = { from: string; to: string; accepted: boolean };
type Action = "invite" | "accept" | "remove";

async function contacts(
  me: string,
  op?: Action,
  id?: string,
): Promise<Friend[]> {
  if (online) return request("friends", { op, id });
  const users = Object.values(localAccounts());
  const links = read<Link[]>("bc-links", []);
  if (op && id) {
    if (!users.some((u) => u.id === id))
      throw Error("Código no encontrado en este dispositivo.");
    if (me === id) throw Error("Ese es tu propio código.");
    const i = links.findIndex(
      (x) => (x.from === id && x.to === me) || (x.from === me && x.to === id),
    );
    if (op === "invite") {
      if (i !== -1) throw Error("Ya existe una solicitud o una amistad.");
      links.push({ from: me, to: id, accepted: false });
    } else if (i >= 0 && op === "accept" && links[i].to === me)
      links[i].accepted = true;
    else if (i >= 0 && op === "remove") links.splice(i, 1);
    write("bc-links", links);
  }
  const list: Friend[] = [];
  for (const l of links) {
    if (l.from !== me && l.to !== me) continue;
    const other = users.find((u) => u.id === (me === l.from ? l.to : l.from));
    if (other)
      list.push({
        id: other.id,
        name: other.name,
        state: l.accepted ? "friend" : me === l.to ? "received" : "sent",
      });
  }
  return list;
}
export function Friends() {
  const { user } = useAccount();
  const [list, set] = useState<Friend[]>([]),
    [id, input] = useState(""),
    [status, say] = useState(""),
    [remove, confirm] = useState<Friend>(),
    [busy, wait] = useState(false);
  useEffect(() => {
    let alive = true;
    const update = () =>
      contacts(user.id)
        .then((l) => {
          if (alive) set(l);
        })
        .catch((e) => {
          if (alive) say(message(e));
        });
    update();
    const t = setInterval(update, 10000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [user.id]);
  async function change(op: Action, code: string) {
    wait(true);
    try {
      set(await contacts(user.id, op, code));
      say(
        op === "invite"
          ? "Solicitud enviada."
          : op === "accept"
            ? "Ya son amigos."
            : "Lista actualizada.",
      );
      input("");
    } catch (e) {
      say(message(e));
    } finally {
      wait(false);
      confirm(undefined);
    }
  }
  return (
    <div className="stack">
      <div>
        <div className="kicker">Red de investigadores</div>
        <h1>Amigos</h1>
      </div>
      <div className="duo">
        <div className="card active stack">
          <h2>Tu código de investigador</h2>
          <div className="row">
            <code className="accent text-lg">{user.id}</code>
            <Button
              aria-label="Copiar código"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(user.id);
                  say("Código copiado.");
                } catch {
                  say("Selecciona el código y cópialo manualmente.");
                }
              }}
            >
              <Copy size={17} />
            </Button>
          </div>
          <small>
            {online
              ? "Comparte tu código con alguien de confianza. Tu correo es privado."
              : "Modo local. Para probarlo, crea otra cuenta en este mismo dispositivo. Las solicitudes entre dispositivos necesitan el servidor."}
          </small>
        </div>
        <AccountForm
          className="card stack"
          onAction={() => {
            change("invite", id.trim().toUpperCase());
          }}
        >
          <label>
            Código de tu amigo
            <input
              value={id}
              required
              maxLength={24}
              placeholder="BC-…"
              className="font-mono"
              onChange={(e) => input(e.target.value)}
            />
          </label>
          <Button
            disabled={busy || !id.trim()}
            className="primary"
            type="submit"
          >
            <UserPlus size={18} />
            Enviar solicitud
          </Button>
        </AccountForm>
      </div>
      {status && (
        <small role="status" className="accent">
          {status}
        </small>
      )}
      {(["received", "sent", "friend"] as const).map((s, i) => {
        const items = list.filter((f) => f.state === s);
        if (!items.length && i !== 2) return null;
        return (
          <section key={s} className="card stack">
            <h2>
              {
                ["Solicitudes recibidas", "Solicitudes enviadas", "Mis amigos"][
                  i
                ]
              }{" "}
              · {items.length}
            </h2>
            {!items.length && (
              <div className="center py-6">
                <UsersRound className="accent" size={42} />
                <p>Aquí verás a tus compañeros cuando acepten tu solicitud.</p>
              </div>
            )}
            {items.map((f) => (
              <div className="row flex-wrap" key={f.id}>
                <div>
                  <b>{f.name}</b>
                  <small className="block font-mono">{f.id}</small>
                </div>
                <div className="flex gap-2">
                  {i === 0 && (
                    <Button
                      disabled={busy}
                      className="gold"
                      onClick={() => change("accept", f.id)}
                    >
                      <Check size={16} />
                      Aceptar
                    </Button>
                  )}
                  <Button
                    disabled={busy}
                    onClick={() =>
                      i === 2 ? confirm(f) : change("remove", f.id)
                    }
                  >
                    {["Rechazar", "Cancelar", "Eliminar"][i]}
                  </Button>
                </div>
              </div>
            ))}
          </section>
        );
      })}
      {remove && (
        <Modal title="Eliminar amistad" close={() => confirm(undefined)}>
          <p>
            ¿Quieres eliminar a {remove.name}? Se borrarán sus notas
            compartidas.
          </p>
          <Button
            className="primary w-full mt-5"
            onClick={() => change("remove", remove.id)}
          >
            Confirmar eliminación
          </Button>
        </Modal>
      )}
    </div>
  );
}
type Note = { id: number; author: string; body: string };
export function Team() {
  const { user, c } = useCase();
  const [show, open] = useState(false),
    [list, set] = useState<Friend[]>([]),
    [friend, select] = useState(""),
    [notes, render] = useState<Note[]>([]),
    [error, fail] = useState(""),
    [text, edit] = useState("");
  useEffect(() => {
    if (!show) return;
    contacts(user.id)
      .then((l) => set(l.filter((f) => f.state === "friend")))
      .catch((e) => fail(message(e)));
  }, [show, user.id]);
  useEffect(() => {
    if (!show || !friend) return;
    let live = true;
    const refresh = () =>
      request<Note[]>("notes", { id: c.id, friend })
        .then((n) => {
          if (live) render(n);
        })
        .catch((e) => {
          if (live) {
            fail(message(e));
            render([]);
          }
        });
    refresh();
    const t = setInterval(refresh, 5000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [friend, c.id, show]);
  return (
    <>
      <Button onClick={() => open(true)}>
        <BookOpen size={17} />
        Libreta compartida
      </Button>
      {show && (
        <Modal
          title="Libreta compartida"
          close={() => {
            open(false);
            select("");
            render([]);
            edit("");
          }}
        >
          <div className="stack">
            {!list.length ? (
              <p>Agrega un amigo para intercambiar pistas en este caso.</p>
            ) : (
              <label>
                Compañero de investigación
                <select
                  value={friend}
                  onChange={(e) => {
                    select(e.target.value);
                    edit("");
                    render([]);
                    fail("");
                  }}
                >
                  <option value="">Elige un amigo</option>
                  {list.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} · {f.id}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {friend && (
              <>
                <small>
                  Ambos verán las últimas 60 notas de este caso. Tus notas
                  personales se mantienen privadas.
                </small>
                <div className="overflow-auto max-h-52">
                  {notes.map((n) => (
                    <p key={n.id} className="mb-3">
                      <b className="accent">
                        {n.author === user.id
                          ? "Tú"
                          : list.find((f) => f.id === friend)?.name}{" "}
                        ·{" "}
                      </b>
                      {n.body}
                    </p>
                  ))}
                </div>
                <textarea
                  placeholder="¿Qué descubriste?"
                  aria-label="Pista para compartir"
                  value={text}
                  maxLength={1200}
                  onChange={(e) => edit(e.target.value)}
                />
                <Button
                  className="primary"
                  disabled={!text.trim()}
                  onClick={async () => {
                    try {
                      render(
                        await request("notes", { id: c.id, friend, text }),
                      );
                      edit("");
                    } catch (e) {
                      fail(message(e));
                    }
                  }}
                >
                  <Send size={18} />
                  Compartir pista
                </Button>
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </Modal>
      )}
    </>
  );
}
