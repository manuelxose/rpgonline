import type { Cell, GameState, MapObject, Unit } from './types';
import { chebyshev, levelGap, type GameMap } from './map';
import { type Ctx, bossFell, dealDamage, enemies, fail, heal, heroes, pushLog, within } from './engine';
import { type ActionDef, encounterOf, run } from './encounter';
import { randomInt } from './rng';
import { isBoss } from './stats';
import { ref } from './i18n';

/**
 * Tokens nobody can tell apart (EncounterDef.tokens): some lie face down on the board, others start with heroes the party chooses. A hero takes
 * one from beside it and trades them with whoever is near; the monsters find out about them one by one, and `shown` says what each colour
 * brings. The Hollow only knows how many a hero carries: no rule of its own may read a colour before `revealToken` turns it over.
 */
export const TOKEN_COLOURS = ['red', 'blue', 'green', 'white'] as const;
export type TokenColour = typeof TOKEN_COLOURS[number];

export interface TokensDef {
  /** Text id of what one is called while face down. */
  name: string;
  /** Model of whoever waits or walks hooded: one for all of them. */
  figure: string;
  /** Where one lies each, and the colours dealt among them. */
  at: Cell[];
  lying: TokenColour[];
  /** Colours that start with a hero, each with a different one. */
  carried: TokenColour[];
  /** The most a hero can carry. */
  most: number;
  /** Who each colour turns out to be (text id and the model that lowers its hood), and what happens when the monsters find out. */
  shown: Partial<Record<TokenColour, { text: string; figure: string; do?: ActionDef[] }>>;
}

/** Marker in `usedThisActivation`: this hero has walked in its turn, so it may trade with whoever it is beside. */
const WALKED = 'walked';

export const tokensOf = (map: GameMap): TokensDef | undefined => encounterOf(map)?.tokens;
const beside = (map: GameMap, a: Unit | MapObject, b: Unit | MapObject): boolean => chebyshev(a, b) <= 1 && levelGap(map, a, b) <= map.rules.meleeLevels;

export function setupTokens(s: GameState, map: GameMap): void {
  const def = tokensOf(map), party = heroes(s);
  for (const h of party) delete h.tokens;
  if (!def) return;
  const deal = <T>(from: T[]): T => from.splice(randomInt(s, from.length), 1)[0]!;
  const hand = [...def.lying], free = [...party];
  def.at.forEach((c, i) => { s.objects[`token_${i + 1}`] = { id: `token_${i + 1}`, kind: 'token', x: c.x, y: c.y, state: 'closed', holds: deal(hand) }; });
  for (const h of party) h.tokens = [];
  for (const colour of def.carried) deal(free.length ? free : [...party]).tokens!.push(colour); // until the party says otherwise
}

/** Before anybody has played, the party says who goes with whom: any two heroes may trade. */
export const choosing = (s: GameState): boolean => s.phase === 'heroes' && s.round === (s.since ?? 1) && !s.activeHeroId && heroes(s).every((h) => !h.activated);

/** May this hero trade tokens with that other one now? One lying unconscious can still be relieved of them. */
export function canTrade(s: GameState, map: GameMap, hero: Unit, other: Unit | undefined): boolean {
  if (!tokensOf(map) || !other || other.id === hero.id || other.side !== 'hero' || other.hidden || hero.hidden || hero.downed || !(hero.tokens?.length || other.tokens?.length)) return false;
  return choosing(s) || (s.activeHeroId === hero.id && hero.usedThisActivation.includes(WALKED) && beside(map, hero, other));
}
/** Something about the tokens is still within this hero's reach, so its turn does not end by itself. */
export const tokenAtHand = (s: GameState, map: GameMap, hero: Unit): boolean => !!tokensOf(map) && !hero.downed
  && (heroes(s).some((h) => canTrade(s, map, hero, h)) || ((hero.tokens?.length ?? 0) < tokensOf(map)!.most && Object.values(s.objects).some((o) => o.kind === 'token' && beside(map, hero, o))));

export function walked(ctx: Ctx, u: Unit): void {
  if (u.side === 'hero' && tokensOf(ctx.map) && !u.usedThisActivation.includes(WALKED)) u.usedThisActivation.push(WALKED);
}

/** Takes one from beside it; it costs nothing. */
export function takeToken(ctx: Ctx, hero: Unit, o: MapObject): void {
  const def = tokensOf(ctx.map)!, held = (hero.tokens ??= []);
  if (held.length >= def.most) fail('tokensFull', { hero: ref.unit(hero), n: def.most });
  held.push(o.holds as TokenColour);
  delete ctx.s.objects[o.id];
  ctx.events.push({ type: 'object', objectId: o.id, state: 'taken', byId: hero.id });
  pushLog(ctx, 'tokenTaken', { hero: ref.unit(hero), name: ref.text(ctx.map.def.id, def.name) }, 'loot');
}

