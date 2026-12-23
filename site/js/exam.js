// Exámenes: práctica por parte (corrección al momento, audio libre) y simulacro (tiempo oficial, audio como en el examen).
import { $, $$, esc, pic, mmss, sleep, store, toast, words, exam, health, playFile, stopAudio, addHistory } from "./util.js";
import { SPEC, MODS, MODS_ES, MAX, partName, verdict } from "./spec.js";
import { item, choiceHTML, matchHTML, mark, keysHTML, wireKeys } from "./quiz.js";
import { loose } from "./util.js";
import { micReady, micLevel, startRecording, closeMic } from "./mic.js";
import { aiBox } from "./prompt.js";

const app = () => $("#app");
let alive = 0; // cambia al salir de la página: corta relojes, audios y grabaciones pendientes
let cleanup = [];
export function leaveExam() { alive++; stopAudio(); closeMic(); cleanup.forEach((f) => f()); cleanup = []; }
export const examBusy = () => cleanup.length > 0;

const audioSrc = (l, n, t, b) => `audio/${l}/e${n}/h${t + 1}-${b + 1}.mp3`;
const objective = (m) => m === "ce" || m === "co";

/** Numera los ítems de un módulo entero: [{id, t, b, it, n}] */
function flat(ex, m) {
  const out = []; let n = 1;
  ex[m].forEach((t, ti) => t.blocks.forEach((b, bi) => b.items.forEach((raw, k) => out.push({ id: `${m}-${ti}-${bi}-${k}`, t: ti, b: bi, n: n++, it: t.options ? { q: raw[0], a: raw[1], why: raw[2], pts: raw[3] ?? 1 } : item(raw) }))));
  return out;
}
const optKeys = (t) => t.options.map((o) => ({ v: o.k, t: o.short ? `${o.k} · ${o.short}` : o.k }));
const sum = (xs) => xs.reduce((a, x) => a + x.it.pts, 0);
const num = (x) => String(Math.round(x * 10) / 10).replace(".", ",");

function partHTML(ex, m, ti, its, ans) {
  const t = ex[m][ti];
  return `<section data-part="${ti}" class="stack"><header class="stack"><h2>${partName(m, ti)} <span class="soft small">${num(sum(its.filter((x) => x.t === ti)))} puntos</span></h2><p lang="fr">${esc(t.intro)}</p></header>
    ${t.options ? `<div class="ads ${t.options[0].pic ? "pics" : ""}">${t.options.map((o) => `<div class="txt" lang="fr"><h3>${esc(o.k)}${o.title ? ` · ${esc(o.title)}` : ""}</h3>${o.pic ? pic(o.pic) : esc(o.text || "")}</div>`).join("")}</div>` : ""}
    ${t.blocks.map((b, bi) => `<div class="block" data-block="${ti}-${bi}">${b.title ? `<h3 lang="fr">${esc(b.title)}</h3>` : ""}${b.text ? `<div class="txt ${b.style === "sign" ? "sign" : ""}" lang="fr">${esc(b.text)}</div>` : ""}
      ${m === "co" ? `<div data-audio="${ti}-${bi}"></div>` : ""}
      ${its.filter((x) => x.t === ti && x.b === bi).map((x) => (t.options ? matchHTML(x.it, x.id, x.n, ans[x.id], optKeys(t)) : choiceHTML(x.it, x.id, x.n, ans[x.id]))).join("")}</div>`).join("")}</section>`;
}
const readAnswers = (root, ans) => { $$("input:checked", root).forEach((i) => (ans[i.name] = Number(i.value))); $$("select", root).forEach((s) => { if (s.value) ans[s.name] = s.value; else delete ans[s.name]; }); return ans; };
const rightText = (ex, m, x) => (x.it.o ? undefined : optKeys(ex[m][x.t]).find((o) => o.v === x.it.a)?.t);
const script = (ex, ti, bi) => { const b = ex.co[ti].blocks[bi]; const who = b.who || ex.co[ti].who || {}; return `<details><summary>Ver transcripción</summary><div class="txt" lang="fr">${b.script.map(([v, s]) => `${who[v] ? `<b>${esc(who[v])}:</b> ` : ""}${esc(s)}`).join("\n")}</div></details>`; };
function markAll(ex, m, its, ans, root) {
  its.forEach((x) => mark(root, x.id, x.it, ans[x.id], rightText(ex, m, x)));
  if (m === "co") $$("[data-audio]", root).forEach((d) => { const [t, b] = d.dataset.audio.split("-").map(Number); d.innerHTML = `<audio controls preload="none" src="${audioSrc(ex.level, ex.n, t, b)}"></audio>${script(ex, t, b)}`; });
  return earned(its, ans);
}
const earned = (its, ans) => sum(its.filter((x) => ans[x.id] === x.it.a));

