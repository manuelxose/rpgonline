/**
 * The catalogue of gear, finds and relics (docs/OBJETOS.md): data in `catalog/*.json`, turned here into the items, weapon
 * cards, relics and chest pools the game already knows how to use. `catalog-check.ts` validates it and imports new rows.
 */
import type { DieType, EquipSlot, StatusId } from '../types';
import type { AbilityDef } from './abilities';
import type { ItemDef } from './items';
import type { RelicDef } from './relics';
import type { Attribute } from './units';
import { dieWord, effectText, statusName, type Effect } from './effects';
import shop1 from './catalog/shop-1.json';
import shop2 from './catalog/shop-2.json';
import loot from './catalog/loot.json';
import relics from './catalog/relics.json';
import pools from './catalog/pools.json';
import states from './catalog/states.json';

export const SCHEMA_VERSION = 1;
export type Role = 'warrior' | 'scout' | 'mage' | 'healer';
export const ROLES: Role[] = ['warrior', 'scout', 'mage', 'healer'];
export const THEMES = ['forge', 'bone', 'crystal', 'root', 'marsh', 'ruin', 'ash', 'ice', 'fire', 'light', 'shadow'] as const;
export type Theme = (typeof THEMES)[number];
/** Families, by the shelf of the coverage matrix they count for. */
export const FAMILIES = {
  melee: ['shortsword', 'longsword', 'greatsword', 'axe', 'dagger', 'mace', 'hammer', 'pick', 'spear', 'halberd', 'scythe', 'sickle', 'club', 'flail', 'polehook', 'thrown', 'sidearm'],
  ranged: ['lightbow', 'longbow', 'compoundbow', 'crossbow', 'handcrossbow', 'sling', 'firearm', 'exotic'],
  channel: ['wand', 'staff', 'scepter', 'rune', 'grimoire', 'focus', 'orb', 'seal', 'summoner'],
  defence: ['buckler', 'shield', 'lightarmor', 'mediumarmor', 'heavyarmor', 'robe', 'cloak'],
  accessory: ['ring', 'pendant', 'brooch', 'mask', 'helm', 'gloves', 'bracer', 'belt', 'boots', 'talisman'],
  utility: ['potion', 'food', 'bomb', 'scroll', 'tool', 'map', 'device'],
} as const;
export type Shelf = keyof typeof FAMILIES;
export type Family = (typeof FAMILIES)[Shelf][number];
export const shelfOf = (f: string): Shelf => (Object.keys(FAMILIES) as Shelf[]).find((k) => (FAMILIES[k] as readonly string[]).includes(f))!;

/** What a card says it is: Spanish, English. */
export const FAMILY_NAME: Record<Family, [string, string]> = {
  shortsword: ['Espada corta', 'Shortsword'], longsword: ['Espada larga', 'Longsword'], greatsword: ['Mandoble', 'Greatsword'], axe: ['Hacha', 'Axe'], dagger: ['Daga', 'Dagger'], mace: ['Maza', 'Mace'],
  hammer: ['Martillo', 'Hammer'], pick: ['Pico', 'Pick'], spear: ['Lanza', 'Spear'], halberd: ['Alabarda', 'Halberd'], scythe: ['Guadaña', 'Scythe'], sickle: ['Hoz', 'Sickle'],
  club: ['Garrote', 'Club'], flail: ['Mangual', 'Flail'], polehook: ['Gancho de asta', 'Polehook'], thrown: ['Arma arrojadiza', 'Thrown weapon'], sidearm: ['Arma auxiliar', 'Sidearm'], lightbow: ['Arco ligero', 'Light bow'],
  longbow: ['Arco largo', 'Longbow'], compoundbow: ['Arco compuesto', 'Composite bow'], crossbow: ['Ballesta', 'Crossbow'], handcrossbow: ['Ballesta de mano', 'Hand crossbow'], sling: ['Honda', 'Sling'], firearm: ['Arma de fuego', 'Firearm'],
  exotic: ['Arma exótica', 'Exotic weapon'], wand: ['Varita', 'Wand'], staff: ['Bastón', 'Staff'], scepter: ['Cetro', 'Scepter'], rune: ['Runa', 'Rune'], grimoire: ['Grimorio', 'Grimoire'],
  focus: ['Foco', 'Focus'], orb: ['Orbe', 'Orb'], seal: ['Sello', 'Seal'], summoner: ['Invocador', 'Summoner'], buckler: ['Broquel', 'Buckler'], shield: ['Escudo', 'Shield'],
  lightarmor: ['Armadura ligera', 'Light armour'], mediumarmor: ['Armadura media', 'Medium armour'], heavyarmor: ['Armadura pesada', 'Heavy armour'], robe: ['Túnica', 'Robe'], cloak: ['Capa', 'Cloak'], ring: ['Anillo', 'Ring'],
  pendant: ['Colgante', 'Pendant'], brooch: ['Broche', 'Brooch'], mask: ['Máscara', 'Mask'], helm: ['Yelmo', 'Helm'], gloves: ['Guantes', 'Gloves'], bracer: ['Brazal', 'Bracer'],
  belt: ['Cinturón', 'Belt'], boots: ['Botas', 'Boots'], talisman: ['Talismán', 'Talisman'], potion: ['Poción', 'Potion'], food: ['Provisión', 'Provision'], bomb: ['Bomba', 'Bomb'],
  scroll: ['Pergamino', 'Scroll'], tool: ['Herramienta', 'Tool'], map: ['Mapa', 'Map'], device: ['Artilugio', 'Device'],
};

