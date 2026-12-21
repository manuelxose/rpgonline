import * as THREE from 'three';
import type { Miniature, MiniatureKind, Prop, PropKind, Quality } from './contracts';
import { createProp } from './props';

/**
 * A prop standing in for a figure that has no model yet (the forest roots, the cart of Brasal): no animations, it
 * vanishes when destroyed. Stand-ins only reuse what the art kit already has (AGENTS.md: no new primitive figures);
 * the real models go through their own art gates (docs/art).
 */
export function propFigure(kind: string, prop: PropKind, opts: { quality?: Quality; height: number; rotation?: 0 | 1 | 2 | 3 }): Miniature {
  const p = createProp(prop, { quality: opts.quality, rotation: opts.rotation });
  return tabletopFigure(kind, opts.height, p);
}

export function tabletopFigure(kind: string, height: number, p: Pick<Prop, 'root' | 'update' | 'dispose'>): Miniature {
  const root = new THREE.Group();
  root.add(p.root);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 40).rotateX(-Math.PI / 2), mat);
  ring.position.y = 0.02;
  ring.visible = false;
  root.add(ring);
  const muzzle = new THREE.Object3D();
  muzzle.position.y = height * 0.6;
  root.add(muzzle);
  const still = { impact: Promise.resolve(), done: Promise.resolve() };
  let selected = false;
  return {
    kind: kind as MiniatureKind, root, ring, height, muzzle,
    update: (dt, time) => p.update(dt, time),
    setLocomotion: () => undefined,
    play: () => still,
    setDowned: () => undefined,
    setDead: () => { p.root.visible = false; ring.visible = false; },
    setSelected: (on, color) => { selected = on; ring.visible = on; if (color !== undefined) mat.color.setHex(color); },
    setHighlight: (color) => { ring.visible = selected || color !== null; if (color !== null) mat.color.setHex(color); },
    dispose: () => { p.dispose(); ring.geometry.dispose(); mat.dispose(); root.removeFromParent(); },
  };
}
