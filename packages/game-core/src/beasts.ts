/**
 * Rules of the expansion bestiary (content/beasts.ts): the marks it leaves on the floor, what its ✦ buys, its standing traits and
 * what its AI may choose. engine.ts and ai.ts call in at fixed moments; nothing here acts on its own.
 *
 * Two kinds of state, both plain JSON: `GameState.marks` (squares, with an owner and a last round) and `Unit.notes` (what a figure
 * carries, by name, with the last round it holds). A game without these creatures has neither and plays as before.
 */
import type { AttackBreakdown, Cell, DieRoll, GameState, Mark, MarkKind, MapObject, Reroll, Unit } from './types';
import { ABILITIES, type AbilityDef } from './content/abilities';
import { BEASTS, type BeastAct, type EmberIf, type EmberThen } from './content/beasts';
import type { MonsterTier } from './content/units';
import { ELEVATION_RULES, cellsOf, chebyshev, isWalkable, kindAt, levelGap, type GameMap } from './map';
import { findPathAStar, hasLineOfSight } from './pathfinding';
import { countSymbols, expectedDamage, isAttackDie, rollDice } from './dice';
import { NEGATIVE_STATUSES, attackDiceOf, defenseDiceOf, hasStatus, maxHpOf, movementOf, unitDef } from './stats';
import {
  type Ctx, addStatus, areaCells, attackTargets, bossLine, breakObject, dealDamage, enemies, foes, heal, heroes, living, neededRange, pushLog, removeStatus,
  resolveAttack, setSluice, slide, spawnAt, tailFor, unitAt, walkPath,
} from './engine';
import { treadBlood } from './rite';
import { ref } from './i18n';
import { noticed, standsFirm } from './specialization';

/** A note that never runs out. */
const EVER = 999;
const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;
const U = (u: Unit) => ref.unit(u.defId);
const A = (id: string) => ref.ability(id);
const sheet = (u: Unit) => BEASTS[u.defId];
const allies = (s: GameState, e: Unit) => enemies(s).filter((x) => !x.dead && x.awake && x !== e);

// ====================================================================== notes
export const holds = (s: GameState, u: Unit, k: string): boolean => (u.notes?.[k] ?? 0) >= s.round;
/** Written now, holds through `rounds` more rounds. */
export function note(s: GameState, u: Unit, k: string, rounds = 0): void { (u.notes ??= {})[k] = rounds === EVER ? EVER : s.round + rounds; }
function spend(s: GameState, u: Unit, k: string): boolean {
  if (!holds(s, u, k)) return false;
  delete u.notes![k];
  return true;
}
/** True the first time it is asked in a round (or in the whole encounter). */
function once(s: GameState, u: Unit, k: string, rounds = 0): boolean {
  if (holds(s, u, k)) return false;
  note(s, u, k, rounds);
  return true;
}
const hasten = (u: Unit) => { u.surge = Math.max(u.surge ?? 0, 1); };
const ward = (ctx: Ctx, u: Unit, value = 1) => addStatus(ctx, u, 'shielded', 2, value);
const says = (ctx: Ctx, u: Unit, ability: string) => pushLog(ctx, 'beastUses', { unit: U(u), ability: A(ability) }, 'info');
function relieve(ctx: Ctx, u: Unit, only?: 'burning'): boolean {
  const st = u.statuses.find((x) => (only ? x.id === only : NEGATIVE_STATUSES.includes(x.id)));
  if (st) removeStatus(ctx, u, st.id);
  return !!st;
}

// ====================================================================== marks
export const markAt = (s: GameState, c: Cell, kind: MarkKind, by?: string): Mark | undefined =>
  s.marks?.find((m) => m.kind === kind && (!by || m.by === by) && m.cells.some((x) => same(x, c)));
const stands = (u: Unit, m: Mark) => !u.z && cellsOf(u).some((c) => m.cells.some((x) => same(x, c)));

function publish(ctx: Ctx): void {
  const { s } = ctx;
  if (s.marks && !s.marks.length) delete s.marks;
  ctx.events.push({ type: 'marks', marks: (s.marks ?? []).map((m) => ({ ...m, cells: [...m.cells] })) });
}
export function lay(ctx: Ctx, by: Unit, kind: MarkKind, cells: Cell[], opts: { lasts?: number; once?: boolean; ability?: string } = {}): void {
  if (!cells.length) return;
  const { s } = ctx, marks = (s.marks ??= []);
  let n = marks.length;
  while (marks.some((m) => m.id === `mk${s.round}_${n}_${by.id}`)) n++;
  marks.push({ id: `mk${s.round}_${n}_${by.id}`, by: by.id, kind, cells: cells.map(({ x, y }) => ({ x, y })), until: s.round + (opts.lasts ?? 1), ...(opts.once && { once: true }), ...(opts.ability && { ability: opts.ability }) });
  publish(ctx);
}
export function lift(ctx: Ctx, gone: (m: Mark) => boolean): Mark[] {
  const out = ctx.s.marks?.filter(gone) ?? [];
  if (out.length) { ctx.s.marks = ctx.s.marks!.filter((m) => !out.includes(m)); publish(ctx); }
  return out;
}
/** Takes one square off a mark, and the mark with its last one. */
export function wear(ctx: Ctx, m: Mark, c: Cell): void {
  m.cells = m.cells.filter((x) => !same(x, c));
  if (!m.cells.length) ctx.s.marks = ctx.s.marks!.filter((x) => x !== m);
  publish(ctx);
}

/** Squares a hero had better leave before the enemy's turn. */
export const threatens = (m: Mark): boolean => m.kind === 'harm' || m.kind === 'surge' || m.kind === 'blow' || m.kind === 'toll' || m.kind === 'charge';
/** A square that ends a hero's movement where it steps in. */
export function snares(ctx: Ctx, u: Unit, c: Cell): boolean {
  const m = u.side === 'hero' && ctx.s.marks ? markAt(ctx.s, c, 'snare') : undefined;
  if (!m) return false;
  wear(ctx, m, c);
  u.move = 0;
  pushLog(ctx, 'markSnares', { unit: U(u), ability: A('anchor_trident') }, 'danger');
  return true;
}

// ====================================================================== the ground
const FREE_DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]] as const;
const around = (map: GameMap, u: Cell & { tail?: Cell }, r = 1): Cell[] => {
  const seen = new Set<string>(), body = cellsOf(u), out: Cell[] = [];
  for (const b of body) for (const c of areaCells(map, b, r)) {
    const k = `${c.x},${c.y}`;
    if (!seen.has(k) && !body.some((x) => same(x, c))) { seen.add(k); out.push(c); }
  }
  return out;
};
const safe = (ctx: Ctx, c: Cell) => isWalkable(ctx.s, ctx.map, c.x, c.y) && !['pit', 'lava', 'stepstone'].includes(kindAt(ctx.s, ctx.map, c.x, c.y));
const wet = (ctx: Ctx, c: Cell) => kindAt(ctx.s, ctx.map, c.x, c.y) === 'water' && !ctx.s.flags['drained'];
/** Free for a mark: ground, with nothing to use on it and no way out under it. */
export const markable = (ctx: Ctx, c: Cell) => safe(ctx, c) && !ctx.map.isExit(c.x, c.y) && !Object.values(ctx.s.objects).some((o) => same(o, c) && o.kind !== 'trap');
const hot = (ctx: Ctx, c: Cell) => kindAt(ctx.s, ctx.map, c.x, c.y) === 'lava' || !!markAt(ctx.s, c, 'harm')
  || areaCells(ctx.map, c, 1).some((x) => ['lava', 'brazier'].includes(ctx.map.terrainAt(x.x, x.y).kind));
