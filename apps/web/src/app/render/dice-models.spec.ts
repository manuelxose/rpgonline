import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { REFERENCE_DICE, REFERENCE_DIE_TYPES } from '@aoth/game-core';
import { splitBySide } from './dice-models';
import { FACE_NORMALS, sideOf } from './dice-orient';

interface ManifestFace { id: string; index: number; side: number; normal: number[]; node: string; symbols: Record<string, number> }
interface Gltf { nodes: { name?: string; mesh?: number; children?: number[]; translation?: number[]; scale?: number[] }[]; images: { mimeType: string }[]; materials: Record<string, unknown>[]; accessors: { count: number }[]; meshes: { primitives: { indices: number }[] }[] }
const dir = 'public/assets/models/dice';
const manifest = JSON.parse(readFileSync(`${dir}/manifest.json`, 'utf8')) as { layout: string; dice: Record<string, { glb: string; node: string; faces: ManifestFace[] }> };
const gltf = (file: string): Gltf => { const b = readFileSync(`${dir}/${file}`); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as Gltf; };

describe('modelled dice', () => {
  it('the manifest covers the 42 faces of the catalogue, symbol by symbol and side by side', () => {
    expect(manifest.layout).toBe('original_provisional_layout');
    expect(Object.keys(manifest.dice).sort()).toEqual([...REFERENCE_DIE_TYPES].sort());
    const ids = new Set<string>();
    for (const d of REFERENCE_DIE_TYPES) manifest.dice[d]!.faces.forEach((f, i) => {
      expect({ id: f.id, index: f.index, symbols: f.symbols }).toEqual({ id: REFERENCE_DICE[d].faces[i]!.id, index: i, symbols: REFERENCE_DICE[d].faces[i]!.symbols });
      expect(f.side).toBe(sideOf(d, i));
      expect(f.normal).toEqual(FACE_NORMALS[f.side]!.toArray().map((x) => x + 0));
      ids.add(f.id);
    });
    expect(ids.size).toBe(42);
  });

  it.each(REFERENCE_DIE_TYPES)('%s.glb marks each face on its side and is light enough for the table', (d) => {
    const g = gltf(manifest.dice[d]!.glb), die = g.nodes.find((n) => n.name === `die_${d}`)!;
    expect(die).toBeDefined();
    for (const f of manifest.dice[d]!.faces) {
      const mark = g.nodes.find((n) => n.name === f.node);
      expect(mark, f.id).toBeDefined();
      expect(new THREE.Vector3(...(mark!.translation as [number, number, number])).normalize().dot(FACE_NORMALS[f.side]!)).toBeGreaterThan(0.999);
    }
    expect(g.images.every((i) => i.mimeType === 'image/ktx2')).toBe(true);
    for (const map of ['normalTexture', 'occlusionTexture', 'pbrMetallicRoughness']) expect(g.materials[0]).toHaveProperty(map);
    expect(g.accessors[g.meshes[0]!.primitives[0]!.indices]!.count / 3).toBeLessThanOrEqual(1000);
  });

  it('groups the triangles of a quantized die by the side they lie on', () => {
    const box = new THREE.BoxGeometry(2, 2, 2, 3, 3, 3), pos = box.getAttribute('position');
    box.setAttribute('position', new THREE.BufferAttribute(Int16Array.from(pos.array, (x) => Math.round(x * 32767)), 3, true));
    const mesh = new THREE.Mesh(box);
    mesh.scale.setScalar(0.3); // what meshopt leaves on the node
    const g = splitBySide(mesh), p = g.getAttribute('position');
    expect(g.groups.map((x) => x.materialIndex)).toEqual([0, 1, 2, 3, 4, 5]);
    for (const { start, count, materialIndex } of g.groups) {
      expect(count).toBe(54);
      for (let i = start; i < start + count; i++) expect(new THREE.Vector3().fromBufferAttribute(p, g.index!.getX(i)).dot(FACE_NORMALS[materialIndex!]!)).toBeCloseTo(0.3, 3);
    }
  });
});
