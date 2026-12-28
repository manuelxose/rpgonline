/** The woodland's ground: eight baked PBR materials blended by height, wet where the land holds water, with the board's cells worn into it. */
import * as THREE from 'three';
import type { Quality } from '../contracts';
import { withHeightFog } from '../outdoors';
import { ktxLoader } from '../set-pieces';
import { LAYERS } from './land';
import { FIRELIGHT, air } from './living';

const DIR = '/assets/textures/';
/** Mean colour of each material (linear-ish sRGB bytes), shown until its texture arrives. */
const FLAT: Record<(typeof LAYERS)[number], [number, number, number]> = {
  mud_wet: [74, 60, 46], dirt_road: [112, 92, 70], grass: [84, 94, 50], moss: [70, 82, 40], leaf_litter: [104, 78, 50], pebbles: [116, 110, 100], rock: [110, 112, 114], clawed_soil: [82, 70, 60],
};

/** Two texture arrays (art/scripts/woodland_pack.mjs; Caladen's own, from scans, art/scripts/cruce/scans.py), colour + height and normal.xy + roughness + occlusion; flat colours until they arrive. */
function arrays(renderer: THREE.WebGLRenderer, quality: Quality, scans: boolean, aniso: number, uC: { value: THREE.Texture }, uN: { value: THREE.Texture }) {
  const flat = (px: (l: number) => number[], srgb: boolean) => { const t = new THREE.DataArrayTexture(new Uint8Array(LAYERS.flatMap((_, l) => px(l))), 1, 1, LAYERS.length); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  uC.value = flat((l) => [...FLAT[LAYERS[l]!], 128], true); uN.value = flat(() => [128, 128, 235, 255], false);
  const loader = ktxLoader(renderer), all: THREE.Texture[] = [uC.value, uN.value]; let gone = false;
  for (const [u, file] of [[uC, scans ? 'caladen/soil-colour' : 'woodland/colour'], [uN, scans ? 'caladen/soil-detail' : quality === 'high' || quality === 'ultra' ? 'woodland/detail' : 'woodland/detail_512']] as const)
    void loader.loadAsync(`${DIR}${file}.ktx2`).then((t) => { if (gone) return t.dispose(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; all.push(t); u.value = t; }).catch((e) => console.warn('[woodland]', file, e));
  return () => { gone = true; all.forEach((t) => t.dispose()); };
}

export interface GroundUniforms { grid: { value: number }; time: { value: number } }

/** `pale`: bare rock is worn limestone, split into slabs, instead of the wood's dark rock: a pavement by day, a mossy mountainside by night. */
export function groundMaterial(W: number, H: number, quality: Quality, renderer: THREE.WebGLRenderer, u: GroundUniforms, pale?: 'day' | 'night', light?: THREE.Texture | null): THREE.MeshStandardMaterial {
  const uC = air.soil, uN = air.relief, rich = quality === 'high' || quality === 'ultra';
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.addEventListener('dispose', arrays(renderer, quality, !!pale, quality === 'low' ? 2 : Math.min(8, renderer.capabilities.getMaxAnisotropy()), uC, uN));
  const stone = pale ? (['color', 'normal'] as const).map((k) => { const t = new THREE.TextureLoader().load(`/assets/textures/castle/cliff-${k}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.premultiplyAlpha = false; if (k === 'color') t.colorSpace = THREE.SRGBColorSpace; m.addEventListener('dispose', () => t.dispose()); return { value: t }; }) : null;
  m.onBeforeCompile = (sh) => {
    if (stone) Object.assign(sh.uniforms, { uStone: stone[0], uStoneN: stone[1] });
    if (light) sh.uniforms['uLight'] = { value: light };
    Object.assign(sh.uniforms, { uC, uN, uGrid: u.grid, uTime: u.time, aTint: air.tint, aSize: air.size, aGlow: air.glow });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 gw0; attribute vec4 gw1; attribute float gwet; varying vec4 vA; varying vec4 vB; varying float vWet; varying vec3 vP; varying vec3 vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = gw0; vB = gw1; vWet = gwet; vP = position; vN = normal;');
    const each = (f: (i: number, w: string) => string) => LAYERS.map((_, i) => f(i, `${i < 4 ? 'vA' : 'vB'}.${'xyzw'[i % 4]}`)).join('\n');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform mediump sampler2DArray uC; uniform mediump sampler2DArray uN; uniform float uGrid, uTime; uniform sampler2D aTint; uniform vec2 aSize;
      varying vec4 vA; varying vec4 vB; varying float vWet; varying vec3 vP; varying vec3 vN;
      float gh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }
      vec3 gNormal; float gRough; float gOcc; float gPool; ${FIRELIGHT} ${light ? 'uniform sampler2D uLight;' : ''} ${pale ? `uniform sampler2D uStone, uStoneN; vec4 gSlab;
      /* a slab: way to its nearest joint, its number, and which way it tips */
      vec4 slab(vec2 p, float s) { vec2 i = floor(p), b = vec2(9.0), w = vec2(0.0); float d = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = i + vec2(x, y), q = c + 0.5 + (vec2(gh(c + s), gh(c.yx + s + 3.7)) - 0.5) * 0.85 - p; float l = dot(q, q); if (l < d) { d = l; b = q; w = c; } }
        float e = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = w + vec2(x, y), q = c + 0.5 + (vec2(gh(c + s), gh(c.yx + s + 3.7)) - 0.5) * 0.85 - p, v = q - b; float l = dot(v, v); if (l > 0.0001) e = min(e, dot((b + q) * 0.5, v / sqrt(l))); }
        return vec4(e, gh(w + 5.1), gh(w + 9.3) - 0.5, gh(w + 2.9) - 0.5); }` : ''}`)
      .replace('#include <map_fragment>', `
        // the same tile twice, turned and at another size: where one repeats the other does not. Which leads wanders over the ground.
        vec2 p1 = vP.xz / 3.0, p2 = mat2(0.824, 0.566, -0.566, 0.824) * vP.xz / 4.3 + 0.37;
        vec2 dx1 = dFdx(p1), dy1 = dFdy(p1), dx2 = dFdx(p2), dy2 = dFdy(p2);
        float turn = smoothstep(0.42, 0.58, gn(vP.xz * 0.55) * 0.7 + gn(vP.xz * 1.9 + 7.0) * 0.3);
        vec4 c[8]; float hw[8]; float top = 0.0;
        ${each((i, w) => `if (${w} > 0.012) { vec4 a = textureGrad(uC, vec3(p1, ${i}.0), dx1, dy1), b = textureGrad(uC, vec3(p2, ${i}.0), dx2, dy2); c[${i}] = mix(a, b, turn); hw[${i}] = ${w} + (c[${i}].a * 0.75 + (gn(vP.xz * 2.3 + ${i}.0 * 7.1) * 0.55 + gn(vP.xz * 6.1 + ${i}.0 * 3.7) * 0.45 - 0.5) * 0.9) * min(1.0, ${w} * 4.0); top = max(top, hw[${i}]); } else { hw[${i}] = -1.0; c[${i}] = vec4(0.0); }`)}
        ${pale ? '' : `c[4].rgb = mix(vec3(dot(c[4].rgb, vec3(0.3, 0.6, 0.1))), c[4].rgb, 0.68) * 0.92; c[2].rgb = mix(vec3(dot(c[2].rgb, vec3(0.3, 0.6, 0.1))), c[2].rgb, 0.8); c[6].rgb *= vec3(0.8, 0.76, 0.68); c[7].rgb = mix(vec3(dot(c[7].rgb, vec3(0.3, 0.6, 0.1))), c[7].rgb, 0.8) * 1.5; // the lair's soil: pale enough for a dark beast to stand out`}
        ${pale === 'day' ? 'c[1].rgb *= vec3(1.06, 0.86, 0.70); c[0].rgb *= vec3(1.20, 0.88, 0.70); c[7].rgb *= vec3(1.75, 1.10, 0.80); c[2].rgb *= vec3(1.45, 1.62, 1.05); // red earth, green meadow' : ''}
        ${pale ? `
        gSlab = vec4(1.0, 0.5, 0.0, 0.0); float crack = 0.0; if (vB.z > 0.02) { vec2 q = vP.xz + 0.55 * vec2(gn(vP.xz * 1.1), gn(vP.zx * 1.1 + 9.0)) + 0.10 * vec2(gn(vP.xz * 5.0), gn(vP.zx * 5.0 + 4.0)); gSlab = slab(q * vec2(0.42, 0.55), 1.0); if (gSlab.y > 0.72) { vec4 small = slab(q * 1.25, 7.0); gSlab = vec4(min(gSlab.x, small.x * 0.45), mix(gSlab.y, small.y, 0.5), small.zw); }
          crack = (1.0 - smoothstep(0.004, 0.022, gSlab.x + 0.03 * gn(vP.xz * 1.3))) * smoothstep(0.35, 0.6, gn(vP.xz * 0.45 + 11.0)); vec3 st = textureGrad(uStone, vP.xz / 5.2, dFdx(vP.xz) / 5.2, dFdy(vP.xz) / 5.2).rgb, wide = texture(uStone, vP.zx / 11.3).rgb;
          st = mix(st, wide, 0.3); st = mix(vec3(dot(st, vec3(0.3, 0.6, 0.1))), st, 0.55) * mix(${pale === 'night' ? 'vec3(0.46, 0.46, 0.45), vec3(0.86, 0.84, 0.80)' : 'vec3(0.86, 0.80, 0.72), vec3(1.40, 1.28, 1.12)'}, gSlab.y * 0.5 + 0.5 * gn(vP.xz * 0.8)); st = mix(st, vec3(0.115, 0.105, 0.045), 0.55 * smoothstep(0.60, 0.80, gn(vP.xz * 1.3 + 40.0) * 0.55 + gn(vP.xz * 6.0) * 0.45)); /* lichen */
          c[6] = vec4(mix(st, vec3(0.055, 0.050, 0.036), crack * 0.8), 0.5 + 0.3 * gSlab.y - crack * 0.5); }` : ''}
        // height decides who shows: pebbles come through the mud, leaves lie in the grass
        vec4 mixC = vec4(0.0), mixN = vec4(0.0); float sum = 0.0;
        ${each((i) => `{ float k = max(0.0, hw[${i}] - top + 0.3); if (k > 0.0) { vec4 a = textureGrad(uN, vec3(p1, ${i}.0), dx1, dy1), b = textureGrad(uN, vec3(p2, ${i}.0), dx2, dy2);
          b.xy = (b.xy * 2.0 - 1.0) * mat2(0.824, -0.566, 0.566, 0.824) * 0.5 + 0.5; // its relief turns with it
          mixC += c[${i}] * k; mixN += mix(a, b, turn) * k; sum += k; } }`)}
        mixC /= sum; mixN /= sum;
        vec3 alb = mixC.rgb; vec2 nxy = mixN.xy * 2.0 - 1.0; gRough = mixN.z; gOcc = mixN.w;
        ${pale ? `if (vB.z > 0.02) { float k = clamp(max(0.0, hw[6] - top + 0.3) / sum, 0.0, 1.0); vec4 r1 = textureGrad(uStoneN, vP.xz / 5.2, dFdx(vP.xz) / 5.2, dFdy(vP.xz) / 5.2); float lip = smoothstep(0.16, 0.03, gSlab.x) * (1.0 - crack);
          nxy = mix(nxy, (r1.xy * 2.0 - 1.0) * 1.5 + gSlab.zw * 0.16, k); gRough = mix(gRough, 0.88, k); gOcc = mix(gOcc, (1.0 - crack * 0.7) * (1.0 - lip * 0.15) * mix(0.55, 1.0, smoothstep(0.04, 0.22, dot(mixC.rgb, vec3(0.33)))), k); }` : ''}
        vec3 gN = normalize(vN);
        ${rich ? '' : '/* medium and low keep one projection */'}
        float steep = 1.0 - smoothstep(0.6, 0.8, gN.y);
        if (steep > 0.01) { // banks and rock faces: the rock seen from both sides
          vec3 an = abs(gN); float k = smoothstep(0.42, 0.58, an.z / (an.x + an.z + 1e-3) + (gn(vP.xz * 1.7 + vP.y * 1.3) - 0.5) * 0.3); // one side or the other: both at once weave a cloth out of rock
          vec4 rx = texture(uC, vec3(vP.zy / 3.0, 6.0)), rz = texture(uC, vec3(vP.xy / 3.0, 6.0)), sx = texture(uC, vec3(vP.zy / 3.0, 1.0)), sz = texture(uC, vec3(vP.xy / 3.0, 1.0)); // earth without a direction: claw marks or slabs down a bank read as thatch
          float soil01 = smoothstep(0.3, 0.55, gn(vP.xz * 0.7 + vP.y) * 0.6 + 0.32 - vB.z * 0.8);
          ${pale ? `if (vB.z > 0.2) { rx = vec4(vec3(dot(texture(uStone, vP.zy / 4.1).rgb, vec3(${pale === 'night' ? '0.20' : '0.95'}))) * vec3(1.0, 0.95, 0.88), 1.0); rz = vec4(vec3(dot(texture(uStone, vP.xy / 4.1).rgb, vec3(${pale === 'night' ? '0.20' : '0.95'}))) * vec3(1.0, 0.95, 0.88), 1.0); steep *= 0.8; soil01 *= 1.0 - smoothstep(0.2, 0.5, vB.z); }` : ''} vec4 face = mix(mix(rx, rz, k), mix(sx, sz, k), soil01), fn = mix(mix(${pale === 'night' ? 'vec4(texture(uStoneN, vP.zy / 4.1).xy, 0.88, 1.0), vec4(texture(uStoneN, vP.xy / 4.1).xy, 0.88, 1.0)' : 'texture(uN, vec3(vP.zy / 3.0, 6.0)), texture(uN, vec3(vP.xy / 3.0, 6.0))'}, k), mix(texture(uN, vec3(vP.zy / 3.0, 1.0)), texture(uN, vec3(vP.xy / 3.0, 1.0)), k), soil01);
          alb = mix(alb, face.rgb, steep); gRough = mix(gRough, fn.z, steep); gOcc = mix(gOcc, fn.w, steep); nxy = mix(nxy, fn.xy * 2.0 - 1.0, steep * 0.7);
        }
        // broad stains, so a clearing is not one colour
        float broad = gn(vP.xz * 0.21 + 3.0) * 0.6 + gn(vP.xz * 0.63 + 9.0) * 0.4;
        alb *= mix(vec3(0.74, 0.77, 0.8), vec3(1.16, 1.12, 1.04), broad);
        // damp first darkens the soil, then stands on it: water fills from the lowest of the relief up
        float soil = vA.x + vA.y * 0.6 + vB.w * 0.5 + vB.y * 0.4, level = vWet * (0.35 + soil * 0.75);
        float damp = smoothstep(0.15, 0.7, level) * (1.0 - steep), pool = smoothstep(0.0, 0.12, level * 0.98 - 0.36 - mixC.a * 0.55) * (1.0 - steep);
        alb *= mix(1.0, 0.74, damp); gRough = mix(gRough, max(0.5, gRough * 0.8), damp); nxy *= 1.0 - 0.4 * damp; // wet, not molten: only standing water is a mirror
        alb = mix(alb, alb * ${pale === 'night' ? 'vec3(0.52, 0.46, 0.40)' : 'vec3(0.5, 0.54, 0.54)'}, pool); gRough = mix(gRough, 0.1, pool); gOcc = mix(gOcc, ${pale === 'night' ? '0.55' : '1.0'}, pool);
        nxy *= (1.0 - pool * 0.97);
        // cells: a worn groove, never drawn on standing water or a bank
        vec2 g = abs(fract(vP.xz - 0.5) - 0.5) / max(fwidth(vP.xz), vec2(0.004));
        float inside = step(1.0, vP.x) * step(vP.x, ${(W - 1).toFixed(1)}) * step(1.0, vP.z) * step(vP.z, ${(H - 1).toFixed(1)}) * (1.0 - steep);
        alb *= 1.0 - (1.0 - smoothstep(0.5, 1.7, min(g.x, g.y))) * inside * (1.0 - pool) * uGrid * (0.05 + 0.11 * gn(vP.xz * 3.1) + 0.24 * texture2D(aTint, clamp(vP.xz / aSize, 0.0, 1.0)).g);
        gPool = pool; gNormal = normalize(vec3(gN.x + nxy.x, gN.y * max(0.35, sqrt(max(0.0, 1.0 - dot(nxy, nxy)))), gN.z - nxy.y));
        diffuseColor.rgb = alb;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(gRough, 0.04, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(gNormal, 0.0)).xyz);')
      .replace('#include <opaque_fragment>', `${light ? `vec2 lq = clamp(vP.xz / aSize, 0.002, 0.998); vec4 lo = texture2D(uLight, vec2(lq.x, lq.y * 0.5 + 0.5)); vec3 la = texture2D(uLight, vec2(lq.x, lq.y * 0.5)).xyz * 2.0 - 1.0; float on = step(0.0, vP.x) * step(vP.x, aSize.x) * step(0.0, vP.z) * step(vP.z, aSize.y), ls = lo.r * lo.r * 12.0; outgoingLight += diffuseColor.rgb * mix(firelight(vP, gNormal), max(0.0, dot(gNormal, la) * 0.8 + 0.2) * ls * vec3(0.55, 0.198, 0.0495) * (0.86 + 0.28 * gn(vP.xz * 0.22 + uTime * 1.7)), on) * gOcc; outgoingLight *= mix(1.0, min(1.0, pow(lo.g, 1.35) * 1.12), on);` : 'outgoingLight += diffuseColor.rgb * firelight(vP, gNormal) * gOcc;'}${pale === 'night' ? ' { vec3 v = normalize(cameraPosition - vP); float f = 0.05 + 0.95 * pow(1.0 - max(v.y, 0.0), 4.0); if (gPool > 0.01) { vec2 w = vec2(gn(vP.xz * vec2(4.0, 11.0) + uTime * 0.25), gn(vP.xz * vec2(5.0, 13.0) + 17.0 - uTime * 0.2)) - 0.5; outgoingLight += gPool * (vec3(0.016, 0.022, 0.032) * (0.3 + 0.5 * gn(vP.xz * 1.3 + 5.0) + 3.0 * f) + 0.45 * fireshine(vP, reflect(-v, normalize(vec3(w.x * 0.09, 1.0, w.y * 0.09))))); } } /* standing water holds the sky and the fires */' : ''} outgoingLight *= texture2D(aTint, clamp(vP.xz / aSize, 0.0, 1.0)).r;\n#include <opaque_fragment>`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= gOcc; reflectedLight.indirectSpecular *= gOcc * mix(1.0, ${pale === 'night' ? '0.10' : '0.45'}, pool); reflectedLight.directSpecular *= 0.22; /* a low sun over churned mud glares like metal */ reflectedLight.directDiffuse *= mix(1.0, gOcc, 0.45);`);
  };
  m.customProgramCacheKey = () => `woodland-ground-${W}x${H}${pale ?? ''}${!!light}`;
  return withHeightFog(m);
}
