/**
 * A rite its celebrant carries out with actions of its own sheet and pays for in health (EncounterDef.rite): offerings, the blood
 * they leave on the floor, what rises from it and the figures that take part of a blow meant for the celebrant. The mission clock
 * counts it (MapDef.clock, rule 'rite') and nothing else moves that clock. Everything is data; no map or monster is named here.
 */
import { UNIT_DEFS, type Attribute } from './content/units';
import { ABILITIES, type AbilityDef } from './content/abilities';
import type { Cell, DieType, GameState, Unit } from './types';
import { chebyshev, type GameMap } from './map';
import { hasLineOfSight } from './pathfinding';
import { countSymbols, rollDice, testChance } from './dice';
import { attributeOf, hasStatus, maxHpOf, staminaOf } from './stats';
import { type Ctx, advanceClock, attributeTest, dealDamage, enemies, heroes, isUnitVisible, living, pushLog, spawnAt, unitAt } from './engine';
import { type ConditionDef, fire, holds as met } from './encounter';
import { holds, lay, lift, markAt, markable, note, wear } from './beasts';
import { randomInt } from './rng';
import { ref } from './i18n';
import { nameFor } from './content/chapters';

export interface RiteDef {
  /** Who carries it out. Its sheet needs an ability with `special: 'offering'`, `'invocation'` or both. */
  by: string;
  /** Area it has to be said in. */
  area: string;
  /** Length of the rite with 2, 3 and 4 heroes; without it, the clock's own. */
  limit?: [number, number, number];
  /** The sure offering: health it costs and steps it moves the rite on. */
  minor: { cost: number; gain: number };
  /** The great one: these dice are thrown and every ♥ costs one health. It moves the rite on `gain` and, if the test is passed, one more for each ♥ paid. */
  major: { test: Attribute; dice: DieType[]; gain: number };
  /** The celebrant never pays below this health. */
  keeps: number;
  blood: {
    /** Squares each action stains, and more of them on the great one for every hero beyond the second. */
    minor: number; major: number; perHero: number;
    /** Stained squares there can be at once. */
    most: number;
    /** How near and how far from a hero that sees them. */
    near: [number, number];
    /** Fatigue of the hero who steps on one, which wipes it; with no Aliento left, health. */
    tire: number;
    /** Areas it never reaches. */
    spare: string[];
    /** What comes out of the squares nobody wiped, within its group. */
    rises: string;
    /** Whether the ones nothing came out of are still there next turn. */
    stays: boolean;
    /** What changes in all this for the blood of its own actions: the first whose conditions hold (a hard act, by party size). What the encounter stains (`stain`) is not eased. */
    mild?: ({ when?: ConditionDef[] } & Partial<Record<'minor' | 'major' | 'perHero' | 'most', number>> & { spare?: string[] })[];
  };
  /** Figures that, beside the celebrant, take up to `most` of a blow and never over half of it, once a round each. */
  shield?: { by: string; most: number };
}

export const riteOf = (map: GameMap): RiteDef | undefined => map.def.mission?.encounter?.rite;
/** The rite this figure celebrates. */
export const riteBy = (map: GameMap, u: Unit): RiteDef | undefined => { const r = riteOf(map); return r?.by === u.defId ? r : undefined; };
/** Phase of a rite by how far it has gone: low, middle, high and complete. Presentation and chronicle, no rule. */
export const ritePhase = (c: { progress: number; limit: number }): 0 | 1 | 2 | 3 => { const p = c.progress / c.limit; return p >= 1 ? 3 : p >= 0.75 ? 2 : p >= 0.375 ? 1 : 0; };

/** Health it can still pay. */
const purse = (r: RiteDef, e: Unit) => Math.max(0, e.hp - r.keeps);
const guards = (s: GameState, r: RiteDef, c: Cell) => (r.shield ? enemies(s).filter((x) => x.defId === r.shield!.by && !x.dead && x.awake && chebyshev(x, c) <= 1) : []);

// ---------------------------------------------------------------- the AI

/** What standing on a cell is worth to the celebrant: beside its guardians, away from the heroes. */
export function riteStance(s: GameState, r: RiteDef, c: Cell): number {
  const close = heroes(s).filter((h) => living(h) && chebyshev(h, c) <= 3);
  return 4 * Math.min(2, guards(s, r, c).length) - 2 * close.length - 3 * close.filter((h) => chebyshev(h, c) <= 1).length;
}

