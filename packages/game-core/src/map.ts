import { ESCORT } from './content/acolyte-road';
import { RELLEGAR, SARADYN } from './content/saradyn';
import { CRIMSON_LITURGY } from './content/crimson-liturgy';
import { CRUCIBLE_CHAMBER, CRUCIBLE_OBSERVATORY } from './content/crucible-pact';
import { CALDERA_ARCHIVE, CALDERA_THRESHOLD } from './content/caldera-archive';
import { CALADEN_BRIDGE, CALADEN_VILLAGE } from './content/caladen';
import { SARADYN_BURNING } from './content/saradyn-llamas';
import { RELLEGAR_ARCHIVES, RELLEGAR_FORD } from './content/rellegar-ruins';
import { WRECKAGE } from './content/wreckage';
import type { Cell, GameState, MapObject, ObjectKind } from './types';
import type { Biome } from './content/beasts';
import type { EncounterDef, RoleDef } from './encounter';
import { ENVIRONMENT_PRESETS, type UndergroundEnvironment } from './environment';
import { CRYPT_MAP } from './content/crypt';
import { FORGES_MAP } from './content/forges';
import { SANCTUM_MAP } from './content/sanctum';
import { FOREST_ROAD_MAP, FOREST_TREE_MAP } from './content/forest';
import { VAULT_MAP } from './content/vault';
import { RAVEN_TOWER_1_MAP, RAVEN_TOWER_2_MAP, RAVEN_TOWER_3_MAP } from './content/raven-tower';
import { BREACH_MAP } from './content/breach';
import { FOUNDRY_CHANNEL_MAP, FOUNDRY_CRUCIBLE_MAP } from './content/foundry';
import { RAVEN_PASS_MAP } from './content/raven-pass';
import BROKEN_TOWER from './content/broken-tower.json';
import { GALLERY_MAP, GATE_SLOPE_MAP, HOUNDS_MAP, STREETS_MAP } from './content/skirmishes';
import { withRavenIslets } from './content/raven-islets';
import { MINES_GALLERIES_MAP, MINES_VEIN_MAP } from './content/mines';
import { SCRIPTORIUM_ARCHIVES_MAP, SCRIPTORIUM_ECHO_MAP } from './content/scriptorium';
import { PROCESSION_CAUSEWAY_MAP, PROCESSION_PITS_MAP } from './content/procession';
import { WATCHTOWER_LANTERN_MAP, WATCHTOWER_STAIR_MAP } from './content/watchtower';
import { ROOTBRIDGE_GULLY_MAP, ROOTBRIDGE_HEART_MAP } from './content/rootbridge';
import { LASTFIRE_ALTAR_MAP, LASTFIRE_DESCENT_MAP, THRONE_CITY_MAP, THRONE_HALL_MAP } from './content/finales';

export interface MapDef {
  id: string;
  name: string;
  rows: string[];
  /** `floor`: the area belongs to that floor only; without it, to every floor over and under its cells. */
  /** `of`: one more piece of that other area, for a room that no single rectangle covers; they come into view as one. */
  areas: { id: string; name: string; rect: { x0: number; y0: number; x1: number; y1: number }; floor?: Floor; of?: string }[];
  startArea: string;
  heroSpawns: Cell[];
  /** Party's entrance (arrival.ts): spawn slots in the order they come, and seconds between them. Absent = party order. */
  arrival?: { order?: number[]; gap?: number };
  /** `role`: what it does besides fighting; `party`: comes only with that many heroes or more; `extraHp`: health over its sheet's with 2, 3 and 4 heroes. */
  enemies: { defId: string; x: number; y: number; z?: number; role?: RoleDef; party?: number; extraHp?: [number, number, number] }[];
  /** Names this mission gives its monsters, by kind (reinforcements too) and the same in every language. Title, lore and boss lines
   *  tell the sheet's own story, so a renamed kind goes without them. */
  names?: Record<string, string>;
  /** A fight put together when the game starts, by the place, the party and the seed (muster.ts), gathered around `at`. */
  muster?: { biome: Biome; at: Cell; radius?: number };
  reinforcementSpawns: Cell[];
  loot: Record<string, string[]>;
  /** Things that only dress. Siege pieces (web: art/siege.ts) may stand between cells, on a surface `z`, turned a further `turn` degrees. */
  decor: { kind: string; x: number; y: number; face: 'N' | 'S' | 'E' | 'W'; z?: number; turn?: number; scale?: number }[];
  objectives: { id: string; text: string; total: number }[];
  /** What advances the Hollow's clock: every round, each Hollow turn the boss stands free of heroes, each Hollow turn a cultist
   *  holds a rune, or twice each Hollow turn while a raider holds the raided area (MissionDef.relief). */
  clock?: { rule: 'round' | 'bossFree' | 'ritual' | 'raid' | 'rite'; limit: number };
  /** Revealing this area turns 'explore' into 'seals'. */
  keyArea: string;
  /** Area guarded by the boss (summons and the AI count guards here). */
  bossArea: string;
  /** A defending boss holds the room even if targets retreat down the stairs. */
  holdBossArea?: boolean;
  /** First chronicle line. */
  intro: string;
  /** Underground HD-2D backdrop, contour and atmosphere (environment.ts). Presentation only; absent = plain dungeon. */
  underground?: UndergroundEnvironment;
  /** Presentation only: which areas get the water surface, mist, magic motes and big rune circles. */
  features?: { water?: string; mist?: string; motes?: string; runeCircles?: { x: number; y: number; area: string }[] };
  /** Mission rules beyond explore → seals → boss (MISIONES §6). */
  mission?: MissionDef;
  /** Areas with a parapet all round: a push against it hurts as against a wall, and throws nobody down. */
  parapets?: string[];
  /** Height level of every cell, one character in the shape of `rows` (levelOf): 0–9, and a–i for -1 to -9 under the ground; absent
   *  = flat. One level is LEVEL_HEIGHT world units. */
  elevation?: string[];
  /** Second walkable surface over the ground (bridge decks, upper floors), in the shape of `rows`: a digit is the deck's level,
   *  any other character no deck. A figure on it has z 1; the ground below stays its own surface (MapDef.rows). */
  deck?: string[];
  /** A full upper storey uses + for walkable rooms and # for solid masonry in deck. A capital letter is a piece of
   *  furniture on the storey floor (render/art/tower-pieces.ts): nobody stands there, sight passes over it. */
  storeyLevel?: number;
  /** Platforms between two heights: each cell of `low` is joined to the one of `high` in its place, beside it, while the lift runs.
   *  They stand still until an encounter opens them (`open`), and heroes and monsters ride them alike. */
  lifts?: { id: string; low: Cell[]; high: Cell[] }[];
  /** Solid ground over the lower floor (-1), in the shape of `rows`: a level character (levelOf) is the ground on top, walkable like
   *  a deck (z 1); the cell's own ground (MapDef.rows, elevation, usually under 0) is the lower floor under it, reached only through the cave's
   *  mouths. A cell has a deck or a roof, never both. The roof blocks sight and steps between the cave and anything above it. */
  roof?: string[];
  /** What the lower floor is dug as: a natural cave (default) or a masonry vault cut into the hill. */
  roofKit?: 'cave' | 'masonry';
  /** Ground material under every cell in the shape of `rows` (GROUNDS); absent = the dungeon's flagstones. Presentation only. */
  ground?: string[];
  /** Outdoor maps: sun, sky, fog and the landscape beyond the grid. Presentation only; absent = dungeon mood by id. */
  environment?: EnvironmentDef;
  /** Storeys over the deck, lowest first (z 2, 3…): as many walkable surfaces on one cell as the map needs. */
  upper?: UpperLayer[];
  /** Ladders, jumps, tunnels and drops between surfaces. */
  links?: MapLink[];
  /** Objects on any surface, besides the ones drawn in `rows`. */
  objects?: PlacedObject[];
  /** Height rules of this map over ELEVATION_RULES. */
  rules?: Partial<ElevationRules>;
}

