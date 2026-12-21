import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { getMap } from '@aoth/game-core';
import { hasIsletProp, ruinOccluder } from './islet-props';
import { findOutflows } from './outflows';
import { paintedPaving, terrainShape } from './terrain';
import { spligFigure } from './splig';

it('cuts away only walls between the camera and the fight in Rellegar', () => {
  const blocks = ruinOccluder(14, .5, 2);
  const boss = new THREE.Vector3(13.5, 1.1, 4.5);
  expect(blocks(new THREE.Vector3(19, 5, .5), boss)).toBe(true);
  expect(blocks(new THREE.Vector3(13.5, 6, 10), boss)).toBe(false);
  expect(blocks(new THREE.Vector3(15, 2, 4.5), boss)).toBe(false);
});

it('keeps Splig facing the camera through combat turns and removes the counter on defeat', () => {
  const camera = new THREE.PerspectiveCamera();
  const texture = new THREE.Texture();
  const loader = vi.spyOn(THREE.TextureLoader.prototype, 'load').mockReturnValue(texture);
  const disposed = vi.spyOn(texture, 'dispose');
  const mini = spligFigure(camera);
  try {
    const counter = mini.root.getObjectByName('splig-counter')!;
    const face = counter.getObjectByName('splig-portrait')!;
    mini.root.rotation.y = Math.PI;
    camera.rotation.set(-.7, 1.2, 0, 'YXZ');
    mini.update(0, 0);
    expect(face.getWorldDirection(new THREE.Vector3()).dot(camera.getWorldDirection(new THREE.Vector3()))).toBeCloseTo(-1);
    mini.setDead();
    expect(counter.visible).toBe(false);
  } finally {
    mini.dispose();
    loader.mockRestore();
  }
  expect(disposed).toHaveBeenCalledOnce();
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

it('drains the pools through one spillway on the west bank', () => {
  expect(findOutflows(getMap('rellegar_rest')).map(f => f.side)).toEqual(['W']);
});
