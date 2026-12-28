import type { Msg } from './i18n';
import type { ActionDef, PropLook, RoleDef } from './encounter';
import type { GaugeState } from './gauge';
import type { BlazeState, BlazeWhy } from './blaze';
import type { BulwarkState, BulwarkWhy } from './bulwark';
import type { LevyState } from './levy';
import type { TokenColour } from './tokens';
import type { Attribute } from './content/units';
// Shared contracts: game state, commands and domain events.
// The simulation is pure TypeScript and never touches the DOM or WebGL.

/** 'npc': a mission figure on the heroes' side, such as an escorted cart (MISIONES §5.3). No player moves it, except a levy (`Unit.levy`). */
export type Side = 'hero' | 'enemy' | 'npc';
export type Phase = 'heroes' | 'enemies' | 'victory' | 'defeat';

/** `z`: walkable surface of the cell, 0 (or absent) the ground, 1 the deck above it (a bridge, an upper floor), 2 and up the
 *  storeys of `MapDef.upper`. */
export interface Cell { x: number; y: number; z?: number }

/** Ivory: the attack die every attack rolls. Crimson/amber: power. Ash/steel/obsidian: light/medium/heavy defence. */
export type DieType = 'ivory' | 'crimson' | 'amber' | 'ash' | 'steel' | 'obsidian';
/** Research dice (docs/dados), named as in their source: only games with the experimental profile roll them. */
export type ReferenceDie = 'rojo' | 'azul' | 'amarillo' | 'verde' | 'marron' | 'gris' | 'negro';
export type DieId = DieType | ReferenceDie;
/** Dice rules a game is played with; the version is part of the id (DICE_PROFILES). */
export type DiceProfileId = 'ashes-1' | 'reference-2026-12-22';
/** damage ♥ · ember ✦ · range (number) · shield ▲ · miss ✕ */
export type DieSymbol = 'damage' | 'ember' | 'range' | 'shield' | 'miss';

/** One face of a die: its stable id and its symbol counts. */
export interface DieFace { id: string; symbols: Partial<Record<DieSymbol, number>> }

/** `face`: index among the die's faces. The id is `faceOf(roll).id`; the side of the cube that shows it is the client's business. */
export interface DieRoll { die: DieId; face: number }
/** One die thrown again, in the order it happened: its place in the pool, the face it had and the one that stays. */
export interface Reroll { index: number; from: number; to: number; by: 'second_reading' | 'omen' | 'beast' | 'gear' }
/** Out of the ground, out of a flame, or on foot from beyond the board. */
export type SpawnFrom = 'grave' | 'flame' | 'road';

export type StatusId = 'burning' | 'immobilized' | 'poisoned' | 'stunned' | 'shielded' | 'blessed' | 'weakened' | 'taunting';

export interface StatusEffect {
  id: StatusId;
  /** Timed statuses (shielded, taunting): rounds remaining, decremented at round resolution. Others end by tests or on their own turn. */
  rounds: number;
  /** Magnitude (shield points for 'shielded'). */
  value?: number;
}

/** Two hands, one armour and two accessories (REGLAMENTO §10). An item names `trinket`; `trinket2` is only the second place for one. */
export type EquipSlot = 'weapon' | 'offhand' | 'armor' | 'trinket' | 'trinket2';

