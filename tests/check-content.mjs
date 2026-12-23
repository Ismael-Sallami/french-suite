// Comprueba el contenido: formato oficial de cada examen, puntos, respuestas válidas y repartidas, citas literales y audios completos.
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { SPEC, MAX, verdict } from "../site/js/spec.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), ".."), DATA = join(ROOT, "site/data"), AUDIO = join(ROOT, "site/audio");
const errors = []; const ok = (c, m) => { if (!c) errors.push(m); };
const json = (p) => JSON.parse(readFileSync(p, "utf8"));
const plain = (s) => s.toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const slug = (w) => plain(w).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const flat = (s) => ` ${plain(s).replace(/[^a-z0-9]+/g, " ").trim()} `;
const audio = (rel) => { const p = join(AUDIO, rel); ok(existsSync(p) && statSync(p).size > 2000, `Falta el audio ${rel}`); };
const LEVELS = ["a1", "a2", "b1"].filter((l) => existsSync(join(DATA, l)));

// Puntos de cada pregunta, ejercicio a ejercicio, según los modelos actuales de France Éducation international
const FORMAT = {
  a1: { co: [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [2, 2, 2, 2], [1, 1, 1, 1, 1]], ce: [[1, 1, 1.5, 1.5, 1], [2, 1, 1, 1, 1], [1, 1, 1, 1.5, 1.5], [1, 1, 1.5, 2, 1.5]], pe: 2 },
  a2: { co: [[1, 1, 1, 1, 1, 1], [.5, 1, 1, 1, 2, .5], [.5, 2, .5, .5, 1.5, 1], [2, .5, 2.5, 2]], ce: [[1.5, 1.5, .5, 1, 1, .5], [1, 1, 1, 1, 1, 1], [.5, 2, .5, 1, 1, 1], [1, 1.5, 1.5, 1.5, 1.5]], pe: 2 },
  b1: { co: [[1, 1.5, 1, 1.5, 1, 1], [1, 1, 1, 1.5, 1.5, 1.5, 1.5], [1.5, 1, 1, 1, 1.5, 1.5, 1.5]], ce: [Array(16).fill(.5), [1, 1, 1, 1, 1, 1.5, 1.5], [1, 1.5, 1.5, 1.5, 1, 1.5, 1]], pe: 1 },
};
const EXAMS = { a1: 3, a2: 2, b1: 2 };

function choice(it, at) {
  const [q, o, a, why] = it;
  ok(typeof q === "string" && q.length > 2, `${at}: pregunta vacía`);
  if (o === "vf" || o === "on") ok(typeof a === "boolean", `${at}: la respuesta debe ser true/false`);
  else { ok(Array.isArray(o) && o.length >= 2 && new Set(o).size === o.length, `${at}: opciones repetidas o insuficientes`); ok(Number.isInteger(a) && a >= 0 && a < o.length, `${at}: respuesta fuera de rango`); }
  ok(typeof why === "string" && why, `${at}: falta la explicación`);
}
/** Evita que marcar siempre la misma opción dé puntos. */
function balance(idx, n, at) { if (idx.length < 10) return; for (let k = 0; k < n; k++) { const s = idx.filter((x) => x === k).length / idx.length; ok(s <= (n === 2 ? .7 : .48) && s > .1, `${at}: la opción ${k + 1} sale el ${Math.round(s * 100)} %`); } }
/** Lo que la explicación cita entre « » tiene que estar tal cual en el texto. */
function quotes(why, source, at) { const src = flat(source); for (const [, q] of why.matchAll(/«([^»]+)»/g)) for (const bit of q.split("…")) if (bit.trim()) ok(src.includes(flat(bit)), `${at}: cita que no está en el texto: «${bit.trim()}»`); }

