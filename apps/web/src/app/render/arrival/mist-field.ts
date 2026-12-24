/**
 * The fog's body, on a grid seen from above. A landing is a source of air: the pressure it raises is solved with walls and columns as
 * borders, so the fog leaves by where it can, slips round what stands in its way and slides downhill. No rendering here (mist.ts), so the behaviour can be tested.
 */
export interface MistSource { x: number; z: number; amount: number; push: number; dark: number; life: number; swirl: number; side: number; yaw: number; age: number }

export const OPEN = 0, SOLID = 1, SINK = 2;
const POUR = .34; // seconds a landing keeps raising fog

export class MistField {
  readonly nx: number;
  readonly nz: number;
  readonly dense: Float32Array;
  readonly quick: Float32Array;
  readonly dark: Float32Array;
  private u: Float32Array;
  private v: Float32Array;
  private a: Float32Array;
  private b: Float32Array;
  private p: Float32Array;
  private src: Float32Array;
  private fade: Float32Array;
  private sources: MistSource[] = [];
  private rest = 0;
  /** RGBA bytes for the shader: slow body, fast wave, darkness, open ground. */
  readonly bytes: Uint8Array<ArrayBuffer>;
  still = true;

  /** `floor` heights and `kind` (OPEN, SOLID, SINK), both nx·nz, sampled at the middle of every grid cell. */
  constructor(readonly width: number, readonly depth: number, readonly res: number, private floor: Float32Array, private kind: Uint8Array) {
    this.nx = Math.round(width * res); this.nz = Math.round(depth * res);
    const n = this.nx * this.nz, f = () => new Float32Array(n);
    [this.dense, this.quick, this.dark, this.u, this.v, this.a, this.b, this.p, this.src, this.fade] = [f(), f(), f(), f(), f(), f(), f(), f(), f(), f().fill(2)];
    this.bytes = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) this.bytes[i * 4 + 3] = kind[i] === OPEN ? 255 : 0;
  }

  land(s: Omit<MistSource, 'age'>) { this.sources.push({ ...s, age: 0 }); this.still = false; }

  /** Advances in fixed steps, so every client and every frame rate gets the same fog. */
  advance(dt: number) {
    if (this.still) return;
    const STEP = 1 / 40;
    this.rest = Math.min(this.rest + dt, 6);
    let moved = false;
    while (this.rest >= STEP) { this.rest -= STEP; this.step(STEP); moved = true; }
    if (moved) this.pack();
  }

  private step(dt: number) {
    const { nx, nz, res, dense, quick, dark, kind, floor, fade, p, src } = this;
    let { u, v } = this;
    src.fill(0);
    for (const s of this.sources) {
      // a blow of air and then its long breath: cells² per second the landing displaces
      const rate = s.push * (13 * Math.exp(-s.age / .16) + 1 * Math.exp(-s.age / .75)) * res * res;
      const pour = s.age < POUR ? (1 - s.age / POUR) * dt / POUR * 2 : 0, R = .62 * res, cx = s.x * res, cz = s.z * res, sx = Math.cos(s.yaw), sz = -Math.sin(s.yaw);
      let area = 0;
      for (const pass of [0, 1]) for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(nz - 1, cz + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(nx - 1, cx + R); i++) {
        const n = j * nx + i, x = i + .5 - cx, z = j + .5 - cz, r = Math.hypot(x, z), q = 1 - r / R;
        if (q <= 0 || kind[n] !== OPEN) continue;
        const a = Math.atan2(z, x), lumps = 1 + .5 * Math.sin(a * 3 + s.x * 7 + s.age * 2) + .4 * Math.sin(a * 5 - s.z * 5); // no landing pushes a perfect circle
        const w = q * lumps * (1 + s.side * (3 * Math.abs(x * sx + z * sz) / (r + .1) - 1)); // a scout's wake opens to both sides
        if (!pass) { area += w; continue; }
        src[n] += rate * w / area;
        u[n] -= z / (r + 1) * s.swirl * rate * dt * .05; v[n] += x / (r + 1) * s.swirl * rate * dt * .05;
        const add = q * lumps * s.amount * pour;
        dense[n] += 4.4 * add; dark[n] += 4.4 * s.dark * add; quick[n] += 4 * add; fade[n] = s.life;
      }
      s.age += dt;
    }
    this.sources = this.sources.filter((s) => s.age < 3);
    // weight: thick air slides from the step to the slab below
    const G = 170 * res * dt;
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const n = j * nx + i, d = Math.min(1, dense[n]!);
      if (kind[n] !== OPEN || d < .002) continue;
      const h = (m: number) => kind[m] === OPEN ? floor[m]! : floor[n]!;
      u[n] -= (h(n + 1) - h(n - 1)) * d * G; v[n] -= (h(n + nx) - h(n - nx)) * d * G;
    }
    this.carry(u, this.a, dt); this.carry(v, this.b, dt);
    [this.u, this.a] = [this.a, u]; [this.v, this.b] = [this.b, v]; ({ u, v } = this);
    // pressure: what comes in at the landing has to leave, round whatever stands in its way
    const drag = Math.exp(-1.1 * dt), div = this.a;
    for (let n = 0; n < u.length; n++) { u[n] *= drag; v[n] *= drag; }
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const n = j * nx + i, wall = (m: number, f: Float32Array) => kind[m] === SOLID ? 0 : f[m]!;
      div[n] = kind[n] === OPEN ? (wall(n + 1, u) - wall(n - 1, u) + wall(n + nx, v) - wall(n - nx, v)) / 2 - src[n]! : 0;
    }
    for (let k = 0; k < 22; k++) for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const n = j * nx + i;
      if (kind[n] !== OPEN) continue;
      const own = p[n]!, q = (m: number) => kind[m] === SOLID ? own : p[m]!; // open drops and the rim stay at rest pressure
      p[n] = own + 1.7 * ((q(n + 1) + q(n - 1) + q(n + nx) + q(n - nx) - div[n]!) / 4 - own);
    }
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const n = j * nx + i;
      if (kind[n] !== OPEN) { u[n] = v[n] = 0; continue; }
      const own = p[n]!, q = (m: number) => kind[m] === SOLID ? own : p[m]!;
      u[n] -= (q(n + 1) - q(n - 1)) / 2; v[n] -= (q(n + nx) - q(n - nx)) / 2;
    }
    let total = 0;
    for (const [f, haste, loss] of [[dense, 1, 0], [dark, 1, 0], [quick, 1.5, 2.6]] as const) {
      this.carry(f, this.b, dt * haste);
      for (let n = 0; n < f.length; n++) { f[n] = this.b[n]! * Math.exp(-dt * ((loss || 1.25 / fade[n]!) + src[n]! * .22)); if (f !== dark) total += f[n]!; } // fresh air thins the middle, where the hero stands
    }
    this.still = !this.sources.length && total < 2e-3 * dense.length;
    if (this.still) for (const f of [dense, quick, dark, u, v, p]) f.fill(0);
  }

  /** Semi-Lagrangian: each cell takes what the wind brings, never out of masonry. */
  private carry(f: Float32Array, to: Float32Array, dt: number) {
    const { nx, nz, u, v, kind } = this;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const n = j * nx + i;
      if (kind[n] !== OPEN) { to[n] = 0; continue; }
      const x = Math.max(0, Math.min(nx - 1.001, i - u[n]! * dt)), z = Math.max(0, Math.min(nz - 1.001, j - v[n]! * dt));
      const i0 = x | 0, j0 = z | 0, fx = x - i0, fz = z - j0, m = j0 * nx + i0, here = f[n]!;
      const at = (k: number) => kind[k] === SOLID ? here : f[k]!;
      to[n] = (at(m) * (1 - fx) + at(m + 1) * fx) * (1 - fz) + (at(m + nx) * (1 - fx) + at(m + nx + 1) * fx) * fz;
    }
  }

  private pack() {
    const { bytes, dense, quick, dark } = this;
    for (let n = 0; n < dense.length; n++) {
      const d = dense[n]!;
      bytes[n * 4] = Math.min(255, d * 170); bytes[n * 4 + 1] = Math.min(255, quick[n]! * 170); bytes[n * 4 + 2] = d > 1e-4 ? Math.min(255, dark[n]! / d * 255) : 0;
    }
  }
}

/** Marks what the fog can reach on foot from `from` (grid cells): a step it climbs or rolls down is OPEN, a wall SOLID, a drop or a hole SINK. */
export function reachable(nx: number, nz: number, floor: Float32Array, blocked: Uint8Array, from: number[], rise = .3, fall = .55): Uint8Array {
  const kind = new Uint8Array(nx * nz).fill(SOLID), open = new Uint8Array(nx * nz), queue = from.filter((n) => !blocked[n]);
  for (const n of queue) open[n] = 1;
  for (let q = 0; q < queue.length; q++) {
    const n = queue[q]!, i = n % nx;
    for (const m of [i > 0 ? n - 1 : -1, i < nx - 1 ? n + 1 : -1, n - nx, n + nx]) {
      if (m < 0 || m >= open.length || open[m] || blocked[m] === SOLID) continue;
      const step = floor[m]! - floor[n]!;
      if (blocked[m] === SINK || step < -fall) kind[m] = SINK;
      else if (step <= rise) { open[m] = 1; queue.push(m); }
    }
  }
  for (let n = 0; n < open.length; n++) if (open[n]) kind[n] = OPEN;
  return kind;
}