// ---------------------------------------------------------------- página del examen
export async function examPage(l, n) {
  const ex = await exam(l, n), S = SPEC[l], st = store.get(`mock:${l}-${n}`), hist = store.get("history", []);
  const best = (m, t) => { const h = hist.filter((x) => x.kind === "part" && x.l === l && x.n === Number(n) && x.m === m && x.t === t); return h.length ? Math.max(...h.map((x) => x.pts / x.max)) : null; };
  app().innerHTML = `<p class="crumb"><a href="#/${l}">Línea ${l.toUpperCase()}</a></p><header class="stack"><h1>${esc(ex.title)}</h1><p class="lead">Para aprobar: ${esc(S.pass)}</p></header>
    <section class="panel stack"><h2>Simulacro completo</h2><p>Tiempos oficiales, audio como en el examen y nota al final. Puedes parar entre pruebas y seguir otro día.</p>
      <div class="scroll"><table><tr>${S.order.map((m) => `<th>${MODS[m]}</th>`).join("")}</tr><tr>${S.order.map((m) => `<td class="num">${S.min[m]} min${st?.done?.[m] != null ? ` <span class="pass">✓</span>` : ""}</td>`).join("")}</tr></table></div>
      <div class="row"><a class="btn go" href="#/${l}/exam/${n}/mock">${st ? (st.finished ? "Ver resultado" : "Continuar") : "Empezar simulacro"}</a>${st ? `<button class="btn lite" id="reset">Empezar de cero</button>` : ""}</div></section>
    <section class="stack"><h2>Practicar por partes</h2><p class="soft">Sin reloj, con explicación de cada respuesta. El audio se puede repetir. Si quieres un simulacro limpio, hazlo antes de practicar este examen.</p>
      <div class="cols">${S.order.map((m) => `<div class="panel stack"><h3 lang="fr">${MODS[m]}</h3><p class="soft small">${MODS_ES[m]}</p>${ex[m].map((t, i) => { const b = best(m, i); return `<a class="btn lite" style="justify-content:space-between" href="#/${l}/exam/${n}/${m}/${i}"><span>${partName(m, i)}</span><span class="small ${b == null ? "soft" : b >= .5 ? "pass" : "fail"}">${b == null ? esc(t.es) : Math.round(b * 100) + " %"}</span></a>`; }).join("")}</div>`).join("")}</div></section>`;
  if (st) $("#reset").onclick = () => { store.del(`mock:${l}-${n}`); examPage(l, n); };
}

