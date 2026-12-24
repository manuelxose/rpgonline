import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Mist } from './mist';
import { MistField, OPEN, reachable, SINK, SOLID } from './mist-field';

const RES = 6, W = 7, N = W * RES;
const blow = { amount: 1, push: 5, dark: 0, life: 2.5, swirl: 0, side: 0, yaw: 0 };
/** Seven by seven cells of flat floor, with whatever `paint` puts on it. */
function room(paint: (x: number, z: number) => { y?: number; wall?: boolean; hole?: boolean } = () => ({})) {
  const floor = new Float32Array(N * N), blocked = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const p = paint((i + .5) / RES, (j + .5) / RES); floor[j * N + i] = p.y ?? 0; blocked[j * N + i] = p.wall ? SOLID : p.hole ? SINK : OPEN; }
  const kind = reachable(N, N, floor, blocked, [Math.floor(3.5 * RES) * N + Math.floor(3.5 * RES)]);
  return { kind, field: new MistField(W, W, RES, floor, kind) };
}
const at = (f: MistField, x: number, z: number) => f.dense[Math.floor(z * RES) * N + Math.floor(x * RES)]!;
const sum = (f: MistField) => f.dense.reduce((a, b) => a + b, 0);

describe('arrival fog', () => {
  it('opens to two cells or so, thins from there and leaves nothing behind', () => {
    const { field } = room();
    field.land({ x: 3.5, z: 3.5, ...blow });
    field.advance(.5);
    expect(at(field, 5, 3.5)).toBeGreaterThan(.03);
    field.advance(.5);
    const early = sum(field);
    field.advance(2);
    expect(sum(field)).toBeLessThan(early * .7);
    expect(field.still).toBe(false);
    for (let k = 0; k < 12; k++) field.advance(2);
    expect(field.still).toBe(true);
    expect(sum(field)).toBe(0);
  });

  it('goes round a column and never into it nor through a wall', () => {
    const { field, kind } = room((x, z) => ({ wall: Math.hypot(x - 4.5, z - 3.5) < .3 || x > 6 || (z < 2 && z > 1.6) }));
    field.land({ x: 3.5, z: 3.5, ...blow });
    let behind = 0;
    for (let k = 0; k < 30; k++) { field.advance(.05); behind = Math.max(behind, at(field, 5.1, 3.5)); }
    for (let n = 0; n < kind.length; n++) if (kind[n] !== OPEN) expect(field.dense[n]).toBe(0);
    expect(behind).toBeGreaterThan(.02);
    expect(at(field, 3.5, 1)).toBe(0); // the other room
    expect(kind[Math.floor(1 * RES) * N + Math.floor(3.5 * RES)]).toBe(SOLID);
  });

  it('rolls down a stair more than it climbs one, and does not appear on a floor below', () => {
    const { field } = room((x) => ({ y: x > 4.4 ? -.2 : x < 2.6 ? .2 : 0 }));
    field.land({ x: 3.5, z: 3.5, ...blow });
    field.advance(1);
    const down = Array.from({ length: 12 }, (_, k) => at(field, 4.6 + k * .12, 3.5)).reduce((a, b) => a + b), up = Array.from({ length: 12 }, (_, k) => at(field, 2.4 - k * .12, 3.5)).reduce((a, b) => a + b);
    expect(down).toBeGreaterThan(up * 1.3);
    const cliff = room((x) => ({ y: x > 4.4 ? -3 : 0 }));
    cliff.field.land({ x: 3.5, z: 3.5, ...blow });
    cliff.field.advance(1);
    expect(at(cliff.field, 4.9, 3.5)).toBe(0);
  });

  it('is the same fog at any frame rate', () => {
    const a = room().field, b = room().field;
    for (const f of [a, b]) f.land({ x: 3.5, z: 3.5, ...blow });
    for (let k = 0; k < 60; k++) a.advance(1 / 60);
    for (let k = 0; k < 10; k++) b.advance(1 / 10);
    expect(Math.abs(sum(a) - sum(b)) / sum(a)).toBeLessThan(.06);
  });
});

describe('Mist', () => {
  it('draws the tiles the fog is on, all of them and few more', () => {
    const W = 8, RES = 7, n = (W * RES) ** 2, floor = new Float32Array(n), kind = new Uint8Array(n).fill(OPEN), field = new MistField(W, W, RES, floor, kind);
    const mist = new Mist(field, 0, 0, floor, kind, 4, 2, new THREE.Color(), 1, true, new THREE.Texture()), g = mist.mesh.geometry, all = g.index!.count;
    mist.update(0, 0, true);
    expect(g.drawRange.count).toBe(0); // nothing in the air yet
    const at = Math.floor(5.5 * RES) * W * RES + Math.floor(2.5 * RES); // a wisp at x 2.5, z 5.5
    field.bytes[at * 4] = 90;
    mist.update(0, 0, true);
    const pos = g.getAttribute('position'), xs = Array.from(g.index!.array.slice(0, g.drawRange.count), (v) => [pos.getX(v), pos.getZ(v)] as const);
    expect(g.drawRange.count).toBeLessThan(all / 4);
    for (const [dx, dz] of [[-.6, 0], [.6, 0], [0, -.6], [0, .6]] as const) expect(xs.some(([x, z]) => Math.hypot(x - 2.5 - dx, z - 5.5 - dz) < .3)).toBe(true); // its torn edge too
    mist.dispose();
  });
});
