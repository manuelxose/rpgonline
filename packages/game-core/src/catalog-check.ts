/**
 * Checks the catalogue (content/catalog.ts) and reads new rows from JSON or a table. It never runs anything it reads: every
 * field has to be on the lists below. `tools/items.ts` is its command line; the tests run it over the catalogue itself.
 */
import type { DieType, StatusId } from './types';
import { FILES, LOOT_EVENTS, POOLS, RELIC_ROWS, ROLES, SCHEMA_VERSION, THEMES, shelfOf, type ItemFile, type ItemRow, type LootPool, type RelicRow } from './content/catalog';
import { ITEMS } from './content/items';
import { AIMS, CHOSEN, CONDS, HERO_ONLY, HOLLOW_ONLY, LEGAL, OWN, type Effect, type Op, type When } from './content/effects';

export interface Issue { file: string; row: number; id: string; field: string; text: string }
type Report = (field: string, text: string) => void;

const POWER: DieType[] = ['crimson', 'amber'], ARMOUR: DieType[] = ['ash', 'steel', 'obsidian'];
const BAD: StatusId[] = ['burning', 'immobilized', 'poisoned', 'stunned', 'weakened'];
const MODS: Record<string, [number, number]> = { meleeDice: [1, 2], rangedDice: [1, 2], magicDice: [1, 2], defenseDice: [1, 2], maxHp: [-4, 6], range: [1, 3], healBonus: [1, 3], speed: [-2, 2], stamina: [-2, 3] };
const ATTRS = ['strength', 'knowledge', 'will', 'instinct'];
const ROW_KEYS = ['id', 'family', 'theme', 'roles', 'rarity', 'act', 'price', 'gold', 'stock', 'slot', 'hands', 'needs', 'attack', 'mods', 'defense', 'resist', 'fx', 'es', 'en'];
const int = (n: unknown, lo: number, hi: number): n is number => Number.isInteger(n) && (n as number) >= lo && (n as number) <= hi;
const known = (o: object, keys: readonly string[], at: string, bad: Report) => { for (const k of Object.keys(o)) if (!keys.includes(k)) bad(`${at}${k}`, 'campo desconocido'); };
const each = (l: unknown, of: readonly string[], field: string, bad: Report) => {
  if (!Array.isArray(l) || !l.length) return bad(field, 'lista vacía');
  for (const x of l) if (!of.includes(x)) bad(field, `«${x}» no existe`);
};
const words = (row: { es?: unknown; en?: unknown }, at: string, bad: Report) => {
  for (const l of ['es', 'en'] as const) {
    const t = row[l] as unknown[] | undefined;
    if (!Array.isArray(t) || t.length !== 2 || !t.every((x) => typeof x === 'string' && x.trim())) bad(`${at}${l}`, 'falta el nombre o el texto en este idioma');
  }
};

