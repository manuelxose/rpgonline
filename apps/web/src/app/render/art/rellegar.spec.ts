import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { getMap } from '@aoth/game-core';
import { PROPS, hasIsletProp, ruinOccluder } from './islet-props';
import { KIT as MASONRY } from './kit-props';
import { findOutflows } from './outflows';
import { KIT as SIEGE } from './siege';
import { paintedPaving, terrainShape } from './terrain';

it('cuts away only walls between the camera and the fight in Rellegar', () => {
  const blocks = ruinOccluder(14, .5, 2);
  const boss = new THREE.Vector3(13.5, 1.1, 4.5);
  expect(blocks(new THREE.Vector3(19, 2.5, .5), boss)).toBe(true);
  expect(blocks(new THREE.Vector3(19, 5, .5), boss)).toBe(false); // over the low wall
  expect(blocks(new THREE.Vector3(13.5, 6, 10), boss)).toBe(false);
  expect(blocks(new THREE.Vector3(15, 2, 4.5), boss)).toBe(false);
});

it('ships Splig with the full foe animation set and a skinned right-hand mace', () => {
  function model(kind: string) {
    const bytes = readFileSync(new URL(`../../../../public/assets/models/characters/${kind}.glb`, import.meta.url));
    return JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  }
  const name = (entry: {name: string}) => entry.name;
  const splig = model('splig');
  expect(splig.animations.map(name).sort()).toEqual(model('hollow_guard').animations.map(name).sort());
  expect(splig.skins[0].joints.map((i: number) => splig.nodes[i].name))
    .toEqual(expect.arrayContaining(['Head', 'Chest', 'WeaponL', 'WeaponR']));
  expect(splig.materials.map(name)).toContain('Black steel');
  expect(splig.meshes[0].primitives[0].attributes).toMatchObject({
    JOINTS_0: expect.any(Number), WEIGHTS_0: expect.any(Number), TEXCOORD_0: expect.any(Number),
  });
});

it.each(['rellegar_rest', 'raven_pass'])('keeps the old camp aligned on %s', id => {
  const map = getMap(id);
  const [dx, dy] = id === 'raven_pass' ? [27, 35] as const : [0, 0] as const;
  const cell = (x: number, y: number) => (y + dy) * map.width + x + dx;
  const paving = paintedPaving(map, terrainShape(map));
  expect(paving).toContain(cell(5, 14));
  expect(paving).not.toContain(cell(6, 14)); // stepping stone
  expect(paving).toContain(cell(13, 5));
  expect(paving).not.toContain(cell(14, 14)); // eastern track
  for (const [x, y] of [[6, 24], [7, 24], [6, 25], [7, 25], [14, 23]] as const) {
    expect(map.terrainAt(x + dx, y + dy).kind).toBe('obstacle');
    expect(hasIsletProp(map, x + dx, y + dy)).toBe(true);
  }
  expect(hasIsletProp(map, 8 + dx, 24 + dy)).toBe(false);
});

it('ships every set piece of the islets', () => {
  for (const { model } of Object.values(PROPS).flat())
    expect(existsSync(new URL(`../../../../public/assets/models/environment/${model}.glb`, import.meta.url)), model).toBe(true);
});

it('drains the pools through one spillway on the west bank', () => {
  expect(findOutflows(getMap('rellegar_rest')).map(f => f.side)).toEqual(['W']);
});

it('gives no two kits a piece of the same name: the siege would be drawn in place of the other', () => {
  expect(Object.keys(MASONRY).filter((kind) => kind in SIEGE)).toEqual([]);
});
