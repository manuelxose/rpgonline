import {afterEach, describe, expect, it, vi} from 'vitest';
import {createGame, type AttackBreakdown, type GameEvent} from '@aoth/game-core';
import {PerspectiveCamera, Vector3} from 'three';
import {Presenter, noHarmKey} from './presenter';
import {tc} from '../core/i18n';
import type {AudioService} from '../core/audio';
import type {Settings} from '../core/settings';
import type {BoardRenderer} from '../render/board';
import type {DiceTray} from '../render/dice-tray';

describe('an attack without harm', () => {
  const none = {miss: false, defense: 0, shieldAbsorbed: 0, damage: 0};
  it.each([
    ['a ✕', {miss: true, attackDice: [{die: 'azul', face: 0}]}, 'miss'],
    ['too little range', {miss: true, attackDice: [{die: 'azul', face: 5}]}, 'shortNote'],
    ['a defence that held', {defense: 2, attackDice: [{die: 'azul', face: 1}]}, 'blocked'],
    ['a face without ♥, which is not a miss', {attackDice: [{die: 'amarillo', face: 2}]}, 'noHarmLbl'],
  ] as const)('names %s', (_, b, key) => expect(noHarmKey({...none, ...b} as unknown as AttackBreakdown)).toBe(key));
});

describe('chronicle', () => {
  afterEach(()=>{ vi.useRealTimers(); });
  it('never tells what has not been shown yet', async () => {
    vi.useFakeTimers();
    const told: number[] = [];
    const board = {
      sync: vi.fn(), focusOn: vi.fn(), hasUnit: () => true, ensureUnit: vi.fn(), unitWorld: () => new Vector3(),
      play: () => ({done: Promise.resolve()}), shake: vi.fn(), fx: {burst: vi.fn(), signature: () => told.push(presenter.view()!.log.length)},
    };
    const audio = {play: vi.fn(), setDungeon: vi.fn(), setMusic: vi.fn()};
    const presenter: Presenter = new Presenter(board as unknown as BoardRenderer, {} as DiceTray, audio as unknown as AudioService, () => ({reducedMotion: true} as Settings));
    const snapshot = createGame({seed: 1, owners:{}}), old = snapshot.log.length;
    snapshot.units.boss = {...snapshot.units.kael, id:'boss', side:'enemy', defId:'varkhul'};
    presenter.enqueue({revision:0, events:[], snapshot: structuredClone(snapshot)});
    const entry = {...snapshot.log[0]!};
    snapshot.log.push(entry, entry);
    const scene = {type:'bossIntro',unitId:'boss'} as const, line = {type:'log',entry} as const;
    presenter.enqueue({revision:1, events:[line, scene, line, scene], snapshot});
    await vi.runAllTimersAsync();
    expect(told).toEqual([old, old + 1]);
    expect(presenter.view()!.log.length).toBe(old + 2);
  });
});

