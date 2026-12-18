// The Hollow's omen deck (§16): a hidden hand the AI plays at the moments each card names.
import type { DieRoll, DieType, GameState, Unit } from './types';
import { BASIC_OMENS, OMENS, type OmenWhen } from './content/omens';
import { randomInt } from './rng';
import { chebyshev } from './map';
import { groupSize, maxHpOf, movementOf, staminaOf, unitDef, abilityRange, hasStatus } from './stats';
import { ABILITIES } from './content/abilities';
import { ref } from './i18n';
import { type Ctx, addStatus, attributeTest, dealDamage, enemies, heal, heroes, living, pushLog, summon } from './engine';

export interface HollowState {
  deck: string[];
  hand: string[];
  discard: string[];
  /** `${when}:${targetId}` already hit this round: one omen per moment and target (§16). */
  usedOn: string[];
  /** Redacted snapshots only: the hand is hidden, its size is not. */
  handCount?: number;
}

function shuffle(s: GameState, cards: string[]): string[] {
  const a = [...cards];
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(s, i + 1); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}

/** A fresh deck of the 15 basic omens and a starting hand of one card per hero. */
export function setupHollow(s: GameState, heroCount: number): HollowState {
  const h: HollowState = { deck: shuffle(s, BASIC_OMENS), hand: [], discard: [], usedOn: [] };
  for (let i = 0; i < heroCount; i++) h.hand.push(h.deck.pop()!);
  return h;
}

export function drawOmen(ctx: Ctx): void {
  const h = ctx.s.hollow;
  if (!h) return;
  if (!h.deck.length) { h.deck = shuffle(ctx.s, h.discard); h.discard = []; }
  const card = h.deck.pop();
  if (!card) return;
  h.hand.push(card);
  pushLog(ctx, 'omenDrawn', { n: h.hand.length }, 'info');
}

/** Plays `id` from the hand if the Hollow holds it and the moment/target is still free this round. */
function play(ctx: Ctx, id: string, target?: Unit): boolean {
  const h = ctx.s.hollow;
  const def = OMENS[id];
  if (!h || !def || !h.hand.includes(id)) return false;
  const key = `${def.when}:${target?.id ?? '-'}`;
  if (h.usedOn.includes(key)) return false;
  h.usedOn.push(key);
  h.hand.splice(h.hand.indexOf(id), 1);
  h.discard.push(id);
  ctx.events.push({ type: 'omen', omenId: id, targetId: target?.id });
  if (target) pushLog(ctx, 'omenPlayedOn', { omen: ref.omen(id), unit: ref.unit(target.defId) }, 'danger');
  else pushLog(ctx, 'omenPlayed', { omen: ref.omen(id) }, 'danger');
  return true;
}

const holds = (s: GameState, id: string) => !!s.hollow?.hand.includes(id);

/** The first card of `ids` the Hollow holds that `want` accepts, played on `target`. */
function tryPlay(ctx: Ctx, ids: string[], target: Unit | undefined, want: (id: string) => boolean = () => true): string | null {
  for (const id of ids) if (holds(ctx.s, id) && want(id) && play(ctx, id, target)) return id;
  return null;
}

// ---------------------------------------------------------------- moments

export function omensAtHollowStart(ctx: Ctx): void {
  const { s } = ctx;
  const hurt = enemies(s).filter((e) => !e.dead && e.awake && maxHpOf(e) - e.hp >= 3).sort((a, b) => Number(!!unitDef(b).boss) - Number(!!unitDef(a).boss))[0];
  if (hurt && play(ctx, 'black_mending', hurt)) heal(ctx, hurt, hurt, 3);
  const n = heroes(s).length;
  const short = enemies(s).find((e) => !e.dead && e.awake && !unitDef(e).boss && enemies(s).filter((x) => !x.dead && x.defId === e.defId).length < groupSize(e.defId, n).commons + groupSize(e.defId, n).captains);
  if (short && holds(s, 'hollow_call') && ctx.map.def.reinforcementSpawns.length && play(ctx, 'hollow_call')) summon(ctx, short, 1, short.defId);
}

