import { describe, expect, it } from 'vitest';
import { VIGIL_BOOK, BLOOD_BOOK } from './content/blood-books';
import {
  ABILITIES, ASHES_BOOK as book, HEROES, ROSTER, ITEMS, abilitiesOf, hollowShops, MAPS, applyCommand, autoplay, bookGame, bookHealth, bookLessons, bookStep, choicesOf, CLASSES, classesOf, destinations, entrance as boardAt, missionReport, pageOf, placeOf,
  restoreBook, routesTo, sceneOf, startBook, createGame, OMENS, actOf, attackDiceOf, UNIT_DEFS,
  type BookProgress, type CampaignBook, type Condition, type Consequence, type MissionReport, type Scene, type Victor,
} from './index';

const ids = (p: BookProgress) => destinations(book, p).map((x) => x.id).sort();
const owners = { kael: 'me', sylra: 'me', eldric: 'me', maelis: 'me' };

/** SIMULATED outcome: stands in for a dungeon nobody played. Real ones come from `missionReport(state)`. */
const fake = (p: BookProgress, by: Victor, b = book): MissionReport => ({ seed: p.run!.seed, mapId: boardAt(b, p)!.mapId ?? '', by, rounds: 9, kills: 7, party: p.party, hp: {} });

/** Reads pages (first open choice when asked) until the phase stops telling scenes. */
function read(b: CampaignBook, p: BookProgress, until: (p: BookProgress) => boolean) {
  for (let i = 0; i < 90 && !until(p); i++) {
    const board = boardAt(b, p);
    if (board?.kind === 'skirmish') { p = bookStep(b, p, { type: 'start', seed: p.rev }); p = bookStep(b, p, { type: 'resolve', report: { ...fake(p, 'heroes', b), mapId: board.mapId! } }); continue; }
    const choices = p.scene && !p.chosen ? choicesOf(b, p, p.scene).filter((c) => c.open) : [];
    p = bookStep(b, p, choices.length ? { type: 'choose', choice: choices[0].id } : { type: 'next' });
  }
  return p;
}
/** Same book with every dungeon built, so the whole graph can be walked. */
const built: CampaignBook = { ...book, places: book.places.map((x) => (x.kind === 'mission' ? { ...x, mapId: x.mapId ?? 'crypt_of_ashes' } : x)) };
const toMap = (p: BookProgress, b = book) => read(b, p, (x) => x.phase === 'map' || x.phase === 'end');
function play(p: BookProgress, to: string, by: Victor, b = built) {
  p = read(b, bookStep(b, p, { type: 'go', to }), (x) => x.phase === 'mission');
  p = bookStep(b, p, { type: 'start', seed: p.rev });
  if (b === BLOOD_BOOK || b === VIGIL_BOOK) expect(bookGame(b, p, owners).mapId).toBe(placeOf(b, to).mapId);
  return toMap(bookStep(b, p, { type: 'resolve', report: fake(p, by, b) }), b);
}
/** Every hero takes the first class of its pair. */
const enlist = (p: BookProgress, b = book) => Object.keys(p.party).reduce((x, hero) =>
  bookStep(b, x, { type: 'class', hero, cls: classesOf(hero)[0]!.id }), p);
/** A campaign saved on the last page of the old prologue: it skips Chapter I (ashes-chapter-1.spec.ts), whose gifts and wounds would blur what is measured here. */
const early = (b: CampaignBook, seed: number) => toMap(startBook({ ...b, prologue: 'prologue_bells' }, seed), b);
const opened = (seed = 7) => enlist(early(book, seed));

it('presenta al grupo antes del paso y conduce a las dos isletas antes del carro', () => {
  const vigil = enlist(toMap(startBook(VIGIL_BOOK, 17), VIGIL_BOOK), VIGIL_BOOK);
  expect(vigil.met).toEqual(Object.keys(vigil.party));
  expect(destinations(VIGIL_BOOK, vigil).map(p => p.mapId)).toEqual(['raven_pass']);
  const crossed = play(vigil, 'paso', 'hollow', VIGIL_BOOK);
  expect(crossed.journal).toContainEqual(expect.objectContaining({ scene: 'vigilia' }));
  expect(destinations(VIGIL_BOOK, crossed).map(p => p.id)).toEqual(['memoria']);
  let p = enlist(toMap(startBook(BLOOD_BOOK, 21), BLOOD_BOOK), BLOOD_BOOK);
  expect(destinations(BLOOD_BOOK, p).map(p => p.mapId)).toEqual(['rellegar_ford']);
  p = play(p, 'rellegar', 'heroes', BLOOD_BOOK);
  expect(destinations(BLOOD_BOOK, p).map(p => p.mapId)).toEqual(['saradyn_escort']);
  expect(routesTo(BLOOD_BOOK, p, 'acolito').map(r => r.id)).toContain('boat');
  p = play(p, 'acolito', 'hollow', BLOOD_BOOK);
  expect(destinations(BLOOD_BOOK, p).map(p => p.id)).toEqual(['restos']);
});

it('Rellegar deja en el libro cómo acabó: cada desenlace tiene su página, su camino y su precio', () => {
  const to = (outcomes: string[], by: Victor) => {
    let p = bookStep(BLOOD_BOOK, enlist(toMap(startBook(BLOOD_BOOK, 21), BLOOD_BOOK), BLOOD_BOOK), { type: 'go', to: 'rellegar' });
    p = bookStep(BLOOD_BOOK, read(BLOOD_BOOK, p, x => x.phase === 'mission'), { type: 'start', seed: 5 });
    p = bookStep(BLOOD_BOOK, p, { type: 'resolve', report: { ...fake(p, by, BLOOD_BOOK), outcomes } });
    p = toMap(p, BLOOD_BOOK);
    const scenes = (x: BookProgress) => x.journal.flatMap(j => j.kind === 'scene' ? [j.scene] : []);
    const told = scenes(p), relics = { heroes: Object.values(p.party).flatMap(h => h.inventory).filter(i => ITEMS[i]?.relic), hollow: [...p.hollow?.relics ?? []] };
    p = play(p, 'acolito', 'heroes', BLOOD_BOOK);
    p = play(p, 'restos', 'heroes', BLOOD_BOOK);
    return { told, relics, ways: routesTo(BLOOD_BOOK, p, 'kethiri').map(r => r.id), letter: scenes(p).includes('merick_letter'), gold: p.purse.gold };
  };
  const whole = to(['rellegar_ford:key', 'rellegar_ford:goal:caravan', 'rellegar_archives:preserved', 'rellegar_archives:goal:testimony'], 'heroes');
  expect(whole.told).toEqual(expect.arrayContaining(['rellegar_won', 'rellegar_whole', 'rellegar_names', 'rellegar_caravan', 'rellegar_copyist']));
  expect(whole.ways).toContain('archive_way');
  expect(whole.letter).toBe(true); // left alive, he writes back
  const ruin = to(['rellegar_ford:splig', 'rellegar_archives:ruined', 'rellegar_archives:goal:merick'], 'heroes');
  expect(ruin.told).toContain('rellegar_ruined');
  expect(ruin.told).not.toContain('rellegar_caravan');
  expect(ruin.told).not.toContain('rellegar_lantern');
  expect(ruin.told).toContain('rellegar_drowned');
  expect(ruin.relics).toEqual({ heroes: [], hollow: ['rellegar_lantern', 'farrow_seal'] });
  const lit = to(['rellegar_ford:key', 'rellegar_archives:ruined', 'rellegar_archives:goal:lantern', 'rellegar_archives:carries:sunk_lantern', 'rellegar_archives:goal:testimony'], 'heroes');
  expect(lit.told).toEqual(expect.arrayContaining(['rellegar_lantern', 'rellegar_copyist']));
  expect(lit.relics).toEqual({ heroes: ['rellegar_lantern'], hollow: ['farrow_seal'] });
  expect(ruin.ways).not.toContain('archive_way');
  expect(ruin.letter).toBe(false);
  expect(to(['rellegar_ford:forced', 'rellegar_archives:buried'], 'hollow').told).toEqual(expect.arrayContaining(['rellegar_lost', 'rellegar_buried']));
  expect(to(['rellegar_ford:forced', 'rellegar_archives:hollow'], 'hollow').told).toEqual(expect.arrayContaining(['rellegar_lost', 'rellegar_written']));
});