export interface Unit {
  id: string;
  defId: string;
  /** Name its mission or chapter gives it (nameFor); absent, its sheet's. */
  name?: string;
  side: Side;
  x: number;
  y: number;
  /** Surface it stands on: absent on the ground, 1 on the deck over its cell (MapDef.deck), 2 and up on MapDef.upper. */
  z?: number;
  hp: number;
  maxHp: number;
  /** Action points remaining in current activation (heroes). */
  ap: number;
  /** Movement pool remaining (granted by a Move action). */
  move: number;
  activated: boolean;
  downed: boolean;
  dead: boolean;
  statuses: StatusEffect[];
  /** Enemy ability recharges (heroes pay fatigue instead). */
  cooldowns: Record<string, number>;
  /** Heroes: fatigue suffered, never above their Aliento. */
  fatigue: number;
  equipment: Partial<Record<EquipSlot, string>>;
  inventory: string[];
  heroicUsed: boolean;
  /** Off the board until its next turn; its token waits on this cell (vanish). The figure itself stands at OFF_BOARD. */
  hidden?: Cell;
  /** Down through a broken floor (sinking.ts): off the board likewise, `hidden` being where it is about to land. */
  falling?: true;
  /** Tokens a hero carries (tokens.ts), in a map that has them; the Hollow only knows how many. */
  tokens?: TokenColour[];
  /** Reaction feat ready to fire (eye_of_storm). */
  armed?: string;
  /** One weapon attack that costs no action (river_run), this turn only. */
  freeAttack?: boolean;
  /** Round in which this hero's laugh last counted (belly_laugh, once per round). */
  laughed?: number;
  /** Movement a hero may spend out of turn while `by` is active (hold_the_line). */
  march?: { by: string; points: number };
  /** Enemies: whether they have been discovered/awakened. */
  awake: boolean;
  /** Group leader (§15): +2 health and a stronger first defence die. */
  captain?: boolean;
  /** Heralds: health added for the party size (§17). */
  bonusHp?: number;
  /** Relic of the Hollow a herald carries, or that its whole group shares (REGLAMENTO §20.5). */
  relic?: string;
  /** Times each effect of its gear has answered, by `item#effect`, and when: the round, or 0 for the whole mission (gear.ts). */
  spent?: Uses;
  /** Left the board through the city gate (INT-B): gone, not killed. */
  escaped?: boolean;
  /** Monsters in Act II: second values (REGLAMENTO §20.6). */
  act?: 2;
  /** Large monsters (§15): offset of the far corner of the block they cover: {1,0} is 1×2, {1,1} is 2×2, {1,2} is 2×3. */
  tail?: Cell;
  /** The mirror that holds the true Seradyn (MISIONES II-2a); secret to the players. */
  trueMirror?: boolean;
  /** Grown into the ground (Morvane in the heart of sap, II-3b): never moves. */
  rooted?: boolean;
  /** What it does besides fighting, and the prop it carries (encounter.ts). */
  role?: RoleDef;
  carries?: string;
  /** Keeper of a gauge (gauge.ts): what it is about, through the end of which round, and the harm taken while it channels. Absent: on guard. */
  temper?: { is: Temper; until: number; hurt?: number };
  /** A freed prisoner (MISIONES II-2b) follows this hero. */
  follows?: string;
  /** What the expansion bestiary has pinned on this figure, by name, with the last round it holds (beasts.ts). */
  notes?: Record<string, number>;
  /** The hero this monster has its eye on (stone jaw). */
  prey?: string;
  /** Speed lent by an omen for this activation only. */
  surge?: number;
  /** Stands its ground and strikes no one until somebody attacks it (guard forty-three, Chapter I). */
  still?: boolean;
  facing: number; // radians around Y, presentation hint only
  /** Abilities already used during the current activation (prevents repeats). */
  usedThisActivation: string[];
  /** Campaign heroes: level (1 = base) and the ability ids chosen at each level-up (repeats allowed). */
  level?: number;
  upgrades?: string[];
  /** Campaign class (REGLAMENTO §19) and the cards bought for it with XP. */
  cls?: string;
  skills?: string[];
  // ---- specializations (specialization.ts): all of it temporary, gone with the section
  /** Added to the next attack; `angle`, to the next one against that enemy (the best counts, not both). Like `guard`, through round `until`. */
  edge?: { damage: number; until: number };
  angle?: { damage: number; until: number; foe: string };
  /** ▲ added to the next defence roll. */
  guard?: { value: number; until: number };
  /** Movement put by for this hero's next turn, and what its present turn started with. */
  saved?: number;
  gift?: number;
  /** Monsters: movement lost in this activation. */
  slow?: number;
  stance?: Stance;
  /** Enemies wounded during this turn's breach_dance. */
  danced?: string[];
  /** Charges of gather_vestiges; absent = the one every section starts with. */
  vestiges?: number;
  /** Ally this hero protects (ember_signal). */
  bond?: { to: string; until: number };
  /** Who gave the Shielded it wears. */
  wardBy?: string;
  /** Passives and reactions already spent this round. */
  reacted?: string[];
  /** Reactions the player keeps from answering. */
  held?: string[];
  /** Card of its last attack, and the round it was made in. */
  lastCard?: string;
  loud?: number;
  /** Carries water from the river (blaze.ts). */
  bucket?: true;
  /** Fights under the players' orders (levy.ts). */
  levy?: true;
}