/** Ground paint characters for `MapDef.ground`. */
/** `MapDef.ground` character for a cell left to take its ground from what stands around it (GameMap.groundAt). */
export const AUTO_GROUND = 'a';
export const GROUNDS: Record<string, string> = { g: 'grass', d: 'dirt', m: 'mud', r: 'rock', v: 'gravel', s: 'stone', f: 'forest_floor', w: 'wet',
  // pavings of the masonry kit (render/art/pavement.ts)
  l: 'flagstone', q: 'quayside', c: 'cobble', e: 'ceremonial', t: 'setts', x: 'ruined', n: 'limestone', u: 'basalt',
  // and its caves: the walls and drops beside these are living rock
  h: 'hewn', k: 'karst' };

/** Light, sky, fog and surroundings of an outdoor map; every field is editable in the world creator. */
export interface EnvironmentDef {
  preset: 'forest' | 'dungeon';
  /** `twilight`: the enchanted-valley look (docs/art/RELLEGAR.md): painted ground of its own, dirt cells joined into winding
   *  trails, broadleaf forest and undergrowth, glowing water, and lower floors that open in teal mist. `vault`: halls under
   *  the ground open from above, on several heights: masonry walls that fold for the camera, balustrades, water alight and mist
   *  instead of sky (render/art/vault.ts). Absent: the usual look. */
  look?: 'twilight' | 'vault';
  /** 0–24; informative, the sun below gives the actual light. */
  timeOfDay: number;
  sun: { azimuth: number; elevation: number; intensity: number; color: string };
  ambient: { sky: string; ground: string; intensity: number };
  sky: { zenith: string; horizon: string };
  fog: { color: string; density: number };
  /** Landscape outside the grid: rolling terrain (`valley`) or crags closing in on it (`mountain`), tree density 0–1, mountain silhouettes,
   *  scattered ruins. `woodland`: natural land and modelled forest, on the board and past it; `gorge`: a ravine under the pit cells, crossed
   *  by the living root bridge on the platform cells (gorge.ts); `heartwood`: a chamber inside a tree. */
  surroundings: { terrain: 'valley' | 'mountain' | 'woodland' | 'none' | 'gorge' | 'heartwood'; trees: number; mountains: boolean; ruins: boolean };
  particles: ('leaves' | 'fireflies' | 'dust' | 'mist')[];
  grading: { exposure: number };
  /** The vault look: colour and strength (1 = as the pieces burn) of its torches, candles and windows. */
  fires?: { color: string; power: number };
  /** The vault look: the rock its walls, floors and crags are of (#bcbcbc leaves them as bright as they were quarried); its mist then has the colour of `heightFog`. */
  stone?: string;
  /** The vault look: iron railings on its terraces instead of stone balusters. */
  rails?: 'iron';
  /** Colour of rivers, ponds and canals, near the shore and where they are deep; absent = by what the water is. */
  water?: { shallow: string; deep: string };
  /** Low-lying fog that thins with height (world units): fills valleys and riverbeds, never the figures' height band. */
  heightFog?: { color: string; height: number; density: number; falloff: number };
  /** Painted HD-2D backdrop, like the underground paintings but seen from above: `below` is a square radial painting of the land
   *  far below the board, seen straight down; `sky` a panorama with the horizon in its
   *  lowest fifth. With it the board floats like a diorama over the painting (laid flat far below it, so the camera gives
   *  parallax) instead of the 3D valley. Paths under /assets/; `rotation` in degrees turns the painting, `scale` zooms it. */
  backdrop?: { below: string; sky: string; rotation?: number; scale?: number };
  /** HD-2D post-processing, each one optional (off on low quality): bloom strength, colour grade, vignette, `dof` diorama focus
   *  0–1 (the view centre stays sharp, the far valley and close foliage blur) and `shafts` sunbeams 0–1. */
  post?: { bloom?: number; saturation?: number; contrast?: number; vignette?: number; lift?: [number, number, number]; gain?: [number, number, number]; dof?: number; shafts?: number; grain?: number; dither?: number };
  /** Distance the camera opens at; closer than the usual 18 for a map played near the figures. */
  view?: number;
  /** Night maps: every hero carries a lit lantern at the belt, and figures keep only this share of their own light (1 = as painted). */
  lanterns?: boolean;
  figureLight?: number;
}

/** World units per elevation level: a knee-high step; two levels are one stair flight or a cliff. */
export const LEVEL_HEIGHT = 0.5;

/** Height levels as map characters: '0'–'9', 'A' (10) to 'Z' (35) for towers and mountains, and under the ground 'a' (-1) to 'i' (-9),
 *  for a floor dug below level 0. */
export function levelOf(ch: string): number | null {
  if (ch >= '0' && ch <= '9') return +ch;
  if (ch >= 'A' && ch <= 'Z') return ch.charCodeAt(0) - 55;
  if (ch >= 'a' && ch <= 'i') return 96 - ch.charCodeAt(0);
  return null;
}
export function levelChar(level: number): string {
  const n = Math.max(-9, Math.min(35, Math.round(level)));
  return n > 9 ? String.fromCharCode(55 + n) : n >= 0 ? String(n) : String.fromCharCode(96 - n);
}
const NO_DECK = -128;

/** Floors of a map, stacked: 2 and up the storeys of MapDef.upper, 1 the decks over the ground (bridges, watchtowers), 0 the
 *  ground, -1 the level under a roof. */
export type Floor = number;
export const FLOOR_NAMES: Record<Floor, string> = { 1: 'Nivel 1 (tableros)', 0: 'Nivel 0 (suelo)', [-1]: 'Nivel −1 (subsuelo)' };
export const floorName = (f: Floor, def?: MapDef): string => def?.upper?.[f - 2]?.name ?? FLOOR_NAMES[f] ?? `Nivel ${f}`;
/** Levels of rock a lower level needs over its floor: a standing figure fits under 2 m. */
export const ROOF_CLEARANCE = 4;

/** Elevation rules, configurable: REGLAMENTO defines no height bonuses, so the defaults change nothing on flat maps. */
export const ELEVATION_RULES = {
  /** Levels a figure climbs in one step on open ground. */
  step: 1,
  /** Levels a stairs or ramp cell lets a figure climb. */
  stairs: 2,
  /** Level difference up to which a melee attack still reaches. */
  meleeLevels: 2,
  /** Range needed is reduced by this when the attacker stands at least one level above the target. */
  highGroundRange: 0,
  /** Movement points one upward level costs beyond the cell's own cost. */
  climbCost: 0,
  /** Levels above its target from which an attacker holds the high ground (highGroundRange). */
  highGroundLevels: 1,
  /** Partial cover: shields (▲) added to the defence of a target behind a low obstacle or the edge it stands over. */
  coverShields: 0,
  /** Being pushed over an edge is a fall instead of a slam against it. */
  falls: false,
  /** Levels fallen per point of damage. */
  fallLevels: 3,
  /** Height counts as distance: two levels are one cell, so an area or a shot does not reach a floor far above or below. */
  verticalRange: false,
  /** Level of a layer of smoke nobody sees through: what is under it and what is over it are out of each other's sight. */
  haze: -Infinity,
  /** Surfaces a flyer lands on: only the ground, or every one of them. */
  flyers: 'ground' as 'ground' | 'all',
};
export type ElevationRules = typeof ELEVATION_RULES;

/** A storey over the deck: `+` floor at `level`, a level character (levelOf) floor at another height, `#` masonry standing on
 *  what is below up to `level`, anything else open air. Its surfaces have z = 2 + its index in MapDef.upper. */
