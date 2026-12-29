import type { Cell, DieType, GameState, MapObject, SpawnFrom, StatusId, Unit } from './types';
import type { Attribute } from './content/units';
import { UNIT_DEFS } from './content/units';
import { ITEMS } from './content/items';
import { ORTHOGONAL, chebyshev, distance, isWalkable, objectAt, type GameMap, type MapDef } from './map';
import {
  type Ctx, addStatus, advanceClock, attributeTest, dealDamage, endMission, enemies, heal, heroes, nearestFree, pushLog, removeStatus, revealArea, setObjective, spawnAt, tailFor, unitAt, walkPath,
} from './engine';
import { hasLineOfSight } from './pathfinding';
import { type RiteDef, stain } from './rite';
import { type GaugeDef, gaugesOf, moveGauge, setupGauges } from './gauge';
import { type BlazeDef, blazeProblems, setupBlaze } from './blaze';
import { type BulwarkDef, bulwarkProblems, setupBulwark } from './bulwark';
import { type LevyDef, levyProblems, setupLevy } from './levy';
import { type SinkingDef, sinkingProblems } from './sinking';
import { type TokenColour, type TokensDef, TOKEN_COLOURS, burst, setupTokens, tokensProblems } from './tokens';
import { type UndyingDef, undyingProblems } from './undying';
import type { GiftDef } from './gifts';
import { type CargoDef, cargoCount, handIns, scorchLoads, setupCargo } from './cargo';
import { ABILITIES } from './content/abilities';
import { DICE, countSymbols, rollDice } from './dice';
import { runEnemyTurn } from './ai';
import { randomInt } from './rng';
import { maxHpOf } from './stats';
import { ref } from './i18n';

/**
 * Declarative encounters (MapDef.mission.encounter): what can be searched, what holds the roof up, and what happens when.
 * Everything here is plain JSON, so a map keeps its rules when it is exported, duplicated or edited, and a new chapter
 * needs content, not engine code. The server runs it; clients only see what `redact.ts` lets through.
 */
export interface EncounterDef {
  /** Objects to search, open or work, each an action. */
  props?: PropDef[];
  /** What a prop can hold, by id. */
  contents?: Record<string, ContentDef>;
  /** Contents dealt in secret among the props of a pool; the first one is always dealt. */
  pools?: Record<string, string[]>;
  /** Structural pillars: they lose integrity and, at 0, fall and change the map. */
  supports?: SupportDef[];
  /** Cells already full of debris when the section starts; `clear` opens them. */
  rubble?: Cell[];
  /** Named groups of cells: where reinforcements come in, where the party starts by how it got here. */
  points?: Record<string, Cell[]>;
  /** Party start (an id of `points`) by the outcome of the section before; without one, MapDef.heroSpawns. */
  entries?: Record<string, string>;
  /** Side objectives, shown next to the main one and reported to the campaign once done. */
  goals?: { id: string; text: string; total?: number }[];
  /** A rite a figure carries out with its own actions; it needs `clock: { rule: 'rite' }` (rite.ts). */
  rite?: RiteDef;
  /** What climbs as rounds go by: an alarm, a pressure (gauge.ts). */
  gauges?: GaugeDef[];
  /** Loads to carry by hand, settle and hand in (cargo.ts). */
  cargo?: CargoDef;
  /** Buildings on fire with people inside, and the water to put them out (blaze.ts). */
  blaze?: BlazeDef;
  /** A gate with a life of its own, the ways round it and what the Hollow keeps back (bulwark.ts). */
  bulwark?: BulwarkDef;
  /** People who fight for the heroes under the players' orders (levy.ts). */
  levy?: LevyDef;
  /** Rooms that come down behind a figure (sinking.ts). */
  sinking?: SinkingDef;
  /** Tokens with a secret colour, on the board and on the heroes (tokens.ts). */
  tokens?: TokensDef;
  /** A figure that falls unconscious instead of dying (undying.ts). */
  undying?: UndyingDef;
  /** What whoever tries a gate that only opens by itself is told (text id). */
  sealed?: string;
  /** What a figure can do here besides its sheet (gifts.ts). */
  gifts?: GiftDef[];
  triggers?: TriggerDef[];
  /** How each ending is told on the last screen, by outcome (a fall of the whole party ends as 'hollow'), and what is seen of it.
   *  `item`: the scene is about whoever carries it, and it is held up on the way out; `at`: the door the scene goes through (a descent with none goes into the nearest water). */
  outcomes?: Record<string, { title: string; text: string; scene?: EndScene; item?: string; at?: string }>;
  /** Bosses that run for it instead of dying, and the point they make for. */
  flees?: Record<string, string>;
  /** Relics the campaign hands out after it, whoever won: to the heroes if one of them still carries `item`, to the Hollow otherwise. */
  prizes?: { relic: string; item?: string }[];
  /** Chronicle, names and goals, by id. */
  texts: Record<string, { es: string; en: string }>;
}

/** Out to the light, out with the roof coming down, buried under it, or the lights going out on the fallen; and on the way to the next section, down through the door that opened, or the door blown in. */
export const END_SCENES = ['light', 'flight', 'buried', 'dark', 'descent', 'ascent', 'blast'] as const;
export type EndScene = typeof END_SCENES[number];

/** Look of a prop: which model the board draws. */
export const PROP_LOOKS = ['bundle', 'coffer', 'shelf', 'rack', 'tracks', 'scout', 'lectern', 'winch', 'charm', 'satchel', 'sunken', 'seal', 'still', 'terminal', 'panel', 'thermal', 'cooling', 'purge', 'brazier', 'ark', 'weight', 'press', 'carriage'] as const;
export type PropLook = typeof PROP_LOOKS[number];

export interface PropDef {
  id: string;
  look: PropLook;
  x: number;
  y: number;
  /** Text id of its name. */
  name: string;
  /** Attribute test that opens it; failing still costs the action. */
  test?: Attribute;
  /** What failing the test does. */
  fail?: ActionDef[];
  /** Fixed content, or a pool dealt in secret. */
  holds?: string;
  pool?: string;
  /** Stands in the way like a chest. */
  solid?: boolean;
  /** An item the hero must carry to use it. */
  needs?: string;
  /** Can be worked again and again (a winch). */
  repeat?: boolean;
  /** With `repeat`: rounds it rests after each use. */
  rests?: number;
  /** Only on the board with this many heroes or more. */
  party?: number;
  /** It is only there to be seen or reached: nobody uses it. `open` shows what it was hiding. */
  mark?: boolean;
}

export interface ContentDef {
  /** Text id told when found. */
  text: string;
  do?: ActionDef[];
}

export interface SupportDef {
  id: string;
  x: number;
  y: number;
  integrity: number;
  /** What its fall does to the map: debris, new gaps, water. */
  fall?: ActionDef[];
}

export type TriggerOn =
  | { type: 'start' }
  /** A new round begins / the Hollow's turn begins. */
  | { type: 'round' } | { type: 'hollow' }
  | { type: 'opened'; prop: string }
  /** A figure of this kind falls, or drops to this share of its health. */
  | { type: 'killed'; defId: string } | { type: 'hurt'; defId: string; below: number }
  /** A figure of this kind would fall: answered, it does not, and what follows says what becomes of it. */
  | { type: 'felled'; defId: string }
  /** A hero ends a move there, or is there when something opens, falls or changes; `all`: every hero on their feet stands in one of the areas. */
  | { type: 'enters'; area: string | string[]; all?: boolean }
  | { type: 'collapsed'; support?: string }
  /** A bearer leaves its load in its area, or a hero hands one in; `lost`: only those the enemy gets away with, or (false) only those handed in. */
  | { type: 'delivered'; pool: string; lost?: boolean }
  | { type: 'flag'; id: string }
  /** The clock runs out: replaces the usual defeat. */
  | { type: 'clock' }
  /** A gauge climbs to a value; or its warning comes or goes, or it breaks after its grace, which replaces the usual defeat. */
  | { type: 'gauge'; id: string; at?: number; is?: 'warned' | 'calmed' | 'broken' };

