import type { Msg } from './i18n';
// Shared contracts: game state, commands and domain events.
// The simulation is pure TypeScript and never touches the DOM or WebGL.

export type Side = 'hero' | 'enemy';
/** 'camp' only exists in campaigns, between dungeons: heroes pick their level-up upgrade. */
export type Phase = 'camp' | 'heroes' | 'enemies' | 'environment' | 'victory' | 'defeat';

export interface Cell { x: number; y: number }

export type DieType = 'crimson' | 'amber' | 'azure' | 'steel' | 'ivory';
export type DieSymbol = 'damage' | 'crit' | 'shield' | 'accuracy' | 'magic' | 'heal' | 'miss';

/** One face of a die: symbol counts. */
export interface DieFace { symbols: Partial<Record<DieSymbol, number>> }

export interface DieRoll { die: DieType; face: number }

export type StatusId = 'burning' | 'frozen' | 'poisoned' | 'stunned' | 'shielded' | 'blessed' | 'weakened' | 'taunting';

export interface StatusEffect {
  id: StatusId;
  /** Rounds remaining; decremented at round resolution, removed at 0. */
  rounds: number;
  /** Magnitude (shield points for 'shielded'). */
  value?: number;
}

export type EquipSlot = 'weapon' | 'offhand' | 'trinket';

export interface Unit {
  id: string;
  defId: string;
  side: Side;
  x: number;
  y: number;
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
  cooldowns: Record<string, number>;
  equipment: Partial<Record<EquipSlot, string>>;
  inventory: string[];
  heroicUsed: boolean;
  /** Enemies: whether they have been discovered/awakened. */
  awake: boolean;
  facing: number; // radians around Y, presentation hint only
  /** Abilities already used during the current activation (prevents repeats). */
  usedThisActivation: string[];
  /** Campaign heroes: level (1 = base) and the ability ids chosen at each level-up (repeats allowed). */
  level?: number;
  upgrades?: string[];
}

/** What a hero carries from one campaign dungeon to the next. */
export interface HeroProgress {
  level: number;
  upgrades: string[];
  equipment: Partial<Record<EquipSlot, string>>;
  inventory: string[];
}

export interface CampaignState {
  /** Position in CAMPAIGN_MAPS. */
  index: number;
  /** The party as it entered the current dungeon (a retry after defeat restores it). */
  party: Record<string, HeroProgress>;
  /** Heroes that still have to choose their upgrade in the camp phase. */
  pending: string[];
  /** Dungeons already cleared. */
  history: { mapId: string; rounds: number }[];
}

export type ObjectKind =
  | 'door' | 'gate' | 'chest' | 'trapped_chest' | 'barrel' | 'shrine' | 'lever'
  | 'seal' | 'sarcophagus' | 'loot' | 'trap';

export interface MapObject {
  id: string;
  kind: ObjectKind;
  x: number;
  y: number;
  /** open/closed, broken, active, used, searched, triggered, taken... */
  state: string;
  /** Loot item ids contained (chests, barrels, sarcophagi, loot pickups). */
  loot?: string[];
  /** For traps / trapped chests: has the party detected it? */
  detected?: boolean;
  rotation?: 0 | 1;
}

export interface HeroStats {
  damageDealt: number;
  damageBlocked: number;
  healing: number;
  kills: number;
  loot: number;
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
  seed: number;
  rngState: number;
  round: number;
  phase: Phase;
  activeHeroId: string | null;
  units: Record<string, Unit>;
  objects: Record<string, MapObject>;
  revealedAreas: string[];
  /** heroId -> playerId */
  owners: Record<string, string>;
  objective: { id: string; progress: number; total: number };
  flags: Record<string, boolean | number>;
  telegraphs: Telegraph[];
  stats: Record<string, HeroStats>;
  enemiesKilled: number;
  log: LogEntry[];
  /** Last AI decision explanations (debug panel). */
  aiTrace: string[];
  /** Present only in campaign games. */
  campaign?: CampaignState;
}

