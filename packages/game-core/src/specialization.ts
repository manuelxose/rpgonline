/**
 * What the cards of the specializations do (REGLAMENTO §19, docs/especializaciones). The engine calls in at fixed points of a
 * turn or an attack; everything here is deterministic and lives in the state. A reaction answers on its own when it helps,
 * once per round, pays its fatigue then, and never sets off another one (`Ctx.answering`).
 */
import type { Cell, GameState, HeroProgress, Unit, Zone } from './types';
import { ABILITIES, type AbilityDef } from './content/abilities';
import { ITEMS, gearOf, handsClash, slotFor, wear } from './content/items';
import { CLASSES, LEGACY_CLASSES, SPEC_OF, classesOf } from './content/classes';
import type { HeroId } from './content/units';
import { ZONES } from './content/zones';
import { ELEVATION_RULES, chebyshev, isWalkable, kindAt, objectAt, type GameMap } from './map';
import { computeReach, hasLineOfSight, pathFromReach } from './pathfinding';
import { abilitiesOf, abilityRange, fatigueCostOf, hasStatus, isBoss, maxHpOf, staminaOf, unitDef } from './stats';
import {
  type Ctx, RuleError, addStatus, areaCells, bossFell, dealDamage, enemies, heal, heroes, isUnitVisible, living, pushLog, removeStatus, shove, unitAt, walkPath,
} from './engine';
import { gearBonus, gearRange, spendGear } from './gear';
import { coverOf } from './gifts';
import { ref, type MsgKey } from './i18n';

const fail = (key: MsgKey): never => { throw new RuleError({ key }); };
const U = (u: Unit) => ref.unit(u);
const at = (c: Cell): Cell => (c.z ? { x: c.x, y: c.y, z: c.z } : { x: c.x, y: c.y });

/** Does this hero hold the card now? Off the board or out of the class, it does not. */
export const knows = (u: Unit, id: string): boolean => u.side === 'hero' && abilitiesOf(u).includes(id);
export const vestigesOf = (u: Unit): number => (knows(u, 'gather_vestiges') ? u.vestiges ?? 1 : 0);
const VESTIGES = 2;

// ====================================================================== zones

/** Where a zone is: its cell, or its owner when it follows. */
export function zoneAt(s: GameState, z: Zone): Cell {
  const by = s.units[z.by];
  return ZONES[z.kind].follows && by ? at(by) : at(z);
}
/** On the same surface, not across a cliff edge taller than a blade reaches, and not through a wall or a closed door. */
export function inZone(s: GameState, map: GameMap, z: Zone, c: Cell): boolean {
  const o = zoneAt(s, z);
  return chebyshev(o, c) <= z.radius && (o.z ?? 0) === (c.z ?? 0)
    && Math.abs(map.surfaceLevel(o.x, o.y, o.z) - map.surfaceLevel(c.x, c.y, c.z)) <= ELEVATION_RULES.meleeLevels
    && hasLineOfSight({ ...s, units: {} }, map, o, c); // figures do not cut a mark, walls do
}
export const zoneCells = (s: GameState, map: GameMap, z: Zone): Cell[] =>
  areaCells(map, zoneAt(s, z), z.radius).map((c) => ({ ...c, ...(zoneAt(s, z).z ? { z: zoneAt(s, z).z } : {}) })).filter((c) => isWalkable(s, map, c.x, c.y, c.z) && inZone(s, map, z, c));
const zonesOf = (s: GameState, by: string, kind: Zone['kind']) => (s.zones ?? []).filter((z) => z.by === by && z.kind === kind);
const zonesHere = (s: GameState, map: GameMap, c: Cell) => (s.zones ?? []).filter((z) => inZone(s, map, z, c));
/** Movement a monster pays on top of the ground's for each cell of a zone that hinders it; zones do not add up. */
export function zoneDrag(s: GameState, map: GameMap, mover: Unit): ((c: Cell) => number) | undefined {
  const slow = mover.side === 'enemy' && !unitDef(mover).flying ? s.zones?.filter((z) => ZONES[z.kind].drag) : undefined;
  return slow?.length ? (c) => Math.max(0, ...slow.map((z) => (inZone(s, map, z, c) ? ZONES[z.kind].drag! : 0))) : undefined;
}

function place(ctx: Ctx, hero: Unit, a: AbilityDef, c: Cell): Zone {
  const { s } = ctx, d = a.zone!;
  const mine = zonesOf(s, hero.id, d.kind);
  const gone = new Set(mine.slice(0, Math.max(0, mine.length - d.max + 1)).map((z) => z.id));
  const z: Zone = { id: `z${s.revision}_${s.zones?.length ?? 0}_${hero.id}`, kind: d.kind, by: hero.id, ...at(c), radius: d.radius, until: s.round + d.rounds - 1 };
  s.zones = [...(s.zones ?? []).filter((x) => !gone.has(x.id)), z];
  ctx.events.push({ type: 'zones' });
  return z;
}
function dropZones(ctx: Ctx, gone: (z: Zone) => boolean): void {
  const left = (ctx.s.zones ?? []).filter((z) => !gone(z));
  if (left.length === (ctx.s.zones?.length ?? 0)) return;
  if (left.length) ctx.s.zones = left; else delete ctx.s.zones;
  ctx.events.push({ type: 'zones' });
}

