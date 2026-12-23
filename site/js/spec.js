// Formato y baremo del DELF tout public según los manuales, modelos y «grilles d’évaluation» de France Éducation international.
// Los textos explicativos son propios.
export const MODS = { co: "Compréhension de l’oral", ce: "Compréhension des écrits", pe: "Production écrite", po: "Production orale" };
export const MODS_ES = { co: "Escuchar", ce: "Leer", pe: "Escribir", po: "Hablar" };
export const MAX = 25; // cada prueba vale 25 puntos en los tres niveles
/** Nombre oficial de cada parte: «Exercice» en las pruebas escritas y «Partie» en la oral. */
export const partName = (m, i) => `${m === "po" ? "Partie" : "Exercice"} ${i + 1}`;
const crit = (name, scale, help) => ({ name, scale, help });

const writing = (scale) => [
  crit("Tarea", scale, "Haces todo lo que pide el enunciado y con la extensión mínima"),
  crit("Coherencia", scale, "Las ideas se siguen y están enlazadas"),
  crit("Adecuación", scale, "Tú o usted, saludo y despedida según la persona"),
  crit("Vocabulario", scale, "Palabras suficientes y bien escritas para el nivel"),
  crit("Gramática", scale, "Verbos, concordancias y orden de la frase"),
];
const speaking = (a, b, c) => [
  [crit("Tarea", [4, 2.5, 1, 0], a)], [crit("Tarea", [4, 2.5, 1, 0], b)],
  [crit("Tarea", [4, 2.5, 1, 0], c), crit("Vocabulario (todo el oral)", [5, 3, 1, 0], "Variado y suficiente para el tema"), crit("Gramática (todo el oral)", [4, 2.5, 1, 0], "Estructuras del nivel; los errores no impiden entender"), crit("Pronunciación (todo el oral)", [4, 2.5, 1, 0], "Se te entiende sin esfuerzo")],
];
const pass = "50 de 100 puntos, con al menos 5 de 25 en cada prueba.", order = ["co", "ce", "pe", "po"];

export const SPEC = {
  a1: {
    name: "DELF A1 tout public", order, pass, min: { co: 20, ce: 30, pe: 30, po: 7 }, prep: [1, 2],
    pe: [null, writing([3, 2, .5, 0])],
    po: speaking("Te presentas y contestas a preguntas sencillas", "Haces preguntas que encajan con las tarjetas", "Pides, preguntas el precio y pagas con cortesía"),
  },
  a2: {
    name: "DELF A2 tout public", order, pass, min: { co: 25, ce: 30, pe: 45, po: 8 }, prep: [1, 2],
    pe: [writing([2.5, 1.5, .5, 0]), writing([2.5, 1.5, .5, 0])],
    po: speaking("Hablas de ti, de tu familia y de tus gustos", "Cuentas algo tú solo, con detalles y razones", "Resuelves la situación preguntando y proponiendo"),
  },
  b1: {
    name: "DELF B1 tout public", order, pass, min: { co: 25, ce: 45, pe: 45, po: 15 }, prep: [2],
    pe: [writing([5, 3, 1, 0])],
    po: speaking("Hablas de ti, de tu pasado y de tus planes", "Defiendes tu postura y buscas un acuerdo", "Presentas el tema, das tu opinión y la defiendes"),
  },
};
/** Nota final a partir de los puntos de cada prueba (0-25). */
export function verdict(level, raws) {
  const p = Object.fromEntries(SPEC[level].order.map((m) => [m, Math.min(MAX, raws[m] || 0)]));
  const total = Object.values(p).reduce((a, b) => a + b, 0);
  return { p, total, pass: total >= 50 && Object.values(p).every((x) => x >= 5) };
}