/** What a gauge's keeper is about: drawing for it, boiling over, or cracked open. */
export type Temper = 'channel' | 'overheat' | 'exposed';
export type Uses = Record<string, { n: number; at: number }>;
export type Stance = 'fury' | 'dance' | 'perch';
export type ZoneKind = 'seal' | 'convergence' | 'anchor' | 'chamber' | 'gloom' | 'snare' | 'wall' | 'sector' | 'sanctuary' | 'memory' | 'motif' | 'ash_veil' | 'servant';
/** A lasting mark of a hero's card on the board. It blocks nothing and nobody attacks it; it goes when its owner falls. */
export interface Zone {
  id: string;
  kind: ZoneKind;
  by: string;
  x: number;
  y: number;
  z?: number;
  radius: number;
  /** Last round it stands. */
  until: number;
  /** Heroes who already had its benefit this round. */
  used?: string[];
}

/** What a hero brings into a dungeon from the campaign book or an epic setup. `level` and `upgrades` stay at 1 and none
 *  since the old linear campaign was retired (REGLAMENTO §20.7). */
export interface HeroProgress {
  level: number;
  upgrades: string[];
  cls?: string;
  skills?: string[];
  equipment: Partial<Record<EquipSlot, string>>;
  inventory: string[];
  /** The hero as it was under its old class, and the XP given back: lets the change be undone (specialization.ts). */
  was?: { cls: string; skills: string[]; equipment: Partial<Record<EquipSlot, string>>; inventory: string[]; refund?: number };
}


export type ObjectKind =
  | 'door' | 'gate' | 'chest' | 'trapped_chest' | 'barrel' | 'shrine' | 'lever' | 'token'
  | 'seal' | 'sarcophagus' | 'loot' | 'trap'
  /** The Ember of INT-A, lying on the floor until someone takes it. */
  | 'ember'
  /** A rift of INT-B: brings monsters in while open, closed by passing the test of its secret attribute. */
  | 'fissure'
  /** Undergrowth a mission grows during play, or a cave-in of II-1a: blocks movement and sight like rubble. */
  | 'bramble'
  /** A powder charge of II-1a: 'loose' on the floor until someone takes it, or a rune socket, 'empty' until one is 'set'. */
  | 'charge'
  /** The chains of a prisoner of II-2b: 'locked' until a hero breaks them. */
  | 'shackle'
  /** A skin of lamp oil of II-3a, 'loose' until taken, and the great lantern it is poured into. */
  | 'oil' | 'lantern'
  /** An alarm bell, 'idle' until a hero rings it, once: what comes of it is a BoardEvent of its map waiting for 'rung'. */
  | 'bell'
  /** Something lying on a river bottom (`$`): hidden until a hero searches beside it, then fished out. */
  | 'sunken'
  /** Someone hurt waiting to be lifted by the hero who carries the ward token (MissionDef.relief); blocks nothing. */
  | 'wounded'
  /** Something to search, open or work, and a structural pillar (encounter.ts). */
  | 'cache' | 'support'
  /** Something carried by hand from one place to another (cargo.ts), and a platform between two heights (MapDef.lifts). */
  | 'load' | 'lift';

export interface MapObject {
  id: string;
  kind: ObjectKind;
  x: number;
  y: number;
  /** Surface it stands on (MapDef.objects); absent on the ground. */
  z?: number;
  /** open/closed, broken, active, used, searched, triggered, taken... */
  state: string;
  /** Loot item ids contained (chests, barrels, sarcophagi, loot pickups). */
  loot?: string[];
  /** For traps / trapped chests: has the party detected it? */
  detected?: boolean;
  rotation?: 0 | 1;
  /** Fissures (INT-B): the secret attribute that closes it, those already ruled out and the monster it brings in. */
  attribute?: FissureAttribute;
  ruledOut?: FissureAttribute[];
  spawns?: string;
  /** II-1a: the chest that hides the Vein Map (secret until opened or read by the guide), and whether its secret is out. */
  plan?: boolean;
  known?: boolean;
  /** Encounter props: everybody has learnt that its pool's prize is not here; what it does hold stays secret. */
  dud?: boolean;
  /** Encounter props: how it looks, whether it stands in the way, the pool it was dealt from and what it hides (secret until `known`). */
  look?: PropLook;
  solid?: boolean;
  pool?: string;
  holds?: string;
  /** Loads: settled at a station; `scorched`: fire has reached it once, and the next time takes it. Props that rest after use: the round they answer again. */
  stable?: boolean;
  scorched?: boolean;
  until?: number;
  /** Pillars: integrity left. */
  hp?: number;
  maxHp?: number;
}

