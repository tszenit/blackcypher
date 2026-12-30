import { useEffect, useState, useRef, type FormEvent } from "react";
import { FileUp, Plus, Download } from "lucide-react";
import { request, message } from "./service";
import { Button, Modal } from "./ui/base";
import { dataUrl, saveFile } from "./print";
import {
  kinds,
  type CaseSchema,
  type Media,
  type Section,
} from "./data/caseSchema";

type Slot = Media & { url?: string };
type Row = {
  data: CaseSchema;
  published: boolean;
  revision: number;
  files: Slot[];
};
const kindName = { audio: "Audio", image: "Imagen", video: "Video" };
const accept = {
  audio: "audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,.m4a",
  image: "image/jpeg,image/png,image/webp",
  // Una cámara también puede mostrar una imagen fija.
  video: "video/mp4,video/webm,image/jpeg,image/png,image/webp",
};
// Android entrega algunos archivos sin su tipo: se deduce por la extensión.
const types: Record<string, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  mp4: "video/mp4",
  webm: "video/webm",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};
const typed = (file: File) =>
  file.type
    ? file
    : new Blob([file], {
        type: types[file.name.split(".").pop()!.toLowerCase()] ?? "",
      });
async function store(id: string, slot: string, file?: Blob) {
  let res: Response;
  try {
    res = await fetch("/medios/" + id + "/" + slot, {
      method: file ? "PUT" : "DELETE",
      headers: file ? { "Content-Type": file.type } : {},
      body: file,
    });
  } catch {
    throw Error("Se cortó la conexión. El archivo no se guardó.");
  }
  if (!res.ok) throw Error((await res.json()).error);
}
const missing = (row: Row) =>
  row.files.filter((f) => !f.url && f.slot !== "portada").length;