/** In a penumbra and quiet this round: monsters farther than 2 cells cannot choose it. */
export const veiled = (s: GameState, map: GameMap, u: Unit): boolean =>
  u.side === 'hero' && !!s.zones && u.loud !== s.round && s.zones.some((z) => z.kind === 'gloom' && inZone(s, map, z, u));

/** Of these figures, the ones this monster may choose. */
export const noticed = (s: GameState, map: GameMap, e: Unit, list: Unit[]): Unit[] => list.filter((t) => chebyshev(e, t) <= 2 || !veiled(s, map, t));

// ====================================================================== small gains

export const boost = (ctx: Ctx, u: Unit, damage: number) => {
  if (u.edge && u.edge.damage > damage) return; // the best one stays: they never add up
  u.edge = { damage, until: ctx.s.round + 1 };
};
export const brace = (ctx: Ctx, u: Unit, value: number) => { u.guard = { value: Math.max(value, u.guard?.value ?? 0), until: ctx.s.round + 1 }; };
/** Movement now, or for its next turn when it is not playing. Kept movement does not pile up. */
export const stride = (ctx: Ctx, u: Unit, n: number) => {
  if (ctx.s.activeHeroId === u.id && !u.activated) u.move += n; else u.saved = Math.max(u.saved ?? 0, n);
};
const once = (u: Unit, id: string): boolean => (u.reacted?.includes(id) ? false : ((u.reacted ??= []).push(id), true));

function answers(ctx: Ctx, u: Unit, id: string, target?: Unit): void {
  ctx.events.push({ type: 'answer', unitId: u.id, abilityId: id, targetId: target?.id });
  pushLog(ctx, target && target !== u ? 'answersOn' : 'answers', { unit: U(u), ability: ref.ability(id), ...(target ? { target: U(target) } : {}) }, 'info');
}
/** Can this reaction answer now? Known, not kept back, not spent this round, and there is Aliento for it. */
export const ready = (u: Unit, id: string): boolean => living(u) && knows(u, id) && !u.held?.includes(id) && !u.reacted?.includes(id)
  && u.fatigue + fatigueCostOf(u, ABILITIES[id]!) <= staminaOf(u);
function react(ctx: Ctx, u: Unit, id: string, target: Unit | undefined, effect: () => void): void {
  once(u, id);
  u.fatigue += fatigueCostOf(u, ABILITIES[id]!);
  answers(ctx, u, id, target);
  ctx.answering = true;
  try { effect(); } finally { delete ctx.answering; }
}

export function hold(ctx: Ctx, hero: Unit, id: string, on: boolean): void {
  if (ABILITIES[id]?.kind !== 'reaction' || !knows(hero, id)) fail('unknownToHero');
  hero.held = (hero.held ?? []).filter((x) => x !== id);
  if (on) hero.held.push(id);
  if (!hero.held.length) delete hero.held;
}

// ====================================================================== playing a card

/** Why a card cannot be played right now besides its costs, or undefined. */
export function unmet(s: GameState, map: GameMap, hero: Unit, a: AbilityDef): MsgKey | undefined {
  if (a.kind) return a.kind === 'passive' ? 'cardPassive' : 'cardReaction';
  const own = (k: Zone['kind']) => zonesOf(s, hero.id, k);
  switch (a.needs) {
    case 'moved': return !hero.usedThisActivation.includes('moved') ? 'needMoved' : struck(hero) ? 'needBeforeAttack' : undefined;
    case 'still': return hero.usedThisActivation.includes('moved') ? 'needStill' : undefined;
    case 'fury': return hero.stance === 'fury' ? undefined : 'needFury';
    case 'unspent': return hero.reacted?.includes('last_gasp_flash') ? 'needRoundBreath' : undefined;
    case 'seals': return own('seal').length >= 2 ? undefined : 'needSeals';
    case 'anchor': return own('anchor').length ? undefined : 'needAnchor';
    case 'servant': return own('servant').length ? undefined : 'needServant';
    case 'vestige': return vestigesOf(hero) ? undefined : 'needVestige';
    case 'gloom': return own('gloom').some((z) => inZone(s, map, z, hero)) ? undefined : 'needGloom';
    case 'bond': return bondOf(s, hero) ? undefined : 'needBond';
    case 'motif': return own('motif').length ? undefined : 'needMotif';
  }
  return undefined;
}
const struck = (u: Unit) => u.usedThisActivation.some((id) => ABILITIES[id] && ABILITIES[id]!.style !== 'support' && !!ABILITIES[id]!.dice?.length);
const bondOf = (s: GameState, by: Unit): Unit | undefined => { const u = by.bond && s.units[by.bond.to]; return u && living(u) ? u : undefined; };