/** Extra speed for a monster that cannot strike anyone from where it stands but could close in. */
export function omenAtActivation(ctx: Ctx, e: Unit): void {
  const targets = heroes(ctx.s).filter(living);
  if (!targets.length || hasStatus(e, 'immobilized')) return;
  const reach = Math.max(1, ...unitDef(e).abilities.map((a) => abilityRange(e, ABILITIES[a]!)));
  const d = Math.min(...targets.map((h) => chebyshev(e, h)));
  if (d > reach && d <= 2 * movementOf(e, ctx.s) + 3 + reach && play(ctx, 'ash_tide', e)) e.surge = 3;
}

/** Extra power die when the blow could fell its target or comes from a leader. */
export function omenAttackDice(ctx: Ctx, attacker: Unit, target: Unit): DieType[] {
  if (attacker.side !== 'enemy' || target.side !== 'hero') return [];
  const worth = target.hp <= 4 || attacker.captain || unitDef(attacker).boss;
  return worth && play(ctx, 'bone_chorus', attacker) ? ['crimson'] : [];
}

export function omenMonsterMissed(ctx: Ctx, attacker: Unit, target: Unit): boolean {
  return attacker.side === 'enemy' && target.side === 'hero' && play(ctx, 'grudge', attacker);
}

/** A hero's hit that would fell the monster: the Hollow hardens its skin or sows doubt. */
export function omenAgainstHeroHit(ctx: Ctx, attacker: Unit, target: Unit, rolled: DieRoll[], lethal: boolean): { defense: DieType[]; reroll: boolean } {
  if (attacker.side !== 'hero' || target.side !== 'enemy' || !lethal) return { defense: [], reroll: false };
  if (rolled.some((r) => r.die === 'ivory') && play(ctx, 'doubt', attacker)) return { defense: [], reroll: true };
  return { defense: play(ctx, 'gravestone_skin', target) ? ['steel'] : [], reroll: false };
}

/** Hexes at the start of a hero's turn; returns actions lost. */
export function omenAtHeroTurn(ctx: Ctx, hero: Unit): void {
  if (!living(hero)) return;
  const nearFoe = enemies(ctx.s).some((e) => !e.dead && e.awake && chebyshev(e, hero) <= 3);
  if (nearFoe && play(ctx, 'dread', hero)) {
    if (!attributeTest(ctx, hero, 'will')) { hero.ap = Math.max(0, hero.ap - 1); pushLog(ctx, 'loseAction', { unit: ref.unit(hero.defId) }, 'danger'); }
    return;
  }
  if (nearFoe && !hasStatus(hero, 'weakened') && play(ctx, 'rotting_whisper', hero)) {
    if (!attributeTest(ctx, hero, 'will')) addStatus(ctx, hero, 'weakened', 2);
    return;
  }
  if (staminaOf(hero) - hero.fatigue >= 2 && play(ctx, 'leaden_limbs', hero)) hero.fatigue = Math.min(staminaOf(hero), hero.fatigue + 2);
}

export function omenAfterHeroMove(ctx: Ctx, hero: Unit): void {
  if (!living(hero)) return;
  const id = tryPlay(ctx, ['needle_flagstones', 'grasping_ash', 'ember_snare'], hero, (c) => c !== 'grasping_ash' || !hasStatus(hero, 'immobilized'));
  if (!id) return;
  const def = OMENS[id]!;
  if (attributeTest(ctx, hero, def.test!)) return;
  if (id === 'needle_flagstones') dealDamage(ctx, hero, 2, id, true);
  else addStatus(ctx, hero, id === 'grasping_ash' ? 'immobilized' : 'burning', id === 'grasping_ash' ? 1 : 2);
}

export function omenAtInteract(ctx: Ctx, hero: Unit): void {
  if (!living(hero)) return;
  const id = tryPlay(ctx, ['false_glyph', 'tomb_spores'], hero);
  if (!id || attributeTest(ctx, hero, OMENS[id]!.test!)) return;
  if (id === 'false_glyph') dealDamage(ctx, hero, 2, id, true);
  else addStatus(ctx, hero, 'poisoned', 2);
}

export type { OmenWhen };