export function checkEffect(e: Effect, at: string, hollow: boolean, bad: Report): void {
  known(e, ['on', 'if', 'do', 'to', 'reach', 'radius', 'cost', 'per', 'uses'], `${at}.`, bad);
  const legal = LEGAL[e.on as When] as Op[] | undefined;
  if (!legal) return bad(`${at}.on`, `momento «${e.on}» desconocido`);
  if (!hollow && HOLLOW_ONLY.includes(e.on)) bad(`${at}.on`, 'solo para la cara del Hueco');
  const ops = Object.entries(e.do ?? {});
  if (!ops.length) bad(`${at}.do`, 'no hace nada');
  for (const [k, v] of ops) {
    if (!legal.includes(k as Op)) bad(`${at}.do.${k}`, `efecto desconocido o que no cabe en «${e.on}»`);
    else if (!hollow && HOLLOW_ONLY.includes(k as Op)) bad(`${at}.do.${k}`, 'solo para la cara del Hueco');
    else if (k === 'status' ? !BAD.includes(v as StatusId) : k === 'reroll' ? v !== 'miss' : ['bless', 'refund', 'recharge'].includes(k) ? v !== true : !int(v, 1, k === 'gold' ? 100 : k === 'reveal' ? 12 : 6)) bad(`${at}.do.${k}`, `valor imposible: ${v}`);
  }
  if (e.do?.rounds && !e.do.status) bad(`${at}.do.rounds`, 'rondas sin estado');
  if (e.to && !AIMS.includes(e.to)) bad(`${at}.to`, `objetivo «${e.to}» desconocido`);
  if (e.if) for (const c of e.if) {
    if (!CONDS.includes(c)) bad(`${at}.if`, `condición «${c}» desconocida`);
    if (hollow && HERO_ONLY.includes(c)) bad(`${at}.if`, `«${c}» solo se puede saber de un héroe`);
    if (e.do?.range && !OWN.includes(c)) bad(`${at}.if`, `el alcance no puede depender del objetivo («${c}»)`);
    if (CHOSEN.includes(e.on) && !['still', 'moved', 'fresh', 'tired', 'hurt', 'crowd', 'clear', 'company', 'clock'].includes(c)) bad(`${at}.if`, `«${c}» necesita un ataque`);
  }
  if (e.on === 'ember' ? !int(e.cost?.ember, 1, 3) : e.cost?.ember) bad(`${at}.cost.ember`, 'cada opción de ✦ dice cuántos ✦ cuesta, y solo ella');
  if (e.on !== 'use' && (e.cost?.fatigue || e.cost?.ap || e.cost?.hp)) bad(`${at}.cost`, 'solo lo que se usa a mano tiene coste');
  if (hollow && e.on === 'use' && !e.per) bad(`${at}.per`, 'lo que el Hueco usa a voluntad lleva un límite');
  if (e.per && !['turn', 'round', 'mission'].includes(e.per)) bad(`${at}.per`, `límite «${e.per}» desconocido`);
  if (e.uses !== undefined && (!e.per || !int(e.uses, 1, 6))) bad(`${at}.uses`, 'usos imposibles');
  if (['foe', 'ally', 'spot', 'blast'].includes(e.to ?? '') && CHOSEN.includes(e.on) && !int(e.reach, 1, 99)) bad(`${at}.reach`, 'falta el alcance');
  if (['allies', 'foes', 'blast', 'other'].includes(e.to ?? '') && !int(e.radius, 1, 6)) bad(`${at}.radius`, 'falta el radio');
  if (e.do?.blink && e.to !== 'spot') bad(`${at}.to`, 'un salto elige una casilla («spot»)');
}

function checkWorn(r: Pick<ItemRow, 'mods' | 'defense' | 'resist' | 'fx'>, at: string, hollow: boolean, bad: Report) {
  for (const [k, n] of Object.entries(r.mods ?? {})) if (!MODS[k]) bad(`${at}mods.${k}`, 'modificador desconocido'); else if (!int(n, ...MODS[k]!) || !n) bad(`${at}mods.${k}`, `cantidad imposible: ${n}`);
  if (r.defense) each(r.defense, ARMOUR, `${at}defense`, bad);
  if (r.resist) each(r.resist, BAD, `${at}resist`, bad);
  r.fx?.forEach((e, i) => checkEffect(e, `${at}fx[${i}]`, hollow, bad));
}