/** How far an entry has come. Only what is past DRAFT is ever offered in a campaign. */
export type ContentState = 'DRAFT' | 'VALIDATED' | 'BALANCED' | 'GAMEPLAY_READY';
export type ArtState = 'ART_PENDING' | 'ART_READY';

export interface AttackRow {
  style: 'melee' | 'ranged' | 'magic';
  dice: DieType[];
  /** 1 when absent; a melee weapon with 2 reaches over one cell. */
  range?: number;
  pierce?: number;
  ember?: { damage?: number; pierce?: number; heal?: number };
  applies?: { status: StatusId; rounds: number; ember?: boolean };
  /** One roll against every foe adjacent to the bearer. */
  sweep?: boolean;
  /** One roll against every foe within these cells of a point. */
  radius?: number;
  double?: boolean;
  /** Once per activation. */
  slow?: boolean;
}
type Names = [name: string, flavor: string];
export interface ItemRow {
  id: string;
  family: Family;
  theme: Theme;
  roles: Role[];
  rarity: 'common' | 'uncommon' | 'rare';
  act?: 1 | 2;
  /** Shop price. What a found copy is worth is `gold`, a different figure. */
  price?: number;
  gold?: number;
  /** Copies in the act's market deck; 1 when absent. */
  stock?: number;
  slot?: EquipSlot;
  hands?: 1 | 2;
  needs?: Partial<Record<Attribute, number>>;
  attack?: AttackRow;
  mods?: ItemDef['mods'];
  defense?: DieType[];
  resist?: StatusId[];
  fx?: Effect[];
  es: Names;
  en: Names;
}
export interface ItemFile { schemaVersion: number; origin: 'shop' | 'chest'; act?: 1 | 2; items: ItemRow[] }

export type RelicScope = 'herald' | 'group' | 'field';
export interface RelicRow {
  id: string;
  role: 'offence' | 'defence' | 'support' | 'field' | 'command' | 'events';
  theme: Theme;
  acts: (1 | 2)[];
  roles: Role[];
  hero: { mods?: ItemDef['mods']; defense?: DieType[]; resist?: StatusId[]; fx?: Effect[]; es: Names; en: Names };
  hollow: { scope: RelicScope; maxHp?: number; defense?: DieType; dice?: DieType; movement?: number; fx?: Effect[]; es: Names; en: Names };
}

export type LootEvent = 'respite' | 'whisper' | 'ambush';
export const LOOT_EVENTS: LootEvent[] = ['respite', 'whisper', 'ambush'];
/** One result a chest can give. `gold` is money found besides the item, never its price nor its resale. */
export interface LootEntry {
  kind: 'item' | 'gold' | 'itemAndGold' | 'shop' | 'empty' | 'resource' | 'event';
  item?: string;
  gold?: number;
  /** Units of a `resource`. */
  n?: number;
  event?: LootEvent;
  /** Copies in a bag, or weight in a weighted pool: never both. */
  qty?: number;
  weight?: number;
}
export interface LootPool {
  id: string;
  act: 1 | 2;
  biome?: string;
  /** `bag`: drawn without putting back, refilled when its `reset` comes. `weights`: every draw is a fresh one. */
  mode: 'bag' | 'weights';
  reset: 'mission' | 'act' | 'campaign';
  es: string;
  en: string;
  entries: LootEntry[];
}

