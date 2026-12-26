import { useEffect, useState, useRef, type FormEvent } from "react";
import { FileUp, Plus, Download, ShieldCheck } from "lucide-react";
import { request, message } from "./service";
import { loadCatalog } from "./store";
import { Button, Modal } from "./ui/base";
import type { CaseSchema } from "./data/caseSchema";

type Row = { data: CaseSchema; published: boolean; revision: number };
function exportFile(c: CaseSchema) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(c, null, 2)], { type: "application/json" }),
  );
  link.download = "expediente-" + c.id + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function create(e: FormEvent<HTMLFormElement>): CaseSchema {
  const d = new FormData(e.currentTarget);
  const get = (name: string) => String(d.get(name) ?? "").trim();
  const suspects = get("suspects")
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => {
      const [name, role, story] = line.split("|").map((s) => s.trim());
      if (!name || !role || !story)
        throw Error(
          "Cada persona necesita nombre, ocupación y declaración separados por |.",
        );
      return { name, role, story };
    });
  if (suspects.length < 2) throw Error("Agrega al menos dos sospechosos.");
  const title = get("title"),
    summary = get("summary"),
    pin = get("pin"),
    solution = get("solution"),
    trap = get("trap"),
    keyword = get("keyword").toUpperCase();
  return {
    id: get("id"),
    title,
    category: get("category"),
    cover: get("cover"),
    price: 0,
    available: true,
    summary,
    keyword,
    pin,
    culprit: get("culprit"),
    solution,
    trap,
    truth: get("truth"),
    falseEnding: get("falseEnding"),
    plan: "M4 4H616V404H4ZM4 202H120M160 202H460M500 202H616M300 4V202M300 260V404M190 202V330H240M365 202V330H470V202",
    rooms: [
      { name: "Archivo", x: 23, y: 24, text: get("evidence") },
      {
        name: "Oficina",
        x: 74,
        y: 24,
        text: "En la mesa hay una nota. «Acceso remoto · " + keyword + "».",
      },
      {
        name: "Recepción",
        x: 16,
        y: 74,
        text:
          "El número " +
          trap +
          " aparece en una copia sin firma. Verifica el original.",
      },
    ],
    base: [
      {
        title: "Informe inicial",
        text:
          summary +
          "\n\nIdentifica al responsable y recupera el código original de cuatro cifras. Investiga el plano y contrasta las declaraciones.",
        plan: true,
      },
    ],
    docs: [
      { title: "Acta de inspección", text: get("evidence") },
      {
        title: "Grabación recuperada",
        secret: true,
        text: "La grabación está invertida. Reprodúcela en reversa para obtener el PIN del escritorio.",
      },
    ],
    suspects,
    tracks: [
      { name: "Registro dañado.wav", reverse: "Clave de escritorio · " + pin },
    ],
    cameras: [
      { name: "CAM-01 · Oficina", photo: "office" },
      { name: "CAM-02 · Archivo", photo: "room" },
    ],
    desktop: {
      Correo: "Comprueba el acta de inspección antes de emitir el veredicto.",
      Papelera: "Copia sin validar · " + trap,
      Documentos: get("evidence"),
      "Informe original": "Folio validado · " + solution,
    },
  };
}
export function Admin() {
  const [rows, list] = useState<Row[]>([]),
    [status, tell] = useState(""),
    [busy, wait] = useState(false),
    [editor, edit] = useState<"new" | "json" | "">(""),
    [json, write] = useState(""),
    [source, choose] = useState<Row>(),
    [confirm, show] = useState<Row>();
  const input = useRef<HTMLInputElement>(null);
  async function run(op?: string, row?: Row, data?: CaseSchema) {
    wait(true);
    tell("");
    try {
      const next = await request<Row[]>("admin", {
        op,
        id: row?.data.id,
        revision: row?.revision,
        data,
      });
      list(next);
      show(undefined);
      edit("");
      choose(undefined);
      if (op) {
        tell(
          op === "save"
            ? "Borrador guardado. Solo tú puedes verlo."
            : op === "publish"
              ? "Caso publicado. Ya está disponible en el catálogo."
              : "Caso retirado del catálogo.",
        );
        await loadCatalog();
      }
    } catch (e) {
      show(undefined);
      tell(message(e));
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void run();
  }, []);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const c = editor === "new" ? create(e) : JSON.parse(json);
      if (source && source.data.id !== c.id)
        throw Error("No cambies el identificador de un borrador existente.");
      void run("save", source, c);
    } catch (err) {
      tell(
        err instanceof SyntaxError
          ? "El JSON no es válido. Revisa las comas y comillas."
          : message(err),
      );
    }
  }
  return (
    <div className="stack studio">
      <div className="row flex-wrap">
        <div>
          <div className="kicker">Acceso exclusivo</div>
          <h1>Administración de casos</h1>
        </div>
        <ShieldCheck className="accent" size={32} />
      </div>
      {!editor && (
        <>
          <div className="flex gap-3 flex-wrap">
            <Button
              disabled={busy}
              className="primary"
              onClick={() => {
                edit("new");
                tell("");
              }}
            >
              <Plus size={18} />
              Crear caso
            </Button>
            <Button disabled={busy} onClick={() => input.current?.click()}>
              <FileUp size={18} />
              Importar JSON
            </Button>
            <input
              hidden
              className="hidden"
              ref={input}
              aria-label="Archivo de caso"
              type="file"
              accept=".json,application/json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                if (file.size > 3900000)
                  return tell("El archivo supera 3,9 MB.");
                try {
                  write(JSON.stringify(JSON.parse(await file.text()), null, 2));
                  edit("json");
                  tell("");
                } catch {
                  tell("No pudimos leer el archivo JSON.");
                }
              }}
            />
          </div>
          <p>
            Guarda un borrador, revísalo y publica cuando esté listo. Los
            jugadores verán el caso al actualizar el catálogo. Los casos
            publicados son gratuitos.
          </p>
        </>
      )}
      {editor && (
        <form className="card stack" onSubmit={submit}>
          <h2>
            {editor === "new" ? "Nuevo expediente" : "Revisar expediente"}
          </h2>
          {editor === "new" ? (
            <>
              <div className="duo">
                <label>
                  Identificador único
                  <input
                    name="id"
                    required
                    maxLength={24}
                    placeholder="Ej. BC-001"
                  />
                </label>
                <label>
                  Título
                  <input name="title" maxLength={90} required />
                </label>
                <label>
                  Tipo de caso
                  <select name="category">
                    {[
                      "Investigación",
                      "Desaparición",
                      "Robo",
                      "Cooperativo",
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Portada
                  <select name="cover">
                    <option value="letter">Sobre sellado</option>
                    <option value="tower">Torre nocturna</option>
                  </select>
                </label>
              </div>
              <label>
                Sinopsis e informe inicial
                <textarea name="summary" maxLength={1500} required />
              </label>
              <label>
                Prueba clave
                <textarea
                  name="evidence"
                  placeholder="Describe un hecho que contradiga una de las declaraciones."
                  required
                />
              </label>
              <label>
                Sospechosos · uno por línea
                <textarea
                  name="suspects"
                  placeholder="Nombre | Ocupación | Declaración"
                  required
                />
              </label>
              <div className="duo">
                <label>
                  Responsable
                  <input name="culprit" placeholder="Nombre exacto" required />
                </label>
                <label>
                  Palabra de acceso
                  <input name="keyword" maxLength={48} required />
                </label>
                {[
                  "PIN del escritorio",
                  "Código verdadero",
                  "Código trampa",
                ].map((v, i) => (
                  <label key={v}>
                    {v}
                    <input
                      name={["pin", "solution", "trap"][i]}
                      placeholder={i ? "4 cifras" : "3 cifras"}
                      inputMode="numeric"
                      pattern={i ? "[0-9]{4}" : "[0-9]{3}"}
                      required
                    />
                  </label>
                ))}
              </div>
              <label>
                Final verdadero
                <textarea name="truth" required />
              </label>
              <label>
                Final trampa
                <textarea name="falseEnding" required />
              </label>
              <small>
                El editor prepara un plano base, documentos, una señal sintética
                con transcripción, cámaras simuladas y un escritorio. Puedes
                personalizarlos en el JSON del borrador.
              </small>
            </>
          ) : (
            <label>
              Datos del caso
              <textarea
                className="font-mono text-sm"
                rows={19}
                value={json}
                onChange={(e) => write(e.target.value)}
                required
              />
            </label>
          )}
          <div className="pair">
            <Button
              disabled={busy}
              onClick={() => {
                edit("");
                choose(undefined);
                tell("");
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" className="gold" disabled={busy}>
              Guardar borrador
            </Button>
          </div>
        </form>
      )}
      {status && (
        <div role="status" className="card accent">
          {status}
        </div>
      )}
      {!editor &&
        rows.map((row) => (
          <section className="card stack" key={row.data.id}>
            <div className="row flex-wrap">
              <h2>
                {row.data.id} · {row.data.title}
              </h2>
              <span className="badge">
                {row.published ? "PUBLICADO" : "BORRADOR"}
              </span>
            </div>
            <p>{row.data.summary}</p>
            <div className="flex gap-3 flex-wrap">
              <Button
                disabled={busy}
                className={row.published ? "danger" : "gold"}
                onClick={() => show(row)}
              >
                {row.published ? "Retirar publicación" : "Publicar"}
              </Button>
              {!row.published && (
                <Button
                  disabled={busy}
                  onClick={() => {
                    choose(row);
                    write(JSON.stringify(row.data, null, 2));
                    edit("json");
                    tell("");
                  }}
                >
                  Editar JSON
                </Button>
              )}
              <Button onClick={() => exportFile(row.data)}>
                <Download size={17} />
                Exportar
              </Button>
            </div>
          </section>
        ))}
      {confirm && (
        <Modal
          title={confirm.published ? "Retirar del catálogo" : "Publicar caso"}
          close={() => show(undefined)}
        >
          <p>
            {confirm.published
              ? "Dejará de aparecer para los jugadores. El borrador se conservará."
              : "Todos los usuarios del servidor podrán investigar «" +
                confirm.data.title +
                "»."}
          </p>
          <Button
            disabled={busy}
            className="primary mt-5 w-full"
            onClick={() =>
              run(confirm.published ? "withdraw" : "publish", confirm)
            }
          >
            Confirmar
          </Button>
        </Modal>
      )}
    </div>
  );
}
