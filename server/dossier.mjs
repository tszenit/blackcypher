// Reglas de un expediente continuo: qué ve cada jugador y qué abre cada clave.
// Las respuestas y los finales salen del servidor solo cuando se resuelven.
const plain = (v) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[^\p{L}\p{N}]/gu, "")
    .toLowerCase();
// Una respuesta es un texto exacto o una lista de partes que deben estar todas.
const matches = (answers, value) =>
  answers.some((a) =>
    Array.isArray(a)
      ? a.every((part) => plain(value).includes(plain(part)))
      : plain(value) === plain(a),
  );

export function visible(d, opened) {
  const { report, systems = [], ...rest } = d;
  const { person, answers, ending, ...form } = report;
  const endings = opened.has("informe") ? [ending] : [];
  const list = systems
    .filter((s) => !s.after || opened.has(s.after))
    .map(({ answers, error, tries, content, ...s }) => {
      if (!opened.has(s.id)) return s;
      if (!content.dispatch) return { ...s, content };
      const { answers: _, error: __, ending, ...dispatch } = content.dispatch;
      if (opened.has("despacho")) endings.push(ending);
      return { ...s, content: { ...content, dispatch } };
    });
  return { ...rest, report: form, systems: list, endings };
}

// Devuelve la cerradura pedida solo si el jugador ya llegó a ella.
export function lock(d, opened, gate) {
  if (gate === "informe") return d.report;
  const systems = d.systems ?? [];
  if (gate === "despacho")
    return systems.find((s) => s.content.dispatch && opened.has(s.id))?.content
      .dispatch;
  return systems.find(
    (s) => s.id === gate && (!s.after || opened.has(s.after)),
  );
}
export const opens = (lock, b) =>
  (!lock.person || lock.person === b.person) && matches(lock.answers, b.value);

// Todos los huecos de audio, imagen y video que aparecen en un contenido.
export function slots(node, found = []) {
  if (node && typeof node === "object") {
    if (node.slot && node.kind) found.push(node);
    for (const x of Object.values(node)) slots(x, found);
  }
  return found;
}
