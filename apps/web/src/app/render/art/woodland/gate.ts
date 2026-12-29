import * as THREE from 'three';

/**
 * A leaf of the barbican's gate that can splinter, hang and burst (packages/game-core/src/bulwark.ts), made at load time from the whole one:
 * its boards are told apart, two of them broken in three, and each piece has a place of its own in every state. The pieces are moved
 * on the CPU because there are only two leaves, for less than a second each time.
 */
export type GateState = 'whole' | 'cracked' | 'hanging' | 'fallen';
/** Where a piece goes from where it was made: offset, then turns about its middle. x runs from the hinge, z looks out. */
type Pose = readonly [x: number, y: number, z: number, rx: number, ry: number, rz: number];
const STILL: Pose = [0, 0, 0, 0, 0, 0], FLAT = -Math.PI / 2;
/** Heights at which boards 1 and 2 break. */
const CUTS: Record<number, readonly [number, number]> = { 1: [1.06, 1.5], 2: [0.62, 1.02] };

const POSES: Record<GateState, Record<string, Pose>> = {
  whole: {},
  cracked: {
    p0: [-0.012, 0, 0, 0, 0, 0.004], p1l: [0.004, 0, 0.012, -0.015, 0, -0.012], p1m: [0.05, -1.23, -0.42, FLAT, 0.5, 0], p1u: [0.012, 0.03, -0.03, 0.05, 0, 0.03], p2l: [0.012, 0, -0.012, 0.01, 0.04, 0.014], p2m: [0.014, 0.012, -0.05, 0.12, 0.05, 0.05], p2u: [0.024, 0.02, 0.012, -0.02, 0, -0.012],
    p3: [0.034, 0, -0.01, 0, 0, -0.012], beam1: [0, 0.02, -0.02, 0, 0, 0.05], strap1: [0, 0.01, 0.02, 0.05, 0, 0.05],
  },
  hanging: {
    p0: [-0.012, -0.02, 0, 0, 0, 0.01], p1l: [0.004, 0, 0.03, -0.05, 0, -0.03], p1m: [0.05, -1.23, -0.62, FLAT, 0.7, 0], p1u: [0.03, -0.05, -0.08, 0.16, 0.05, 0.1], p2l: [0.02, 0, -0.04, 0.07, 0.1, 0.03], p2m: [-0.1, -0.77, -0.34, FLAT, -0.9, 0], p2u: [0.05, -0.12, -0.05, 0.1, 0, -0.14],
    p3: [0.05, -0.03, -0.02, 0.02, 0, -0.05], beam0: [0, 0, 0, 0, 0, 0.02], beam1: [0.03, -0.12, -0.05, 0.1, 0.05, 0.26], beam2: [0.02, -0.03, -0.03, 0, 0, -0.09], brace: [0, -0.02, -0.02, 0, 0, 0.05], strap1: [0.03, -0.1, 0.03, 0.1, -0.1, 0.24], strap2: [0.02, -0.02, 0.02, 0, 0, -0.07],
  },
  fallen: {
    p0: [0.1, -0.02, -0.12, -0.09, 1.25, 0.05], p1l: [0.16, -0.5, -0.86, FLAT, 0.35, 0], p1m: [-0.12, -1.22, -1.5, FLAT, 1.2, 0], p1u: [0.3, -1.8, -1.62, FLAT, -0.5, 0], p2l: [0.02, -0.24, -0.5, FLAT, -0.28, 0], p2m: [0.32, -0.76, -0.3, FLAT, 0.8, 0], p2u: [-0.3, -1.5, -1.1, FLAT, 0.15, 0.06],
    p3: [0.06, -1.05, -1.5, FLAT, -0.12, 0.03], beam0: [0.1, -0.2, -0.7, 0.3, 0.6, 0.02], beam1: [-0.15, -1.0, -1.25, 0.2, -0.45, 0.03], beam2: [0.12, -1.74, -0.95, 0.1, 0.2, 0.09], brace: [0.2, -0.6, -1.9, 0.1, 0.3, -0.62], strap0: [0.2, -0.24, -0.4, FLAT, 0.5, 0], strap1: [-0.1, -1.02, -1.8, FLAT, -0.2, 0], strap2: [0.1, -1.8, -1.3, FLAT, 0.9, 0],
  },
};
/** The whole leaf about its hinge: drawn in, and sagging. */
const LEAN: Record<GateState, readonly [ry: number, rz: number]> = { whole: [0, 0], cracked: [0.03, 0], hanging: [0.3, -0.055], fallen: [0, 0] };