export type ConditionDef =
  | { type: 'flag'; id: string; not?: boolean }
  /** Rounds of this section, the first one being 1. */
  | { type: 'round'; from?: number; to?: number; every?: number }
  | { type: 'party'; min?: number; max?: number }
  | { type: 'act'; act: 1 | 2 }
  | { type: 'supports'; min?: number; max?: number }
  /** `share`: of the way to its end. */
  | { type: 'clock'; min?: number; share?: number }
  /** How the section before ended. */
  | { type: 'entered'; by: string[]; not?: boolean }
  | { type: 'alive'; defId: string; not?: boolean }
  /** One of these stands beside a cell of the point. */
  | { type: 'near'; defId: string; at: string; not?: boolean }
  | { type: 'gauge'; id: string; min?: number; max?: number }
  /** Loads handed in, lost, or still on the way. */
  | { type: 'cargo'; is: 'out' | 'lost' | 'left'; min?: number; max?: number }
  /** A prop has been used (`not`: it has not, or it has been shut again). */
  | { type: 'opened'; prop: string; not?: boolean }
  /** Some hero carries a token of that colour; `self`: whoever set the trigger off does. */
  | { type: 'token'; colour: TokenColour; self?: boolean }
  /** Some hero carries it; `self`: whoever set the trigger off does. */
  | { type: 'holding'; item: string; not?: boolean; self?: boolean };

export type ActionDef =
  | { type: 'say'; text: string; tone?: 'info' | 'danger' | 'system' | 'loot' }
  | { type: 'flag'; id: string; value?: boolean }
  /** `n` figures plus `perHero` for each hero beyond the second, within the size of their group. At a point, or beside the weakest pillar standing ('supports'). */
  | { type: 'spawn'; defId: string; at: string; n?: number; perHero?: number; role?: RoleDef; hp?: number; enter?: SpawnFrom; /** Where no hero sees them, as long as there is such a place. */ unseen?: boolean; /** Each of them takes one action as it arrives. */ acts?: boolean; /** Bears the enemy face of this relic here, whoever owns it in the campaign. */ relic?: string }
  /** Whoever was left standing in the section before arrives. */
  | { type: 'survivors'; at: string; enter?: SpawnFrom }
  /** A boss shows it has changed its mind: only seen, no rule. */
  | { type: 'turn'; defId: string }
  /** `quiet`: in view from the start, with no line in the chronicle. */
  | { type: 'reveal'; area: string | string[]; quiet?: boolean }
  | { type: 'wake'; defId: string }
  /** Doors, gates and levers by object id; closing a prop leaves it as before it was used. */
  | { type: 'open'; object: string } | { type: 'close'; object: string }
  /** `n` is how far it stands; `add`, how much further it goes. */
  | { type: 'objective'; id: string; n?: number; add?: number }
  | { type: 'goal'; id: string; n?: number }
  | { type: 'clock'; n: number }
  /** Moves a gauge by `n`; `ease` is taken off its next climb, once. */
  | { type: 'gauge'; id: string; n: number; ease?: number }
  /** The rite stains `n` squares near whoever set it off. */
  | { type: 'stain'; n: number }
  | { type: 'end'; by: 'heroes' | 'hollow'; outcome: string }
  | { type: 'crack'; support: string | 'weakest' | 'random'; n?: number }
  | { type: 'block'; cells: Cell[] } | { type: 'clear'; cells: Cell[] } | { type: 'flood'; cells: Cell[] }
  /** Fire reaches the loads lying in an area: it warns once, and the next time it takes them. */
  | { type: 'scorch'; area: string }
  /** Cells catch fire and set alight whoever walks them, until `out` puts them out. */
  | { type: 'burn'; cells: Cell[]; out?: boolean }
  /** On whoever set it off, or on everyone. */
  | { type: 'hurt'; n: number; all?: boolean } | { type: 'tire'; n: number; all?: boolean }
  | { type: 'status'; status: StatusId; rounds: number; all?: boolean }
  /** Around whoever set it off: every monster within reach loses `harm`, every hero gets back `heal` health and `rest` fatigue. */
  | { type: 'burst'; reach: number; harm: number; heal: number; rest: number }
  | { type: 'give'; item: string }
  /** `n` closed props of the pool turn out not to hold its first content. */
  | { type: 'ruleOut'; pool: string; n: number }
  /** Without `role`, it goes back to fighting as usual. */
  | { type: 'role'; defId: string; role?: RoleDef }
  /** Takes a figure to the first free cell of a point, rid of its conditions and healed: `whole`, or by the ♥ of these dice. */
  | { type: 'recall'; defId: string; at: string; whole?: boolean; heal?: DieType[] }
  /** Once for each hero on their feet (`downed`: for each one who is not), as whoever set it off. */
  | { type: 'each'; do: ActionDef[]; downed?: boolean }
  /** An attribute test of whoever set it off. */
  | { type: 'test'; attribute: Attribute; pass?: ActionDef[]; fail?: ActionDef[] }
  /** Carries whoever set it off to the first free cell of a point. */
  | { type: 'sweep'; at: string }
  /** What the pool holds is covered again and dealt anew, all but what has already been taken for good (its first content). */
  | { type: 'shuffle'; pool: string }
  /** The water takes a closed prop of the pool to the first free cell of a point and shows what it hides: the one the heroes marked, or any. */
  | { type: 'drift'; pool: string; at: string }
  | { type: 'later'; rounds: number; do: ActionDef[] };

export interface TriggerDef { id: string; on: TriggerOn; when?: ConditionDef[]; do: ActionDef[]; /** Every time, not only the first. */ repeat?: boolean }

/** What a monster does besides fighting. */
export type RoleDef =
  /** Holds an area: it fights from inside it and does not chase anyone out of it. */
  | { kind: 'guard'; area: string }
  /** Picks up props of a pool and takes them to an area. */
  | { kind: 'bearer'; pool: string; area: string }
  /** Goes for the pillars. */
  | { kind: 'wrecker' }
  /** Goes for whoever carries a load. */
  | { kind: 'hunter' }
  /** Makes for a point and stays beside it, striking whoever it finds within reach on the way. */
  | { kind: 'seeker'; at: string };

export const encounterOf = (map: GameMap): EncounterDef | undefined => map.def.mission?.encounter;
/** How a finished encounter ended: its outcome, and who keeps each of its relics. */
export function endingOf(s: GameState, map: GameMap) {
  const enc = encounterOf(map), told = (s.outcomes ?? []).filter((o) => o.startsWith(`${map.def.id}:`)).map((o) => o.slice(map.def.id.length + 1));
  if (!enc || !told.length) return null;
  return { outcome: told[0]!, ...enc.outcomes?.[told[0]!], goals: (enc.goals ?? []).map((g) => ({ ...g, done: told.includes(`goal:${g.id}`) })), prizes: prizesOf(enc, map.def.id, s.outcomes!) };
}
export const prizesOf = (enc: EncounterDef, mapId: string, outcomes: string[]) =>
  (enc.prizes ?? []).map((p) => ({ relic: p.relic, to: p.item && outcomes.includes(`${mapId}:carries:${p.item}`) ? 'heroes' as const : 'hollow' as const }));
