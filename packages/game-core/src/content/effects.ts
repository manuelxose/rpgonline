/**
 * What an item or a relic can do, as data (docs/OBJETOS.md). An effect names the moment it answers at, what it asks for and
 * what it does; the engine runs it (gear.ts) and the text on the card is written from the same data. Nothing else is allowed:
 * a card never carries code.
 */
import type { DieType, StatusId } from '../types';

/** Moments of the game an effect may answer at. */
export type When =
  | 'attack' | 'ember' | 'miss' | 'hit' | 'kill' | 'guard' | 'struck' | 'turnStart' | 'turnEnd' | 'heal' | 'fall' | 'chest' | 'consume' | 'use'
  /** The Hollow's faces only: the start of its round, and one of its own falling. */
  | 'round' | 'fell';

/** What has to be true. About the bearer, the other figure of the moment, or the attack. */
export type Cond =
  | 'melee' | 'ranged' | 'magic' | 'first' | 'moved' | 'still' | 'fresh' | 'tired' | 'hurt' | 'crowd' | 'clear' | 'high' | 'company'
  | 'far' | 'near' | 'full' | 'bloodied' | 'leader' | 'alone' | 'afflicted' | 'burning' | 'poisoned' | 'immobilized' | 'clock';

export interface Ops {
  // this attack or this defence
  damage?: number; pierce?: number; range?: number; armor?: number; reroll?: 'miss';
  // whoever `to` points at
  heal?: number; rest?: number; move?: number; shield?: number; edge?: number; guard?: number; cleanse?: number; bless?: true;
  status?: StatusId; rounds?: number; harm?: number; drain?: number; slow?: number; push?: number; pull?: number; blink?: number;
  act?: number; stand?: number; refund?: true; recharge?: true;
  // the party, the board or the Hollow
  gold?: number; reveal?: number; surge?: number; summon?: number; omen?: number; clock?: number;
}
export type Op = keyof Ops;
/** `blast`: every foe within `radius` of a cell; `allies` counts the bearer; `foes` are those within `radius` of the bearer. */
export type Aim = 'self' | 'foe' | 'other' | 'ally' | 'allies' | 'foes' | 'blast' | 'spot';

export interface Effect {
  on: When;
  if?: Cond[];
  do: Ops;
  /** Default `self`. `other`: another foe within `radius` of the one just hit. */
  to?: Aim;
  /** Cells away a target may be (`foe`, `ally`, `blast`, `spot`); 1 when absent. */
  reach?: number;
  radius?: number;
  cost?: { ember?: number; fatigue?: number; ap?: number; hp?: number };
  /** Uses before it is exhausted, and when they come back. Absent: every time. */
  per?: 'turn' | 'round' | 'mission';
  uses?: number;
}

const AFTER: Op[] = ['heal', 'rest', 'move', 'shield', 'edge', 'guard', 'status', 'rounds', 'harm', 'drain', 'slow', 'push', 'pull', 'cleanse', 'bless'];
/** What each moment can carry: the registry the validator and the engine share. */
export const LEGAL: Record<When, Op[]> = {
  attack: ['damage', 'pierce', 'range'],
  ember: ['damage', 'pierce', ...AFTER],
  miss: ['reroll', 'drain', 'rest', 'harm', 'move'],
  hit: AFTER,
  kill: AFTER,
  guard: ['armor'],
  struck: AFTER,
  turnStart: [...AFTER, 'reveal', 'surge'],
  turnEnd: AFTER,
  heal: ['heal', 'rest', 'shield', 'cleanse', 'edge', 'guard'],
  fall: ['stand'],
  chest: ['gold', 'rest', 'omen'],
  consume: ['refund', 'rest', 'heal'],
  use: [...AFTER, 'blink', 'act', 'recharge', 'reveal'],
  round: [...AFTER, 'omen', 'clock'],
  fell: ['summon'],
};
export const CONDS: Cond[] = ['melee', 'ranged', 'magic', 'first', 'moved', 'still', 'fresh', 'tired', 'hurt', 'crowd', 'clear', 'high', 'company', 'far', 'near', 'full', 'bloodied', 'leader', 'alone', 'afflicted', 'burning', 'poisoned', 'immobilized', 'clock'];
export const AIMS: Aim[] = ['self', 'foe', 'other', 'ally', 'allies', 'foes', 'blast', 'spot'];
/** Only the Hollow's faces may carry these. */
export const HOLLOW_ONLY: (When | Op)[] = ['round', 'fell', 'surge', 'summon', 'omen', 'clock'];
/** What only a hero's turn keeps track of: no use on a card of the Hollow. */
export const HERO_ONLY: Cond[] = ['first', 'moved', 'still', 'fresh', 'tired'];
/** Conditions about the bearer alone: the only ones a bonus to reach may ask for. */
export const OWN: Cond[] = ['melee', 'ranged', 'magic', 'first', 'moved', 'still', 'fresh', 'tired', 'hurt', 'crowd', 'clear', 'company', 'clock'];
/** Moments with no other figure in them: `foe` there needs a choice of target. */
export const CHOSEN: When[] = ['use', 'round', 'turnStart', 'turnEnd'];

