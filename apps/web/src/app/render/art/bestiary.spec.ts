import { readFileSync } from 'node:fs';
import { ENEMIES } from '@aoth/game-core';
import { describe, expect, it } from 'vitest';
import { ALL_BEASTS, EXPANSION } from './bestiary';

const BEASTS = Object.entries(ALL_BEASTS);
const FIGURES = BEASTS.flatMap(([id, b]) => (b.captain ? [id, `${id}_captain`] : [id]));
const asset = (path: string) => readFileSync(new URL(`../../../../public/${path}`, import.meta.url));

describe('bestiary', () => {
  it.each(BEASTS)('%s covers on the board the block its sheet promises', (id, b) => {
    const def = ENEMIES[id]!;
    expect([...(def.size ?? [1, def.large ? 2 : 1])]).toEqual([...b.cells]);
  });

  it.each(FIGURES)('%s has a model the game can animate, and a portrait', (id) => {
    const bin = asset(`assets/models/characters/${id}.glb`);
    const g = JSON.parse(bin.subarray(20, 20 + bin.readUInt32LE(12)).toString());
    const nodes = g.nodes.map((n: { name: string }) => n.name), clips = g.animations.map((a: { name: string }) => a.name);
    expect(nodes).toEqual(expect.arrayContaining(['WeaponL', 'WeaponR', 'Head', 'Chest']));
    for (const clip of ['idle', 'walk', 'run', 'melee', 'heavy', 'critical', 'ranged', 'cast', 'hit', 'death']) expect(clips.some((c: string) => c === clip || c.startsWith(`${clip}_`)), clip).toBe(true);
    expect(g.materials.every((m: { normalTexture?: unknown; pbrMetallicRoughness?: { baseColorTexture?: unknown; metallicRoughnessTexture?: unknown } }) => m.normalTexture && m.pbrMetallicRoughness?.baseColorTexture && m.pbrMetallicRoughness.metallicRoughnessTexture)).toBe(true);
    expect(asset(`art/unit-${id.replace(/_captain$/, '')}.webp`).length).toBeGreaterThan(4000);
  });

  it('answers every reference of the inventory from 04 to 29; Morvane and the cultist keep the figures of the Root Bridge', () => {
    const refs = new Set<string>(BEASTS.map(([, b]) => b.ref));
    expect(Array.from({ length: 26 }, (_, i) => `REF-${String(i + 4).padStart(2, '0')}`).filter((r) => !refs.has(r))).toEqual(['REF-06', 'REF-25']);
    expect(Object.values(EXPANSION).map((b) => b.ref)).toEqual([...Array.from({ length: 40 }, (_, i) => `MON-${String(i + 1).padStart(3, '0')}`), ...Array.from({ length: 7 }, (_, i) => `BOSS-00${i + 1}`)]);
  });
});