it('De entre los restos: el arco de Eliza es del grupo si gana, y ella lo conserva si no', () => {
  const start = ['rellegar', 'acolito'].reduce((p, id) => play(p, id, 'heroes', BLOOD_BOOK), enlist(toMap(startBook(BLOOD_BOOK, 21), BLOOD_BOOK), BLOOD_BOOK));
  const bows = (by: Victor) => { const p = play(start, 'restos', by, BLOOD_BOOK); return [Object.values(p.party).flatMap(h => h.inventory).filter(i => i === 'trueshot').length, (p.hollow?.relics ?? []).filter(i => i === 'trueshot').length]; };
  expect([bows('heroes'), bows('hollow')]).toEqual([[1, 0], [0, 1]]);
});

it('la liturgia carmesí deja en el libro cómo acabó, y su cáliz se entrega una sola vez a quien gana', () => {
  const start = () => ['rellegar', 'acolito', 'restos', 'kethiri'].reduce((p, id) => play(p, id, 'heroes', BLOOD_BOOK), enlist(toMap(startBook(BLOOD_BOOK, 21), BLOOD_BOOK), BLOOD_BOOK));
  expect(destinations(BLOOD_BOOK, start()).map(p => p.mapId)).toEqual(['crimson_liturgy']);
  const to = (outcomes: string[], by: Victor) => {
    let p = bookStep(BLOOD_BOOK, start(), { type: 'go', to: 'liturgia' });
    p = bookStep(BLOOD_BOOK, read(BLOOD_BOOK, p, x => x.phase === 'mission'), { type: 'start', seed: 5 });
    const report = { ...fake(p, by, BLOOD_BOOK), outcomes: outcomes.map(o => 'crimson_liturgy:' + o) };
    p = bookStep(BLOOD_BOOK, p, { type: 'resolve', report });
    expect(() => bookStep(BLOOD_BOOK, p, { type: 'resolve', report })).toThrow();
    p = toMap(restoreBook(BLOOD_BOOK, JSON.parse(JSON.stringify(p)))!, BLOOD_BOOK);
    expect(destinations(BLOOD_BOOK, p).map(x => x.id)).toEqual(['torre', 'faro', 'crisol', 'caladen']);
    const cups = [Object.values(p.party).flatMap(h => h.inventory).filter(i => i === 'ivenna_chalice').length, (p.hollow?.relics ?? []).filter(i => i === 'ivenna_chalice').length];
    p = play(p, 'torre', 'heroes', BLOOD_BOOK);
    return { cups, told: p.journal.flatMap(j => j.kind === 'scene' ? [j.scene] : []).filter(s => /^(liturgia_(?!road)|ivenna)/.test(s)) };
  };
  expect(to(['silenced', 'goal:belongings'], 'heroes')).toEqual({ cups: [1, 0], told: ['liturgia_won', 'liturgia_silenced', 'liturgia_rings'] });
  expect(to(['spilled'], 'heroes')).toEqual({ cups: [1, 0], told: ['liturgia_won', 'liturgia_spilled'] });
  expect(to(['completed', 'goal:belongings'], 'hollow')).toEqual({ cups: [0, 1], told: ['liturgia_lost', 'liturgia_risen', 'ivenna_fire'] });
  expect(to(['hollow'], 'hollow')).toEqual({ cups: [0, 1], told: ['liturgia_lost', 'liturgia_written'] });
});

it('el Pacto del Crisol cuenta en el libro sus dos encuentros, y el aprendiz solo vuelve si ganan los héroes', () => {
  const start = () => ['rellegar', 'acolito', 'restos', 'kethiri', 'liturgia'].reduce((p, id) => play(p, id, 'heroes', BLOOD_BOOK), enlist(toMap(startBook(BLOOD_BOOK, 21), BLOOD_BOOK), BLOOD_BOOK));
  const to = (observatory: string, chamber: string, by: Victor) => {
    let p = bookStep(BLOOD_BOOK, start(), { type: 'go', to: 'crisol' });
    p = bookStep(BLOOD_BOOK, read(BLOOD_BOOK, p, x => x.phase === 'mission'), { type: 'start', seed: 5 });
    const gold = p.purse.gold, report = { ...fake(p, by, BLOOD_BOOK), outcomes: ['crucible_observatory:' + observatory, 'crucible_chamber:' + chamber] };
    p = bookStep(BLOOD_BOOK, p, { type: 'resolve', report });
    expect(() => bookStep(BLOOD_BOOK, p, { type: 'resolve', report })).toThrow();
    p = toMap(restoreBook(BLOOD_BOOK, JSON.parse(JSON.stringify(p)))!, BLOOD_BOOK);
    expect(p.purse.gold > gold).toBe(by === 'heroes');
    p = play(p, 'torre', 'heroes', BLOOD_BOOK);
    return p.journal.flatMap(j => j.kind === 'scene' ? [j.scene] : []).filter(s => /^crisol_(?!road)/.test(s));
  };
  expect(to('strong', 'strong', 'heroes')).toEqual(['crisol_won', 'crisol_cold', 'crisol_apprentice']);
  expect(to('setback', 'costly', 'heroes')).toEqual(['crisol_won', 'crisol_dripped', 'crisol_apprentice']);
  expect(to('partial', 'setback', 'hollow')).toEqual(['crisol_lost', 'crisol_boiled']);
  expect(to('hollow', 'hollow', 'hollow')).toEqual(['crisol_lost', 'crisol_gloves']);
});