export function checkRow(r: ItemRow, origin: 'shop' | 'chest', bad: Report): void {
  known(r, ROW_KEYS, '', bad);
  if (!/^[a-z][a-z0-9_]{2,39}$/.test(r.id ?? '')) bad('id', 'el identificador va en minúsculas, sin acentos ni espacios');
  const shelf = shelfOf(r.family);
  if (!shelf) bad('family', `familia «${r.family}» desconocida`);
  if (!(THEMES as readonly string[]).includes(r.theme)) bad('theme', `tema «${r.theme}» desconocido`);
  each(r.roles, ROLES, 'roles', bad);
  if (!['common', 'uncommon', 'rare'].includes(r.rarity)) bad('rarity', `rareza «${r.rarity}» desconocida`);
  if (r.act !== undefined && r.act !== 1 && r.act !== 2) bad('act', 'el acto es 1 o 2');
  if (origin === 'shop' ? !int(r.price, 25, 500) || r.price! % 25 : r.price !== undefined) bad('price', origin === 'shop' ? 'el precio va de 25 en 25' : 'lo que sale de un cofre no tiene precio de tienda');
  if (r.gold !== undefined ? !int(r.gold, 0, 200) : origin === 'chest') bad('gold', 'falta el valor como hallazgo, o es imposible');
  if (r.stock !== undefined && !int(r.stock, 1, 5)) bad('stock', 'existencias imposibles');
  words(r, '', bad);
  if (shelf === 'utility') {
    if (r.slot || r.hands || r.attack || r.mods) bad('slot', 'un consumible no se equipa');
    if (r.fx?.length !== 1 || r.fx[0]!.on !== 'use' || r.fx[0]!.per) bad('fx', 'un consumible tiene un solo efecto, de uso, y se gasta');
  } else if (shelf) {
    if (!['weapon', 'offhand', 'armor', 'trinket'].includes(r.slot ?? '')) bad('slot', `espacio «${r.slot}» desconocido`);
    if (['weapon', 'offhand'].includes(r.slot ?? '') ? r.hands !== 1 && !(r.hands === 2 && r.slot === 'weapon') : r.hands !== undefined) bad('hands', 'manos imposibles para ese espacio');
    if ((r.slot === 'weapon') !== !!r.attack) bad('attack', 'un arma tiene su ataque, y solo ella');
    if (shelf === 'accessory' && r.slot !== 'trinket') bad('slot', 'un accesorio va en su espacio');
    if (!r.attack && !r.mods && !r.defense && !r.resist && !r.fx?.length) bad('fx', 'no hace nada');
  }
  for (const [k, n] of Object.entries(r.needs ?? {})) if (!ATTRS.includes(k) || !int(n, 1, 5)) bad(`needs.${k}`, 'requisito imposible');
  const a = r.attack;
  if (a) {
    known(a, ['style', 'dice', 'range', 'pierce', 'ember', 'applies', 'sweep', 'radius', 'double', 'slow'], 'attack.', bad);
    if (!['melee', 'ranged', 'magic'].includes(a.style)) bad('attack.style', `estilo «${a.style}» desconocido`);
    each(a.dice, POWER, 'attack.dice', bad);
    if (a.dice?.length > 4) bad('attack.dice', 'demasiados dados');
    if (a.style === 'melee' ? a.range !== undefined && a.range !== 2 : !int(a.range, 2, 9)) bad('attack.range', 'alcance imposible');
    if (a.pierce !== undefined && !int(a.pierce, 1, 4)) bad('attack.pierce', 'cantidad imposible');
    for (const [k, n] of Object.entries(a.ember ?? {})) if (!['damage', 'pierce', 'heal'].includes(k) || !int(n, 1, 4)) bad(`attack.ember.${k}`, 'opción de ✦ desconocida o imposible');
    if (a.applies && (!BAD.includes(a.applies.status) || !int(a.applies.rounds, 1, 3))) bad('attack.applies', 'estado desconocido o rondas imposibles');
    if (a.radius !== undefined && !int(a.radius, 1, 2)) bad('attack.radius', 'radio imposible');
    if (a.sweep && (a.radius || a.style !== 'melee')) bad('attack.sweep', 'un barrido es cuerpo a cuerpo');
  }
  checkWorn(r, '', false, bad);
}