export type FissureAttribute = 'strength' | 'knowledge' | 'instinct';

export interface HeroStats {
  damageDealt: number;
  damageBlocked: number;
  healing: number;
  kills: number;
  loot: number;
}

/** Marks the expansion bestiary leaves on the floor (beasts.ts). Announced threats: harm, surge (harm and a push), blow, charge, toll
 *  (movement). Ground: mud, chill (mud to come), spike, snare. For its own side: cover, light, shard, perch, echo, duel, refuge. A
 *  vestige only shows that something happened there. Blood is what a rite leaves (rite.ts): `until` is the round it gives up its dead. */
export type MarkKind = 'harm' | 'surge' | 'blow' | 'charge' | 'toll' | 'mud' | 'chill' | 'spike' | 'snare' | 'cover' | 'light' | 'shard' | 'perch' | 'echo' | 'duel' | 'refuge' | 'vestige' | 'blood';
export interface Mark {
  id: string;
  /** Unit that left it. */
  by: string;
  kind: MarkKind;
  cells: Cell[];
  /** Last round it holds; its owner clears it when it acts in that round. */
  until: number;
  /** Wears out square by square as figures step on it. */
  once?: boolean;
  /** Card that explains it. */
  ability?: string;
}

export interface Telegraph {
  id: string;
  sourceId: string;
  cells: Cell[];
  /** Resolves at the start of this round's enemy phase. */
  resolveRound: number;
  dice: number;
  /** Ability resolved when the telegraph fires (older saves: ash_eruption). */
  abilityId?: string;
}

/** `text` is the Spanish rendering; `msg` (key + arguments) lets each client render the line in its own language. */
export interface LogEntry { round: number; text: string; kind: 'info' | 'combat' | 'loot' | 'system' | 'danger'; msg?: Msg }