it('el archivo de Arrizon cuenta en el libro lo que se salvó, y Veyr solo pide prestado si sigue en pie', () => {
  const start = () => ['rellegar', 'acolito', 'restos', 'kethiri', 'liturgia'].reduce((p, id) => play(p, id, 'heroes', BLOOD_BOOK), enlist(toMap(startBook(BLOOD_BOOK, 21), BLOOD_BOOK), BLOOD_BOOK));
  const to = (threshold: string, archive: string[], by: Victor) => {
    let p = bookStep(BLOOD_BOOK, start(), { type: 'go', to: 'faro' });
    p = bookStep(BLOOD_BOOK, read(BLOOD_BOOK, p, x => x.phase === 'mission'), { type: 'start', seed: 5 });
    const gold = p.purse.gold, report = { ...fake(p, by, BLOOD_BOOK), outcomes: ['caldera_threshold:' + threshold, ...archive.map(o => 'caldera_archive:' + o)] };
    p = bookStep(BLOOD_BOOK, p, { type: 'resolve', report });
    expect(() => bookStep(BLOOD_BOOK, p, { type: 'resolve', report })).toThrow();
    p = toMap(restoreBook(BLOOD_BOOK, JSON.parse(JSON.stringify(p)))!, BLOOD_BOOK);
    expect(p.purse.gold > gold).toBe(by === 'heroes');
    p = play(p, 'torre', 'heroes', BLOOD_BOOK);
    return p.journal.flatMap(j => j.kind === 'scene' ? [j.scene] : []).filter(s => /^faro_(?!road)/.test(s));
  };
  expect(to('cooled', ['whole', 'goal:keeper'], 'heroes')).toEqual(['faro_won', 'faro_whole']);
  expect(to('setback', ['saved'], 'heroes')).toEqual(['faro_won', 'faro_saved', 'faro_loan']);
  expect(to('open', ['partial'], 'hollow')).toEqual(['faro_lost', 'faro_scraps']);
  expect(to('hollow', ['burnt'], 'hollow')).toEqual(['faro_lost', 'faro_burnt']);
});

const earned = (p: BookProgress) => (p.xp['hollow'] ?? 0) + (p.hollow?.omens ?? []).reduce((n, id) => n + OMENS[id]!.level!, 0); // what the Hollow spends on omens was earned too
it('el cruce de Caladen cuenta en el libro a quién se sacó y quién pasó el puente, y Zachareth le da 1 PX más al Hueco', () => {
  const start = () => ['rellegar', 'acolito', 'restos', 'kethiri', 'liturgia'].reduce((p, id) => play(p, id, 'heroes', BLOOD_BOOK), enlist(toMap(startBook(BLOOD_BOOK, 21), BLOOD_BOOK), BLOOD_BOOK));
  const to = (outcomes: string[], by: Victor) => {
    let p = bookStep(BLOOD_BOOK, start(), { type: 'go', to: 'caladen' });
    p = bookStep(BLOOD_BOOK, read(BLOOD_BOOK, p, x => x.phase === 'mission'), { type: 'start', seed: 5 });
    const gold = p.purse.gold, xp = { ...p.xp }, heroes = Object.keys(p.party).length, had = earned(p);
    p = toMap(bookStep(BLOOD_BOOK, p, { type: 'resolve', report: { ...fake(p, by, BLOOD_BOOK), outcomes } }), BLOOD_BOOK);
    expect(p.purse.gold - gold).toBe(by === 'heroes' ? 25 * heroes : 0);
    expect(Object.keys(p.party).every(h => p.xp[h]! - (xp[h] ?? 0) === 1)).toBe(true);
    return { hollow: earned(p) - had, told: p.journal.flatMap(j => j.kind === 'scene' ? [j.scene] : []).filter(s => /^caladen_(?!road)/.test(s)) };
  };
  expect(to(['cruce_1:saved', 'cruce_1:saved:4', 'cruce_2:held', 'cruce_2:leader:splig'], 'heroes')).toEqual({ hollow: 1, told: ['caladen_won', 'caladen_all'] });
  expect(to(['cruce_1:burnt', 'cruce_1:saved:1', 'cruce_2:felled', 'cruce_2:leader:ilvar'], 'heroes')).toEqual({ hollow: 1, told: ['caladen_won', 'caladen_some'] });
  expect(to(['cruce_1:saved', 'cruce_1:saved:2', 'cruce_2:broken', 'cruce_2:leader:ilvar'], 'hollow')).toEqual({ hollow: 3, told: ['caladen_lost', 'caladen_baron'] });
  expect(to(['cruce_1:saved', 'cruce_1:saved:2', 'cruce_2:broken', 'cruce_2:leader:belthir'], 'hollow')).toEqual({ hollow: 2, told: ['caladen_lost', 'caladen_open'] });
  expect(to(['cruce_1:hollow', 'cruce_1:saved:0', 'cruce_2:hollow'], 'hollow')).toEqual({ hollow: 2, told: ['caladen_lost', 'caladen_taken'] });
});

it('Saradyn en llamas cierra el tomo: paga lo del libro y cuenta quién salió, quién se llevó a Tyrus y si Helena se quitó la capucha', () => {
  const start = () => ['rellegar', 'acolito', 'restos', 'kethiri', 'liturgia', 'torre', 'faro', 'crisol', 'caladen'].reduce((p, id) => play(p, id, 'heroes', BLOOD_BOOK), enlist(toMap(startBook(BLOOD_BOOK, 21), BLOOD_BOOK), BLOOD_BOOK));
  expect(destinations(BLOOD_BOOK, start()).map(p => p.mapId)).toEqual(['saradyn_monastery']);
  const to = (outcomes: string[], by: Victor) => {
    let p = bookStep(BLOOD_BOOK, start(), { type: 'go', to: 'abadia' });
    p = bookStep(BLOOD_BOOK, read(BLOOD_BOOK, p, x => x.phase === 'mission'), { type: 'start', seed: 5 });
    const was = structuredClone(p), report = { ...fake(p, by, BLOOD_BOOK), outcomes: outcomes.map(o => 'saradyn_monastery:' + o) };
    p = bookStep(BLOOD_BOOK, p, { type: 'resolve', report });
    expect(() => bookStep(BLOOD_BOOK, p, { type: 'resolve', report })).toThrow();
    const pay = [p.purse.gold - was.purse.gold, p.xp['kael']! - was.xp['kael']!, earned(p) - earned(was)];
    p = toMap(restoreBook(BLOOD_BOOK, JSON.parse(JSON.stringify(p)))!, BLOOD_BOOK);
    expect(p.phase).toBe('end');
    const told = p.journal.flatMap(j => j.kind === 'scene' ? [j.scene] : []).filter(s => /^(abadia_(?!road)|sangre_)/.test(s));
    const lines = p.journal.flatMap((j, i) => j.kind === 'scene' && told.includes(j.scene) ? pageOf(BLOOD_BOOK, p, i).beats.map(b => b.text) : []).join(' ');
    return { pay, told, helena: /Helena espera/.test(lines) ? 'viva' : /Helena se lo había metido/.test(lines) ? 'muerta' : '', by: /mano muy blanca/.test(lines) ? 'eliza' : /un solo brazo/.test(lines) ? 'alric' : '' };
  };
  expect(to(['saved', 'goal:key', 'goal:eliza'], 'heroes')).toEqual({ pay: [100, 1, 1], told: ['abadia_won', 'sangre_light'], helena: 'viva', by: '' });
  expect(to(['saved', 'goal:key', 'goal:eliza', 'shown:green'], 'heroes')).toMatchObject({ helena: 'muerta' });
  expect(to(['taken', 'shown:white'], 'hollow')).toEqual({ pay: [0, 1, 2], told: ['abadia_lost', 'abadia_taken', 'sangre_dark'], helena: '', by: 'eliza' });
  expect(to(['taken', 'goal:eliza', 'shown:white'], 'hollow')).toMatchObject({ by: 'alric' });
  expect(to(['hollow'], 'hollow')).toMatchObject({ told: ['abadia_lost', 'abadia_hoods', 'sangre_dark'] });
});

