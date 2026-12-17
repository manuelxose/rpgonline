import {afterEach, describe, expect, it, vi} from 'vitest';
import {createGame} from '@aoth/game-core';
import {Vector3} from 'three';
import {Presenter} from './presenter';
import type {AudioService} from '../core/audio';
import type {Settings} from '../core/settings';
import type {BoardRenderer} from '../render/board';
import type {DiceTray} from '../render/dice-tray';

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