export interface GameState {
  revision: number;
  mapId: string;
  /** Campaign chapter being played (`book/place`), when it renames what is on the board (content/chapters.ts). */
  chapter?: string;
  seed: number;
  rngState: number;
  /** Turn order of this round by initiative (§5): unit ids, heroes and awake monsters together; `turn` is whose turn it is. */
  order?: string[];
  turn?: number;
  /** Initiative rolled once per hero and per monster group, kept for the whole mission. */
  init?: Record<string, number>;
  round: number;
  phase: Phase;
  activeHeroId: string | null;
  units: Record<string, Unit>;
  objects: Record<string, MapObject>;
  revealedAreas: string[];
  /** Of those, the ones only seen from outside: their monsters sleep on until somebody gets in. */
  scouted?: string[];
  /** heroId -> playerId */
  owners: Record<string, string>;
  objective: { id: string; progress: number; total: number };
  /** The Hollow's clock: reaching the limit wins the mission for the Hollow (MISIONES §1). */
  clock?: { progress: number; limit: number };
  /** The Hollow's omen deck and hidden hand (§16); redacted snapshots carry only `handCount`. */
  hollow?: { deck: string[]; hand: string[]; discard: string[]; usedOn: string[]; handCount?: number };
  flags: Record<string, boolean | number>;
  /** Wounded lifted so far (MissionDef.relief), by id and in order; `flags.rescued` keeps their number. */
  rescuedIds?: string[];
  /** Encounters (encounter.ts): side objectives, actions put off, flooded cells by "x,y". */
  goals?: Record<string, number>;
  pending?: { round: number; do: ActionDef[] }[];
  flood?: Record<string, true>;
  /** Where each gauge of the encounter stands (gauge.ts). */
  gauges?: Record<string, GaugeState>;
  /** Buildings on fire, buckets left in the river and people already safe (blaze.ts). */
  blaze?: BlazeState;
  /** The gate that has to be beaten down and what the Hollow keeps back (bulwark.ts); whose order its guards await (levy.ts). */
  bulwark?: BulwarkState;
  levy?: LevyState;
  /** The prop the heroes would let the water take next (encounter.ts, `drift`). */
  marked?: string;
  /** How the section before ended, how each one did (`mapId:outcome`, and `mapId:goal:id`), and the monsters left standing in it. */
  entered?: string;
  /** Round this section began (missions in several sections keep counting rounds). */
  since?: number;
  outcomes?: string[];
  left?: Record<string, number>;
  /** Monsters that broke out through the city gate (INT-B), or the points they scored (SiegeDef.breach). */
  escaped?: number;
  /** A siege under way: the gate group each lever works (secret until pulled) and those already known. */
  siege?: { levers: Record<string, number>; known: string[] };
  /** Board events, one-off spawners and encounter triggers already spent. */
  fired?: string[];
  /** Spawners kept out the next time they would come (BoardEvent, 'hold'). */
  held?: string[];
  /** Lava that came after the map was drawn (MISIONES II-1b), by "x,y": the last round it lasts, or 0 for good. */
  lava?: Record<string, number>;
  /** Ground that changed during the game (a breach, a cave-in), by "x,y": the MapDef.rows character the cell has now. */
  terrain?: Record<string, string>;
  /** Surfaces over the ground that collapsed, as "x,y,z". */
  gone?: string[];
  /** Burning cells a Living Slag leaves behind until its next activation (MISIONES §5.1). */
  trails?: { x: number; y: number; by: string }[];
  telegraphs: Telegraph[];
  zones?: Zone[];
  /** Specialization kits already in place (specialization.ts `migrateKits`). */
  kits?: 2;
  /** Squares marked by the expansion bestiary; absent when there are none. */
  marks?: Mark[];
  stats: Record<string, HeroStats>;
  enemiesKilled: number;
  /** Loot cards found in this dungeon, worth gold at the end of a campaign mission (REGLAMENTO §20.4.1). */
  found?: string[];
  /** Missions in several sections: the first section's map, which names the mission (MISIONES §6). */
  firstMapId?: string;
  /** Campaign setup kept for the next section: Act II and the herald relics not yet handed out. */
  act?: 2;
  relics?: string[];
  /** What the Hollow does with them this mission: the one over the whole encounter, uses, those lost with their bearer, and why (arsenal.ts). */
  arsenal?: { field?: string; spent?: Uses; lost?: string[]; /** Relics that have seen this mission: who bore each one and how often it answered. */ brought?: Record<string, { by: string; used: number }>; why: string[] };
  /** Missions the party has lost in a row: the Hollow brings one relic less (arsenal.ts). */
  mercy?: number;
  /** Chest pools drawn from: what is left in each bag, by entry (loot.ts). */
  bags?: Record<string, number[]>;
  /** Gold found in chests, credited once with the mission's result. */
  goldFound?: number;
  log: LogEntry[];
  /** Last AI decision explanations (debug panel). */
  aiTrace: string[];
  /** Quick games at an epic level (REGLAMENTO §21), so a restart keeps it. */
  epic?: 'advanced' | 'expert';
  /** Dice rules, only when they are not those of the campaign ('ashes-1'). Set when the game is created, never by a command. */
  dice?: DiceProfileId;
}

// ---------------------------------------------------------------- commands

/** `second`: the other monster of an attack on two. */
export type Target = { unitId?: string; second?: string; cell?: Cell; objectId?: string };