for (const volume of [VIGIL_BOOK, BLOOD_BOOK]) {
  it.each(['heroes', 'hollow'] as const)(volume.title + ' · recorrido completo de %s', (by) => {
    let p = enlist(toMap(startBook(volume, 17), volume), volume);
    for (const _ of volume.places.filter(place => place.kind === 'mission')) {
      const options = destinations(volume, p);
      const target = by === 'heroes' ? options[0] : options.at(-1)!;
      expect(MAPS[target.mapId!]).toBeDefined();
      p = play(p, target.id, by, volume);
      expect(restoreBook(volume, p)).toEqual(p);
      expect(restoreBook(book, p)).toBeNull();
    }
    expect(p.phase).toBe('end');
    expect(p.scene).toBe(volume.ending[by]);
  });
}
const entrance = () => read(book, bookStep(book, opened(), { type: 'go', to: 'crypt' }), (x) => x.phase === 'mission');
/** A book with a fixed road, to test one page at a time. */
const withRoad = (stops: CampaignBook['routes'][number]['stops'], scenes: Record<string, Scene> = {}): CampaignBook =>
  ({ ...book, scenes: { ...book.scenes, ...scenes }, routes: [{ ...book.routes[0], stops }, ...book.routes.slice(1)] });
const page = (choices?: Scene['choices'], effects?: Consequence[]): Scene => ({ title: 't', layout: 'encounter', art: 'x', beats: [{ text: 'b' }], choices, effects });

describe('campaign book: content', () => {
  it('every reference in the graph exists', () => {
    const places = new Set(book.places.map((x) => x.id)), regions = new Set(book.regions.map((x) => x.id));
    const flags = new Set<string>(), wanted = new Set<string>();
    const cond = (c: Condition): void => { if ('not' in c) cond(c.not); else if ('flag' in c) wanted.add(c.flag); else if ('party' in c) expect(ROSTER, c.party).toContain(c.party); else for (const m of 'grade' in c ? [c.grade[0]] : c.of) expect(places, m).toContain(m); };
    const effect = (e: Consequence): void => {
      if (e.type === 'flag') flags.add(e.id);
      if (e.type === 'meet') expect(book.characters[e.who], e.who).toBeDefined();
      if (e.type === 'discover') expect(placeOf(book, e.place).kind).toBe('landmark');
      if (e.type === 'item') expect(ITEMS[e.item], e.item).toBeDefined();
      if ('hero' in e && !['all', 'random'].includes(e.hero)) expect(Object.keys(owners)).toContain(e.hero);
      if (e.type === 'detour') for (const s of e.stops) if ('scene' in s) sceneOf(book, s.scene);
    };
    const scene = (s: Pick<Scene, 'beats' | 'choices' | 'effects' | 'next'>) => {
      expect(s.beats.length).toBeGreaterThan(0);
      for (const b of [...s.beats, ...(s.choices ?? []).flatMap((c) => c.outcome ?? [])]) { if (b.who) expect(book.characters[b.who] ?? HEROES[b.who], b.who).toBeDefined(); b.when?.forEach(cond); }
      for (const e of [...(s.effects ?? []), ...(s.choices ?? []).flatMap((c) => c.effects ?? [])]) effect(e);
      for (const c of s.choices ?? []) { c.when?.forEach(cond); if (c.next) sceneOf(book, c.next); expect(c.next || c.outcome?.length, c.id).toBeTruthy(); }
      for (const n of s.next ?? []) { sceneOf(book, n.to); n.when?.forEach(cond); }
    };
    expect(places.size).toBe(book.places.length);
    for (const s of Object.values(book.scenes)) scene(s);
    for (const i of book.incidents) for (const s of Object.values(i.effects)) scene(s);
    for (const e of book.events) { sceneOf(book, e.scene); e.when.forEach(cond); }
    for (const x of book.places) {
      for (const s of [x.scene, x.won, x.lost]) if (s) sceneOf(book, s);
      x.requires?.forEach(cond);
      expect(regions).toContain(x.region);
      if (x.mapId) expect(MAPS[x.mapId], x.mapId).toBeDefined();
      for (const n of [x.x, x.y]) { expect(n).toBeGreaterThan(0); expect(n).toBeLessThan(1); }
      if (x.kind === 'mission') expect(book.routes.some((r) => r.to === x.id), `ruta a ${x.id}`).toBe(true);
    }
    for (const r of book.routes) { placeOf(book, r.to); r.when?.forEach(cond); for (const s of r.stops) if ('scene' in s) sceneOf(book, s.scene); }
    // a siege raises its own: who fell, who got away, whether anyone was brought in (MissionReport.feats)
    for (const x of book.places) { const g = x.mapId && MAPS[x.mapId]!.mission?.siege; if (g) { flags.add(`${x.id}_rescued`); for (const u of Object.keys(g.breach?.leaders ?? {})) flags.add(`${x.id}_out_${u}`).add(`${x.id}_felled_${u}`); } }
    for (const f of wanted) expect(flags, `nadie activa «${f}»`).toContain(f);
  });
});

