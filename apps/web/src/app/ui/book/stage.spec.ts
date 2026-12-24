import { describe, expect, it } from 'vitest';
import { ASHES_BOOK as book, HERO_IDS, ROSTER, type Beat } from '@aoth/game-core';
import { FOLEY, THEMES } from '../../core/foley';
import { PLACES } from './town-plan';
import { handOf, stageOf } from './stage';

const scenes = Object.entries(book.scenes), told = scenes.flatMap(([, s]) => [...s.beats, ...(s.choices ?? []).flatMap((c) => c.outcome ?? [])]);
const on = (...beats: Partial<Beat>[]) => { const s = stageOf(beats.map((b) => ({ text: '', ...b }))); return `${s.seats.map((x) => x.side + ':' + x.who).sort().join(' ')} | ${s.speaker ?? ''}`; };

describe('a conversation on the page', () => {
  it('keeps the speaker and whoever listens, one on each side', () => {
    expect(on({ who: 'bastian', pos: 'D' }, { who: 'noa', pos: 'I' })).toBe('D:bastian I:noa | noa');
    expect(on({ who: 'bastian', pos: 'D' }, { who: 'noa', pos: 'I' }, { who: 'kael', pos: 'I' })).toBe('D:bastian I:kael | kael');
    expect(on({ who: 'kael', pos: 'I' }, { who: 'kael', pos: 'D' })).toBe('D:kael | kael'); // crosses the page, never twice on it
    expect(on({ who: 'noa', pos: 'I' }, { who: 'tiso', pos: 'C' })).toBe('C:tiso | tiso');
    expect(on({ who: 'tiso', pos: 'C' }, { who: 'noa', pos: 'I' })).toBe('I:noa | noa');
  });
  it('seats the voices of books without positions opposite each other', () => {
    expect(on({ who: 'kael' }, { who: 'sylra' }, { who: 'kael' })).toBe('D:sylra I:kael | kael');
  });
  it('gives the Hollow no portrait, and the narrator no speaker', () => {
    expect(on({ who: 'kael', pos: 'I' }, { who: 'hueco' })).toBe('I:kael | hueco');
    expect(on({ who: 'kael', pos: 'I' }, {})).toBe('I:kael | ');
  });
  it('writes the words the Hollow repeats as their owner wrote them', () => {
    const hollow = told.filter((b) => b.who === 'hueco');
    expect(hollow.filter((b) => !b.echo).map((b) => b.text)).toEqual(['¿Hay alguien?']); // nobody of the cast
    for (const b of hollow.filter((x) => x.echo)) expect(handOf(b), b.id).toBe(handOf(told.find((x) => x.who === b.echo && x.text === b.text)!));
    for (const h of [...HERO_IDS, ...ROSTER]) expect(handOf({ who: 'hueco', text: '', echo: h }), h).not.toBe('nobody');
  });
});

describe('what the pages ask for exists', () => {
  it('every effect and theme can be played', () => {
    expect(scenes.flatMap(([, s]) => (s.shots ?? []).flatMap((x) => x.cues ?? [])).filter((c) => !FOLEY[c])).toEqual([]);
    expect(scenes.flatMap(([, s]) => s.music ?? []).filter((m) => !THEMES[m])).toEqual([]);
  });
  it('the plan of Brasal has every place that can be chosen on it', () => {
    for (const [id, s] of scenes) if (s.plan) for (const c of s.choices ?? []) expect(PLACES[c.id], `${id}.${c.id}`).toBeTruthy();
  });
});