// ---------------------------------------------------------------- the words on the card

type Lang = 'es' | 'en';
type Say = Record<Lang, string>;
const DIE: Record<DieType, Say> = {
  ivory: { es: 'marfil', en: 'ivory' }, crimson: { es: 'carmesí', en: 'crimson' }, amber: { es: 'ámbar', en: 'amber' },
  ash: { es: 'ceniza', en: 'ash' }, steel: { es: 'acero', en: 'steel' }, obsidian: { es: 'obsidiana', en: 'obsidian' },
};
const STATUS: Record<StatusId, Say> = {
  burning: { es: 'Ardiendo', en: 'Burning' }, immobilized: { es: 'Inmovilizado', en: 'Immobilized' }, poisoned: { es: 'Envenenado', en: 'Poisoned' },
  stunned: { es: 'Aturdido', en: 'Stunned' }, shielded: { es: 'Escudado', en: 'Shielded' }, blessed: { es: 'Bendecido', en: 'Blessed' },
  weakened: { es: 'Debilitado', en: 'Weakened' }, taunting: { es: 'Provocando', en: 'Taunting' },
};
const WHEN: Record<When, Say> = {
  attack: { es: '', en: '' }, ember: { es: '', en: '' },
  miss: { es: 'Si fallas', en: 'If you miss' }, hit: { es: 'Al herir', en: 'On a wound' }, kill: { es: 'Al abatir', en: 'On a kill' },
  guard: { es: 'Al defenderte', en: 'As you defend' }, struck: { es: 'Cuando te hieren', en: 'When you are wounded' },
  turnStart: { es: 'Al empezar tu turno', en: 'As your turn starts' }, turnEnd: { es: 'Al acabar tu turno', en: 'As your turn ends' },
  heal: { es: 'Cuando curas a otro', en: 'When you heal another' }, fall: { es: 'Cuando ibas a caer', en: 'When you would fall' },
  chest: { es: 'Al abrir un cofre', en: 'On opening a chest' }, consume: { es: 'Al gastar un consumible', en: 'On using a consumable' },
  use: { es: '', en: '' }, round: { es: 'Al empezar la ronda del Hueco', en: "As the Hollow's round starts" }, fell: { es: 'Cuando cae uno de los suyos', en: 'When one of its own falls' },
};
const COND: Record<Cond, Say> = {
  melee: { es: 'cuerpo a cuerpo', en: 'in melee' }, ranged: { es: 'a distancia', en: 'at range' }, magic: { es: 'con magia', en: 'with magic' },
  first: { es: 'en tu primer ataque del turno', en: 'on your first attack this turn' }, moved: { es: 'si te has movido', en: 'if you moved' }, still: { es: 'si no te has movido', en: 'if you have not moved' },
  fresh: { es: 'si no tienes fatiga', en: 'if you have no fatigue' }, tired: { es: 'con la mitad de tu Aliento gastado', en: 'with half your Breath spent' }, hurt: { es: 'con la mitad de tu vida o menos', en: 'at half health or less' },
  crowd: { es: 'con 2 o más enemigos adyacentes', en: 'with 2 or more foes adjacent' }, clear: { es: 'sin enemigos adyacentes', en: 'with no foe adjacent' }, high: { es: 'desde más altura', en: 'from higher ground' }, company: { es: 'con un aliado adyacente', en: 'with an ally adjacent' },
  far: { es: 'a 4 casillas o más', en: 'at 4 cells or more' }, near: { es: 'a un enemigo adyacente', en: 'against an adjacent foe' }, full: { es: 'contra quien está ileso', en: 'against an unhurt foe' }, bloodied: { es: 'contra quien está a media vida o menos', en: 'against a foe at half health or less' },
  leader: { es: 'contra capitanes y heraldos', en: 'against captains and heralds' }, alone: { es: 'contra quien no tiene a los suyos al lado', en: 'against a foe with none of its own beside it' }, afflicted: { es: 'contra quien sufre un estado', en: 'against a foe under a condition' },
  burning: { es: 'contra quien arde', en: 'against a burning foe' }, poisoned: { es: 'contra un envenenado', en: 'against a poisoned foe' }, immobilized: { es: 'contra un inmovilizado', en: 'against an immobilized foe' }, clock: { es: 'si la misión tiene reloj', en: 'if the mission has a clock' },
};
const cells = (n: number, l: Lang) => (l === 'es' ? `${n} casilla${n === 1 ? '' : 's'}` : `${n} cell${n === 1 ? '' : 's'}`);

