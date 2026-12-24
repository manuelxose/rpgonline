// The names a mission gives its monsters (MapDef.names).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MAPS, createGame, getMap, name, registerMap, renderMsg, unregisterMap, validateMapDef, type GameState, type MapDef } from './index';
import { bossLine, summon, type Ctx } from './engine';

const def: MapDef = { ...structuredClone(MAPS['crypt_of_ashes']!), id: 'names_test', names: { varkhul: 'Sir Alric Farrow', hollow_guard: 'Reanimate' } };
const game = (mapId = def.id) => createGame({ seed: 3, owners: {}, mapId });
const of = (s: GameState, defId: string) => Object.values(s.units).filter((u) => u.defId === defId);
const ctxOf = (s: GameState): Ctx => ({ s, map: getMap(s.mapId), events: [], debug: true });
const last = (s: GameState, lang: 'es' | 'en') => renderMsg(lang, s.log.at(-1)!.msg!);

describe('names of a mission', () => {
  beforeAll(() => registerMap(def));
  afterAll(() => unregisterMap(def.id));

  it('go to every monster of the kind, and only in that mission', () => {
    const s = game();
    expect(of(s, 'varkhul').map(name)).toEqual(['Sir Alric Farrow']);
    expect(new Set(of(s, 'hollow_guard').map(name))).toEqual(new Set(['Reanimate']));
    expect(of(s, 'ashen_cultist').every((u) => u.name === undefined)).toBe(true);
    expect(name(of(game('crypt_of_ashes'), 'varkhul')[0]!)).toBe('Varkhul');
  });

  it('reach the reinforcements and the chronicle in both languages', () => {
    const s = game(), boss = of(s, 'varkhul')[0]!;
    for (const u of of(s, 'hollow_guard')) u.dead = true;
    expect(summon(ctxOf(s), boss, 1, 'hollow_guard')).toBe(1);
    expect(name(of(s, 'hollow_guard').find((u) => !u.dead)!)).toBe('Reanimate');
    for (const lang of ['es', 'en'] as const) expect(last(s, lang)).toMatch(/Sir Alric Farrow.*Reanimate/);
  });

  it('a renamed boss does not speak the lines of its sheet, which name the original', () => {
    const line = (s: GameState) => { bossLine(ctxOf(s), of(s, 'varkhul')[0]!, 'intro', 'bossIntroGeneric', 'danger'); return last(s, 'es'); };
    expect(line(game())).toBe('Se alza Sir Alric Farrow.');
    expect(line(game('crypt_of_ashes'))).toMatch(/VARKHUL/);
  });

  it('are checked with the rest of the map', () => {
    expect(validateMapDef(def)).toEqual([]);
    expect(validateMapDef({ ...def, names: { kael: 'Mauler', varkhul: ' ' } })).toHaveLength(2);
  });
});
