import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ASHES_BOOK as book, ASHES_NARRATION, beatsAt, cueFor, narrationHash, narrationScript, sceneOf, type NarrationCue, type NarrationManifest } from './index';

const script = narrationScript(book, ASHES_NARRATION);
const manifest: NarrationManifest = JSON.parse(readFileSync(new URL('../../../apps/web/public/assets/narration/ashes/es/manifest.json', import.meta.url), 'utf8'));

describe('narration', () => {
  it('scripts every scene, incident and decision outcome once', () => {
    const ids = script.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    // Chapter I is recorded line by line: not every party hears them all
    for (const [id, s] of Object.entries(book.scenes)) expect(ids).toEqual(expect.arrayContaining(s.beats[0]!.id ? s.beats.map((b) => b.id) : [id]));
    expect(ids.some((id) => id.startsWith('incident:'))).toBe(true);
    expect(ids.some((id) => id.includes('#'))).toBe(true);
    for (const l of script) expect(l.beats.length).toBeGreaterThan(0);
  });

  it('directs the prologue as the campaign introduction and derives the rest', () => {
    const d = Object.fromEntries(script.map((l) => [l.id, l.direction]));
    expect(d.prologue).toMatchObject({ kind: 'campaign-intro', trigger: 'enter', music: 'prologue' });
    expect(d.act1.kind).toBe('chapter-opening');
    expect(d.crypt_won.kind).toBe('victory');
    expect(d.ending_heroes.kind).toBe('epilogue');
    expect(script.find((l) => l.id.startsWith('incident:'))!.direction.kind).toBe('incident');
  });

  it('ignores a recording whose text changed, so the page never reads one thing and says another', () => {
    const beats = [{ text: 'Uno.' }, { text: 'Dos.' }];
    const cue = { id: 'x', hash: narrationHash(beats), beats: [[0.4, 1], [1.5, 2]] } as NarrationCue;
    const m = { book: 'b', lang: 'es', cues: { x: cue } } as NarrationManifest;
    expect(cueFor(m, 'x', beats)).toBe(cue);
    expect(cueFor(m, 'x', [{ text: 'Uno.' }, { text: 'Tres.' }])).toBeNull();
    expect(cueFor(m, 'y', beats)).toBeNull();
    expect(cueFor(null, 'x', beats)).toBeNull();
    expect([0, 1.2, 1.5, 9].map((t) => beatsAt(cue, t))).toEqual([1, 1, 2, 2]);
  });

  it('every recorded cue still matches the book and carries its subtitle marks in order', () => {
    expect(Object.keys(manifest.cues)).toEqual(expect.arrayContaining(['prologue', 'prologue_bells']));
    for (const c of Object.values(manifest.cues)) {
      expect(cueFor(manifest, c.id, sceneOf(book, c.id).beats), c.id).toBe(c);
      expect(['temporary', 'final']).toContain(c.status);
      c.beats.forEach(([a, b], i) => { expect(b).toBeGreaterThan(a); if (i) expect(a).toBeGreaterThan(c.beats[i - 1][1]); });
      expect(c.beats.at(-1)![1]).toBeLessThanOrEqual(c.duration);
    }
  });
});