export interface UpperLayer { name?: string; level: number; rows: string[] }

/** A way between surfaces that is not a plain step. Every cell of `cells` leads to every other, or only the first to the rest
 *  with `oneWay`. */
export interface MapLink {
  kind: 'ladder' | 'stairs' | 'jump' | 'drop' | 'tunnel';
  cells: Cell[];
  /** Movement points; default 2. */
  cost?: number;
  oneWay?: boolean;
  /** Object id of a door or gate that shuts it. */
  gate?: string;
  /** Jumps: an Instinct test, and a miss is a fall into the gap. */
  test?: boolean;
  /** A leap down for heroes only, which ends the move: a Strength and an Instinct test on landing, and this much ♥ for each one failed. */
  fall?: number;
}

/** An object placed by hand on any surface; the ones drawn in MapDef.rows stand on the ground. */
export interface PlacedObject { id?: string; kind: ObjectKind; x: number; y: number; z?: number; state?: string; loot?: string[]; rotation?: 0 | 1; /** Only with at least this many heroes. */ minHeroes?: number }

/** Defence of a stronghold: gates worked from hidden levers, foes that score by getting out, a winged leader who carries them over
 *  the walls. Every part is optional and works on any map; the clock with `survive` says how long to hold. */
export interface SiegeDef {
  /** Gates and the levers that work them. With `hidden` which lever shuts which gate is dealt in secret and learnt by pulling;
   *  with `exclusive` shutting one opens the rest, and from the first pull on one is always shut; with `crush` a gate that comes down on a large figure destroys it. */
  gates?: { levers: string[]; groups: { name: string; objects: string[] }[]; hidden?: boolean; exclusive?: boolean; crush?: boolean };
  /** Foes leaving by an exit score; at `limit` the Hollow wins. `leaders`: points by unit kind. `runners`: kinds that make for the
   *  exit and only strike what stands in their way; the rest stay to fight and never leave. Without it, every foe runs. */
  breach?: { limit: number; common: number; captain: number; leaders: Record<string, number>; runners?: string[] };
  /** A winged leader: as an action, it carries an adjacent foe that is not large to a landing place. Both arrive stunned. */
  wings?: { defId: string; landings: Cell[] };
  /** Foes of this kind standing in this area guard it: they strike from inside it and only come out after heroes who have set foot there. */
  garrison?: { defId: string; area: string };
  /** People to bring to safety (optional): an action beside each one. */
  rescue?: Cell[];
}

/** Reinforcements on a calendar. `at`: start or end of the Hollow turn. `atClock`: once, when the clock gets there; without it,
 *  every `every` rounds from `from` to `until`. `count` may be the number of heroes. Groups never pass their size for the party. */
export interface SpawnerDef { id: string; kinds: string[]; count: number | 'heroes'; points: Cell[]; at: 'start' | 'end'; from?: number; until?: number; every?: number; atClock?: number }

/** Something that happens to the board once: when the clock or round gets there, an object reaches a state, a figure falls. */
export interface BoardEvent {
  id: string;
  when: { clock?: number; round?: number; object?: { id: string; state: string }; felled?: string };
  /** Chronicle line. */
  text?: string;
  effects: (
    | { type: 'collapse'; cells: Cell[] }
    | { type: 'terrain'; cells: { x: number; y: number }[]; char: string }
    | { type: 'object'; id: string; state: string }
    | { type: 'spawn'; kinds: string[]; count: number; points: Cell[] }
    | { type: 'flag'; id: string }
    /** These spawners bring nobody in the next Hollow turn; a one-off among them is spent if it was due. */
    | { type: 'hold'; spawners: string[] }
    /** Every foe of these kinds on the board is stunned. */
    | { type: 'stun'; kinds: string[] }
  )[];
}

/** What a section hands to the next one, by who won it (MISIONES §6, «Arrastre»). */
export interface Carry {
  items?: string[];
  fatigue?: number;
  /** Every hero loses the first turn of the next section: the Hollow acts first (MISIONES II-3a). */
  lostTurn?: boolean;
  /** The next section's heralds start at half their health (MISIONES FIN-A). */
  halfHerald?: boolean;
  /** One of this item for each prisoner taken out, round the party (MISIONES FIN-B). */
  perRescued?: string;
}