/** Triangles of a mesh by the piece they belong to, each piece found by what is joined to what. */
function pieces(g: THREE.BufferGeometry, wood: boolean): string[] {
  const at = g.getAttribute('position'), ix = g.index!, up = Array.from({ length: at.count }, (_, i) => i), seen = new Map<string, number>(), root = (a: number): number => { while (up[a] !== a) a = up[a] = up[up[a]!]!; return a; };
  for (let i = 0; i < at.count; i++) { const k = [at.getX(i), at.getY(i), at.getZ(i)].map((v) => v.toFixed(3)).join(), o = seen.get(k); if (o === undefined) seen.set(k, i); else up[root(i)] = root(o); }
  for (let i = 0; i < ix.count; i += 3) { const a = root(ix.getX(i)); up[root(ix.getX(i + 1))] = a; up[root(ix.getX(i + 2))] = a; }
  const box = new Map<number, THREE.Box3>(), v = new THREE.Vector3(), size = new THREE.Vector3(), mid = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) { const r = root(i), b = box.get(r) ?? new THREE.Box3(); box.set(r, b.expandByPoint(v.fromBufferAttribute(at, i))); }
  const name = new Map([...box].map(([r, b]) => { b.getSize(size); b.getCenter(mid); const row = Math.min(2, Math.max(0, Math.round((mid.y - 0.32) / 0.8))); return [r, !wood ? `strap${row}` : size.y > 1.5 ? `p${Math.min(3, Math.floor(mid.x * 4))}` : size.y > 0.4 ? 'brace' : `beam${row}`]; }));
  return Array.from({ length: ix.count / 3 }, (_, t) => {
    const n = name.get(root(ix.getX(t * 3)))!, cut = CUTS[Number(n[1])], y = (at.getY(ix.getX(t * 3)) + at.getY(ix.getX(t * 3 + 1)) + at.getY(ix.getX(t * 3 + 2))) / 3;
    return n[0] === 'p' && cut ? n + (y < cut[0] ? 'l' : y < cut[1] ? 'm' : 'u') : n;
  });
}

/** Splinters at both sides of each break, inside the board while it is whole. */
function splinters(add: (piece: string, tri: THREE.Vector3[], shade: number) => void) {
  const r = (i: number) => Math.abs(Math.sin(i * 91.7) * 4375.85) % 1;
  for (const [board, cuts] of Object.entries(CUTS)) cuts.forEach((y, c) => { for (const way of [1, -1]) for (let i = 0; i < 7; i++) {
    const k = Number(board) * 100 + c * 40 + (way > 0 ? 20 : 0) + i, x = Number(board) * 0.25 + 0.022 + (i + 0.5) * 0.03, w = 0.015 + r(k) * 0.01, z = (r(k + 3) - 0.5) * 0.05, long = 0.07 + r(k + 5) * 0.15, back = y - way * 0.07;
    const base = [new THREE.Vector3(x - w, back, z - 0.03), new THREE.Vector3(x + w, back, z - 0.03), new THREE.Vector3(x, back, z + 0.04)], tip = new THREE.Vector3(x + (r(k + 7) - 0.5) * 0.03, y + way * long, z);
    for (let s = 0; s < 3; s++) { const a = base[s]!, b = base[(s + 1) % 3]!; add(`p${board}${(way > 0) === (c === 0) ? (c ? 'm' : 'l') : c ? 'u' : 'm'}`, way > 0 ? [a, b, tip] : [b, a, tip], 1.5); }
  } });
}

export interface GateLeaf { group: THREE.Group; set(state: GateState, animate: boolean): void; update(dt: number): void; dispose(): void }

