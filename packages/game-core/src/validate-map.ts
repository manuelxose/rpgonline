import { createGame } from './engine';
import { validateEnvironment } from './environment';
import { AUTO_GROUND, GROUNDS, GameMap, MAPS, ROOF_CLEARANCE, isWalkable, levelGap, registerMap, unregisterMap, type MapDef } from './map';
import { computeReach, findPathAStar } from './pathfinding';
import { UNIT_DEFS, HERO_IDS } from './content/units';
import { POOL, poolOf } from './loot';
import { ITEMS } from './content/items';
import { isBiome } from './muster';
import { encounterOf, encounterProblems } from './encounter';
import { sinkingOf } from './sinking';

const LOOT_CHARS = 'CXS$'; // chests, trapped chests, sarcophagi and whatever lies on a river bottom

/**
 * Every rule a dungeon must meet for the engine, the AI and the board: used by the map tests and,
 * live, by the dev-only dungeon editor. Returns readable problems (Spanish, like the rest of the docs); [] = valid.
 */
export function validateMapDef(def: MapDef): string[] {
  try { return checkMapDef(def); } catch (e) { return [`El mapa está mal formado: ${(e as Error).message}`]; }
}

/** The same, but throws when the draft is not even shaped like a map: what the creator asks before taking in a file. */
export function checkMapDef(def: MapDef): string[] {
  const list = (v: unknown, name: string, ok: (x: any) => boolean = (x) => !!x && typeof x === 'object') => { if (!Array.isArray(v) || !v.every(ok)) throw new Error(`«${name}» falta o no es una lista válida.`); };
  const spot = (c: any) => !!c && Number.isInteger(c.x) && Number.isInteger(c.y);
  list(def.rows, 'rows', (r) => typeof r === 'string');
  if (!def.rows.length) throw new Error('«rows» está vacía.');
  list(def.areas, 'areas', (a) => !!a?.rect && ['x0', 'y0', 'x1', 'y1'].every((k) => Number.isInteger(a.rect[k])));
  for (const k of ['heroSpawns', 'enemies', 'reinforcementSpawns'] as const) list(def[k], k, spot);
  list(def.decor, 'decor', (c) => Number.isFinite(c?.x) && Number.isFinite(c?.y)); // dressing may stand between cells
  list(def.objectives, 'objectives', (o) => typeof o?.id === 'string' && Number.isFinite(o.total));
  if (!def.loot || typeof def.loot !== 'object') throw new Error('Falta «loot».');
  for (const k of ['elevation', 'ground', 'deck', 'roof'] as const) if (def[k] !== undefined) list(def[k], k, (r) => typeof r === 'string');
  let m: GameMap;
  try { m = new GameMap(def); } catch (e) { return [(e as Error).message]; }
  const out = validateEnvironment(def.underground, def.rows);
  const { width: w, height: h } = m;
  const cell = (c: { x: number; y: number }) => `${c.x},${c.y}`;
  const walk = (c: { x: number; y: number; z?: number }) => c.z ? m.hasSurface(c.x, c.y, c.z) : m.inBounds(c.x, c.y) && m.terrainAt(c.x, c.y).walk && !'DGCXBHOS'.includes(m.char(c.x, c.y));
  const tiered = !!(def.elevation || def.deck || def.upper);
  const at = (c: { x: number; y: number; z?: number }) => `${c.x},${c.y}${c.z ? ` (planta ${c.z})` : ''}`;

  // border (a wall in dungeons; outdoors any impassable edge: thicket, trees, deep water, cliff rock), areas
  // an exit may open on the edge: a way up onto a bridge off the board, a road out
  const edge = (x: number, y: number) => { if (m.terrainAt(x, y).walk && !m.isExit(x, y)) out.push(`El borde debe ser muro o intransitable (${x},${y}).`); };
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) edge(x, y);
  for (let y = 1; y < h - 1; y++) for (const x of [0, w - 1]) edge(x, y);
  if (def.ground) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!GROUNDS[def.ground[y]![x]!] && def.ground[y]![x] !== AUTO_GROUND) { out.push(`Suelo desconocido «${def.ground[y]![x]}» en ${x},${y}.`); y = h; break; }
  // vertical structure: decks clear the ground below, stairs and ramps join two heights
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (m.hasRoof(x, y)) { if (m.surfaceLevel(x, y, 1) - m.levelAt(x, y) < ROOF_CLEARANCE) out.push(`El subsuelo de ${x},${y} tiene menos de ${ROOF_CLEARANCE} niveles de roca encima.`); }
    else if (m.hasDeck(x, y) && m.terrainAt(x, y).walk && m.surfaceLevel(x, y, 1) - m.levelAt(x, y) < 3) out.push(`El tablero de ${x},${y} pasa a menos de 3 niveles del suelo transitable.`);
    // every storey leaves room to stand under the next one
    const zs = m.surfaces(x, y).filter((z) => z || m.terrainAt(x, y).walk);
    for (let i = 1; i < zs.length; i++) if (zs[i]! > 1 && m.surfaceLevel(x, y, zs[i]) - m.surfaceLevel(x, y, zs[i - 1]) < 3) out.push(`La planta ${zs[i]} de ${x},${y} pasa a menos de 3 niveles de la de abajo.`);
    if (tiered && '/s'.includes(m.char(x, y))) {
      const lv = m.levelAt(x, y), around = [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([dx, dy]) => { const nx = x + dx!, ny = y + dy!; return m.inBounds(nx, ny) ? m.surfaces(nx, ny).filter((z) => z || m.terrainAt(nx, ny).walk).map((z) => m.surfaceLevel(nx, ny, z)) : []; });
      if (!around.some((l) => l > lv) && !around.some((l) => l < lv)) out.push(`La escalera o rampa de ${x},${y} no une dos alturas.`);
    }
  }
  const ids = def.areas.map((a) => a.id);
  if (new Set(ids).size !== ids.length) out.push('Hay áreas con el mismo id.');
  def.areas.forEach((a, i) => {
    const r = a.rect;
    if (!a.id) out.push(`El área ${i + 1} no tiene id.`);
    if (a.of && !def.areas.some((b) => b.id === a.of && !b.of)) out.push(`El área «${a.id}» es parte de «${a.of}», que no existe.`);
    if (r.x0 > r.x1 || r.y0 > r.y1 || r.x0 < 0 || r.y0 < 0 || r.x1 >= w || r.y1 >= h) out.push(`El rectángulo del área «${a.id}» está fuera del mapa o invertido.`);
    for (const b of def.areas.slice(i + 1)) {
      if ((a.floor ?? b.floor) !== (b.floor ?? a.floor)) continue; // one over the other
      if (r.x0 <= b.rect.x1 && b.rect.x0 <= r.x1 && r.y0 <= b.rect.y1 && b.rect.y0 <= r.y1) out.push(`Las áreas «${a.id}» y «${b.id}» se solapan.`);
    }
  });
  for (const [k, v] of [['inicio', def.startArea], ['clave', def.keyArea], ['jefe', def.bossArea]] as const) if (!ids.includes(v)) out.push(`El área de ${k} «${v}» no existe.`);
  // a map with mission rules (MISIONES §6) sets its own goals; the classic one is explore → seals → boss
  const classic = !def.mission;
  if (classic && def.bossArea === def.startArea) out.push('El área del jefe no puede ser la de inicio.');

  // objects the objectives need
  const count = (ch: string) => def.rows.join('').split(ch).length - 1;
  if (classic && count('O') !== 2) out.push(`Hacen falta exactamente 2 sellos (O); hay ${count('O')}.`);
  if (classic && count('G') !== 1) out.push(`Hace falta exactamente 1 reja (G); hay ${count('G')}.`);
  if (classic && def.objectives.map((o) => o.id).join() !== 'explore,seals,boss') out.push('Los objetivos deben ser explore, seals y boss, en ese orden.');
  if (!classic && !def.objectives.length) out.push('Hace falta al menos un objetivo.');
  const esc = def.mission?.escort;
  if (esc && (UNIT_DEFS[esc.defId]?.side !== 'npc' || !'=Z'.includes(m.char(esc.x, esc.y)) || !'=Z'.includes(m.char(esc.x - 1, esc.y)))) out.push('El PNJ escoltado debe ser un PNJ y empezar sobre el camino (=).');
  if (esc && !def.rows.join('').includes('Z')) out.push('La escolta necesita una salida (Z).');
  if (def.mission?.next && !MAPS[def.mission.next.mapId]) out.push(`El tramo siguiente «${def.mission.next.mapId}» no existe.`);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if ('DG'.includes(m.char(x, y))) {
      if (m.doorAxis(x, y) === null) out.push(`La puerta o reja de ${x},${y} debe estar entre dos muros.`);
    }
  }

  // units
  const taken = new Set<string>();
  const place = (c: { x: number; y: number; z?: number }, what: string) => {
    if (!walk(c)) out.push(`${what} en ${at(c)} no está en una casilla libre y transitable.`);
    if (taken.has(at(c))) out.push(`${what} en ${at(c)} comparte casilla.`);
    taken.add(at(c));
  };
  if (def.heroSpawns.length !== HERO_IDS.length) out.push(`Hacen falta ${HERO_IDS.length} salidas de héroe; hay ${def.heroSpawns.length}.`);
  def.heroSpawns.forEach((c, i) => { place(c, `La salida del héroe ${i + 1}`); if (m.areaAt(c.x, c.y, c.z) !== def.startArea) out.push(`La salida del héroe ${i + 1} no está en el área de inicio.`); });
  let bosses = 0;
  for (const e of def.enemies) {
    const d = UNIT_DEFS[e.defId];
    if (!d || d.side !== 'enemy') { out.push(`Enemigo desconocido «${e.defId}».`); continue; }
    place(e, d.name);
    if (e.extraHp && !(e.extraHp.length === 3 && e.extraHp.every((n) => Number.isInteger(n) && n >= 0))) out.push(`La vida añadida de ${d.name} son tres números, para 2, 3 y 4 héroes.`);
    if (d.boss) { bosses++; if (!def.mission?.siege && m.areaAt(e.x, e.y, e.z) !== def.bossArea) out.push(`El jefe ${d.name} debe estar en el área del jefe.`); }
    else if (classic && m.areaAt(e.x, e.y) === def.startArea) out.push(`${d.name} (${cell(e)}) está en el área de inicio.`);
  }
  for (const [id, n] of Object.entries(def.names ?? {})) if (UNIT_DEFS[id]?.side !== 'enemy' || !n.trim()) out.push(`Nombre propio «${n}» sin texto o para un enemigo desconocido («${id}»).`);
  for (const pair of Object.entries(def.figures ?? {})) if (pair.some((id) => UNIT_DEFS[id]?.side !== 'enemy')) out.push(`Figura prestada con un enemigo desconocido («${pair.join('» → «')}»).`);
  if (def.muster) {
    place(def.muster.at, 'El grupo según el lugar');
    if (!isBiome(def.muster.biome)) out.push(`Lugar desconocido «${def.muster.biome}» para el grupo.`);
  }
  const heralds = def.mission?.maw?.guard || def.mission?.siege ? 2 : 1; // the Maw keeps a second herald as its guard (MISIONES FIN-B)
  if (classic ? bosses !== heralds : bosses > heralds) out.push(`Hace falta exactamente ${heralds} jefe${heralds > 1 ? 's' : ''}; hay ${bosses}.`);
  // with a calendar of its own (MissionDef.spawners) or an encounter, reinforcements come from anywhere
  for (const c of def.reinforcementSpawns) if (!walk(c) || (!def.mission?.spawners && !def.mission?.encounter && m.areaAt(c.x, c.y) !== def.bossArea)) out.push(`El refuerzo de ${cell(c)} debe estar en una casilla libre del área del jefe.`);
  for (const [k, items] of Object.entries(def.loot)) {
    const [x, y] = k.split(',').map(Number) as [number, number];
    if (!m.inBounds(x, y) || !LOOT_CHARS.includes(m.char(x, y))) out.push(`Botín en ${k}: no hay cofre, sarcófago ni nada hundido.`);
    for (const it of items) if (!ITEMS[it] && !poolOf(it)) out.push(`Botín en ${k}: ${it.startsWith(POOL) ? 'bolsa desconocida' : 'objeto desconocido'} «${it}».`);
  }
  out.push(...links(def, m, walk, at));
  out.push(...encounterProblems(m));
  if (out.length) return out;

  // connectivity, on a real game state (needs the def registered for createGame/getMap; restored afterwards)
  const prev = MAPS[def.id];
  registerMap(def);
  try {
    const s = createGame({ seed: 1, owners: {}, mapId: def.id });
    const hero = s.units[HERO_IDS[0]!]!;
    for (const u of Object.values(s.units)) if (u.side === 'enemy' && UNIT_DEFS[u.defId]!.large && !u.tail) out.push(`${UNIT_DEFS[u.defId]!.name} (${cell(u)}) no cabe: su bloque necesita más casillas libres.`);
    for (const o of Object.values(s.objects)) if (o.kind === 'door') o.state = 'open';
    const sealed = classic ? computeReach(s, m, hero, 999) : new Map();
    const boss = def.areas.find((a) => a.id === def.bossArea)!.rect;
    for (const [i] of sealed) {
      const x = i % w, y = Math.floor(i / w);
      if (x >= boss.x0 && x <= boss.x1 && y >= boss.y0 && y <= boss.y1) { out.push(`Se llega al área del jefe (${x},${y}) sin abrir la reja.`); break; }
    }
    for (const o of Object.values(s.objects)) if (o.kind === 'gate') o.state = 'open';
    for (const u of Object.values(s.units)) if (u.side === 'enemy') u.dead = true;
    // stones that some event clears are a way in the end
    const cleared = new Set([...JSON.stringify(def.mission?.encounter ?? {}).matchAll(/"type":"clear","cells":(\[.*?\])/g)].flatMap((c) => (JSON.parse(c[1]!) as { x: number; y: number }[]).map((q) => `${q.x},${q.y}`)));
    for (const o of Object.values(s.objects)) if (o.kind === 'bramble' && cleared.has(`${o.x},${o.y}`)) delete s.objects[o.id];
    // a floor that falls takes one down to its landing: whatever is walked to from there counts too
    const drop = sinkingOf(m) && encounterOf(m)!.points![sinkingOf(m)!.landing]![0]!, starts = drop ? [hero, { ...hero, ...drop }] : [hero];
    const reach = new Map(starts.flatMap((h) => [...computeReach(s, m, h, 999)])), leads = (to: { x: number; y: number; z?: number }) => starts.some((h) => findPathAStar(s, m, h, to, true));
    // nobody walks into lava on purpose: a chasm of it is there to be seen, and to fall into
    const lava = (x: number, y: number) => m.terrainAt(x, y).kind === 'lava' && !reach.has(y * w + x);
    for (const a of def.areas) {
      let ok = false, molten = true;
      for (let y = a.rect.y0; y <= a.rect.y1 && !ok; y++) for (let x = a.rect.x0; x <= a.rect.x1 && !ok; x++) { ok = m.surfaces(x, y).some((z) => reach.has((z * h + y) * w + x)); molten &&= lava(x, y) || !walk({ x, y }); }
      if (!ok && !molten) out.push(`No se puede llegar al área «${a.id}».`);
    }
    for (const o of Object.values(s.objects)) if (o.kind !== 'trap' && !leads(o)) out.push(`No se puede llegar a ${o.kind} (${cell(o)}).`);
    for (const u of Object.values(s.units)) if (u.side === 'enemy' && !leads(u)) out.push(`No se puede llegar a ${u.defId} (${cell(u)}).`);
    if (tiered) {
      // with heights a neighbouring cell is not enough: some reachable surface must be within a blade's reach of each enemy
      const cells = [...reach.keys()].map((k) => ({ x: k % w, y: Math.floor(k / w) % h, z: Math.floor(k / (w * h)) || undefined }));
      for (const e of def.enemies) if (!cells.some((c) => Math.max(Math.abs(c.x - e.x), Math.abs(c.y - e.y)) <= 1 && levelGap(m, c, e) <= m.rules.meleeLevels)) out.push(`Ningún héroe puede llegar a combatir con ${e.defId} (${cell(e)}): queda tras un desnivel.`);
      // every walkable surface should be reachable: a platform nobody can climb to is a mistake; scenery outside every area
      // (islets floating beyond the void, raven-islets.ts) and the rock over a cave are not meant to be reached
      const lost: string[] = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const z of m.surfaces(x, y)) {
        if (!walk({ x, y, z }) || reach.has((z * h + y) * w + x) || !m.areaAt(x, y) || (!z && lava(x, y)) || (z === 1 && m.hasRoof(x, y)) || !isWalkable(s, m, x, y, z)) continue; // a chest or a lever stands on its cell
        lost.push(z > 1 ? at({ x, y, z }) : z ? `${x},${y} (tablero)` : `${x},${y}`);
      }
      if (lost.length) out.push(`${lost.length} casillas transitables quedan aisladas, sin escalera ni rampa (por ejemplo ${lost.slice(0, 3).join('; ')}).`);
    }
  } finally {
    if (prev) registerMap(prev); else unregisterMap(def.id);
  }
  return out;
}

