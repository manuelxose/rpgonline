import {afterEach, describe, expect, it, vi} from 'vitest';
import {createGame, type AttackBreakdown, type GameEvent} from '@aoth/game-core';
import {Vector3} from 'three';
import {Presenter, noHarmKey} from './presenter';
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
