import { useState } from "react";
import { RefreshCw, UsersRound, ArrowRight, FolderOpen } from "lucide-react";
import { catalog, label, type CaseSchema } from "./data/caseSchema";
import { Button } from "./ui/base";
import { useCase, percent, useNav } from "./nav";
import { loadCatalog } from "./store";
import { message, online } from "./service";

export function Shop({ library }: { library: boolean }) {
  const { user, go, update } = useCase();
  const [busy, wait] = useState(false),
    [info, set] = useState("");
  const list = catalog.filter((x) => !library || user.cases[x.id]);
  async function refresh() {
    wait(true);
    try {
      await loadCatalog();
      set(
        catalog.length
          ? "Catálogo actualizado."
          : "Aún no hay expedientes publicados.",
      );
    } catch (e) {
      set(message(e));
    } finally {
      wait(false);
    }
  }
  function view(x: CaseSchema) {
    const record = user.cases[x.id];
    if (!record)
      update({
        cases: {
          ...user.cases,
          [x.id]: {
            ready: true,
            started: false,
            solved: false,
            delivery: false,
            amount: 0,
            method: "Acceso digital",
            date: new Date().toLocaleString("es-CL"),
            notes: "",
            status: {},
            found: [],
          },
        },
      });
    if (record?.started) {
      useNav.setState({ launch: true });
      go("Tablero", x.id);
    } else go("Respaldo PDF", x.id);
  }
  return (
    <div className="stack">
      <div className="row flex-wrap">
        <div>
          <div className="kicker">
            {library ? "Archivo personal" : "Black Cypher"}
          </div>
          <h1>{library ? "Mis casos" : "Catálogo de casos"}</h1>
        </div>
        {online && (
          <Button onClick={refresh} disabled={busy}>
            <RefreshCw size={16} className={busy ? "animate-spin" : ""} />
            Actualizar
          </Button>
        )}
      </div>
      {info && <small role="status">{info}</small>}
      {!list.length ? (
        <>
          <section className="card upcoming">
            <div className="case-art" />
            <div className="stack relative">
              <div className="kicker">
                {catalog.length ? "Expedientes disponibles" : "Próximamente"}
              </div>
              <h2>
                {library
                  ? "Hola, " + user.name.split(" ")[0] + "."
                  : "El próximo expediente está en desarrollo."}
              </h2>
              <p>
                {library
                  ? catalog.length
                    ? "Elige un caso del catálogo. Aquí podrás retomar tu investigación."
                    : "Estamos preparando los primeros casos. Mientras tanto, puedes armar tu equipo de investigación."
                  : "Estamos revisando las pruebas, las declaraciones y cada detalle de la historia antes de abrir el caso."}
              </p>
              {catalog.length ? (
                <Button
                  className="primary self-start"
                  onClick={() => go("Catálogo")}
                >
                  Explorar el catálogo
                  <ArrowRight size={18} />
                </Button>
              ) : (
                <Button
                  className="primary self-start"
                  onClick={() => go("Amigos")}
                >
                  <UsersRound size={19} />
                  Agregar amigos
                </Button>
              )}
            </div>
          </section>
          {!online && (
            <small>
              Estás en la versión local. Para recibir casos publicados y jugar
              con amigos desde otros dispositivos, accede a la versión
              conectada.
            </small>
          )}
          <div className="duo">
            <Button
              className="card tile"
              onClick={() => go(library ? "Catálogo" : "Mis Casos")}
            >
              <FolderOpen />
              <span>
                <strong>{library ? "Catálogo de casos" : "Mis casos"}</strong>
                <small>
                  {library
                    ? "Consulta los próximos estrenos."
                    : "Vuelve a tu archivo personal."}
                </small>
              </span>
              <ArrowRight />
            </Button>
            <Button className="card tile" onClick={() => go("Amigos")}>
              <UsersRound />
              <span>
                <strong>Mi equipo</strong>
                <small>Comparte tu código de investigador.</small>
              </span>
              <ArrowRight />
            </Button>
          </div>
        </>
      ) : (
        <div className="products">
          {list.map((x) => {
            const item = user.cases[x.id];
            return (
              <section key={x.id} className="card product">
                <div className={"photo " + x.cover} />
                <div className="stack">
                  <div className="row flex-wrap">
                    <span className="badge">
                      {item?.solved
                        ? "RESUELTO"
                        : item?.started
                          ? "EN CURSO"
                          : "DISPONIBLE"}
                    </span>
                    <small>{x.category}</small>
                  </div>
                  <h2>{label(x)}</h2>
                  <p>{x.summary}</p>
                  {item?.started && (
                    <progress
                      aria-label="Avance"
                      value={percent(item)}
                      max={100}
                    />
                  )}
                  <Button className="primary" onClick={() => view(x)}>
                    {item?.started ? "Abrir caso" : "Ver expediente"}
                    <ArrowRight size={17} />
                  </Button>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