export function checkRelic(r: RelicRow, bad: Report): void {
  known(r, ['id', 'role', 'theme', 'acts', 'roles', 'hero', 'hollow'], '', bad);
  if (!/^[a-z][a-z0-9_]{2,39}$/.test(r.id ?? '')) bad('id', 'el identificador va en minúsculas, sin acentos ni espacios');
  if (!['offence', 'defence', 'support', 'field', 'command', 'events'].includes(r.role)) bad('role', `función «${r.role}» desconocida`);
  if (!(THEMES as readonly string[]).includes(r.theme)) bad('theme', `tema «${r.theme}» desconocido`);
  each(r.roles, ROLES, 'roles', bad);
  if (!r.hero || !r.hollow) return bad('hero', 'una reliquia tiene dos caras');
  words(r.hero, 'hero.', bad);
  words(r.hollow, 'hollow.', bad);
  if (!r.hero.mods && !r.hero.defense && !r.hero.resist && !r.hero.fx?.length) bad('hero', 'no hace nada');
  if (!['herald', 'group', 'field'].includes(r.hollow.scope)) bad('hollow.scope', `ámbito «${r.hollow.scope}» desconocido`);
  if (!r.hollow.maxHp && !r.hollow.defense && !r.hollow.dice && !r.hollow.movement && !r.hollow.fx?.length) bad('hollow', 'no hace nada');
  if (r.hollow.scope === 'field' && (r.hollow.maxHp || r.hollow.dice || r.hollow.defense || r.hollow.movement)) bad('hollow', 'una reliquia de encuentro no tiene portador al que sumar');
  if (r.hollow.scope === 'field' && r.hollow.fx?.some((e) => e.on === 'use')) bad('hollow.fx', 'una reliquia de encuentro responde sola');
  for (const [i, e] of (r.hollow.fx ?? []).entries()) if (['round', 'fell', 'chest'].includes(e.on) && r.hollow.scope !== 'field') bad(`hollow.fx[${i}].on`, 'ese momento es de las reliquias de encuentro');
  checkWorn(r.hero, 'hero.', false, bad);
  r.hollow.fx?.forEach((e, i) => checkEffect(e, `hollow.fx[${i}]`, true, bad));
}

/** `items`: every id a chest may name. */
export function checkPool(p: LootPool, items: ReadonlySet<string>, bad: Report): void {
  if (!/^[a-z][a-z0-9_]{2,39}$/.test(p.id ?? '')) bad('id', 'el identificador va en minúsculas, sin acentos ni espacios');
  if (!['bag', 'weights'].includes(p.mode)) bad('mode', `modo «${p.mode}» desconocido`);
  if (!['mission', 'act', 'campaign'].includes(p.reset)) bad('reset', `reinicio «${p.reset}» desconocido`);
  if (p.act !== 1 && p.act !== 2) bad('act', 'el acto es 1 o 2');
  if (!p.es || !p.en) bad('es', 'falta el nombre en algún idioma');
  if (!p.entries?.length) return bad('entries', 'bolsa vacía');
  p.entries.forEach((e, i) => {
    const at = `entries[${i}]`;
    if (p.mode === 'bag' ? !int(e.qty, 1, 20) || e.weight !== undefined : !int(e.weight, 1, 100) || e.qty !== undefined) bad(`${at}.qty`, p.mode === 'bag' ? 'una bolsa cuenta copias' : 'una tabla lleva pesos');
    if (['item', 'itemAndGold', 'resource'].includes(e.kind) ? !e.item || !items.has(e.item) : e.item) bad(`${at}.item`, `objeto «${e.item}» desconocido o de más`);
    if (['gold', 'itemAndGold'].includes(e.kind) ? !int(e.gold, 5, 200) : e.gold !== undefined && !(e.kind === 'event' && int(e.gold, 5, 200))) bad(`${at}.gold`, 'oro imposible');
    if (e.kind === 'event' ? !e.event || !LOOT_EVENTS.includes(e.event) : e.event) bad(`${at}.event`, `suceso «${e.event}» desconocido`);
    if (!['item', 'gold', 'itemAndGold', 'shop', 'empty', 'resource', 'event'].includes(e.kind)) bad(`${at}.kind`, `resultado «${e.kind}» desconocido`);
  });
}

