/**
 * Everything that needs three/webgpu and TSL, in one chunk loaded only when renderer-kind.ts asks for WebGPURenderer:
 * the shipping WebGL build never downloads it.
 */
import * as THREE from 'three';
import { MeshStandardNodeMaterial, PMREMGenerator, RenderPipeline, WebGPURenderer } from 'three/webgpu';
import { attribute, materialColor, min, mix, normalMap, pass, smoothstep, texture, uv } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export { weave } from './spells/weave';

export function createRenderer(antialias: boolean, forceWebGL: boolean) {
  return new WebGPURenderer({ antialias, powerPreference: 'high-performance', forceWebGL, trackTimestamp: true });
}

/** The board's bloom (UnrealBloomPass(…, 0.5, 0.4, 1.35) in the WebGL path) as a render pipeline. */
export function bloomPipeline(renderer: WebGPURenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const pipeline = new RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  pipeline.outputNode = scenePass.add(bloom(scenePass, 0.5, 0.4, 1.35));
  return pipeline;
}

/** Studio reflections, as the WebGL path builds them with its own PMREMGenerator. Needs renderer.init() first. */
export function roomEnvironment(renderer: WebGPURenderer) {
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  return env;
}

/** stone.ts flagstones() in TSL (WebGPURenderer ignores onBeforeCompile): same atlas cell per instance and rim band. */
export function flagstoneNodes(maps: { color: THREE.Texture; normal: THREE.Texture | null; roughness: THREE.Texture | null }, roughness: number) {
  const m = new MeshStandardNodeMaterial({ roughness });
  const cell = uv();
  const atlasUv = attribute('slab', 'vec2').add(cell.mul(.984).add(.008)).mul(.25);
  const rim = min(min(cell.x, cell.x.oneMinus()), min(cell.y, cell.y.oneMinus()));
  // colorNode replaces color × map, so materialColor keeps the board's per-dungeon tint (board.ts sets .color)
  m.colorNode = texture(maps.color, atlasUv).mul(materialColor).mul(mix(.45, 1, smoothstep(.03, .075, rim)));
  if (maps.normal) m.normalNode = normalMap(texture(maps.normal, atlasUv));
  if (maps.roughness) m.roughnessNode = texture(maps.roughness, atlasUv).g;
  return m;
}