/** The target half for these cards, thrown as a RuleError. Range, sight and explored ground were checked before. */
export function validateSpecTarget(s: GameState, map: GameMap, hero: Unit, a: AbilityDef, c: Cell | undefined): void {
  const vacant = (x: Cell) => isWalkable(s, map, x.x, x.y, x.z) && !unitAt(s, x.x, x.y, x.z ?? 0);
  switch (a.special) {
    case 'zone': case 'eclipse':
      if (a.targeting !== 'cell') return;
      if (!isWalkable(s, map, c!.x, c!.y, c!.z)) fail('cellMustBeFree');
      // what stands on one cell needs it empty; what covers ground, or a veil over someone, does not
      if ((a.zone!.radius === 0 || a.zone!.kind === 'servant' || a.zone!.kind === 'anchor') && a.zone!.kind !== 'ash_veil' && !vacant(c!)) fail('cellMustBeFree');
      if (!vacant(c!) && unitAt(s, c!.x, c!.y, c!.z ?? 0)?.side === 'enemy' && a.zone!.kind === 'ash_veil') fail('cellMustBeFree');
      return;
    case 'steel_step': {
      const z = hero.z ?? 0;
      if (!vacant(c!) || (c!.z ?? 0) !== z || !map.canClimb(hero.x, hero.y, c!.x, c!.y, z, z) || kindAt(s, map, c!.x, c!.y) === 'pit') fail('cellMustBeFree');
      if (hasStatus(hero, 'immobilized')) fail('needFreeLegs');
      return;
    }
    case 'veil_slip':
      if (!vacant(c!) || !(s.zones ?? []).some((z) => z.kind === 'gloom' && inZone(s, map, z, c!))) fail('needGloomCell');
      return;
    case 'convergence':
      if (!zonesOf(s, hero.id, 'seal').some((z) => z.x === c!.x && z.y === c!.y && (z.z ?? 0) === (c!.z ?? 0))) fail('needSealCell');
      return;
    case 'space_fold': {
      const z = zonesOf(s, hero.id, 'anchor')[0]!, on = unitAt(s, z.x, z.y, z.z ?? 0);
      if (!isWalkable(s, map, z.x, z.y, z.z) || (on && on.side !== 'hero') || on === hero) fail('cellMustBeFree');
      return;
    }
  }
}

/** Plays a card of a specialization once paid for. False: not one of these, or it goes on as a plain attack. */
export function castSpec(ctx: Ctx, hero: Unit, a: AbilityDef, target: Unit | undefined, cell: Cell | undefined): boolean {
  const { s, map } = ctx;
  const told = (on?: Unit) => pushLog(ctx, on && on !== hero ? 'usesAbilityOn' : 'usesAbility', { hero: U(hero), ability: ref.ability(a.id), ...(on ? { target: U(on) } : {}) }, 'info');
  const inside = (z: Zone) => heroes(s).filter((h) => living(h) && inZone(s, map, z, h));
  switch (a.special) {
    case 'zone': {
      if (a.needs === 'vestige') hero.vestiges = vestigesOf(hero) - 1;
      const z = place(ctx, hero, a, a.targeting === 'cell' ? cell! : hero); // a client may send a cell with any card
      if (z.kind === 'wall') for (const h of inside(z)) brace(ctx, h, 1);
      told();
      return true;
    }
    case 'eclipse':
      for (const h of inside(place(ctx, hero, a, cell!))) stride(ctx, h, 2);
      told();
      return true;
    case 'steel_step':
      told();
      walkPath(ctx, hero, [at(hero), at(cell!)], 'walk');
      if (living(hero)) boost(ctx, hero, 1);
      return true;
    case 'stance':
      if (a.stance === 'fury') removeStatus(ctx, hero, 'shielded');
      hero.stance = a.stance;
      if (a.stance === 'dance') hero.danced = [];
      told();
      return true;
    case 'guard_formation':
      brace(ctx, target!, 2);
      brace(ctx, hero, 1);
      told(target);
      return true;
    case 'last_gasp': // the wide blow itself is a plain weapon attack; `spent` ends the state after it
      (hero.reacted ??= []).push(a.id);
      return false;
    case 'convergence': {
      const here = zonesOf(s, hero.id, 'seal').find((z) => z.x === cell!.x && z.y === cell!.y)!, other = zonesOf(s, hero.id, 'seal').find((z) => z !== here)!;
      dropZones(ctx, (z) => z === here || z === other);
      place(ctx, hero, a, here);
      told();
      return true;
    }
    case 'ember_pact':
      dropZones(ctx, (z) => z.by === hero.id && z.kind === 'servant');
      boost(ctx, target!, 3);
      brace(ctx, target!, 2);
      told(target);
      return true;
    case 'space_fold': {
      const z = zonesOf(s, hero.id, 'anchor')[0]!, on = unitAt(s, z.x, z.y, z.z ?? 0), from = at(hero), to = at(z);
      dropZones(ctx, (x) => x === z);
      told(on);
      hero.usedThisActivation.push('moved');
      if (on) walkPath(ctx, on, [to, from], 'teleport');
      walkPath(ctx, hero, [from, to], 'teleport');
      return true;
    }
    case 'chamber': {
      const z = zonesOf(s, hero.id, 'anchor')[0]!;
      dropZones(ctx, (x) => x === z);
      place(ctx, hero, a, z);
      told();
      return true;
    }
    case 'veil_slip':
      told();
      hero.usedThisActivation.push('moved');
      walkPath(ctx, hero, [at(hero), at(cell!)], 'teleport');
      return true;
    case 'haul': {
      const bad = (['stunned', 'immobilized', 'burning', 'poisoned', 'weakened'] as const).find((x) => hasStatus(target!, x));
      if (bad) removeStatus(ctx, target!, bad);
      else if (target!.fatigue > 0) target!.fatigue = Math.max(0, target!.fatigue - 2);
      else boost(ctx, target!, 2);
      told(target);
      return true;
    }
    case 'bond':
      hero.bond = { to: target!.id, until: s.round + 1 };
      told(target);
      return true;
    case 'memory_circle': {
      const z = place(ctx, hero, a, bondOf(s, hero)!);
      delete hero.bond;
      told();
      for (const h of inside(z)) if (h.hp < maxHpOf(h)) heal(ctx, hero, h, 2);
      return true;
    }
    case 'shelter':
      addStatus(ctx, target!, 'shielded', a.applies!.rounds, a.applies!.value);
      if (target!.hp <= maxHpOf(target!) / 2) heal(ctx, hero, target!, 3);
      told(target);
      return true;
    case 'chorus':
      dropZones(ctx, (z) => z.by === hero.id && z.kind === 'motif');
      for (const h of heroes(s)) if (living(h) && chebyshev(h, hero) <= a.radius!) { h.fatigue = Math.max(0, h.fatigue - 1); stride(ctx, h, 2); boost(ctx, h, 1); }
      told();
      return true;
  }
  return false;
}

