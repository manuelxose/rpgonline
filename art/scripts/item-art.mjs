// The paintings the item and relic cards still lack: writes the commission and cuts what comes back. It paints nothing itself.
//   pnpm exec tsx art/scripts/item-art.mjs plan          art/items/prompts.json: new sheets for the cards that are ART_PENDING, after the ones already in use
//   ART_SET=items node art/scripts/campaign-art.mjs      paints them (docs/art/objetos-backlog.md: only with the owner's word, it spends their quota)
//   pnpm exec tsx art/scripts/item-art.mjs slice         art/items/source/<sheet>.png → assets/illustrations/<id>.webp, <id>.hollow.webp for a relic's other face
//   pnpm items audit --write                             records which cards are ART_READY
//   pnpm exec tsx art/scripts/item-art.mjs inventory     docs/art/objetos-inventario.csv: what every item shows in 3D today and what it still needs
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FAMILY_NAME, ITEMS, RELICS, RELIC_ROWS, contentText } from '../../packages/game-core/src/index.ts';
import { HELD } from '../../apps/web/src/app/render/art/archetypes.ts';
import states from '../../packages/game-core/src/content/catalog/states.json' with { type: 'json' };

const at = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const OUT = 'apps/web/public/assets/illustrations/', PLAN = 'art/items/prompts.json', PX = 256;
const MATTER = {
  forge: 'soot-black iron and hot brass, hammer marks, slag', bone: 'yellowed bone, sinew and horn', crystal: 'clouded mineral crystal with a pale inner glint', root: 'living root, bark and moss',
  marsh: 'bog oak, wet reed and verdigris', ruin: 'weathered stone and grave-worn steel', ash: 'grey ash, charred wood, one dull ember', ice: 'rimed steel and blue ice',
  fire: 'scorched metal with a banked ember-orange glow', light: 'pale brass, worn gold leaf, candle warmth', shadow: 'blackened leather and dull violet-black metal',
};
/** Painted, looked at and turned down, by sheet: they are never cut from it (docs/art/objetos-backlog.md). */
const REJECTED = {
  'items-11': ['antler_bow', 'widow_longbow', 'storm_recurve', 'siege_arbalest', 'double_handbow', 'chain_harpoon', 'ash_musket', 'mist_bow'], // loose hands holding them
  'items-15': ['veil_powder'], 'items-17': ['hollow_shard'], // a powder and a shard, painted as scrolls
};
/** Things their family does not describe. */
const LOOK = {
  veil_powder: 'a small open pouch of blackened leather spilling fine violet-grey powder',
  hollow_shard: 'a single jagged splinter of black glassy stone with a dull violet light caught inside',
};
const themes = Object.fromEntries(RELIC_ROWS.map((r) => [r.id, r.theme]));
/** One square: what it is, what it is made of, and what the card says of it. */
function brief(id, dark = false) {
  const i = ITEMS[id], as = dark ? 'relic' : 'item', theme = i.theme ?? themes[id];
  const kind = i.family ? FAMILY_NAME[i.family][1].toLowerCase() : id in themes ? 'relic' : i.slot ?? 'consumable';
  return `"${contentText('en', `${as}:${id}`)}", ${LOOK[id] ?? `a ${i.hands === 2 ? 'two-handed ' : ''}${kind}${theme ? ` of ${MATTER[theme]}` : ''}`}. ${contentText('en', `${as}.flavor:${id}`)}`.trim();
}
const pending = Object.entries(states).filter(([, s]) => s.art === 'ART_PENDING').map(([id]) => id), relic = pending.filter((id) => id in RELICS), plain = pending.filter((id) => !(id in RELICS));
const cut = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, k) => list.slice(k * n, (k + 1) * n));
const GRID = 'Each object alone and whole in its own equal square, centred with a little air, three-quarter view, same scale and same light from the upper left, over a plain dark umber ground that runs unbroken behind all of them. Nobody holds them: no hands, no arms, no people, no lines between squares.';

/** Sheets: common things nine at a time; relics three at a time, the heroes' face above and the Hollow's below. */
function plan() {
  const sheet = (cols, rows, cells, prompt) => ({ size: cols === rows ? 'square 1:1' : 'landscape 3:2', cols, rows, cells, prompt });
  // a sheet some card is cut from stays as it was painted: slice needs to know what is in each square
  const images = Object.fromEntries(Object.entries(existsSync(at(PLAN)) ? JSON.parse(readFileSync(at(PLAN), 'utf8')).images : {}).filter(([id, s]) => s.cells.some((c) => !pending.includes(c.replace('.hollow', '')) && !REJECTED[id]?.includes(c))));
  const next = (kind) => `${kind}-${String(Math.max(0, ...Object.keys(images).filter((id) => id.startsWith(kind)).map((id) => +id.slice(-2))) + 1).padStart(2, '0')}`;
  cut(plain, 9).forEach((ids) => { const cols = Math.min(3, ids.length), rows = Math.ceil(ids.length / 3); images[next('items')] = sheet(cols, rows, ids,
    `A sheet of ${ids.length} separate object${ids.length > 1 ? 's' : ''} in a strict grid of ${cols} columns by ${rows} rows${ids.length < cols * rows ? ', filled from the top left; the squares left over stay empty' : ''}. ${GRID}\n${ids.map((id, n) => `Row ${Math.floor(n / 3) + 1}, column ${(n % 3) + 1}: ${brief(id)}`).join('\n')}`); });
  cut(relic, 3).forEach((ids) => (images[next('relics')] = sheet(3, 2, [...ids, ...ids.map((id) => `${id}.hollow`)],
    `A sheet of ${ids.length} relics, each painted twice, in a strict grid of 3 columns by 2 rows. ${GRID} The top row shows each relic cared for and awake; right below it, in the same pose, the very same object taken by the enemy: soot-stained, cracked and cold, with a thin ember-red light where the warm one was.\n${ids.map((id, n) => `Column ${n + 1}, top: ${brief(id)}\nColumn ${n + 1}, bottom: ${brief(id, true)}`).join('\n')}`)));
  return images;
}