export interface MissionDef {
  /** Hero-side figure escorted along the `=` path; it reaches an exit `Z` to win, and losing it loses. (x, y) is its front cell, the rear one sits west. */
  escort?: { defId: string; x: number; y: number };
  /** Heroes win once every figure of this kind is destroyed; a herald felled meanwhile flees instead of ending the mission. */
  destroy?: string;
  /** End of each Hollow turn: one free floor cell next to a living figure of this kind grows into bramble. */
  overgrowth?: string;
  /** Start of each Hollow turn: one monster of this kind enters at a free reinforcement point, within its group size. */
  reinforce?: string;
  /** Start of the Hollow's turn in these rounds: one monster of this kind at every free reinforcement point, within its group size. */
  relays?: { defId: string; rounds: number[] };
  /** An objective anyone may carry (MISIONES INT-A): heroes win taking it out through an exit `Z`, the thief herald wins the same way. */
  ember?: { x: number; y: number; thief: string };
  /** Mission levers: pulling one opens (and pulling it again closes) these gates, which nobody opens by hand. */
  levers?: Record<string, string[]>;
  /** Rifts (MISIONES INT-B), each bringing in one monster of its kind at the start of every Hollow turn while open; closing all wins. */
  fissures?: { x: number; y: number; defId: string }[];
  /** The Hollow wins once this many monsters leave through the exits `Z`. */
  breakout?: number;
  /** Advancing lava (MISIONES II-1b): one column further east each Hollow turn along these rows; each floodgate lever, once
   *  pulled with a Strength test, stops it from passing its column on the rows it guards. Pulling all wins, so does every
   *  standing hero on an exit `Z`. The next section's Crucible starts with one lava cell around it per floodgate left unpulled. */
  flow?: { rows: number[]; gates: Record<string, number[]> };
  /** The Crucible (MISIONES II-1b): a 2×2 figure of this kind; its herald pours lava when next to it, and felling the herald also wins. */
  crucible?: { defId: string; x: number; y: number; pourer: string };
  /** The Vein Map (MISIONES II-1a): one of these chests, drawn at random, hides it; a hero taking it out through an exit
   *  `Z` wins. At the end of each Hollow turn a cave-in blocks one free gallery cell, where it lengthens the heroes' way most. */
  plan?: { chests: { x: number; y: number }[] };
  /** A floor on the way up a tower: once the objective before the last is done, every standing hero on a way up `<` wins
   *  the floor, and with `next` the party climbs on to it (wounds and gear kept). The finale waits on the top floor. */
  ascent?: true;
  /** A hero-side guide no player moves (MISIONES §5.3): before the Hollow's turn she walks up to the nearest hero, and
   *  once a round reads the nearest unread plan chest within 3 cells of her. */
  guide?: { defId: string; x: number; y: number };
  /** Powder charges (MISIONES II-1a): taken from the floor and set, standing on them, in the rune sockets; with all set a
   *  countdown of `rounds` starts, and when it ends every hero must be in the `safe` rectangle. If the section before was
   *  lost the charges start at `far` instead. */
  charges?: { loose: { x: number; y: number }[]; far: { x: number; y: number }[]; sockets: { x: number; y: number }[]; rounds: number; safe: { x0: number; y0: number; x1: number; y1: number } };
  /** The Tomes of the Echo (MISIONES II-2a): each of these chests holds one; finding all wins. Searching from water still
   *  flooded costs 1 fatigue. Each tome found breaks one false mirror of the next section. */
  tomes?: { chests: { x: number; y: number }[] };
  /** Sluices (MISIONES II-2a): any lever drains the water or floods it again; a drained wing floods back at the end of a
   *  Hollow turn unless a crimson die shows ♥. */
  sluice?: boolean;
  /** Mirrors (MISIONES II-2a): figures of `defId`, one drawn at random holding the true `herald`, who takes no damage while it stands. */
  mirrors?: { defId: string; herald: string };
  /** The Palanquin (MISIONES II-2b): at the end of each Hollow turn it rolls `steps` cells along the `=` road towards the
   *  exit while a monster stands next to it; leaving through the exit wins for the Hollow and Shields the next herald 4.
   *  Its `bearer` monsters fight only from beside it. */
  palanquin?: { defId: string; steps: number; bearer: string };
  /** Prisoners (MISIONES II-2b): figures of `defId` chained at `cells`; a hero next to one breaks the chains with a Strength
   *  test and is followed from then on. `needed` taken out through an exit win; as many dead lose, or as many as leave too few alive. */
  prisoners?: { defId: string; cells: { x: number; y: number }[]; needed: number };
  /** The outer stair (MISIONES II-3a): at the start of each round a hero beside a pit tests Instinct or is blown into it. */
  wind?: boolean;
  /** Every standing hero on an exit `Z` wins the section. */
  summit?: boolean;
  /** A hero-side figure of `defId` standing at (x, y); if it falls, the Hollow wins (MISIONES II-3a, Ennis).
   *  `hunted`: monsters would rather strike it than a hero. */
  ward?: { defId: string; x: number; y: number; hunted?: boolean };
  /** Escort and rescue: the first hero carries the `ward_token` item (-1 Speed, handed to an adjacent hero as an action)
   *  and, ending a turn next to a wounded, lifts one; one wounded per hero lies at `wounded`. Figures of `tough` have +2
   *  health, the whole board starts revealed, and at the end of each Hollow turn up to `reinforce[1]` of `reinforce[0]`
   *  come in. With the clock rule 'raid', a `raider` standing in the `raid` area ticks it at the start and again at the
   *  end of the Hollow's turn. */
  relief?: { wounded: { x: number; y: number; /** Which way they face on the board, in radians. */ yaw?: number }[]; /** Chests to search, one per hero, in this order. */ search: { x: number; y: number; loot: string[] }[]; tough: string; reinforce: [string, number]; raider: string; raid: string };
  /** The mission clock counts down to dawn: running it out wins for the heroes instead of the Hollow. */
  survive?: boolean;
  /** Skins of lamp oil lying at these cells (MISIONES II-3a); taking one is an action, and pouring it into the lantern at
   *  `lantern`, next to the ward, brings the dawn one round closer. */
  oil?: { cells: { x: number; y: number }[]; lantern: { x: number; y: number } };
  /** Start of each Hollow turn: one monster at every reinforcement point but one (which one rotates), cycling through these kinds within group size.
   *  The flag `shut` closes the points of one side (1 west, 2 east); `calm` leaves one monster more out of the first wave. */
  waves?: string[];
  /** The root bridge (MISIONES II-3b): at the end of each Hollow turn, while the `grower` stands, roots of `defId` grow on
   *  the free cells `=` of the easternmost row across the bridge that has any; a bridge shut end to end wins for the Hollow. The grower neither moves nor fights,
   *  and each row with a root left standing gives the next section's herald `hpBonus` health. Every standing hero past the bridge wins. */
  roots?: { defId: string; grower: string; hpBonus: number };
  /** The heart of sap (MISIONES II-3b): the `herald`, a fixed 2×2 block, takes no harm while a heart of `defId` lives; at the
   *  start of each Hollow turn one fallen heart with a monster beside it comes back with `regrow` health. */
  hearts?: { defId: string; herald: string; regrow: number };
  /** The last descent (MISIONES FIN-A): a seal takes a Will test to light, and every standing hero inside area `descent`
   *  wins. A felled herald flees. */
  descent?: string;
  /** This herald only comes if the Hollow holds the First Ember (MISIONES FIN-A: Ilvar, its old custodian). */
  custodian?: string;
  /** The Ember's altar (MISIONES FIN-A): its carrier stepping on a rune `R` lays it there; a hero on the runes at the end of
   *  `rounds` rounds in a row seals it again and wins. A hero holding the First Ember comes in carrying it. */
  altar?: { rounds: number };
  /** The Maw of the Hollow (MISIONES FIN-A, FIN-B): at the start of its activation every hero within 3 takes 1 fatigue
   *  (*Vaciar*); it heals 2 while a `throne` stands and is Shielded 3, renewed each round, while its `guard` lives. Only
   *  its fall wins: any other herald just falls. */
  maw?: { defId: string; throne?: string; guard?: string };
  /** Burning Brasal (MISIONES FIN-B): at the end of each Hollow turn one floor cell beside lava catches fire. */
  fire?: boolean;
  /** Defence of a stronghold (SiegeDef). */
  siege?: SiegeDef;
  /** Reinforcements on a calendar, from any point of the board. */
  spawners?: SpawnerDef[];
  /** One-off changes to the board. */
  events?: BoardEvent[];
  /** The whole board is in view and every foe acts from the first round. */
  open?: boolean;
  /** Props, pillars, triggers, side objectives and outcomes written as data (encounter.ts). */
  encounter?: EncounterDef;
  /** The mission goes on in another map once this one is decided. */
  next?: { mapId: string; carry?: Partial<Record<'heroes' | 'hollow', Carry>> };
}

export type TerrainKind =
  | 'wall' | 'floor' | 'water' | 'platform' | 'rune' | 'stairs' | 'pit' | 'lava'
  | 'pillar' | 'sarcophagus' | 'statue' | 'rubble' | 'brazier' | 'throne'
  /** Outdoors: trees and boulders block like pillars, thickets like walls, deep water stops feet but not eyes, ramps climb like stairs, low obstacles (crates, logs, fences) stop feet only. */
  | 'tree' | 'thicket' | 'boulder' | 'deep' | 'ramp' | 'obstacle'
  /** Where a waterfall lands: churning water nobody wades, under a curtain nobody sees through (what lies behind the falls stays hidden). */
  | 'falls'
  /** Open air between floating islets: nothing stands there, nothing walks, sight crosses it (raven-islets.ts). */
  | 'void'
  /** A stone standing out of a river: walkable, but every jump onto one is an Instinct test, and a miss drops the jumper into the water. */
  | 'stepstone';

/** `los`: blocks line of sight. Obstacles (pillar, statue, rubble, brazier, sarcophagus, throne) block both (§14). */
export interface TerrainInfo { kind: TerrainKind; walk: boolean; los: boolean }

const T = (kind: TerrainKind, walk: boolean, los: boolean): TerrainInfo => ({ kind, walk, los });

const CHAR_TERRAIN: Record<string, TerrainInfo> = {
  '#': T('wall', false, true),
  'L': T('wall', false, true),
  '.': T('floor', true, false),
  '^': T('floor', true, false),
  'D': T('floor', true, false),
  'G': T('floor', true, false),
  'C': T('floor', true, false),
  'X': T('floor', true, false),
  'B': T('floor', true, false),
  'H': T('floor', true, false),
  'O': T('floor', true, false),
  'Z': T('floor', true, false),
  /** A way down (crypt stair, lower level): an exit like `Z`; outdoors it sinks into the ground as a stairwell. */
  '>': T('floor', true, false),
  /** A way up (tower stair): an exit like `Z`; outdoors it climbs to a door in the tower, indoors it is a spiral stair. */
  '<': T('floor', true, false),
  '~': T('water', true, false),
  '=': T('platform', true, false),
  /** More of the same tread as `=`, for bridges where the mission's rules only mean some of its cells. */
  '-': T('platform', true, false),
  'R': T('rune', true, false),
  's': T('stairs', true, false),
  '_': T('pit', true, false),
  '%': T('lava', true, false),
  'P': T('pillar', false, true),
  'S': T('sarcophagus', false, true),
  'T': T('statue', false, true),
  ',': T('rubble', false, true),
  'F': T('brazier', false, true),
  'K': T('throne', false, true),
  'Y': T('tree', false, true),
  '&': T('thicket', false, true),
  'o': T('boulder', false, true),
  'w': T('deep', false, false),
  '|': T('falls', false, true),
  ' ': T('void', false, false),
  '/': T('ramp', true, false),
  'b': T('obstacle', false, false),
  ':': T('stepstone', true, false),
  /** Deep water hiding something on the bottom (a `sunken` object): Search from beside it to pull it out. */
  '$': T('deep', false, false),
};