describe('tests and standing up', () => {
  afterEach(()=>{ vi.useRealTimers(); });
  it('throws their dice before the panel, the board or the chronicle tell the result', async () => {
    vi.useFakeTimers();
    const thrown: unknown[] = [];
    const board = {
      sync: vi.fn(), hasUnit: () => true, ensureUnit: vi.fn(), patchUnit: vi.fn(), unitWorld: () => new Vector3(), miniature: () => undefined,
      play: () => ({done: Promise.resolve()}), fx: {burst: vi.fn(), floatText: vi.fn(), signature: vi.fn()},
    };
    const tray = {roll: async (groups: unknown) => { thrown.push({groups, panel: presenter.check(), log: presenter.view()!.log.length, hp: presenter.view()!.units.kael!.hp}); }};
    const audio = {play: vi.fn(), setDungeon: vi.fn(), setMusic: vi.fn()};
    const presenter: Presenter = new Presenter(board as unknown as BoardRenderer, tray as unknown as DiceTray, audio as unknown as AudioService, () => ({reducedMotion: true} as Settings));
    const snapshot = createGame({seed: 1, owners:{}}), entry = snapshot.log[0]!, old = snapshot.log.length;
    Object.assign(snapshot.units.kael!, {hp: 0, downed: true});
    presenter.enqueue({revision:0, events:[], snapshot: structuredClone(snapshot)});
    Object.assign(snapshot.units.kael!, {hp: 2, downed: false});
    snapshot.log.push(entry, entry);
    const rise = {type:'revived', unitId:'kael', byId:'kael', hpAfter:2, dice:[{die:'crimson',face:0},{die:'crimson',face:1}]} as const;
    const test = {type:'test', unitId:'kael', attribute:'will', dice:[{die:'steel',face:0},{die:'obsidian',face:1}], shields:1, limit:2, passed:true} as const;
    const line = {type:'log',entry} as const;
    presenter.enqueue({revision:1, events:[test, line, rise, line] as unknown as GameEvent[], snapshot});
    await vi.runAllTimersAsync();
    expect(thrown).toEqual([
      {groups:[{rolls:test.dice, group:'support'}], panel:null, log:old, hp:0},
      {groups:[{rolls:rise.dice, group:'support'}], panel:null, log:old + 1, hp:0},
    ]);
    expect(presenter.check()).toEqual(rise);
    expect(presenter.rolling()).toBe(false);
    expect(presenter.view()!.log.length).toBe(old + 2);
  });
});