export type GameCommand =
  | { type: 'activate'; heroId: string }
  | { type: 'move'; heroId: string; to: Cell }
  | { type: 'ability'; heroId: string; abilityId: string; target: Target }
  | { type: 'interact'; heroId: string; objectId: string; attribute?: FissureAttribute }
  | { type: 'useItem'; heroId: string; itemId: string; targetId?: string; cell?: Cell }
  | { type: 'equip'; heroId: string; itemId: string; slot?: EquipSlot }
  | { type: 'unequip'; heroId: string; slot: EquipSlot }
  | { type: 'revive'; heroId: string; targetId: string }
  | { type: 'rest'; heroId: string }
  | { type: 'stand'; heroId: string }
  | { type: 'search'; heroId: string }
  /** `woundedId`: which of the wounded in reach the escort lifts (`woundedBeside`); left out, the first of them. */
  | { type: 'endActivation'; heroId: string; woundedId?: string }
  /** Keeps a reaction from answering, or lets it answer again. Free, at any time in the heroes' phase. */
  | { type: 'hold'; heroId: string; abilityId: string; on: boolean }
  /** «Dejad el nombre»: said once, beside the herald, where the story allows it (flag `relief`). */
  | { type: 'leaveName'; heroId: string }
  /** The party gives the mission up, everyone standing on the stairs it came down (flag `stair`). */
  | { type: 'withdraw'; heroId: string }
  /** Jumps after a floor that fell, from the edge it left (sinking.ts); the turn ends there. */
  | { type: 'plunge'; heroId: string }
  /** Trades tokens with a hero beside, or with any before anybody plays (tokens.ts): places in each one's hand. Free. */
  | { type: 'trade'; heroId: string; withId: string; give: number[]; take: number[] }
  | { type: 'endRound' }
  /** Any player, for the whole party: which prop the water takes on the Hollow's turn. */
  | { type: 'mark'; objectId: string }
  /** Throws the bucket the hero carries on the fire of the building they stand in (blaze.ts). */
  | { type: 'douse'; heroId: string }
  /** Any player, for the whole party and once: help for one building on fire. */
  | { type: 'help'; site: string }
  /** Those who fight for the heroes, after `heroId`'s turn: one of them walks or shoots; and that is all, or not yet (levy.ts). */
  | { type: 'order'; heroId: string; unitId: string; to?: Cell; targetId?: string }
  | { type: 'dismiss'; heroId: string }
  // development-only commands (rejected unless debug is enabled)
  | { type: 'debug'; op: 'autoplay' | 'revealAll' | 'killEnemies' | 'bossLow' | 'healParty' | 'skipToBoss' | 'downParty' | 'clockNear' }
  /** Map design: drops a figure on any free walkable cell (z 1 = deck/roof top), wherever it is. */
  | { type: 'debug'; op: 'place'; unitId: string; cell: Cell };

export interface CommandEnvelope {
  /** Unique id generated by the client; duplicates are ignored. */
  id: string;
  command: GameCommand;
}

// ---------------------------------------------------------------- events

export interface AttackBreakdown {
  /** Rules the dice were read with. */
  profile: DiceProfileId;
  /** The faces that count, after any reroll. */
  attackDice: DieRoll[];
  defenseDice: DieRoll[];
  /** Attack dice thrown again on the way to `attackDice`. */
  rerolls?: Reroll[];
  /** ♥ rolled, plus ember bonuses. */
  attack: number;
  /** ▲ rolled by the defender. */
  defense: number;
  pierce: number;
  embers: number;
  /** Range rolled, and range the distance asked for (0 for melee). */
  range: number;
  needRange: number;
  /** A ✕ or too little range: no damage at all. */
  miss: boolean;
  shieldAbsorbed: number;
  damage: number;
}