function Upload({
  slot,
  busy,
  change,
  text = slot.url ? "Cambiar" : "Subir",
}: {
  slot: Slot;
  busy: boolean;
  change: (slot: Slot, file?: File) => void;
  text?: string;
}) {
  return (
    <>
      <label className="upload">
        {text}
        <input
          type="file"
          className="sr-only"
          aria-label={"Subir " + slot.label}
          accept={accept[slot.kind]}
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) change(slot, file);
          }}
        />
      </label>
      {slot.url && (
        <Button
          disabled={busy}
          aria-label={"Quitar " + slot.label}
          onClick={() => change(slot)}
        >
          Quitar
        </Button>
      )}
    </>
  );
}
// La foto que ven los clientes en el catálogo.
function Photo({
  row,
  ...rest
}: {
  row: Row;
  busy: boolean;
  change: (slot: Slot, file?: File) => void;
}) {
  const slot = row.files.find((f) => f.slot === "portada");
  if (!slot) return null;
  return (
    <div className="cover-pick">
      {slot.url ? (
        <img src={slot.url} alt={"Portada de " + row.data.title} />
      ) : (
        <div className="cover-empty">Sin foto</div>
      )}
      <div className="stack gap-3">
        <h3>Foto del catálogo</h3>
        <small>
          Es lo primero que se ve del caso. Sirve vertical, de 1200 × 1500, u
          horizontal, de 1200 × 800. Al cambiarla se actualiza sola en las apps
          conectadas. {!slot.url && "Sin foto se muestra el sobre dibujado."}
        </small>
        <div className="flex gap-3 flex-wrap">
          <Upload
            {...rest}
            slot={slot}
            text={slot.url ? "Cambiar foto" : "Poner foto"}
          />
        </div>
      </div>
    </div>
  );
}
function Files({
  row,
  busy,
  change,
}: {
  row: Row;
  busy: boolean;
  change: (slot: Slot, file?: File) => void;
}) {
  const left = missing(row);
  return (
    <details>
      <summary className="accent">
        Audios, imágenes y videos ·{" "}
        {left ? (left === 1 ? "falta 1" : "faltan " + left) : "completo"}
      </summary>
      <div className="stack gap-3 mt-4">
        <small>
          Hasta 200 MB por archivo. Mientras falte uno, el caso dirá «Pronto
          subiremos…» en su lugar.
        </small>
        {row.files
          .filter((f) => f.slot !== "portada")
          .map((f) => (
            <div className="row flex-wrap" key={f.slot}>
              <span className="flex-1">
                {f.label}
                <small className="block">
                  {kindName[f.kind]} ·{" "}
                  {f.url ? (
                    <a
                      className="accent"
                      href={f.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      ver archivo
                    </a>
                  ) : (
                    "pendiente"
                  )}
                </small>
              </span>
              <Upload slot={f} busy={busy} change={change} />
            </div>
          ))}
      </div>
    </details>
  );
}
// El caso completo en un archivo: textos, soluciones, audios, imágenes y videos.
async function pack({ data, files }: Row) {
  const media: Record<string, string> = {};
  for (const f of files)
    if (f.url) {
      const res = await fetch(f.url);
      if (!res.ok) throw Error("No pudimos leer «" + f.label + "».");
      media[f.slot] = await dataUrl(await res.blob());
    }
  await saveFile(
    "expediente-" + data.id + ".json",
    new Blob([JSON.stringify({ ...data, media })], {
      type: "application/json",
    }),
  );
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
  const extra = get("extra")
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => {
      const [section, name, text] = line.split("|").map((s) => s.trim());
      if (!section || !name || !text)
        throw Error(
          "Cada documento propio necesita sección, título y texto separados por |.",
        );
      return { section, title: name, text };
    });
  const sections: Section[] = kinds
    .slice(0, 5)
    .filter((kind) => d.has("use:" + kind))
    .map((kind) => ({ kind, title: get("title:" + kind) || kind }));
  for (const name of new Set(extra.map((x) => x.section)))
    sections.push({
      kind: "Documentos",
      title: name,
      docs: extra
        .filter((x) => x.section === name)
        .map(({ title, text }) => ({ title, text })),
    });
  if (!sections.length) throw Error("Elige al menos una sección.");
  const has = (kind: string) => sections.some((x) => x.kind === kind);
  if (has("Terminal") && !(keyword && pin && solution))
    throw Error("La Terminal necesita palabra de acceso, PIN y código.");
  if (has("Audios") && !pin)
    throw Error("Los audios revelan el PIN: escríbelo.");
  if (keyword && !has("Tablero") && !has("Terminal"))
    throw Error("La palabra de acceso se descubre en el Tablero: actívalo.");
  if (solution && !has("Terminal"))
    throw Error("El código verdadero se descubre en la Terminal: actívala.");
  return {
    sections,
    id: get("id"),
    title,
    category: get("category"),
    level: get("level") || undefined,
    hours: get("hours") || undefined,
    cover: get("cover"),
    price: Number(get("price")),
    kitPrice: Number(get("kitPrice")),
    available: true,
    summary,
    keyword: keyword || undefined,
    pin: pin || undefined,
    culprit: get("culprit"),
    solution: solution || undefined,
    trap: trap || undefined,
    truth: get("truth"),
    falseEnding: get("falseEnding") || undefined,
    plan: "M4 4H616V404H4ZM4 202H120M160 202H460M500 202H616M300 4V202M300 260V404M190 202V330H240M365 202V330H470V202",
    rooms: [
      { name: "Archivo", x: 23, y: 24, text: get("evidence") },
      {
        name: "Oficina",
        x: 74,
        y: 24,
        text: keyword
          ? "En la mesa hay una nota. «Acceso remoto · " + keyword + "»."
          : "El escritorio está ordenado. No hay nada fuera de lugar.",
      },
      {
        name: "Recepción",
        x: 16,
        y: 74,
        text: trap
          ? "El número " +
            trap +
            " aparece en una copia sin firma. Verifica el original."
          : "El libro de visitas está completo.",
      },
    ],
    base: [
      {
        title: "Informe inicial",
        text:
          summary +
          (solution
            ? "\n\nIdentifica al responsable y recupera el código original de cuatro cifras."
            : "\n\nIdentifica al responsable.") +
          " Revisa las pruebas y contrasta las declaraciones.",
        plan: has("Tablero"),
      },
    ],
    docs: [
      { title: "Acta de inspección", text: get("evidence") },
      ...(keyword && has("Audios")
        ? [
            {
              title: "Grabación recuperada",
              secret: true,
              text: "La grabación está invertida. Reprodúcela en reversa para obtener el PIN del escritorio.",
            },
          ]
        : []),
    ],
    suspects,
    tracks: has("Audios")
      ? [
          {
            name: "Registro dañado.wav",
            reverse: "Clave de escritorio · " + pin,
          },
        ]
      : undefined,
    ...(has("Terminal") && {
      cameras: [
        { name: "CAM-01 · Oficina", photo: "office" },
        { name: "CAM-02 · Archivo", photo: "room" },
      ],
      desktop: {
        Correo: "Comprueba el acta de inspección antes de emitir el veredicto.",
        ...(trap && { Papelera: "Copia sin validar · " + trap }),
        Documentos: get("evidence"),
        "Informe original": "Folio validado · " + solution,
      },
    }),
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
  // Archivos que venían dentro del JSON importado; se guardan después del borrador.
  const bundled = useRef<Record<string, string>>({});
  async function run(op?: string, row?: Row, data?: CaseSchema) {
    wait(true);
    tell("");
    try {
      let next = await request<Row[]>("admin", {
        op,
        id: row?.data.id,
        revision: row?.revision,
        data,
      });
      const extra = Object.entries(op === "save" ? bundled.current : {});
      if (data && extra.length) {
        list(next);
        for (const [slot, url] of extra)
          await store(data.id, slot, await (await fetch(url)).blob());
        next = await request<Row[]>("admin", {});
      }
      bundled.current = {};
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
      }
    } catch (e) {
      show(undefined);
      tell(message(e));
    } finally {
      wait(false);
    }
  }
  async function change(row: Row, slot: Slot, file?: File) {
    wait(true);
    tell(file ? "Subiendo «" + slot.label + "»…" : "");
    try {
      await store(row.data.id, slot.slot, file && typed(file));
      list(await request<Row[]>("admin", {}));
      tell("«" + slot.label + (file ? "» ya está en el caso." : "» se quitó."));
    } catch (e) {
      tell(message(e));
    } finally {
      wait(false);
    }
  }
  async function exportCase(row: Row) {
    wait(true);
    tell("Preparando el caso con sus archivos…");
    try {
      await pack(row);
      tell(
        "Guardamos expediente-" +
          row.data.id +
          ".json en Descargas. " +
          "Contiene las soluciones: no lo compartas con jugadores.",
      );
    } catch (e) {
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
    <div className="stack">
      {!editor && (
        <>
          <div className="flex gap-3 flex-wrap">
            <Button
              disabled={busy}
              className="primary"
              onClick={() => {
                edit("new");
                bundled.current = {};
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
                if (file.size > 300000000)
                  return tell("El archivo supera 300 MB.");
                try {
                  const { media = {}, ...data } = JSON.parse(await file.text());
                  bundled.current = media;
                  write(JSON.stringify(data, null, 2));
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
            jugadores verán el caso al actualizar el catálogo. Los precios se
            cambian en la pestaña Precios.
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
                  Dificultad · opcional
                  <select name="level">
                    <option value="">Sin indicar</option>
                    {["Inicial", "Medio", "Alto", "Experto"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Duración · opcional
                  <input name="hours" maxLength={20} placeholder="2–3 hrs" />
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
                <label>
                  Precio digital (CLP) · 0 no se vende
                  <input name="price" type="number" min={0} defaultValue={0} />
                </label>
                <label>
                  Precio del sobre (CLP) · 0 no se vende
                  <input
                    name="kitPrice"
                    type="number"
                    min={0}
                    defaultValue={0}
                  />
                </label>
              </div>
              <fieldset className="stack gap-3">
                <legend>Secciones de este caso</legend>
                <small>
                  Marca las que tendrá y cámbiales el nombre si quieres.
                </small>
                {kinds.slice(0, 5).map((kind) => (
                  <div className="row" key={kind}>
                    <label className="check flex-1">
                      <input
                        type="checkbox"
                        name={"use:" + kind}
                        defaultChecked
                      />
                      {kind}
                    </label>
                    <input
                      className="flex-1"
                      name={"title:" + kind}
                      aria-label={"Nombre de " + kind}
                      defaultValue={kind}
                      maxLength={40}
                    />
                  </div>
                ))}
                <label>
                  Secciones propias · un documento por línea
                  <textarea
                    name="extra"
                    placeholder="Cartas | Carta sin firma | Texto de la carta"
                  />
                </label>
              </fieldset>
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
                  <input name="keyword" maxLength={48} />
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
                <textarea name="falseEnding" />
              </label>
              <small>
                Palabra, PIN, códigos y final trampa son opcionales según las
                secciones. El editor prepara una base para cada una y puedes
                personalizarla en el JSON del borrador.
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
            <Photo
              row={row}
              busy={busy}
              change={(slot, file) => change(row, slot, file)}
            />
            {!!row.files.length && (
              <Files
                row={row}
                busy={busy}
                change={(slot, file) => change(row, slot, file)}
              />
            )}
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
                    bundled.current = {};
                    write(JSON.stringify(row.data, null, 2));
                    edit("json");
                    tell("");
                  }}
                >
                  Editar JSON
                </Button>
              )}
              <Button disabled={busy} onClick={() => exportCase(row)}>
                <Download size={17} />
                Exportar completo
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
          {!confirm.published && !!missing(confirm) && (
            <p className="mt-3">
              Faltan archivos por subir: {missing(confirm)}. Los jugadores verán
              un aviso en su lugar.
            </p>
          )}
          {!confirm.published &&
            !confirm.data.price &&
            !confirm.data.kitPrice && (
              <p className="mt-3">
                No tiene precio: todas las cuentas podrán abrirlo gratis. Ponle
                uno antes en Precios si quieres venderlo.
              </p>
            )}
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