const byWall = (map: GameMap, u: Unit) => around(map, u).some((c) => ['wall', 'thicket', 'pillar', 'boulder'].includes(map.terrainAt(c.x, c.y).kind));
const byCover = (ctx: Ctx, u: Unit) => around(ctx.map, u).some((c) => !isWalkable(ctx.s, ctx.map, c.x, c.y));
const level = (map: GameMap, c: Cell) => map.surfaceLevel(c.x, c.y);
const high = (map: GameMap, u: Unit) => around(map, u).some((c) => map.terrainAt(c.x, c.y).walk && level(map, c) < level(map, u));

/** One free step for `u` where it stands best: nearest to `ideal` squares from the closest hero, or as `want` scores it. */
function sidestepTo(ctx: Ctx, u: Unit, want: (c: Cell) => number, dry = false): boolean {
  const { s, map } = ctx;
  if (hasStatus(u, 'immobilized') || !unitDef(u).movement) return false;
  const z = u.z ?? 0;
  const best = areaCells(map, u, 1)
    .filter((c) => !same(c, u) && safe(ctx, c) && !(dry && wet(ctx, c)) && !unitAt(s, c.x, c.y, z) && map.canClimb(u.x, u.y, c.x, c.y, z, z) && (!u.tail || tailFor(s, map, u, c)))
    .map((c) => ({ c, v: want(c) })).sort((a, b) => b.v - a.v)[0];
  if (!best || best.v <= want(u)) return false;
  walkPath(ctx, u, [{ x: u.x, y: u.y, ...(z ? { z } : {}) }, { ...best.c, ...(z ? { z } : {}) }], 'leap');
  return true;
}
const nearest = (s: GameState, c: Cell) => Math.min(99, ...foes(s).map((h) => chebyshev(h, c)));
const reachOfHit = (u: Unit) => ABILITIES[unitDef(u).basic]!.range;
/** Where this creature likes to stand: at arm's length if it bites, with room if it shoots. */
const poise = (s: GameState, u: Unit) => (c: Cell) => (reachOfHit(u) > 1 ? Math.min(nearest(s, c), 4) : -nearest(s, c));

// ====================================================================== striking
/** Tests a ✦ condition; `spare` is the range left over by the roll. */
function worth(ctx: Ctx, e: Unit, t: Unit, when: EmberIf, spare: number): boolean {
  const { s, map } = ctx;
  switch (when) {
    case 'byMark': return !!s.marks?.some((m) => m.by === e.id && m.cells.some((c) => chebyshev(t, c) <= 1));
    case 'byWater': return cellsOf(t).some((c) => wet(ctx, c)) || around(map, t).some((c) => wet(ctx, c));
    case 'inWater': return cellsOf(t).some((c) => wet(ctx, c));
    case 'inMud': return cellsOf(t).some((c) => !!markAt(s, c, 'mud') || wet(ctx, c));
    case 'byWall': return byWall(map, t);
    case 'leapt': return holds(s, e, 'leapt');
    case 'still': return !holds(s, e, 'moved');
    case 'overshot': return spare >= 1;
    case 'apart': return chebyshev(e, t) > 1;
    case 'marked': return holds(s, t, 'marked') || holds(s, t, 'spotted');
    case 'lone': return !foes(s).some((h) => h !== t && chebyshev(h, t) <= 1);
    case 'noShard': return !holds(s, e, 'shardUsed');
    case 'inDuel': return cellsOf(t).some((c) => !!markAt(s, c, 'duel', e.id));
    case 'low': return !high(map, e);
  }
}
/** What this roll's ✦ may buy; nothing when its condition is not met. */
export function beastEmber(ctx: Ctx, e: Unit, t: Unit, em: NonNullable<MonsterTier['ember']>, roll: DieRoll[]): NonNullable<MonsterTier['ember']> {
  const spare = countSymbols(roll).range - neededRange(e, t, ABILITIES[unitDef(e).basic]!, ctx.map);
  return !em.if || worth(ctx, e, t, em.if, spare) ? em : {};
}

export interface Edge { damage: number; pierce: number; range: number; reread: boolean }
const NO_EDGE: Edge = { damage: 0, pierce: 0, range: 0, reread: false };
/** What marks and notes add to one attack of a monster, each spent as it is used. */
export function edgeOf(ctx: Ctx, e: Unit, t: Unit, a: AbilityDef): Edge {
  const { s } = ctx;
  // a hero strikes a cracked oath
  if (e.side === 'hero') return holds(s, t, 'split') && once(s, t, 'splitUsed') ? { ...NO_EDGE, pierce: 1 } : NO_EDGE;
  if (!s.marks && !e.notes && !t.notes) return NO_EDGE;
  const out = { ...NO_EDGE }, by = t.notes?.['markedBy'] ? t.notes : undefined;
  if (holds(s, t, 'marked') && !(by && by['markedBy'] === seat(s, e))) { spend(s, t, 'marked'); out.damage++; }
  if (spend(s, t, 'cracked')) out.pierce++;
  if (holds(s, e, 'prey') && e.prey === t.id && chebyshev(e, t) <= 1) { spend(s, e, 'prey'); out.damage++; }
  if (holds(s, t, `duel_${e.id}`) && once(s, e, 'duelStrike')) out.damage++;
  if (a.range > 1 && a.style !== 'melee') {
    if (spend(s, e, 'aim')) out.range++;
    if (holds(s, t, 'spotted')) out.range++;
    if (cellsOf(t).some((c) => !!markAt(s, c, 'light'))) out.range++;
    const shard = s.marks?.find((m) => m.kind === 'shard' && m.by === e.id && m.cells.some((c) => chebyshev(t, c) === 1));
    if (shard && neededRange(e, t, a, ctx.map) > 1) { lift(ctx, (m) => m === shard); note(s, e, 'shardUsed'); out.range++; }
  }
  const perch = s.marks?.find((m) => m.kind === 'perch' && m.by === e.id && stands(e, m));
  if (spend(s, e, 'reread') || perch) out.reread = true;
  if (perch) lift(ctx, (m) => m === perch);
  return out;
}
/** Place of a unit in the state, to remember who made a mark without a second field. */
const seat = (s: GameState, u: Unit) => Object.keys(s.units).indexOf(u.id) + 1;

/** Rolls again the first power die that gave no harm, and writes it down with the other repeated dice. */
export function reread(s: GameState, roll: DieRoll[], log: Reroll[]): DieRoll[] {
  const index = roll.findIndex((r) => !isAttackDie(r) && countSymbols([r]).damage === 0);
  if (index < 0) return roll;
  const again = rollDice(s, [roll[index]!.die])[0]!;
  log.push({ index, from: roll[index]!.face, to: again.face, by: 'beast' });
  return roll.map((r, k) => (k === index ? again : r));
}

/** What standing traits take off the harm of one attack before it reaches the target. */
export function soften(ctx: Ctx, t: Unit, from: Unit, a: AbilityDef, raw: number): number {
  const { s } = ctx;
  if (raw <= 0 || t.side !== 'enemy' || from.side !== 'hero') return raw;
  const area = a.targeting === 'area' || a.targeting === 'self' || !!a.radius;
  const cover = cellsOf(t).map((c) => markAt(s, c, 'cover')).find(Boolean);
  if (cover) { lift(ctx, (m) => m === cover); says(ctx, t, 'cloud_of_wings'); raw--; }
  if (raw > 0 && area && spend(s, t, 'chalice')) { says(ctx, t, 'cold_chalice'); raw--; }
  if (raw > 0 && holds(s, t, 'plates')) {
    const [dx, dy] = FREE_DIRS[t.notes!['platesSide'] ?? 0]!;
    if ((from.x - t.x) * dx + (from.y - t.y) * dy > 0) { spend(s, t, 'plates'); says(ctx, t, 'hinged_plates'); raw--; }
  }
  if (raw > 0 && spend(s, t, 'resin')) { says(ctx, t, 'hard_resin'); raw--; }
  if (raw > 0) {
    const vault = allies(s, t).find((x) => x.defId === 'walking_vault' && chebyshev(x, t) <= 1 && x.hp > 1 && !holds(s, x, 'custody'));
    if (vault) { note(s, vault, 'custody'); says(ctx, vault, 'lintel_custody'); raw--; dealDamage(ctx, vault, 1, from.id, true); }
  }
  return raw;
}