/** Height above a cell's own ground that blocks sight: solid masonry and thickets, obstacles, low cover; walkable ground has none. */
const TOP: Partial<Record<TerrainKind, number>> = { wall: 3, thicket: 3, tree: 3, pillar: 1.2, sarcophagus: 1.2, statue: 1.2, rubble: 1.2, brazier: 1.2, throne: 1.2, boulder: 1.2, obstacle: 0.6, falls: 3 };
/** Eye of a standing figure and the top of its head, above its cell's ground. */
export const EYE_HEIGHT = 1.0, FIGURE_HEIGHT = 1.4;
/** A deck slab blocks sight in this band under its walking surface. */
export const DECK_THICKNESS = 0.35;

const CHAR_OBJECT: Record<string, ObjectKind> = {
  D: 'door', G: 'gate', C: 'chest', X: 'trapped_chest', B: 'barrel', H: 'shrine', O: 'seal', L: 'lever', '^': 'trap', S: 'sarcophagus', $: 'sunken',
};

const GROUND_ONLY: readonly number[] = [0];

export class GameMap {
  readonly width: number;
  readonly height: number;
  private readonly terrain: TerrainInfo[];
  /** Areas over each cell: one, or one for each floor (MapDef.areas[].floor). */
  private readonly areaStacks: MapDef['areas'][];
  private readonly levels: Int8Array;
  private readonly decks: Int8Array;
  /** 1 where the cell's second surface is a cave's rock roof rather than a deck. */
  private readonly roofs: Uint8Array;
  /** Levels of each MapDef.upper storey, NO_DECK where it has no floor. */
  private readonly uppers: Int8Array[];
  /** Walkable surfaces of every cell, shared arrays: the pathfinder asks for them at each step. */
  private readonly stacks: readonly number[][];
  private readonly links = new Map<number, { to: Cell; link: MapLink }[]>();
  /** Height rules in force: the general ones with this map's own on top. */
  readonly rules: ElevationRules;
  /** Highest level on the map; 0 on flat dungeons. */
  readonly maxLevel: number;
  /** The lowest ground level, 0 or under (a floor dug below the ground). */
  readonly minLevel: number;

