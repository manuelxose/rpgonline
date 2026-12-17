// Shared materials library (cached; one instance per material for the whole app).
import * as THREE from 'three';
import { metalTextures, runeCircleTexture, stoneFloorTextures, wallTextures, waterNormal, woodTextures } from './textures';

const cache = new Map<string, THREE.Material>();
function m<T extends THREE.Material>(key: string, make: () => T): T {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as T;
}

export const getFloorMaterial = () => m('floor', () => {
  const t = stoneFloorTextures('dry');
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 1 });
});
export const getWaterFloorMaterial = () => m('floor-wet', () => {
  const t = stoneFloorTextures('wet');
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1 });
});
export const getWallMaterial = () => m('wall', () => {
  const t = wallTextures();
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: 0.92, normalScale: new THREE.Vector2(1.2, 1.2) });
});
export const getWallCapMaterial = () => m('wallcap', () => new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 0.95 }));
export const getBoardEdgeMaterial = () => m('board-edge', () => {
  const t = woodTextures('dark');
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: 0.7, color: 0xb59a82 });
});
export const getTableMaterial = () => m('table', () => {
  const t = woodTextures('dark');
  const map = t.map.clone(); map.repeat.set(6, 6); map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.85, color: 0x5a4a3e });
});
export const getStoneMaterial = (tint = 0x8a8278) => m(`stone-${tint}`, () => {
  const t = wallTextures();
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, color: tint, roughness: 0.95 });
});
export const getPlainStone = (tint = 0x7c756c) => m(`pstone-${tint}`, () => {
  const t = stoneFloorTextures('dry');
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, color: tint, roughness: 0.95 });
});
export const getWoodMaterial = (tone: 'dark' | 'warm' = 'dark') => m(`wood-${tone}`, () => {
  const t = woodTextures(tone);
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: 0.75 });
});
export const getBrassMaterial = () => m('brass', () => {
  const t = metalTextures('brass');
  return new THREE.MeshStandardMaterial({ map: t.map, roughnessMap: t.roughnessMap, metalness: 0.75, roughness: 0.5, color: 0xd8b878 });
});
export const getIronMaterial = () => m('iron', () => {
  const t = metalTextures('iron');
  return new THREE.MeshStandardMaterial({ map: t.map, roughnessMap: t.roughnessMap, metalness: 0.7, roughness: 0.55 });
});

let water: THREE.MeshStandardMaterial | null = null;
export function getWaterMaterial(): THREE.MeshStandardMaterial {
  if (!water) {
    const n = waterNormal();
    n.repeat.set(2, 2);
    water = new THREE.MeshStandardMaterial({
      color: 0x1d3a40, transparent: true, opacity: 0.62, roughness: 0.08, metalness: 0.3,
      normalMap: n, normalScale: new THREE.Vector2(0.35, 0.35), depthWrite: false,
    });
  }
  return water;
}
export function updateWater(time: number): void {
  if (!water?.normalMap) return;
  water.normalMap.offset.set(time * 0.015, time * 0.009);
}

let rune: THREE.MeshBasicMaterial | null = null;
export function getRuneMaterial(): THREE.MeshBasicMaterial {
  if (!rune) {
    rune = new THREE.MeshBasicMaterial({
      map: runeCircleTexture(), color: 0x4a78c8, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    });
  }
  return rune;
}
export function updateRunes(time: number, boost = 0): void {
  if (rune) rune.opacity = 0.16 + 0.07 * Math.sin(time * 1.6) + boost * 0.3;
}