/** Slides the target one square the way `then` asks for, if any square is legal. */
function shift(ctx: Ctx, from: Unit, t: Unit, way: 'shift' | 'toWater' | 'toLow'): boolean {
  const dx = Math.sign(t.x - from.x), dy = Math.sign(t.y - from.y);
  const land = (d: readonly number[]) => ({ x: t.x + d[0]!, y: t.y + d[1]! });
  const dirs = way === 'shift' ? [[-dy, dx], [dy, -dx]]
    : FREE_DIRS.filter((d) => wet(ctx, land(d)) || (way === 'toLow' && ctx.map.inBounds(land(d).x, land(d).y) && level(ctx.map, land(d)) < level(ctx.map, t)));
  if (standsFirm(ctx, from, t)) return false;
  return dirs.some((d) => (d[0] || d[1]) && safe(ctx, land(d)) && slide(ctx, t, d[0]!, d[1]!));
}

/** Everything that follows a blow: the ✦ left for it, the attacker's traits and the target's. */
export function afterBlow(ctx: Ctx, e: Unit, t: Unit, a: AbilityDef, b: AttackBreakdown, then: EmberThen | undefined): void {
  const { s } = ctx, up = living(t), hurt = b.damage > 0;
  if (e.side === 'enemy' && sheet(e) && !e.dead) {
    note(s, e, 'attacked');
    if (then && !b.miss) boon(ctx, e, t, then, hurt);
    if (e.defId === 'brine_crab' && hurt && up && shift(ctx, e, t, 'shift')) says(ctx, e, 'claw_grip');
    if (e.defId === 'carrion_wader' && holds(s, e, 'emerged') && up && !b.miss) { note(s, t, 'marked', 1); t.notes!['markedBy'] = seat(s, e); says(ctx, e, 'wet_mark'); }
    if (e.defId === 'cauldron_mastiff' && hurt && up && holds(s, e, 'hot') && once(s, e, 'coal')) note(s, t, 'scorched');
    if (e.defId === 'crag_stalker' && !holds(s, e, 'leapt') && once(s, e, 'retreat') && sidestepTo(ctx, e, (c) => nearest(s, c))) says(ctx, e, 'retreating_claws');
  }
  if (t.side !== 'enemy' || t.dead || !sheet(t) || e.side !== 'hero') return;
  const far = chebyshev(e, t), area = a.targeting === 'area' || a.targeting === 'self' || !!a.radius;
  switch (t.defId) {
    case 'carver_beetle': if (hurt && far > 1 && once(s, t, 'resinUsed')) note(s, t, 'resin'); break;
    case 'vault_echo': if (b.miss && once(s, t, 'waver') && sidestepTo(ctx, t, poise(s, t))) says(ctx, t, 'wavering_form'); break;
    case 'slab_borer': if (!hurt && t.statuses.some((x) => NEGATIVE_STATUSES.includes(x.id)) && once(s, t, 'ribs')) { relieve(ctx, t); says(ctx, t, 'granite_ribs'); } break;
    case 'quarry_warden': if (!hurt && far > 3) { hasten(t); says(ctx, t, 'plate_rumble'); } break;
    case 'charcoal_bear': if (area && once(s, t, 'fur')) { hasten(t); says(ctx, t, 'smoking_fur'); } break;
  }
}

/** A ✦ spent on something other than harm. */
function boon(ctx: Ctx, e: Unit, t: Unit, then: EmberThen, hurt: boolean): void {
  const { s } = ctx, up = living(t);
  const beside = allies(s, e).filter((x) => chebyshev(x, e) <= 1);
  switch (then) {
    case 'shift': case 'toWater': case 'toLow': if (hurt && up) shift(ctx, e, t, then); return;
    case 'step': sidestepTo(ctx, e, reachOfHit(e) > 1 ? poise(s, e) : (c) => nearest(s, c)); return;
    case 'back': sidestepTo(ctx, e, (c) => chebyshev(t, c)); return;
    case 'ward': ward(ctx, e); return;
    case 'shareWard': { const x = beside.find((u) => !hasStatus(u, 'shielded')); if (x) ward(ctx, x); return; }
    case 'lend': { const x = beside.find((u) => !u.surge && unitDef(u).movement); if (x) { hasten(x); lends(ctx, e, x, unitDef(e).basic); } return; }
    case 'spot': if (up) note(s, t, 'spotted'); return;
    case 'crack': if (up) note(s, t, 'cracked'); return;
    case 'hobble': if (up) note(s, t, 'hobbled'); return;
    case 'chalice': note(s, e, 'chalice', 1); return;
    case 'heat': {
      const c = around(ctx.map, e).filter((x) => markable(ctx, x) && !unitAt(s, x.x, x.y)).sort((p, q) => nearest(s, p) - nearest(s, q))[0];
      if (c) lay(ctx, e, 'harm', [c], { ability: 'boiler_bite' });
    }
  }
}
const lends = (ctx: Ctx, e: Unit, to: Unit, ability: string) => pushLog(ctx, 'beastLends', { unit: U(e), ability: A(ability), target: U(to) }, 'info');

/** Whether this figure keeps its ground against a push or a pull. */
export function heldFast(ctx: Ctx, t: Unit): boolean {
  const { s } = ctx;
  if (t.side !== 'enemy' || !sheet(t)) return false;
  const held = holds(s, t, 'pegged') ? 'iron_peg' : t.defId === 'cliff_ram' && once(s, t, 'hooves') ? 'anchor_hooves'
    : t.defId === 'lead_ox' && holds(s, t, 'half') && once(s, t, 'braked', EVER) ? 'hydraulic_brake' : undefined;
  if (held) says(ctx, t, held);
  return !!held;
}

