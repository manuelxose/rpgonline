// The registry against the rules and against the exported files: no card without its movement, no weapon without its piece.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ABILITIES, CLASSES, HEROES, ITEMS, ROSTER, ROWS, artOf, createGame, illustrationOf, weaponCardId } from '@aoth/game-core';
import { BASIC, CASTS, CLIP_STANCE, HELD, LOOKS, clipFor, lookOf, missingClips, stanceOf, turnsOf } from './archetypes';
import { CLIPS } from './clips';
import { magicCards } from '../spells/book';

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
      if (ABILITIES[a]!.kind === 'passive') continue; // always on: nobody plays it
      expect(CASTS[a], `${h}: ${a}`).toBeTruthy();
      const clip = clipFor(h, own(h), 'cast', a);
      expect(CLIPS[clip], `${h}: ${a} → ${clip}`).toBeTruthy();
      expect(CLIP_STANCE[clip] ?? own(h), `${h}: ${a}`).toBe(own(h));
    }
  });
  it('every card a specialization can teach has its movement, and every card and its gear a picture on disk', () => {
    for (const c of Object.values(CLASSES)) {
      for (const a of [c.basic, ...c.deck.map((d) => d.ability)]) {
        if (ABILITIES[a]!.kind !== 'passive') expect(CASTS[a], `${c.id}: ${a}`).toBeTruthy();
        expect(existsSync(new URL(`../../../../public/assets/illustrations/${illustrationOf(a)}.webp`, import.meta.url)), a).toBe(true);
      }
      for (const i of c.gear) expect(existsSync(new URL(`../../../../public/assets/illustrations/${illustrationOf(i)}.webp`, import.meta.url)), i).toBe(true);
    }
  });
  it('a card marked as painted shows its own picture, and a relic one for each face', () => {
    const painted = Object.keys(ITEMS).filter((i) => artOf(i) === 'ART_READY');
    expect(painted.length).toBeGreaterThan(0);
    for (const i of painted) {
      expect(illustrationOf(i), i).toBe(i);
      for (const f of ITEMS[i]!.relic ? [i, `${i}.hollow`] : [i]) expect(existsSync(new URL(`../../../../public/assets/illustrations/${f}.webp`, import.meta.url)), f).toBe(true);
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
  it('a spell keeps a gesture of its own whatever weapon is in hand', () => {
    const bare = new Set(['point', ...Object.values(BASIC)]), lost: string[] = [];
    for (const id of magicCards()) {
      const c = CASTS[id]; if (!c || id.startsWith('w_') || [c.clip].flat().some((x) => bare.has(x))) continue;
      for (const stance of Object.keys(BASIC) as (keyof typeof BASIC)[]) for (const h of ROSTER) if (bare.has(clipFor(h, stance, 'cast', id))) { lost.push(`${id} ${stance}`); break; }
    }
    expect(lost).toEqual([]);
  });
  it('every blow given by hand says how far it reaches, or the step that brings it to the target would be missing', () => {
    for (const s of ['guard', 'axe', 'dagger', 'mace', 'hammer', 'crook', 'hatchet', 'spear'] as const) for (const clip of turnsOf(BASIC[s])) expect(CLIPS[clip]!.reach, `${s}: ${clip}`).toBeTruthy();
  });
  it('every weapon, shield and focus of the market is held as itself, and each weapon plays its own card', () => {
    for (const r of ROWS.filter((x) => x.slot === 'weapon' || x.slot === 'offhand')) {
      expect(HELD[r.id]?.piece, r.id).toBe(r.id);
      if (!r.attack) continue;
      const id = weaponCardId(r.id), look = lookOf(id, r.id)!, clip = clipFor('kael', stanceOf(r.id), 'melee', id);
      expect(CLIP_STANCE[clip] ?? stanceOf(r.id), r.id).toBe(stanceOf(r.id));
      expect(look.sfx, r.id).toBeTruthy();
      expect(!!look.proj, `${r.id} throws something only when it strikes from afar`).toBe(r.attack.style !== 'melee');
    }
  });
  it('a plain shot or blow sounds like the weapon in hand, and a spell keeps its own voice', () => {
    expect(lookOf('precise_shot', 'gate_crossbow')).toMatchObject({ sfx: 'quarrel', proj: 'quarrel' });
    expect(lookOf('precise_shot', 'forest_bow')).toBe(CASTS['precise_shot']);
    expect(lookOf('sword_strike', 'tether_flail')!.sfx).toBe('chain');
    expect(lookOf('fireball', 'dusk_wand')).toBe(CASTS['fireball']);
  });
  it('every class weapon has its sculpted piece and every hero a figure', () => {
    const pieces = new Set(glb('gear/class-gear.glb').nodes.map((n) => n.name));
    for (const [id, h] of Object.entries(HELD)) { expect(ITEMS[id], id).toBeTruthy(); if (h.piece) expect(pieces.has(h.piece), h.piece).toBe(true); }
    for (const h of ROSTER) expect(glb(`characters/${LOOKS[h].stand ?? h}.glb`).nodes.some((n) => n.name === 'WeaponR'), h).toBe(true);
  });
});
