import * as THREE from 'three';

const ROUND = 0.3; // corners are cut inside the cell that holds them, never into its neighbours

/** A way through the centres of cells, by distance along it, with its corners rounded. */
export function pathWalk(points: THREE.Vector3[]) {
  const pts = points.filter((p, i) => !i || Math.hypot(p.x - points[i - 1]!.x, p.z - points[i - 1]!.z) > 1e-3), stops: number[] = [];
  let length = 0;
  for (let i = 1; i < pts.length; i++) stops.push((length += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.z - pts[i - 1]!.z)));
  const start = (i: number) => (i ? stops[i - 1]! : 0), leg = (s: number) => Math.max(0, stops.findIndex((d) => s <= d + 1e-6));
  const on = (s: number) => { const i = s >= length ? stops.length - 1 : leg(s); return new THREE.Vector3().lerpVectors(pts[i]!, pts[i + 1]!, Math.min(1, (s - start(i)) / (stops[i]! - start(i)))); };
  return {
    length,
    /** Distance at which each cell of the way is reached. */
    stops,
    /** Fraction of the leg being walked. */
    progress(s: number) { const i = leg(Math.min(s, length)); return (s - start(i)) / (stops[i]! - start(i)); },
    at(s: number) {
      s = THREE.MathUtils.clamp(s, 0, length);
      const near = stops.slice(0, -1).find((d) => Math.abs(d - s) < ROUND);
      if (near === undefined) { const i = leg(s); return { point: on(s), way: pts[i + 1]!.clone().sub(pts[i]!).setY(0).normalize() }; }
      const a = on(near - ROUND), b = on(near), c = on(near + ROUND), k = (s - near + ROUND) / (2 * ROUND);
      const p = a.clone().lerp(b, k), q = b.clone().lerp(c, k);
      return { point: p.clone().lerp(q, k), way: q.sub(p).setY(0).normalize() };
    },
  };
}