describe('campaign book: roads and decisions', () => {
  it('opens on the prologue and only the crypt is reachable at first', () => {
    const p = startBook(book, 7);
    expect(p.phase).toBe('prologue');
    expect(() => bookStep(book, p, { type: 'go', to: 'crypt' })).toThrow();
    const m = toMap(p);
    expect(m.journal.filter((j) => j.kind === 'scene').map((j) => j.scene)).toEqual(expect.arrayContaining(['prologue', 'c1_lead', 'prologue_bells', 'c1_plan']));
    expect(ids(m)).toEqual(['crypt']);
    expect(() => bookStep(book, m, { type: 'go', to: 'i1' })).toThrow();
  });

  it('is deterministic: same seed, same road', () => {
    const walk = () => read(book, bookStep(book, play(opened(5), 'crypt', 'heroes'), { type: 'go', to: 'i2' }), (x) => x.phase === 'mission');
    expect(walk()).toEqual(walk());
  });

  it('never repeats an incident until the deck runs out', () => {
    let p = play(opened(), 'crypt', 'heroes');
    for (const to of ['i1', 'i2', 'i3']) p = play(p, to, 'heroes');
    expect(new Set(p.spent).size).toBe(p.spent.length);
  });

  it('opens a known alternative route and refuses one nobody has found', () => {
    const p = play(opened(), 'crypt', 'heroes'); // the first choice of the night finds the pass
    expect(routesTo(book, p, 'i1').map((r) => r.id)).toEqual(['calderas', 'lions']);
    const unaware = { ...p, flags: [] };
    expect(routesTo(book, unaware, 'i1').map((r) => r.id)).toEqual(['calderas']);
    expect(() => bookStep(book, unaware, { type: 'go', to: 'i1', route: 'lions' })).toThrow(/ruta/);
    expect(bookStep(book, p, { type: 'go', to: 'i1', route: 'lions' }).stops).toHaveLength(1);
  });

  it('does not tell a road twice after turning back at the entrance', () => {
    let p = read(book, bookStep(book, play(opened(), 'crypt', 'heroes'), { type: 'go', to: 'i3' }), (x) => x.phase === 'mission');
    const told = p.journal.length, bag = JSON.stringify(p.party);
    p = bookStep(book, p, { type: 'retreat' });
    expect(p.phase).toBe('map');
    p = bookStep(book, p, { type: 'go', to: 'i3' });
    expect(p.phase).toBe('mission');
    expect(p.journal.length).toBe(told + 1); // only the briefing again
    expect(JSON.stringify(p.party)).toBe(bag);
  });

  it('forks on a decision, keeps it for good and gates choices on what happened before', () => {
    const road = withRoad([{ scene: 'village' }]);
    let p = bookStep(road, enlist(early(road, 1), road), { type: 'go', to: 'crypt' });
    p = bookStep(road, p, { type: 'next' });
    expect(p.scene).toBe('village_mirna');
    expect(() => bookStep(road, p, { type: 'next' })).toThrow(/decidir/);
    expect(() => bookStep(road, p, { type: 'choose', choice: 'sun' })).toThrow(/cerrada/);
    expect(() => bookStep(road, p, { type: 'choose', choice: 'nope' })).toThrow();
    const well = bookStep(road, p, { type: 'choose', choice: 'well' }), escort = bookStep(road, p, { type: 'choose', choice: 'escort' });
    expect([well.scene, escort.scene]).toEqual(['village_well', 'village_escort']);
    expect(well.flags).toContain('well_seen');
    expect(escort.flags).not.toContain('well_seen');
    expect(() => bookStep(road, well, { type: 'choose', choice: 'escort' })).toThrow();
    const saved = restoreBook(book, JSON.parse(JSON.stringify(escort)))!;
    expect(saved.journal).toContainEqual({ kind: 'decision', scene: 'village_mirna', choice: 'escort' });
    expect(bookStep(road, { ...p, flags: ['wooden_sun'] }, { type: 'choose', choice: 'sun' }).party.maelis.inventory).toContain('sacred_amulet');
  });

  it('applies consequences to the road, the party and the purse', () => {
    const road = withRoad([{ scene: 'a' }, { icon: 'road' }], { a: page([
      { id: 'detour', label: '', outcome: [{ text: '' }], effects: [{ type: 'detour', stops: [{ icon: 'forest' }, { icon: 'road' }] }] },
      { id: 'short', label: '', outcome: [{ text: '' }], effects: [{ type: 'shortcut', n: 1 }] },
      { id: 'hurt', label: '', outcome: [{ text: '' }], effects: [{ type: 'wound', hero: 'kael', n: 3 }, { type: 'item', item: 'antidote', hero: 'all' }, { type: 'gold', n: 50 }] },
    ]) });
    const p = bookStep(road, enlist(early(road, 1), road), { type: 'go', to: 'crypt' });
    const pick = (choice: string) => bookStep(road, p, { type: 'choose', choice });
    expect(pick('detour').stops).toHaveLength(4);
    expect(pick('detour').drawn.filter(Boolean)).toHaveLength(3);
    expect(bookStep(road, pick('short'), { type: 'next' }).phase).toBe('mission');
    const told = withRoad([{ scene: 'a' }, { scene: 'b' }, { icon: 'road' }], { a: road.scenes.a, b: page() });
    const q = bookStep(told, bookStep(told, enlist(early(told, 1), told), { type: 'go', to: 'crypt' }), { type: 'choose', choice: 'short' });
    expect(q.stops).toEqual([{ scene: 'a' }, { scene: 'b' }]); // a shortcut never skips a scene written for the road
    const hurt = pick('hurt');
    expect(hurt.purse.gold).toBe(50);
    expect(bookHealth(hurt, 'kael')).toEqual({ max: bookHealth(p, 'kael').max, hp: bookHealth(p, 'kael').max - 3 });
    // … and they are really carried into the dungeon
    const g = bookGame(road, bookStep(road, read(road, hurt, (x) => x.phase === 'mission'), { type: 'start', seed: 9 }), owners);
    expect(g.units.kael.hp).toBe(g.units.kael.maxHp - 3);
    expect(g.units.sylra.inventory).toContain('antidote');
  });
});