/** After any card a hero has played: whose Shielded it is, Vigil, and the end of a spent state. */
export function afterCard(ctx: Ctx, hero: Unit, a: AbilityDef, target: Unit | undefined): void {
  if (target?.side === 'hero' && a.style === 'support' && living(hero)) {
    if (a.applies?.status === 'shielded') target.wardBy = hero.id;
    if (target !== hero && knows(hero, 'vigil') && once(hero, 'vigil')) { brace(ctx, hero, 1); answers(ctx, hero, 'vigil'); }
  }
  if (a.special === 'last_gasp') delete hero.stance;
}

// ====================================================================== turns and rounds

/** A hero's turn has just begun and its states have bitten. */
export function specTurnStart(ctx: Ctx, hero: Unit): void {
  const { s, map } = ctx;
  if (hero.stance !== 'perch') delete hero.stance;
  delete hero.danced;
  let move = hero.saved ?? 0;
  delete hero.saved;
  for (const z of s.zones ?? []) {
    const d = ZONES[z.kind].start;
    if (!d || !inZone(s, map, z, hero) || (d.first ? z.used?.length : z.used?.includes(hero.id))) continue;
    const by = s.units[z.by]!, beside = enemies(s).some((e) => !e.dead && e.awake && chebyshev(e, hero) <= 1);
    // each zone gives one thing: what the hero lacks (a wall guards whoever is pressed and lets the others through)
    if (z.kind === 'wall' ? beside : !!d.shield && hero.hp >= maxHpOf(hero)) { addStatus(ctx, hero, 'shielded', 1, d.shield); hero.wardBy = by.id; }
    else if (d.heal) { if (hero.hp >= maxHpOf(hero)) continue; heal(ctx, by, hero, d.heal); }
    else {
      move += d.move!;
      if (d.mend && hero.hp < maxHpOf(hero)) heal(ctx, by, hero, d.mend);
      if (z.kind === 'motif' && by !== hero && !z.used?.some((id) => id !== by.id) && knows(by, 'motif_answer')) { boost(ctx, hero, 1); answers(ctx, by, 'motif_answer', hero); }
    }
    (z.used ??= []).push(hero.id);
  }
  hero.move += move;
  hero.gift = hero.move;
  if (knows(hero, 'roll_call')) {
    const hurt = heroes(s).find((h) => h !== hero && !h.dead && !h.hidden && chebyshev(h, hero) <= 3 && (h.downed || h.hp <= maxHpOf(h) / 2));
    if (hurt) { brace(ctx, hero, 2); brace(ctx, hurt, 2); answers(ctx, hero, 'roll_call', hurt); }
  }
}

/** A hero ends its turn on its feet. */
export function specTurnEnd(ctx: Ctx, hero: Unit): void {
  const { s } = ctx;
  if (knows(hero, 'hardened_hide') && struck(hero) && enemies(s).some((e) => !e.dead && e.awake && chebyshev(e, hero) <= 1)) { brace(ctx, hero, 2); answers(ctx, hero, 'hardened_hide'); }
  if (hero.stance === 'dance') delete hero.stance; // the pulse stays: it keeps Shielded away until the next turn
  delete hero.danced;
  delete hero.gift;
  for (const z of s.zones ?? []) if (z.kind === 'anchor' && !z.used?.length && chebyshev(z, hero) <= 1 && (z.z ?? 0) === (hero.z ?? 0) && knows(s.units[z.by]!, 'position_echo')) {
    (z.used ??= []).push(hero.id);
    hero.saved = Math.max(hero.saved ?? 0, 2);
    answers(ctx, s.units[z.by]!, 'position_echo', hero);
  }
  for (const z of zonesOf(s, hero.id, 'servant')) marchServant(ctx, z);
}

/** The servant (§18, a familiar that is no figure) glides up to 3 cells towards the nearest monster in sight of the party. */
function marchServant(ctx: Ctx, z: Zone): void {
  const { s, map } = ctx;
  const seen = enemies(s).filter((e) => !e.dead && e.awake && isUnitVisible(s, map, e)).sort((a, b) => chebyshev(a, z) - chebyshev(b, z))[0];
  if (!seen || chebyshev(seen, z) <= 1) return;
  const ghost = { ...s.units[z.by]!, id: z.id, x: z.x, y: z.y, z: z.z, tail: undefined };
  const reach = computeReach(s, map, ghost, 3);
  let best: Cell | undefined, gap = chebyshev(seen, z);
  for (const c of areaCells(map, z, 3)) for (const zz of map.surfaces(c.x, c.y)) {
    const to = zz ? { ...c, z: zz } : c;
    if (chebyshev(seen, to) < gap && pathFromReach(map, reach, to) && !unitAt(s, to.x, to.y, zz)) { best = to; gap = chebyshev(seen, to); }
  }
  if (!best) return;
  z.x = best.x; z.y = best.y;
  if (best.z) z.z = best.z; else delete z.z;
  ctx.events.push({ type: 'zones' });
}