  constructor(readonly def: MapDef) {
    this.height = def.rows.length;
    this.width = def.rows[0].length;
    for (const r of def.rows) if (r.length !== this.width) throw new Error(`Map row width mismatch: "${r}"`);
    for (const [k, rows] of [['Elevation', def.elevation], ['Deck', def.deck], ['Roof', def.roof], ['Ground', def.ground]] as const)
      if (rows && (rows.length !== this.height || rows.some((r) => r.length !== this.width))) throw new Error(`${k} rows must match the layout`);
    this.terrain = [];
    this.areaStacks = [];
    this.levels = new Int8Array(this.width * this.height);
    this.decks = new Int8Array(this.width * this.height).fill(NO_DECK);
    this.roofs = new Uint8Array(this.width * this.height);
    this.rules = def.rules ? { ...ELEVATION_RULES, ...def.rules } : ELEVATION_RULES;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const ch = def.rows[y][x];
        const info = CHAR_TERRAIN[ch];
        if (!info) throw new Error(`Unknown map char '${ch}' at ${x},${y}`);
        this.terrain.push(info);
        this.areaStacks.push(def.areas.filter((a) => x >= a.rect.x0 && x <= a.rect.x1 && y >= a.rect.y0 && y <= a.rect.y1));
        const lv = levelOf(def.elevation ? def.elevation[y][x] : '0');
        if (lv === null) throw new Error(`Elevation must be a digit, or a-i under 0, at ${x},${y}`);
        this.levels[y * this.width + x] = lv;
        const tile = def.deck?.[y][x] ?? '.';
        // on a full storey a capital letter is furniture, not a level
        const dk = tile === '+' && def.storeyLevel != null ? def.storeyLevel : def.storeyLevel != null && tile >= 'A' && tile <= 'Z' ? null : levelOf(tile);
        if (dk !== null) this.decks[y * this.width + x] = dk;
        const rf = levelOf(def.roof?.[y][x] ?? '.');
        if (rf !== null) {
          if (this.decks[y * this.width + x] !== NO_DECK) throw new Error(`Deck and roof on the same cell ${x},${y}`);
          this.decks[y * this.width + x] = rf;
          this.roofs[y * this.width + x] = 1;
        }
      }
    }
    this.maxLevel = this.levels.reduce((a, b) => Math.max(a, b), 0);
    this.minLevel = this.levels.reduce((a, b) => Math.min(a, b), 0);
    this.uppers = (def.upper ?? []).map((u, k) => {
      if (u.rows.length !== this.height || u.rows.some((r) => r.length !== this.width)) throw new Error(`Upper storey ${k + 2} must match the layout`);
      return Int8Array.from(u.rows.join(''), (ch) => (ch === '+' ? u.level : levelOf(ch) ?? NO_DECK));
    });
    const shared = new Map<string, number[]>();
    this.stacks = Array.from(this.levels, (_, i) => {
      const zs = [0, ...(this.decks[i] !== NO_DECK ? [1] : []), ...this.uppers.flatMap((u, k) => (u[i] !== NO_DECK ? [k + 2] : []))];
      return shared.get(zs.join()) ?? shared.set(zs.join(), zs).get(zs.join())!;
    });
    for (const link of def.links ?? []) link.cells.forEach((from, i) => {
      if (link.oneWay && i) return;
      const k = this.surfaceKey(from), out = this.links.get(k) ?? [];
      for (const to of link.cells) if (to !== from) out.push({ to, link });
      this.links.set(k, out);
    });
  }
  private surfaceKey(c: Cell): number { return ((c.z ?? 0) * this.height + c.y) * this.width + c.x; }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }
  /** Outside the map (a hero off the board) everything is wall. */
  char(x: number, y: number): string { return this.def.rows[y]?.[x] ?? '#'; }
  /** Exit cells: `Z`, `>` (a way down to a crypt or a lower level) and `<` (a way up a tower). */
  isExit(x: number, y: number): boolean { const c = this.char(x, y); return c === 'Z' || c === '>' || c === '<'; }
  terrainAt(x: number, y: number): TerrainInfo { return this.terrain[y * this.width + x] ?? CHAR_TERRAIN['#']!; }
  areaAt(x: number, y: number, z = 0): string | null {
    if (!this.inBounds(x, y)) return null;
    return this.areaStacks[y * this.width + x]!.find((a) => a.floor === undefined || a.floor === this.floorOf(x, y, z))?.id ?? null;
  }
  /** The room a cell is in: its area, or the one its area is a piece of. */
  roomAt(x: number, y: number, z = 0): string | null { const id = this.areaAt(x, y, z); return id && (this.def.areas.find((a) => a.id === id)!.of ?? id); }
  /** Every piece of the room an area belongs to, itself included. */
  piecesOf(areaId: string): string[] { const room = this.def.areas.find((a) => a.id === areaId)?.of ?? areaId; return this.def.areas.filter((a) => (a.of ?? a.id) === room).map((a) => a.id); }
  /** Every area over a cell, whatever its floor: the plate is drawn whole, a bridge with what runs under it. */
  areasOver(x: number, y: number): string[] {
    return this.inBounds(x, y) ? this.areaStacks[y * this.width + x]!.map((a) => a.id) : [];
  }
  /** Solid beside a door: masonry, or the rock a lower floor is dug in. */
  private solid(x: number, y: number, door: { x: number; y: number }): boolean {
    return this.terrainAt(x, y).kind === 'wall' || (this.hasRoof(door.x, door.y) && this.inBounds(x, y) && !this.hasRoof(x, y) && this.levelAt(x, y) > this.levelAt(door.x, door.y) + 1);
  }
  /** The way a door on this cell faces: 0 a passage along grid Y, 1 along grid X, null when it has no jambs. */
  doorAxis(x: number, y: number): 0 | 1 | null {
    const at = { x, y }, solid = (jx: number, jy: number) => this.solid(jx, jy, at);
    const axis = (jamb: (jx: number, jy: number) => boolean) => (jamb(x - 1, y) && jamb(x + 1, y) ? 0 : jamb(x, y - 1) && jamb(x, y + 1) ? 1 : null);
    // a leaf of a wide gate may lean on the next leaf
    return axis(solid) ?? axis((jx, jy) => solid(jx, jy) || 'DG'.includes(this.char(jx, jy)));
  }
  /** Height level of a cell (0 outside the map). */
  levelAt(x: number, y: number): number { return this.inBounds(x, y) ? this.levels[y * this.width + x] : 0; }
  /** Ground height of a cell in world units. */
  groundY(x: number, y: number): number { return this.levelAt(x, y) * LEVEL_HEIGHT; }
  /** Is there a deck (z 1) over this cell? */
  hasDeck(x: number, y: number): boolean { return this.inBounds(x, y) && this.decks[y * this.width + x] !== NO_DECK; }
  /** Does the cell have this surface? The ground always does; whether it can be walked on is isWalkable's. */
  hasSurface(x: number, y: number, z = 0): boolean { return this.inBounds(x, y) && this.stacks[y * this.width + x]!.includes(z); }
  /** Masonry of a MapDef.upper storey standing on this cell. */
  upperSolid(x: number, y: number, z: number): boolean { return this.def.upper?.[z - 2]?.rows[y]?.[x] === '#'; }
  /** Ladders, jumps and tunnels that leave from a surface. */
  linksFrom(c: Cell): readonly { to: Cell; link: MapLink }[] { return this.links.get(this.surfaceKey(c)) ?? []; }
  /** A cell of an upper storey that has a floor but no room to stand: masonry (#) or furniture (a letter). */
  storeySolid(x: number, y: number): boolean {
    return this.def.storeyLevel != null && !this.hasDeck(x, y) && (this.def.deck?.[y]?.[x] ?? ' ') !== ' ';
  }
  /** Is the surface over this cell (z 1) a cave's rock roof? Then its ground is a cave floor. */
  hasRoof(x: number, y: number): boolean { return this.inBounds(x, y) && this.roofs[y * this.width + x] === 1; }
  /** A surface inside a cave: the ground under a rock roof. */
  underground(x: number, y: number, z = 0): boolean { return !z && this.hasRoof(x, y); }
  /** The floor a surface belongs to: 1 a deck over the ground, 0 the ground (the rock over a lower level included), -1 under a roof. */
  floorOf(x: number, y: number, z = 0): Floor { return z > 1 ? z : z ? (this.hasRoof(x, y) ? 0 : 1) : this.hasRoof(x, y) ? -1 : 0; }
  /** The surface (z) of a cell on a floor, or null when the cell has none there. */
  surfaceOn(x: number, y: number, floor: Floor): number | null {
    if (!this.inBounds(x, y)) return null;
    if (floor > 1) return this.hasSurface(x, y, floor) ? floor : null;
    const roof = this.hasRoof(x, y), deck = this.hasDeck(x, y) && !roof;
    return floor === 1 ? (deck ? 1 : null) : floor === -1 ? (roof ? 0 : null) : roof ? 1 : 0;
  }
  /** The floors this map has, top first: always the ground, the upper one with decks, the lower one with roofs. */
  floors(): Floor[] {
    let up = false, down = false;
    for (let i = 0; i < this.roofs.length; i++) { if (this.roofs[i]) down = true; else if (this.decks[i]! !== NO_DECK) up = true; }
    return [...this.uppers.map((_, k) => k + 2).reverse(), ...(up ? [1] : []), 0, ...(down ? [-1] : [])];
  }
  /** Level of a surface: the ground (z 0), the deck over it (z 1) or an upper storey. */
  surfaceLevel(x: number, y: number, z = 0): number {
    if (z > 1) return this.hasSurface(x, y, z) ? this.uppers[z - 2]![y * this.width + x]! : this.def.upper?.[z - 2]?.level ?? this.levelAt(x, y);
    return z && this.hasDeck(x, y) ? this.decks[y * this.width + x] : this.levelAt(x, y);
  }
  /** Height of a surface in world units: where a figure standing on it has its feet. */
  surfaceY(x: number, y: number, z = 0): number { return this.surfaceLevel(x, y, z) * LEVEL_HEIGHT; }
  /** Walkable surfaces of a cell, ground first. */
  surfaces(x: number, y: number): readonly number[] { return this.inBounds(x, y) ? this.stacks[y * this.width + x]! : GROUND_ONLY; }
  /** Ground paint of a cell, or null where the map leaves the dungeon's flagstones. */
  groundAt(x: number, y: number): string | null {
    const ch = this.def.ground?.[y]?.[x];
    return ch === AUTO_GROUND ? this.autoGround(x, y) : GROUNDS[ch ?? ''] ?? null;
  }
  /** Ground of an unpainted cell: wet banks by the water, mud behind them, litter under trees, gravel around rock, grass elsewhere. */
  private autoGround(x: number, y: number): string {
    let water = 9, trees = 0, stone = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (!this.inBounds(x + dx, y + dy)) continue;
      const k = this.terrainAt(x + dx, y + dy).kind, d = Math.max(Math.abs(dx), Math.abs(dy));
      if (k === 'water' || k === 'deep' || k === 'falls' || k === 'stepstone') water = Math.min(water, d);
      else if (d <= 1 && (k === 'tree' || k === 'thicket')) trees += d ? 1 : 2; // a lone tree, or the edge of a thicket, keeps its grass
      else if (d <= 1 && (k === 'boulder' || k === 'rubble' || k === 'wall')) stone++;
    }
    return water <= 1 ? 'wet' : water === 2 ? 'mud' : trees >= 3 ? 'forest_floor' : stone ? 'gravel' : 'grass';
  }
  /** Can a walking figure step between two neighbouring cells? A step climbs one level, stairs and ramps two; anything steeper is a cliff. */
  canClimb(x: number, y: number, nx: number, ny: number, z = 0, nz = 0): boolean {
    // the rock between a cave and what lies over it is never crossed: caves open only onto ground in the open air
    if ((this.underground(x, y, z) && nz) || (this.underground(nx, ny, nz) && z)) return false;
    const d = Math.abs(this.surfaceLevel(x, y, z) - this.surfaceLevel(nx, ny, nz));
    if (d <= this.rules.step) return true;
    // stairs and ramps are ground features; a deck is plain floor
    const stairs = (cx: number, cy: number, cz: number) => !cz && (this.terrainAt(cx, cy).kind === 'stairs' || this.terrainAt(cx, cy).kind === 'ramp');
    // a stair down to a lower level ends at the rock over it: the ground on top is reached only by a plain step
    const rock = (z && this.hasRoof(x, y)) || (nz && this.hasRoof(nx, ny));
    return !rock && d <= this.rules.stairs && (stairs(x, y, z) || stairs(nx, ny, nz));
  }
  /** The lift that joins two cells, if any. */
  liftBetween(a: Cell, b: Cell): { id: string; low: Cell[]; high: Cell[] } | undefined {
    const at = (p: Cell, q: Cell) => p.x === q.x && p.y === q.y && !q.z;
    return this.def.lifts?.find((l) => l.low.some((c, i) => (at(c, a) && at(l.high[i]!, b)) || (at(c, b) && at(l.high[i]!, a))));
  }
  /** Top of what stands in a cell, in world units: its ground plus masonry, obstacle or nothing. */
  topAt(x: number, y: number, kind = this.terrainAt(x, y).kind): number { return this.groundY(x, y) + (TOP[kind] ?? 0); }

  /** Initial objects parsed from the ASCII layout. */
  initialObjects(): MapObject[] {
    const out: MapObject[] = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const kind = CHAR_OBJECT[this.char(x, y)];
        if (!kind) continue;
        const o: MapObject = { id: `${kind}_${x}_${y}`, kind, x, y, state: initialState(kind) };
        const loot = this.def.loot[`${x},${y}`];
        if (loot) o.loot = [...loot];
        else if (kind === 'chest' || kind === 'trapped_chest' || kind === 'sarcophagus') o.loot = [];
        if (kind === 'trap' || kind === 'trapped_chest') o.detected = false;
        if (kind === 'door' || kind === 'gate') {
          o.rotation = this.doorAxis(x, y) ?? 1; // 0 = passage along grid Y (world Z), 1 = along grid X
        }
        out.push(o);
      }
    }
    for (const l of this.def.lifts ?? []) out.push({ id: l.id, kind: 'lift', x: l.low[0]!.x, y: l.low[0]!.y, state: 'closed' });
    for (const p of this.def.objects ?? []) {
      const o: MapObject = { id: p.id ?? `${p.kind}_${p.x}_${p.y}${p.z ? `_${p.z}` : ''}`, kind: p.kind, x: p.x, y: p.y, state: p.state ?? initialState(p.kind), ...(p.z ? { z: p.z } : {}) };
      if (p.loot || p.kind === 'chest' || p.kind === 'trapped_chest') o.loot = [...(p.loot ?? [])];
      if (p.kind === 'trap' || p.kind === 'trapped_chest') o.detected = false;
      if (p.kind === 'door' || p.kind === 'gate') o.rotation = p.rotation ?? 0;
      out.push(o);
    }
    return out;
  }

  /** Areas adjacent to a door/gate cell. */
  areasAround(x: number, y: number): string[] {
    const s = new Set<string>();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = this.areaAt(x + dx, y + dy);
      if (a) s.add(a);
    }
    return [...s];
  }
}