/** Everything written in an encounter, however deep: actions, conditions, props, endings. */
function* written(v: unknown): Generator<Record<string, unknown>> {
  if (!v || typeof v !== 'object') return;
  yield v as Record<string, unknown>;
  for (const x of Object.values(v)) yield* written(x);
}
/** An item the encounter turns on (a condition, a lock, a prize or an ending asks for it), not just something it gives away. */
export const mattersIn = (enc: EncounterDef | undefined, item: string) =>
  !!ITEMS[item]?.quest || [...written(enc)].some((n) => n['type'] !== 'give' && (n['item'] === item || n['needs'] === item));
/** Whoever the encounter can bring out of a flame leaves in one, instead of leaving a body. */
export const burnsAway = (enc: EncounterDef | undefined, defId: string) =>
  [...written(enc)].some((n) => n['type'] === 'spawn' && n['enter'] === 'flame' && n['defId'] === defId);
/** Quest items fall where their bearer falls (ITEMS[..].quest). */
export const questItems = (u: Unit) => u.inventory.filter((i) => ITEMS[i]?.quest);
const T = (ctx: Ctx, id: string) => ref.text(ctx.map.def.id, id);
const standing = (s: GameState) => Object.values(s.objects).filter((o) => o.kind === 'support' && o.state !== 'fallen');
export const supportsLeft = (s: GameState) => standing(s).length;

// ---------------------------------------------------------------- setup

/** Puts the encounter's objects on the board. The dealing uses the game's own dice stream, so a seed always hides things alike. */
export function setupEncounter(s: GameState, map: GameMap): void {
  delete s.fired; delete s.pending; delete s.goals; delete s.flood; delete s.marked;
  setupGauges(s, map);
  setupBlaze(s, map);
  setupBulwark(s, map);
  setupLevy(s, map);
  const enc = encounterOf(map);
  if (!enc) return;
  if (enc.rite?.limit && s.clock) s.clock.limit = enc.rite.limit[Math.min(4, Math.max(2, heroes(s).length)) - 2]!;
  s.fired = [];
  const props = (enc.props ?? []).filter((p) => (p.party ?? 0) <= heroes(s).length);
  if (enc.goals?.length) s.goals = Object.fromEntries(enc.goals.map((g) => [g.id, 0]));
  const dealt: Record<string, string[]> = {};
  for (const [pool, ids] of Object.entries(enc.pools ?? {})) {
    const slots = props.filter((p) => p.pool === pool).length;
    const rest = ids.slice(1), hand = ids.slice(0, 1);
    while (hand.length < slots && rest.length) hand.push(rest.splice(randomInt(s, rest.length), 1)[0]!);
    dealt[pool] = [];
    while (hand.length) dealt[pool].push(hand.splice(randomInt(s, hand.length), 1)[0]!);
  }
  for (const p of props) {
    const holds = p.holds ?? (p.pool ? dealt[p.pool]?.pop() : undefined);
    s.objects[p.id] = { id: p.id, kind: 'cache', x: p.x, y: p.y, state: p.mark ? 'mark' : 'closed', look: p.look, ...(p.solid ? { solid: true } : {}), ...(p.pool ? { pool: p.pool } : {}), ...(holds ? { holds } : {}) };
  }
  setupCargo(s, map);
  setupTokens(s, map);
  for (const p of enc.supports ?? []) s.objects[p.id] = { id: p.id, kind: 'support', x: p.x, y: p.y, state: 'whole', hp: p.integrity, maxHp: p.integrity };
  for (const c of enc.rubble ?? []) s.objects[`bramble_${c.x}_${c.y}`] = { id: `bramble_${c.x}_${c.y}`, kind: 'bramble', x: c.x, y: c.y, state: 'fallen' };
}

/** Where hero `i` starts, by how the section before ended. */
export function entryCell(s: GameState, map: GameMap, i: number): Cell {
  const enc = encounterOf(map), id = s.entered ? enc?.entries?.[s.entered] : undefined;
  return (id ? enc!.points?.[id]?.[i] : undefined) ?? map.def.heroSpawns[i]!;
}

/** The line an encounter opens with for the way the party came in: what its start trigger says (null when it says nothing). */
export function entryText(def: MapDef, entered?: string): string | null {
  const said = def.mission?.encounter?.triggers?.find((x) => x.on.type === 'start' && x.when?.some((c) => c.type === 'entered' && !c.not && c.by.includes(entered ?? '')))?.do.find((a) => a.type === 'say');
  return said?.type === 'say' ? said.text : null;
}

// ---------------------------------------------------------------- triggers

type Fact = { type: 'start' | 'round' | 'hollow' | 'clock' } | { type: 'opened'; prop: string } | { type: 'killed' | 'felled'; defId: string } | { type: 'hurt'; defId: string; from: number; to: number }
  | { type: 'enters'; unit: Unit } | { type: 'collapsed'; support: string } | { type: 'delivered'; pool: string; lost?: boolean } | { type: 'flag'; id: string }
  | { type: 'gauge'; id: string; from: number; to: number; is?: 'warned' | 'calmed' | 'broken' };

const over = (s: GameState) => s.phase === 'victory' || s.phase === 'defeat';

function matches(ctx: Ctx, on: TriggerOn, f: Fact, by?: Unit): boolean {
  // whoever already stands there need not step out and in again once the way opens
  if (on.type !== f.type && !(on.type === 'enters' && ['opened', 'flag', 'killed'].includes(f.type))) return false;
  switch (on.type) {
    case 'opened': return on.prop === (f as { prop: string }).prop;
    case 'killed': case 'felled': return on.defId === (f as { defId: string }).defId;
    case 'hurt': { const h = f as { defId: string; from: number; to: number }; return on.defId === h.defId && h.from > on.below && h.to <= on.below; }
    case 'collapsed': return !on.support || on.support === (f as { support: string }).support;
    case 'delivered': { const d = f as Extract<Fact, { type: 'delivered' }>; return on.pool === d.pool && (on.lost === undefined || on.lost === !!d.lost); }
    case 'flag': return on.id === (f as { id: string }).id;
    case 'gauge': { const g = f as Extract<Fact, { type: 'gauge' }>; return on.id === g.id && (on.at !== undefined ? g.from < on.at && g.to >= on.at : !!on.is && on.is === g.is); }
    case 'enters': {
      const areas = [on.area].flat(), inside = (u: Unit) => areas.includes(ctx.map.areaAt(u.x, u.y, u.z) ?? '');
      const up = heroes(ctx.s).filter((h) => !h.downed && !h.hidden);
      const who = f.type === 'enters' ? f.unit : by;
      return on.all ? up.length > 0 && up.every(inside) : !!who && inside(who);
    }
    default: return true;
  }
}

export function holds(ctx: Ctx, c: ConditionDef, by?: Unit): boolean {
  const { s } = ctx;
  switch (c.type) {
    case 'flag': return !!s.flags[c.id] !== !!c.not;
    case 'round': { const n = s.round - (s.since ?? 1) + 1; return n >= (c.from ?? 1) && n <= (c.to ?? Infinity) && (!c.every || (n - (c.from ?? 0)) % c.every === 0); }
    case 'party': { const n = heroes(s).length; return n >= (c.min ?? 0) && n <= (c.max ?? Infinity); }
    case 'act': return (s.act ?? 1) === c.act;
    case 'supports': { const n = supportsLeft(s); return n >= (c.min ?? 0) && n <= (c.max ?? Infinity); }
    case 'clock': return (s.clock?.progress ?? 0) >= Math.max(c.min ?? 0, (c.share ?? 0) * (s.clock?.limit ?? Infinity));
    case 'gauge': { const n = s.gauges?.[c.id]?.n ?? 0; return n >= (c.min ?? 0) && n <= (c.max ?? Infinity); }
    case 'cargo': { const n = cargoCount(s, c.is); return n >= (c.min ?? 0) && n <= (c.max ?? Infinity); }
    case 'opened': return (s.objects[c.prop]?.state === 'open') !== !!c.not;
    case 'entered': return c.by.includes(s.entered ?? '') !== !!c.not;
    case 'near': return enemies(s).some((e) => !e.dead && e.defId === c.defId && beside(ctx.map, e, c.at)) !== !!c.not;
    case 'alive': return enemies(s).some((e) => !e.dead && e.defId === c.defId) !== !!c.not;
    case 'token': return (c.self ? by ? [by] : [] : heroes(s)).some((h) => h.tokens?.includes(c.colour));
    case 'holding': return (c.self ? by ? [by] : [] : heroes(s)).some((h) => h.inventory.includes(c.item)) !== !!c.not;
  }
}

