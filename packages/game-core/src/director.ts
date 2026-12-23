/**
 * The party that plays by itself (attract mode). It builds on the bot: it chooses who acts first, spends leftover actions on
 * protection and loot, checks that every order is legal and never repeats itself. It reads only what a player would see, and
 * whoever calls it sends its orders one by one through the normal command route.
 */
import type { Cell, GameCommand, GameState, Unit } from './types';
import { ABILITIES } from './content/abilities';
import { botCommand, type BotStyle } from './bot';
import { applyCommand, bridgeEnd, enemies, heroes, isUnitVisible, RuleError, turnBlock, validateAbility } from './engine';
import { chebyshev, getMap } from './map';
import { pathToExit } from './pathfinding';
import { redactState } from './redact';
import { abilitiesOf, maxHpOf, unitDef } from './stats';

export type DemoGoal = 'raise' | 'heal' | 'protect' | 'root' | 'heart' | 'boss' | 'fight' | 'cross' | 'advance' | 'loot' | 'regroup';
export interface DemoPlan { command: GameCommand; goal: DemoGoal; heroId?: string; targetId?: string }
export interface DemoStyle extends BotStyle { id: 'hunters' | 'spearhead' | 'wardens'; loot: boolean }

export const DEMO_STYLES: readonly DemoStyle[] = [
  { id: 'hunters', haste: 0, healAt: 0.5, loot: true }, // clear the bridge, then cross
  { id: 'spearhead', haste: 2, healAt: 0.4, loot: false }, // run for the far side early
  { id: 'wardens', haste: 1, healAt: 0.7, loot: true }, // stay whole: heal and shield sooner
];
export const demoStyle = (seed: number): DemoStyle => DEMO_STYLES[Math.abs(seed) % DEMO_STYLES.length]!;

/** What the party remembers of its own play: orders refused in a situation, and the cells each hero has stood on this round. */
export class DemoMemory {
  private refused = new Set<string>();
  private trail = new Set<string>();
  private round = 0;

  private static at(s: GameState) { return Object.values(s.units).map((u) => `${u.id}${u.x},${u.y},${u.hp},${u.ap},${u.move}`).join() + s.round + (s.activeHeroId ?? ''); }
  refuse(s: GameState, c: GameCommand) { this.refused.add(DemoMemory.at(redactState(s)) + JSON.stringify(c)); }
  allows(s: GameState, c: GameCommand) {
    if (this.refused.size && this.refused.has(DemoMemory.at(s) + JSON.stringify(c))) return false;
    return c.type !== 'move' || s.round !== this.round || !this.trail.has(`${c.heroId}:${c.to.x},${c.to.y}`); // back and forth is not a plan
  }
  took(s: GameState, c: GameCommand) {
    if (s.round !== this.round) { this.round = s.round; this.trail.clear(); this.refused.clear(); }
    const h = 'heroId' in c ? s.units[c.heroId] : undefined;
    if (h && c.type === 'move') this.trail.add(`${h.id}:${h.x},${h.y}`);
  }
}

/** Whether the rules accept the order. The game is a copy without dice, deck or secrets, and only the verdict is used. */
function legal(s: GameState, c: GameCommand): boolean {
  const hero = 'heroId' in c ? s.units[c.heroId] : heroes(s)[0];
  try { return !!hero && applyCommand(s, s.owners[hero.id]!, c).ok; } catch { return true; } // accepted, and then missing what was hidden from it
}

const cast = (h: Unit, abilityId: string, target: { unitId?: string; cell?: Cell } = {}): GameCommand => ({ type: 'ability', heroId: h.id, abilityId, target });

/** What a careful player does with an action the bot would let go to waste. */
function* spare(s: GameState, h: Unit, style: DemoStyle): Generator<GameCommand> {
  const map = getMap(s.mapId), foes = enemies(s).filter((e) => !e.dead && e.awake && unitDef(e).movement > 0 && isUnitVisible(s, map, e)), mates = heroes(s).filter((u) => !u.downed);
  const danger = (u: Unit) => foes.filter((f) => chebyshev(f, u) <= 2).length * 2 + (1 - u.hp / maxHpOf(u)) * 3 - (u.statuses.some((x) => x.id === 'shielded') ? 9 : 0);
  const knows = (a: string) => abilitiesOf(h).includes(a) && !!ABILITIES[a];
  if (h.ap <= 0) return;
  const chest = style.loot && !foes.some((f) => chebyshev(f, h) <= 3) && Object.values(s.objects).filter((o) => o.kind === 'chest' && o.state === 'closed' && chebyshev(o, h) <= 1)[0];
  if (chest) yield { type: 'interact', heroId: h.id, objectId: chest.id };
  if (map.def.mission?.roots && h.x <= bridgeEnd(map) && knows('teleport') && !foes.some((f) => chebyshev(f, h) <= 1)) { // a mage does not queue at a wall of roots
    const free: Cell[] = [];
    for (let x = Math.min(map.width - 1, h.x + 5); x >= h.x + 3; x--) for (let y = h.y - 3; y <= h.y + 3; y++) free.push({ x, y });
    const cell = free.find((c) => { try { validateAbility(s, map, h, ABILITIES['teleport']!, { cell: c }); return map.terrainAt(c.x, c.y).kind !== 'pit' && !foes.some((f) => chebyshev(f, c) <= 2); } catch (e) { if (e instanceof RuleError) return false; throw e; } });
    if (cell) yield cast(h, 'teleport', { cell });
  }
  if (knows('purification') && mates.filter((u) => chebyshev(u, h) <= 2 && u.statuses.some((x) => ['poisoned', 'burning', 'immobilized', 'stunned'].includes(x.id))).length) yield cast(h, 'purification');
  const shaky = [...mates].sort((a, b) => danger(b) - danger(a)).find((u) => danger(u) >= 2);
  if (shaky && knows('divine_shield')) yield cast(h, 'divine_shield', { unitId: shaky.id });
  if (knows('protective_stance') && danger(h) >= 2) yield cast(h, 'protective_stance');
  if (shaky && shaky !== h && knows('interception') && chebyshev(shaky, h) > 1) yield cast(h, 'interception', { unitId: shaky.id });
}

