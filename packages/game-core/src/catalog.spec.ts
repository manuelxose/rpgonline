import { describe, expect, it } from 'vitest';
import { FILES, POOLS, stateOf, RELIC_ROWS, ROWS, SCHEMA_VERSION, rulesOf, shelfOf, type ItemFile, type ItemRow } from './content/catalog';
import { ABILITIES } from './content/abilities';
import { ITEMS } from './content/items';
import { catalogIssues, checkCatalog, planImport, readCsv } from './catalog-check';
import { CONTENT_EN } from './content/en';
import { inBand, weigh } from './audit';
import { ASHES_BOOK, ASHES_SETTINGS } from './content/ashes-book';
import { BLOOD_BOOK } from './content/blood-books';
import { checkSettings } from './campaign-book';
import { MAPS } from './map';
import { marketDeck } from './content/items';

const market = (act: 1 | 2) => Object.values(ITEMS).filter((i) => i.market === act);
const count = <T>(l: T[], by: (x: T) => string) => l.reduce<Record<string, number>>((n, x) => ({ ...n, [by(x)]: (n[by(x)] ?? 0) + 1 }), {});
const none = { ids: new Set<string>(), names: new Set<string>() };

describe('the catalogue', () => {
  it('has nothing wrong in it', () => expect(catalogIssues()).toEqual([]));

  it('covers every shelf of both acts', () => {
    for (const act of [1, 2] as const) expect(count(market(act), (i) => shelfOf(i.family!))).toEqual({ melee: 18, ranged: 10, channel: 12, defence: 12, accessory: 12, utility: 6 });
  });

  it('has thirty-three relics with two faces, across every role', () => {
    expect(count(RELIC_ROWS, (r) => r.role)).toEqual({ offence: 7, defence: 6, support: 6, field: 5, command: 5, events: 4 });
    expect(new Set(RELIC_ROWS.flatMap((r) => [r.hero.es[0], r.hollow.es[0]])).size).toBeGreaterThanOrEqual(33);
  });

  it('has no filler: no two entries of the catalogue do the same', () => {
    const does = ({ attack, mods, defense, resist, fx, slot, hands }: ItemRow) => JSON.stringify({ attack, mods, defense, resist, fx, slot, hands });
    const seen = new Map<string, string>(), twins: string[] = [];
    for (const r of ROWS) { const k = does(r); if (seen.has(k)) twins.push(`${seen.get(k)} = ${r.id}`); seen.set(k, r.id); }
    expect(twins).toEqual([]);
  });

  it('says everything in both languages', () => {
    for (const r of ROWS) {
      expect(CONTENT_EN.items[r.id]?.description, r.id).toBeTruthy();
      expect(ITEMS[r.id]!.description, r.id).not.toMatch(/undefined|NaN|\[object/);
      expect(CONTENT_EN.items[r.id]!.description, r.id).not.toMatch(/undefined|NaN|\[object/);
      if (r.attack) expect(ABILITIES[`w_${r.id}`]!.weapon).toBe(r.id);
    }
  });

  it('fills the first bag with thirteen copies of at least eight different results, and the rest with eight more', () => {
    const first = POOLS['chest_act1']!, key = (e: (typeof first.entries)[number]) => `${e.kind}:${e.item ?? e.event ?? ''}`;
    expect(first.entries.reduce((n, e) => n + e.qty!, 0)).toBe(13);
    const base = new Set(first.entries.map(key));
    expect(base.size).toBeGreaterThanOrEqual(8);
    expect(new Set(Object.values(POOLS).flatMap((p) => p.entries.map(key)).filter((k) => !base.has(k))).size).toBeGreaterThanOrEqual(8);
  });
});

describe('what a campaign offers', () => {
  it('is never a draft: market, chests and relics', () => {
    const offered = [...market(1), ...market(2)].map((i) => i.id).concat(RELIC_ROWS.map((r) => r.id), Object.values(POOLS).flatMap((p) => p.entries.flatMap((e) => e.item ?? [])));
    expect(offered.filter((id) => stateOf(id) === 'DRAFT')).toEqual([]);
    expect([1, 2].map((a) => new Set(marketDeck(a as 1 | 2)).size)).toEqual([70, 70]);
  });
  it('costs what it is worth, within the band (docs/OBJETOS.md)', () => expect(weigh().filter((w) => !inBand(w)).map((w) => `${w.id} ${w.price} ~ ${w.fair.toFixed(0)}`)).toEqual([]));
  it('names only what exists, and leaves no relic out of reach', () => {
    expect(checkSettings(ASHES_BOOK, ASHES_SETTINGS)).toEqual([]);
    const given = new Set([...ASHES_BOOK.places, ...BLOOD_BOOK.places].flatMap((p) => Object.values(p.reward ?? {}).flatMap((w) => w.relic ?? [])));
    for (const m of Object.values(MAPS)) for (const w of m.mission?.encounter?.prizes ?? []) given.add(w.relic);
    expect(RELIC_ROWS.map((r) => r.id).filter((id) => !given.has(id))).toEqual([]);
  });
  it('finds what is wrong in the settings of a book', () => {
    const bad = checkSettings(ASHES_BOOK, { schemaVersion: 1, market: { 1: { extra: 40, stock: { knell_mace: 1 }, reserve: ['nope'] } }, rewards: { nowhere: {}, i1: { hollow: { gold: 5, relic: ['iron_sword'] } } }, shops: { nobody: [] } });
    expect(bad.map((x) => x.at)).toEqual(['market.1.extra', 'market.1.stock.knell_mace', 'market.1.reserve', 'rewards.nowhere', 'rewards.i1.hollow.gold', 'rewards.i1.hollow.relic', 'shops.nobody']);
  });
});

describe('the validator', () => {
  const row = (over: object = {}) => ({ id: 'test_blade', family: 'shortsword', theme: 'ash', roles: ['warrior'], rarity: 'common', price: 100, slot: 'weapon', hands: 1, attack: { style: 'melee', dice: ['crimson'] }, es: ['Hoja de prueba', 'Texto.'], en: ['Test blade', 'Text.'], ...over }) as ItemRow;
  const wrong = (over: object, taken = none) => checkCatalog({ 'x.json': { schemaVersion: SCHEMA_VERSION, origin: 'shop', act: 1, items: [row(over)] } }, [], [], taken).map((i) => i.field);

  it.each<[string, object, string]>([
    ['a missing translation', { en: ['', ''] }, 'en'],
    ['an unknown effect', { fx: [{ on: 'hit', do: { teleport: 3 } }] }, 'fx[0].do.teleport'],
    ['an effect at an unknown moment', { fx: [{ on: 'sneeze', do: { heal: 1 } }] }, 'fx[0].on'],
    ['an impossible quantity', { fx: [{ on: 'hit', do: { heal: 99 } }] }, 'fx[0].do.heal'],
    ['a ✦ option without its price', { fx: [{ on: 'ember', do: { damage: 1 } }] }, 'fx[0].cost.ember'],
    ['an impossible price', { price: 113 }, 'price'],
    ['a field nobody knows', { script: 'alert(1)' }, 'script'],
    ['three hands', { hands: 3 }, 'hands'],
  ])('finds %s', (_n, over, field) => expect(wrong(over)).toContain(field));

  it('says file, row and id, and finds repeated and colliding ones', () => {
    const f: ItemFile = { schemaVersion: SCHEMA_VERSION, origin: 'shop', act: 1, items: [row(), row({ es: ['Otra', 'x'], en: ['Other', 'x'] })] };
    expect(checkCatalog({ 'x.json': f }, [], [], none)).toEqual([{ file: 'x.json', row: 2, id: 'test_blade', field: 'id', text: 'repetido: ya está en x.json, fila 1' }]);
    expect(wrong({}, { ids: new Set(['test_blade']), names: new Set(['hoja de prueba']) })).toEqual(['id', 'es']);
    expect(wrong({})).toEqual([]);
  });

  it('refuses a chest that names nothing real', () => {
    const p = { ...POOLS['chest_act1']!, entries: [{ kind: 'item' as const, item: 'nope', qty: 0 }] };
    expect(checkCatalog({}, [], [p], none).map((i) => i.field)).toEqual(['entries[0].qty', 'entries[0].item']);
  });
});

describe('importing a table', () => {
  const file = FILES[0]!, old = file.items.find((i) => i.family === 'shortsword' && i.attack) ?? file.items[0]!;
  const csv = (id: string, price: number, extra = '') => `id,family,theme,roles,rarity,price,slot,hands,needs,attack,fx,name_es,flavor_es,name_en,flavor_en${extra && ',oops'}
${id},axe,ash,warrior|scout,common,${price},weapon,1,strength:3,"{""style"":""melee"",""dice"":[""crimson"",""amber""]}",,"Hacha, de prueba",Texto,"Axe, test",Text${extra && `,${extra}`}`;

  it('previews new rows without touching the file', () => {
    const plan = planImport(file, csv('table_axe', 125), 'csv', 't.csv');
    expect([plan.issues, plan.added, file.items.some((i) => i.id === 'table_axe')]).toEqual([[], ['table_axe'], false]);
    expect(plan.next.items.at(-1)).toMatchObject({ needs: { strength: 3 }, roles: ['warrior', 'scout'], attack: { dice: ['crimson', 'amber'] }, es: ['Hacha, de prueba', 'Texto'] });
  });
  it('never overwrites unless told to, and says what would change', () => {
    const next = JSON.stringify([{ ...old, price: old.price! + 25 }]);
    const kept = planImport(file, next, 'json', 't.json');
    expect([kept.changed, kept.next.items.find((i) => i.id === old.id)!.price]).toEqual([[{ id: old.id, fields: ['price'], written: false }], old.price]);
    expect(planImport(file, next, 'json', 't.json', 'overwrite').next.items.find((i) => i.id === old.id)!.price).toBe(old.price! + 25);
    expect(planImport(file, JSON.stringify([old]), 'json', 't.json').same).toEqual([old.id]);
  });
  it('points at the row and column that is wrong', () => {
    expect(planImport(file, csv('table_axe', 130, 'x'), 'csv', 't.csv').issues).toEqual([
      { file: 't.csv', row: 1, id: 'table_axe', field: 'oops', text: 'columna desconocida' }, { file: 't.csv', row: 1, id: 'table_axe', field: 'price', text: 'el precio va de 25 en 25' },
    ]);
    expect(readCsv('a,b\r\n"x ""y""\nz",2\r\n')).toEqual([{ a: 'x "y"\nz', b: '2' }]);
  });
});