/** Whether a figure stands beside a cell of a point. */
export const beside = (map: GameMap, u: Unit, at: string): boolean =>
  !!encounterOf(map)?.points?.[at]?.some((c) => distance(map, u, c) <= 1 && Math.abs(map.levelAt(c.x, c.y) - map.surfaceLevel(u.x, u.y, u.z)) <= 2);

/** Whose the burning trails are that no monster left behind (GameState.trails). */
export const FIRE = 'fire';

/** Triggers fired inside the outermost one. A world-creator map whose triggers feed each other stops here instead of hanging the game. */
let chain = 0, nested = 0;
const CHAIN_LIMIT = 100;

/** Runs every trigger the fact sets off. True when one of them answered it. */
export function fire(ctx: Ctx, f: Fact, by?: Unit): boolean {
  if (!nested) chain = 0;
  nested++;
  try { return fireAll(ctx, f, by); } finally { nested--; }
}
function fireAll(ctx: Ctx, f: Fact, by?: Unit): boolean {
  const enc = encounterOf(ctx.map);
  if (!enc?.triggers || over(ctx.s)) return false;
  const map = ctx.map, fired = (ctx.s.fired ??= []);
  let any = false;
  for (const t of enc.triggers) {
    if ((!t.repeat && fired.includes(t.id)) || !matches(ctx, t.on, f, by) || !(t.when ?? []).every((c) => holds(ctx, c, by))) continue;
    if (++chain > CHAIN_LIMIT) return any;
    if (!t.repeat) fired.push(t.id);
    any = true;
    run(ctx, t.do, by);
    if (over(ctx.s) || ctx.map !== map) return true; // the section ended in it
  }
  return any;
}

/** Actions put off for some rounds, at the start of the round they fall due. */
export function runPending(ctx: Ctx): void {
  const due = (ctx.s.pending ?? []).filter((p) => p.round <= ctx.s.round), map = ctx.map;
  if (!due.length) return;
  ctx.s.pending = ctx.s.pending!.filter((p) => p.round > ctx.s.round);
  for (const p of due) { if (over(ctx.s) || ctx.map !== map) return; run(ctx, p.do); }
}

