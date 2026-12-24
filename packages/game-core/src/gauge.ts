/**
 * Gauges of an encounter (EncounterDef.gauges): an alarm, a boiler's pressure, anything that climbs as rounds go by, warns, and at the
 * top leaves whole rounds to bring it down before it breaks. One may have a keeper, a herald that feeds it by channelling and gives
 * itself away while it does. Everything is data; no map or monster is named here.
 */
import type { GameState, Temper, Unit } from './types';
import { ABILITIES, type AbilityDef } from './content/abilities';
import { UNIT_DEFS } from './content/units';
import { chebyshev, type GameMap } from './map';
import { type Ctx, enemies, endMission, heroes, living, pushLog } from './engine';
import { encounterOf, fire } from './encounter';
import { announce } from './ai';
import { ref } from './i18n';

export interface GaugeDef {
  id: string;
  /** Text id of its name. */
  name: string;
  max: number;
  /** Where it starts; `entered`, by how the section before ended. */
  start?: number;
  entered?: Record<string, number>;
  /** What it climbs by itself as each round closes, and more of it for every hero beyond the second. */
  perRound?: number;
  perHero?: number;
  /** The warning comes at `at` and is only lifted under `below`. */
  warn?: { at: number; below: number };
  /** At the top it leaves this many whole rounds before it breaks. Without it, the top is just a number. */
  grace?: number;
  keeper?: KeeperDef;
}
export interface KeeperDef {
  /** Its sheet needs an ability with `special: 'channel'`; one with `special: 'telegraph'` is what it lets out while the warning is up. */
  by: string;
  /** What a channel nobody breaks adds. */
  gain: number;
  /** Harm that breaks it, with 2, 3 and 4 heroes. */
  breaks: [number, number, number];
}
/** `ease`: taken off the next climb, once. `breaks`: the round it breaks at the close of, if it is still at the top. */
export interface GaugeState { n: number; ease?: number; warned?: boolean; breaks?: number }

const EVER = 999;
export const gaugesOf = (map: GameMap): GaugeDef[] => encounterOf(map)?.gauges ?? [];
const gaugeKept = (map: GameMap, u: Unit) => gaugesOf(map).find((g) => g.keeper?.by === u.defId);
/** Values something is waiting for, to mark them on the scale. */
export const gaugeMarks = (map: GameMap, id: string): number[] =>
  [...new Set((encounterOf(map)?.triggers ?? []).flatMap((t) => (t.on.type === 'gauge' && t.on.id === id && t.on.at !== undefined ? [t.on.at] : [])))].sort((a, b) => a - b);

/** Which part of its scale it is in: 0 quiet, 1 climbing, 2 past its warning, 3 at the top. */
export function gaugeStage(g: GaugeDef, n: number): 0 | 1 | 2 | 3 {
  const [mid, high] = g.warn ? [g.warn.below, g.warn.at] : [Math.round(g.max / 3), Math.round((g.max * 2) / 3)];
  return n >= g.max ? 3 : n >= high ? 2 : n >= mid ? 1 : 0;
}

export function setupGauges(s: GameState, map: GameMap): void {
  delete s.gauges;
  const defs = gaugesOf(map);
  if (defs.length) s.gauges = Object.fromEntries(defs.map((g) => [g.id, { n: g.entered?.[s.entered ?? ''] ?? g.start ?? 0 }]));
}

/** Moves a gauge, within its scale. `ease` leaves the next climb eased; it never adds to one already waiting. */
export function moveGauge(ctx: Ctx, id: string, by: number, ease = 0): void {
  const { s, map } = ctx, g = gaugesOf(map).find((x) => x.id === id), st = s.gauges?.[id];
  if (!g || !st) return;
  if (ease) st.ease = Math.max(st.ease ?? 0, ease);
  const was = st.n;
  st.n = Math.max(0, Math.min(g.max, was + by));
  if (st.n === was) return;
  ctx.events.push({ type: 'gauge', id, n: st.n, by: st.n - was });
  pushLog(ctx, st.n > was ? 'gaugeUp' : 'gaugeDown', { name: ref.text(map.def.id, g.name), by: Math.abs(st.n - was), n: st.n, max: g.max }, st.n > was ? 'danger' : 'info');
  if (st.n < g.max) delete st.breaks;
  else if (g.grace !== undefined) { st.breaks = s.round + g.grace; pushLog(ctx, 'gaugeFull', { name: ref.text(map.def.id, g.name), n: g.grace }, 'danger'); }
  const up = !!g.warn && !st.warned && st.n >= g.warn.at, down = !!g.warn && !!st.warned && st.n < g.warn.below;
  if (up) st.warned = true;
  if (down) delete st.warned;
  settle(ctx, g);
  fire(ctx, { type: 'gauge', id, from: was, to: st.n, ...(up ? { is: 'warned' as const } : down ? { is: 'calmed' as const } : {}) });
}

