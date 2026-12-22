// Checks the Chapter I narrative package (docs/narrative) and, with --write, regenerates the files derived from it:
// localization/es/chapter-01.json, dialogues/recording-script.md and the scenes the campaign book plays
// (packages/game-core/src/content/ashes-chapter-1.ts). No dependencies.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = join(ROOT, 'docs/narrative'), CH = join(DOCS, 'volumes/volume-01/chapter-01');
const read = (p) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const errors = [], fail = (m) => { if (!errors.includes(m)) errors.push(m); };
const HEROES = 'kael torvald ingrith jarek inigo martino sylra nilo liss kerra manveth eldric ismere vesna sabeth silvia maelis orsen runa aldous dorrin'.split(' ');
const GRADES = ['complete', 'costly', 'partial', 'retreat', 'defeat'];
const NO_CAST = ['narrador', 'hueco', 'cronica', ...HEROES]; // heroes: castBook gives the four canonical parts to whoever plays

// ---------------------------------------------------------------- scripts (Markdown tables)
const cond = (s) => s.split('+').map((x) => x.trim()).filter(Boolean);
const scenes = {}, lines = {}, labels = {}, sequence = {};
function parse(file, isScene) {
  let id, table;
  sequence[file] = read(join(CH, file)).match(/^# .*?— (.+?)(?: y .*| \(.*)?$/m)?.[1]; // the rest of some titles gives the outcome away
  for (const l of read(join(CH, file)).split('\n')) {
    const h = l.match(/^## `(\w+)` — (.+)/);
    if (h) {
      id = h[1]; table = undefined;
      if (scenes[id]) fail(`escena repetida: ${id}`);
      scenes[id] = { file, title: h[2].trim(), isScene, fields: new Set(), choices: {}, assets: new Set() };
      continue;
    }
    if (!id) continue;
    const f = l.match(/^(?:- )?\*\*(\d+)(?:–(\d+))? /);
    if (f) for (let n = +f[1]; n <= +(f[2] ?? f[1]); n++) scenes[id].fields.add(n);
    if (f?.[1] === '14') scenes[id].state = [...l.matchAll(/`(\w+)`/g)].map((m) => m[1]);
    if (f?.[1] === '15') scenes[id].goes = [...l.slice(l.indexOf('→') + 1).matchAll(/`(\w+)`/g)].map((m) => m[1]);
    if (f?.[1] === '16') for (const m of l.matchAll(/`([a-z0-9-]+)`/g)) scenes[id].assets.add(m[1]);
    if (!l.startsWith('|')) continue;
    const c = l.trim().replace(/^\||\|$/g, '').split('|').map((x) => x.trim());
    if (/^-+$/.test(c[0])) continue;
    if (c[0] === 'Nº' || c[0] === 'Elección') { table = c[0]; continue; }
    if (table === 'Nº') {
      if (c.length !== 7) { fail(`${id}: fila con ${c.length} columnas: ${l.slice(0, 60)}`); continue; }
      const key = `${id}.${c[0]}`;
      if (lines[key]) fail(`línea repetida: ${key}`);
      if (!c[6]) fail(`línea sin texto: ${key}`);
      if (/\b(TODO|TBD|XXX)\b|lorem ipsum/.test(c[6])) fail(`marcador sin escribir: ${key}`);
      lines[key] = { id: key, scene: id, n: c[0], who: c[1], pose: c[2], pos: c[3], dir: c[4], when: cond(c[5]), text: c[6] };
    } else if (table === 'Elección') {
      if (c.length !== 5) { fail(`${id}: elección con ${c.length} columnas`); continue; }
      scenes[id].choices[c[0]] = { when: cond(c[2]), rule: c[3] === 'mayoría cualificada' ? 'qualified_majority' : 'group' };
      labels[`${id}.${c[0]}.label`] = c[1];
    }
  }
}
for (const f of readdirSync(join(CH, 'scenes')).sort()) parse(`scenes/${f}`, true);
for (const f of ['hero-voices', 'barks', 'chronicle', 'briefings']) parse(`dialogues/${f}.md`, false);
const byScene = Map.groupBy ? Map.groupBy(Object.values(lines), (l) => l.scene) : Object.values(lines).reduce((m, l) => m.set(l.scene, [...(m.get(l.scene) ?? []), l]), new Map());
const linesOf = (scene) => byScene.get(scene) ?? [];

// ---------------------------------------------------------------- graph: references
const graph = JSON.parse(read(join(CH, 'campaign-graph.json')));
const assets = JSON.parse(read(join(CH, 'cinematics/assets.json'))).assets;
const storyboard = read(join(CH, 'cinematics/storyboard.md')), encounters = read(join(CH, 'encounters/encounters.md'));
const nextOf = (n) => [...(n.transitions ?? []), ...(n.choices ?? []), ...(n.outcomes ?? [])].map((x) => x.to).filter(Boolean);
const nodes = Object.fromEntries(graph.nodes.map((n) => [n.id, n]));
if (Object.keys(nodes).length !== graph.nodes.length) fail('hay nodos con el mismo id');
const market = Object.fromEntries([...read(join(ROOT, 'packages/game-core/src/content/items.ts')).matchAll(/^\s*(?:(\w+)|'(\w+)'): \{.*?market: (\d)/gm)].map((m) => [m[1] ?? m[2], +m[3]]));
if (!Object.values(market).includes(1)) fail('no se han podido leer los objetos de items.ts');
const flagOf = (c) => c.replace(/^!/, '');
const isFlag = (c) => !/^(party|grade):/.test(flagOf(c));
const written = new Set(), readFlags = new Set(graph.removals.map((r) => r.when));
const useCond = (cs, where) => { for (const c of cs ?? []) {
  const f = flagOf(c);
  if (f.startsWith('party:')) { if (!HEROES.includes(f.slice(6))) fail(`${where}: héroe desconocido ${f}`); }
  else if (f.startsWith('grade:')) { if (!GRADES.includes(f.slice(6))) fail(`${where}: grado desconocido ${f}`); readFlags.add(f); }
  else { readFlags.add(f); if (!graph.state[f]) fail(`${where}: bandera sin declarar ${f}`); }
} };
const useEffects = (es, where) => { for (const e of es ?? []) {
  if (!['flag', 'meet', 'discover', 'world', 'wound', 'item', 'gold'].includes(e.type)) fail(`${where}: consecuencia no admitida en el capítulo: ${e.type}`);
  if (e.type === 'flag') { written.add(e.id); if (!graph.state[e.id]) fail(`${where}: bandera sin declarar ${e.id}`); }
  if (e.type === 'item' && market[e.item] !== 1) fail(`${where}: ${e.item} no es un objeto del Acto I`);
  if (e.type === 'world' && !Object.values(lines).some((l) => l.who === 'cronica' && l.text === e.text)) fail(`${where}: crónica distinta de chronicle.md`);
} };
const goTo = (id, where) => { if (!nodes[id]) fail(`${where}: lleva a un nodo que no existe: ${id}`); };

for (const n of graph.nodes) {
  const s = scenes[n.id];
  useCond(n.requires, n.id); useEffects(n.effects, n.id);
  for (const t of n.transitions ?? []) { goTo(t.to, n.id); useCond(t.when, n.id); }
  for (const c of n.choices ?? []) {
    const at = `${n.id}.${c.id}`, md = s?.choices[c.id];
    if (c.to) goTo(c.to, at);
    useCond(c.when, at); useEffects(c.effects, at);
    if (!md) fail(`${at}: la elección no está en el guion`);
    else if (String(md.when) !== String(c.when ?? []) || md.rule !== c.rule) fail(`${at}: condición o regla de voto distinta en guion y grafo`);
  }
  for (const c of Object.keys(s?.choices ?? {})) if (!n.choices?.some((x) => x.id === c)) fail(`${n.id}.${c}: la elección no está en el grafo`);
  for (const o of n.outcomes ?? []) {
    goTo(o.to, n.id); useEffects(o.effects, n.id);
    if (!GRADES.includes(o.grade) || !['heroes', 'hollow'].includes(o.engine)) fail(`${n.id}: desenlace no válido`);
  }
  if (n.outcomes && !n.outcomes.some((o) => o.failure)) fail(`${n.id}: sin transición de derrota`);
  if (n.gameplay && !encounters.includes(`## \`${n.gameplay.split('#')[1]}\``)) fail(`${n.id}: falta su ficha en encounters.md`);
  if (n.engine.status === 'needs' && !n.engine.fallback) fail(`${n.id}: necesita motor y no tiene alternativa provisional`);
  if (n.shop && !graph.shops[n.shop]) fail(`${n.id}: tienda desconocida ${n.shop}`);
  if (n.shop) for (const c of n.choices ?? []) if (!linesOf(n.id).some((l) => l.n.startsWith(`${c.id}.`))) fail(`${n.id}.${c.id}: sin desenlace, la página se pasa antes de poder comprar`);
  for (const a of [...n.art, ...n.audio]) if (!assets[a]) fail(`${n.id}: recurso sin especificar ${a}`);
  if (n.scene) {
    if (!s) { fail(`${n.id}: no hay escena`); continue; }
    if (n.scene !== `${s.file}#${n.id}` || n.title !== s.title) fail(`${n.id}: archivo o título distinto en guion y grafo`);
    if (!storyboard.includes(`### sb_${n.id}\n`)) fail(`${n.id}: sin storyboard`);
    if (String([...s.assets].sort()) !== String([...n.art, ...n.audio].sort())) fail(`${n.id}: recursos distintos en guion y grafo`);
    const writes = [n.effects, n.choices?.map((c) => c.effects)].flat(2).filter((e) => e?.type === 'flag').map((e) => e.id);
    for (const w of writes) if (!s.state?.includes(w)) fail(`${n.id}: el campo 14 no menciona ${w}`);
    for (const w of s.state ?? []) if (graph.state[w] && !writes.includes(w)) fail(`${n.id}: el campo 14 menciona ${w}, que el nodo no escribe`);
    for (const g of s.goes ?? []) if (nodes[g] && !nextOf(n).includes(g)) fail(`${n.id}: el campo 15 lleva a ${g}, y el grafo no`);
    for (let i = 1; i <= 16; i++) if (!s.fields.has(i)) fail(`${n.id}: falta el campo ${i}`);
  }
}
for (const [id, s] of Object.entries(scenes)) if (s.isScene && !nodes[id]) fail(`${id}: escena sin nodo`);
for (const l of Object.values(lines)) {
  useCond(l.when, l.id);
  const n = nodes[l.scene];
  if (n && !NO_CAST.includes(l.who) && ![...n.cast.required, ...n.cast.optional].includes(l.who)) fail(`${l.id}: habla ${l.who}, que no está en el reparto del nodo`);
}
for (const [id, shop] of Object.entries(graph.shops)) {
  for (const x of shop.stock) { useCond(x.when, id); if (market[x.item] !== 1) fail(`${id}: ${x.item} no es un objeto del Acto I`); }
  useCond(shop.closed, id); useCond(shop.reducedBy?.when, id);
  if (!shop.name || !shop.line) fail(`${id}: tienda sin nombre o sin frase`);
}
for (const [id, a] of Object.entries(assets)) {
  if (a.kind === 'art' && (a.status === 'exists') !== existsSync(join(ROOT, `apps/web/public/assets/campaign/${id}.webp`))) fail(`${id}: el estado del recurso no coincide con el disco`);
  if (a.standIn && !['', '.sm'].every((x) => existsSync(join(ROOT, `apps/web/public/assets/campaign/${a.standIn}${x}.webp`)))) fail(`${id}: la lámina suplente ${a.standIn} no existe`);
  if (a.status === 'missing' && !(a.prompt || a.brief)) fail(`${id}: recurso sin encargo`);
}
// ---------------------------------------------------------------- storyboard: what the page looks at and what is heard (Scene.shots, zones, find)
const LIGHTS = { cálida: 'warm', fuego: 'fire', fría: 'cold', noche: 'night', baja: 'dim', negro: 'black', alba: 'dawn', gris: 'grey', blanca: 'white' };
const rows = (md) => md.split('\n').filter((l) => l.startsWith('|')).slice(2).map((l) => l.replace(/^\||\|$/g, '').split('|').map((x) => x.trim()));
const section = (title) => rows(storyboard.split(`## ${title}\n`)[1]?.split('\n## ')[0] ?? '');
const plateOf = (n) => { const a = n.art.find((x) => !x.startsWith('who-')) ?? { c1_e1: 'c1-ridge', c1_e2: 'c1-hounds', c1_e3: 'c1-mine', c1_e4: 'c1-streets' }[n.id]; return assets[a].status === 'exists' ? a : assets[a].standIn; };
const spot = (s, where) => { const n = s.split(' ').map(Number); if (n.slice(0, 2).some((v) => !(v >= 0 && v <= 100))) fail(`${where}: sitio no válido «${s}»`); return n; };
const shotOf = {}, staging = Object.fromEntries(graph.nodes.map((n) => {
  const music = n.audio.find((a) => a.startsWith('mus-'))?.slice(4), out = { ...(music && { music }), ...(n.type === 'map' && { plan: true }) };
  const table = rows(storyboard.split(`### sb_${n.id}\n`)[1]?.split(/\n##/)[0] ?? ''), heard = new Set();
  const shots = table.map((r, i) => {
    const at = `sb_${n.id}, plano ${r[0]}`, m = r[5]?.match(/^(?:(\d+) (\d+) ×([\d.]+)(?: (\p{L}+))?|—)$/u);
    if (r.length !== 8 || !m) { fail(`${at}: recorte no válido`); return {}; }
    if (m[4] && !LIGHTS[m[4]]) fail(`${at}: luz desconocida ${m[4]}`);
    if (m[1]) { spot(`${m[1]} ${m[2]}`, at); if (!(+m[3] >= 1 && +m[3] <= 2)) fail(`${at}: aumento fuera de 1–2`); }
    const cues = [...r[6].matchAll(/`sfx-([\w-]+)`/g)].map((x) => x[1]), caption = r[6].match(/«(.+?)»/)?.[1];
    for (const c of cues) heard.add(`sfx-${c}`);
    for (const part of r[1].split(',').map((x) => x.trim())) {
      const [from, to = from] = part.split('–'), mine = linesOf(n.id).filter((l) => (/^\d/.test(from) ? /^\d/.test(l.n) && parseInt(l.n) >= +from && parseInt(l.n) <= +to : l.n.startsWith(`${part}.`)));
      if (!mine.length && !n.choices?.some((c) => c.id === part)) fail(`${at}: no hay líneas «${part}»`);
      for (const l of mine) shotOf[l.id] = i;
    }
    return { x: +(m[1] ?? 50), y: +(m[2] ?? 50), zoom: +(m[3] ?? 1), ...(m[4] && { light: LIGHTS[m[4]] }), ...(cues.length && { cues }), ...(/silencio/.test(r[6]) && { hush: true }), ...(caption && { caption }) };
  });
  if (n.scene) {
    for (const l of linesOf(n.id)) if (!(l.id in shotOf)) fail(`${l.id}: ningún plano la cuenta`);
    const listed = n.audio.filter((a) => a.startsWith('sfx-'));
    if (String([...heard].sort()) !== String([...listed].sort())) fail(`${n.id}: los efectos del storyboard y los del grafo no coinciden`);
  }
  if (shots.some((s) => s.cues || s.light || s.zoom > 1)) out.shots = shots;
  return [n.id, out];
}));
for (const [scene, choice, plate, zone] of section('Zonas que se iluminan')) {
  const n = nodes[scene.replace(/`/g, '')], [x, y, r] = spot(zone, scene);
  if (!n?.choices?.some((c) => c.id === choice)) { fail(`zona de una elección que no existe: ${scene} ${choice}`); continue; }
  if ('`' + plateOf(n) + '`' !== plate) fail(`${n.id}: las zonas se midieron sobre ${plate} y la lámina es ${plateOf(n)}`);
  (staging[n.id].zones ??= {})[choice] = { x, y, r };
}
for (const [scene, plate, at, draw, name, text] of section('Descubrimientos ocultos')) {
  const n = nodes[scene.replace(/`/g, '')], [x, y] = spot(at, scene), unsaid = /^\(.*\)$/.test(text);
  if (!n) { fail(`descubrimiento en un nodo que no existe: ${scene}`); continue; }
  if ('`' + plateOf(n) + '`' !== plate) fail(`${n.id}: el descubrimiento se midió sobre ${plate} y la lámina es ${plateOf(n)}`);
  if (!name || !text) fail(`${n.id}: descubrimiento sin texto alternativo`);
  staging[n.id].find = { x, y, draw, name, text: unsaid ? text.slice(1, -1) : text, ...(unsaid && { unsaid }) };
}

// crops, zones and finds are measured on one picture: when that picture changes, somebody has to look again
const MEASURED = join(DOCS, 'volumes/volume-01/chapter-01/cinematics/measured-plates.json');
const measured = Object.fromEntries(graph.nodes.filter((n) => { const s = staging[n.id]; return s.zones || s.find || s.shots?.some((x) => x.zoom > 1); }).map((n) => {
  const p = plateOf(n);
  return [n.id, `${p} ${createHash('sha1').update(readFileSync(join(ROOT, `apps/web/public/assets/campaign/${p}.webp`))).digest('hex').slice(0, 10)}`];
}));
if (process.argv.includes('--measured')) writeFileSync(MEASURED, JSON.stringify(measured, null, 1) + '\n');
const before = existsSync(MEASURED) ? JSON.parse(read(MEASURED)) : {};
for (const [id, now] of Object.entries(measured)) if (before[id] !== now) fail(`${id}: su lámina es ahora ${now.split(' ')[0]} y no es la que se midió; revisa recorte, zonas y descubrimiento en el storyboard y usa --measured`);

// every flag is written, and pays off where it says it does
const sectionOf = (id) => encounters.split(`## \`${id}\``)[1]?.split('\n## ')[0] ?? '';
for (const [f, d] of Object.entries(graph.state)) {
  if (!written.has(f)) fail(`bandera que nadie escribe: ${f}`);
  if (!d.payoff.length) fail(`bandera sin consecuencia: ${f}`);
  for (const p of d.payoff) {
    if (p in graph.later) continue;
    const n = nodes[p];
    if (!n) { fail(`${f}: consecuencia en un nodo que no existe: ${p}`); continue; }
    const seen = [n.requires, n.transitions?.map((t) => t.when), n.choices?.map((c) => c.when), linesOf(p).map((l) => l.when), graph.shops[n.shop]?.stock.map((x) => x.when), graph.shops[n.shop]?.closed, graph.shops[n.shop]?.reducedBy?.when,
      graph.nodes.filter((m) => m.transitions?.some((t) => t.to === p) || m.choices?.some((c) => c.to === p)).map((m) => m.transitions?.filter((t) => t.to === p).map((t) => t.when))].flat(4).filter(Boolean).map(flagOf);
    const cast = graph.removals.some((r) => r.when === f && n.cast.optional.includes(r.who));
    if (!seen.includes(f) && !cast && !sectionOf(p).includes(`\`${f}\``)) fail(`${f}: dice tener efecto en ${p}, y allí nada lo lee`);
  }
}

// ---------------------------------------------------------------- graph: every reachable state
/** Flags that something from this node on can still read: the rest are dropped, or the states would explode. */
const live = Object.fromEntries(graph.nodes.map((n) => [n.id, new Set([n.requires, n.transitions?.map((t) => t.when), n.choices?.map((c) => c.when), linesOf(n.id).map((l) => l.when)].flat(3).filter(Boolean).map(flagOf).concat(graph.removals.filter((r) => [...n.cast.required, ...n.cast.optional].includes(r.who)).map((r) => r.when)))]));
for (let grew = true; grew;) {
  grew = false;
  for (const n of graph.nodes) for (const t of nextOf(n)) for (const f of live[t] ?? []) if (!live[n.id].has(f)) { live[n.id].add(f); grew = true; }
}
const holds = (cs, fl) => (cs ?? []).every((c) => c.includes('party:') || (c[0] === '!' ? !fl.has(c.slice(1)) : fl.has(c)));

function explore(provisional) {
  const seen = new Map(), back = new Map(), ends = [], used = new Set(), heard = new Set();
  const queue = [], start = [graph.entry, new Set()];
  const push = (id, flags, from) => {
    const key = `${id}|${[...flags].filter((f) => live[id].has(f)).sort()}`;
    if (!back.has(key)) back.set(key, []);
    if (from) back.get(key).push(from);
    if (seen.has(key)) return;
    seen.set(key, id); queue.push([key, id, new Set([...flags].filter((f) => live[id].has(f)))]);
  };
  push(...start);
  const add = (flags, es) => new Set([...flags, ...(es ?? []).filter((e) => e.type === 'flag').map((e) => e.id)]);
  while (queue.length) {
    const [key, id, entry] = queue.pop(), n = nodes[id];
    if (!holds(n.requires, entry)) fail(`${key}: se llega sin cumplir su condición de entrada`);
    const gone = graph.removals.filter((r) => entry.has(r.when)).map((r) => r.who);
    for (const w of gone) if (n.cast.required.includes(w)) fail(`${id}: exige a ${w}, que ya no está (${[...entry]})`);
    const flags = add(entry, n.effects);
    const hear = (l, fl) => { if (!holds(l.when, fl)) return; heard.add(l.id); if (gone.includes(l.who)) fail(`${l.id}: habla ${l.who}, que ya no está (${[...entry]})`); };
    const body = linesOf(id).filter((l) => /^\d/.test(l.n));
    for (const l of body) hear(l, flags);
    if (body.length && !body.some((l) => !l.when.some((c) => c.includes('party:')) && holds(l.when, flags))) fail(`${key}: página en blanco`);
    if (n.type === 'chapter_end') { ends.push(key); continue; }
    const leave = (fl, to) => {
      const t = to ? undefined : n.transitions?.find((x) => holds(x.when, fl));
      if (!to && !t) { fail(`${key}: callejón sin salida`); return; }
      if (t) used.add(`${id}→${t.to}#${n.transitions.indexOf(t)}`);
      push(to ?? t.to, fl, key);
    };
    if (n.outcomes) {
      const clean = new Set([...flags].filter((f) => !f.startsWith('grade:')));
      const runs = provisional && n.engine.status === 'needs' ? n.outcomes.filter((o) => o.grade !== 'retreat') : n.outcomes;
      for (const o of runs) leave(add(o.grade ? new Set([...clean, `grade:${o.grade}`]) : clean, o.effects), o.to);
    } else if (n.choices) {
      const open = n.choices.filter((c) => holds(c.when, flags));
      if (!open.length) fail(`${key}: ninguna elección disponible`);
      for (const c of open) {
        used.add(`${id}.${c.id}`);
        const fl = add(flags, c.effects);
        for (const l of linesOf(id)) if (l.n.startsWith(`${c.id}.`)) hear(l, fl);
        leave(fl, c.to);
      }
    } else leave(flags);
  }
  // each state must be able to finish the chapter
  const done = new Set(ends), stack = [...ends];
  while (stack.length) for (const k of back.get(stack.pop()) ?? []) if (!done.has(k)) { done.add(k); stack.push(k); }
  for (const k of seen.keys()) if (!done.has(k)) fail(`${k}: no llega al final del capítulo`);
  return { states: seen.size, visited: new Set(seen.values()), used, heard };
}
let full = { states: 0 }, today = { states: 0 };
if (!errors.some((e) => /no existe|sin declarar/.test(e))) {
  full = explore(false); today = explore(true);
  for (const n of graph.nodes) {
    if (!full.visited.has(n.id)) fail(`${n.id}: inalcanzable`);
    for (const c of n.choices ?? []) if (!full.used.has(`${n.id}.${c.id}`)) fail(`${n.id}.${c.id}: elección que nunca se ofrece`);
    n.transitions?.forEach((t, i) => { if (!full.used.has(`${n.id}→${t.to}#${i}`) && !today.used.has(`${n.id}→${t.to}#${i}`)) fail(`${n.id} → ${t.to}: transición que nunca se usa`); });
    for (const l of linesOf(n.id)) if (!full.heard.has(l.id)) fail(`${l.id}: línea que nunca suena`);
  }
}

// ---------------------------------------------------------------- links
const slug = (h) => h.toLowerCase().replace(/`/g, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.md') ? [join(d, e.name)] : []);
const generated = {};
{
  const out = { $comment: 'Generado por tools/check-narrative.mjs --write. No editar: el texto vive en scenes/*.md y dialogues/*.md.', id: graph.id, locale: graph.locale, titles: {}, labels, shops: Object.fromEntries(Object.entries(graph.shops).map(([id, { name, line, reducedBy }]) => [id, { name, line, ...(reducedBy && { note: reducedBy.note }) }])), lines: {} };
  for (const [id, s] of Object.entries(scenes)) if (s.isScene) out.titles[id] = s.title;
  for (const l of Object.values(lines)) out.lines[l.id] = { who: l.who, text: l.text };
  generated[join(DOCS, 'localization/es/chapter-01.json')] = JSON.stringify(out, null, 1) + '\n';
  const by = {};
  for (const l of Object.values(lines)) if (l.who !== 'cronica') (by[l.who] ??= []).push(l);
  const spoken = Object.values(by).flat(), chars = (ls) => ls.reduce((a, l) => a + l.text.length, 0);
  let md = `# Hoja de grabación por voz\n\n> Generada por \`node tools/check-narrative.mjs --write\`. No editar: el texto vive en las escenas.\n\n${spoken.length} líneas, ${chars(spoken)} caracteres. El nombre de cada archivo de audio es el id de la línea.\n\n| Voz | Líneas | Caracteres |\n|---|---|---|\n`;
  // castBook gives an absent canonical hero's part to someone else: whoever names that hero, or lends the Hollow a phrase, needs another take
  const named = spoken.filter((l) => !l.scene.startsWith('hv_') && /\b(Kael|Sylra|Eldric|Maelis)\b/.test(l.text));
  const echoed = Object.values(lines).filter((l) => l.who !== 'hueco' && spoken.some((h) => h.who === 'hueco' && h.text === l.text));
  md += `\n## Tomas adicionales por suplente\n\nCuando falta un héroe canónico, otro ocupa su papel. Estas líneas lo nombran y necesitan una toma por cada nombre posible, o se leen sin voz:\n\n${named.map((l) => `- \`${l.id}\` (${l.who}): ${l.text}`).join('\n')}\n\nEstas las repite después el Hueco: cada voz que pueda decirlas graba dos tomas, la normal y «sin aire»:\n\n${echoed.map((l) => `- \`${l.id}\` (${l.who}): ${l.text}`).join('\n')}\n`;
  const order = Object.keys(by).sort((a, b) => by[b].length - by[a].length || a.localeCompare(b));
  for (const w of order) md += `| [${w}](#${slug(w)}) | ${by[w].length} | ${chars(by[w])} |\n`;
  for (const w of order) {
    md += `\n## ${w}\n\n| Id | Gesto | Dirección | Texto |\n|---|---|---|---|\n`;
    for (const l of by[w]) md += `| \`${l.id}\` | ${l.pose || '—'} | ${l.dir || '—'} | ${l.text} |\n`;
  }
  generated[join(CH, 'dialogues/recording-script.md')] = md;
}
// ---------------------------------------------------------------- the book: what today's engine can play (integration-roadmap.md)
/** Lines of dialogues/hero-voices.md told inside a scene, right after this line: one for each hero of the party. */
const PERSONAL = { 'c1_eve.stories.1': 'hv_eve' };
/** Told by the campaign itself after the chapter's last scene: the map, the camp or the market. */
const PHASES = ['crypt', 'night_watch', 'market', 'act1'];
const AMBIENCE = { hearth: ['hearth', 'fire-doors'], cavern: ['cavern', 'mine'], water: ['rain'], market: ['square', 'market-night', 'crowd-low', 'hammering'] }; // the rest is wind
if (!errors.length) {
  /** The mission a scene is the outcome of: a line's `grade:` is about that one. */
  const fought = Object.fromEntries(graph.nodes.flatMap((n) => (n.outcomes ?? []).map((o) => [o.to, n.id])));
  const term = (f, scene) => { if (!f.startsWith('grade:')) return f.startsWith('party:') ? { party: f.slice(6) } : { flag: f }; if (!fought[scene]) fail(`${scene}: lee un grado y no sigue a ningún encuentro`); return { grade: [fought[scene], f.slice(6)] }; };
  const when = (cs, scene) => (cs?.length ? { when: cs.map((c) => { const x = term(flagOf(c), scene); return c[0] === '!' ? { not: x } : x; }) } : {});
  const said = (l) => Object.values(lines).find((x) => x.who !== 'hueco' && x.text === l.text)?.who;
  const beat = (l) => ({ id: l.id, ...(l.who === 'narrador' ? {} : { who: l.who }), text: l.text, ...(/^[IDC]$/.test(l.pos) && l.who !== 'hueco' && l.who !== 'narrador' ? { pos: l.pos } : {}),
    ...(staging[l.scene]?.shots ? { shot: shotOf[l.id] } : {}), ...(l.who === 'hueco' && said(l) ? { echo: said(l) } : {}), ...when(l.when, l.scene) });
  const told = (ls) => ls.flatMap((l) => [l, ...linesOf(PERSONAL[l.id] ?? '')]).map(beat);
  const roads = (ts) => ts.filter((t) => !PHASES.includes(t.to) && today.visited.has(t.to)).map((t) => ({ to: t.to, ...when(t.when) }));
  const book = {};
  for (const n of graph.nodes) {
    if (!n.id.startsWith('c1_') || !today.visited.has(n.id)) continue;
    const s = scenes[n.id];
    const sound = n.audio.find((a) => a.startsWith('amb-'))?.slice(4);
    const beats = told(linesOf(n.id).filter((l) => /^\d/.test(l.n)));
    const choices = n.choices?.map((c) => {
      const outcome = told(linesOf(n.id).filter((l) => l.n.startsWith(`${c.id}.`)));
      return { id: c.id, label: labels[`${n.id}.${c.id}.label`], ...when(c.when), ...(c.effects.length ? { effects: c.effects } : {}), ...(outcome.length ? { outcome } : {}), ...(c.to || !outcome.length ? { next: c.to ?? n.transitions[0].to } : {}) };
    });
    const effects = n.effects, next = n.outcomes ? n.outcomes.map((o) => ({ to: o.to, when: [{ grade: [n.id, o.grade] }], ...(o.effects.length ? { effects: o.effects } : {}) })) : roads(n.transitions ?? []);
    const layout = n.type === 'encounter' || n.type === 'map' || ['c1_fork', 'c1_square', 'c1_streets'].includes(n.id) ? 'encounter' : ['c1_gate', 'c1_dawn'].includes(n.id) || !beats.some((b) => b.who) ? 'panorama' : 'dialogue';
    book[n.id] = {
      title: n.title, kicker: `Capítulo I · ${sequence[(s?.isScene ? s : scenes[n.outcomes[0].to]).file]}`, layout, art: plateOf(n),
      ambience: Object.keys(AMBIENCE).find((k) => AMBIENCE[k].includes(sound)) ?? 'wind', ...staging[n.id], beats,
      ...(effects.length ? { effects } : {}), ...(choices ? { choices } : {}), ...(next.length ? { next } : {}), ...(n.shop ? { shop: n.shop } : {}),
    };
  }
  const shops = {}, cut = Object.values(graph.shops).find((s) => s.reducedBy)?.reducedBy;
  for (const [id, { name, keeper, line, closed, stock }] of Object.entries(graph.shops)) if (stock.length) shops[id] = { name, keeper, line, ...when(closed?.map((c) => (c[0] === '!' ? c.slice(1) : '!' + c)), id), stock: stock.map((x) => ({ item: x.item, qty: x.qty, ...when(x.when, id) })) };
  const list = (k, xs) => `    ${k}: [\n${xs.map((x) => `      ${JSON.stringify(x)},\n`).join('')}    ],\n`;
  generated[join(ROOT, 'packages/game-core/src/content/ashes-chapter-1.ts')] = `// Generated by \`node tools/check-narrative.mjs --write\` from docs/narrative (Chapter I). Do not edit: the text lives in the scenes.
import type { CampaignBook, Scene, Shop } from '../campaign-book';

export const ASHES_CHAPTER_1: Record<string, Scene> = {\n${Object.entries(book).map(([id, { beats, effects, choices, next, ...head }]) =>
    `  ${id}: {\n    ${Object.entries(head).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(', ')},\n${list('beats', beats)}${effects ? list('effects', effects) : ''}${choices ? list('choices', choices) : ''}${next ? list('next', next) : ''}  },\n`).join('')}};

/** The same for the pages of the chapter whose text was already in the book. */
export const CHAPTER_1_STAGING: Record<string, Pick<Scene, 'music' | 'shots' | 'find'>> = {\n${graph.nodes.filter((n) => n.scene && !book[n.id] && !['camp', 'shop'].includes(n.type)).map((n) => `  ${n.id}: ${JSON.stringify(staging[n.id])},\n`).join('')}};

export const CHAPTER_1_SHOPS: Record<string, Shop> = {\n${Object.entries(shops).map(([id, x]) => `  ${id}: ${JSON.stringify(x)},\n`).join('')}};

export const CHAPTER_1_SHORTAGE: CampaignBook['shortage'] = ${JSON.stringify({ ...when(cut.when, 'market'), cards: cut.cards, note: cut.note })};\n`;
}
for (const [p, text] of Object.entries(generated)) {
  if (process.argv.includes('--write')) { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); }
  else if (!existsSync(p) || read(p) !== text) fail(`${p.slice(ROOT.length + 1)}: anticuado; usa --write`);
}
for (const f of walk(DOCS)) {
  for (const m of read(f).matchAll(/\]\((?!https?:)([^)\s]+)\)/g)) {
    const [p, a] = m[1].split('#'), to = p ? join(dirname(f), decodeURI(p)) : f;
    if (!existsSync(to)) fail(`${f.slice(DOCS.length + 1)}: enlace roto ${m[1]}`);
    else if (a && to.endsWith('.md') && ![...read(to).matchAll(/^#+ (.+)$/gm)].some((h) => slug(h[1]) === a)) fail(`${f.slice(DOCS.length + 1)}: ancla rota ${m[1]}`);
  }
}

console.log(`${graph.nodes.length} nodos, ${Object.keys(scenes).filter((s) => scenes[s].isScene).length} escenas, ${Object.keys(lines).length} líneas, ${Object.keys(graph.state).length} banderas, ${Object.keys(assets).length} recursos`);
console.log(`estados explorados: ${full.states} con todo implementado, ${today.states} con lo que el motor hace hoy`);
for (const e of errors) console.log('ERROR', e);
console.log(errors.length ? `${errors.length} errores` : 'sin errores');
process.exitCode = errors.length ? 1 : 0;