describe('a spell and its dice are one moment', () => {
  afterEach(() => { vi.useRealTimers(); });
  const SETTLED = 1400, AIR = .4, LEAD = .5;
  /** A table that only keeps the time of what happens on it. */
  const play = async (events: (units: ReturnType<typeof createGame>['units']) => unknown[], ready: (s: ReturnType<typeof createGame>) => void = () => {}, hold?: number) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
    const t0 = performance.now(), told: [string, number][] = [], tell = (what: string) => { told.push([what, Math.round(performance.now() - t0)]); }, at = (id: string) => ({ kael: new Vector3(1, 0, 1), foe: new Vector3(4, 0, 1), other: new Vector3(4, 0, 2) })[id] ?? new Vector3();
    const board = {
      camera: undefined, sync: vi.fn(), focusOn: vi.fn(), hasUnit: () => true, ensureUnit: vi.fn(), patchUnit: vi.fn(), unitWorld: (id: string, y = 0) => { const v = at(id).clone().setY(y); v.project = () => v; return v; }, muzzleWorld: (id: string) => at(id).clone().setY(1), cellWorld: (c: { x: number; y: number }, y = 0) => new Vector3(c.x, y, c.y),
      miniature: () => ({ leadTime: () => LEAD, turn: () => {} }), faceToward: async () => {}, startle: vi.fn(), follow: vi.fn(), shake: () => tell('shake'), aim: vi.fn(),
      play: (_: string, clip: string) => { if (clip === 'cast' || clip === 'attack') tell('gesture'); return { impact: new Promise<void>((r) => setTimeout(r, LEAD * 1000)), done: new Promise<void>((r) => setTimeout(r, LEAD * 1000 + 300)) }; },
      fx: new Proxy({ airOf: () => AIR, charge: () => tell('charge'), fly: () => new Promise<void>((r) => setTimeout(r, AIR * 1000)), land: () => { tell('land'); return 1; }, touch: () => tell('touch'), flight: () => AIR, floatText: (_: unknown, text: string) => tell(`says ${text}`) } as Record<string, unknown>, { get: (o, k) => o[k as string] ?? (() => Promise.resolve()) }),
    };
    const tray = { hold: () => setTimeout(() => { asked.push(presenter.waiting()!); presenter.throwDice(); }, hold), roll: (_: unknown, __: number, ___: () => void, when?: (ms: number) => void) => { tell('dice'); when?.(SETTLED); return new Promise<void>((r) => setTimeout(() => { tell('table clear'); r(); }, SETTLED + 200)); } };
    const asked: string[] = [], cues: string[] = [], audio = { play: (n: string) => cues.push(n), cast: (v: { school: string }, part: string) => { cues.push(`${v.school} ${part}`); tell(`sound ${part}`); }, setDungeon: vi.fn(), setMusic: vi.fn() };
    const presenter = new Presenter(new Proxy(board, { get: (o, k) => (o as Record<string, unknown>)[k as string] ?? (() => undefined) }) as unknown as BoardRenderer, tray as unknown as DiceTray, audio as unknown as AudioService, () => ({ reducedMotion: false, animationSpeed: 1 } as unknown as Settings), undefined, (id) => !!hold && id === 'kael');
    const snapshot = createGame({ seed: 1, owners: {} });
    for (const id of ['foe', 'other']) snapshot.units[id] = { ...structuredClone(snapshot.units.kael!), id, side: 'enemy', defId: 'hollow_guard', awake: true };
    ready(snapshot);
    presenter.enqueue({ revision: 0, events: [], snapshot: structuredClone(snapshot) });
    presenter.enqueue({ revision: 1, events: events(snapshot.units) as GameEvent[], snapshot });
    await vi.runAllTimersAsync();
    expect(presenter.busy()).toBe(false);
    return { told, cues, asked, when: (what: string) => told.filter(([w]) => w === what).map(([, t]) => t) };
  };
  const die = [{ die: 'crimson', face: 0 }], blow = (targetId: string, abilityId: string) => ({ type: 'attack', attackerId: 'kael', targetId, abilityId, style: 'magic', killed: false, hpAfter: 2, breakdown: { attackDice: die, defenseDice: die, miss: false, damage: 2, attack: 2, defense: 0, shieldAbsorbed: 0, embers: 0, pierce: 0, range: 3, needRange: 1 } });
  const cast = (abilityId: string, more: object) => ({ type: 'abilityCast', unitId: 'kael', abilityId, style: 'magic', ...more });

  it('over an area: thrown once at the start, and it falls as the first dice clear the table', async () => {
    const { when } = await play(() => [cast('fireball', { cells: [{ x: 4, y: 1 }, { x: 4, y: 2 }] }), blow('foe', 'fireball'), blow('other', 'fireball')]);
    expect(when('dice')[0]).toBeLessThan(100);
    expect(when('land')).toHaveLength(1);
    expect(Math.abs(when('land')[0]! - (SETTLED + 180))).toBeLessThan(60);
    expect(when('gesture')[0]).toBeLessThan(when('land')[0]!);
    expect(when('sound land')).toEqual(when('land'));
  });
  it('at one target: the same', async () => {
    const { when, cues } = await play(() => [cast('arcane_bolt', { targetId: 'foe' }), blow('foe', 'arcane_bolt')]);
    expect(when('land')).toHaveLength(1);
    expect(Math.abs(when('land')[0]! - (SETTLED + 180))).toBeLessThan(60);
    expect(cues).toContain('arcane charge');
    expect(cues).toContain('arcane land');
    expect(cues).not.toContain('magic');
  });
  it('on whoever it heals: the life comes back with the light', async () => {
    const { when, told } = await play(() => [cast('healing_light', { targetId: 'kael' }), { type: 'heal', sourceId: 'kael', targetId: 'kael', amount: 3, hpAfter: 5, dice: die }], (s) => { s.units.kael!.hp = 2; });
    expect(when('land')).toHaveLength(1);
    expect(Math.abs(when('land')[0]! - (SETTLED + 180))).toBeLessThan(60);
    const back = told.find(([w]) => /says .*3/.test(w));
    expect(back, JSON.stringify(told)).toBeDefined();
    expect(back![1]).toBeGreaterThanOrEqual(when('land')[0]!);
    expect(back![1] - when('land')[0]!).toBeLessThan(400);
  });
  it('thrown by hand: nothing of it is seen until then, and from there on it is the same moment', async () => {
    const WAIT = 5000, area = () => [cast('fireball', { cells: [{ x: 4, y: 1 }, { x: 4, y: 2 }] }), blow('foe', 'fireball'), blow('other', 'fireball')];
    const { when, told, asked } = await play(area, undefined, WAIT);
    expect(asked).toEqual(['Kael · ' + tc('ability:fireball')]); // once, whoever stands in it
    expect(told.filter(([, t]) => t < WAIT)).toEqual([]);
    expect(when('dice')[0]! - WAIT).toBeLessThan(100);
    expect(when('land')).toHaveLength(1);
    expect(Math.abs(when('land')[0]! - (WAIT + SETTLED + 180))).toBeLessThan(60);
  });
});