/** Everything wrong with a set of catalogue files. `taken`: ids and Spanish names the game already uses for something else. */
export function checkCatalog(files: Record<string, ItemFile>, relics: RelicRow[], pools: LootPool[], taken: { ids: ReadonlySet<string>; names: ReadonlySet<string> }): Issue[] {
  const out: Issue[] = [], ids = new Map<string, string>(), names = new Map<string, string>();
  const claim = (id: string, es: string | undefined, en: string | undefined, file: string, bad: Report) => {
    if (taken.ids.has(id)) bad('id', 'choca con algo que ya existe en el juego');
    if (ids.has(id)) bad('id', `repetido: ya está en ${ids.get(id)}`);
    ids.set(id, file);
    for (const [l, n] of [['es', es], ['en', en]] as const) {
      if (!n) continue;
      const k = `${l}:${n.toLowerCase()}`;
      if (names.has(k) || (l === 'es' && taken.names.has(n.toLowerCase()))) bad(l, `el nombre «${n}» ya lo lleva ${names.get(k) ?? 'otro objeto'}`);
      names.set(k, id);
    }
  };
  for (const [file, f] of Object.entries(files)) {
    if (f.schemaVersion !== SCHEMA_VERSION) out.push({ file, row: 0, id: '', field: 'schemaVersion', text: `versión ${f.schemaVersion}: se espera ${SCHEMA_VERSION}` });
    f.items.forEach((r, i) => {
      const bad: Report = (field, text) => out.push({ file, row: i + 1, id: r.id, field, text });
      checkRow(r, f.origin, bad);
      if (!r.act && !f.act) bad('act', 'sin acto');
      claim(r.id, r.es?.[0], r.en?.[0], `${file}, fila ${i + 1}`, bad);
    });
  }
  relics.forEach((r, i) => {
    const bad: Report = (field, text) => out.push({ file: 'relics.json', row: i + 1, id: r.id, field, text });
    checkRelic(r, bad);
    claim(r.id, r.hero?.es?.[0], r.hero?.en?.[0], `relics.json, fila ${i + 1}`, bad);
  });
  const all = new Set([...ids.keys(), ...taken.ids]);
  pools.forEach((p, i) => checkPool(p, all, (field, text) => out.push({ file: 'pools.json', row: i + 1, id: p.id, field, text })));
  return out;
}

const FILE_NAMES = ['shop-1.json', 'shop-2.json', 'loot.json'];
/** The game's own catalogue against everything else in it; `next`: files as an import would leave them. */
export function catalogIssues(next: Record<string, ItemFile> = {}): Issue[] {
  const mine = new Set([...FILES.flatMap((f) => f.items), ...RELIC_ROWS].map((r) => r.id)), others = Object.values(ITEMS).filter((i) => !mine.has(i.id));
  const files = { ...Object.fromEntries(FILES.map((f, i) => [FILE_NAMES[i]!, f])), ...next };
  return checkCatalog(files, RELIC_ROWS, Object.values(POOLS), { ids: new Set(others.map((i) => i.id)), names: new Set(others.map((i) => i.name.toLowerCase())) });
}

// ---------------------------------------------------------------- tables

/** Rows of a CSV: quotes, doubled quotes, commas and line breaks inside quotes. */
export function readCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]];
  let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1)!.push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1)!.push(cell); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  rows.at(-1)!.push(cell);
  const [head, ...body] = rows.filter((r) => r.some((x) => x.trim()));
  return body.map((r) => Object.fromEntries((head ?? []).map((k, i) => [k.trim(), (r[i] ?? '').trim()])));
}