// ====================================================================== moving
/** After any figure walks: what its steps wake on the floor, and who was watching it go. */
export function afterSteps(ctx: Ctx, u: Unit, path: Cell[], walked: boolean): void {
  const { s, map } = ctx, from = path[0]!;
  if (path.length < 2) return;
  if (s.marks) for (const [i, c] of path.entries()) {
    if (!i || c.z || u.dead || u.downed) continue;
    const mud = markAt(s, c, 'mud');
    if (mud?.once) wear(ctx, mud, c);
    if (u.side !== 'hero') continue;
    treadBlood(ctx, u, c);
    const echo = markAt(s, c, 'echo');
    if (echo) lift(ctx, (m) => m === echo);
    const spike = i === path.length - 1 ? markAt(s, c, 'spike') : undefined;
    if (spike) {
      const by = s.units[spike.by];
      lift(ctx, (m) => m === spike);
      pushLog(ctx, 'markHurts', { unit: U(u), ability: A('thrown_thorn') }, 'danger');
      dealDamage(ctx, u, 1, spike.by, true);
      if (by && !by.dead && chebyshev(by, u) <= 2 && sidestepTo(ctx, by, (x) => nearest(s, x))) says(ctx, by, 'side_step');
    }
  }
  if (u.side !== 'enemy' || u.dead) return;
  if (walked) note(s, u, 'moved');
  const refuge = s.marks?.find((m) => m.kind === 'refuge' && stands(u, m));
  if (refuge) { lift(ctx, (m) => m === refuge); ward(ctx, u); says(ctx, u, 'parting_ash'); }
  if (walked) switch (u.defId) {
    case 'walking_vault': if (path.length === 2) lay(ctx, u, 'vestige', [from], { ability: 'laden_step' }); break;
    case 'mirror_wanderer': if (once(s, u, 'silhouette')) { lift(ctx, (m) => m.by === u.id && m.kind === 'echo'); lay(ctx, u, 'echo', [from], { lasts: 2, ability: 'lingering_reflection' }); } break;
    case 'tar_runner': if (once(s, u, 'pitch') && markable(ctx, from) && !unitAt(s, from.x, from.y)) { lay(ctx, u, 'mud', [from], { ability: 'pitch_puddle' }); says(ctx, u, 'pitch_puddle'); } break;
    case 'cauldron_mastiff': if (path.some((c) => hot(ctx, c))) note(s, u, 'hot'); break;
    case 'carrion_wader': if (wet(ctx, from) && !wet(ctx, u)) note(s, u, 'emerged'); break;
  }
  for (const w of allies(s, u)) {
    if (chebyshev(w, from) > 1 || chebyshev(w, u) <= 1) continue;
    if (w.defId === 'crimson_firefly' && once(s, w, 'flash')) { hasten(w); says(ctx, w, 'parting_flash'); }
    if (w.defId === 'tide_oracle' && wet(ctx, from) && !wet(ctx, u) && once(s, w, 'ebb') && sidestepTo(ctx, w, poise(s, w), true)) says(ctx, w, 'ebb');
  }
}

// ====================================================================== health
/** After harm: half health and death (called with the final figure of the blow). */
export function afterHarm(ctx: Ctx, u: Unit, unshielded: boolean): void {
  if (u.side !== 'enemy') return;
  const { s } = ctx;
  const monk = unshielded ? allies(s, u).find((x) => x.defId === 'cold_crystal_monk' && x.hp < maxHpOf(x) && chebyshev(x, u) <= 3 && !holds(s, x, 'prism')) : undefined;
  if (monk) { note(s, monk, 'prism'); heal(ctx, monk, monk, 1); says(ctx, monk, 'silent_prism'); }
  if (u.dead) {
    const root = u.defId === ROOT ? enemies(s).find((x) => x.defId === 'quarry_widow' && !x.dead) : undefined;
    if (root) { lift(ctx, (m) => m.by === root.id); note(s, root, 'barred', 1); pushLog(ctx, 'rootTorn', { unit: U(root) }, 'system'); }
    for (const w of allies(s, u)) if (w.defId === 'soot_seer' && chebyshev(w, u) <= 1 && once(s, w, 'fog')) { lay(ctx, w, 'vestige', [u]); says(ctx, w, 'votive_fog'); break; }
    if (!sheet(u)) return;
    lift(ctx, (m) => m.by === u.id && m.kind !== 'vestige');
    if (u.defId === 'ossuary_archer') lay(ctx, u, 'vestige', [u], { ability: 'loose_remains' });
    if (u.defId === 'urn_bearer') { lay(ctx, u, 'refuge', [u], { ability: 'parting_ash' }); says(ctx, u, 'parting_ash'); }
    return;
  }
  if (!sheet(u)) return;
  if (sheet(u)!.hall && u.hp * 4 <= maxHpOf(u) && once(s, u, 'quarter', EVER)) bossLine(ctx, u, 'enraged', 'bossEnragedGeneric', 'danger');
  if (u.hp * 2 > maxHpOf(u) || !once(s, u, 'half', EVER)) return;
  halved(ctx, u);
}

/** The root of the Widow: a figure that only stands there to be cut down. */
export const ROOT = 'mourning_root';
const LEVER = 'counterweight_';

function halved(ctx: Ctx, u: Unit): void {
  const { s, map } = ctx, near = (r: number) => allies(s, u).filter((x) => chebyshev(x, u) <= r);
  const spot = () => around(map, u).find((c) => markable(ctx, c) && !unitAt(s, c.x, c.y));
  const trait = sheet(u)!.trait.id;
  if (sheet(u)!.hall) {
    ctx.events.push({ type: 'bossPhase', unitId: u.id, phase: 'defensive' });
    bossLine(ctx, u, 'defensive', 'bossDefensiveGeneric', 'danger');
  }
  switch (u.defId) {
    case 'sump_larva': lay(ctx, u, 'vestige', [spot() ?? u]); ward(ctx, u); break;
    case 'last_taper': for (const x of [u, ...near(2)]) relieve(ctx, x, 'burning'); break;
    case 'glass_viper': lay(ctx, u, 'vestige', [spot() ?? u]); break;
    case 'wicker_man': { const x = near(1).find((a) => a.hp < maxHpOf(a)); if (!x) return; heal(ctx, u, x, 1); break; }
    case 'bell_stag': for (const x of near(2)) relieve(ctx, x); break;
    case 'root_flayer': { const c = spot(); if (c) lay(ctx, u, 'mud', [c], { ability: trait }); break; }
    case 'obsidian_pilgrim': relieve(ctx, u, 'burning'); lay(ctx, u, 'vestige', [spot() ?? u]); break;
    case 'counterweight_warden': {
      // in sight and out of her reach, so that pulling it is a choice and not a detour
      const c = areaCells(map, u, 6).filter((x) => markable(ctx, x) && !unitAt(s, x.x, x.y) && chebyshev(u, x) > 1 && hasLineOfSight(s, map, u, x) && level(map, x) === level(map, u))
        .sort((p, q) => Math.abs(chebyshev(u, p) - 3) - Math.abs(chebyshev(u, q) - 3) || nearest(s, p) - nearest(s, q))[0];
      if (!c) break;
      const o: MapObject = { id: LEVER + u.id, kind: 'lever', x: c.x, y: c.y, state: 'idle' };
      s.objects[o.id] = o;
      ctx.events.push({ type: 'object', objectId: o.id, state: 'idle' });
      break;
    }
    case 'blind_cartographer': lift(ctx, (m) => m.by === u.id); note(s, u, 'plan', EVER); break;
    case 'lantern_mother': for (const x of enemies(s)) if (!x.dead && holds(s, x, 'lantern')) { spend(s, x, 'lantern'); if (hasStatus(x, 'shielded')) removeStatus(ctx, x, 'shielded'); lay(ctx, u, 'vestige', [x]); } break;
    case 'copper_oath': note(s, u, 'split', EVER); note(s, u, 'fleet', EVER); break;
    case 'sluice_mouth': if (hasStatus(u, 'shielded')) removeStatus(ctx, u, 'shielded'); break;
    case 'quarry_widow': { spawnAt(ctx, ROOT, 1, around(map, u, 2).filter((c) => markable(ctx, c)).sort((p, q) => nearest(s, p) - nearest(s, q))); break; }
    case 'black_salt_alchemist': note(s, u, 'fleet', EVER); break;
    default: return;
  }
  says(ctx, u, trait);
}

/** A hero at the Warden's lever: her announced line is off, once. True when this lever is hers. */
export function pullCounterweight(ctx: Ctx, hero: Unit, o: MapObject): boolean {
  if (!o.id.startsWith(LEVER)) return false;
  const by = o.id.slice(LEVER.length);
  o.state = 'pulled';
  ctx.events.push({ type: 'object', objectId: o.id, state: 'pulled', byId: hero.id });
  lift(ctx, (m) => m.by === by && m.kind === 'blow');
  const warden = ctx.s.units[by];
  // pulled with no line on the floor, it still spoils the next one
  if (warden && !warden.dead) { note(ctx.s, warden, 'barred', 1); pushLog(ctx, 'counterweightPulled', { hero: U(hero), unit: U(warden) }, 'system'); }
  return true;
}