describe('campaign book: missions', () => {

  it('only the dungeon in progress can resolve a mission, and only once', () => {
    const p = entrance();
    expect(() => bookStep(book, p, { type: 'resolve', report: { ...fake({ ...p, run: { mission: 'crypt', seed: 1 } }, 'heroes') } })).toThrow(/en curso/);
    const run = bookStep(book, p, { type: 'start', seed: 42 });
    expect(() => bookStep(book, run, { type: 'resolve', report: { ...fake(run, 'heroes'), seed: 43 } })).toThrow(/en curso/);
    expect(() => bookStep(book, run, { type: 'resolve', report: { ...fake(run, 'heroes'), mapId: 'drowned_forges' } })).toThrow(/otra mazmorra/);
    expect(() => bookStep(book, run, { type: 'resolve', report: { ...fake(run, 'heroes'), by: 'nobody' as never } })).toThrow(/válido/);
    expect(() => bookStep(book, run, { type: 'resolve', report: { ...fake(run, 'heroes'), party: {} } })).toThrow(/válido/);
    const won = bookStep(book, run, { type: 'resolve', report: fake(run, 'heroes') });
    expect(won.phase).toBe('epilogue');
    expect(() => bookStep(book, won, { type: 'resolve', report: fake(run, 'heroes') })).toThrow(/en curso/);
    expect(won.journal.filter((j) => j.kind === 'mission')).toHaveLength(1);
  });

  it('refuses a step taken on an older page (double click, second player)', () => {
    const p = entrance();
    const run = bookStep(book, p, { type: 'start', seed: 1 }, p.rev);
    expect(() => bookStep(book, run, { type: 'start', seed: 2 }, p.rev)).toThrow(/pasado/);
  });

  it('the finale opens its own dungeon', () => {
    // through both acts to the heroes' finale (the Hollow kept the Ember: its custodian Ilvar comes down too)
    const acts = ([['crypt', 'heroes'], ['i1', 'heroes'], ['i2', 'hollow'], ['i3', 'hollow'], ['intB', 'heroes'], ['ii1a', 'heroes'], ['ii2b', 'heroes'], ['ii3b', 'hollow']] as const).reduce((q, [to, by]) => play(q, to, by, book), opened());
    const p = read(book, bookStep(book, acts, { type: 'go', to: 'finA' }), (x) => x.phase === 'mission');
    const g = bookGame(book, bookStep(book, p, { type: 'start', seed: 1 }), owners);
    expect(g.mapId).toBe('last_descent');
    expect(Object.values(g.units).some((u) => u.defId === 'ilvar')).toBe(acts.hollow?.relics?.includes('first_ember') ?? false);
  });

  it('each hero picks a class before setting out, and keeps it once the campaign is under way', () => {
    const fresh = read(book, bookStep(book, early(book, 3), { type: 'go', to: 'crypt' }), (x) => x.phase === 'mission');
    expect(() => bookStep(book, fresh, { type: 'start', seed: 1 })).toThrow(/especialización/);
    expect(() => bookStep(book, fresh, { type: 'class', hero: 'kael', cls: 'watcher' })).toThrow(/no es de ese héroe/);
    let p = bookStep(book, fresh, { type: 'class', hero: 'kael', cls: 'breaker' });
    expect(p.party.kael).toMatchObject({ cls: 'breaker', skills: [], equipment: { weapon: 'twin_axe' } });
    expect(p.party.kael.equipment.offhand).toBeUndefined();
    p = bookStep(book, p, { type: 'class', hero: 'kael', cls: 'bastion' }); // still free to change before the first mission
    expect(p.party.kael.equipment).toEqual({ weapon: 'guard_blade', offhand: 'guard_shield' });
    p = enlist(p);
    p = bookStep(book, p, { type: 'start', seed: 2 });
    expect(() => bookStep(book, p, { type: 'class', hero: 'kael', cls: 'breaker' })).toThrow(/ya no/);
    const done = toMap(bookStep(book, p, { type: 'resolve', report: fake(p, 'hollow') }));
    expect(() => bookStep(book, done, { type: 'class', hero: 'kael', cls: 'breaker' })).toThrow(/ya no/);
  });

  it('every mission gives 1 XP to each hero and to the Hollow, spent on class cards at camp', () => {
    const start = bookStep(book, entrance(), { type: 'start', seed: 1 });
    let p = read(book, bookStep(book, start, { type: 'resolve', report: fake(start, 'heroes') }), (x) => x.phase === 'camp');
    expect(p.xp).toEqual({ kael: 1, sylra: 1, eldric: 1, maelis: 1, hollow: 1 });
    expect(bookLessons(p, 'kael').map((c) => [c.ability, c.affordable])).toEqual([['firm_footing', true], ['interception', true], ['iron_escort', false], ['last_bastion', false], ['walking_wall', false]]);
    expect(() => bookStep(book, p, { type: 'learn', hero: 'kael', ability: 'walking_wall' })).toThrow(/experiencia/);
    expect(() => bookStep(book, p, { type: 'learn', hero: 'kael', ability: 'fireball' })).toThrow();
    p = bookStep(book, p, { type: 'learn', hero: 'kael', ability: 'interception' });
    expect([p.party.kael.skills, p.xp.kael]).toEqual([['interception'], 0]);
    expect(() => bookStep(book, p, { type: 'learn', hero: 'kael', ability: 'interception' })).toThrow();
    const lost = read(book, bookStep(book, start, { type: 'resolve', report: fake(start, 'hollow') }), (x) => x.phase === 'camp');
    expect(lost.xp.hollow).toBe(1);
    expect(ids(toMap(lost))).toEqual(['i1', 'i2', 'i3']); // losing does not stop the campaign (REGLAMENTO §20.2)
    // the bought card is in the hero's hand in the next dungeon
    const game = bookGame(built, bookStep(built, read(built, bookStep(built, toMap(p), { type: 'go', to: 'i1' }), (x) => x.phase === 'mission'), { type: 'start', seed: 5 }), owners);
    expect(abilitiesOf(game.units.kael)).toEqual(['guard_formation', 'sword_strike', 'shield_bash', 'interception', 'unbreakable']);
  });

  it('heroes share what they carry at camp, and nothing is duplicated', () => {
    const start = bookStep(book, entrance(), { type: 'start', seed: 1 });
    const p = read(book, bookStep(book, start, { type: 'resolve', report: fake(start, 'hollow') }), (x) => x.phase === 'camp');
    const given = bookStep(book, p, { type: 'give', from: 'sylra', to: 'kael', item: 'antidote' });
    expect([given.party.sylra.inventory.includes('antidote'), given.party.kael.inventory.includes('antidote')]).toEqual([false, true]);
    expect(() => bookStep(book, given, { type: 'give', from: 'sylra', to: 'kael', item: 'antidote' })).toThrow();
    expect(() => bookStep(book, start, { type: 'give', from: 'sylra', to: 'kael', item: 'antidote' })).toThrow();
  });

  it('branches Act II and the interlude on who won, and ends on the finale (simulated outcomes)', () => {
    let p = play(opened(3), 'crypt', 'heroes');
    p = play(p, 'i1', 'heroes');
    p = play(p, 'i2', 'hollow');
    expect(ids(p)).toEqual(['i3']); // the interlude waits for the whole act
    p = play(p, 'i3', 'hollow');
    expect(ids(p)).toEqual(['intB']);
    expect(p.journal).toContainEqual({ kind: 'scene', scene: 'interlude_dark', target: undefined });
    p = play(p, 'intB', 'heroes');
    expect(ids(p)).toEqual(['ii1a', 'ii2b', 'ii3b', 'torre']);
    p = play(p, 'ii1a', 'heroes');
    p = play(p, 'ii2b', 'heroes');
    expect(ids(p)).toEqual(['ii3b', 'torre']); // the finale waits for the whole act
    p = play(p, 'ii3b', 'hollow');
    expect(ids(p)).toEqual(['finA', 'torre']);
    p = play(p, 'finA', 'heroes');
    expect([p.phase, p.scene]).toEqual(['end', 'ending_heroes']);
  });

  it('goes book → real dungeon → book: the bot plays the three existing dungeons under the normal rules', () => {
    let p = opened(11);
    for (const to of ['crypt', 'i1', 'i2']) {
      p = read(book, bookStep(book, p, { type: 'go', to }), (x) => x.phase === 'mission');
      p = bookStep(book, p, { type: 'start', seed: 1000 + p.rev });
      const entered = bookGame(book, p, owners);
      expect(missionReport(entered)).toBeNull();
      expect(applyCommand(entered, 'me', { type: 'activate', heroId: 'kael' }).ok).toBe(true);
      const end = autoplay(entered, { maxCommands: 4000 }).state, report = missionReport(end)!;
      expect(report.by).toBe(end.phase === 'victory' ? 'heroes' : 'hollow');
      p = toMap(bookStep(book, p, { type: 'resolve', report }));
      expect(p.results[to]).toBe(report.by);
      expect(p.reports[to].rounds).toBe(end.round);
    }
    expect(ids(p)).toEqual(['i3']);
  });
});