/** End of the round: what lasted this long is over, and every passive and reaction is fresh again. */
export function specRoundEnd(ctx: Ctx): void {
  const { s } = ctx;
  dropZones(ctx, (z) => z.until <= s.round);
  for (const z of s.zones ?? []) delete z.used;
  for (const u of Object.values(s.units)) {
    if (u.edge && u.edge.until <= s.round) delete u.edge;
    if (u.angle && u.angle.until <= s.round) delete u.angle;
    if (u.guard && u.guard.until <= s.round) delete u.guard;
  }
  for (const u of heroes(s)) {
    delete u.reacted;
    if (u.bond && u.bond.until <= s.round) delete u.bond;
  }
}

/** Everything temporary goes: a new section, or a hero on the ground. */
export function clearSpec(u: Unit): void {
  for (const k of ['edge', 'angle', 'guard', 'saved', 'gift', 'stance', 'danced', 'bond', 'wardBy', 'reacted', 'lastCard', 'loud', 'vestiges'] as const) delete u[k];
}
export function heroFell(ctx: Ctx, u: Unit): void {
  const { vestiges, reacted } = u;
  clearSpec(u);
  if (vestiges !== undefined) u.vestiges = vestiges;
  if (reacted) u.reacted = reacted;
  dropZones(ctx, (z) => z.by === u.id);
  for (const h of heroes(ctx.s)) if (h.bond?.to === u.id) delete h.bond;
}
export function enemyFell(ctx: Ctx, e: Unit): void {
  for (const h of heroes(ctx.s)) if (h.angle?.foe === e.id) delete h.angle;
  for (const h of heroes(ctx.s)) if (living(h) && knows(h, 'gather_vestiges') && chebyshev(h, e) <= 4 && vestigesOf(h) < VESTIGES) {
    h.vestiges = vestigesOf(h) + 1;
    h.fatigue = Math.max(0, h.fatigue - 1);
    answers(ctx, h, 'gather_vestiges');
  }
}

/** A hero has just moved, by whatever means. */
export function heroMoved(ctx: Ctx, u: Unit, from: Cell): void {
  if (u.x === from.x && u.y === from.y) return;
  if (u.stance === 'perch') delete u.stance;
  const gloomy = (c: Cell) => zonesHere(ctx.s, ctx.map, c).some((z) => z.kind === 'gloom');
  if (living(u) && knows(u, 'shade_edge') && gloomy(from) && !gloomy(u) && once(u, 'shade_edge')) { stride(ctx, u, 2); boost(ctx, u, 1); answers(ctx, u, 'shade_edge'); }
}

export function areaSeen(ctx: Ctx, areaId: string): void {
  const { s, map } = ctx;
  if (s.round === 1 && s.revealedAreas.length < 2) return; // where the mission starts is no discovery
  for (const h of heroes(s)) {
    if (!living(h) || !knows(h, 'read_trail')) continue;
    h.saved = Math.max(h.saved ?? 0, 1);
    const seen = Object.values(s.objects).filter((o) => (o.kind === 'trap' || o.kind === 'trapped_chest') && !o.detected && map.areaAt(o.x, o.y) === areaId && chebyshev(o, h) <= 6);
    for (const o of seen) { o.detected = true; ctx.events.push({ type: 'object', objectId: o.id, state: o.state, byId: h.id }); }
    if (seen.length) answers(ctx, h, 'read_trail');
  }
}

export function handled(ctx: Ctx, hero: Unit): void {
  if (!living(hero) || !knows(hero, 'quick_hands') || hero.usedThisActivation.includes('quick_hands')) return;
  hero.usedThisActivation.push('quick_hands');
  stride(ctx, hero, 2);
  answers(ctx, hero, 'quick_hands');
}

// ====================================================================== attacks