// ====================================================================== the enemy's turn
/** Start of a creature's activation: what it announced comes due. True when that was its whole turn. */
export function beastStart(ctx: Ctx, e: Unit): boolean {
  if (!sheet(e)) return false;
  const { s, map } = ctx, stunned = !!hasStatus(e, 'stunned');
  const due = lift(ctx, (m) => m.by === e.id && m.until <= s.round);
  const hits = (...kinds: MarkKind[]) => foes(s).filter((h) => due.some((m) => kinds.includes(m.kind) && stands(h, m)));
  const act = sheet(e)!.act;
  for (const h of hits('harm', 'surge')) {
    // one harm for each figure, however many of its squares or marks are lit
    pushLog(ctx, 'markHurts', { unit: U(h), ability: A(due.find((m) => stands(h, m))!.ability ?? act.id) }, 'danger');
    dealDamage(ctx, h, 1, e.id, true);
    if (living(h) && due.some((m) => m.kind === 'surge' && stands(h, m))) {
      const d = [Math.sign(h.x - e.x), Math.sign(h.y - e.y)];
      if ((d[0] || d[1]) && !standsFirm(ctx, e, h)) slide(ctx, h, d[0]!, d[1]!);
    }
  }
  for (const h of hits('toll')) { note(s, h, 'hobbled'); pushLog(ctx, 'markTolls', { unit: U(h), ability: A(act.id) }, 'danger'); }
  const chill = due.filter((m) => m.kind === 'chill').flatMap((m) => m.cells);
  if (chill.length) lay(ctx, e, 'mud', chill, { ability: act.id });
  if (s.phase !== 'enemies' || e.dead) return true;

  const hit = ABILITIES[unitDef(e).basic]!;
  if (!stunned) {
    const blow = hits('blow');
    if (blow.length) {
      const all = act.rule.kind === 'zone' && act.rule.shared;
      says(ctx, e, act.id);
      ctx.events.push({ type: 'abilityCast', unitId: e.id, abilityId: hit.id, style: hit.style, targetId: blow[0]!.id });
      if (all) attackTargets(ctx, e, blow, hit, { ignoreRange: true });
      else resolveAttack(ctx, e, blow.sort((p, q) => p.hp - q.hp)[0]!, hit, { ignoreRange: true });
      return true;
    }
    const lane = due.find((m) => m.kind === 'charge');
    if (lane && charge(ctx, e, lane.cells)) return true;
  }

  const byHigher = around(map, e).some((c) => map.terrainAt(c.x, c.y).walk && level(map, c) > level(map, e));
  const quick: Record<string, () => boolean> = {
    forge_cinder: () => cellsOf(e).some((c) => hot(ctx, c)),
    ledge_sentinel: () => byHigher,
    tithe_robber: () => byCover(ctx, e),
    snow_maw: () => !allies(s, e).some((x) => chebyshev(x, e) <= 2),
    marsh_weaver: () => due.some((m) => m.kind === 'mud'),
    mire_fang: () => cellsOf(e).some((c) => wet(ctx, c)),
  };
  if (quick[e.defId]?.()) { hasten(e); says(ctx, e, e.defId === 'tithe_robber' ? act.id : sheet(e)!.trait.id); }
  if (e.defId === 'tithe_robber' && nearest(s, e) <= 1) {
    const swap = allies(s, e).find((x) => !x.tail && !x.z && !e.z && chebyshev(x, e) <= 1 && reachOfHit(x) === 1 && nearest(s, x) > 1 && unitDef(x).movement && !hasStatus(x, 'immobilized'));
    if (swap && once(s, e, 'relay')) { trade(ctx, e, swap); says(ctx, e, 'relay_hand'); }
  }
  if (e.defId === 'mausoleum_owl') {
    const seen = noticed(s, map, e, heroes(s)).filter((h) => living(h) && hasLineOfSight(s, map, e, h)).sort((p, q) => p.hp - q.hp)[0];
    if (seen && !holds(s, seen, 'spotted')) { note(s, seen, 'spotted'); pushLog(ctx, 'beastLends', { unit: U(e), ability: A(act.id), target: U(seen) }, 'danger'); }
  }
  return false;
}

/** Two figures of one square change places. */
function trade(ctx: Ctx, a: Unit, b: Unit): void {
  const p = { x: a.x, y: a.y }, q = { x: b.x, y: b.y };
  // the first leaves the board for an instant, so that neither lands on the other
  a.x = q.x; a.y = q.y; b.x = p.x; b.y = p.y;
  ctx.events.push({ type: 'moved', unitId: a.id, path: [p, q], mode: 'leap' }, { type: 'moved', unitId: b.id, path: [q, p], mode: 'leap' });
}

/** Runs its announced lane as far as it is free and strikes whoever ends up beside it. False when there is nowhere to run. */
function charge(ctx: Ctx, e: Unit, lane: Cell[]): boolean {
  const { s, map } = ctx, path: Cell[] = [{ x: e.x, y: e.y }];
  if (hasStatus(e, 'immobilized')) return false;
  for (const c of lane) {
    const from = path[path.length - 1]!, by = unitAt(s, c.x, c.y);
    if (!safe(ctx, c) || (by && by !== e) || !map.canClimb(from.x, from.y, c.x, c.y) || (e.tail && !tailFor(s, map, e, c))) break;
    path.push(c);
  }
  if (path.length < 2 && nearest(s, e) > 1) return false;
  says(ctx, e, 'announced_charge');
  if (path.length > 1) walkPath(ctx, e, path, 'walk');
  const t = foes(s).filter((h) => chebyshev(h, e) <= 1 && levelGap(map, e, h) <= ELEVATION_RULES.meleeLevels).sort((p, q) => p.hp - q.hp)[0];
  if (t && !e.dead) resolveAttack(ctx, e, t, ABILITIES[unitDef(e).basic]!);
  return true;
}

/** End of its activation: guards raised by what it did not do. */
export function beastEnd(ctx: Ctx, e: Unit): void {
  if (!sheet(e) || e.dead) return;
  const { s, map } = ctx, trait = sheet(e)!.trait.id, act = sheet(e)!.act.id, moved = holds(s, e, 'moved'), struck = holds(s, e, 'attacked');
  switch (e.defId) {
    case 'ledge_sentinel': if (high(map, e)) { ward(ctx, e); says(ctx, e, act); } break;
    case 'brine_crab': if (!moved) { ward(ctx, e); says(ctx, e, trait); } break;
    case 'root_flayer': if (!moved) { note(s, e, 'taut', 1); says(ctx, e, act); } break;
    case 'tar_runner': if (!struck && !cellsOf(e).some((c) => wet(ctx, c))) { ward(ctx, e); says(ctx, e, trait); } break;
    case 'sluice_newt': {
      const c = around(map, e).filter((x) => markable(ctx, x) && !unitAt(s, x.x, x.y) && !same(x, e)).sort((p, q) => nearest(s, p) - nearest(s, q))[0];
      if (c && nearest(s, c) <= 3 && !s.marks?.some((m) => m.kind === 'snare' && m.by === e.id)) { lay(ctx, e, 'snare', [c], { ability: trait }); says(ctx, e, trait); }
      break;
    }
    case 'cistern_hydra': {
      const body = cellsOf(e);
      if (!struck && e.hp < maxHpOf(e) && body.filter((c) => wet(ctx, c)).length * 2 >= body.length && once(s, e, 'cistern', EVER)) { heal(ctx, e, e, 2); says(ctx, e, trait); }
    }
  }
}

