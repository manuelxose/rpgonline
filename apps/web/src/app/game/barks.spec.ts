import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UNIT_DEFS } from '@aoth/game-core';
import { Barks } from './barks';
import type { Settings } from '../core/settings';

const lines = { kael: { attack: [['uno', 'one'], ['dos', 'two']], down: [['cae', 'falls']] }, varkhul: { spot: [['rey', 'king']] }, ashen_cultist: { attack: [['¡Varkhul te reclama!', 'Varkhul claims you!'], ['arde', 'burn']] } };
const make = async (lang = 'es') => {
  const b = new Barks(() => ({ lang, voice: 0 }) as Settings, async (f) => (f === 'lines.json' ? lines : {}));
  await Promise.resolve(); await Promise.resolve();
  return b;
};

describe('barks', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('one at a time, big moments cut in, and a line does not repeat', async () => {
    const b = await make();
    b.say('kael', 'attack');
    const first = b.speech()!.text;
    b.say('kael', 'attack');
    expect(b.speech()!.text).toBe(first);
    b.say('kael', 'down', 'must', 'Mauler'); // the name its mission gives a figure signs what it says
    expect(b.speech()).toEqual({ who: 'Mauler', text: 'cae' });
    vi.advanceTimersByTime(20_000);
    expect(b.speech()).toBeNull();
    b.say('kael', 'attack');
    expect(b.speech()!.text).not.toBe(first);
  });

  it('whoever wears another figure does not tell its story', async () => {
    const b = await make();
    b.say('varkhul', 'spot', 'must', 'Sir Alric Farrow');
    expect(b.speech()).toBeNull();
    for (let i = 0; i < 20; i++) { b.say('ashen_cultist', 'attack', 'must', 'Flesh Moulder'); expect(b.speech()).toEqual({ who: 'Flesh Moulder', text: 'arde' }); }
    b.say('varkhul', 'spot', 'must');
    expect(b.speech()!.text).toBe('rey');
  });

  it('speaks the language of the game and stays silent without lines', async () => {
    const b = await make('en');
    b.say('barghest', 'attack', 'must');
    expect(b.speech()).toBeNull();
    b.say('kael', 'down', 'must');
    expect(b.speech()!.text).toBe('falls');
  });

  it('whoever speaks has a line for every situation, in both languages', () => {
    const all = JSON.parse(readFileSync('public/assets/voice/lines.json', 'utf-8')) as Record<string, Record<string, string[][]>>;
    expect(Object.keys(all).filter((k) => !UNIT_DEFS[k])).toEqual([]);
    for (const h of ['sylra', 'eldric', 'maelis', 'silvia']) expect(Object.keys(all[h]!).sort()).toEqual(Object.keys(all['kael']!).sort());
    for (const who of Object.values(all)) for (const o of Object.values(who)) for (const l of o) expect(l.filter(Boolean)).toHaveLength(2);
  });
});