/**
 * The painter keeps the grid only roughly, so each line is moved to the emptiest place near it, one column or row at a time,
 * and every object gets the square that holds it. In pixels of the sheet; w or h under side means there was no more room.
 */
function squares(src, cols, rows) {
  const [W, H] = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', src]).toString().trim().split(',').map(Number);
  const px = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', src, '-vf', 'gblur=1.2', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 28 });
  const busy = (x, y) => (x > 1 && y > 1 && x < W - 2 && y < H - 2 && Math.abs(px[y * W + x + 2] - px[y * W + x - 2]) + Math.abs(px[(y + 2) * W + x] - px[(y - 2) * W + x]) > 16 ? 1 : 0);
  /** Busy pixels on a line across [a, b). */
  const across = (flat, at, a, b) => { let n = 0; for (let k = Math.round(a); k < b; k++) n += flat ? busy(k, at) : busy(at, k); return n; };
  const line = (flat, k, step, a, b) => {
    let best = Infinity, spot = 0;
    for (let d = 0; d <= step * .22; d++) for (const p of [Math.round(k * step - d), Math.round(k * step + d)]) {
      const n = across(flat, p - 2, a, b) + across(flat, p, a, b) + across(flat, p + 2, a, b) + d * .02;
      if (n < best) { best = n; spot = p; }
    }
    return spot;
  };
  const cw = W / cols, ch = H / rows, out = [];
  const ys = Array.from({ length: cols }, (_, c) => [0, ...Array.from({ length: rows - 1 }, (_, k) => line(true, k + 1, ch, c * cw, (c + 1) * cw)), H]);
  const xs = Array.from({ length: rows }, (_, r) => [0, ...Array.from({ length: cols - 1 }, (_, k) => line(false, k + 1, cw, r * ch, (r + 1) * ch)), W]);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const [x0, x1, y0, y1] = [xs[r][c], xs[r][c + 1], ys[c][r], ys[c][r + 1]];
    const span = (flat, from, to, a, b) => { let lo = from, hi = to - 1; while (lo < hi && across(flat, lo, a, b) < 4) lo++; while (hi > lo && across(flat, hi, a, b) < 4) hi--; return [lo, hi + 1]; };
    const [t, b] = span(true, y0, y1, x0, x1), [l, rr] = span(false, x0, x1, y0, y1);
    const long = Math.max(b - t, rr - l), side = Math.max(long, Math.min(Math.round(long * 1.08), x1 - x0, y1 - y0)); // a little air, if there is any
    const fit = (lo, hi, min, max) => { const room = Math.min(side, max - min), from = Math.round(Math.min(Math.max((lo + hi - room) / 2, min), max - room)); return [from, room]; };
    const [x, w] = fit(l, rr, x0, x1), [y, h] = fit(t, b, y0, y1);
    out.push({ x, y, w, h, side });
  }
  return out;
}

