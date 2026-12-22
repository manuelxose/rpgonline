// The registry against the rules and against the exported files: no card without its movement, no weapon without its piece.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ABILITIES, HEROES, ITEMS, ROSTER, createGame } from '@aoth/game-core';
import { BASIC, CASTS, CLIP_STANCE, HELD, LOOKS, clipFor, missingClips, stanceOf } from './archetypes';
import { CLIPS } from './clips';

const glb = (path: string) => {
  const b = readFileSync(new URL(`../../../../public/assets/models/${path}`, import.meta.url));
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as { nodes: { name?: string }[]; animations?: { name: string }[] };
};
const own = (h: (typeof ROSTER)[number]) => stanceOf(createGame({ seed: 1, heroes: [h], owners: {} }).units[h]!.equipment.weapon);

describe('hero registry', () => {
  it('every clip it names exists, in the manifest and in the exported library', () => {
    expect(missingClips()).toEqual([]);
    const names = new Set(glb('characters/hero-clips.glb').animations!.map((a) => a.name));
    expect(Object.keys(CLIPS).filter((c) => !names.has(c))).toEqual([]);
  });
  it('every card of every hero has its own entry and a clip for the weapon in hand', () => {
    for (const h of ROSTER) for (const a of HEROES[h].abilities) {
      expect(ABILITIES[a], a).toBeTruthy();
      expect(CASTS[a], `${h}: ${a}`).toBeTruthy();
      const clip = clipFor(h, own(h), 'cast', a);
      expect(CLIPS[clip], `${h}: ${a} → ${clip}`).toBeTruthy();
      expect(CLIP_STANCE[clip] ?? own(h), `${h}: ${a}`).toBe(own(h));
    }
  });
  it('no two weapon families share an attack, whatever card is played with whatever weapon', () => {
    expect(new Set(Object.values(BASIC)).size).toBe(Object.keys(BASIC).length);
    for (const h of ROSTER) for (const s of Object.keys(BASIC) as (keyof typeof BASIC)[]) for (const a of Object.keys(CASTS)) {
      const clip = clipFor(h, s, 'cast', a);
      expect(CLIPS[clip], `${s}: ${a}`).toBeTruthy();
      expect(CLIP_STANCE[clip] ?? s, `${s}: ${a}`).toBe(s);
    }
  });
  it('every class weapon has its sculpted piece and every hero a figure', () => {
    const pieces = new Set(glb('gear/class-gear.glb').nodes.map((n) => n.name));
    for (const [id, h] of Object.entries(HELD)) { expect(ITEMS[id], id).toBeTruthy(); if (h.piece) expect(pieces.has(h.piece), h.piece).toBe(true); }
    for (const h of ROSTER) expect(glb(`characters/${LOOKS[h].stand ?? h}.glb`).nodes.some((n) => n.name === 'WeaponR'), h).toBe(true);
  });
});