export interface Bonus { damage: number; pierce: number; armor: number }
/** What the cards add to this attack, without spending anything: the engine, the bot and the preview all read it. */
export function bonusOf(s: GameState, map: GameMap, attacker: Unit, target: Unit, a: AbilityDef): Bonus {
  const out: Bonus = gearBonus(s, map, attacker, target, a);
  out.armor += (target.guard?.value ?? 0) + coverOf(s, map, target);
  out.damage += Math.max(attacker.edge?.damage ?? 0, attacker.angle?.foe === target.id ? attacker.angle.damage : 0);
  if (target.side === 'hero') {
    out.armor += Math.max(0, ...zonesHere(s, map, target).map((z) => ZONES[z.kind].armor ?? 0));
  }
  if (attacker.side !== 'hero') return out;
  if (attacker.stance === 'fury') out.damage += a.special === 'last_gasp' ? 2 : 1;
  if (attacker.stance === 'perch' && a.style === 'ranged') out.damage += 1;
  if (knows(attacker, 'furnace_temper') && hasStatus(target, 'burning')) out.damage += 1;
  if (rhythm(attacker, a)) out.damage += 1;
  // standing in several of them counts once
  out.damage += Math.max(0, ...zonesHere(s, map, attacker).map((z) => (ZONES[z.kind].once && z.used?.length ? 0 : ZONES[z.kind].damage ?? 0)));
  out.pierce += Math.max(0, ...zonesHere(s, map, target).map((z) => ZONES[z.kind].exposes ?? 0));
  return out;
}
const rhythm = (u: Unit, a: AbilityDef) => knows(u, 'iron_rhythm') && !!u.lastCard && u.lastCard !== a.id && !u.reacted?.includes('iron_rhythm');
const liveSeal = (s: GameState, map: GameMap, u: Unit) => zonesHere(s, map, u).find((z) => z.kind === 'seal' && !z.used?.length);
const resonates = (s: GameState, z: Zone, u: Unit) => { const by = s.units[z.by]!; return knows(by, 'latent_resonance') && !by.reacted?.includes('latent_resonance') && by !== u; };
/** Cells of reach added to a shot: a prepared post, or a seal that resonates. */
export function rangeBonusOf(s: GameState, map: GameMap, u: Unit, a: AbilityDef): number {
  if (u.side !== 'hero' || a.style === 'melee') return 0;
  const seal = liveSeal(s, map, u);
  return gearRange(s, map, u, a) + (u.stance === 'perch' && a.style === 'ranged' ? 2 : 0) + (seal && resonates(s, seal, u) ? 2 : 0);
}

/** A hero's attack has rolled: what helps it is spent, except by a miss; from now on it has attacked this round. */
export function spendBonus(ctx: Ctx, attacker: Unit, victims: Unit[], a: AbilityDef, miss: boolean): void {
  spendGear(ctx, attacker, victims, a, miss);
  if (!miss) {
    delete attacker.edge;
    if (victims.some((v) => v.id === attacker.angle?.foe)) delete attacker.angle;
  }
  if (attacker.side !== 'hero') return;
  if (!miss && rhythm(attacker, a) && once(attacker, 'iron_rhythm')) answers(ctx, attacker, 'iron_rhythm');
  attacker.lastCard = a.id;
  attacker.loud = ctx.s.round;
  const seal = liveSeal(ctx.s, ctx.map, attacker);
  if (!seal) return;
  if (resonates(ctx.s, seal, attacker)) {
    const by = ctx.s.units[seal.by]!;
    once(by, 'latent_resonance');
    answers(ctx, by, 'latent_resonance', attacker);
    if (a.style === 'melee') stride(ctx, attacker, 2);
  }
  seal.used = [attacker.id];
}

/** A monster's attack is about to land: allies who can still do something. Returns dice and ▲ for this defence. */
export function beforeDefence(ctx: Ctx, target: Unit): { steel: boolean; armor: number } {
  const { s, map } = ctx, out = { steel: false, armor: 0 };
  if (target.side !== 'hero' || ctx.answering) return out;
  const motif = target.hp <= maxHpOf(target) / 2 && (s.zones ?? []).find((z) => z.kind === 'motif' && z.by !== target.id && inZone(s, map, z, target) && ready(s.units[z.by]!, 'cadence_change'));
  if (motif) {
    react(ctx, s.units[motif.by]!, 'cadence_change', target, () => dropZones(ctx, (z) => z === motif));
    out.armor += 2;
  }
  for (const g of heroes(s)) {
    if (g === target || !ready(g, 'iron_escort') || hasStatus(g, 'immobilized') || chebyshev(g, target) > 3) continue;
    const near = chebyshev(g, target) <= 1;
    const reach = near ? undefined : computeReach(s, map, g, 3);
    const spot = reach && areaCells(map, target, 1).map((c) => ({ ...c, ...(target.z ? { z: target.z } : {}) }))
      .filter((c) => isWalkable(s, map, c.x, c.y, c.z) && !unitAt(s, c.x, c.y, c.z ?? 0) && safe(ctx, c) && pathFromReach(map, reach, c))
      .sort((p, q) => chebyshev(g, p) - chebyshev(g, q))[0];
    if (!near && !spot) continue;
    react(ctx, g, 'iron_escort', target, () => { if (spot) walkPath(ctx, g, pathFromReach(map, reach!, spot)!, 'walk'); });
    out.steel = living(g);
    break; // one shield is enough
  }
  return out;
}
const safe = (ctx: Ctx, c: Cell) => !!c.z || (!['pit', 'lava', 'stepstone', 'water'].includes(kindAt(ctx.s, ctx.map, c.x, c.y)) && objectAt(ctx.s, c.x, c.y, ['trap'])?.state !== 'armed');

/** Harm on its way to a linked hero: the link takes 2 of it and goes out. What its Shielded stops never reaches the link. */
export function throughBond(ctx: Ctx, target: Unit, raw: number): number {
  const by = linkedBy(ctx.s, target);
  if (!by || raw <= (hasStatus(target, 'shielded')?.value ?? 0)) return raw;
  delete by.bond;
  answers(ctx, by, 'ember_signal', target);
  return Math.max(0, raw - 2);
}