function initialState(kind: ObjectKind): string {
  switch (kind) {
    case 'door': case 'gate': case 'chest': case 'trapped_chest': return 'closed';
    case 'barrel': return 'intact';
    case 'shrine': return 'ready';
    case 'lever': case 'bell': return 'idle';
    case 'seal': return 'inactive';
    case 'sarcophagus': return 'closed';
    case 'trap': return 'armed';
    case 'sunken': return 'hidden';
    default: return 'present';
  }
}

export const MAPS: Record<string, MapDef> = { [CALADEN_VILLAGE.id]: CALADEN_VILLAGE, [CALADEN_BRIDGE.id]: CALADEN_BRIDGE, [WRECKAGE.id]: WRECKAGE, [SARADYN_BURNING.id]: SARADYN_BURNING, [RELLEGAR_FORD.id]: RELLEGAR_FORD, [RELLEGAR_ARCHIVES.id]: RELLEGAR_ARCHIVES, [CRIMSON_LITURGY.id]: CRIMSON_LITURGY, [CRUCIBLE_OBSERVATORY.id]: CRUCIBLE_OBSERVATORY, [CRUCIBLE_CHAMBER.id]: CRUCIBLE_CHAMBER, [CALDERA_THRESHOLD.id]: CALDERA_THRESHOLD, [CALDERA_ARCHIVE.id]: CALDERA_ARCHIVE, ...Object.fromEntries([GATE_SLOPE_MAP, HOUNDS_MAP, GALLERY_MAP, STREETS_MAP].map((m) => [m.id, m])), [RELLEGAR.id]: RELLEGAR, [ESCORT.id]: ESCORT, [SARADYN.id]: SARADYN, [CRYPT_MAP.id]: CRYPT_MAP, [FORGES_MAP.id]: FORGES_MAP, [SANCTUM_MAP.id]: SANCTUM_MAP, [FOREST_ROAD_MAP.id]: FOREST_ROAD_MAP, [FOREST_TREE_MAP.id]: FOREST_TREE_MAP, [VAULT_MAP.id]: VAULT_MAP, [BREACH_MAP.id]: BREACH_MAP, [FOUNDRY_CHANNEL_MAP.id]: FOUNDRY_CHANNEL_MAP, [FOUNDRY_CRUCIBLE_MAP.id]: FOUNDRY_CRUCIBLE_MAP, [MINES_GALLERIES_MAP.id]: MINES_GALLERIES_MAP, [MINES_VEIN_MAP.id]: MINES_VEIN_MAP, [SCRIPTORIUM_ARCHIVES_MAP.id]: SCRIPTORIUM_ARCHIVES_MAP, [SCRIPTORIUM_ECHO_MAP.id]: SCRIPTORIUM_ECHO_MAP, [RAVEN_PASS_MAP.id]: withRavenIslets(RAVEN_PASS_MAP), [BROKEN_TOWER.id]: BROKEN_TOWER as unknown as MapDef, [RAVEN_TOWER_1_MAP.id]: RAVEN_TOWER_1_MAP, [RAVEN_TOWER_2_MAP.id]: RAVEN_TOWER_2_MAP, [RAVEN_TOWER_3_MAP.id]: RAVEN_TOWER_3_MAP, [PROCESSION_CAUSEWAY_MAP.id]: PROCESSION_CAUSEWAY_MAP, [PROCESSION_PITS_MAP.id]: PROCESSION_PITS_MAP, [WATCHTOWER_STAIR_MAP.id]: WATCHTOWER_STAIR_MAP, [WATCHTOWER_LANTERN_MAP.id]: WATCHTOWER_LANTERN_MAP, [ROOTBRIDGE_GULLY_MAP.id]: ROOTBRIDGE_GULLY_MAP, [ROOTBRIDGE_HEART_MAP.id]: ROOTBRIDGE_HEART_MAP, [LASTFIRE_DESCENT_MAP.id]: LASTFIRE_DESCENT_MAP, [LASTFIRE_ALTAR_MAP.id]: LASTFIRE_ALTAR_MAP, [THRONE_CITY_MAP.id]: THRONE_CITY_MAP, [THRONE_HALL_MAP.id]: THRONE_HALL_MAP };
for (const [preset, settings] of Object.entries(ENVIRONMENT_PRESETS)) {
  MAPS[preset].underground = { preset, ...settings };
}
const cache = new Map<string, GameMap>();
/** Map id the dev-only editor plays its draft under (never shipped, never saved). */
export const DRAFT_MAP_ID = 'editor_draft';
/** Adds or replaces a map (the editor's draft; the validator's temporary check). */
export function registerMap(def: MapDef) { MAPS[def.id] = def; cache.delete(def.id); }
export function unregisterMap(id: string) { delete MAPS[id]; cache.delete(id); }
export function getMap(id: string): GameMap {
  let m = cache.get(id);
  if (!m) {
    const def = MAPS[id];
    if (!def) throw new Error(`Unknown map ${id}`);
    m = new GameMap(def);
    cache.set(id, m);
  }
  return m;
}

