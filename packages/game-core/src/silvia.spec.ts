import { describe, expect, it } from 'vitest';
import {
  ABILITIES, ASHES_BOOK, CLASSES, HEROES, HERO_IDS, ITEMS, MAPS, applyCommand, autoplay, bookGame, bookStep, classesOf, createEpicGame, createGame,
  fillParty, restoreBook, startBook, startingLoadout, validParty, type HeroId,
} from './index';

const P = 'p1';
const PARTY = fillParty(['kael', 'eldric', 'maelis', 'silvia']);
const owners = Object.fromEntries(PARTY.map((h) => [h, P]));

describe('Silvia, la Hija de la Marea', () => {
  it('nobody chosen is the usual four; Silvia takes a free place and the party never passes four', () => {
    expect(fillParty([])).toEqual([...HERO_IDS]);
    expect(fillParty(['silvia'])).toEqual(['kael', 'sylra', 'eldric', 'silvia']);
    expect(PARTY).toEqual(['kael', 'eldric', 'maelis', 'silvia']);
    expect(validParty([...HERO_IDS, 'silvia'])).toBe(false);
  });

  it('her tattoos are her gear, and every card of her classes exists', () => {
    expect(ITEMS[startingLoadout('silvia').equipment.weapon!]!.classSkill).toBe(HEROES['silvia']!.basic);
    expect(classesOf('silvia').map((k) => k.id)).toEqual(['tidecaller', 'inkbound']);
    for (const k of classesOf('silvia')) for (const id of [k.basic, ...k.deck.map((d) => d.ability), ITEMS[k.gear[0]!]!.classSkill!]) expect(ABILITIES[id], id).toBeTruthy();
  });

  it('every card of hers can be played', () => {
    const cards = new Set([...HEROES['silvia']!.abilities, ...classesOf('silvia').flatMap((k) => [k.basic, ...k.deck.map((d) => d.ability), ...k.gear.map((g) => ITEMS[g]!.classSkill!)])]);
    for (const id of cards) {
      const s = createGame({ seed: 3, owners, heroes: PARTY });
      const own = classesOf('silvia').find((k) => k.basic === id || k.deck.some((d) => d.ability === id) || k.gear.some((g) => ITEMS[g]!.classSkill === id));
      const u = s.units['silvia']!;
      if (!HEROES['silvia']!.abilities.includes(id)) Object.assign(u, { cls: own!.id, skills: own!.deck.map((d) => d.ability), equipment: startingLoadout('silvia', own!.id).equipment });
      for (const e of Object.values(s.units)) if (e.side === 'enemy') e.dead = e.id !== 'e1_hollow_guard';
      for (const [h, x] of [['kael', 1], ['eldric', 2], ['maelis', 4]] as const) Object.assign(s.units[h]!, { x, y: 16 });
      s.revealedAreas = MAPS['crypt_of_ashes']!.areas.map((a) => a.id);
      Object.assign(u, { x: 3, y: 13 });
      Object.assign(s.units['e1_hollow_guard']!, { x: 3, y: 12 });
      const t = ABILITIES[id]!.targeting;
      const target = t === 'enemy' ? { unitId: 'e1_hollow_guard' } : t === 'allyOrSelf' ? { unitId: 'silvia' } : t === 'area' ? { cell: { x: 3, y: 12 } } : {};
      const r = applyCommand(s, P, { type: 'ability', heroId: 'silvia', abilityId: id, target });
      expect(r.ok, `${id}: ${r.error}`).toBe(true);
    }
  });

  it('a whole expedition and every epic level run with her in the party', () => {
    for (const level of ['basic', 'advanced', 'expert'] as const) {
      const s = createEpicGame(level, { seed: 5, owners, heroes: PARTY });
      expect(Object.values(s.units).filter((u) => u.side === 'hero').map((u) => u.id)).toEqual(PARTY);
      expect(['victory', 'defeat']).toContain(autoplay(s, { maxCommands: 4000 }).state.phase);
    }
  });

  it('she takes a place in the campaign before the first mission, keeping its belongings, and the save reads back', () => {
    let p = startBook(ASHES_BOOK, 7);
    p.party['maelis']!.inventory.push('sacred_amulet');
    p = bookStep(ASHES_BOOK, p, { type: 'swap', out: 'maelis', in: 'silvia' });
    expect(Object.keys(p.party)).toEqual(['kael', 'sylra', 'eldric', 'silvia']);
    expect(p.party['silvia']!.inventory).toContain('sacred_amulet');
    expect(p.party['silvia']!.equipment).toEqual({ weapon: 'tide_ink' });
    expect(p.xp).toHaveProperty('silvia', 0);
    expect(p.xp).not.toHaveProperty('maelis');
    expect(() => bookStep(ASHES_BOOK, p, { type: 'swap', out: 'maelis', in: 'silvia' })).toThrow();
    for (const h of Object.keys(p.party)) p = bookStep(ASHES_BOOK, p, { type: 'class', hero: h, cls: classesOf(h)[0]!.id });
    expect(CLASSES[p.party['silvia']!.cls!]!.hero).toBe('silvia');
    expect(restoreBook(ASHES_BOOK, JSON.parse(JSON.stringify(p)))).not.toBeNull();
    const mission = ASHES_BOOK.places.find((x) => x.mapId)!;
    const s = bookGame(ASHES_BOOK, { ...p, run: { mission: mission.id, seed: 1 } }, owners);
    expect(Object.keys(p.party).every((h) => s.units[h as HeroId])).toBe(true);
    expect(s.units['maelis']).toBeUndefined();
    p.results[mission.id] = 'heroes';
    expect(() => bookStep(ASHES_BOOK, p, { type: 'swap', out: 'silvia', in: 'maelis' })).toThrow('ya no se puede');
  });
});