// ---------------------------------------------------------------- commands

export type Target = { unitId?: string; cell?: Cell; objectId?: string };

export type GameCommand =
  | { type: 'activate'; heroId: string }
  | { type: 'move'; heroId: string; to: Cell }
  | { type: 'ability'; heroId: string; abilityId: string; target: Target }
  | { type: 'interact'; heroId: string; objectId: string }
  | { type: 'useItem'; heroId: string; itemId: string; targetId?: string }
  | { type: 'equip'; heroId: string; itemId: string }
  | { type: 'unequip'; heroId: string; slot: EquipSlot }
  | { type: 'revive'; heroId: string; targetId: string }
  | { type: 'defend'; heroId: string }
  | { type: 'search'; heroId: string }
  | { type: 'endActivation'; heroId: string }
  | { type: 'endRound' }
  | { type: 'upgrade'; heroId: string; abilityId: string }
  // development-only commands (rejected unless debug is enabled)
  | { type: 'debug'; op: 'autoplay' | 'revealAll' | 'killEnemies' | 'bossLow' | 'healParty' | 'skipToBoss' | 'downParty' };

export interface CommandEnvelope {
  /** Unique id generated by the client; duplicates are ignored. */
  id: string;
  command: GameCommand;
}

// ---------------------------------------------------------------- events

export interface AttackBreakdown {
  attackDice: DieRoll[];
  defenseDice: DieRoll[];
  attack: number;
  defense: number;
  pierce: number;
  crit: boolean;
  shieldAbsorbed: number;
  damage: number;
  cover: boolean;
}

export type GameEvent =
  | { type: 'phase'; phase: Phase; round: number }
  | { type: 'activated'; unitId: string }
  | { type: 'moved'; unitId: string; path: Cell[]; mode: 'walk' | 'teleport' | 'leap' | 'knockback' }
  | { type: 'attack'; attackerId: string; targetId: string; abilityId: string; style: 'melee' | 'ranged' | 'magic'; breakdown: AttackBreakdown; hpAfter: number; killed: boolean; downed: boolean }
  | { type: 'abilityCast'; unitId: string; abilityId: string; cells?: Cell[]; center?: Cell; targetId?: string; style: 'melee' | 'ranged' | 'magic' | 'support' }
  | { type: 'heal'; sourceId: string; targetId: string; amount: number; hpAfter: number; dice?: DieRoll[] }
  | { type: 'damage'; targetId: string; amount: number; hpAfter: number; source: string; killed: boolean; downed: boolean }
  | { type: 'status'; targetId: string; status: StatusId; added: boolean; rounds?: number; value?: number }
  | { type: 'object'; objectId: string; state: string; byId?: string }
  | { type: 'areaRevealed'; areaId: string; enemyIds: string[] }
  | { type: 'loot'; heroId: string; itemIds: string[]; objectId?: string }
  | { type: 'trap'; unitId: string; objectId: string; damage: number }
  | { type: 'revived'; unitId: string; byId: string; hpAfter: number }
  | { type: 'spawned'; unitId: string; x: number; y: number }
  | { type: 'telegraph'; telegraph: Telegraph }
  | { type: 'telegraphResolved'; telegraphId: string }
  | { type: 'bossIntro'; unitId: string }
  | { type: 'bossPhase'; unitId: string; phase: 'defensive' | 'enraged' }
  | { type: 'objective'; id: string; progress: number; total: number }
  | { type: 'itemUsed'; heroId: string; itemId: string; targetId: string }
  | { type: 'equipment'; heroId: string }
  | { type: 'upgrade'; heroId: string; abilityId: string }
  | { type: 'log'; entry: LogEntry }
  | { type: 'gameOver'; result: 'victory' | 'defeat' };

export interface CommandResult {
  ok: boolean;
  /** Spanish text of the refusal; `errorMsg` renders it in any language. */
  error?: string;
  errorMsg?: Msg;
  events: GameEvent[];
}