for (const l of LEVELS) {
  const u = json(join(DATA, l, "units.json")), g = json(join(DATA, l, "grammar.json"));
  const themes = {}, seen = new Set(); let cur;
  readFileSync(join(DATA, l, "vocab.tsv"), "utf8").split("\n").forEach((line, i) => {
    if (!line.trim()) return;
    if (line[0] === "#") { cur = line.slice(1).split("|")[0].trim(); ok(!themes[cur], `${l} vocab: tema ${cur} repetido`); themes[cur] = 0; return; }
    const c = line.split("|"); ok(c.length === 4 && c[0] && c[2] && c[3], `${l} vocab línea ${i + 1}: columnas`);
    const k = slug(c[0]); ok(!seen.has(k), `${l} vocab: «${c[0]}» repetida`); seen.add(k); themes[cur]++;
    const art = /^(les|le|la|l['’]|un|une|des) ?/.exec(c[0])?.[1], noun = /^(m|f|mpl|fpl)$/.test(c[1]);
    if (noun && art) ok({ le: "m", la: "f", un: "m", une: "f" }[art] === c[1] || /^l.$/.test(art) && /^[mf]$/.test(c[1]) || /^(les|des)$/.test(art) && /pl$/.test(c[1]), `${l} vocab: género de «${c[0]}»`);
    audio(`${l}/w/${k}.mp3`);
  });
  const gids = new Set(g.topics.map((t) => t.id)), used = new Set(), vids = new Set();
  u.units.forEach((x, i) => {
    ok(x.id === i + 1, `${l} unidad ${i + 1}: numeración`); ok(themes[x.vocab] >= 20, `${l} unidad ${x.id}: vocabulario ${x.vocab}`); ok(x.task, `${l} unidad ${x.id}: falta la tarea`);
    ok(x.grammar.length > 0, `${l} unidad ${x.id}: sin gramática`); x.grammar.forEach((id) => { ok(gids.has(id), `${l} unidad ${x.id}: gramática ${id}`); used.add(id); });
    x.videos.forEach((v) => { ok(/^[\w-]{11}$/.test(v.id) && !vids.has(v.id), `${l}: vídeo ${v.id}`); vids.add(v.id); ok(v.q.length >= 4, `${l} ${v.t}: pocas preguntas`); v.q.forEach((q, k) => choice(q, `${l} ${v.t} ${k + 1}`)); });
  });
  balance(u.units.flatMap((x) => x.videos.flatMap((v) => v.q.map((q) => q[2]))), 3, `${l} vídeos`);
  u.extra.forEach((v) => ok(/^[\w-]{11}$/.test(v.id) && v.t && v.ch && v.why, `${l} extra ${v.id}`));
  for (const t of g.topics) {
    ok(used.has(t.id), `${l} gramática ${t.id}: ninguna unidad la usa`); ok(t.ex.length >= 8, `${l} ${t.id}: menos de 8 ejercicios`);
    t.ex.forEach((e, i) => {
      const at = `${l} ${t.id} ej. ${i + 1}`;
      if (e[0] === "mc") choice(e.slice(1), at);
      else if (e[0] === "gap") ok(e[1].includes("___") && e[2].length && e[2].every((x) => x.trim()), at);
      else ok(e[0] === "order" && e[2].length && e[2].every((s) => /[.!?]$/.test(s)), at);
      if (e[0] === "gap") ok(!e[2].some((x) => x.length > 3 && e[1].split("(")[0].includes(` ${x} `)), `${at}: la respuesta está en el enunciado`);
    });
  }
  json(join(DATA, l, "phrases.json")).forEach((s) => ok(s.t && s.p.length >= 5 && s.p.every((x) => x.length === 2 && x[0] && x[1]), `${l} frases ${s.t}`));

  const files = readdirSync(join(DATA, l)).filter((f) => /^exam-\d+\.json$/.test(f)); ok(files.length === EXAMS[l], `${l}: ${files.length} exámenes`);
  for (const f of files) {
    const e = json(join(DATA, l, f)), F = FORMAT[l], at0 = `${l} ${f}`; ok(f === `exam-${e.n}.json` && e.level === l, `${at0}: cabecera`);
    for (const m of ["co", "ce"]) {
      ok(e[m].length === F[m].length, `${at0} ${m}: número de ejercicios`);
      const three = [], two = []; let total = 0;
      e[m].forEach((t, i) => {
        const at = `${at0} ${m} ${i + 1}`, items = t.blocks.flatMap((b) => b.items), pts = items.map((x) => x[t.options ? 3 : 4] ?? 1); ok(t.intro && t.es, `${at}: falta la introducción`);
        ok(JSON.stringify(pts) === JSON.stringify(F[m][i]), `${at}: puntos ${pts}`); total += pts.reduce((a, b) => a + b, 0);
        if (m === "co") { ok(t.plays === 2 && t.preview && t.pause?.length === 2, `${at}: reproducciones o pausas`); t.blocks.forEach((b, k) => { ok(b.script.length && b.script.every(([v, s]) => /^[mf][12]$/.test(v) && s), `${at}: guion ${k + 1}`); ok(!/\d/.test(b.script.map((x) => x[1]).join("")), `${at}: cifras en el guion ${k + 1} (escríbelas con letras)`); audio(`${l}/e${e.n}/h${i + 1}-${k + 1}.mp3`); }); }
        const src = (b) => [b.title, b.text, ...(b.script || []).map((x) => x[1])].filter(Boolean).join(" ");
        if (t.options) {
          const keys = t.options.map((o) => o.k); ok(items.length <= keys.length && new Set(items.map((x) => x[1])).size === items.length, `${at}: una solución se repite`);
          t.blocks.forEach((b) => b.items.forEach(([q, a, why]) => { ok(q && keys.includes(a) && why, `${at}: «${q}» → ${a}`); quotes(why, `${src(b)} ${m === "ce" ? t.options.map((o) => `${o.title} ${o.text}`).join(" ") : ""}`, at); }));
        } else t.blocks.forEach((b) => b.items.forEach((it, k) => { choice(it, `${at}.${k + 1}`); quotes(it[3], src(b), `${at}.${k + 1}`); if (Array.isArray(it[1])) { ok(it[1].length === 3, `${at}.${k + 1}: deben ser 3 opciones`); three.push(it[2]); } else two.push(it[2] ? 0 : 1); }));
      });
      ok(total === MAX, `${at0} ${m}: suma ${total} puntos`);
      balance(three, 3, `${at0} ${m} abc`); balance(two, 2, `${at0} ${m} sí/no`);
    }
    ok(e.pe.length === F.pe && e.po.length === 3, `${at0}: partes de escribir o hablar`);
    e.pe.forEach((t, i) => {
      if (t.type === "form") { ok(t.fields.filter((x) => x[2]).length === 10, `${at0} formulario: deben faltar 10 datos`); return; }
      const n = t.model.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length; ok(n >= t.words && n <= t.words * 1.7, `${at0} escribir ${i + 1}: modelo de ${n} palabras para un mínimo de ${t.words}`); ok(t.prompt && t.points?.length >= 3, `${at0} escribir ${i + 1}: puntos`);
    });
    e.po.forEach((t, i) => t.steps.forEach((s, k) => { ok(s.do && s.model && s.sec >= 15 && (s.show || s.hear), `${at0} hablar ${i + 1}.${k + 1}`); if (s.hear) audio(`${l}/e${e.n}/s${i + 1}-${k + 1}.mp3`); }));
  }
  // Los baremos deben sumar 25 puntos
  const S = SPEC[l], top = (m) => S[m].reduce((a, t) => a + (t || []).reduce((b, c) => b + c.scale[0], 0), 0);
  ok(top("pe") === (l === "a1" ? 15 : MAX), `${l}: el baremo de escribir suma ${top("pe")}`); ok(top("po") === MAX, `${l}: el baremo de hablar suma ${top("po")}`);
}
const v = (co, ce, pe, po) => verdict("a2", { co, ce, pe, po });
ok(v(25, 25, 25, 25).total === 100 && v(12.5, 12.5, 12.5, 12.5).pass && !v(12, 12.5, 12.5, 12.5).pass, "nota: 50 puntos para aprobar");
ok(!v(25, 25, 25, 4.5).pass && v(20, 20, 5, 5).pass, "nota: mínimo de 5 por prueba");

if (errors.length) { console.error(errors.join("\n")); console.error(`\n${errors.length} errores`); process.exit(1); }
console.log(`Contenido correcto: ${LEVELS.join(", ")}`);