export const FILES = [shop1, shop2, loot] as unknown as ItemFile[];
export const ROWS: (ItemRow & { origin: 'shop' | 'chest'; act: 1 | 2 })[] = FILES.flatMap((f) => f.items.map((i) => ({ ...i, origin: f.origin, act: i.act ?? f.act ?? 1 })));
export const RELIC_ROWS = (relics as unknown as { relics: RelicRow[] }).relics;
export const POOLS: Record<string, LootPool> = Object.fromEntries((pools as unknown as { pools: LootPool[] }).pools.map((p) => [p.id, p]));
/** Written by `items audit --write`: what is not listed is still a draft. */
const STATES = states as Record<string, { state: ContentState; art: ArtState }>;
export const stateOf = (id: string): ContentState => STATES[id]?.state ?? 'DRAFT';
export const artOf = (id: string): ArtState => STATES[id]?.art ?? 'ART_PENDING';

// ---------------------------------------------------------------- rules text

type Lang = 'es' | 'en';
const ATTR: Record<Attribute, Record<Lang, string>> = {
  strength: { es: 'Fuerza', en: 'Strength' }, knowledge: { es: 'Saber', en: 'Knowledge' }, will: { es: 'Voluntad', en: 'Will' }, instinct: { es: 'Instinto', en: 'Instinct' },
};
const MOD: Record<string, Record<Lang, (n: number) => string>> = {
  meleeDice: { es: (n) => `${plus(n)} dado carmesí cuerpo a cuerpo`, en: (n) => `${plus(n)} crimson die in melee` },
  rangedDice: { es: (n) => `${plus(n)} dado ámbar a distancia`, en: (n) => `${plus(n)} amber die at range` },
  magicDice: { es: (n) => `${plus(n)} dado carmesí con magia`, en: (n) => `${plus(n)} crimson die with magic` },
  defenseDice: { es: (n) => `${plus(n)} dado de defensa de ceniza`, en: (n) => `${plus(n)} ash defence die` },
  maxHp: { es: (n) => `${plus(n)} de vida máxima`, en: (n) => `${plus(n)} maximum health` },
  range: { es: (n) => `${plus(n)} de alcance`, en: (n) => `${plus(n)} range` },
  healBonus: { es: (n) => `${plus(n)} a tus curaciones`, en: (n) => `${plus(n)} to your healing` },
  speed: { es: (n) => `${plus(n)} de Velocidad`, en: (n) => `${plus(n)} Speed` },
  stamina: { es: (n) => `${plus(n)} de Aliento`, en: (n) => `${plus(n)} Breath` },
};
const plus = (n: number) => (n > 0 ? `+${n}` : `${n}`);
const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const diceText = (dice: DieType[], l: Lang) => {
  const n = new Map<DieType, number>();
  for (const d of dice) n.set(d, (n.get(d) ?? 0) + 1);
  return [...n].map(([d, k]) => `${k} ${dieWord(d, l)}`).join(' + ');
};