describe('dice in the hand of the player', () => {
  afterEach(()=>{ vi.useRealTimers(); });
  const table = () => {
    vi.useFakeTimers();
    const thrown: string[] = [], held = vi.fn();
    const board = {
      camera: new PerspectiveCamera(), sync: vi.fn(), hasUnit: () => true, ensureUnit: vi.fn(), patchUnit: vi.fn(), unitWorld: () => new Vector3(), cellWorld: () => new Vector3(), muzzleWorld: () => new Vector3(), miniature: () => undefined,
      faceToward: vi.fn(), startle: vi.fn(), hitStop: vi.fn(), shake: vi.fn(), play: () => ({impact: Promise.resolve(), done: Promise.resolve()}),
      fx: {burst: vi.fn(), floatText: vi.fn(), signature: vi.fn(), ring: vi.fn(), flash: vi.fn(), shards: vi.fn(), gather: vi.fn(), flight: () => 0, projectile: async () => {}, airOf: () => undefined, sourceOf: () => undefined, carries: () => false, touch: vi.fn()},
    };
    const tray = {hold: held, roll: async (groups: {rolls: {die: string}[]}[], _: number, __?: unknown, timing?: (ms: number) => void) => { thrown.push(groups[0]!.rolls[0]!.die); timing?.(0); }};
    const audio = {play: vi.fn(), setDungeon: vi.fn(), setMusic: vi.fn()};
    const presenter = new Presenter(board as unknown as BoardRenderer, tray as unknown as DiceTray, audio as unknown as AudioService, () => ({reducedMotion: true} as Settings), undefined, (id) => id === 'kael');
    const snapshot = createGame({seed: 1, owners:{}});
    for (const id of ['foe', 'other']) snapshot.units[id] = {...snapshot.units.kael!, id, side:'enemy', defId:'hollow_guard'};
    presenter.enqueue({revision:0, events:[], snapshot: structuredClone(snapshot)});
    const attack = (attackerId: string, targetId: string, die: string, abilityId = 'sword_strike') => ({type:'attack', attackerId, targetId, abilityId, style:'melee', hpAfter:3, killed:false, downed:false,
      breakdown:{attackDice:[{die,face:0}], defenseDice:[], damage:1, miss:false, embers:0, defense:0, shieldAbsorbed:0}});
    const play = async (...events: unknown[]) => { presenter.enqueue({revision:1, events: events as GameEvent[], snapshot}); await vi.runAllTimersAsync(); };
    const release = async () => { presenter.throwDice(); await vi.runAllTimersAsync(); };
    return {presenter, thrown, held, attack, play, release};
  };

  it('waits for the player before each blow of their hero, and tells nothing meanwhile', async () => {
    const {presenter, thrown, held, attack, play, release} = table(), strike = 'Kael · ' + tc('ability:sword_strike');
    await play(attack('kael', 'foe', 'ivory'), attack('kael', 'foe', 'crimson'));
    expect([presenter.waiting(), presenter.busy(), thrown, presenter.breakdown()]).toEqual([strike, true, [], null]);
    expect(held).toHaveBeenCalledOnce();
    await release();
    expect([presenter.waiting(), thrown, presenter.breakdown()]).toEqual([strike, ['ivory'], null]);
    await release();
    expect([presenter.waiting(), presenter.busy(), thrown]).toEqual([null, false, ['ivory', 'crimson']]);
    expect(presenter.breakdown()).not.toBeNull();
  });
  it('throws those of an enemy by itself', async () => {
    const {presenter, thrown, held, attack, play} = table();
    await play(attack('foe', 'kael', 'ivory'));
    expect([presenter.busy(), thrown]).toEqual([false, ['ivory']]);
    expect(held).not.toHaveBeenCalled();
  });
  it('asks once for an area, whoever stands in it', async () => {
    const {presenter, thrown, attack, play, release} = table();
    await play({type:'abilityCast', unitId:'kael', abilityId:'sweeping_blow', style:'melee', cells:[{x:1,y:1}]}, attack('kael', 'foe', 'ivory', 'sweeping_blow'), attack('kael', 'other', 'crimson', 'sweeping_blow'));
    expect([!!presenter.waiting(), thrown]).toEqual([true, []]);
    await release();
    expect([presenter.busy(), thrown]).toEqual([false, ['ivory', 'crimson']]);
  });
  it('asks for a test, a cure and standing up', async () => {
    const {presenter, thrown, play, release} = table(), dice = (die: string) => [{die, face:0}];
    await play({type:'test', unitId:'kael', attribute:'will', dice:dice('steel'), shields:1, limit:2, passed:true}, {type:'heal', sourceId:'kael', targetId:'kael', amount:1, hpAfter:3, dice:dice('amber')},
      {type:'heal', sourceId:'foe', targetId:'foe', amount:1, hpAfter:3, dice:dice('ash')}, {type:'revived', unitId:'sylra', byId:'kael', hpAfter:2, dice:dice('crimson')});
    expect(thrown).toEqual([]);
    await release();
    expect(thrown).toEqual(['steel']);
    await release();
    expect(thrown).toEqual(['steel', 'amber', 'ash']);
    await release();
    expect([presenter.busy(), thrown]).toEqual([false, ['steel', 'amber', 'ash', 'crimson']]);
  });
});