function say(o: Ops, l: Lang, foe: boolean): string[] {
  const es = l === 'es', out: string[] = [], add = (a: string, b: string) => out.push(es ? a : b);
  if (o.damage) add(`+${o.damage} de daño`, `+${o.damage} damage`);
  if (o.pierce) add(`Perforante ${o.pierce}`, `Pierce ${o.pierce}`);
  if (o.range) add(`+${o.range} de alcance`, `+${o.range} range`);
  if (o.armor) add(`+${o.armor} ▲`, `+${o.armor} ▲`);
  if (o.reroll) add('repite el dado que falló', 'reroll the die that failed');
  if (o.heal) add(`cura ${o.heal}`, `heal ${o.heal}`);
  if (o.rest) add(`recupera ${o.rest} de fatiga`, `recover ${o.rest} fatigue`);
  if (o.move) add(`+${o.move} de movimiento`, `+${o.move} movement`);
  if (o.shield) add(`Escudado ${o.shield}`, `Shielded ${o.shield}`);
  if (o.edge) add(`+${o.edge} de daño en el próximo ataque`, `+${o.edge} damage on the next attack`);
  if (o.guard) add(`+${o.guard} ▲ en la próxima defensa`, `+${o.guard} ▲ on the next defence`);
  if (o.bless) add('Bendecido', 'Blessed');
  if (o.cleanse) add(`quita ${o.cleanse} estado${o.cleanse === 1 ? '' : 's'}`, `remove ${o.cleanse} condition${o.cleanse === 1 ? '' : 's'}`);
  if (o.harm) add(`${o.harm} de daño sin defensa`, `${o.harm} damage, no defence`);
  if (o.status) out.push(STATUS[o.status][l]);
  if (o.drain) add(foe ? `sufre ${o.drain} de fatiga` : `sufres ${o.drain} de fatiga`, foe ? `suffers ${o.drain} fatigue` : `you suffer ${o.drain} fatigue`);
  if (o.slow) add(`-${o.slow} de movimiento en su turno`, `-${o.slow} movement on its turn`);
  if (o.push) add(`empuja ${cells(o.push, l)}`, `push ${cells(o.push, l)}`);
  if (o.pull) add(`atrae ${cells(o.pull, l)}`, `pull ${cells(o.pull, l)}`);
  if (o.blink) add(`salta a una casilla libre que veas a ${o.blink} o menos`, `step to a free cell you can see within ${o.blink}`);
  if (o.act) add('+1 acción', '+1 action');
  if (o.stand) add(`te quedas en pie con ${o.stand} de vida`, `you stay up with ${o.stand} health`);
  if (o.refund) add('recuperas la acción', 'you get the action back');
  if (o.recharge) add('tus objetos agotados vuelven a estar listos', 'your exhausted items are ready again');
  if (o.gold) add(`+${o.gold} de oro`, `+${o.gold} gold`);
  if (o.reveal) add(`descubre trampas a ${o.reveal} casillas`, `find traps within ${o.reveal} cells`);
  if (o.surge) add(`+${o.surge} de Velocidad en este turno`, `+${o.surge} Speed this turn`);
  if (o.summon) add(o.summon === 1 ? 'llega 1 refuerzo' : `llegan ${o.summon} refuerzos`, o.summon === 1 ? '1 reinforcement arrives' : `${o.summon} reinforcements arrive`);
  if (o.omen) add(`el Hueco roba ${o.omen} Presagio${o.omen === 1 ? '' : 's'}`, `the Hollow draws ${o.omen} Omen${o.omen === 1 ? '' : 's'}`);
  if (o.clock) add(`el reloj avanza ${o.clock}`, `the clock moves ${o.clock}`);
  return out;
}