/** Every plain order left to a hero, best first: the way out of any situation the plan above cannot read. */
function* fallback(s: GameState, h: Unit): Generator<GameCommand> {
  for (const f of enemies(s).filter((e) => !e.dead).sort((a, b) => a.hp - b.hp)) for (const a of abilitiesOf(h)) if (ABILITIES[a]?.dice && ABILITIES[a]!.targeting === 'enemy') yield cast(h, a, { unitId: f.id });
  const way = pathToExit(s, getMap(s.mapId), h) ?? [];
  for (let i = way.length - 1; i > 0; i--) yield { type: 'move', heroId: h.id, to: { x: way[i]!.x, y: way[i]!.y } };
  yield { type: 'endActivation', heroId: h.id };
}

function goalOf(s: GameState, c: GameCommand): DemoGoal {
  const map = getMap(s.mapId), h = 'heroId' in c ? s.units[c.heroId] : undefined;
  if (c.type === 'revive') return 'raise';
  if (c.type === 'useItem') return 'heal';
  if (c.type === 'interact') return 'loot';
  if (c.type === 'move' && h) return map.def.mission?.roots && c.to.x > h.x ? 'cross' : 'advance';
  if (c.type !== 'ability') return 'regroup';
  const a = ABILITIES[c.abilityId]!, foe = c.target.unitId ? s.units[c.target.unitId] : undefined;
  if (a.special === 'heal' || a.special === 'second_dawn' || a.special === 'purify') return foe?.downed ? 'raise' : 'heal';
  if (a.special === 'teleport' || a.special === 'disengage') return 'cross';
  if (a.style === 'support') return 'protect';
  if (foe?.defId === map.def.mission?.roots?.defId && foe) return 'root';
  if (foe?.defId === map.def.mission?.hearts?.defId && foe) return 'heart';
  return foe && unitDef(foe).boss ? 'boss' : 'fight';
}

const WEIGHT: Record<DemoGoal, number> = { raise: 9, heal: 7, heart: 6.5, root: 6, fight: 5, boss: 5, loot: 3, protect: 2.5, cross: 2, advance: 1.5, regroup: 0 };

/** The next order of the party, or null when it is not its turn. */
export function demoPlan(state: GameState, style: DemoStyle, memory: DemoMemory): DemoPlan | null {
  if (state.phase !== 'heroes') return null;
  const s = redactState(state), map = getMap(s.mapId);
  const active = s.activeHeroId ? s.units[s.activeHeroId] : undefined;
  const ready = active ? [active] : turnBlock(s).map((id) => s.units[id]!).filter((h) => h && !h.activated);
  const plan = (h: Unit): DemoPlan | undefined => {
    const first = botCommand({ ...s, activeHeroId: h.id }, style), idle = !first || first.type === 'endActivation' || first.type === 'rest' || first.type === 'endRound';
    const orders = function* (): Generator<GameCommand> {
      if (idle || first.type === 'move') { // a chest at hand, or a friend about to fall, comes before walking on
        for (const c of spare(s, h, style)) if (idle || c.type === 'interact' || (c.type === 'ability' && c.abilityId === 'teleport')) yield c;
      }
      if (first && first.type !== 'endRound') yield first;
      yield* fallback(s, h);
    };
    for (const command of orders()) if (memory.allows(s, command) && legal(s, command)) return { command, goal: goalOf(s, command), heroId: h.id, targetId: command.type === 'ability' ? command.target.unitId : undefined };
    return undefined;
  };
  const plans = ready.map(plan).filter((p) => !!p);
  if (!plans.length) return { command: { type: 'endRound' }, goal: 'regroup' };
  // whoever has the most urgent work goes first; on a march, whoever leads it, so nobody queues behind a friend
  const lead = (p: DemoPlan) => WEIGHT[p.goal] + (map.def.mission?.roots ? s.units[p.heroId!]!.x / 100 : 0);
  return plans.sort((a, b) => lead(b) - lead(a))[0]!;
}