describe('cinematic camera', () => {
  afterEach(()=>{ vi.useRealTimers(); });
  it.each([[true,false,1],[false,false,0],[true,true,0]] as const)(
    'restores the camera after an enabled intro (cinematics %s, reduced motion %s)',
    async (cinematicCamera,reducedMotion,calls) => {
      vi.useFakeTimers();
      const restore = vi.fn();
      const board = {
        sync: vi.fn(), focusOn: vi.fn(), saveCamera: () => restore,
        hasUnit: () => true, ensureUnit: vi.fn(), unitWorld: () => new Vector3(),
        play: () => ({done: Promise.resolve()}), shake: vi.fn(),
        fx: {burst: vi.fn(), signature: vi.fn()},
      };
      const audio = {play: vi.fn(), setDungeon: vi.fn(), setMusic: vi.fn()};
      const presenter = new Presenter(board as unknown as BoardRenderer, {} as DiceTray,
        audio as unknown as AudioService, () => ({cinematicCamera,reducedMotion} as Settings));
      const snapshot = createGame({seed: 1, owners:{}});
      snapshot.units.boss = {...snapshot.units.kael, id:'boss', side:'enemy', defId:'varkhul'};
      presenter.enqueue({revision:0, events:[], snapshot});
      presenter.enqueue({revision:1, events:[{type:'bossIntro',unitId:'boss'}],snapshot});
      await vi.runAllTimersAsync();
      expect(board.fx.signature).toHaveBeenCalledOnce();
      expect(board.focusOn).toHaveBeenCalledTimes(calls);
      expect(restore).toHaveBeenCalledTimes(calls);
      expect(presenter.busy()).toBe(false);
    });
});
