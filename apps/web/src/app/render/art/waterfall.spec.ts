import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { GameMap, getMap, type MapDef } from '@aoth/game-core';
import { buildWaterfalls, fallPaths, riverSource } from './waterfall';

// the spray's sprite is drawn on a canvas, which node has not
vi.mock('./textures', async (load) => ({ ...(await load<typeof import('./textures')>()), softSprite: () => new THREE.Texture() }));

const tiny = (rows: string[], elevation: string[]) => new GameMap({ id: 't', name: 't', rows, elevation, areas: [], startArea: '', heroSpawns: [], enemies: [], reinforcementSpawns: [], loot: {}, decor: [], objectives: [], keyArea: '', bossArea: '' } as MapDef);

it('the Raven Pass river comes in from the north, from above', () => {
  expect(riverSource(getMap('raven_pass'))).toMatchObject({ edge: 'N', x: 18, width: 4 });
});

it('a fall arcs over a ledge from the higher water behind it, and roars louder close by', () => {
  // upper water at level 6 on rows 0-1, a dry ledge on row 2, the fall lands on row 3, the pool runs on south
  const m = tiny(['&ww&', '&ww&', '&..&', '&||&', '&ww&', '&ww&'], ['1661', '1661', '1111', '1001', '1001', '1001']);
  expect([...fallPaths(m)].sort((a, b) => a - b)).toEqual([5, 6, 9, 10, 13, 14]); // source, ledge and landing: no terrain piece goes there
  const f = buildWaterfalls(m, 'low');
  const sheets = f.group.children.filter((c) => (c as THREE.Mesh).isMesh && (c as THREE.Mesh).material instanceof THREE.ShaderMaterial);
  expect(sheets.length).toBeGreaterThanOrEqual(3); // back and front layers, the foam field
  const box = new THREE.Box3().setFromObject(sheets[1]!);
  expect(box.min.z).toBeLessThan(2.1); // starts at the lip, over the upper water
  expect(box.max.z).toBeGreaterThan(3.3); // lands beyond the ledge
  expect(box.max.y - box.min.y).toBeGreaterThan(2.5); // three levels' drop and a little tongue
  expect(f.roarAt(new THREE.Vector3(2, 0, 4), 15).level).toBeGreaterThan(f.roarAt(new THREE.Vector3(30, 0, 30), 15).level);
  expect(f.roarAt(new THREE.Vector3(-4, 0, 3), 15, 0).pan).toBeGreaterThan(0); // seen from the south, a fall to the east is on the right
  expect(f.roarAt(new THREE.Vector3(-4, 0, 3), 15, Math.PI).pan).toBeLessThan(0);
  f.dispose();
});