export function attackText(a: AttackRow, l: Lang): string {
  const es = l === 'es', r = a.range ?? 1;
  const where = a.sweep ? (es ? 'Una tirada contra cada enemigo adyacente' : 'One roll against every adjacent foe')
    : a.radius ? (es ? `Una tirada contra cada enemigo a ${a.radius} casilla de un punto (alcance ${r})` : `One roll against every foe within ${a.radius} cell of a point (range ${r})`)
    : a.style === 'melee' ? (r > 1 ? (es ? `Cuerpo a cuerpo hasta ${r} casillas` : `Melee up to ${r} cells`) : es ? 'Cuerpo a cuerpo' : 'Melee')
    : a.style === 'ranged' ? (es ? `A distancia, hasta ${r}` : `Ranged, up to ${r}`) : es ? `Magia, hasta ${r}` : `Magic, up to ${r}`;
  const out = [`${where}: ${es ? 'marfil' : 'ivory'} + ${diceText(a.dice, l)}${a.double ? (es ? ', dos veces' : ', twice') : ''}`];
  if (a.pierce) out.push(es ? `Perforante ${a.pierce}` : `Pierce ${a.pierce}`);
  if (a.ember?.damage) out.push(es ? `✦: +${a.ember.damage} de daño` : `✦: +${a.ember.damage} damage`);
  if (a.ember?.pierce) out.push(es ? `✦: Perforante ${a.ember.pierce}` : `✦: Pierce ${a.ember.pierce}`);
  if (a.ember?.heal) out.push(es ? `✦: cura ${a.ember.heal}` : `✦: heal ${a.ember.heal}`);
  if (a.applies) out.push(a.applies.ember ? `✦: ${statusName(a.applies.status, l)}` : `${es ? 'Al herir' : 'On a wound'}: ${statusName(a.applies.status, l)}`);
  if (a.slow) out.push(es ? 'Una vez por turno' : 'Once per turn');
  return `${out.join('. ')}.`;
}

type Worn = Pick<ItemRow, 'mods' | 'defense' | 'resist' | 'fx' | 'attack' | 'needs'>;
/** Everything the card does, line by line. */
export function rulesOf(r: Worn, l: Lang): string[] {
  const es = l === 'es', out: string[] = [];
  if (r.attack) out.push(attackText(r.attack, l));
  const flat = Object.entries(r.mods ?? {}).map(([k, n]) => MOD[k]![l](n!));
  if (r.defense?.length) flat.push(es ? `+${diceText(r.defense, l)} de defensa` : `+${diceText(r.defense, l)} defence`);
  if (r.resist?.length) flat.push(`${es ? 'inmune a' : 'immune to'} ${r.resist.map((x) => statusName(x, l)).join(es ? ' y ' : ' and ')}`);
  if (flat.length) out.push(`${upper(flat.join(', '))}.`);
  for (const e of r.fx ?? []) out.push(effectText(e, l));
  const needs = Object.entries(r.needs ?? {}).map(([k, n]) => `${ATTR[k as Attribute][l]} ${n}`);
  if (needs.length) out.push(`${es ? 'Requiere' : 'Requires'} ${needs.join(', ')}.`);
  return out;
}
export function hollowRules(h: RelicRow['hollow'], l: Lang): string[] {
  const es = l === 'es', flat: string[] = [];
  if (h.dice) flat.push(es ? `+1 dado ${dieWord(h.dice, l)} en sus ataques` : `+1 ${dieWord(h.dice, l)} die on its attacks`);
  if (h.defense) flat.push(es ? `+1 dado de ${dieWord(h.defense, l)} en su defensa` : `+1 ${dieWord(h.defense, l)} die on its defence`);
  if (h.maxHp) flat.push(es ? `+${h.maxHp} de vida` : `+${h.maxHp} health`);
  if (h.movement) flat.push(es ? `+${h.movement} de Velocidad` : `+${h.movement} Speed`);
  const who = { herald: { es: 'La lleva un heraldo', en: 'Carried by a herald' }, group: { es: 'La comparte un grupo', en: 'Shared by a group' }, field: { es: 'Pesa sobre todo el encuentro', en: 'Hangs over the whole encounter' } }[h.scope][l];
  return [`${who}.`, ...(flat.length ? [`${upper(flat.join(', '))}.`] : []), ...(h.fx ?? []).map((e) => effectText(e, l))];
}

/** Rules of a catalogue entry one by one, for its card; undefined for what is not in the catalogue. `hollow`: the enemy face of a relic. */
export function linesOf(id: string, l: Lang, hollow = false): string[] | undefined {
  const relic = RELIC_ROWS.find((r) => r.id === id), row = relic?.hero ?? ROWS.find((r) => r.id === id);
  return hollow && relic ? hollowRules(relic.hollow, l) : row && rulesOf(row, l);
}

// ---------------------------------------------------------------- into the game's own tables