/** The legal ways to go on with the rite this turn, scored against its attacks (ai.ts). */
export function riteOptions<C extends Cell & { cost: number }>(ctx: Ctx, e: Unit, a: AbilityDef, cells: C[]): { score: number; cell: C; ability: AbilityDef; why: string }[] {
  const { s, map } = ctx, r = riteBy(map, e), c = s.clock;
  if (!r || !c || c.progress >= c.limit) return [];
  const great = a.special === 'invocation', pays = purse(r, e);
  if (pays < (great ? 1 : r.minor.cost)) return [];
  const hearts = great ? Math.min(pays, mean(r.major.dice)) : r.minor.cost;
  const gain = great ? r.major.gain + hearts * testChance(attributeOf(e, r.major.test), s) : r.minor.gain;
  const left = c.limit - c.progress, ends = left <= (great ? r.major.gain : r.minor.gain);
  // no blow is worth more than going on once it is three quarters full or has stood still for three rounds: two heroes who take turns to fall would hold it for ever
  const brims = ritePhase(c) === 2, still = s.round - (Number(s.flags['rite_at']) || s.round) >= 3;
  const score = 9 * Math.min(gain, left) + 12 * (c.progress / c.limit) + (ends ? 60 : brims || still ? 40 : 0) - hearts * (e.hp <= maxHpOf(e) * 0.4 ? 8 : 5);
  const why = `rito ${c.progress}/${c.limit}, +${gain.toFixed(1)} por ${hearts.toFixed(1)} de vida${ends ? ', lo cierra' : brims ? ', está a punto de rebosar' : still ? ', lleva tres rondas parado' : ''}`;
  return cells.filter((k) => map.areaAt(k.x, k.y, k.z) === r.area).map((k) => ({ score: score + riteStance(s, r, k) - 0.4 * k.cost, cell: k, ability: a, why }));
}
/** Mean ♥ of a pool. */
const mean = (dice: DieType[]) => dice.reduce((n, d) => n + ({ crimson: 1.5, amber: 5 / 6, ivory: 4 / 3 } as Partial<Record<DieType, number>>)[d]!, 0);

// ---------------------------------------------------------------- the rite

/** An offering or a great invocation: paid first, then the blood, then the rite goes on. The clock comes last because it may end the mission. */
export function celebrate(ctx: Ctx, e: Unit, a: AbilityDef): void {
  const { s, map } = ctx, r = riteBy(map, e);
  if (!r || !s.clock) return;
  s.flags['rite_at'] = s.round;
  const great = a.special === 'invocation', seen = isUnitVisible(s, map, e);
  const passed = great && attributeTest(ctx, e, r.major.test, !seen);
  const dice = great ? rollDice(s, r.major.dice) : undefined;
  const cost = Math.min(purse(r, e), dice ? countSymbols(dice).damage : r.minor.cost);
  const gain = great ? r.major.gain + (passed ? cost : 0) : r.minor.gain;
  ctx.events.push({ type: 'rite', unitId: e.id, abilityId: a.id, cost, gain, ...(dice ? { dice } : {}) });
  if (seen) pushLog(ctx, great ? 'riteGreat' : 'riteMinor', { unit: ref.unit(e), cost, n: gain }, 'danger');
  else pushLog(ctx, 'riteUnseen', {}, 'danger');
  if (cost) {
    const was = e.hp / maxHpOf(e);
    e.hp -= cost;
    ctx.events.push({ type: 'damage', targetId: e.id, amount: cost, hpAfter: e.hp, source: 'rite', killed: false, downed: false });
    fire(ctx, { type: 'hurt', defId: e.defId, from: was, to: e.hp / maxHpOf(e) });
  }
  if (s.phase !== 'enemies') return;
  const b = { ...r.blood, ...r.blood.mild?.find((m) => (m.when ?? []).every((c) => met(ctx, c))) };
  spill(ctx, e, b, great ? b.major + b.perHero * Math.max(0, heroes(s).length - 2) : b.minor, heroes(s).filter(living));
  advanceClock(ctx, gain);
}

