// Procedural canvas textures (original, generated at runtime — no external image assets).
import * as THREE from 'three';

// ---------------------------------------------------------------- noise
function hash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function smooth(t: number) { return t * t * (3 - 2 * t); }
/** Tileable value noise with period `p`. */
function vnoise(x: number, y: number, p: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = smooth(x - xi), yf = smooth(y - yi);
  const w = (a: number) => ((a % p) + p) % p;
  const a = hash(w(xi), w(yi), seed), b = hash(w(xi + 1), w(yi), seed);
  const c = hash(w(xi), w(yi + 1), seed), d = hash(w(xi + 1), w(yi + 1), seed);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
export function fbm(x: number, y: number, period: number, seed: number, oct = 4): number {
  let v = 0, amp = 0.5, f = 1, tot = 0;
  for (let i = 0; i < oct; i++) { v += vnoise(x * f, y * f, period * f, seed + i * 17) * amp; tot += amp; amp *= 0.5; f *= 2; }
  return v / tot;
}

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

function toTexture(c: HTMLCanvasElement, srgb = true, repeat = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

/** Builds a tangent-space normal map from a height array (0..1). */
function normalFromHeight(h: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const [c, g] = canvas(size);
  const img = g.createImageData(size, size);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
    const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const len = Math.hypot(dx, dy, 1);
    const i = (y * size + x) * 4;
    img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
    img.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
    img.data[i + 2] = (1 / len) * 255;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export interface TextureSet { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap?: THREE.Texture }

export type RGB = [number, number, number];
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function paint(size: number, fn: (x: number, y: number) => { c: RGB; h: number; r?: number }, normalStrength: number, repeat = false): TextureSet {
  const [c, g] = canvas(size);
  const [rc, rg] = canvas(size);
  const img = g.createImageData(size, size);
  const rimg = rg.createImageData(size, size);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const p = fn(x, y);
    const i = (y * size + x) * 4;
    img.data[i] = p.c[0]; img.data[i + 1] = p.c[1]; img.data[i + 2] = p.c[2]; img.data[i + 3] = 255;
    const r = Math.max(0, Math.min(1, p.r ?? 0.85)) * 255;
    rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = r; rimg.data[i + 3] = 255;
    h[y * size + x] = p.h;
  }
  g.putImageData(img, 0, 0);
  rg.putImageData(rimg, 0, 0);
  return { map: toTexture(c, true, repeat), normalMap: toTexture(normalFromHeight(h, size, normalStrength), false, repeat), roughnessMap: toTexture(rc, false, repeat) };
}

const cache = new Map<string, unknown>();
export function cached<T>(key: string, make: () => T): T {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as T;
}

// ---------------------------------------------------------------- stone floor: one large worn flagstone per cell with chipped edges
export function stoneFloorTextures(variant: 'dry' | 'wet' = 'dry'): TextureSet {
  return cached(`floor-${variant}`, () => {
    const S = 256;
    const base: RGB = variant === 'dry' ? [92, 86, 78] : [54, 62, 64];
    const dark: RGB = variant === 'dry' ? [48, 44, 41] : [30, 36, 40];
    const light: RGB = variant === 'dry' ? [128, 119, 104] : [76, 88, 90];
    const moss: RGB = [62, 78, 56];
    return paint(S, (x, y) => {
      const u = x / S, v = y / S;
      // split the cell into 2 uneven slabs with a crack line
      const split = 0.55 + 0.08 * Math.sin(v * 7 + 1.3);
      const edge = Math.min(u, v, 1 - u, 1 - v);
      const n = fbm(u * 6, v * 6, 6, 3);
      const fine = fbm(u * 24, v * 24, 24, 9, 3);
      const chip = fbm(u * 10, v * 10, 10, 21) * 0.05;
      const inMortar = edge < 0.035 + chip || Math.abs(u - split) < 0.012 + chip * 0.4;
      const crack = Math.abs(fbm(u * 4 + 7, v * 4, 4, 33) - 0.5) < 0.012;
      let col = mix(dark, base, n);
      col = mix(col, light, Math.max(0, fine - 0.55) * 1.6);
      const wear = Math.max(0, 0.14 - edge) * 2.5;
      col = mix(col, dark, wear * 0.6);
      if (variant === 'dry' && n < 0.38) col = mix(col, moss, (0.38 - n) * 1.4);
      let hgt = 0.6 + n * 0.25 + fine * 0.15 - wear * 0.6;
      if (inMortar) { col = mix(dark, [24, 22, 20], 0.6); hgt = 0.05; }
      if (crack) { col = mix(col, [20, 18, 16], 0.8); hgt -= 0.25; }
      return { c: col, h: hgt, r: inMortar ? 0.95 : variant === 'wet' ? 0.35 + fine * 0.2 : 0.78 + fine * 0.15 };
    }, 6);
  });
}

// ---------------------------------------------------------------- wall bricks
export function wallTextures(): TextureSet {
  return cached('wall', () => {
    const S = 256;
    const base: RGB = [74, 70, 66], dark: RGB = [36, 33, 31], light: RGB = [108, 100, 90];
    return paint(S, (x, y) => {
      const u = x / S, v = y / S;
      const rows = 5;
      const row = Math.floor(v * rows);
      const off = row % 2 ? 0.25 : 0;
      const bu = (u + off) * 2;
      const bx = bu - Math.floor(bu);
      const by = v * rows - row;
      const brickId = Math.floor(bu) + row * 7;
      const jitter = hash(brickId, row, 5);
      const mortar = by < 0.07 || bx < 0.035 || bx > 0.965;
      const n = fbm(u * 8, v * 8, 8, 11);
      let col = mix(dark, base, 0.5 + jitter * 0.4);
      col = mix(col, light, Math.max(0, n - 0.5));
      const bevel = Math.min(by, 1 - by, bx * 3, (1 - bx) * 3);
      col = mix(col, dark, Math.max(0, 0.15 - bevel) * 3);
      if (mortar) col = [30, 28, 26];
      return { c: col, h: mortar ? 0 : 0.55 + Math.min(bevel, 0.2) * 2 + n * 0.15, r: 0.88 };
    }, 5);
  });
}

// ---------------------------------------------------------------- carved dark wood
export function woodTextures(tone: 'dark' | 'warm' = 'dark'): TextureSet {
  return cached(`wood-${tone}`, () => {
    const S = 256;
    const a: RGB = tone === 'dark' ? [46, 30, 22] : [92, 60, 36];
    const b: RGB = tone === 'dark' ? [82, 56, 38] : [138, 96, 58];
    return paint(S, (x, y) => {
      const u = x / S, v = y / S;
      const plank = Math.floor(u * 4);
      const pu = u * 4 - plank;
      const grain = Math.sin((v * 30 + fbm(u * 4, v * 2, 4, plank + 3) * 8) * 2) * 0.5 + 0.5;
      const n = fbm(u * 12, v * 3, 12, 2);
      let col = mix(a, b, grain * 0.5 + n * 0.4);
      const gap = pu < 0.03 || pu > 0.97;
      if (gap) col = [18, 12, 9];
      return { c: col, h: gap ? 0 : 0.5 + grain * 0.2, r: 0.75 };
    }, 4, true);
  });
}

// ---------------------------------------------------------------- engraved metal (brass / iron)
export function metalTextures(kind: 'brass' | 'iron'): TextureSet {
  return cached(`metal-${kind}`, () => {
    const S = 128;
    const a: RGB = kind === 'brass' ? [120, 88, 44] : [58, 60, 64];
    const b: RGB = kind === 'brass' ? [190, 150, 86] : [110, 112, 116];
    return paint(S, (x, y) => {
      const u = x / S, v = y / S;
      const n = fbm(u * 8, v * 8, 8, kind === 'brass' ? 41 : 43);
      const scratches = Math.abs(Math.sin((u + v * 0.3) * 90 + n * 6)) > 0.985 ? 0.25 : 0;
      const tarnish = Math.max(0, 0.45 - n) * 1.6;
      let col = mix(a, b, n);
      col = mix(col, kind === 'brass' ? [60, 72, 52] : [40, 30, 24], tarnish * 0.5);
      return { c: mix(col, b, scratches), h: n * 0.4, r: 0.35 + tarnish * 0.4 };
    }, 2, true);
  });
}

// ---------------------------------------------------------------- water normal (tileable)
export function waterNormal(): THREE.Texture {
  return cached('water-n', () => {
    const S = 128;
    const h = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = fbm(x / S * 4, y / S * 4, 4, 77, 4);
    return toTexture(normalFromHeight(h, S, 8), false, true);
  });
}

/** Soft cloudy alpha texture for ground mist. */
export function mistTexture(): THREE.Texture {
  return cached('mist', () => {
    const S = 128;
    const [c, g] = canvas(S);
    const img = g.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const n = fbm(x / S * 3, y / S * 3, 3, 55, 5);
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      // radial falloff: sheets are quads, so the noise must die out before the edges or the squares show
      const d2 = ((x - S / 2) ** 2 + (y - S / 2) ** 2) / (S / 2) ** 2;
      img.data[i + 3] = Math.max(0, n - 0.35) * 255 * 1.4 * Math.max(0, 1 - d2) ** 1.5;
    }
    g.putImageData(img, 0, 0);
    return toTexture(c, true, true);
  });
}

/** Round soft sprite (dust, embers, magic motes). */
export function softSprite(): THREE.Texture {
  return cached('sprite', () => {
    const [c, g] = canvas(64);
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(255,255,255,0.7)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return toTexture(c);
  });
}

/** Flame sprite: teardrop warm gradient. */
export function flameSprite(): THREE.Texture {
  return cached('flame', () => {
    const [c, g] = canvas(64);
    const grad = g.createRadialGradient(32, 44, 2, 32, 40, 28);
    grad.addColorStop(0, 'rgba(255,246,200,1)');
    grad.addColorStop(0.3, 'rgba(255,170,60,0.9)');
    grad.addColorStop(0.7, 'rgba(200,60,20,0.35)');
    grad.addColorStop(1, 'rgba(120,20,0,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(32, 2);
    g.bezierCurveTo(52, 26, 58, 50, 32, 62);
    g.bezierCurveTo(6, 50, 12, 26, 32, 2);
    g.fill();
    return toTexture(c);
  });
}

/** Ritual circle glyph texture (transparent). */
/** The cult's mark (ART-BIBLE): the hollow eight-ray sun deformed into broken rings and spikes, one deformation per chapter. */
export function runeCircleTexture(variant: 'crypt' | 'forge' | 'shrine' = 'crypt'): THREE.Texture {
  return cached('runes-' + variant, () => {
    const S = 512;
    const [c, g] = canvas(S);
    g.translate(S / 2, S / 2);
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // rings broken into uneven arcs, each ring cracked at different angles
    const broken = (r: number, w: number, arcs: number, gap: number, turn: number) => {
      g.lineWidth = w;
      for (let i = 0; i < arcs; i++) {
        const a0 = turn + (i / arcs) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / arcs - gap * (1 + (i % 3) * 0.6);
        g.beginPath(); g.arc(0, 0, r, a0, a1); g.stroke();
      }
    };
    broken(230, 6, 8, 0.16, 0.2);
    broken(198, 3, 5, 0.22, 1.1);
    broken(112, 4, 3, 0.35, 0.5);
    // eight rays from the inner ring outward, bent out of true
    for (let i = 0; i < 8; i++) {
      g.save();
      g.rotate((i / 8) * Math.PI * 2 + (i % 2) * 0.06);
      const len = i % 2 ? 196 : 236;
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(0, -118);
      if (variant === 'crypt') {
        // sickle: a ray that curls aside like a reaping blade
        g.quadraticCurveTo(34, -(118 + len) / 2, 18, -len);
      } else if (variant === 'forge') {
        // jagged blade: a ray hammered into teeth
        for (let k = 1; k <= 5; k++) g.lineTo(k % 2 ? 14 : -8, -118 - ((len - 118) * k) / 5);
      } else {
        // forked thorn: the ray splits into two barbs before it reaches the rim
        const fork = -118 - (len - 118) * 0.6;
        g.lineTo(0, fork); g.moveTo(0, fork); g.lineTo(-16, -len); g.moveTo(0, fork); g.lineTo(16, -len + 14);
      }
      g.stroke();
      g.restore();
    }
    // a few spurs on the outer ring, where the cult's points break through
    g.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      g.save(); g.rotate((i / 16) * Math.PI * 2 + 0.1);
      g.beginPath(); g.moveTo(0, -222); g.lineTo(i % 2 ? 5 : -5, i % 3 ? -244 : -238); g.stroke();
      g.restore();
    }
    return toTexture(c);
  });
}

/** Single rune glyph (for seals, keystones). */
export function glyphTexture(): THREE.Texture {
  return cached('glyph', () => {
    const [c, g] = canvas(128);
    g.translate(64, 64);
    g.strokeStyle = '#fff';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.beginPath(); g.arc(0, 0, 54, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(0, -38); g.lineTo(0, 38);
    g.moveTo(-26, -14); g.lineTo(0, 8); g.lineTo(26, -14);
    g.moveTo(-20, 26); g.lineTo(20, 26);
    g.stroke();
    return toTexture(c);
  });
}

/** Warding circle for rune floors: double ring, a band of runes and a sigil at the centre. */
export function wardTexture(): THREE.Texture {
  return cached('ward', () => {
    const [c, g] = canvas(256);
    g.translate(128, 128);
    g.strokeStyle = '#fff';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = 5;
    for (const r of [118, 92]) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(0, 0, 60, 0, Math.PI * 2); g.stroke();
    // twelve runes in the band, each built from a seeded set of strokes
    let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    g.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      g.save();
      g.rotate((i / 12) * Math.PI * 2);
      g.translate(0, -105);
      g.beginPath();
      g.moveTo(0, -9); g.lineTo(0, 9);
      const k = Math.floor(rnd() * 4);
      if (k === 0) { g.moveTo(0, -9); g.lineTo(7, -2); }
      if (k === 1) { g.moveTo(-6, -4); g.lineTo(6, 4); }
      if (k === 2) { g.moveTo(0, 0); g.lineTo(-7, -7); g.moveTo(0, 0); g.lineTo(7, -7); }
      if (k === 3) { g.moveTo(-6, 9); g.lineTo(6, 9); g.moveTo(0, -9); g.lineTo(6, -3); }
      g.stroke();
      g.restore();
    }
    // sigil: a downward triangle crossed by the vertical stroke
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(-42, -26); g.lineTo(42, -26); g.lineTo(0, 46); g.closePath();
    g.moveTo(0, -52); g.lineTo(0, 52);
    g.stroke();
    return toTexture(c);
  });
}

/** Fine paint-grain detail for miniatures (multiplied on top of flat colours). */
export function paintGrain(): THREE.Texture {
  return cached('grain', () => {
    const S = 128;
    const [c, g] = canvas(S);
    const img = g.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const n = fbm(x / S * 8, y / S * 8, 8, 5, 3);
      const v = 200 + n * 55;
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return toTexture(c, true, true);
  });
}

/** Ground texture for miniature bases: earth, pebbles and dead grass. */
export function baseGroundTexture(): THREE.Texture {
  return cached('base-ground', () => {
    const S = 128;
    return paint(S, (x, y) => {
      const n = fbm(x / S * 6, y / S * 6, 6, 91);
      const peb = fbm(x / S * 20, y / S * 20, 20, 92, 2) > 0.68;
      let col = mix([40, 34, 28], [86, 74, 58], n);
      if (peb) col = mix(col, [120, 114, 104], 0.6);
      return { c: col, h: n };
    }, 3).map;
  });
}
