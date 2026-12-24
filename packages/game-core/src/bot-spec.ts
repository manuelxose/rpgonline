/** When the party bot plays the cards of the specializations that are not plain attacks. One rule each: a target if now is a good moment. */
import type { Cell, GameState, Unit } from './types';
import { ABILITIES } from './content/abilities';
import { chebyshev, getMap, isWalkable, kindAt } from './map';
import { hasLineOfSight } from './pathfinding';
import { knows, zoneCells } from './specialization';
import { areaCells, heroes, living, unitAt } from './engine';
import { NEGATIVE_STATUSES, abilitiesOf, fatigueCostOf, hasStatus, isAttack, maxHpOf, staminaOf } from './stats';

type Aim = { unitId?: string; cell?: Cell };
interface Look { s: GameState; me: Unit; foes: Unit[]; mates: Unit[]; free: (from: Cell, r: number) => Cell[]; near: (c: Cell, r: number, who: Unit[]) => Unit[]; swung: boolean; aiming: boolean }
const NOW: Aim = {};
const hurt = (u: Unit) => u.hp / maxHpOf(u);
const best = <T>(list: T[], score: (x: T) => number): T | undefined => [...list].sort((a, b) => score(b) - score(a))[0];
const zone = (l: Look, kind: string) => l.s.zones?.filter((z) => z.by === l.me.id && z.kind === kind) ?? [];
const pressed = (l: Look, r = 2) => l.mates.filter((h) => l.near(h, r, l.foes).length);

// the support cards of the older decks: healing first, a shield only when there is nothing left to strike
const mend = (r: number) => (l: Look): Aim | undefined => { const a = best(heroes(l.s).filter((h) => !h.dead && !h.hidden && chebyshev(h, l.me) <= r && (h.downed || hurt(h) <= 0.5)), (h) => (h.downed ? 1 : -hurt(h))); return a && { unitId: a.id }; };
const ward = (r: number) => (l: Look): Aim | undefined => { const a = !l.aiming && best(l.near(l.me, r, pressed(l)).filter((h) => hurt(h) <= 0.6 && !hasStatus(h, 'shielded')), (h) => -hurt(h)); return a ? { unitId: a.id } : undefined; };
const hunker = (l: Look): Aim | undefined => (!l.aiming && !hasStatus(l.me, 'shielded') && l.near(l.me, 2, l.foes).length ? NOW : undefined);