/** End of the round, before the heroes' pools are renewed: late burns and who has stood in a circle for two rounds. */
export function beastRound(ctx: Ctx): void {
  const { s } = ctx;
  for (const h of heroes(s)) {
    if (living(h) && spend(s, h, 'scorched')) { pushLog(ctx, 'markHurts', { unit: U(h), ability: A('coal_paw') }, 'danger'); dealDamage(ctx, h, 1, 'burning', true); }
    if (!s.marks || !living(h)) continue;
    for (const m of s.marks) if (m.kind === 'duel' && stands(h, m)) {
      const k = `ring_${m.by}`;
      if ((h.notes?.[k] ?? 0) === s.round - 1) note(s, h, `duel_${m.by}`, 1);
      note(s, h, k);
    }
  }
}
/** Movement a hero starts the round with: one less after a toll or a hobbling blow. */
export const startingMove = (s: GameState, h: Unit): number => (spend(s, h, 'hobbled') ? -1 : 0);
/** Marks nobody will come back for. */
export function fadeMarks(ctx: Ctx): void { lift(ctx, (m) => m.until < ctx.s.round); }

// ====================================================================== the AI
export interface BeastOption {
  score: number;
  cell: Cell & { cost: number };
  ability: AbilityDef;
  target?: Unit;
  center?: Cell;
  /** Squares this action would mark. */
  marks?: Cell[];
  /** More allies than the one in `target`. */
  others?: Unit[];
  why: string;
}

/** How far this creature's blow reaches now. */
export const reachNow = (s: GameState, e: Unit, a: AbilityDef): number => a.range + (a.range === 1 && holds(s, e, 'taut') ? 1 : 0);

/** Squares it would mark from `from` with the board as it stands: only what anyone can see. */
function zoneFor(ctx: Ctx, e: Unit, from: Unit, z: Extract<BeastAct, { kind: 'zone' }>): Cell[] {
  const { s, map } = ctx, known = noticed(s, map, e, foes(s));
  const count = e.defId === 'sluice_mouth' && holds(s, e, 'half') ? 2 : e.defId === 'black_salt_alchemist' && holds(s, e, 'half') ? 1 : z.cells;
  const reach = Math.max(z.range, 1);
  const ok = (c: Cell) => markable(ctx, c) && (z.on !== 'water' || wet(ctx, c)) && !markAt(s, c, z.mark) && chebyshev(from, c) <= reach && !cellsOf(from).some((b) => same(b, c))
    && hasLineOfSight(s, map, from, c);
  const enemyOn = (c: Cell) => { const u = unitAt(s, c.x, c.y); return !!u && u.side === 'enemy' && u !== e; };
  const free = (c: Cell) => { const u = unitAt(s, c.x, c.y); return !u || u === e; };
  const heroOn = (c: Cell) => known.some((h) => cellsOf(h).some((x) => same(x, c)));
  const prey = known.filter((h) => chebyshev(from, h) <= reach + 2).sort((p, q) => chebyshev(from, p) - chebyshev(from, q) || p.hp - q.hp);
  if (!prey.length && z.mark !== 'cover') return [];
  const touch = (c: Cell, d = 1) => known.filter((h) => chebyshev(h, c) <= d).length;

  if (z.line) {
    // a straight strip out from its body, toward the hero it can catch
    let best: Cell[] = [], top = 0;
    for (const b of cellsOf(from)) for (const [dx, dy] of FREE_DIRS) {
      const strip: Cell[] = [];
      for (let k = 1; k <= count; k++) {
        const c = { x: b.x + dx * k, y: b.y + dy * k };
        if (cellsOf(from).some((x) => same(x, c))) { strip.length = 0; break; }
        if (!markable(ctx, c) || enemyOn(c) || (z.mark === 'charge' && !free(c))) break;
        strip.push(c);
      }
      if (!strip.length) continue;
      const end = strip[strip.length - 1]!;
      const v = z.mark === 'charge' ? (touch(end) ? 10 + strip.length - (nearest(s, from) <= 1 ? 9 : 0) : 0) : strip.filter(heroOn).length * 10 + (strip.some(heroOn) ? strip.length : 0);
      if (v > top) { top = v; best = strip; }
    }
    return best;
  }
  if (z.mark === 'cover') {
    const c = allies(s, e).filter((x) => !x.tail && chebyshev(from, x) <= z.range && !markAt(s, x, 'cover') && nearest(s, x) <= 3).sort((p, q) => nearest(s, p) - nearest(s, q))[0];
    return c && ok(c) ? [{ x: c.x, y: c.y }] : [];
  }
  if (z.mark === 'surge') {
    // water joined to its body, spreading toward the heroes who stand in it
    const seen = new Set(cellsOf(from).map((c) => `${c.x},${c.y}`)), out: Cell[] = [];
    let edge = cellsOf(from).filter((c) => wet(ctx, c));
    const swimmers = known.filter((h) => wet(ctx, h));
    if (!swimmers.length || !edge.length) return [];
    const near = (c: Cell) => Math.min(...swimmers.map((h) => chebyshev(h, c)));
    while (out.length < count) {
      const next = edge.flatMap((b) => FREE_DIRS.slice(0, 4).map(([dx, dy]) => ({ x: b.x + dx, y: b.y + dy })))
        .filter((c) => !seen.has(`${c.x},${c.y}`) && map.inBounds(c.x, c.y) && markable(ctx, c) && wet(ctx, c) && !enemyOn(c)).sort((p, q) => near(p) - near(q))[0];
      if (!next) break;
      seen.add(`${next.x},${next.y}`); out.push(next); edge = [...edge, next];
    }
    return out.some(heroOn) ? out : [];
  }
  const onHeroes = z.mark === 'harm' || z.mark === 'toll' || z.mark === 'blow' || z.mark === 'light';
  const value = (c: Cell) => onHeroes ? (heroOn(c) ? 10 : 0) + touch(c)
    // ground marks go on free squares by a hero, on the side away from the creature's own friends
    : z.mark === 'duel' ? (heroOn(c) ? 10 : 0) + touch(c, 2)
    : z.mark === 'perch' ? 0 : (free(c) ? touch(c) * 4 + (touch(c, 2) - touch(c)) : -99);
  const pool = areaCells(map, from, reach + Math.max(...cellsOf(from).map((b) => chebyshev(from, b)))).filter((c) => ok(c) && !enemyOn(c)).map((c) => ({ c, v: value(c) })).filter((x) => x.v > 0)
    .sort((p, q) => q.v - p.v || chebyshev(from, p.c) - chebyshev(from, q.c));
  const first = pool[0];
  if (!first || (onHeroes && first.v < 10)) return [];
  const out = [first.c];
  const separate = z.mark === 'harm' && e.defId === 'black_salt_alchemist';
  while (out.length < count) {
    const next = pool.find((x) => !out.includes(x.c) && (separate ? x.v >= 10 : out.some((o) => Math.abs(o.x - x.c.x) + Math.abs(o.y - x.c.y) === 1 || (z.range === 1 && chebyshev(o, x.c) <= 3))));
    if (!next) break;
    out.push(next.c);
  }
  return out;
}

/** The creature as it would stand on `c` (large ones re-place their body). */
const placed = (ctx: Ctx, e: Unit, c: Cell): Unit => (same(c, e) ? e : { ...e, x: c.x, y: c.y, z: c.z, ...(e.tail && { tail: tailFor(ctx.s, ctx.map, e, c) ?? e.tail }) });

