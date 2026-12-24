// The Hollow's omen deck (§16): a hidden hand the AI plays at the moments each card names.
import type { DieRoll, DieType, GameState, Unit } from './types';
import { BASIC_OMENS, OMENS, type OmenDef, type OmenWhen } from './content/omens';
import { randomInt } from './rng';
import { isAttackDie } from './dice';
import { chebyshev } from './map';
import { groupSize, maxHpOf, movementOf, staminaOf, unitDef, abilityRange, hasStatus } from './stats';
import { ABILITIES } from './content/abilities';
import { riteOf } from './rite';
import { ref } from './i18n';
import { type Ctx, addStatus, advanceClock, attributeTest, dealDamage, enemies, heal, heroes, living, pushLog, summon } from './engine';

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

/**
 * A deck of 15 and a starting hand of one card per hero. In a campaign the Hollow brings the cards it bought, and
 * sets aside one basic card of the same type for each, so the deck never drops below 15 (§16).
 */
export function setupHollow(s: GameState, heroCount: number, bought: readonly string[] = []): HollowState {
  const basics = [...BASIC_OMENS];
  for (const id of bought) {
    // a universal card replaces a basic of whichever type has most left
    const count = (k: string) => basics.filter((b) => OMENS[b]!.kind === k).length;
    const kind = OMENS[id]?.kind === 'universal' ? (['host', 'snare', 'hex'] as const).reduce((x, y) => (count(y) > count(x) ? y : x)) : OMENS[id]?.kind;
    const out = basics.findIndex((b) => OMENS[b]!.kind === kind);
    if (out >= 0) basics.splice(out, 1);
  }
  const h: HollowState = { deck: shuffle(s, [...basics, ...bought.filter((id) => OMENS[id])]), hand: [], discard: [], usedOn: [] };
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

/** Plays the strongest card in hand for that moment that `fits` (higher level, then more effect), on `target`. */
function playBest(ctx: Ctx, when: OmenWhen, target: Unit | undefined, fits: (d: OmenDef) => boolean, power: (d: OmenDef) => number = () => 0): OmenDef | null {
  const cards = (ctx.s.hollow?.hand ?? []).map((id) => OMENS[id]!).filter((d) => d && d.when === when && fits(d))
    .sort((a, b) => (b.level ?? 0) - (a.level ?? 0) || power(b) - power(a));
  const best = cards[0];
  return best && play(ctx, best.id, target) ? best : null;
}

/** What a hex or snare does to a hero who fails its test, or to anyone when it has none. */
function harm(ctx: Ctx, hero: Unit, d: OmenDef): void {
  if (d.test && attributeTest(ctx, hero, d.test)) return;
  if (d.damage) dealDamage(ctx, hero, d.damage, d.id, true);
  if (hero.dead || hero.downed) return;
  if (d.status) addStatus(ctx, hero, d.status.id, d.status.rounds);
  if (d.fatigue) hero.fatigue = Math.min(staminaOf(hero), hero.fatigue + d.fatigue);
  if (d.actions) { hero.ap = Math.max(0, hero.ap - d.actions); pushLog(ctx, 'loseAction', { unit: ref.unit(hero.defId) }, 'danger'); }
}

// ---------------------------------------------------------------- moments

export function omensAtHollowStart(ctx: Ctx): void {
  const { s } = ctx;
  const hurt = enemies(s).filter((e) => !e.dead && e.awake && maxHpOf(e) - e.hp >= 3).sort((a, b) => Number(!!unitDef(b).boss) - Number(!!unitDef(a).boss))[0];
  if (hurt) { const d = playBest(ctx, 'hollowStart', hurt, (c) => !!c.heal, (c) => c.heal!); if (d) heal(ctx, hurt, hurt, d.heal!); }
  const n = heroes(s).length;
  // only monsters of a group are topped up, never what the mission asks to destroy (the Crucible of II-1b, the hounds of an escort)
  const short = enemies(s).find((e) => !e.dead && e.awake && !unitDef(e).boss && !!unitDef(e).group && e.defId !== ctx.map.def.mission?.destroy && enemies(s).filter((x) => !x.dead && x.defId === e.defId).length < groupSize(e.defId, n).commons + groupSize(e.defId, n).captains);
  if (short && ctx.map.def.reinforcementSpawns.length) { const d = playBest(ctx, 'hollowStart', undefined, (c) => !!c.summon, (c) => c.summon!); if (d) summon(ctx, short, d.summon!, short.defId); }
  // a thin hand draws; a mission clock is pushed when it can still run out
  if ((s.hollow?.hand.length ?? 0) <= n) { const d = playBest(ctx, 'hollowStart', undefined, (c) => !!c.draw); for (let i = 0; i < (d?.draw ?? 0); i++) drawOmen(ctx); }
  // a clock counting down to the heroes' dawn is never pushed by the Hollow (MISIONES II-3a), nor a rite by anyone but its celebrant
  if (s.clock && s.clock.progress < s.clock.limit && !ctx.map.def.mission?.survive && !riteOf(ctx.map)) { const d = playBest(ctx, 'hollowStart', undefined, (c) => !!c.clock); if (d) advanceClock(ctx, d.clock!); }
}

/** Extra speed for a monster that cannot strike anyone from where it stands but could close in. */
export function omenAtActivation(ctx: Ctx, e: Unit): void {
  const targets = heroes(ctx.s).filter(living);
  if (!targets.length || hasStatus(e, 'immobilized')) return;
  const reach = Math.max(1, ...unitDef(e).abilities.map((a) => abilityRange(e, ABILITIES[a]!)));
  const d = Math.min(...targets.map((h) => chebyshev(e, h)));
  if (d <= reach) return;
  const card = playBest(ctx, 'monsterActivation', e, (c) => !!c.surge && d <= 2 * movementOf(e, ctx.s) + c.surge + reach, (c) => -c.surge!);
  if (card) e.surge = card.surge;
}

/** Extra power dice when the blow could fell its target or comes from a leader. */
export function omenAttackDice(ctx: Ctx, attacker: Unit, target: Unit): DieType[] {
  if (attacker.side !== 'enemy' || target.side !== 'hero') return [];
  const worth = target.hp <= 4 || attacker.captain || unitDef(attacker).boss;
  return (worth && playBest(ctx, 'monsterAttack', attacker, (c) => !!c.dice, (c) => c.dice!.length)?.dice) || [];
}

export function omenMonsterMissed(ctx: Ctx, attacker: Unit, target: Unit): boolean {
  return attacker.side === 'enemy' && target.side === 'hero' && !!playBest(ctx, 'monsterMissed', attacker, (c) => c.reroll === 'all');
}

/** A hero's hit that would fell the monster: the Hollow sows doubt or hardens its skin. */
export function omenAgainstHeroHit(ctx: Ctx, attacker: Unit, target: Unit, rolled: DieRoll[], lethal: boolean): { defense: DieType[]; reroll: boolean } {
  if (attacker.side !== 'hero' || target.side !== 'enemy' || !lethal) return { defense: [], reroll: false };
  if (rolled.some(isAttackDie) && playBest(ctx, 'heroHit', attacker, (c) => c.reroll === 'ivory')) return { defense: [], reroll: true };
  return { defense: playBest(ctx, 'monsterDefend', target, (c) => !!c.defense)?.defense ?? [], reroll: false };
}

/** Hexes at the start of a hero's turn: lost actions or a state when a foe is near, otherwise fatigue. */
export function omenAtHeroTurn(ctx: Ctx, hero: Unit): void {
  if (!living(hero)) return;
  const nearFoe = enemies(ctx.s).some((e) => !e.dead && e.awake && chebyshev(e, hero) <= 3);
  const d = (nearFoe && playBest(ctx, 'heroTurnStart', hero, (c) => !!c.actions, (c) => c.actions!))
    || (nearFoe && playBest(ctx, 'heroTurnStart', hero, (c) => !!c.status && !hasStatus(hero, c.status.id)))
    || playBest(ctx, 'heroTurnStart', hero, (c) => !!c.fatigue && staminaOf(hero) - hero.fatigue >= 2, (c) => c.fatigue!);
  if (d) harm(ctx, hero, d);
}

export function omenAfterHeroMove(ctx: Ctx, hero: Unit): void {
  if (!living(hero)) return;
  const d = playBest(ctx, 'heroMoved', hero, (c) => !c.status || !hasStatus(hero, c.status.id), (c) => c.damage ?? 0);
  if (d) harm(ctx, hero, d);
}

export function omenAtInteract(ctx: Ctx, hero: Unit): void {
  if (!living(hero)) return;
  const d = playBest(ctx, 'heroInteract', hero, (c) => !c.status || !hasStatus(hero, c.status.id), (c) => c.damage ?? 0);
  if (d) harm(ctx, hero, d);
}

export type { OmenWhen };
