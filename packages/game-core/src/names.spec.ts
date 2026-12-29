// The names a mission (MapDef.names) or a chapter of a campaign (content/chapters.ts) gives its monsters.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CHAPTERS, MAPS, castFor, migrateState, UNIT_DEFS, contentText, createGame, getMap, name, registerMap, renderMsg, toldIn, unregisterMap, validateMapDef, type GameState, type MapDef } from './index';
import { bossFell, bossLine, carriesEmber, dealDamage, endMission, runHollowTurn, summon, type Ctx } from './engine';
import { ASHES_BOOK } from './content/ashes-book';
import { BLOOD_BOOK, VIGIL_BOOK } from './content/blood-books';
import { bookGame, startBook } from './campaign-book';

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

describe('names of a chapter', () => {
  const play = (chapter?: string, mapId = 'crypt_of_ashes') => createGame({ seed: 3, owners: {}, mapId, chapter });
  const boss = (s: GameState) => Object.values(s.units).find((u) => UNIT_DEFS[u.defId]!.boss)!;

  it('tell two stories on the same crypt', () => {
    expect([undefined, 'ashes/crypt', 'vigilia/caliz'].map((c) => name(boss(play(c))))).toEqual(['Varkhul', 'Varkhul', 'Kyndrithul']);
    const goal = (c?: string) => contentText('es', toldIn('objective:crypt_of_ashes/boss', c));
    expect([goal(), goal('ashes/crypt'), goal('vigilia/caliz')]).toEqual(['Derrota a Varkhul, Señor de las Cenizas', 'Derrota a Varkhul, Señor de las Cenizas', 'Derrota a Kyndrithul']);
    expect(contentText('en', toldIn('objective:crypt_of_ashes/seals', 'vigilia/caliz'))).toBe('Activate both ritual seals'); // the rest stays the map's
  });

  it('come from the book', () => {
    const p = startBook(BLOOD_BOOK, 5);
    p.run = { mission: 'restos', seed: 5 };
    const s = bookGame(BLOOD_BOOK, p, {});
    expect([s.chapter, s.mapId, of(s, 'mire_mother').map(name)[0]]).toEqual(['sangre/restos', 'wreckage', 'Merriod']); // the chapter's over the map's
  });

  it('last into the next section and its reinforcements', () => {
    const s = play('sangre/restos', 'cart_road');
    expect(new Set(of(s, 'ash_hound').map(name))).toEqual(new Set(['Hellhound']));
    for (const u of of(s, 'ash_hound')) u.dead = true;
    summon(ctxOf(s), of(s, 'hollow_guard')[0]!, 1, 'ash_hound');
    expect(of(s, 'ash_hound').filter((u) => !u.dead).map(name)).toEqual(['Hellhound']);
    endMission(ctxOf(s), 'heroes', 'heroes');
    expect([s.mapId, ...new Set(of(s, 'ember_crow').map(name))]).toEqual(['hollow_tree', 'Raven Flock']);
  });

  it('Lady Eliza plays the custodian of the vault: her own sheet, his numbers, and the Ember still his to take', () => {
    const { id, name: _n, title, role, lore, abilities, basic, color, ...numbers } = UNIT_DEFS['ilvar']!;
    expect(UNIT_DEFS['eliza']).toMatchObject(numbers);
    const s = play('vigilia/cathori', 'relic_vault');
    expect([of(s, 'ilvar').length, of(s, 'eliza').map(name)]).toEqual([0, ['Lady Eliza']]);
    expect(of(play(undefined, 'relic_vault'), 'ilvar').map(name)).toEqual(['Ilvar']);
    const old = structuredClone(s); of(old, 'eliza')[0]!.defId = 'ilvar'; // saved before she had a figure
    expect(of(migrateState(old), 'eliza')).toHaveLength(1);
    Object.assign(of(s, 'eliza')[0]!, { x: 12, y: 4, awake: true });
    runHollowTurn(ctxOf(s));
    expect(carriesEmber(of(s, 'eliza')[0]!)).toBe(true);
  });

  it('a renamed boss falls without being destroyed: its story may go on', () => {
    const told = (chapter?: string) => {
      const s = play(chapter), ctx = ctxOf(s), b = boss(s);
      dealDamage(ctx, b, 99, 'test', true);
      if (s.phase === 'heroes') bossFell(ctx, b);
      return s.log.map((l) => renderMsg('es', l.msg!)).join('\n');
    };
    expect(told()).toMatch(/Varkhul es destruido/);
    expect(told('vigilia/caliz')).toMatch(/Kyndrithul cae\./);
    expect(told('vigilia/caliz')).not.toMatch(/destruido/);
  });

  it('name chapters, figures and lines that exist', () => {
    const places = Object.fromEntries([ASHES_BOOK, VIGIL_BOOK, BLOOD_BOOK].flatMap((b) => b.places.map((p) => [`${b.id}/${p.id}`, p])));
    for (const [id, c] of Object.entries(CHAPTERS)) {
      const boards: MapDef[] = [];
      for (let m = MAPS[places[id]?.mapId ?? '']; m; m = MAPS[m.mission?.next?.mapId ?? '']) boards.push(m);
      expect(boards.length, id).toBeGreaterThan(0);
      for (const k of Object.keys(c.names)) {
        expect(UNIT_DEFS[k]?.side, `${id}: ${k}`).toBe('enemy');
        if (UNIT_DEFS[k]!.boss) expect(boards.some((m) => m.enemies.some((e) => castFor({ chapter: id }, e.defId) === k)), `${id}: ${k}`).toBe(true);
      }
      for (const k of Object.keys(c.cast ?? {})) expect(boards.some((m) => m.enemies.some((e) => e.defId === k)), `${id}: ${k}`).toBe(true);
      for (const r of Object.keys(c.texts ?? {})) expect(boards.some((m) => r === `intro:${m.id}` || m.objectives.some((o) => r === `objective:${m.id}/${o.id}`)), `${id}: ${r}`).toBe(true);
      // no line of the board may still name the boss the chapter has replaced
      for (const k of [...Object.keys(c.cast ?? {}), ...Object.keys(c.names).filter((x) => UNIT_DEFS[x]!.boss)]) for (const m of boards) for (const r of [`intro:${m.id}`, ...m.objectives.map((o) => `objective:${m.id}/${o.id}`)])
        for (const lang of ['es', 'en'] as const) expect(contentText(lang, toldIn(r, id)), `${id} ${r}`).not.toContain(UNIT_DEFS[k]!.name);
    }
  });
});