// ---------------------------------------------------------------- dynamic grid queries

/** With `z`, only what stands on that surface. */
export function objectAt(state: GameState, x: number, y: number, kinds?: ObjectKind[], z?: number): MapObject | undefined {
  for (const o of Object.values(state.objects)) {
    if (o.x === x && o.y === y && (z === undefined || (o.z ?? 0) === z) && (!kinds || kinds.includes(o.kind))) return o;
  }
  return undefined;
}

export function objectBlocksMove(o: MapObject): boolean {
  switch (o.kind) {
    case 'door': case 'gate': return o.state !== 'open';
    case 'barrel': return o.state !== 'broken';
    case 'chest': case 'trapped_chest': case 'shrine': case 'seal': case 'sarcophagus': case 'lever': case 'bramble': case 'lantern': case 'support': case 'bell': return true;
    case 'cache': return !!o.solid && o.state !== 'carried';
    default: return false;
  }
}

/** Terrain of a cell as it is now: the map's, or what a breach or a cave-in left there (GameState.terrain). */
export function terrainNow(state: GameState, map: GameMap, x: number, y: number): TerrainInfo {
  const ch = state.terrain?.[`${x},${y}`];
  return (ch && CHAR_TERRAIN[ch]) || map.terrainAt(x, y);
}
/** Is the surface there, not collapsed, and free of masonry? Says nothing of objects. */
export function standable(state: GameState, map: GameMap, x: number, y: number, z = 0): boolean {
  return z ? map.hasSurface(x, y, z) && !state.gone?.includes(`${x},${y},${z}`) : map.inBounds(x, y) && terrainNow(state, map, x, y).walk;
}

/** Static + dynamic walkability (ignores units). */
export function isWalkable(state: GameState, map: GameMap, x: number, y: number, z = 0): boolean {
  if (!standable(state, map, x, y, z)) return false;
  for (const o of Object.values(state.objects)) if (o.x === x && o.y === y && (o.z ?? 0) === z && objectBlocksMove(o)) return false;
  return true;
}

export function blocksLos(state: GameState, map: GameMap, x: number, y: number): boolean {
  if (!map.inBounds(x, y)) return true;
  if (terrainNow(state, map, x, y).los) return true;
  for (const o of Object.values(state.objects)) {
    if (o.x === x && o.y === y && (((o.kind === 'door' || o.kind === 'gate') && o.state !== 'open') || o.kind === 'bramble' || o.kind === 'support')) return true;
  }
  return false;
}

export function cellCost(state: GameState, map: GameMap, x: number, y: number, fromLevel?: number, z = 0, swims = false): number {
  const t = terrainNow(state, map, x, y);
  const climb = fromLevel === undefined ? 0 : Math.max(0, map.surfaceLevel(x, y, z) - fromLevel) * map.rules.climbCost;
  // difficult ground left by the bestiary slows everyone alike
  const mud = !z && state.marks?.some((m) => m.kind === 'mud' && m.cells.some((c) => c.x === x && c.y === y)) ? 1 : 0;
  if (!z && !swims && (t.kind === 'water' ? !state.flags['drained'] : !!state.flood?.[`${x},${y}`])) return 2 + climb + mud;
  return 1 + climb + mud;
}

/** Levels between the cells of two figures (the nearest pair), for melee reach and high ground. A cave and the surfaces over
 *  the ground are apart by the rock between them: no level counts across it. */
export function levelGap(map: GameMap, a: Spot, b: Spot): number {
  const apart = (p: Spot, q: Spot) => (map.underground(p.x, p.y, p.z) && !!q.z) || (map.underground(q.x, q.y, q.z) && !!p.z);
  return Math.min(...cellsOf(a).flatMap((p) => cellsOf(b).map((q) => apart(p, q) ? Infinity : Math.abs(map.surfaceLevel(p.x, p.y, p.z) - map.surfaceLevel(q.x, q.y, q.z)))));
}
/** Can a melee blow land between two adjacent figures? Not across a cliff edge taller than ELEVATION_RULES.meleeLevels. */
export function meleeReaches(map: GameMap, a: Spot, b: Spot): boolean {
  return chebyshev(a, b) <= 1 && levelGap(map, a, b) <= map.rules.meleeLevels;
}

/** Cells between two figures. Where height counts as distance (rules.verticalRange), two levels are one cell. */
export function distance(map: GameMap, a: Spot, b: Spot): number {
  const flat = chebyshev(a, b);
  return map.rules.verticalRange ? Math.max(flat, Math.floor(levelGap(map, a, b) / 2)) : flat;
}

/** Partial cover of a target against a shot from `a`: a low obstacle beside it on the shooter's side, or the edge it stands over
 *  when the shot comes from below. None at arm's length or from high above. */
export function hasCover(state: GameState, map: GameMap, a: Spot, b: Spot): boolean {
  if (!map.rules.coverShields || chebyshev(a, b) <= 1) return false;
  const la = map.surfaceLevel(a.x, a.y, a.z), lb = map.surfaceLevel(b.x, b.y, b.z);
  const x = b.x + Math.sign(a.x - b.x), y = b.y + Math.sign(a.y - b.y);
  if (lb - la >= 3) return !map.surfaces(x, y).some((z) => standable(state, map, x, y, z) && Math.abs(map.surfaceLevel(x, y, z) - lb) <= map.rules.step);
  return !b.z && la - lb < 3 && terrainNow(state, map, x, y).kind === 'obstacle';
}

/** Known dangers the pathfinder avoids when it can: telegraphs, detected traps, pits and lava. */
export function isHazard(state: GameState, x: number, y: number, map?: GameMap): boolean { // ground only: callers skip upper surfaces
  const k = map?.inBounds(x, y) ? kindAt(state, map, x, y) : undefined;
  if (k === 'pit' || k === 'lava' || k === 'stepstone') return true; // stones only when there is no dry way round
  if (state.telegraphs.some((t) => t.cells.some((c) => c.x === x && c.y === y))) return true;
  if (state.trails?.some((t) => t.by === 'fire' && t.x === x && t.y === y)) return true;
  const trap = objectAt(state, x, y, ['trap'], 0);
  return !!trap && trap.detected === true && trap.state === 'armed';
}

/** A cell or a figure; large monsters (§15) cover the block from their cell to `tail`. */
export type Spot = Cell & { tail?: Cell };
export const cellsOf = (u: Spot): Cell[] => {
  if (!u.tail) return [u.z ? { x: u.x, y: u.y, z: u.z } : { x: u.x, y: u.y }];
  const out: Cell[] = [], dx = Math.sign(u.tail.x), dy = Math.sign(u.tail.y);
  for (let j = 0; j <= Math.abs(u.tail.y); j++) for (let i = 0; i <= Math.abs(u.tail.x); i++) out.push({ x: u.x + (i && i * dx), y: u.y + (j && j * dy) });
  return out;
};

/** Terrain kind of a cell, with the lava (MISIONES II-1b) or the water (encounter.ts) that came during the game. */
export function kindAt(state: GameState, map: GameMap, x: number, y: number): TerrainKind {
  const k = terrainNow(state, map, x, y).kind;
  const until = state.lava?.[`${x},${y}`];
  if (until !== undefined && (until === 0 || until >= state.round)) return 'lava';
  return state.flood?.[`${x},${y}`] && k === 'floor' ? 'water' : k;
}
export const ORTHOGONAL: Cell[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];

/** Squares between two cells, or between the nearest cells of two figures. */
export function chebyshev(a: Spot, b: Spot): number {
  const d = (p: Cell, q: Cell) => Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y));
  if (!a.tail && !b.tail) return d(a, b);
  return Math.min(...cellsOf(a).flatMap((p) => cellsOf(b).map((q) => d(p, q))));
}