export function run(ctx: Ctx, actions: ActionDef[], by?: Unit): void {
  const { s } = ctx, map = ctx.map, enc = encounterOf(map)!;
  const onto = (all?: boolean) => (all ? heroes(s).filter((h) => !h.downed && !h.hidden) : by && by.side === 'hero' && !by.downed ? [by] : []);
  for (const a of actions) {
    if (over(s) || ctx.map !== map) return;
    switch (a.type) {
      case 'say': pushLog(ctx, 'story', { text: T(ctx, a.text) }, a.tone ?? 'info'); break;
      case 'flag': {
        const was = !!s.flags[a.id];
        s.flags[a.id] = a.value ?? true;
        if (!was && s.flags[a.id]) fire(ctx, { type: 'flag', id: a.id }, by);
        break;
      }
      case 'spawn': {
        const n = (a.n ?? 0) + (a.perHero ?? 0) * Math.max(0, heroes(s).length - 2);
        const before = new Set(Object.keys(s.units));
        const listed = a.at === 'supports' ? standing(s).sort((p, q) => p.hp! - q.hp!).flatMap((o) => besideSupport(s, map, o)) : enc.points?.[a.at] ?? map.def.reinforcementSpawns;
        const dark = a.unseen ? listed.filter((c) => !heroes(s).some((h) => !h.downed && !h.hidden && hasLineOfSight(s, map, h, c))) : [];
        spawnAt(ctx, a.defId, n, [...dark, ...listed.filter((c) => !dark.includes(c))], a.enter);
        for (const u of Object.values(s.units)) if (!before.has(u.id)) {
          if (a.role) u.role = a.role;
          if (a.relic) { u.relic = a.relic; u.maxHp = u.hp = maxHpOf(u); }
          if (UNIT_DEFS[u.defId]?.hpPerHero) { u.bonusHp = UNIT_DEFS[u.defId]!.hpPerHero! * heroes(s).length; u.maxHp = u.hp = maxHpOf(u); }
          if (a.hp) u.hp = Math.max(1, Math.ceil(u.maxHp * a.hp));
        }
        if (a.acts) for (const u of Object.values(s.units)) if (!before.has(u.id) && !u.dead && !over(s)) runEnemyTurn(ctx, u, true);
        break;
      }
      case 'survivors':
        for (const [defId, n] of Object.entries(s.left ?? {})) spawnAt(ctx, defId, n, enc.points?.[a.at] ?? [], a.enter);
        delete s.left;
        break;
      case 'reveal': for (const id of [a.area].flat()) revealArea(ctx, id, a.quiet); break;
      case 'turn': { const u = enemies(s).find((e) => e.defId === a.defId && !e.dead); if (u) ctx.events.push({ type: 'bossPhase', unitId: u.id, phase: 'turn' }); break; }
      case 'wake': for (const e of enemies(s)) if (e.defId === a.defId) e.awake = true; break;
      case 'open': case 'close': {
        const o = s.objects[a.object];
        if (!o || (a.type === 'close' && unitAt(s, o.x, o.y, 0))) break;
        o.state = a.type === 'open' ? 'open' : 'closed';
        ctx.events.push({ type: 'object', objectId: o.id, state: o.state });
        if (a.type === 'open') for (const id of map.areasAround(o.x, o.y)) revealArea(ctx, id);
        break;
      }
      case 'objective': {
        // once done, the next one of the list takes its place; one already behind stays behind
        const list = map.def.objectives, i = list.findIndex((o) => o.id === a.id);
        if (i < list.findIndex((o) => o.id === s.objective.id)) break;
        const n = a.add ? Math.min(list[i]!.total, (s.objective.id === a.id ? s.objective.progress : 0) + a.add) : a.n ?? 0;
        setObjective(ctx, a.id, n);
        if (n >= list[i]!.total && list[i + 1]) setObjective(ctx, list[i + 1]!.id, 0);
        break;
      }
      case 'goal': {
        const g = enc.goals?.find((x) => x.id === a.id), total = g?.total ?? 1;
        if (!g || !s.goals || s.goals[g.id]! >= total) break;
        s.goals[g.id] = Math.min(total, s.goals[g.id]! + (a.n ?? 1));
        ctx.events.push({ type: 'goal', id: g.id, progress: s.goals[g.id]!, total });
        if (s.goals[g.id] === total) pushLog(ctx, 'goalDone', { goal: T(ctx, g.text) }, 'system');
        break;
      }
      case 'clock': advanceClock(ctx, a.n); break;
      case 'gauge': moveGauge(ctx, a.id, a.n, a.ease); break;
      case 'stain': stain(ctx, a.n, onto()); break;
      case 'end': endMission(ctx, a.by, a.outcome); return;
      case 'crack': {
        const up = standing(s);
        const o = a.support === 'weakest' ? up.sort((p, q) => p.hp! - q.hp!)[0] : a.support === 'random' ? up[up.length ? randomInt(s, up.length) : 0] : up.find((x) => x.id === a.support);
        if (o) crack(ctx, o, a.n ?? 1);
        break;
      }
      case 'block': for (const c of a.cells) dropRubble(ctx, c); break;
      case 'clear': for (const c of a.cells) {
        const id = `bramble_${c.x}_${c.y}`;
        if (!s.objects[id]) continue;
        delete s.objects[id];
        ctx.events.push({ type: 'object', objectId: id, state: 'cleared' });
      } break;
      case 'flood':
        for (const c of a.cells) (s.flood ??= {})[`${c.x},${c.y}`] = true;
        ctx.events.push({ type: 'flood', cells: a.cells });
        break;
      case 'scorch': scorchLoads(ctx, a.area); break;
      case 'burn': {
        const here = (t: Cell) => a.cells.some((c) => c.x === t.x && c.y === t.y);
        s.trails = [...(s.trails ?? []).filter((t) => t.by !== FIRE || !here(t)), ...(a.out ? [] : a.cells.map((c) => ({ x: c.x, y: c.y, by: FIRE })))];
        ctx.events.push({ type: 'fire', cells: a.cells, lit: !a.out });
        break;
      }
      case 'hurt': for (const h of onto(a.all)) dealDamage(ctx, h, a.n, 'encounter', true); break;
      case 'tire': for (const h of onto(a.all)) h.fatigue = Math.min(UNIT_DEFS[h.defId]!.stamina ?? 0, h.fatigue + a.n); break;
      case 'status': for (const h of onto(a.all)) addStatus(ctx, h, a.status, a.rounds); break;
      case 'burst': if (by) burst(ctx, by, a); break;
      case 'give': {
        const h = by?.side === 'hero' ? by : heroes(s).find((x) => !x.downed);
        if (!h) break;
        h.inventory.push(a.item);
        if (!ITEMS[a.item]?.quest) (s.found ??= []).push(a.item); // loot cards turn into gold at the end (REGLAMENTO §20.4.1)
        ctx.events.push({ type: 'loot', heroId: h.id, itemIds: [a.item] });
        pushLog(ctx, 'obtains', { hero: ref.unit(h), items: { list: [ref.item(a.item)] } }, 'loot');
        break;
      }
      case 'ruleOut': {
        const prize = enc.pools?.[a.pool]?.[0];
        const blind = Object.values(s.objects).filter((o) => o.pool === a.pool && o.state === 'closed' && !o.known && !o.dud && o.holds !== prize);
        for (let i = 0; i < a.n && blind.length; i++) {
          const o = blind.splice(randomInt(s, blind.length), 1)[0]!;
          o.dud = true;
          ctx.events.push({ type: 'object', objectId: o.id, state: o.state });
        }
        break;
      }
      case 'role': for (const e of enemies(s)) if (e.defId === a.defId && !e.dead) { if (a.role) e.role = a.role; else delete e.role; } break;
      case 'recall': {
        const u = enemies(s).find((e) => e.defId === a.defId && !e.dead), spots = enc.points?.[a.at] ?? [];
        const free = (c: Cell) => isWalkable(s, map, c.x, c.y, c.z) && [undefined, u].includes(unitAt(s, c.x, c.y, c.z ?? 0)) && (!u!.tail || !!tailFor(s, map, u!, c));
        const to = u && spots[0] && (spots.find(free) ?? nearestFree(ctx, spots[0], free));
        if (!u || !to) break;
        for (const st of [...u.statuses]) removeStatus(ctx, u, st.id);
        walkPath(ctx, u, [{ x: u.x, y: u.y, ...(u.z ? { z: u.z } : {}) }, to], 'teleport');
        u.awake = true;
        if (a.whole || a.heal?.length) heal(ctx, u, u, a.whole ? maxHpOf(u) : Math.max(1, countSymbols(rollDice(s, a.heal!)).damage));
        break;
      }
      case 'each': for (const h of heroes(s).filter((x) => !!x.downed === !!a.downed)) run(ctx, a.do, h); break;
      case 'test': { const h = onto()[0]; if (h) run(ctx, (attributeTest(ctx, h, a.attribute) ? a.pass : a.fail) ?? [], h); break; }
      case 'sweep': {
        const h = onto()[0], to = h && enc.points?.[a.at]?.find((c) => isWalkable(s, map, c.x, c.y) && !unitAt(s, c.x, c.y, 0));
        if (h && to) { ctx.events.push({ type: 'moved', unitId: h.id, path: [{ x: h.x, y: h.y }, to], mode: 'swept' }); h.x = to.x; h.y = to.y; delete h.z; }
        break;
      }
      case 'shuffle': {
        const prize = enc.pools?.[a.pool]?.[0], props = Object.values(s.objects).filter((o) => o.pool === a.pool && !(o.state === 'open' && o.holds === prize));
        const hand = props.map((o) => o.holds);
        for (const o of props) {
          o.holds = hand.splice(randomInt(s, hand.length), 1)[0];
          o.state = 'closed'; delete o.known; delete o.dud;
          ctx.events.push({ type: 'object', objectId: o.id, state: 'closed' });
        }
        break;
      }
      case 'drift': {
        const left = adrift(s, map, a), o = left.find((x) => x.id === s.marked) ?? left[left.length > 1 ? randomInt(s, left.length) : 0];
        delete s.marked;
        const to = o && enc.points?.[a.at]?.find((c) => isWalkable(s, map, c.x, c.y) && !objectAt(s, c.x, c.y));
        if (!o || !to) break;
        const from = { x: o.x, y: o.y }, def = enc.props?.find((p) => p.id === o.id), holds = enc.contents?.[o.holds ?? ''];
        Object.assign(o, { x: to.x, y: to.y, known: true });
        ctx.events.push({ type: 'drifted', objectId: o.id, from, to: { x: to.x, y: to.y } });
        if (def && holds) pushLog(ctx, 'cacheDrifts', { name: T(ctx, def.name), text: T(ctx, holds.text) }, 'danger');
        break;
      }
      case 'later': (s.pending ??= []).push({ round: s.round + a.rounds, do: a.do }); break;
    }
  }
}

/** What the water may still take on the Hollow's turn (`drift`): the closed props of the pool it has not taken yet. */
export function adrift(s: GameState, map: GameMap, d = driftOf(map)): MapObject[] {
  const to = d && encounterOf(map)?.points?.[d.at];
  return d ? Object.values(s.objects).filter((o) => o.pool === d.pool && o.state === 'closed' && !to?.some((c) => c.x === o.x && c.y === o.y)) : [];
}
const driftOf = (map: GameMap) => encounterOf(map)?.triggers?.filter((t) => t.on.type === 'hollow').flatMap((t) => t.do).find((a) => a.type === 'drift');

// ---------------------------------------------------------------- objects

/** A hero searches a prop: the action is spent, the test decides, and what it holds happens. */
export function openCache(ctx: Ctx, hero: Unit, o: MapObject): void {
  const enc = encounterOf(ctx.map)!, def = enc.props?.find((p) => p.id === o.id);
  if (def?.test && !attributeTest(ctx, hero, def.test)) {
    pushLog(ctx, 'cacheResists', { hero: ref.unit(hero), name: T(ctx, def.name) }, 'info');
    if (def.fail) run(ctx, def.fail, hero);
    return;
  }
  const content = o.holds ? enc.contents?.[o.holds] : undefined;
  if (!def?.repeat) { o.state = 'open'; o.known = true; }
  else if (def.rests) { o.state = 'resting'; o.until = ctx.s.round + def.rests; }
  ctx.events.push({ type: 'object', objectId: o.id, state: o.state, byId: hero.id });
  if (content) {
    pushLog(ctx, 'story', { text: T(ctx, content.text) }, content.do?.some((a) => a.type === 'give') ? 'loot' : 'info');
    run(ctx, content.do ?? [], hero);
  } else if (!def?.repeat && o.holds && ITEMS[o.holds]) {
    // a quest item that fell with its bearer
    hero.inventory.push(o.holds);
    ctx.events.push({ type: 'loot', heroId: hero.id, itemIds: [o.holds] });
    pushLog(ctx, 'obtains', { hero: ref.unit(hero), items: { list: [ref.item(o.holds)] } }, 'loot');
    delete ctx.s.objects[o.id];
  }
  fire(ctx, { type: 'opened', prop: o.id }, hero);
}