/** Every legal use of its own action this turn, scored on the same scale as its blows (10 points for each expected ♥). */
/** A card that prepares instead of striking or moving: it leaves the other action free for a plain blow (§15). */
export const aside = (r: BeastAct): boolean => (r.kind === 'zone' ? r.mark !== 'blow' && r.mark !== 'charge' : ['aid', 'self', 'perch', 'threat', 'snort', 'breach', 'sluice'].includes(r.kind));

export function beastOptions(ctx: Ctx, e: Unit, a: AbilityDef, cells: (Cell & { cost: number })[], targets: Unit[]): BeastOption[] {
  const { s, map } = ctx, rule = a.beast!, out: BeastOption[] = [];
  if (rule.kind === 'trait') return out;
  const here = cells[0]!, want = poise(s, e);
  // it acts from where it is or from the square it likes best among those it can walk to
  const liked = cells.length > 1 ? cells.reduce((b, c) => (want(c) - c.cost * .1 > want(b) - b.cost * .1 ? c : b), here) : here;
  const spots = liked === here ? [here] : [here, liked];
  // alternates: after a turn spent striking, preparing is worth more
  const due = (e.notes?.['attacked'] ?? 0) !== s.round - 1 ? 0 : ['controller', 'support', 'boss'].includes(sheet(e)!.job) ? 12 : 6;
  const push = (o: Omit<BeastOption, 'ability'>) => out.push({ ...o, score: o.score + due - .4 * o.cell.cost, ability: a });
  const hit = ABILITIES[unitDef(e).basic]!;
  const blow = (t: Unit) => { const x = Math.max(.3, expectedDamage(attackDiceOf(e, hit, s), defenseDiceOf(t), 0, hit.pierce ?? 0)); return 10 * x + (x >= t.hp ? 12 : 0) + 6 * (1 - t.hp / maxHpOf(t)); };

  switch (rule.kind) {
    case 'zone': {
      if (holds(s, e, 'barred') || s.marks?.some((m) => m.by === e.id && m.kind === rule.mark && m.until > s.round)) return out;
      for (const c of spots) {
        const marks = zoneFor(ctx, e, placed(ctx, e, c), rule);
        if (!marks.length) continue;
        const under = targets.filter((h) => marks.some((m) => cellsOf(h).some((x) => same(x, m)))), caught = under.length;
        // an announced blow is worth the blows it will strike, less those who step away
        if (!aside(rule)) { const struck = rule.mark === 'charge' ? targets.filter((h) => chebyshev(h, marks[marks.length - 1]!) <= 1) : under; push({ score: .75 * struck.reduce((n, h) => n + blow(h), 0), cell: c, marks, why: `anuncia un golpe a ${struck.length}` }); continue; }
        const base: Partial<Record<MarkKind, number>> = { harm: 5, surge: 6, blow: 7, toll: 5, chill: 5, mud: 5, charge: 8, spike: 5, duel: 4, cover: 5, light: 4, shard: 3 };
        push({ score: (base[rule.mark] ?? 3) + 3 * caught, cell: c, marks, why: `marca ${marks.length} casillas, ${caught} ocupadas` });
      }
      return out;
    }
    case 'aid': {
      if (rule.charges && holds(s, e, 'spentCharge')) return out;
      const value = (x: Unit): number => {
        const d = nearest(s, x);
        if (rule.gift === 'mend') { const missing = maxHpOf(x) - x.hp; return missing >= 2 ? 10 + 2 * missing : 0; }
        if (rule.gift === 'ward') return hasStatus(x, 'shielded') || d > 4 ? 0 : 7 + (d <= 2 ? 3 : 0) + (rule.worth === 2 && !holds(s, e, 'half') ? 3 : 0);
        if (rule.gift === 'haste') return x.surge || !unitDef(x).movement || hasStatus(x, 'immobilized') || d <= 1 || d > movementOf(x, s) + 4 ? 0 : 7;
        if (rule.gift === 'reread') return holds(s, x, 'reread') || d > movementOf(x, s) + reachOfHit(x) ? 0 : 8;
        return holds(s, x, 'chalice') || d > 5 ? 0 : 4 + 3 * allies(s, x).filter((y) => chebyshev(x, y) <= 1).length;
      };
      for (const c of spots) {
        const list = allies(s, e).filter((x) => chebyshev(placed(ctx, e, c), x) <= rule.range && hasLineOfSight(s, map, c, x) && value(x) > 0).sort((p, q) => value(q) - value(p)).slice(0, rule.count ?? 1);
        if (list.length) push({ score: list.reduce((n, x) => n + value(x), 0), cell: c, target: list[0], others: list.slice(1), why: `ayuda a ${list.length}` });
      }
      return out;
    }
    case 'self': {
      const d = nearest(s, liked);
      if (d > 5 || holds(s, e, rule.gift) || (rule.gift === 'ward' && hasStatus(e, 'shielded'))) return out;
      push({ score: rule.gift === 'aim' ? 3 : 4, cell: rule.gift === 'pegged' ? here : liked, why: 'se prepara' });
      return out;
    }
    case 'dash': {
      if (hasStatus(e, 'immobilized')) return out;
      const from = rule.way === 'leap' ? [here] : cells;
      for (const c of from) {
        const ends = rule.way === 'leap'
          ? areaCells(map, c, rule.range).filter((x) => hasLineOfSight(s, map, c, x))
          : FREE_DIRS.flatMap(([dx, dy]) => {
            const run: Cell[] = [];
            for (let k = 1; k <= rule.range; k++) {
              const x = { x: c.x + dx * k, y: c.y + dy * k }, prev = run[run.length - 1] ?? c;
              const by = map.inBounds(x.x, x.y) ? unitAt(s, x.x, x.y) : undefined;
              if (!map.inBounds(x.x, x.y) || !safe(ctx, x) || (by && by !== e) || !map.canClimb(prev.x, prev.y, x.x, x.y)) break;
              run.push(x);
            }
            return run;
          });
        for (const end of ends) {
          const by = unitAt(s, end.x, end.y);
          if (same(end, c) || !safe(ctx, end) || (by && by !== e) || (e.tail && !tailFor(s, map, e, end))) continue;
          const body = placed(ctx, e, end);
          for (const t of targets) if (chebyshev(body, t) <= 1 && levelGap(map, end, t) <= ELEVATION_RULES.meleeLevels) {
            // worth a little less than a plain blow, unless the leap itself feeds the ✦
            push({ score: blow(t) - due + (rule.way === 'leap' ? 1 : -1) + (hasStatus(t, 'taunting') ? 15 : 0), cell: c, center: end, target: t, why: rule.way === 'leap' ? 'salta y ataca' : 'carga en línea' });
          }
        }
      }
      return out;
    }
    case 'plunge': {
      if (!wet(ctx, e) || nearest(s, e) <= movementOf(e, s) + 1) return out;
      const pool = [{ x: e.x, y: e.y }];
      for (let i = 0, ring = 0; ring < rule.range; ring++) for (const n = pool.length; i < n; i++)
        for (const [dx, dy] of FREE_DIRS.slice(0, 4)) {
          const c = { x: pool[i]!.x + dx, y: pool[i]!.y + dy };
          if (map.inBounds(c.x, c.y) && !pool.some((p) => same(p, c)) && safe(ctx, c) && wet(ctx, c) && !unitAt(s, c.x, c.y)) pool.push(c);
        }
      const end = pool.slice(1).filter((c) => !e.tail || tailFor(s, map, e, c)).sort((p, q) => nearest(s, p) - nearest(s, q))[0];
      if (end && nearest(s, end) < nearest(s, e)) push({ score: 4, cell: here, center: end, why: 'se zambulle' });
      return out;
    }
    case 'snort': {
      if (nearest(s, e) > 1 && s.marks?.some((m) => m.by === e.id && m.kind === 'harm')) push({ score: 1, cell: here, why: 'enfría su marca' });
      return out;
    }
    case 'breach': {
      const o = Object.values(s.objects).filter((x) => breakable(x) && around(map, e).some((c) => same(c, x))).sort((p, q) => nearest(s, p) - nearest(s, q))[0];
      const t = targets[0];
      if (o && t && nearest(s, o) <= nearest(s, e)) push({ score: findPathAStar(s, map, e, t, true) ? 3 : 14, cell: here, center: { x: o.x, y: o.y }, why: 'abre paso' });
      return out;
    }
    case 'recall': {
      const echo = s.marks?.find((m) => m.kind === 'echo' && m.by === e.id)?.cells[0];
      const crowd = (c: Cell) => targets.filter((h) => chebyshev(h, c) <= 1).length;
      if (echo && !unitAt(s, echo.x, echo.y) && chebyshev(e, echo) <= rule.range && hasLineOfSight(s, map, e, echo) && crowd(e) > crowd(echo)) push({ score: 6 * (crowd(e) - crowd(echo)) + (e.hp * 2 <= maxHpOf(e) ? 6 : 0), cell: here, center: echo, why: 'vuelve a su reflejo' });
      return out;
    }
    case 'perch': {
      if (s.marks?.some((m) => m.kind === 'perch' && m.by === e.id)) return out;
      if (targets.some((t) => chebyshev(liked, t) <= hit.range + 2 && hasLineOfSight(s, map, liked, t))) push({ score: 3, cell: liked, marks: [{ x: liked.x, y: liked.y }], why: 'prepara su rincón' });
      return out;
    }
    case 'sluice': {
      if (!map.def.mission?.sluice || !Object.values(s.objects).some((o) => o.kind === 'lever' && chebyshev(e, o) <= 1)) return out;
      // it wants water under the heroes, not dry floor
      if (s.flags['drained']) push({ score: 9, cell: here, why: 'abre la esclusa' });
      return out;
    }
    case 'threat': {
      const t = targets.filter((h) => chebyshev(h, e) <= 1).sort((p, q) => q.hp - p.hp)[0];
      if (t && !holds(s, e, 'prey')) push({ score: 5, cell: here, target: t, why: 'fija su presa' });
      return out;
    }
  }
}
const breakable = (o: MapObject) => (o.kind === 'barrel' && o.state === 'intact') || o.kind === 'bramble';