export type GameEvent =
  | { type: 'phase'; phase: Phase; round: number }
  | { type: 'activated'; unitId: string }
  | { type: 'moved'; unitId: string; path: Cell[]; mode: 'walk' | 'teleport' | 'leap' | 'knockback' | 'fall' | 'fly' | 'swept' }
  | { type: 'attack'; attackerId: string; targetId: string; abilityId: string; style: 'melee' | 'ranged' | 'magic'; breakdown: AttackBreakdown; hpAfter: number; killed: boolean; downed: boolean }
  | { type: 'abilityCast'; unitId: string; abilityId: string; cells?: Cell[]; center?: Cell; targetId?: string; style: 'melee' | 'ranged' | 'magic' | 'support' }
  /** A hero's standing capacity made a difference (§2). */
  | { type: 'capacity'; unitId: string; capacity: string; targetId?: string }
  /** A passive or a reaction of a specialization answered. */
  | { type: 'answer'; unitId: string; abilityId: string; targetId?: string }
  | { type: 'zones' }
  | { type: 'heal'; sourceId: string; targetId: string; amount: number; hpAfter: number; dice?: DieRoll[] }
  | { type: 'damage'; targetId: string; amount: number; hpAfter: number; source: string; killed: boolean; downed: boolean }
  | { type: 'status'; targetId: string; status: StatusId; added: boolean; rounds?: number; value?: number }
  | { type: 'object'; objectId: string; state: string; byId?: string }
  | { type: 'areaRevealed'; areaId: string; enemyIds: string[] }
  | { type: 'loot'; heroId: string; itemIds: string[]; objectId?: string; gold?: number; found?: string }
  /** An item or a relic did something: `text` names the effect in the chronicle. */
  | { type: 'gear'; unitId: string; itemId: string; targetId?: string }
  | { type: 'trap'; unitId: string; objectId: string; damage: number }
  | { type: 'revived'; unitId: string; byId: string; hpAfter: number; dice?: DieRoll[] }
  /** An attribute test (§9): passed with no more ▲ than `limit`. */
  | { type: 'test'; unitId: string; attribute: Attribute; dice: DieRoll[]; shields: number; limit: number; passed: boolean }
  /** `from`: how an encounter brings it in. */
  | { type: 'spawned'; unitId: string; x: number; y: number; z?: number; from?: SpawnFrom }
  | { type: 'telegraph'; telegraph: Telegraph }
  | { type: 'telegraphResolved'; telegraphId: string }
  /** Every mark on the board after a change. */
  | { type: 'marks'; marks: Mark[] }
  | { type: 'bossIntro'; unitId: string }
  | { type: 'bossPhase'; unitId: string; phase: 'defensive' | 'enraged' | 'turn' }
  | { type: 'objective'; id: string; progress: number; total: number }
  | { type: 'section'; mapId: string }
  /** The board itself changed (GameState.terrain, GameState.gone): cells to redraw, and what the players see and hear. */
  | { type: 'terrain'; cells: Cell[]; effect: 'breach' | 'collapse' | 'rubble' | 'sink' }
  /** A figure goes down through a broken floor; a 'moved' brings it back where it lands (sinking.ts). */
  | { type: 'plunged'; unitId: string }
  /** A hero's token is turned over and gone; two heroes traded some, nobody else knows which; a light bursts around a figure (tokens.ts). */
  | { type: 'token'; heroId: string; colour: TokenColour; byId: string }
  | { type: 'traded'; heroId: string; withId: string }
  | { type: 'burst'; unitId: string; reach: number }
  /** A side objective of the encounter moved on. */
  | { type: 'goal'; id: string; progress: number; total: number }
  /** The party points at a prop; the water carries one off and shows what it hides. */
  | { type: 'marked'; objectId: string }
  | { type: 'drifted'; objectId: string; from: Cell; to: Cell }
  /** A pillar came down there; water covered those cells. */
  /** A monster turns on a pillar; its loss of integrity comes right behind. */
  | { type: 'strikes'; unitId: string; objectId: string }
  | { type: 'collapse'; x: number; y: number }
  | { type: 'flood'; cells: Cell[] }
  | { type: 'fire'; cells: Cell[]; lit: boolean }
  /** Lava spread or was poured (MISIONES II-1b): the board redraws it from `GameState.lava`. */
  | { type: 'lava' }
  | { type: 'clock'; progress: number; limit: number }
  /** A gauge moved, and what its keeper shows it is about (gauge.ts). */
  | { type: 'gauge'; id: string; n: number; by: number }
  | { type: 'temper'; unitId: string; is: Temper | 'guard' }
  /** The fire of a building changed, how it stands now and how many are safe; a hero filled a bucket, or no longer has it. */
  | { type: 'blaze'; id: string; why: BlazeWhy; left: number; ruin: number; out?: true; saved: number; byId?: string }
  | { type: 'bucket'; unitId: string; has: boolean }
  /** The gate lost health, or held against a blow (bulwark.ts). */
  | { type: 'bulwark'; why: BulwarkWhy; n: number; hp: number; max: number; byId: string; dice?: DieRoll[] }
  /** An action of a rite (rite.ts): the health it cost, what it moves it on and the dice of the great one. */
  | { type: 'rite'; unitId: string; abilityId: string; cost: number; gain: number; dice?: DieRoll[] }
  /** Part of a blow on `targetId` is taken by a figure beside it. */
  | { type: 'link'; unitId: string; targetId: string; amount: number }
  | { type: 'omen'; omenId: string; targetId?: string }
  | { type: 'itemUsed'; heroId: string; itemId: string; targetId: string }
  | { type: 'equipment'; heroId: string }
  | { type: 'log'; entry: LogEntry }
  | { type: 'gameOver'; result: 'victory' | 'defeat' };

export interface CommandResult {
  ok: boolean;
  /** Spanish text of the refusal; `errorMsg` renders it in any language. */
  error?: string;
  errorMsg?: Msg;
  events: GameEvent[];
}