/** Start of a round: what was resting answers again. */
export function wakeProps(ctx: Ctx): void {
  for (const o of Object.values(ctx.s.objects)) if (o.state === 'resting' && o.until! <= ctx.s.round) {
    o.state = 'closed'; delete o.until;
    ctx.events.push({ type: 'object', objectId: o.id, state: 'closed' });
  }
}

/** Where what `u` lets go of comes to rest: objects lie on the ground, so off the roof of a cave it rolls to the nearest open cell. */
const onGround = (ctx: Ctx, u: Unit): Cell => (u.z && ctx.map.hasRoof(u.x, u.y) ? nearestFree(ctx, u, (c) => !ctx.map.hasRoof(c.x, c.y)) : undefined) ?? u;

/** Quest items a felled hero carried lie where they fell, for anyone to pick up. */
export function dropQuestItems(ctx: Ctx, u: Unit): void {
  for (const item of questItems(u)) {
    u.inventory.splice(u.inventory.indexOf(item), 1);
    const at = onGround(ctx, u);
    ctx.s.objects[`drop_${item}`] = { id: `drop_${item}`, kind: 'cache', x: at.x, y: at.y, state: 'closed', look: 'satchel', holds: item, known: true };
    ctx.events.push({ type: 'object', objectId: `drop_${item}`, state: 'closed' });
    pushLog(ctx, 'questDropped', { unit: ref.unit(u), item: ref.item(item) }, 'danger');
  }
}

/** A pillar loses integrity; at 0 it comes down. */
export function crack(ctx: Ctx, o: MapObject, n: number): void {
  if (o.kind !== 'support' || o.state === 'fallen') return;
  o.hp = Math.max(0, o.hp! - n);
  o.state = o.hp === 0 ? 'fallen' : o.hp <= o.maxHp! / 2 ? 'cracked' : 'whole';
  ctx.events.push({ type: 'object', objectId: o.id, state: o.state });
  if (o.hp > 0) { pushLog(ctx, 'supportCracks', { n: o.hp, total: o.maxHp! }, 'danger'); return; }
  pushLog(ctx, 'supportFalls', {}, 'danger');
  ctx.events.push({ type: 'collapse', x: o.x, y: o.y });
  for (const u of Object.values(ctx.s.units)) if (!u.dead && !u.downed && !u.z && !u.hidden && chebyshev(u, o) <= 1 && !attributeTest(ctx, u, 'instinct')) dealDamage(ctx, u, 2, 'collapse', true);
  const map = ctx.map;
  run(ctx, encounterOf(map)?.supports?.find((p) => p.id === o.id)?.fall ?? []);
  if (ctx.map === map) fire(ctx, { type: 'collapsed', support: o.id });
}

/** A hero props a pillar up: a Strength test gives it back one point of integrity. */
export function shore(ctx: Ctx, hero: Unit, o: MapObject): void {
  if (!attributeTest(ctx, hero, 'strength')) { pushLog(ctx, 'shoreFails', { hero: ref.unit(hero) }, 'info'); return; }
  o.hp = Math.min(o.maxHp!, o.hp! + 1);
  o.state = o.hp <= o.maxHp! / 2 ? 'cracked' : 'whole';
  ctx.events.push({ type: 'object', objectId: o.id, state: o.state, byId: hero.id });
  pushLog(ctx, 'shored', { hero: ref.unit(hero), n: o.hp, total: o.maxHp! }, 'info');
}

/** Debris fills a cell: whoever stood there is hurt and pushed out, and nobody walks or sees through it. */
function dropRubble(ctx: Ctx, c: Cell): void {
  const { s, map } = ctx, id = `bramble_${c.x}_${c.y}`;
  if (s.objects[id] || objectAt(s, c.x, c.y, ['support'])) return;
  const u = unitAt(s, c.x, c.y, 0);
  s.objects[id] = { id, kind: 'bramble', x: c.x, y: c.y, state: 'fallen' };
  ctx.events.push({ type: 'object', objectId: id, state: 'fallen' });
  if (!u) return;
  const to = nearestFree(ctx, u, (k) => map.floorOf(k.x, k.y) === map.floorOf(u.x, u.y));
  if (to) { ctx.events.push({ type: 'moved', unitId: u.id, path: [{ x: u.x, y: u.y }, to], mode: 'knockback' }); u.x = to.x; u.y = to.y; }
  if (!u.downed) dealDamage(ctx, u, 2, 'collapse', true);
}

/** A bearer's load goes where it goes. */
export function carryLoad(ctx: Ctx, u: Unit): void {
  const o = u.carries ? ctx.s.objects[u.carries] : undefined;
  if (o) { o.x = u.x; o.y = u.y; }
}
/** Dropped by a bearer that falls or gets where it was going. */
export function dropLoad(ctx: Ctx, u: Unit): void {
  const o = u.carries ? ctx.s.objects[u.carries] : undefined;
  delete u.carries;
  if (!o) return;
  // a load never lies under whoever dropped it, nor on top of something else
  const at = o.kind === 'load' ? nearestFree(ctx, u, (c) => !objectAt(ctx.s, c.x, c.y) && !ctx.map.hasRoof(c.x, c.y) && Math.abs(ctx.map.levelAt(c.x, c.y) - ctx.map.levelAt(u.x, u.y)) <= 1) ?? onGround(ctx, u) : onGround(ctx, u);
  o.x = at.x; o.y = at.y; o.state = 'closed';
  ctx.events.push({ type: 'object', objectId: o.id, state: 'closed' });
}

/** Free cells beside a pillar a wrecker can strike it from. */
export const besideSupport = (s: GameState, map: GameMap, o: MapObject): Cell[] =>
  ORTHOGONAL.map((d) => ({ x: o.x + d.x, y: o.y + d.y })).filter((c) => isWalkable(s, map, c.x, c.y) && !unitAt(s, c.x, c.y));

