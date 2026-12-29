// Reglas de un expediente continuo: qué ve cada jugador y qué abre cada clave.
// Las respuestas, las pistas y los finales salen del servidor solo cuando corresponde.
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
  const { report, systems = [], hints, ...rest } = d;
  const { person, answers, error, others, ending, point, ...form } = report;
  if (point) form.point = { label: point.label, hint: point.hint };
  const endings = opened.has("informe") ? [ending] : [];
  // Un sistema con `waiting` se anuncia desde el comienzo, aunque todavía no abra.
  const list = systems
    .filter((s) => !s.after || opened.has(s.after) || s.waiting)
    .map(({ answers, error, tries, wait, waiting, content, ...s }) => {
      if (!opened.has(s.id)) return s;
      if (!content.dispatch) return { ...s, content };
      const { answers: _, error: __, ending, ...dispatch } = content.dispatch;
      if (opened.has("despacho")) endings.push(ending);
      return { ...s, content: { ...content, dispatch } };
    });
  return { ...rest, report: form, systems: list, hints: !!hints, endings };
}

// Devuelve la cerradura pedida. Si el jugador no ha llegado a ella, ninguna clave la abre.
export function lock(d, opened, gate) {
  if (gate === "informe") return d.report;
  const systems = d.systems ?? [];
  if (gate === "despacho")
    return systems.find((s) => s.content.dispatch && opened.has(s.id))?.content
      .dispatch;
  const found = systems.find((s) => s.id === gate);
  if (!found?.after || opened.has(found.after)) return found;
  return found.waiting && { answers: [], error: found.waiting };
}
// Explica por qué se rechaza una respuesta. Vacío significa que es correcta.
export function check(lock, b) {
  const other = lock.others?.find((x) => x.person === b.person);
  if (!matches((other ?? lock).answers, b.value)) return lock.error;
  if (other) return other.error;
  if (lock.person && lock.person !== b.person) return lock.error;
  if (lock.point && !matches(lock.point.answers, b.point))
    return lock.point.error;
  return "";
}

// La última orientación cuyas condiciones ya se cumplieron. Las claves abiertas las
// sabe el servidor; lo leído lo informa el jugador y siempre lleva dos puntos.
export function hint(d, opened, found, direct) {
  const known = new Set([...opened, ...found.filter((x) => x.includes(":"))]);
  const { when, ...now } = d.hints.findLast((h) =>
    h.when.every((group) => group.some((x) => known.has(x))),
  );
  return {
    ...now,
    direct: direct ? now.direct : undefined,
    more: !!now.direct,
  };
}

// Une el avance guardado desde otro equipo con el que llega, sin perder nada de ninguno.
export function merge(old, now) {
  const seen = new Set(now.hints.map((h) => h.label));
  return {
    doc: now.doc ?? old.doc,
    solved: old.solved || now.solved,
    status: { ...old.status, ...now.status },
    found: [...new Set([...old.found, ...now.found])].slice(0, 300),
    hints: [...now.hints, ...old.hints.filter((h) => !seen.has(h.label))].slice(
      0,
      60,
    ),
    notes: now.notes.includes(old.notes)
      ? now.notes
      : old.notes.includes(now.notes)
        ? old.notes
        : (old.notes + "\n\n" + now.notes).slice(0, 20000),
  };
}

// Todos los huecos de audio, imagen y video que aparecen en un contenido.
export function slots(node, found = []) {
  if (node && typeof node === "object") {
    if (node.slot && node.kind) found.push(node);
    for (const x of Object.values(node)) slots(x, found);
  }
  return found;
}
// Todo caso tiene además una foto para el catálogo; sin ella se dibuja el sobre.
export const cover = {
  slot: "portada",
  kind: "image",
  label: "Foto del catálogo",
};
export const places = (c) => [cover, ...slots(c)];
