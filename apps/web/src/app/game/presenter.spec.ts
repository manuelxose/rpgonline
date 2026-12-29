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

describe('dice in the hand of the player', () => {
  afterEach(()=>{ vi.useRealTimers(); });
  const table = () => {
    vi.useFakeTimers();
    const thrown: string[] = [], held = vi.fn();
    const board = {
      camera: new PerspectiveCamera(), sync: vi.fn(), hasUnit: () => true, ensureUnit: vi.fn(), patchUnit: vi.fn(), unitWorld: () => new Vector3(), cellWorld: () => new Vector3(), muzzleWorld: () => new Vector3(), miniature: () => undefined,
      faceToward: vi.fn(), startle: vi.fn(), hitStop: vi.fn(), shake: vi.fn(), play: () => ({impact: Promise.resolve(), done: Promise.resolve()}),
      fx: {burst: vi.fn(), floatText: vi.fn(), signature: vi.fn(), ring: vi.fn(), flash: vi.fn(), shards: vi.fn(), gather: vi.fn(), flight: () => 0, projectile: async () => {}},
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