/** Families whose gesture the shared clips do not have: today they borrow the nearest one. */
const GESTURE = { crossbow: 'apuntar y tensar ballesta', handcrossbow: 'disparo a una mano', firearm: 'apuntar, disparar y retroceso', sling: 'giro y suelta de honda', exotic: 'lanzamiento propio', flail: 'giro de mangual', thrown: 'lanzamiento a una mano', scythe: 'siega a dos manos', spear: 'estocada larga', halberd: 'tajo de asta', polehook: 'enganche y tirón', grimoire: 'leer en alto', bomb: 'lanzamiento a una mano' };
const SHOT = { crossbow: 'virote', handcrossbow: 'virote corto', firearm: 'bala y humo', sling: 'piedra', exotic: 'propio del arma', thrown: 'el arma misma' };
/** What an item shows on the board today and what a finished one asks for (docs/art/objetos-backlog.md explains the columns). */
function three(id, dark = false) {
  const i = ITEMS[id], held = HELD[id], hand = i.slot === 'weapon' || i.slot === 'offhand', own = held?.piece === id;
  const worn = i.slot === 'armor' ? 'prenda sobre el rig' : ['helm', 'mask', 'gloves', 'bracer', 'belt', 'boots'].includes(i.family) ? 'pieza sobre el rig' : i.slot ? 'adorno pequeño, opcional' : '';
  const use = i.fx?.find((e) => e.on === 'use'), thrown = !i.slot && ['foe', 'blast'].includes(use?.to), ranged = i.family in SHOT || ['lightbow', 'longbow', 'compoundbow'].includes(i.family);
  const wrong = hand && !own && i.family in GESTURE; // what is in the hand is not even the right kind of thing
  return {
    id: dark ? `${id}.hollow` : id, nombre: contentText('es', `${dark ? 'relic' : 'item'}:${id}`), familia: i.family ? FAMILY_NAME[i.family][0] : id in RELICS ? 'Reliquia' : '', materia: i.theme ?? themes[id] ?? '', ranura: i.slot ?? 'mochila', manos: i.hands ?? '',
    ilustracion: states[id].art,
    malla: dark ? 'nueva: otra cara de la misma malla' : own ? 'propia, en uso' : held?.piece ? `prestada: ${held.piece}` : worn ? `no se ve: ${worn}` : hand ? 'no se ve' : 'no se ve: objeto de uso',
    material: own ? 'propio' : 'pendiente', enganche: hand ? (i.slot === 'offhand' ? 'mano izquierda' : i.hands === 2 ? 'dos manos' : 'mano derecha') : dark ? 'según portador' : worn ? 'hueso del rig' : 'mano, al usarlo',
    clip: GESTURE[i.family] ? `nuevo: ${GESTURE[i.family]}` : hand ? 'reutilizado' : i.slot || dark ? 'no necesita' : thrown ? 'nuevo: lanzamiento a una mano' : 'reutilizado: beber o untar',
    proyectil: SHOT[i.family] ? `nuevo: ${SHOT[i.family]}` : ranged ? 'reutilizado: flecha' : thrown ? 'nuevo: el objeto en el aire' : '', efecto: i.fx?.length || dark ? 'provisional: luz de su materia' : 'no necesita', sonido: 'reutilizado: por estilo de ataque o de uso',
    prioridad: own ? '—' : dark || id in RELICS ? 'P2' : wrong ? 'P1' : hand ? 'P2' : i.slot === 'armor' ? 'P3' : 'P4',
  };
}

const task = process.argv[2];
if (task === 'plan') {
  const images = plan(), cells = Object.entries(images).flatMap(([id, x]) => x.cells.filter((c) => !REJECTED[id]?.includes(c)));
  assert.equal(new Set(cells).size, cells.length); // every picture comes from one sheet only
  mkdirSync(at('art/items'), { recursive: true });
  writeFileSync(at(PLAN), `${JSON.stringify({ style: JSON.parse(readFileSync(at('art/campaign/prompts.json'), 'utf8')).style, images }, null, 1)}\n`);
  console.log(`${Object.keys(images).length} láminas · ${cells.length} ilustraciones · por pintar: ${plain.length} objetos y ${relic.length} reliquias de dos caras`);
} else if (task === 'slice') {
  const { images } = JSON.parse(readFileSync(at(PLAN), 'utf8')), asked = process.argv.slice(3);
  for (const [id, { cols, rows, cells }] of Object.entries(images)) {
    const src = at(`art/items/source/${id}.png`);
    if ((asked.length && !asked.includes(id)) || !existsSync(src)) continue;
    const boxes = squares(src, cols, rows);
    cells.forEach((name, n) => {
      if (REJECTED[id]?.includes(name)) return;
      const { x, y, w, h, side } = boxes[n], l = Math.floor((side - w) / 2), t = Math.floor((side - h) / 2);
      // where the square would reach a neighbour, the plain ground is mirrored instead
      const ground = l || t || side > w || side > h ? `,pad=${side}:${side}:${l}:${t},fillborders=${l}:${side - w - l}:${t}:${side - h - t}:mirror` : '';
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', src, '-vf', `crop=${w}:${h}:${x}:${y}${ground},scale=${PX}:${PX}:flags=lanczos`, '-c:v', 'libwebp', '-quality', '88', at(`${OUT}${name}.webp`)]);
    });
    console.log(`${id}: ${cells.filter((name) => !REJECTED[id]?.includes(name)).length} cortes`);
  }
} else if (task === 'inventory') {
  const rows = Object.keys(states).flatMap((id) => (id in RELICS ? [three(id), three(id, true)] : [three(id)])), head = Object.keys(rows[0]);
  const cell = (v) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);
  writeFileSync(at('docs/art/objetos-inventario.csv'), `${[head, ...rows.map((r) => head.map((k) => cell(String(r[k]))))].map((r) => r.join(',')).join('\n')}\n`);
  const tally = (k) => Object.entries(Object.groupBy(rows, (r) => r[k])).map(([v, l]) => `${v} ${l.length}`).sort().join(' · ');
  for (const k of ['malla', 'prioridad', 'clip']) console.log(`${k}: ${tally(k)}`);
} else {
  console.log('Uso: item-art.mjs plan | slice [lámina…] | inventory');
  process.exitCode = 1;
}