export const PLAYS: Record<string, (l: Look) => Aim | undefined> = {
  steel_step: (l) => { const c = best(l.free(l.me, 1).filter((x) => l.near(x, 1, l.foes).length), (x) => -l.near(x, 1, l.foes).length); return c && { cell: c }; },
  breach_dance: (l) => (l.aiming && l.near(l.me, 2, l.foes).length > 1 ? NOW : undefined),
  guard_formation: (l) => { const a = best(l.near(l.me, 1, pressed(l)), (h) => -hurt(h)); return a && { unitId: a.id }; },
  walking_wall: (l) => (l.swung && l.near(l.me, 1, l.mates).length && l.near(l.me, 3, l.foes).length ? NOW : undefined),
  savage_pulse: (l) => (l.aiming && !hasStatus(l.me, 'shielded') && hurt(l.me) > 0.4 && l.near(l.me, 1, l.foes).length ? NOW : undefined),
  trace_seal: (l) => { const c = zone(l, 'seal').length < (knows(l.me, 'convergence') ? 2 : 1) && l.me.ap > 1 && best(l.free(l.me, 1).filter((x) => l.foes.some((f) => chebyshev(f, x) <= 6 && hasLineOfSight(l.s, getMap(l.s.mapId), x, f))), (x) => -l.near(x, 1, l.foes).length); return c ? { cell: c } : undefined; },
  convergence: (l) => { const z = l.swung && zone(l, 'seal').find((x) => l.near(x, 1, [l.me, ...l.mates]).length > 1); return z ? { cell: cellOf(z) } : undefined; },
  soot_servant: (l) => beside(l, 3),
  veil_of_remains: (l) => { const a = best([l.me, ...l.mates].filter((h) => hurt(h) <= 0.6 && l.near(h, 2, l.foes).length), (h) => -hurt(h)); return a && { cell: cellOf(a) }; },
  ember_pact: (l) => (l.aiming ? { unitId: l.me.id } : undefined),
  anchor_point: (l) => (zone(l, 'anchor').length ? undefined : beside(l, 4)),
  space_fold: (l) => { const z = zone(l, 'anchor')[0]!; return hurt(l.me) <= 0.5 && l.near(l.me, 1, l.foes).length > l.near(z, 1, l.foes).length ? NOW : undefined; },
  impossible_chamber: (l) => (l.swung && l.near(zone(l, 'anchor')[0]!, 2, l.foes).length > 1 ? NOW : undefined),
  high_post: (l) => (l.aiming && !l.me.stance ? NOW : undefined),
  terrain_mastery: (l) => { const f = l.swung && best(l.foes, (x) => l.near(x, 2, l.foes).length); return f && l.near(f, 2, l.foes).length > 1 ? { cell: cellOf(f) } : undefined; },
  veiled_trail: (l) => (l.near(l.me, 1, [l.me, ...l.mates]).some((h) => h.loud !== l.s.round && hurt(h) <= 0.6) && !l.near(l.me, 2, l.foes).length && l.foes.length ? NOW : undefined),
  veil_slip: (l) => { const map = getMap(l.s.mapId), c = hurt(l.me) <= 0.5 && best(zone(l, 'gloom').flatMap((z) => zoneCells(l.s, map, z)).filter((x) => chebyshev(x, l.me) <= 6 && isWalkable(l.s, map, x.x, x.y, x.z) && !unitAt(l.s, x.x, x.y, x.z ?? 0)), (x) => -l.near(x, 1, l.foes).length); return c && l.near(c, 1, l.foes).length < l.near(l.me, 1, l.foes).length ? { cell: cellOf(c) } : undefined; },
  tactical_eclipse: (l) => (l.swung && l.near(l.me, 2, l.mates).length && l.foes.length > 1 ? { cell: cellOf(l.me) } : undefined),
  step_trap: (l) => { const f = best(l.foes.filter((x) => chebyshev(x, l.me) > 1), (x) => -chebyshev(x, l.me)); const c = !zone(l, 'snare').length && f && best(l.free(l.me, 2), (x) => -chebyshev(x, f)); return c ? { cell: c } : undefined; },
  calculated_haul: (l) => { const a = l.near(l.me, 3, l.mates).find((h) => h.fatigue > 1 || NEGATIVE_STATUSES.some((x) => hasStatus(h, x))); return a && { unitId: a.id }; },
  ember_signal: (l) => { const a = !l.me.bond && best(pressed(l, 3), (h) => -hurt(h)); return a ? { unitId: a.id } : undefined; },
  memory_circle: (l) => { const a = l.s.units[l.me.bond?.to ?? '']; return a && l.near(a, 1, [l.me, ...l.mates]).reduce((n, h) => n + Math.min(4, maxHpOf(h) - h.hp), 0) > 3 ? NOW : undefined; },
  shelter_light: (l) => { const a = best([l.me, ...pressed(l)].filter((h) => hurt(h) <= 0.5 || (l.swung && h !== l.me && !hasStatus(h, 'shielded'))), (h) => -hurt(h)); return a && { unitId: a.id }; },
  moving_sanctuary: (l) => (l.near(l.me, 1, [l.me, ...l.mates]).filter((h) => hurt(h) < 0.8).length > 1 ? NOW : undefined),
  mending_prayer: mend(4), living_water: mend(3),
  divine_shield: ward(4), radiant_ward: ward(4), interception: ward(3),
  last_bastion: hunker, protective_stance: hunker, scale_skin: hunker, storm_skin: hunker,
  challenge: (l) => (!l.aiming && hurt(l.me) > 0.5 && l.near(l.me, 3, pressed(l, 1)).length ? NOW : undefined),
  purification: (l) => (l.near(l.me, 2, [l.me, ...l.mates]).filter((h) => NEGATIVE_STATUSES.some((x) => hasStatus(h, x))).length > 1 ? NOW : undefined),
  blessing: (l) => { const a = !l.aiming && best(l.near(l.me, 4, pressed(l)).filter((h) => !h.activated && !hasStatus(h, 'blessed')), (h) => hurt(h)); return a ? { unitId: a.id } : undefined; },
  marching_beat: (l) => (!zone(l, 'motif').length && l.near(l.me, 2, l.mates).length > 0 ? NOW : undefined),
  ember_chorus: (l) => (l.swung && l.near(l.me, 3, [l.me, ...l.mates]).filter((h) => h.fatigue > 0).length > 1 ? NOW : undefined),
};
const cellOf = (c: Cell): Cell => (c.z ? { x: c.x, y: c.y, z: c.z } : { x: c.x, y: c.y });
/** A free cell beside as many monsters as possible, within the hero's reach. */
function beside(l: Look, r: number): Aim | undefined {
  const c = best(l.foes.filter((f) => chebyshev(f, l.me) <= r + 1).flatMap((f) => l.free(f, 1)).filter((x) => chebyshev(x, l.me) <= r && hasLineOfSight(l.s, getMap(l.s.mapId), l.me, x)), (x) => l.near(x, 1, l.foes).length);
  return c && { cell: c };
}

export function specPlan(s: GameState, me: Unit, foes: Unit[], can: (id: string, t: Aim) => boolean): { id: string; target: Aim } | null {
  const map = getMap(s.mapId);
  const attacks = abilitiesOf(me).filter((id) => isAttack(ABILITIES[id]!));
  const l: Look = {
    s, me, foes, mates: heroes(s).filter((h) => h !== me && living(h)),
    near: (c, r, who) => who.filter((u) => u !== c && chebyshev(u, c) <= r),
    free: (from, r) => areaCells(map, from, r).map((c) => (from.z ? { ...c, z: from.z } : c)).filter((c) => isWalkable(s, map, c.x, c.y, c.z) && !unitAt(s, c.x, c.y, c.z ?? 0) && !['pit', 'lava', 'water', 'stepstone'].includes(kindAt(s, map, c.x, c.y))),
    swung: me.usedThisActivation.some((id) => ABILITIES[id] && isAttack(ABILITIES[id]!)),
    aiming: me.ap > 0 && attacks.some((id) => foes.some((f) => can(id, { unitId: f.id }))),
  };
  // `near` leaves out the figure it is asked about; the hero itself counts where the list names it
  const self = l.near;
  l.near = (c, r, who) => (who[0] === me && c === me ? [me, ...self(c, r, who)] : self(c, r, who));
  for (const id of abilitiesOf(me)) {
    const a = ABILITIES[id]!, play = PLAYS[id];
    // keeps a point of Aliento for a reaction
    if (!play || me.fatigue + fatigueCostOf(me, a) > staminaOf(me) - 1 || !can(id, a.targeting === 'self' ? NOW : play(l) ?? NOW)) continue;
    const target = play(l);
    if (target) return { id, target };
  }
  return null;
}