/** A monster's attack on a hero is over. `linked`: it was linked when the attack came. */
export function afterEnemyAttack(ctx: Ctx, attacker: Unit, target: Unit, taken: number, linked: Unit | undefined): void {
  if (linked && !linked.bond && living(target) && knows(linked, 'memory_of_living') && once(linked, 'memory_of_living')) {
    linked.fatigue = Math.max(0, linked.fatigue - 1);
    heal(ctx, linked, target, 1);
    answers(ctx, linked, 'memory_of_living', target);
  }
  if (ctx.answering || !living(target) || attacker.dead) return;
  if (taken === 0 && chebyshev(attacker, target) <= 1 && ready(target, 'ashen_feint')) {
    const to = betterCell(ctx, target);
    if (to) return react(ctx, target, 'ashen_feint', undefined, () => step(ctx, target, to));
  }
  if (linked && ready(linked, 'threshold_guide')) {
    const to = betterCell(ctx, target);
    if (to) react(ctx, linked, 'threshold_guide', target, () => { delete linked.bond; step(ctx, target, to); });
  }
}
export const linkedBy = (s: GameState, target: Unit): Unit | undefined => heroes(s).find((h) => h.bond?.to === target.id && living(h));
const step = (ctx: Ctx, u: Unit, to: Cell) => walkPath(ctx, u, [at(u), at(to)], 'walk');
/** The neighbouring cell with fewer monsters beside it than here, if any. */
function betterCell(ctx: Ctx, u: Unit): Cell | undefined {
  const { s, map } = ctx, z = u.z ?? 0;
  if (hasStatus(u, 'immobilized')) return undefined;
  const crowd = (c: Cell) => enemies(s).filter((e) => !e.dead && e.awake && chebyshev(e, c) <= 1).length, here = crowd(u);
  return areaCells(map, u, 1).map((c) => (z ? { ...c, z } : c))
    .filter((c) => (c.x !== u.x || c.y !== u.y) && isWalkable(s, map, c.x, c.y, z) && map.canClimb(u.x, u.y, c.x, c.y, z, z) && !unitAt(s, c.x, c.y, z) && safe(ctx, c) && crowd(c) < here)
    .sort((a, b) => crowd(a) - crowd(b))[0];
}

/** A hero's attack is over: the dance counts whom it wounded, a rupture shoves or weakens. */
export function afterHeroAttack(ctx: Ctx, attacker: Unit, target: Unit, a: AbilityDef, taken: number): void {
  if (taken <= 0) return;
  if (attacker.stance === 'dance' && attacker.danced && attacker.danced.length < 3 && !attacker.danced.includes(target.id)) {
    attacker.danced.push(target.id);
    stride(ctx, attacker, 2);
    boost(ctx, attacker, 1);
  }
  if (a.special === 'rupture' && !target.dead && !shove(ctx, attacker, target)) addStatus(ctx, target, 'weakened', 1);
}
/** One roll wounded this many monsters. */
export function afterSweep(ctx: Ctx, attacker: Unit, wounded: number): void {
  if (wounded < 2 || !living(attacker) || !knows(attacker, 'last_sheaf') || !once(attacker, 'last_sheaf')) return;
  attacker.fatigue = Math.max(0, attacker.fatigue - 1);
  brace(ctx, attacker, 1);
  answers(ctx, attacker, 'last_sheaf');
}

// ====================================================================== forced movement, monsters' turns

/** Does this figure stand its ground against a push or a pull? */
export function standsFirm(ctx: Ctx, from: Unit, target: Unit): boolean {
  if (from.side !== 'enemy' || !living(target) || !knows(target, 'firm_footing') || !once(target, 'firm_footing')) return false;
  answers(ctx, target, 'firm_footing');
  return true;
}
/** A monster was shoved or dragged by the party (`by`), or caught by a trap of `by`. */
export function foeShoved(ctx: Ctx, by: Unit, target: Unit, own = false): void {
  if (by.side !== 'hero' || target.dead || ctx.answering) return;
  const who = heroes(ctx.s).find((h) => (own || h !== by) && ready(h, 'favorable_angle') && chebyshev(h, target) <= 5 && !h.angle);
  if (who) react(ctx, who, 'favorable_angle', target, () => { who.angle = { damage: 2, until: ctx.s.round + 1, foe: target.id }; });
}

export const snareAt = (s: GameState, c: Cell): Zone | undefined => s.zones?.find((z) => z.kind === 'snare' && z.x === c.x && z.y === c.y && (z.z ?? 0) === (c.z ?? 0));
/** A monster has stopped on a trap of the party's. */
export function springSnare(ctx: Ctx, u: Unit): void {
  const z = u.side === 'enemy' && !u.dead && !unitDef(u).flying ? snareAt(ctx.s, u) : undefined;
  if (!z) return;
  const by = ctx.s.units[z.by]!;
  dropZones(ctx, (x) => x === z);
  answers(ctx, by, 'step_trap', u);
  dealDamage(ctx, u, 2, by.id, true);
  if (isBoss(u) && u.dead) bossFell(ctx, u);
  else foeShoved(ctx, by, u, true);
}