/** Two heroes trade any number of tokens, by their place in each one's hand. Nobody else learns their colours. */
export function tradeTokens(ctx: Ctx, hero: Unit, otherId: string, give: number[], take: number[]): void {
  const { s, map } = ctx, other = s.units[otherId];
  if (!canTrade(s, map, hero, other)) fail('cannotTrade');
  const fits = (places: number[], of: Unit) => Array.isArray(places) && new Set(places).size === places.length && places.every((i) => Number.isInteger(i) && i >= 0 && i < of.tokens!.length);
  if (!fits(give, hero) || !fits(take, other!) || !(give.length + take.length)) fail('invalidAction');
  const kept = (u: Unit, places: number[]) => u.tokens!.filter((_, i) => !places.includes(i)), moved = (u: Unit, places: number[]) => places.map((i) => u.tokens![i]!);
  const mine = [...kept(hero, give), ...moved(other!, take)], theirs = [...kept(other!, take), ...moved(hero, give)], most = tokensOf(map)!.most;
  for (const [u, hand] of [[hero, mine], [other!, theirs]] as const) if (hand.length > most) fail('tokensFull', { hero: ref.unit(u), n: most });
  hero.tokens = mine; other!.tokens = theirs;
  ctx.events.push({ type: 'traded', heroId: hero.id, withId: other!.id });
  pushLog(ctx, 'tokensTraded', { hero: ref.unit(hero), other: ref.unit(other!) }, 'info');
}

/** The monsters find out about one of a hero's tokens, whichever it is: it is turned over, brings what it brings, and is gone. */
export function revealToken(ctx: Ctx, hero: Unit, by: Unit): void {
  const held = hero.tokens;
  if (!held?.length) return;
  const colour = held.splice(randomInt(ctx.s, held.length), 1)[0]!, shown = tokensOf(ctx.map)!.shown[colour];
  ctx.events.push({ type: 'token', heroId: hero.id, colour, byId: by.id });
  pushLog(ctx, 'tokenShown', { unit: ref.unit(by), hero: ref.unit(hero), ...(shown ? { name: ref.text(ctx.map.def.id, shown.text) } : {}) }, 'danger');
  run(ctx, shown?.do ?? [], hero);
}

/** Those the monsters may still search where they lie. */
export const searchable = (s: GameState): Unit[] => heroes(s).filter((h) => h.downed && !h.hidden && h.tokens?.length);

/** A burst around a figure: it burns every monster near and mends every hero near (ActionDef `burst`). */
export function burst(ctx: Ctx, at: Unit, a: Extract<ActionDef, { type: 'burst' }>): void {
  const { s } = ctx, near = (u: Unit) => !u.dead && !u.hidden && within(ctx, u, at, a.reach);
  const foes = enemies(s).filter(near), friends = heroes(s).filter(near);
  ctx.events.push({ type: 'burst', unitId: at.id, reach: a.reach });
  for (const e of foes) { dealDamage(ctx, e, a.harm, 'burst', true); if (isBoss(e) && e.dead) bossFell(ctx, e); }
  for (const h of friends) { h.fatigue = Math.max(0, h.fatigue - a.rest); heal(ctx, h, h, a.heal); }
}

export function tokensProblems(map: GameMap, need: (ok: boolean, what: string) => void, text: (id: string) => void, actions: (list?: ActionDef[]) => void): void {
  const def = tokensOf(map);
  if (!def) return;
  text(def.name);
  const all = [...def.lying, ...def.carried];
  need(def.at.length === def.lying.length, 'hace falta una ficha oculta para cada casilla');
  need(all.every((c) => TOKEN_COLOURS.includes(c)), 'hay fichas de un color desconocido');
  need(Number.isInteger(def.most) && def.most > 0, 'el máximo de fichas por héroe debe ser un entero mayor que 0');
  for (const c of def.at) need(map.inBounds(c.x, c.y) && map.terrainAt(c.x, c.y).walk && !!map.areaAt(c.x, c.y), `una ficha está en ${c.x},${c.y}, que no se pisa o no pertenece a ningún área`);
  for (const c of new Set(all)) { need(!!def.shown[c], `falta decir qué es la ficha «${c}»`); if (def.shown[c]) { text(def.shown[c]!.text); actions(def.shown[c]!.do); } }
}