const HINT = { melee: 'attack', ranged: 'attack', magic: 'magic' } as const;
/** The card a weapon puts in its bearer's hand. */
export const weaponCardId = (id: string) => `w_${id}`;
function cardOf(r: ItemRow, l: Lang): AbilityDef {
  const a = r.attack!;
  return {
    id: weaponCardId(r.id), weapon: r.id, name: r[l][0], description: attackText(a, l), cost: 1, cooldown: 0, style: a.style, hint: HINT[a.style],
    targeting: a.sweep ? 'self' : a.radius ? 'area' : 'enemy', range: a.sweep ? 0 : a.range ?? 1, los: !a.sweep, dice: a.dice,
    ...(a.pierce ? { pierce: a.pierce } : {}), ...(a.ember ? { ember: a.ember } : {}), ...(a.applies ? { applies: a.applies } : {}),
    ...(a.sweep ? { radius: 1 } : a.radius ? { radius: a.radius } : {}), ...(a.double ? { special: 'double' } : {}), oncePerActivation: !!a.slow,
  };
}
export const CATALOG_CARDS: Record<string, AbilityDef> = Object.fromEntries(ROWS.filter((r) => r.attack).map((r) => [weaponCardId(r.id), cardOf(r, 'es')]));

export const CATALOG_ITEMS: Record<string, ItemDef> = {
  ...Object.fromEntries(ROWS.map((r): [string, ItemDef] => [r.id, {
    id: r.id, name: r.es[0], description: rulesOf(r, 'es').join(' '), flavor: r.es[1], kind: r.slot ? 'equipment' : 'consumable', rarity: r.rarity,
    family: r.family, theme: r.theme, roles: r.roles, act: r.act,
    ...(r.slot ? { slot: r.slot } : {}), ...(r.hands ? { hands: r.hands } : {}), ...(r.needs ? { needs: r.needs } : {}), ...(r.mods ? { mods: r.mods } : {}),
    ...(r.defense ? { defense: r.defense } : {}), ...(r.resist ? { resist: r.resist } : {}), ...(r.fx ? { fx: r.fx } : {}),
    ...(r.origin === 'shop' ? { market: r.act, stock: r.stock ?? 1 } : {}), ...(r.price ? { price: r.price } : {}),
    // a shop card found in a chest without a value of its own counts as half its price, like any resale
    gold: r.gold ?? Math.floor((r.price ?? 0) / 50) * 25,
  }])),
  ...Object.fromEntries(RELIC_ROWS.map((r): [string, ItemDef] => [r.id, {
    id: r.id, name: r.hero.es[0], description: rulesOf(r.hero, 'es').join(' '), flavor: r.hero.es[1], kind: 'equipment', rarity: 'relic', relic: true, slot: 'trinket',
    theme: r.theme, roles: r.roles,
    ...(r.hero.mods ? { mods: r.hero.mods } : {}), ...(r.hero.defense ? { defense: r.hero.defense } : {}), ...(r.hero.resist ? { resist: r.hero.resist } : {}), ...(r.hero.fx ? { fx: r.hero.fx } : {}),
  }])),
};
export const CATALOG_RELICS: Record<string, RelicDef> = Object.fromEntries(RELIC_ROWS.map((r) => {
  const { es, en: _en, ...face } = r.hollow;
  return [r.id, { id: r.id, name: es[0], role: r.role, acts: r.acts, hollow: { ...face, flavor: es[1], description: hollowRules(r.hollow, 'es').join(' ') } }];
}));

export const CATALOG_EN = {
  items: Object.fromEntries([
    ...ROWS.map((r) => [r.id, { name: r.en[0], description: rulesOf(r, 'en').join(' '), flavor: r.en[1] }] as const),
    ...RELIC_ROWS.map((r) => [r.id, { name: r.hero.en[0], description: rulesOf(r.hero, 'en').join(' '), flavor: r.hero.en[1] }] as const),
  ]),
  abilities: Object.fromEntries(ROWS.filter((r) => r.attack).map((r) => [weaponCardId(r.id), { name: r.en[0], description: attackText(r.attack!, 'en') }])),
  relics: Object.fromEntries(RELIC_ROWS.map((r) => [r.id, { name: r.hollow.en[0], description: hollowRules(r.hollow, 'en').join(' '), flavor: r.hollow.en[1] }])),
};