/** As a round closes: what has been at the top long enough breaks, and the rest climb. */
export function tickGauges(ctx: Ctx): void {
  const { s, map } = ctx;
  for (const g of gaugesOf(map)) {
    const st = s.gauges?.[g.id];
    if (!st) continue;
    if (st.breaks !== undefined && s.round >= st.breaks) {
      pushLog(ctx, 'gaugeBreaks', { name: ref.text(map.def.id, g.name) }, 'danger');
      if (!fire(ctx, { type: 'gauge', id: g.id, from: st.n, to: st.n, is: 'broken' })) endMission(ctx, 'hollow', 'hollow');
      if (s.phase !== 'enemies' || ctx.map !== map) return;
      continue;
    }
    if (!g.perRound) continue;
    const by = Math.max(0, g.perRound + (g.perHero ?? 0) * Math.max(0, heroes(s).length - 2) - (st.ease ?? 0));
    delete st.ease;
    moveGauge(ctx, g.id, by);
    if (s.phase !== 'enemies' || ctx.map !== map) return;
  }
  for (const u of enemies(s)) if (u.temper && u.temper.until <= s.round) { shows(ctx, u); const g = gaugeKept(map, u); if (g) settle(ctx, g); }
}

// ---------------------------------------------------------------- its keeper

function shows(ctx: Ctx, u: Unit, is?: Temper, rounds = 0): void {
  if (u.temper?.is === is) return;
  if (is) u.temper = { is, until: rounds === EVER ? EVER : ctx.s.round + rounds, ...(is === 'channel' ? { hurt: 0 } : {}) }; else delete u.temper;
  ctx.events.push({ type: 'temper', unitId: u.id, is: is ?? 'guard' });
  const line = is === 'channel' ? 'keeperChannels' : is === 'overheat' ? 'keeperOverheats' : is === 'exposed' ? 'keeperOpen' : 'keeperGuards';
  pushLog(ctx, line, { unit: ref.unit(u) }, is === 'exposed' ? 'system' : is ? 'danger' : 'info');
}
/** Whoever keeps it overheats with the warning up, and cracks as it cools down. */
function settle(ctx: Ctx, g: GaugeDef): void {
  const u = g.keeper && enemies(ctx.s).find((e) => e.defId === g.keeper!.by && !e.dead && e.awake), warned = !!ctx.s.gauges?.[g.id]?.warned;
  if (!u) return;
  if (warned && !u.temper) shows(ctx, u, 'overheat', EVER);
  else if (!warned && u.temper?.is === 'overheat') shows(ctx, u, 'exposed', 1);
}
/** Harm a keeper takes: enough of it breaks its channel and leaves it open through the next round. */
export function keeperHurt(ctx: Ctx, u: Unit, n: number): void {
  const k = u.temper?.is === 'channel' ? gaugeKept(ctx.map, u)?.keeper : undefined;
  if (!k) return;
  u.temper!.hurt = (u.temper!.hurt ?? 0) + n;
  if (u.temper!.hurt >= keeperBreaks(ctx.s, k)) shows(ctx, u, 'exposed', 1);
}
export const keeperBreaks = (s: GameState, k: KeeperDef): number => k.breaks[Math.min(4, Math.max(2, heroes(s).length)) - 2]!;

/** Start of its turn: what it was drawing goes in, and while it overheats it marks the floor under the closest knot of heroes for free. */
export function keeperTurn(ctx: Ctx, u: Unit): void {
  const { s, map } = ctx, g = gaugeKept(map, u);
  if (!g) return;
  if (u.temper?.is === 'channel') { shows(ctx, u); moveGauge(ctx, g.id, g.keeper!.gain); if (ctx.map !== map) return; settle(ctx, g); }
  const a = u.temper?.is === 'overheat' ? telegraphOf(u) : undefined;
  if (!a) return;
  const near = heroes(s).filter((h) => living(h) && chebyshev(h, u) <= a.range);
  const at = near.map((h) => ({ h, n: near.filter((x) => chebyshev(x, h) <= 1).length })).sort((p, q) => q.n - p.n || chebyshev(p.h, u) - chebyshev(q.h, u))[0]?.h;
  if (at) announce(ctx, u, a, at);
}
const telegraphOf = (u: Unit): AbilityDef | undefined => UNIT_DEFS[u.defId]!.abilities.map((id) => ABILITIES[id]!).find((a) => a?.special === 'telegraph');

/** Drawing from the crucible, scored against its attacks (ai.ts). It never opens itself twice in a row, nor forgets for long. */
export function channelOption<C>(ctx: Ctx, u: Unit, a: AbilityDef, here: C): { score: number; cell: C; ability: AbilityDef; why: string }[] {
  const { s, map } = ctx, g = gaugeKept(map, u), st = g && s.gauges?.[g.id];
  if (!g || !st || st.n >= g.max || u.temper?.is === 'exposed' || u.temper?.is === 'channel') return [];
  const close = heroes(s).filter((h) => living(h) && chebyshev(h, u) <= 1).length, still = s.round - (Number(s.flags[`fed_${g.id}`]) || s.since || 1) >= 3;
  return [{ score: 14 + 12 * (st.n / g.max) - 3 * close + (still ? 40 : 0), cell: here, ability: a, why: `${g.id} ${st.n}/${g.max}, +${g.keeper!.gain}${still ? ', lleva tres rondas sin alimentarlo' : ''}` }];
}
export function channel(ctx: Ctx, u: Unit): void {
  const g = gaugeKept(ctx.map, u);
  if (!g) return;
  ctx.s.flags[`fed_${g.id}`] = ctx.s.round;
  delete u.temper;
  shows(ctx, u, 'channel', 1);
}