/** Stains up to `n` squares in sight of the heroes: open floor nobody stands on, outside the areas it spares. */
function spill(ctx: Ctx, e: Unit, b: RiteDef['blood'], n: number, up: Unit[]): void {
  const { s, map } = ctx, open: Cell[] = [];
  const lain = (s.marks ?? []).filter((m) => m.kind === 'blood').reduce((k, m) => k + m.cells.length, 0);
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const c = { x, y }, area = map.areaAt(x, y), gap = Math.min(...up.map((h) => chebyshev(h, c)), 99);
    if (!area || !s.revealedAreas.includes(area) || b.spare.includes(area) || gap < b.near[0] || gap > b.near[1]) continue;
    if (!markable(ctx, c) || unitAt(s, x, y) || markAt(s, c, 'blood') || !up.some((h) => chebyshev(h, c) <= b.near[1] && hasLineOfSight(s, map, h, c))) continue;
    open.push(c);
  }
  const cells: Cell[] = [];
  while (cells.length < Math.min(n, b.most - lain) && open.length) cells.push(open.splice(randomInt(s, open.length), 1)[0]!);
  lay(ctx, e, 'blood', cells, { once: true, ability: UNIT_DEFS[e.defId]!.abilities.find((id) => ABILITIES[id]!.special === 'invocation') });
}
/** The encounter stains floor near someone (a seal that answers back). */
export function stain(ctx: Ctx, n: number, near: Unit[]): void {
  const r = riteOf(ctx.map), e = r && enemies(ctx.s).find((x) => x.defId === r.by && !x.dead);
  if (r && e && near.length) spill(ctx, e, r.blood, n, near);
}

/** A hero steps on stained floor: it takes its toll once and is gone. */
export function treadBlood(ctx: Ctx, u: Unit, c: Cell): void {
  const r = riteOf(ctx.map), m = r && u.side === 'hero' && !c.z ? markAt(ctx.s, c, 'blood') : undefined;
  if (!r || !m) return;
  wear(ctx, m, c);
  const tired = Math.max(0, Math.min(r.blood.tire, staminaOf(u) - u.fatigue));
  u.fatigue += tired;
  pushLog(ctx, 'bloodTrodden', { unit: ref.unit(u), n: r.blood.tire }, 'danger');
  if (tired < r.blood.tire) dealDamage(ctx, u, r.blood.tire - tired, 'blood', true);
}

/** Start of the Hollow's step: whatever was stained before this round and nobody wiped gives up its dead, as far as the group and the room go. */
export function raiseBlood(ctx: Ctx): void {
  const { s } = ctx, r = riteOf(ctx.map);
  if (!r || !s.marks) return;
  const ripe = s.marks.filter((m) => m.kind === 'blood' && m.until <= s.round);
  let n = 0;
  for (const m of ripe) for (const c of [...m.cells]) if (spawnAt(ctx, r.blood.rises, 1, [c], 'grave')) { wear(ctx, m, c); n++; }
  if (n) pushLog(ctx, 'bloodRises', { n, unit: ref.unit({ defId: r.blood.rises, name: nameFor(ctx.s, ctx.map.def, r.blood.rises) }) }, 'danger');
  if (r.blood.stays) for (const m of ripe) m.until = s.round + 1;
  else lift(ctx, (m) => ripe.includes(m));
}

// ---------------------------------------------------------------- the shared blow

/** Who takes part of this blow and how much. Nothing is lost or added: what the guardian takes, the celebrant does not. */
export function shareOf(ctx: Ctx, target: Unit, from: Unit, raw: number): { guard: Unit; n: number } | undefined {
  const { s } = ctx, r = riteBy(ctx.map, target);
  if (!r?.shield || from.side !== 'hero' || raw < 2) return undefined;
  const guard = guards(s, r, target).filter((x) => !hasStatus(x, 'stunned') && !holds(s, x, 'shared')).sort((a, b) => b.hp - a.hp || a.id.localeCompare(b.id))[0];
  return guard && { guard, n: Math.min(r.shield.most, Math.floor(raw / 2), guard.hp) };
}
/** The guardian's part. It goes straight to its health, so it can never be shared again. */
export function takeShare(ctx: Ctx, target: Unit, { guard, n }: { guard: Unit; n: number }): void {
  note(ctx.s, guard, 'shared');
  ctx.events.push({ type: 'link', unitId: guard.id, targetId: target.id, amount: n });
  pushLog(ctx, 'blowShared', { unit: ref.unit(guard), n, target: ref.unit(target) }, 'combat');
  dealDamage(ctx, guard, n, target.id, true);
}