/** Who gets it, when that is not whoever carries the card. */
function whom(e: Effect, l: Lang): string {
  const es = l === 'es', r = e.reach ?? 1, n = e.radius ?? 1;
  const picked = CHOSEN.includes(e.on);
  switch (e.to) {
    case 'foe': return picked ? (es ? `un enemigo a ${cells(r, l)}` : `a foe within ${cells(r, l)}`) : '';
    case 'other': return es ? `otro enemigo a ${cells(n, l)} del herido` : `another foe within ${cells(n, l)} of the wounded one`;
    case 'ally': return es ? `un aliado a ${cells(r, l)} o tú` : `an ally within ${cells(r, l)}, or you`;
    case 'allies': return es ? `tú y los tuyos a ${cells(n, l)}` : `you and yours within ${cells(n, l)}`;
    case 'foes': return es ? `los enemigos a ${cells(n, l)}` : `foes within ${cells(n, l)}`;
    case 'blast': return es ? `los enemigos a ${cells(n, l)} de un punto (alcance ${r})` : `foes within ${cells(n, l)} of a point (range ${r})`;
  }
  return '';
}
const LIMIT = (e: Effect, l: Lang): string => {
  if (!e.per) return '';
  const n = e.uses ?? 1, es = l === 'es';
  const by = es ? { turn: 'por turno', round: 'por ronda', mission: 'por misión' }[e.per] : { turn: 'per turn', round: 'per round', mission: 'per mission' }[e.per];
  return es ? `${n === 1 ? 'una vez' : `${n} veces`} ${by}` : `${n === 1 ? 'once' : `${n} times`} ${by}`;
};
const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** One line of rules, written from the effect itself so the card can never say something else. */
export function effectText(e: Effect, l: Lang): string {
  const es = l === 'es', cost: string[] = [];
  if (e.on === 'use') cost.push(e.cost?.ap ? (es ? 'Acción' : 'Action') : (es ? 'Sin acción' : 'No action'));
  if (e.cost?.ember) cost.push('✦'.repeat(e.cost.ember));
  if (e.cost?.fatigue) cost.push(es ? `${e.cost.fatigue} de fatiga` : `${e.cost.fatigue} fatigue`);
  if (e.cost?.hp) cost.push(es ? `${e.cost.hp} de vida` : `${e.cost.hp} health`);
  const conds = (e.if ?? []).map((c) => COND[c][l]).join(', ');
  const head = [WHEN[e.on][l], conds].filter(Boolean).join(' ');
  const what = [...(whom(e, l) ? [whom(e, l)] : []), say(e.do, l, e.to !== undefined && e.to !== 'self').join(es ? ' y ' : ' and ')].join(': ');
  // a passive bonus reads the other way round: what first, then when
  const passive = e.on === 'attack';
  const body = passive ? [what, conds].filter(Boolean).join(' ') : [head, what].filter(Boolean).join(': ');
  const limit = LIMIT(e, l);
  return `${cost.length ? `${cost.join(' + ')}: ` : ''}${cost.length ? body : upper(body)}${limit ? ` (${limit})` : ''}.`;
}

export const statusName = (s: StatusId, l: Lang) => STATUS[s][l];
export const dieWord = (d: DieType, l: Lang) => DIE[d][l];