/** A table row as a catalogue row. Lists go with `|`, pairs as `key:n`, attack and effects as JSON. */
export function fromTable(r: Record<string, string>, bad: Report): ItemRow {
  const out: Record<string, unknown> = {};
  const num = (k: string) => { if (!r[k]) return; const n = Number(r[k]); if (Number.isFinite(n)) out[k] = n; else bad(k, `«${r[k]}» no es un número`); };
  const list = (k: string) => { if (r[k]) out[k] = r[k]!.split('|').map((x) => x.trim()); };
  const pairs = (k: string) => { if (r[k]) out[k] = Object.fromEntries(r[k]!.split('|').map((x) => { const [a, b] = x.split(':'); const n = Number(b); if (!Number.isFinite(n)) bad(k, `«${x}» no es «clave:número»`); return [a!.trim(), n]; })); };
  const json = (k: string) => { if (r[k]) try { out[k] = JSON.parse(r[k]!); } catch { bad(k, 'no es JSON válido'); } };
  for (const k of ['id', 'family', 'theme', 'rarity', 'slot']) if (r[k]) out[k] = r[k];
  ['act', 'price', 'gold', 'stock', 'hands'].forEach(num);
  ['roles', 'defense', 'resist'].forEach(list);
  ['needs', 'mods'].forEach(pairs);
  ['attack', 'fx'].forEach(json);
  for (const l of ['es', 'en']) out[l] = [r[`name_${l}`] ?? '', r[`flavor_${l}`] ?? ''];
  for (const k of Object.keys(r)) if (!ROW_KEYS.includes(k) && !/^(name|flavor)_(es|en)$/.test(k)) bad(k, 'columna desconocida');
  return out as unknown as ItemRow;
}

export type Policy = 'skip' | 'overwrite';
export interface ImportPlan {
  issues: Issue[];
  added: string[];
  same: string[];
  /** Rows already in the file that would read differently, field by field. Only written with the `overwrite` policy. */
  changed: { id: string; fields: string[]; written: boolean }[];
  /** The file as it would be left. */
  next: ItemFile;
}
/** What an import would do, writing nothing: the caller decides. A single bad row stops the whole import. */
export function planImport(current: ItemFile, incoming: string, format: 'json' | 'csv', source: string, policy: Policy = 'skip'): ImportPlan {
  const issues: Issue[] = [];
  let rows: ItemRow[] = [];
  if (format === 'csv') rows = readCsv(incoming).map((r, i) => fromTable(r, (field, text) => issues.push({ file: source, row: i + 1, id: r['id'] ?? '', field, text })));
  else try {
    const data = JSON.parse(incoming) as ItemFile | ItemRow[];
    if (!Array.isArray(data) && data.schemaVersion !== SCHEMA_VERSION) issues.push({ file: source, row: 0, id: '', field: 'schemaVersion', text: `versión ${data.schemaVersion}: se espera ${SCHEMA_VERSION}` });
    rows = Array.isArray(data) ? data : data.items;
  } catch (e) { issues.push({ file: source, row: 0, id: '', field: '', text: `no es JSON válido: ${(e as Error).message}` }); }
  const items = [...current.items], added: string[] = [], same: string[] = [], changed: ImportPlan['changed'] = [], seen = new Set<string>();
  rows.forEach((r, i) => {
    const bad: Report = (field, text) => issues.push({ file: source, row: i + 1, id: r.id, field, text });
    if (seen.has(r.id)) bad('id', 'repetido en la propia tabla');
    seen.add(r.id);
    checkRow(r, current.origin, bad);
    const at = items.findIndex((x) => x.id === r.id);
    if (at < 0) { items.push(r); added.push(r.id); return; }
    const old = items[at] as unknown as Record<string, unknown>, now = r as unknown as Record<string, unknown>;
    const fields = [...new Set([...Object.keys(old), ...Object.keys(now)])].filter((k) => JSON.stringify(old[k]) !== JSON.stringify(now[k]));
    if (!fields.length) { same.push(r.id); return; }
    changed.push({ id: r.id, fields, written: policy === 'overwrite' });
    if (policy === 'overwrite') items[at] = r;
  });
  return { issues, added, same, changed, next: { ...current, items } };
}