/** `mirror`: the leaf hung on the other post, whose outside is its other face. */
export function gateLeaf(pattern: THREE.Object3D, mirror: boolean): GateLeaf {
  const group = new THREE.Group(), made = new Map<THREE.BufferGeometry, THREE.BufferGeometry>(), parts: { g: THREE.BufferGeometry; pos: Float32Array; nor: Float32Array; by: string[] }[] = [];
  for (const child of pattern.children as THREE.Mesh[]) {
    let g = made.get(child.geometry);
    if (!g) {
      const from = child.geometry, wood = from.hasAttribute('uv'), by = pieces(from, wood), names = Object.keys(from.attributes), rows: Record<string, number[]> = Object.fromEntries(names.map((n) => [n, []])), ids: string[] = [];
      const near = from.getAttribute('position'), like = (p: THREE.Vector3) => { let best = 0, d = 9; for (let i = 0; i < near.count; i++) { const e = Math.hypot(near.getX(i) - p.x, near.getY(i) - p.y, near.getZ(i) - p.z); if (e < d) { d = e; best = i; } } return best; };
      by.forEach((id, t) => { for (let k = 0; k < 3; k++) { const i = from.index!.getX(t * 3 + k); ids.push(id); for (const n of names) { const a = from.getAttribute(n); for (let c = 0; c < a.itemSize; c++) rows[n]!.push(a.getComponent(i, c)); } } });
      if (wood) splinters((id, tri, shade) => {
        const n = new THREE.Vector3().subVectors(tri[1]!, tri[0]!).cross(new THREE.Vector3().subVectors(tri[2]!, tri[0]!)).normalize(), i = like(tri[0]!);
        for (const v of tri) { ids.push(id); for (const a of names) { const s = from.getAttribute(a), out = rows[a]!;
          if (a === 'position') out.push(v.x, v.y, v.z); else if (a === 'normal') out.push(n.x, n.y, n.z, ...Array(s.itemSize - 3).fill(0)); else for (let c = 0; c < s.itemSize; c++) out.push(s.getComponent(i, c) * (a === 'color' && c < 3 ? shade : 1)); } }
      });
      const made1 = new THREE.BufferGeometry();
      for (const n of names) made1.setAttribute(n, new THREE.Float32BufferAttribute(rows[n]!, from.getAttribute(n).itemSize));
      made1.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, 0.8, -0.8), 2.6);
      made.set(from, g = made1);
      parts.push({ g, pos: (made1.getAttribute('position').array as Float32Array).slice(), nor: (made1.getAttribute('normal').array as Float32Array).slice(), by: ids });
    }
    const m = child.clone(); m.geometry = g; group.add(m);
  }
  // the light of the passage through what is missing
  const disc = new THREE.CircleGeometry(0.3, 14), alpha = new Float32Array(disc.getAttribute('position').count * 4).fill(1); for (let i = 1; i < alpha.length / 4; i++) alpha[i * 4 + 3] = 0;
  disc.setAttribute('color', new THREE.BufferAttribute(alpha, 4)); disc.scale(0.7, 1.15, 1);
  const glow = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 0.72, 0.2), vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  glow.position.set(0.4, 1.24, -0.09); glow.visible = false; glow.raycast = () => {}; group.add(glow);
  if (mirror) group.scale.z = -1;

  // the middle of each piece, to turn it about
  const mids = new Map<string, THREE.Vector3>(), tally = new Map<string, THREE.Box3>(), v = new THREE.Vector3();
  for (const p of parts) p.by.forEach((id, i) => { const b = tally.get(id) ?? new THREE.Box3(); tally.set(id, b.expandByPoint(v.fromArray(p.pos, i * 3))); });
  for (const [id, b] of tally) mids.set(id, b.getCenter(new THREE.Vector3()));
  const frame = (state: GateState) => new Map([...mids.keys()].map((id) => {
    const [x, y, z, rx, ry, rz] = POSES[state][id] ?? STILL, lies = Math.abs(rx) > 1; // what lies on the ground turns there, about the vertical
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, lies ? 0 : ry, lies ? 0 : rz));
    return [id, { p: new THREE.Vector3(x, y, z), q: lies ? new THREE.Quaternion().setFromEuler(new THREE.Euler(rz, ry, 0)).multiply(q) : q }] as const;
  }));
  let from = frame('whole'), to = from, state: GateState = 'whole', k = 1, lean = LEAN.whole, was = lean;
  const lay = (e: number, arc: number) => {
    const now = new Map([...mids.keys()].map((id) => { const a = from.get(id)!, b = to.get(id)!, p = new THREE.Vector3().lerpVectors(a.p, b.p, e); p.y += arc * Math.min(1, a.p.distanceTo(b.p)); return [id, { p, q: a.q.clone().slerp(b.q, e), m: mids.get(id)! }] as const; }));
    for (const { g, pos, nor, by } of parts) {
      const P = g.getAttribute('position'), N = g.getAttribute('normal');
      by.forEach((id, i) => { const { p, q, m } = now.get(id)!; v.fromArray(pos, i * 3).sub(m).applyQuaternion(q).add(m).add(p); P.setXYZ(i, v.x, v.y, v.z); v.fromArray(nor, i * N.itemSize).applyQuaternion(q); N.setXYZ(i, v.x, v.y, v.z); });
      P.needsUpdate = N.needsUpdate = true;
    }
    group.rotation.set(0, (was[0] + (lean[0] - was[0]) * e) * (mirror ? -1 : 1), was[1] + (lean[1] - was[1]) * e);
    (glow.material as THREE.MeshBasicMaterial).opacity = state === 'cracked' || state === 'hanging' ? 0.8 * e : 0; glow.visible = state === 'cracked' || state === 'hanging';
  };
  return {
    group,
    set(next, animate) { if (next === state) return; from = to; was = lean; to = frame(next); lean = LEAN[next]; state = next; k = animate ? 0 : 1; if (!animate) lay(1, 0); },
    update(dt) { if (k >= 1) return; const burst = state === 'fallen'; k = Math.min(1, k + dt / (burst ? 0.7 : 0.35)); lay(burst ? k * k * (1.6 - 0.6 * k) : 1 - (1 - k) ** 3, burst ? 0.5 * Math.sin(Math.PI * k) * (1 - k) : 0); },
    dispose() { for (const p of parts) p.g.dispose(); disc.dispose(); (glow.material as THREE.Material).dispose(); },
  };
}