/** A monster is about to play: one hero, at most, may hinder its walk. */
export function enemyTurn(ctx: Ctx, e: Unit): void {
  const { s, map } = ctx;
  if (ctx.answering || !unitDef(e).movement || e.rooted || hasStatus(e, 'immobilized')) return;
  // it can already strike somebody from where it is
  const reach = Math.max(1, ...unitDef(e).abilities.map((id) => (ABILITIES[id]!.targeting === 'enemy' ? abilityRange(e, ABILITIES[id]!) : 0)));
  if (heroes(s).some((h) => living(h) && chebyshev(h, e) <= reach && hasLineOfSight(s, map, e, h))) return;
  const seal = (s.zones ?? []).find((z) => z.kind === 'seal' && chebyshev(z, e) <= 3 && ready(s.units[z.by]!, 'threshold_closing'));
  if (seal) return react(ctx, s.units[seal.by]!, 'threshold_closing', e, () => { dropZones(ctx, (z) => z === seal); e.slow = Math.max(e.slow ?? 0, 2); });
  const archer = isUnitVisible(s, map, e) ? heroes(s).find((h) => ready(h, 'containing_shot') && chebyshev(h, e) <= 5 && hasLineOfSight(s, map, h, e)) : undefined;
  if (archer) react(ctx, archer, 'containing_shot', e, () => { e.slow = Math.max(e.slow ?? 0, 2); });
}

/** A Shielded somebody gave has run out, by blows or by time. */
export function shieldEnded(ctx: Ctx, u: Unit): void {
  const by = u.wardBy ? ctx.s.units[u.wardBy] : undefined;
  delete u.wardBy;
  if (!by || by === u || ctx.answering || !living(u) || u.hp >= maxHpOf(u) || !ready(by, 'steady_hand')) return;
  react(ctx, by, 'steady_hand', u, () => { heal(ctx, by, u, 2); });
}
/** Wounded, the watcher loses the sector she was holding. */
export function heroHurt(ctx: Ctx, u: Unit): void {
  if (u.side === 'hero') dropZones(ctx, (z) => z.kind === 'sector' && z.by === u.id);
}
/** House round: her laugh also puts some heart in the next blow. */
export function laughed(ctx: Ctx, by: Unit, u: Unit): void {
  if (knows(by, 'house_round')) { boost(ctx, u, 1); answers(ctx, by, 'house_round', u); }
}
export const cannotShield = (u: Unit): boolean => u.stance === 'fury';

// ====================================================================== saves from before the specializations

type Kit = Pick<HeroProgress, 'cls' | 'skills' | 'equipment' | 'inventory'>;
/** The new kit's gear goes on; a piece of the old class in its way goes to the pack, what was bought stays where it was. */
function refit(hero: HeroId, h: Kit): void {
  for (const id of gearOf(hero, h.cls)) {
    if (Object.values(h.equipment).includes(id)) continue;
    if (!h.inventory.includes(id)) h.inventory.push(id);
    const slot = slotFor(h.equipment, id), worn = h.equipment[slot];
    const other = slot === 'weapon' ? h.equipment.offhand : slot === 'offhand' ? h.equipment.weapon : undefined;
    const bought = (i?: string) => !!i && !ITEMS[i]?.classSkill;
    if (!bought(worn) && !(bought(other) && handsClash({ ...h.equipment, [slot]: id }))) wear(h, id);
  }
  // a pair of hands that no longer goes together keeps the weapon
  if (handsClash(h.equipment)) { h.inventory.push(h.equipment.offhand!); delete h.equipment.offhand; }
}

/**
 * A campaign hero of an old class, in its new specialization. Cards the new deck also has are kept; the rest, and any
 * difference in price, come back as XP (returned). Running it again changes nothing: the old class is no longer there.
 */
export function respecialize(hero: string, h: HeroProgress): number {
  const old = h.cls ? LEGACY_CLASSES[h.cls] : undefined;
  if (!old) return 0;
  const own = classesOf(hero), to = own.find((k) => k.id === old.to) ?? own[0]!;
  const price = (id: string) => to.deck.find((d) => d.ability === id)?.xp;
  h.was = { cls: h.cls!, skills: [...(h.skills ?? [])], equipment: { ...h.equipment }, inventory: [...h.inventory] };
  let refund = 0;
  h.skills = (h.skills ?? []).filter((id) => {
    const paid = old.deck[id] ?? 0, now = price(id);
    refund += now === undefined || id === to.basic ? paid : Math.max(0, paid - now);
    return now !== undefined;
  });
  h.cls = to.id;
  refit(hero as HeroId, h);
  h.was.refund = refund;
  return refund;
}
/** The way back: the hero as it was before `respecialize`, and the XP to take off again. */
export function undoRespecialize(h: HeroProgress): number {
  if (!h.was) return 0;
  const { refund = 0, ...was } = h.was;
  Object.assign(h, was);
  delete h.was;
  return refund;
}

/** A game saved mid-mission before the specializations: classes and gear change once (`kits`), wounds and packs stay. */
export function migrateKits(s: GameState): void {
  if (s.kits) return;
  s.kits = 2;
  for (const u of heroes(s)) {
    if (u.cls) {
      let xp = respecialize(u.defId, u as unknown as HeroProgress);
      delete (u as { was?: unknown }).was;
      // a campaign gives this XP back in the camp (`restoreBook`); epic play has none, so it goes on the cheapest cards, as its party was built
      if (s.epic) for (const card of [...CLASSES[u.cls]!.deck].sort((a, b) => a.xp - b.xp)) if (card.xp <= xp && !u.skills!.includes(card.ability)) { u.skills!.push(card.ability); xp -= card.xp; }
    } else if (u.defId in SPEC_OF) refit(u.defId as HeroId, u);
    u.maxHp = maxHpOf(u);
    u.hp = Math.min(u.hp, u.maxHp);
  }
}