describe('campaign book: saved games', () => {
  const old = (x: object) => ({ bookId: 'ashes', stop: 0, drawn: [], rngState: 3, results: {}, phase: 'map', ...x });
  it('reads the books saved before this version', () => {
    const p = restoreBook(book, old({ results: { crypt: 'heroes', i1: 'hollow' } }))!;
    expect([p.v, p.phase]).toEqual([2, 'map']);
    expect(ids(p)).toEqual(['i2', 'i3']);
    expect(p.journal.filter((j) => j.kind === 'mission')).toHaveLength(2);
    expect(restoreBook(book, old({ phase: 'prologue' }))!.scene).toBe('prologue');
    expect(restoreBook(book, old({ phase: 'mission', target: 'crypt' }))).toMatchObject({ phase: 'mission', target: 'crypt', scene: 'crypt' });
    expect(restoreBook(book, old({ phase: 'travel', target: 'i2', stop: 2, results: { crypt: 'heroes' } }))).toMatchObject({ phase: 'travel', target: 'i2', stop: 0 });
    expect(restoreBook(book, old({ phase: 'shop', target: 'crypt', results: { crypt: 'heroes' } }))!.phase).toBe('shop');
    expect(restoreBook(book, old({ phase: 'end', results: { finA: 'heroes' } }))!.scene).toBe('ending_heroes');
  });
  it('refuses a save that names things this book no longer has, instead of opening on a blank page', () => {
    const p = startBook(book, 1);
    expect(restoreBook(book, JSON.parse(JSON.stringify(p)))).toEqual(p);
    const { journal: _, ...cut } = p;
    for (const bad of [cut, { ...p, scene: 'gone' }, { ...p, phase: 'map', scene: undefined, journal: [{ kind: 'scene', scene: 'gone' }] }, { ...p, party: {} },
      { ...p, party: { ...p.party, kael: { ...p.party.kael, inventory: ['gone'] } } }, { ...p, phase: 'travel', target: undefined }]) expect(restoreBook(book, bad)).toBeNull();
  });
  it('refuses what is not a save of this book', () => {
    for (const x of [null, 3, {}, { bookId: 'otro', results: {} }]) expect(restoreBook(book, x)).toBeNull();
  });
});

describe('classes (REGLAMENTO §19)', () => {
  it('three per hero, its own first, with real cards and gear, and decks that cost 1 to 3 XP', () => {
    for (const hero of Object.keys(owners)) expect(classesOf(hero)).toHaveLength(3);
    for (const k of Object.values(CLASSES)) {
      for (const id of [k.basic, ...k.deck.map((d) => d.ability)]) expect(ABILITIES[id], id).toBeTruthy();
      for (const id of k.gear) expect(ITEMS[id]?.classSkill, id).toBeTruthy();
      expect(k.deck.every((d) => d.xp >= 1 && d.xp <= 3)).toBe(true);
    }
  });
});

describe('gold and market (REGLAMENTO §20.4)', () => {
  const atShop = (loot: string[] = []) => {
    const start = bookStep(book, entrance(), { type: 'start', seed: 1 });
    const party = structuredClone(start.party);
    party.sylra.inventory.push(...loot.filter((i) => i !== 'healing_potion')); // the potion was drunk in the dungeon
    return read(book, bookStep(book, start, { type: 'resolve', report: { ...fake(start, 'heroes'), party, loot } }), (x) => x.phase === 'shop');
  };

  it('loot found turns into gold, used or not, and leaves the packs', () => {
    const p = atShop(['iron_sword', 'healing_potion']);
    expect(p.purse.gold).toBe(75 + 100); // and the Crypt's prize: 25 per hero
    expect(p.party.sylra.inventory).not.toContain('iron_sword');
  });

  it('lays out one card per hero plus one from the act I deck; buying spends the common purse', () => {
    let p = atShop(['iron_sword', 'healing_potion', 'enchanted_bow', 'arcane_ring', 'reinforced_shield']);
    expect(p.purse.gold).toBe(375);
    expect(p.market!.shown).toHaveLength(5);
    expect(p.market!.shown.every((i) => ITEMS[i].market === 1)).toBe(true);
    const cheap = p.market!.shown.find((i) => ITEMS[i].price! <= 375)!;
    p = bookStep(book, p, { type: 'buy', item: cheap, hero: 'kael' });
    expect([p.purse.gold, p.party.kael.inventory.includes(cheap), p.market!.shown.includes(cheap)]).toEqual([375 - ITEMS[cheap].price!, true, false]);
    expect(() => bookStep(book, p, { type: 'buy', item: cheap, hero: 'kael' })).toThrow(/puesto/);
    const dear = p.market!.shown.find((i) => ITEMS[i].price! > p.purse.gold);
    if (dear) expect(() => bookStep(book, p, { type: 'buy', item: dear, hero: 'kael' })).toThrow(/oro/);
  });

  it('resale is half the price rounded down to 25, starting gear sells for 25, and items are worn at camp or market', () => {
    let p = atShop();
    p.party.kael.inventory.push('ward_charm');
    p = bookStep(book, p, { type: 'equip', hero: 'kael', item: 'ward_charm' });
    expect(p.party.kael.equipment.trinket).toBe('ward_charm');
    p = bookStep(book, p, { type: 'sell', hero: 'kael', item: 'ward_charm' }); // 125 → 50
    p = bookStep(book, p, { type: 'sell', hero: 'kael', item: 'guard_shield' });
    expect(p.purse.gold).toBe(175);
    expect(p.party.kael.equipment).toEqual({ weapon: 'guard_blade' });
    expect(p.market!.deck).toContain('ward_charm');
    expect(() => bookStep(book, p, { type: 'give', from: 'kael', to: 'sylra', item: 'guard_blade' })).toThrow();
  });
});

describe("the Hollow's purchases (REGLAMENTO §16)", () => {
  it('saves for the best card it may buy, then varies its types; level 2 and 3 need cards of their type', () => {
    const p = startBook(book, 1);
    p.xp.hollow = 1;
    hollowShops(p);
    expect(p.hollow!.omens).toEqual([]); // a level-2 universal card is open: it saves for it
    p.xp.hollow = 5;
    hollowShops(p);
    expect(p.hollow!.omens).toEqual(['hour_of_ash', 'bone_storm', 'cinder_pit', 'weariness']);
    p.xp.hollow = 3;
    hollowShops(p);
    expect(p.hollow!.omens.slice(4)).toEqual(['ashen_gale', 'grave_tide']); // two level-1 host cards open the level-2 one
    p.xp.hollow = 2;
    hollowShops(p);
    expect(p.hollow!.omens).toHaveLength(6); // three host cards open the level-3 one: it saves for it
    p.xp.hollow = 3;
    hollowShops(p);
    expect(p.hollow!.omens.slice(6)).toEqual(['iron_bones']);
  });
});