/** Everything a map's encounter names must exist; readable problems for the editor and the tests. */
export function encounterProblems(map: GameMap): string[] {
  const enc = encounterOf(map), out: string[] = [];
  if (!enc) return out;
  const areas = new Set(map.def.areas.map((a) => a.id)), goals = new Set((enc.goals ?? []).map((g) => g.id)), supports = new Set((enc.supports ?? []).map((x) => x.id));
  const need = (ok: boolean, what: string) => { if (!ok) out.push(`Encuentro: ${what}.`); };
  const text = (id: string) => need(!!enc.texts?.[id]?.es && !!enc.texts[id]!.en, `falta el texto «${id}» en español o en inglés`);
  const area = (id: string) => need(areas.has(id), `el área «${id}» no existe`);
  const unit = (id: string) => need(UNIT_DEFS[id]?.side === 'enemy', `enemigo desconocido «${id}»`);
  const cells = (cs: Cell[]) => { for (const c of cs) need(map.inBounds(c.x, c.y), `la casilla ${c.x},${c.y} está fuera del mapa`); };
  const point = (id: string) => need(!!enc.points?.[id]?.length, `el punto «${id}» no existe`);
  const role = (r?: RoleDef) => { if (r) need(['guard', 'bearer', 'wrecker', 'hunter', 'seeker'].includes(r.kind), `papel desconocido «${(r as { kind: unknown }).kind}»`); if (r?.kind === 'guard' || r?.kind === 'bearer') area(r.area); if (r?.kind === 'seeker') point(r.at); if (r?.kind === 'bearer') need(!!enc.pools?.[r.pool] || enc.cargo?.id === r.pool, `el grupo «${r.pool}» no existe`); };
  const gauge = (id: string) => need(gaugesOf(map).some((g) => g.id === id), `el medidor «${id}» no existe`);
  const amounts = (x: object) => { for (const [k, v] of Object.entries(x)) if (['n', 'add', 'share', 'perHero', 'hp', 'rounds', 'min', 'max', 'from', 'to', 'every', 'below', 'at', 'ease'].includes(k) && typeof v !== 'string') need(Number.isFinite(v), `«${k}» debe ser un número`); };
  const actions = (list: ActionDef[] = []): void => { for (const a of list) { amounts(a); switch (a.type) {
    case 'flag': need(!!a.id, 'una marca no tiene nombre'); break;
    case 'stain': case 'clock': case 'hurt': case 'tire': if (a.type === 'stain') need(!!enc.rite, 'manchar el suelo necesita un rito'); need(Number.isFinite(a.n), `«${a.type}» necesita una cantidad`); break;
    case 'end': need(['heroes', 'hollow'].includes(a.by) && !!a.outcome, 'un final necesita ganador y desenlace'); break;
    case 'status': need(['burning', 'immobilized', 'poisoned', 'stunned', 'shielded', 'blessed', 'weakened', 'taunting'].includes(a.status), `estado desconocido «${a.status}»`); break;
    case 'gauge': gauge(a.id); need(Number.isFinite(a.n), '«gauge» necesita una cantidad'); break;
    default: need(false, `acción desconocida «${(a as { type: unknown }).type}»`); break;
    case 'say': text(a.text); break;
    case 'spawn': unit(a.defId); need(!!enc.points?.[a.at] || (a.at === 'supports' && !!enc.supports?.length), `el punto «${a.at}» no existe`); need(!a.enter || ['grave', 'flame', 'road'].includes(a.enter), `llegada desconocida «${a.enter}»`); need(!a.relic || !!ITEMS[a.relic]?.relic, `reliquia desconocida «${a.relic}»`); role(a.role); break;
    case 'survivors': need(!!enc.points?.[a.at], `el punto «${a.at}» no existe`); break;
    case 'reveal': [a.area].flat().forEach(area); break;
    case 'recall': unit(a.defId); point(a.at); need((a.heal ?? []).every((d) => DICE[d]?.kind === 'power'), 'volver a un punto cura del todo o con dados de potencia'); break;
    case 'each': actions(a.do); break;
    case 'wake': case 'turn': unit(a.defId); break;
    case 'role': unit(a.defId); role(a.role); break;
    case 'scorch': area(a.area); need(!!enc.cargo, 'chamuscar la carga necesita una carga'); break;
    case 'open': case 'close': need(map.initialObjects().some((o) => o.id === a.object) || !!enc.props?.some((p) => p.id === a.object), `el objeto «${a.object}» no existe`); break;
    case 'objective': need(map.def.objectives.some((o) => o.id === a.id), `el objetivo «${a.id}» no existe`); break;
    case 'goal': need(goals.has(a.id), `el objetivo opcional «${a.id}» no existe`); break;
    case 'crack': need(['weakest', 'random'].includes(a.support) || supports.has(a.support), `el pilar «${a.support}» no existe`); break;
    case 'block': case 'clear': case 'flood': case 'burn': cells(a.cells); break;
    case 'burst': need([a.reach, a.harm, a.heal, a.rest].every((n) => Number.isInteger(n) && n >= 0), 'un estallido necesita alcance, daño, vida y aliento'); break;
    case 'give': need(!!ITEMS[a.item], `objeto desconocido «${a.item}»`); break;
    case 'ruleOut': need(!!enc.pools?.[a.pool], `el grupo «${a.pool}» no existe`); break;
    case 'test': need(['strength', 'knowledge', 'will', 'instinct'].includes(a.attribute), `atributo desconocido «${a.attribute}»`); actions(a.pass); actions(a.fail); break;
    case 'sweep': need(!!enc.points?.[a.at], `el punto «${a.at}» no existe`); break;
    case 'shuffle': need(!!enc.pools?.[a.pool], `el grupo «${a.pool}» no existe`); break;
    case 'drift': need(!!enc.pools?.[a.pool], `el grupo «${a.pool}» no existe`); need(!!enc.points?.[a.at], `el punto «${a.at}» no existe`); break;
    case 'later': need(Number.isFinite(a.rounds), '«later» necesita rondas'); actions(a.do); break;
  } } };
  const conditions = (list: ConditionDef[] = []) => { for (const c of list) { amounts(c); if (c.type === 'token') need(!!enc.tokens && TOKEN_COLOURS.includes(c.colour), `ninguna ficha es de color «${c.colour}»`); need(['flag', 'round', 'party', 'act', 'supports', 'clock', 'entered', 'alive', 'holding', 'gauge', 'cargo', 'opened', 'near', 'token'].includes(c.type), `condición desconocida «${c.type}»`); if (c.type === 'opened') need(!!enc.props?.some((p) => p.id === c.prop), `el objeto «${c.prop}» no existe`); if (c.type === 'alive' || c.type === 'near') unit(c.defId); if (c.type === 'near') point(c.at); if (c.type === 'gauge') gauge(c.id); if (c.type === 'cargo') need(!!enc.cargo, 'contar la carga necesita una carga'); if (c.type === 'holding') need(!!ITEMS[c.item], `objeto desconocido «${c.item}»`); } };
  const ids = [...(enc.props ?? []), ...(enc.supports ?? [])], own = new Set(map.initialObjects().map((o) => o.id));
  for (const p of ids) need(!own.has(p.id), `«${p.id}» ya es el nombre de otro objeto del mapa`);
  for (const p of enc.props ?? []) need(PROP_LOOKS.includes(p.look), `aspecto desconocido «${p.look}»`);
  for (const p of enc.supports ?? []) {
    need(Number.isInteger(p.integrity) && p.integrity > 0, `el pilar «${p.id}» necesita una integridad de 1 o más`);
    need(![...map.def.heroSpawns, ...Object.values(enc.points ?? {}).flat()].some((c) => !c.z && c.x === p.x && c.y === p.y), `el pilar «${p.id}» está sobre una casilla de llegada`);
  }
  need(new Set(ids.map((x) => x.id)).size === ids.length, 'hay objetos con el mismo id');
  need(new Set((enc.triggers ?? []).map((t) => t.id)).size === (enc.triggers ?? []).length, 'hay disparadores con el mismo id');
  for (const p of ids) need(map.inBounds(p.x, p.y) && map.terrainAt(p.x, p.y).walk, `«${p.id}» no está sobre una casilla transitable`);
  for (const p of enc.props ?? []) {
    text(p.name); actions(p.fail);
    if (p.holds) need(!!enc.contents?.[p.holds], `el contenido «${p.holds}» no existe`);
    if (p.pool) need(!!enc.pools?.[p.pool], `el grupo «${p.pool}» no existe`);
    if (p.needs) need(!!ITEMS[p.needs], `objeto desconocido «${p.needs}»`);
    if (p.rests !== undefined) need(!!p.repeat && Number.isInteger(p.rests) && p.rests > 0, `«${p.id}» solo puede descansar si se usa más de una vez, y rondas enteras`);
  }
  for (const g of gaugesOf(map)) {
    text(g.name);
    need(g.max > 0 && [g.max, g.start ?? 0, g.perRound ?? 0, g.perHero ?? 0, g.grace ?? 0, ...Object.values(g.entered ?? {})].every((n) => Number.isFinite(n) && n >= 0), `las cantidades del medidor «${g.id}» deben ser números de 0 o más, y su tope mayor que 0`);
    need(!g.warn || (g.warn.below <= g.warn.at && g.warn.at <= g.max), `el aviso del medidor «${g.id}» se levanta por debajo de donde salta`);
    if (!g.keeper) continue;
    unit(g.keeper.by);
    need(!!UNIT_DEFS[g.keeper.by]?.abilities.some((id) => ABILITIES[id]?.special === 'channel'), `«${g.keeper.by}» no tiene ninguna carta para alimentar el medidor`);
    need(g.keeper.gain > 0 && g.keeper.breaks.length === 3 && g.keeper.breaks.every((n) => n > 0), `lo que añade y lo que rompe a quien guarda «${g.id}» debe ser mayor que 0`);
  }
  need(new Set(gaugesOf(map).map((g) => g.id)).size === gaugesOf(map).length, 'hay medidores con el mismo id');
  sinkingProblems(map, need);
  tokensProblems(map, need, text, actions);
  undyingProblems(map, need);
  if (enc.sealed) text(enc.sealed);
  if (enc.cargo) {
    const c = enc.cargo;
    text(c.name);
    need(!!c.id && !enc.pools?.[c.id], 'la carga necesita un nombre que no sea el de un grupo');
    need(c.at.length > 0 && c.at.every((l) => l.length > 0), 'cada bulto de la carga necesita al menos una casilla');
    for (const p of c.at.flat()) need(map.inBounds(p.x, p.y) && map.terrainAt(p.x, p.y).walk && !!map.areaAt(p.x, p.y), `un bulto está en ${p.x},${p.y}, que no se pisa o no pertenece a ningún área`);
    for (const id of [...c.stations, ...handIns(c)]) need(!!enc.props?.some((p) => p.id === id), `la carga pasa por «${id}», que no existe`);
  }
  if (enc.blaze) { for (const id of [...enc.blaze.sites.map((b) => b.name), ...(enc.blaze.help ? [enc.blaze.help.name] : [])]) text(id); for (const p of blazeProblems(map, enc.blaze)) need(false, p); }
  if (enc.bulwark) { text(enc.bulwark.name); for (const p of bulwarkProblems(map, enc.bulwark)) need(false, p); }
  if (enc.levy) for (const p of levyProblems(map, enc.levy)) need(false, p);
  for (const [id, list] of Object.entries(enc.pools ?? {})) {
    need(list.length > 0, `el grupo «${id}» está vacío`);
    for (const c of list) need(!!enc.contents?.[c], `el contenido «${c}» no existe`);
  }
  for (const c of Object.values(enc.contents ?? {})) { text(c.text); actions(c.do); }
  for (const g of enc.goals ?? []) text(g.text);
  for (const o of Object.values(enc.outcomes ?? {})) { text(o.title); text(o.text); need(!o.scene || END_SCENES.includes(o.scene), `escena final desconocida «${o.scene}»`); need(!o.at || map.initialObjects().some((x) => x.id === o.at), `el final busca una puerta desconocida «${o.at}»`); need(!o.item || !!ITEMS[o.item], `el final pide un objeto desconocido «${o.item}»`); }
  for (const [id, at] of Object.entries(enc.flees ?? {})) need(!!UNIT_DEFS[id] && !!enc.points?.[at], `«${id}» huye a un punto desconocido «${at}»`);
  for (const p of enc.prizes ?? []) need(!!ITEMS[p.relic]?.relic && (!p.item || !!ITEMS[p.item]?.quest), `premio desconocido «${p.relic}»`);
  const r = enc.rite;
  need(!!r === (map.def.clock?.rule === 'rite'), 'un rito necesita el reloj «rite», y ese reloj un rito');
  if (r) {
    unit(r.by); area(r.area); unit(r.blood.rises); r.blood.spare.forEach(area); if (r.shield) unit(r.shield.by);
    need(!!UNIT_DEFS[r.by]?.abilities.some((id) => ['offering', 'invocation'].includes(ABILITIES[id]?.special ?? '')), `«${r.by}» no tiene ninguna carta de ofrenda o invocación`);
    need([r.minor.cost, r.minor.gain, r.major.gain, r.keeps, r.blood.minor, r.blood.major, r.blood.perHero, r.blood.most, r.blood.tire, ...r.blood.near, ...(r.limit ?? []), r.shield?.most ?? 0].every((n) => Number.isInteger(n) && n >= 0) && r.minor.gain > 0 && r.keeps > 0, 'las cantidades del rito deben ser enteros, con avance y vida mínima mayores que 0');
    need(!r.limit || (r.limit.length === 3 && r.limit.every((n) => n > 0)), 'el límite del rito son tres números, para 2, 3 y 4 héroes');
    for (const m of r.blood.mild ?? []) { conditions(m.when); m.spare?.forEach(area); need([m.minor, m.major, m.perHero, m.most].every((n) => n === undefined || (Number.isInteger(n) && n >= 0)), 'las casillas de la sangre más floja deben ser enteros de 0 o más'); }
    need(r.major.dice.length > 0 && r.major.dice.every((d) => DICE[d]?.kind === 'power'), 'la gran invocación tira dados de potencia');
  }
  for (const g of enc.gifts ?? []) {
    unit(g.defId); conditions(g.when); if (g.text) text(g.text);
    need(g.cover === undefined || (Number.isInteger(g.cover) && g.cover > 0), `lo que cubre a «${g.defId}» debe ser un entero mayor que 0`);
    need([...(g.dodge ?? []), ...(g.blink ?? [])].every((d) => DICE[d]?.kind === 'defense'), `«${g.defId}» se desvanece con dados de defensa`);
  }
  for (const x of enc.supports ?? []) actions(x.fall);
  for (const [id, cs] of Object.entries(enc.points ?? {})) for (const c of cs) need(map.inBounds(c.x, c.y) && (c.z ? map.hasDeck(c.x, c.y) : map.terrainAt(c.x, c.y).walk), `el punto «${id}» (${c.x},${c.y}) no es transitable`);
  for (const id of Object.values(enc.entries ?? {})) need((enc.points?.[id]?.length ?? 0) >= 4, `la entrada «${id}» necesita 4 casillas`);
  cells(enc.rubble ?? []);
  for (const t of enc.triggers ?? []) {
    if (t.on.type === 'enters') [t.on.area].flat().forEach(area);
    if (t.on.type === 'opened') need(!!enc.props?.some((p) => p.id === (t.on as { prop: string }).prop), `el objeto «${t.on.prop}» no existe`);
    if (t.on.type === 'killed' || t.on.type === 'felled' || t.on.type === 'hurt') unit(t.on.defId);
    if (t.on.type === 'gauge') { gauge(t.on.id); need((t.on.at === undefined) !== (t.on.is === undefined), 'un disparador de medidor espera un valor o un aviso, no los dos'); }
    if (t.on.type === 'collapsed' && t.on.support) need(supports.has(t.on.support), `el pilar «${t.on.support}» no existe`);
    need(['start', 'round', 'hollow', 'opened', 'killed', 'felled', 'hurt', 'enters', 'collapsed', 'delivered', 'flag', 'clock', 'gauge'].includes(t.on.type), `suceso desconocido «${t.on.type}»`);
    conditions(t.when);
    actions(t.do);
  }
  // a figure wakes when its area is discovered: outside every area it would sleep through the whole match
  for (const e of map.def.enemies) { role(e.role); need(!!map.areaAt(e.x, e.y, e.z), `«${e.defId}» (${e.x},${e.y}) no está en ningún área y no despertaría nunca`); }
  return out;
}