type At = { x: number; y: number; z?: number };
/** Everything that names a cell or an object besides the layout: links, placed objects, siege, calendar and events. */
function links(def: MapDef, m: GameMap, walk: (c: At) => boolean, at: (c: At) => string): string[] {
  const out: string[] = [], ids = new Set(m.initialObjects().map((o) => o.id)), mission = def.mission;
  const free = (c: At, what: string) => { if (!walk(c)) out.push(`${what}: ${at(c)} no es una casilla libre y transitable.`); };
  const known = (id: string, what: string) => { if (!ids.has(id)) out.push(`${what}: no existe el objeto «${id}».`); };
  const kind = (id: string, what: string) => { if (UNIT_DEFS[id]?.side !== 'enemy') out.push(`${what}: enemigo desconocido «${id}».`); };
  if (ids.size !== m.initialObjects().length) out.push('Hay objetos con el mismo id.');
  for (const o of def.objects ?? []) free(o, `Objeto ${o.id ?? o.kind}`);
  (def.links ?? []).forEach((l, i) => {
    const what = `Enlace ${i + 1} (${l.kind})`;
    if (l.cells.length < 2) out.push(`${what}: necesita al menos dos casillas.`);
    l.cells.forEach((c) => free(c, what));
    if (l.gate) known(l.gate, what);
  });
  const s = mission?.siege;
  if (s) {
    if (!def.clock || !mission.survive) out.push('Un asedio necesita reloj y que agotarlo sea la victoria (survive).');
    if (s.gates && s.gates.levers.length !== s.gates.groups.length) out.push('Cada puerta del asedio necesita su palanca.');
    for (const id of [...(s.gates?.levers ?? []), ...(s.gates?.groups.flatMap((g) => g.objects) ?? [])]) known(id, 'Asedio');
    if (s.breach && !def.rows.join('').match(/[Z<>]/)) out.push('Un asedio con brecha necesita una salida (Z).');
    for (const id of [...Object.keys(s.breach?.leaders ?? {}), ...(s.breach?.runners ?? []), ...(s.wings ? [s.wings.defId] : [])]) kind(id, 'Asedio');
    for (const c of [...(s.wings?.landings ?? []), ...(s.rescue ?? [])]) free(c, 'Asedio');
  }
  for (const p of mission?.spawners ?? []) { p.kinds.forEach((k) => kind(k, `Refuerzo ${p.id}`)); p.points.forEach((c) => free(c, `Refuerzo ${p.id}`)); if (!p.points.length) out.push(`Refuerzo ${p.id}: no tiene puntos de entrada.`); }
  for (const e of mission?.events ?? []) for (const f of e.effects) {
    if (f.type === 'object') known(f.id, `Suceso ${e.id}`);
    else if (f.type === 'collapse') { for (const c of f.cells) if (!c.z || !m.hasSurface(c.x, c.y, c.z)) out.push(`Suceso ${e.id}: ${at(c)} no tiene una planta que pueda hundirse.`); }
    else if (f.type === 'hold') { for (const id of f.spawners) if (!mission?.spawners?.some((p) => p.id === id)) out.push(`Suceso ${e.id}: no existe el refuerzo «${id}».`); }
    else if (f.type === 'stun') f.kinds.forEach((k) => kind(k, `Suceso ${e.id}`));
    else if (f.type === 'spawn') { f.kinds.forEach((k) => kind(k, `Suceso ${e.id}`)); f.points.forEach((c) => free(c, `Suceso ${e.id}`)); }
  }
  return out;
}