describe('mission rewards and relics (REGLAMENTO §20.5)', () => {
  const afterCrypt = () => play(enlist(early(built, 7), built), 'crypt', 'heroes');

  it("the winner's prize: the heroes' relic goes to a pack and is never sold; the Hollow keeps its face for a herald", () => {
    const won = play(afterCrypt(), 'i1', 'heroes');
    const holder = Object.values(won.party).find((h) => h.inventory.includes('last_flame_hammer'))!;
    expect(holder).toBeDefined();
    expect(ITEMS.last_flame_hammer.relic).toBe(true);
    const lost = play(afterCrypt(), 'i1', 'hollow');
    expect(lost.hollow!.relics).toEqual(['anvil_chain']);
    const forest = play(afterCrypt(), 'i3', 'hollow');
    expect(forest.xp.hollow).toBe(3 - (forest.hollow!.omens.reduce((n, id) => n + OMENS[id]!.level!, 0))); // 1 + 1 + the prize, minus what it bought
  });

  it('a relic cannot be sold, and the herald carrying one is tougher', () => {
    const p = { ...afterCrypt(), phase: 'shop' as const };
    p.party.kael.inventory.push('slag_heart');
    expect(() => bookStep(book, p, { type: 'sell', hero: 'kael', item: 'slag_heart' })).toThrow(/reliquias/);
    const plain = createGame({ seed: 3, owners, mapId: 'drowned_forges' });
    const carried = createGame({ seed: 3, owners, mapId: 'drowned_forges', relics: ['slag_heart'] });
    const herald = Object.values(carried.units).find((u) => u.relic)!;
    expect(herald.maxHp - plain.units[herald.id]!.maxHp).toBe(6);
  });
});

describe('Act II and the save (REGLAMENTO §20.6–20.7)', () => {
  const afterInterlude = () => ['crypt', 'i1', 'i2', 'i3', 'intA'].reduce((q, to) => play(q, to, 'heroes'), enlist(early(built, 7), built));
  it('monsters take their second values: +2 health and a power die; heralds +4 base health', () => {
    const one = createGame({ seed: 3, owners, mapId: 'drowned_forges' });
    const two = createGame({ seed: 3, owners, mapId: 'drowned_forges', act: 2 });
    const herald = Object.values(two.units).find((u) => u.defId === 'brannoc')!;
    const common = Object.values(two.units).find((u) => u.side === 'enemy' && !u.captain && u.defId !== 'brannoc')!;
    expect(herald.maxHp - one.units[herald.id]!.maxHp).toBe(4);
    expect(common.maxHp - one.units[common.id]!.maxHp).toBe(2);
    const blow = ABILITIES[UNIT_DEFS[common.defId]!.abilities[0]!]!;
    expect(attackDiceOf(common, blow).length - attackDiceOf(one.units[common.id]!, blow).length).toBe(1);
  });

  it('after the Interlude the market offers all that is left of Act I once, then the Act II deck', () => {
    let p = afterInterlude();
    expect(actOf(built, p)).toBe(2);
    expect(p.market!.closing).toBe(true);
    expect(p.market!.shown.every((i) => ITEMS[i].market === 1)).toBe(true);
    expect(p.market!.shown.length).toBeGreaterThan(Object.keys(p.party).length + 1);
    p = play(p, 'ii1a', 'heroes');
    expect(p.market!.act).toBe(2);
    expect(p.market!.shown.every((i) => ITEMS[i].market === 2)).toBe(true);
  });

  it('the save keeps XP, gold, classes, gear, relics, the Hollow deck and the winners', () => {
    const p = afterInterlude();
    const back = restoreBook(built, JSON.parse(JSON.stringify(p)))!;
    expect(back).toEqual(p);
    expect(back.hollow).toBeDefined();
  });
});

describe('a whole simulated campaign through both branches (Hito 05)', () => {
  for (const by of ['heroes', 'hollow'] as const) {
    it(`${by}: nine missions, Act II, rewards and the right finale`, () => {
      const s = by === 'heroes' ? 'a' : 'b';
      const route = ['crypt', 'i1', 'i2', 'i3', by === 'heroes' ? 'intA' : 'intB', `ii1${s}`, `ii2${s}`, `ii3${s}`, by === 'heroes' ? 'finA' : 'finB'];
      const p = route.reduce((q, to) => play(q, to, by), enlist(early(built, 11), built));
      expect(p.phase).toBe('end');
      expect(Object.keys(p.results)).toEqual(route);
      expect(actOf(built, p)).toBe(2);
      const packs = Object.values(p.party).flatMap((h) => [...h.inventory, ...Object.values(h.equipment)]);
      if (by === 'heroes') {
        expect(packs).toEqual(expect.arrayContaining(['last_flame_hammer', 'choir_lamp', 'first_ember', 'veiled_mirror', 'watcher_eye']));
        expect(p.hollow?.relics ?? []).toEqual([]);
      } else {
        expect(p.hollow!.relics).toEqual(expect.arrayContaining(['anvil_chain', 'seradyn_veil', 'first_ember', 'slag_heart', 'morvane_sickle']));
        expect(new Set(p.hollow!.relics).size).toBe(7); // and one by chance from I-3 and from II-2b
        expect(packs.some((i) => ITEMS[i!]?.relic)).toBe(false);
      }
      // 9 XP each from the missions, plus the Hollow's prizes on its branch, part of it spent on omens
      const spent = p.hollow!.omens.reduce((n, id) => n + OMENS[id]!.level!, 0);
      expect(p.xp.hollow + spent).toBe(9 + (by === 'hollow' ? 2 : 0)); // I-3 and II-2b
      expect(p.hollow!.omens.length).toBeGreaterThan(2);
      expect(Object.keys(p.party).every((h) => p.xp[h] === 9)).toBe(true);
    });
  }
});

it('a siege leaves its mark on the chapters that follow', () => {
  const at = { ...opened(11), results: { crypt: 'heroes', i1: 'heroes', i2: 'heroes', i3: 'hollow', intA: 'heroes' } } as BookProgress;
  at.events = book.events.filter((e) => !e.id.startsWith('siege')).map((e) => e.id);
  const run = bookStep(book, read(book, bookStep(book, at, { type: 'go', to: 'torre' }), (x) => x.phase === 'mission'), { type: 'start', seed: 4 });
  const s = bookGame(book, run, owners);
  expect(s.mapId).toBe('broken_tower');
  s.phase = 'victory'; s.flags['rescued'] = 2; s.flags['out_alric'] = true;
  const report = missionReport(s)!;
  expect(report).toMatchObject({ rescued: 2, feats: ['out_alric'] });
  expect(() => bookStep(book, run, { type: 'resolve', report: { ...report, feats: ['felled_nobody'] } })).toThrow();
  const after = bookStep(book, run, { type: 'resolve', report });
  expect(after.flags).toEqual(expect.arrayContaining(['torre_out_alric', 'torre_rescued']));
  expect(toMap(after).journal.flatMap((j) => ('scene' in j ? [j.scene] : []))).toEqual(expect.arrayContaining(['siege_won', 'siege_guests', 'siege_ram']));

  // a lost tower still pays for how long it was held, and whoever fells Alric keeps his shield
  const lost = (rounds: number, feats: string[] = []) => bookStep(book, run, { type: 'resolve', report: { ...report, by: 'hollow', rescued: undefined, loot: [], rounds, feats } });
  const n = Object.keys(after.party).length, shields = (p: BookProgress) => Object.values(p.party).filter((h) => h.inventory.includes('tower_shield')).length;
  expect([4, 6, 7].map((r) => lost(r).purse.gold - run.purse.gold)).toEqual([0, 25 * n, 50 * n]);
  expect([shields(lost(4)), shields(lost(4, ['felled_alric']))]).toEqual([0, 1]);
});