// ---------------------------------------------------------------- práctica de una parte
export async function partPage(l, n, m, ti) {
  const ex = await exam(l, n); ti = Number(ti);
  if (!ex[m]?.[ti]) { location.hash = `#/${l}/exam/${n}`; return; }
  const save = (pts, max) => addHistory({ kind: "part", l, n: Number(n), m, t: ti, name: `${ex.title} · ${MODS[m]}, ${partName(m, ti)}`, pts, max });
  const nextLink = ex[m][ti + 1] ? `<a class="btn go" href="#/${l}/exam/${n}/${m}/${ti + 1}">${partName(m, ti + 1)}</a>` : "";
  app().innerHTML = `<p class="crumb"><a href="#/${l}">Línea ${l.toUpperCase()}</a> · <a href="#/${l}/exam/${n}">${esc(ex.title)}</a></p><h1 lang="fr">${MODS[m]}</h1><p class="note">${esc(ex[m][ti].tip || TIPS[l][m][ti])}</p><div id="body"></div>`;
  const body = $("#body");
  if (objective(m)) {
    const its = flat(ex, m).filter((x) => x.t === ti);
    body.innerHTML = `<form class="stack">${partHTML(ex, m, ti, its, {})}<div class="row" id="end"><button class="btn go">Comprobar</button></div></form>`;
    $$("[data-audio]", body).forEach((d) => { const [t, b] = d.dataset.audio.split("-"); d.innerHTML = `<audio controls preload="none" src="${audioSrc(l, n, +t, +b)}"></audio>`; });
    $("form", body).onsubmit = (e) => {
      e.preventDefault(); const ans = readAnswers(body, {});
      if (its.some((x) => ans[x.id] == null)) { toast("Te faltan respuestas. En el examen, contesta siempre: fallar no resta."); return; }
      const hits = markAll(ex, m, its, ans, body); const max = sum(its); save(hits, max);
      $("#end").innerHTML = `<p><b>${num(hits)} de ${num(max)} puntos</b></p><a class="btn lite" href="#/${l}/exam/${n}">Volver al examen</a>${nextLink}`;
    };
  } else if (m === "pe") {
    writeTask(body, ex, ti, {}, null);
    body.insertAdjacentHTML("beforeend", `<div class="row" id="end" style="margin-top:14px"><button class="btn go">Terminar y corregir</button></div>`);
    $("#end button").onclick = () => { const v = readWrite(body, ex, ti); if (!Object.values(v).some((x) => String(x).trim())) { toast("Escribe tu respuesta primero."); return; } $("#end").remove(); assessWrite(body, ex, ti, v, (p, max) => { save(p, max); body.insertAdjacentHTML("beforeend", `<div class="row">${nextLink}<a class="btn lite" href="#/${l}/exam/${n}">Volver al examen</a></div>`); }); };
  } else {
    const token = alive;
    body.innerHTML = `<div class="panel stack"><p>${esc(ex[m][ti].intro)}</p><p class="soft">Se graba en tu navegador para que te escuches después. La grabación no sale de tu ordenador, salvo que la compartas tú.</p><div><button class="btn go">Empezar</button></div></div>`;
    $("button", body).onclick = async () => { await micCheck(body, token); if (token !== alive) return; const rec = await speakTask(body, ex, ti, token, true); if (token !== alive) return; assessSpeak(body, ex, ti, rec, (p, max) => { save(p, max); body.insertAdjacentHTML("beforeend", `<div class="row">${nextLink}<a class="btn lite" href="#/${l}/exam/${n}">Volver al examen</a></div>`); }); };
  }
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- escribir
function writeTask(root, ex, ti, val) {
  const t = ex.pe[ti];
  if (t.type === "form") {
    root.innerHTML = `<section class="stack" data-w="${ti}"><h2>${partName("pe", ti)}</h2><p>${esc(t.intro)}</p><div class="txt">${esc(t.text)}</div><div class="panel stack" lang="fr"><h3>${esc(t.title)}</h3>${t.fields.map((f, i) => `<label class="row"><span style="flex:0 0 150px">${esc(f[0])}</span>${f[2] ? `<input type="text" data-f="${i}" style="flex:1;min-width:180px" autocomplete="off" spellcheck="false" value="${esc(val[i] || "")}">` : `<b>${esc(f[1])}</b>`}</label>`).join("")}</div></section>`;
  } else {
    root.innerHTML = `<section class="stack" data-w="${ti}"><h2>${partName("pe", ti)}</h2><p lang="fr">${esc(t.prompt)}</p>${t.post ? `<div class="txt" lang="fr">${esc(t.post)}</div>` : ""}${t.points ? `<ul lang="fr">${t.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}<p class="soft">Mínimo ${t.words} palabras</p>${keysHTML}<textarea lang="fr" spellcheck="false" autocomplete="off" aria-label="Tu texto">${esc(val.text || "")}</textarea><p class="small soft" data-wc aria-live="off"></p></section>`;
    const ta = $("textarea", root), wc = () => ($("[data-wc]", root).textContent = `${words(ta.value)} de ${t.words} palabras`); ta.addEventListener("input", wc); wc(); wireKeys(root, () => ta);
  }
}
const readWrite = (root, ex, ti) => (ex.pe[ti].type === "form" ? Object.fromEntries($$("[data-f]", root).map((i) => [i.dataset.f, i.value])) : { text: $("textarea", root)?.value || "" });
const formHits = (t, v) => t.fields.filter((f, i) => f[2] && loose(v[i] || "", f[1])).length;

function assessWrite(root, ex, ti, v, done) {
  const t = ex.pe[ti];
  if (t.type === "form") {
    const n = t.fields.filter((f) => f[2]).length, h = formHits(t, v);
    root.innerHTML = `<section class="panel stack"><h2>${partName("pe", ti)}: ${h} de ${n}</h2><table>${t.fields.map((f, i) => (f[2] ? `<tr><td>${esc(f[0])}</td><td class="${loose(v[i] || "", f[1]) ? "pass" : "fail"}">${esc(v[i] || "sin respuesta")}</td><td><b lang="fr">${esc([].concat(f[1])[0])}</b></td></tr>` : "")).join("")}</table></section>`;
    done(h, n); return;
  }
  const wc = words(v.text), short = wc < t.words / 2;
  root.innerHTML = `<section class="stack"><h2>${partName("pe", ti)}: compara y puntúa</h2><p lang="fr">${esc(t.prompt)}</p>${t.points ? `<ul lang="fr">${t.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}<div class="cols"><div class="stack"><h3>Tu texto <span class="soft small">${wc} palabras</span></h3><div class="txt" lang="fr">${esc(v.text) || "(vacío)"}</div></div><div class="stack"><h3>Modelo</h3><div class="txt" lang="fr">${esc(t.model)}</div></div></div><div data-assess></div></section>`;
  if (short) toast(`Con menos de ${t.words / 2} palabras, el ejercicio vale 0 en el examen.`);
  assess($("[data-assess]", root), { level: ex.level, mod: "pe", part: ti, task: { prompt: t.prompt, post: t.post, points: t.points, words: t.words }, response: v.text, zero: short }, done);
}

// ---------------------------------------------------------------- hablar
async function record(sec, token, onTick) {
  const ok = noMic ? false : await micReady();
  if (token !== alive) { closeMic(); return null; }
  const mr = ok ? startRecording() : null, meter = { v: 0 }, off = mr ? micLevel((v) => (meter.v = v)) : () => {};
  let stop = false; const finish = () => (stop = true); cleanup.push(finish);
  const end = Date.now() + sec * 1000;
  while (!stop && Date.now() < end) { onTick((end - Date.now()) / 1000, !!mr, finish, meter.v); await sleep(120); }
  cleanup = cleanup.filter((f) => f !== finish); off();
  if (!mr) return null;
  const { blob, cut } = await mr.stop();
  if (cut && token === alive) toast("La grabación ha salido cortada: el micrófono dejó de enviar audio. Revísalo.");
  return blob;
}
let noMic = false; // la persona ha elegido seguir sin micrófono
/** Prueba de micrófono antes de hablar: graba unos segundos y deja escucharse. */
async function micCheck(root, token) {
  noMic = false;
  for (;;) {
    root.innerHTML = `<section class="panel stack"><h2>Prueba de micrófono</h2><p>Di algo en voz alta, por ejemplo: <span lang="fr">«Bonjour, j’apprends le français.»</span> La barra tiene que moverse.</p><div class="meter"><i data-lvl style="width:0"></i></div><p data-msg class="soft" role="status">Permite el micrófono si el navegador lo pide.</p><div class="row" data-acts></div></section>`;
    const msg = $("[data-msg]", root), acts = $("[data-acts]", root), ok = await micReady();
    if (token !== alive) { closeMic(); return; }
    let url = null;
    if (ok) {
      let max = 0; const mr = startRecording(), off = micLevel((v) => { max = Math.max(max, v); const l = $("[data-lvl]", root); if (l) l.style.width = `${Math.round(v * 100)}%`; });
      for (let s = 5; s > 0 && token === alive; s--) { msg.textContent = `Grabando: ${s} s`; await sleep(1000); }
      off(); const r = await mr?.stop(); if (token !== alive) return;
      if (r?.blob) url = URL.createObjectURL(r.blob);
      msg.textContent = !url ? "No se ha grabado nada. Prueba con otro micrófono u otro navegador." : max < .04 ? "Casi no se oye. Acércate, sube el volumen del micrófono o elige otro en el navegador." : "Escúchate. Si se oye bien, sigue.";
    } else msg.textContent = "No hay acceso al micrófono. Permítelo en el candado de la barra de direcciones y prueba otra vez.";
    acts.innerHTML = `${url ? `<audio controls src="${url}"></audio><button type="button" class="btn go" data-a="go">Seguir</button>` : ""}<button type="button" class="btn" data-a="again">Probar otra vez</button>${url ? "" : `<button type="button" class="btn lite" data-a="skip">Seguir sin micrófono</button>`}`;
    const a = await new Promise((r) => { cleanup.push(() => r("exit")); $$("[data-a]", acts).forEach((b) => (b.onclick = () => r(b.dataset.a))); });
    if (url) URL.revokeObjectURL(url);
    if (token !== alive || a === "exit") return;
    if (a === "skip") noMic = true;
    if (a !== "again") return;
  }
}
async function speakTask(root, ex, ti, token, practice) {
  const t = ex.po[ti], recs = [];
  for (let i = 0; i < t.steps.length; i++) {
    const s = t.steps[i];
    root.innerHTML = `<section class="stack"><h2>${partName("po", ti)} · ${i + 1} de ${t.steps.length}</h2><p>${esc(s.do)}</p>${s.show ? `<div class="txt" lang="fr" style="font-size:1.15rem">${esc(s.show)}</div>` : ""}${s.hear ? `<p class="soft" data-st>Escucha…</p>` : ""}<div class="panel row" data-rec></div></section>`;
    if (s.hear) { await playFile(`audio/${ex.level}/e${ex.n}/s${ti + 1}-${i + 1}.mp3`); if (token !== alive) return []; const st = $("[data-st]", root); if (st) st.innerHTML = practice ? `<span lang="fr">«${esc(s.hear)}»</span>` : "Te toca."; }
    const box = $("[data-rec]", root);
    const blob = await record(s.sec, token, (left, on, stop, lvl) => { if (!box.firstChild) { box.innerHTML = `<span class="rec"></span><b data-left></b><span>${on ? "Grabando" : "Sin micrófono: habla en voz alta igualmente"}</span>${on ? `<span class="meter" style="flex:1;min-width:90px"><i data-lvl style="width:0"></i></span>` : ""}<button type="button" class="btn sm">He terminado</button>`; $("button", box).onclick = stop; } $("[data-left]", box).textContent = mmss(left + 1); if (on) $("[data-lvl]", box).style.width = `${Math.round(lvl * 100)}%`; });
    if (token !== alive) return [];
    recs.push(blob);
  }
  return recs;
}
function assessSpeak(root, ex, ti, recs, done) {
  const t = ex.po[ti], urls = recs.map((b) => (b ? URL.createObjectURL(b) : null));
  root.innerHTML = `<section class="stack"><h2>${partName("po", ti)}: escúchate y puntúa</h2>${t.steps.map((s, i) => `<div class="panel stack"><p><b>${i + 1}.</b> ${esc(s.do)}</p>${s.show ? `<p lang="fr" style="white-space:pre-line">${esc(s.show)}</p>` : ""}${s.hear ? `<p lang="fr">«${esc(s.hear)}»</p>` : ""}${urls[i] ? `<audio controls src="${urls[i]}"></audio>` : `<p class="soft">Sin grabación</p>`}<details><summary>Ver respuesta modelo</summary><p lang="fr" style="white-space:pre-line">${esc(s.model)}</p></details></div>`).join("")}<div data-assess></div></section>`;
  assess($("[data-assess]", root), { level: ex.level, mod: "po", part: ti, task: t.steps.map((s) => ({ instruction: s.do, card: s.show, examiner: s.hear, seconds: s.sec })), recs }, done);
}

// ---------------------------------------------------------------- baremo: autoevaluación, o corrección con IA en local
const LABEL = (l) => [`${l}+ · Por encima`, `${l} · Conseguido`, `Por debajo de ${l}`, "Insuficiente"];
async function assess(root, job, done) {
  const cs = SPEC[job.level][job.mod][job.part];
  root.innerHTML = `<form class="panel stack"><h3>Puntúate con el baremo del examen</h3>${cs.map((c, i) => `<label class="row" style="justify-content:space-between"><span><b>${esc(c.name)}</b><br><span class="small soft">${esc(c.help)}</span></span><select name="c${i}" required><option value="">Elige</option>${c.scale.map((p, k) => `<option value="${p}" ${job.zero && k === c.scale.length - 1 ? "selected" : ""}>${LABEL(job.level.toUpperCase())[k]} (${String(p).replace(".", ",")})</option>`).join("")}</select></label>`).join("")}<div class="row"><button class="btn go" data-save>Guardar puntuación</button><span data-ai></span></div><div data-fb class="stack"></div><div data-own></div></form>`;
  if (!job.zero) aiBox($("[data-own]", root), job, cs);
  let ai = null;
  $("form", root).onsubmit = (e) => { e.preventDefault(); const v = cs.map((_, i) => Number($(`[name=c${i}]`, root).value)); const p = v.reduce((a, b) => a + b, 0); const max = cs.reduce((a, c) => a + c.scale[0], 0); $$("select", root).forEach((s) => (s.disabled = true)); $("[data-save]", root).remove(); $("[data-ai]", root).innerHTML = `<b>${String(p).replace(".", ",")} de ${max} puntos</b>`; saveMine(job, p, max, ai); done(p, max); };
  const h = await health(); if (!h?.grader || job.zero) return;
  const slot = $("[data-ai]", root); if (!slot) return;
  const list = h.graders || [], pref = store.get("grader", "auto");
  slot.innerHTML = `<span class="row"><button type="button" class="btn">Corregir con IA</button><select aria-label="Quién corrige"><option value="auto">Automático (${esc(h.grader)})</option>${list.map((g) => `<option value="${esc(g.id)}" ${g.id === pref ? "selected" : ""}>${esc(g.name)}</option>`).join("")}</select></span>`;
  $("button", slot).onclick = async () => {
    const fb = $("[data-fb]", root), grader = $("select", slot).value; store.set("grader", grader); slot.textContent = "Corrigiendo… puede tardar un par de minutos."; const token = alive;
    try {
      let response = job.response;
      if (job.recs) {
        const parts = [];
        for (const [i, b] of job.recs.entries()) { if (!b) { parts.push(`[${i + 1}] (sin grabación)`); continue; } const r = await fetch("api/transcribe", { method: "POST", headers: { "Content-Type": b.type || "audio/webm" }, body: b }); const d = await r.json(); if (!r.ok) throw new Error(d.error); parts.push(`[${i + 1}] ${d.text}`); }
        response = parts.join("\n");
      }
      const r = await fetch("api/grade", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ level: job.level, mod: job.mod, part: job.part, task: job.task, response, criteria: cs, grader }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error || "Error del corrector");
      if (token !== alive) return;
      ai = { response, corrected: d.corrected, errors: d.errors || [], tip: d.tip, by: d.grader };
      if ($("[data-save]", root) == null) saveMine(job, null, null, ai);
      cs.forEach((c, i) => { const s = $(`[name=c${i}]`, root), g = d.criteria?.[i]; if (g && !s.disabled) s.value = String(c.scale.reduce((a, b) => (Math.abs(b - g.points) < Math.abs(a - g.points) ? b : a))); });
      slot.textContent = "Puntos propuestos arriba. Puedes cambiarlos.";
      fb.innerHTML = `${job.recs ? `<div class="txt" lang="fr"><h3>Lo que se ha entendido</h3>${esc(response)}</div>` : ""}<div class="note">${esc(d.tip)}</div><ul>${(d.criteria || []).map((c) => `<li><b>${esc(c.name)}:</b> ${esc(c.reason)}</li>`).join("")}</ul>${d.errors?.length ? `<div class="scroll"><table><tr><th>Has puesto</th><th>Mejor</th><th>Por qué</th></tr>${d.errors.map((e) => `<tr><td lang="fr">${esc(e.original)}</td><td lang="fr"><b>${esc(e.correction)}</b></td><td>${esc(e.explanation)}</td></tr>`).join("")}</table></div>` : ""}<div class="txt" lang="fr"><h3>Tu texto corregido</h3>${esc(d.corrected)}</div>`;
    } catch (err) { slot.textContent = `No se ha podido corregir: ${err.message}. Puntúate tú con el modelo delante.`; }
  };
}

/** Guarda la respuesta puntuada para «Mis respuestas». Los audios no se guardan. */
let lastMine = null;
function saveMine(job, pts, max, ai) {
  const list = store.get("mine", []), old = lastMine?.job === job ? list.find((x) => x.ts === lastMine.ts) : null;
  const text = ai?.response || job.response || "";
  if (old) Object.assign(old, ai, pts != null ? { pts, max } : {}, { response: text });
  else { if (!text.trim() || pts == null) return; const ts = Date.now(); lastMine = { job, ts }; list.push({ ts, l: job.level, mod: job.mod, part: job.part, task: job.mod === "pe" ? job.task.prompt : job.task.map((t) => t.instruction).join(" "), pts, max, ...ai, response: text }); }
  store.set("mine", list.slice(-60));
}

// ---------------------------------------------------------------- simulacro
export async function mockPage(l, n) {
  const ex = await exam(l, n), S = SPEC[l], key = `mock:${l}-${n}`, token = alive;
  const st = store.get(key) || { ans: {}, w: {}, done: {}, left: {} }; const save = () => store.set(key, st);
  const m = S.order.find((x) => st.done[x] == null);
  if (!m) return resultPage(ex, st, save);
  app().innerHTML = `<p class="crumb"><a href="#/${l}/exam/${n}">${esc(ex.title)}</a> · prueba ${S.order.indexOf(m) + 1} de 4</p><h1 lang="fr">${MODS[m]}</h1><div class="panel stack"><p class="lead">${S.min[m]} minutos · ${ex[m].length} ejercicios</p><p>${m === "co" ? "Ponte auriculares. El audio avanza solo y no se puede parar ni repetir." : m === "po" ? "Necesitas micrófono y un sitio tranquilo. Las preguntas del examinador están grabadas." : m === "pe" ? "Escribe sin traductor ni diccionario, como en el examen." : "Reparte el tiempo entre las partes. Contesta todo: los fallos no restan."}</p>${m === "po" ? `<p class="note">En el examen real tienes 10 minutos para preparar ${S.prep.map((i) => partName(m, i)).join(" y ")} y tomar notas. Ábrelas aquí debajo, prepáralas y empieza.</p>${S.prep.map((i) => `<details><summary>${partName(m, i)}</summary><p>${esc(ex.po[i].intro)}</p><p lang="fr" style="white-space:pre-line">${esc(ex.po[i].steps.find((s) => s.show)?.show || "")}</p></details>`).join("")}` : ""}<div><button class="btn go">${st.left[m] ? "Continuar" : "Empezar"}</button></div></div>`;
  $("button", app()).onclick = () => run().catch((e) => { console.error(e); toast("Algo ha fallado. Recarga la página: tus respuestas están guardadas."); });
  async function run() {
    const root = app(); let left = st.left[m] ?? S.min[m] * 60, ended = false;
    root.innerHTML = `<div class="clock" role="timer"><b>${MODS[m]}</b><span data-msg></span><time></time></div><div class="tabs">${m !== "po" ? ex[m].map((_, i) => `<button type="button" data-tab="${i}">${partName(m, i)}</button>`).join("") : ""}</div><div id="mb"></div>${m !== "po" ? `<div><button class="btn go" id="fin">Entregar ${MODS[m]}</button></div>` : ""}`;
    const box = $("#mb"), its = objective(m) ? flat(ex, m) : null;
    if (its) box.innerHTML = ex[m].map((_, i) => partHTML(ex, m, i, its, st.ans)).join("");
    if (m === "pe") { box.innerHTML = ex[m].map((_, i) => `<div data-part="${i}" data-wt="${i}"></div>`).join(""); ex[m].forEach((_, i) => writeTask($(`[data-wt="${i}"]`), ex, i, st.w[i] || {})); }
    const tab = (i) => { $$("[data-part]", box).forEach((s) => (s.hidden = Number(s.dataset.part) !== i)); $$("[data-tab]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.tab) === i))); };
    $$("[data-tab]").forEach((b) => (b.onclick = () => { tab(Number(b.dataset.tab)); window.scrollTo(0, 0); })); if (m !== "po") tab(0);
    const snap = () => { if (its) readAnswers(box, st.ans); if (m === "pe") ex[m].forEach((_, i) => (st.w[i] = readWrite($(`[data-wt="${i}"]`), ex, i))); st.left[m] = left; save(); };
    let last = Date.now();
    const tick = () => { const now = Date.now(); left -= (now - last) / 1000; last = now; const t = $(".clock time"); if (t) t.textContent = mmss(left); $(".clock")?.classList.toggle("low", left < 120); if (left <= 0) finish(); };
    const timer = m === "po" ? null : setInterval(tick, 500), saver = m === "po" ? null : setInterval(snap, 4000);
    const off = () => { clearInterval(timer); clearInterval(saver); }; cleanup.push(off, () => { if (!ended && m !== "po") snap(); });
    if (timer) tick();
    async function finish() {
      if (ended) return; ended = true; snap(); off(); cleanup = []; stopAudio();
      if (its) { st.done[m] = earned(its, st.ans); save(); return mockPage(l, n); }
      root.innerHTML = `<h1>Corregir ${MODS[m]}</h1><div id="as" class="stack"></div>`; await assessAll();
    }
    async function assessAll(recs) {
      let sum = 0;
      for (let i = 0; i < ex[m].length; i++) {
        const d = document.createElement("div"); $("#as").append(d);
        await new Promise((r) => { const cb = (p) => { sum += p; r(); }; m === "pe" ? assessWrite(d, ex, i, st.w[i] || {}, cb) : assessSpeak(d, ex, i, recs[i], cb); });
        if (token !== alive) return;
      }
      st.done[m] = sum; save();
      const b = document.createElement("div"); b.innerHTML = `<button class="btn go">Seguir</button>`; $("#as").append(b); b.firstChild.onclick = () => mockPage(l, n); b.firstChild.focus();
    }
    if ($("#fin")) $("#fin").onclick = (e) => { const b = e.currentTarget; if (b.dataset.sure) return finish(); b.dataset.sure = 1; b.textContent = "¿Seguro? Pulsa otra vez para entregar"; setTimeout(() => { delete b.dataset.sure; b.textContent = `Entregar ${MODS[m]}`; }, 4000); };
    if (m === "co") {
      const msg = (t) => { const e = $("[data-msg]"); if (e) e.textContent = t; }, on = () => token === alive && !ended;
      const wait = async (sec, text) => { for (let s = sec; s > 0 && on(); s--) { msg(`${text}: ${s} s`); await sleep(1000); } };
      const focus = (t, b) => { const el = $(`[data-block="${t}-${b}"]`); $$(".block.now").forEach((x) => x.classList.remove("now")); el.classList.add("now"); el.scrollIntoView({ block: "center" }); };
      const play = async (t, b, p) => { msg(`Escuchando (${p}.ª vez)`); const ok = await playFile(audioSrc(l, n, t, b)); if (on() && !ok) { msg("El audio no ha cargado"); await sleep(1500); } };
      for (let t = 0; t < ex[m].length && on(); t++) {
        const T = ex[m][t], B = T.blocks.map((_, b) => b); tab(t); window.scrollTo(0, 0);
        // Con `loop`, como en el examen: suenan todos los diálogos seguidos y luego se repite la serie.
        const plan = T.loop ? [1, 2].flatMap((p) => B.map((b) => [b, p])) : B.flatMap((b) => [[b, 1], [b, 2]]);
        for (const [i, [b, p]] of plan.entries()) {
          if (!on()) return;
          focus(t, b); if (T.loop ? i === 0 : p === 1) await wait(T.preview, "Lee las preguntas");
          if (on()) await play(t, b, p); if (on()) await wait(T.pause[p - 1], "Contesta");
        }
      }
      if (!on()) return;
      msg("Fin del audio. Revisa y entrega."); $$(".block.now").forEach((x) => x.classList.remove("now"));
    }
    if (m === "po") {
      $(".clock time").textContent = ""; const recs = []; await micCheck(box, token); if (token !== alive) return;
      for (let i = 0; i < ex[m].length; i++) { recs.push(await speakTask(box, ex, i, token, false)); if (token !== alive) return; }
      cleanup = []; root.innerHTML = `<h1>Corregir ${MODS[m]}</h1><div id="as" class="stack"></div>`; await assessAll(recs);
    }
  }
}
function resultPage(ex, st, save) {
  const l = ex.level, S = SPEC[l], v = verdict(l, st.done), max = MAX, low = S.order.filter((m) => v.p[m] < 5);
  if (!st.finished) { st.finished = Date.now(); save(); addHistory({ kind: "mock", l, n: ex.n, name: ex.title, pts: v.total, max: 100, pass: v.pass, p: v.p }); }
  const weak = S.order.reduce((a, b) => (v.p[a] <= v.p[b] ? a : b));
  app().innerHTML = `<p class="crumb"><a href="#/${l}/exam/${ex.n}">${esc(ex.title)}</a></p><h1>Resultado</h1><section class="panel stack"><p class="score ${v.pass ? "pass" : "fail"}">${num(v.total)}/100</p><p class="lead">${v.pass ? "Admis : aprobado." : low.length && v.total >= 50 ? `Suspendido por no llegar a 5 en ${low.map((m) => MODS[m]).join(" y ")}.` : "Todavía no."} ${esc(S.pass)}</p>
    <div class="scroll"><table>${S.order.map((m) => `<tr><th>${MODS[m]}</th><td class="num">${(Math.round(v.p[m] * 10) / 10).toLocaleString("es")} de ${max}</td><td style="width:45%"><div class="meter"><i style="width:${Math.min(100, v.p[m] / max * 100)}%"></i></div></td></tr>`).join("")}</table></div><p>${v.p[weak] / max < .9 ? `Lo que más te conviene practicar ahora: <b>${MODS[weak]}</b>. ` : ""}Escribir y hablar dependen de cómo te hayas puntuado, así que toma la nota como orientación.</p><div class="row"><a class="btn go" href="#/${l}/exam/${ex.n}/${weak}/0">Practicar ${MODS[weak]}</a><a class="btn lite" href="#/${l}">Volver a la línea</a></div></section>
    ${["co", "ce"].map((m) => `<details class="panel"><summary>Revisar ${MODS[m]}</summary><div data-rev="${m}" class="stack"></div></details>`).join("")}`;
  $$("details:has([data-rev])").forEach((d) => (d.ontoggle = () => { const r = $("[data-rev]", d), m = r.dataset.rev; if (r.innerHTML || !d.open) return; const its = flat(ex, m); r.innerHTML = ex[m].map((_, i) => partHTML(ex, m, i, its, st.ans)).join(""); markAll(ex, m, its, st.ans, r); }));
  window.scrollTo(0, 0);
}

const TIPS = {
  a1: {
    co: ["Lee las preguntas y subraya qué te piden: una hora, un sitio o un objeto. Vas a oírlo dos veces: a la primera marca lo claro.", "En los avisos públicos lo importante son los números y las órdenes. El audio suele nombrar más de una opción.", "Es un mensaje de trabajo. Fíjate en quién hace cada cosa y cuándo.", "Seis imágenes y cuatro diálogos: sobran dos. Suenan los cuatro seguidos y luego se repiten.", "Marca Oui solo si oyes el nombre del objeto. Prepara mentalmente las palabras antes de que suene."],
    ce: ["Es un mensaje personal. Busca para qué te escriben y qué tienes que hacer.", "Lee las indicaciones paso a paso y dibuja el camino en un papel.", "Las horas y los días lo deciden todo. Mira bien «du… au», «le» y «tous les».", "Es un artículo corto. Las preguntas siguen el orden del texto."],
    pe: ["Copia cada dato en su casilla. «Nationalité» pide un adjetivo (espagnole), no el país.", "40 palabras como mínimo. Saluda, di todo lo que pide el enunciado y despídete. Con menos de 20 palabras es un 0."],
    po: ["Sin preparación. Contesta con frases completas, aunque sean cortas: «J’habite à…».", "Con cada tarjeta, haz una pregunta entera: «Est-ce que vous aimez le café ?». Usa «vous».", "Saluda, pide, pregunta el precio, paga y despídete. «Je voudrais» en vez de «je veux»."],
  },
  a2: {
    co: ["Seis avisos cortos, una pregunta cada uno. Tienes 15 segundos para leerla.", "Tres documentos de radio con dos preguntas cada uno.", "Un mensaje largo de contestador. Anota días, horas y lo que tienes que hacer.", "¿Qué hace la persona: invita, se disculpa, pregunta? Sobran dos situaciones."],
    ce: ["Primero lee lo que busca cada persona y después los anuncios. Cada uno se usa una vez.", "Un mensaje con instrucciones. Fíjate en el orden: d’abord, puis, avant de, après.", "Tres documentos cortos del trabajo. Ve al dato, no leas todo con el mismo cuidado.", "Las preguntas siguen el orden del artículo. Busca la idea, no la misma palabra."],
    pe: ["60 palabras como mínimo. Cuenta en pasado: passé composé para lo que pasó, imparfait para cómo era. Añade tu opinión.", "Contesta a todo lo que te preguntan: acepta o rechaza, da una razón y propón algo."],
    po: ["Un minuto y medio sobre ti. Enlaza ideas con «et», «mais», «parce que».", "Dos minutos tú solo: responde a las preguntas de la tarjeta en orden y da ejemplos.", "Saluda, explica lo que necesitas, pregunta precios y horarios y llega a un acuerdo."],
  },
  b1: {
    co: ["Una conversación. Tienes un minuto para leer: subraya la palabra clave de cada pregunta.", "Entrevista de radio. Las preguntas van en el orden del audio.", "Reportaje. Distingue lo que hace la persona de lo que le gustaría."],
    ce: ["Aplica cada criterio a cada anuncio por separado. Son 16 casillas de medio punto: no dejes ninguna vacía.", "En Vrai/Faux busca la frase que lo demuestra. «Certains» no es «tous».", "Primero lee el artículo entero para saber qué defiende cada persona."],
    pe: ["160 palabras como mínimo. Presentación, dos argumentos con ejemplos tuyos y conclusión. Reserva cinco minutos para repasar verbos y concordancias."],
    po: ["Dos o tres minutos sobre ti: pasado, presente y planes. Sin preparación.", "Sin preparación. Tienes un problema: explica tu postura, escucha, propón una solución y cierra el acuerdo.", "Presenta el tema en una frase, da tu opinión, dos argumentos con ejemplos y una conclusión. Después te harán preguntas."],
  },
};