/** Carries out the option the AI chose (already standing on its square). */
export function beastAct(ctx: Ctx, e: Unit, o: BeastOption): void {
  const { s } = ctx, a = o.ability, rule = a.beast!;
  switch (rule.kind) {
    case 'zone': {
      lay(ctx, e, rule.mark, o.marks!, { lasts: rule.lasts, once: rule.once, ability: a.id });
      const threat = threatens({ kind: rule.mark } as Mark);
      pushLog(ctx, threat ? 'prepares' : 'beastUses', { unit: U(e), ability: A(a.id) }, threat ? 'danger' : 'info');
      return;
    }
    case 'aid':
      for (const x of [o.target!, ...(o.others ?? [])]) {
        lends(ctx, e, x, a.id);
        switch (rule.gift) {
          case 'ward': ward(ctx, x, rule.worth === 2 && holds(s, e, 'half') ? 1 : rule.worth ?? 1); if (e.defId === 'lantern_mother') note(s, x, 'lantern', 1); break;
          case 'haste': hasten(x); break;
          case 'mend': heal(ctx, e, x, 2); break;
          default: note(s, x, rule.gift, 1);
        }
        if (x.defId === 'echo_jar' && x.statuses.some((st) => NEGATIVE_STATUSES.includes(st.id)) && once(s, x, 'resonant')) { relieve(ctx, x); says(ctx, x, 'resonant_clay'); }
      }
      if (rule.charges) note(s, e, 'spentCharge', EVER);
      return;
    case 'self':
      says(ctx, e, a.id);
      if (rule.gift === 'ward') { ward(ctx, e); return; }
      note(s, e, rule.gift, 1);
      if (rule.gift === 'pegged') ward(ctx, e);
      if (rule.gift === 'plates') {
        const t = foes(s).sort((p, q) => chebyshev(p, e) - chebyshev(q, e))[0];
        const side = t ? FREE_DIRS.slice(0, 4).map(([dx, dy], i) => ({ i, v: (t.x - e.x) * dx + (t.y - e.y) * dy })).sort((p, q) => q.v - p.v)[0]!.i : 0;
        e.notes!['platesSide'] = side;
      }
      return;
    case 'dash': {
      const lane = rule.way === 'leap' ? [o.center!] : between(e, o.center!);
      if (rule.way === 'leap') note(s, e, 'leapt');
      says(ctx, e, a.id);
      walkPath(ctx, e, [{ x: e.x, y: e.y }, ...lane], rule.way === 'leap' ? 'leap' : 'walk');
      if (!e.dead && o.target && living(o.target) && chebyshev(e, o.target) <= 1) resolveAttack(ctx, e, o.target, ABILITIES[unitDef(e).basic]!);
      return;
    }
    case 'plunge': case 'recall': {
      if (rule.kind === 'recall') lift(ctx, (m) => m.by === e.id && m.kind === 'echo');
      says(ctx, e, a.id);
      walkPath(ctx, e, [{ x: e.x, y: e.y }, o.center!], rule.kind === 'recall' ? 'teleport' : 'leap');
      return;
    }
    case 'perch': lay(ctx, e, 'perch', o.marks!, { lasts: 2, ability: a.id }); says(ctx, e, a.id); return;
    case 'snort': lift(ctx, (m) => m.by === e.id && m.kind === 'harm'); says(ctx, e, a.id); sidestepTo(ctx, e, (c) => -nearest(s, c)); return;
    case 'breach': {
      const obj = Object.values(s.objects).find((x) => breakable(x) && same(x, o.center!));
      if (!obj) return;
      says(ctx, e, a.id);
      breakObject(ctx, obj, e);
      sidestepTo(ctx, e, (c) => -nearest(s, c));
      return;
    }
    case 'sluice': says(ctx, e, a.id); setSluice(ctx, !s.flags['drained'], e.id); return;
    case 'threat': e.prey = o.target!.id; note(s, e, 'prey', 1); pushLog(ctx, 'beastLends', { unit: U(e), ability: A(a.id), target: U(o.target!) }, 'danger'); return;
  }
}
function between(from: Cell, to: Cell): Cell[] {
  const n = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)), dx = Math.sign(to.x - from.x), dy = Math.sign(to.y - from.y);
  return Array.from({ length: n }, (_, k) => ({ x: from.x + dx * (k + 1), y: from.y + dy * (k + 1) }));
}

/** The Cartographer's one exchange with a mark of his own, when he is hemmed in. True when he used his action on it. */
export function burntPlan(ctx: Ctx, e: Unit): boolean {
  const { s, map } = ctx;
  if (e.defId !== 'blind_cartographer' || !holds(s, e, 'plan') || nearest(s, e) > 1) return false;
  const spots = s.marks?.filter((m) => m.by === e.id && m.kind === 'mud').flatMap((m) => m.cells.map((c) => ({ m, c }))) ?? [];
  const best = spots.filter(({ c }) => !unitAt(s, c.x, c.y) && chebyshev(e, c) <= 3 && hasLineOfSight(s, map, e, c)).sort((p, q) => nearest(s, q.c) - nearest(s, p.c))[0];
  if (!best || nearest(s, best.c) <= 1) return false;
  delete e.notes!['plan'];
  wear(ctx, best.m, best.c);
  says(ctx, e, 'burnt_plan');
  walkPath(ctx, e, [{ x: e.x, y: e.y }, best.c], 'teleport');
  return true;
}
