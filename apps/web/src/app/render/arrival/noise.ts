/** One small tileable volume of noise feeds every shader of the arrival: soft clouds in red, thin ridges in green. */
import * as THREE from 'three';

const N = 48;
export function noiseVolume(): THREE.Data3DTexture {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const octave = (period: number) => {
    const g = Float32Array.from({ length: period ** 3 }, rnd), out = new Float32Array(N ** 3), k = period / N, s = (t: number) => t * t * (3 - 2 * t);
    for (let z = 0, n = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, n++) {
      const X = x * k, Y = y * k, Z = z * k, i = X | 0, j = Y | 0, l = Z | 0, fx = s(X - i), fy = s(Y - j), fz = s(Z - l);
      const at = (a: number, b: number, c: number) => g[((l + c) % period * period + (j + b) % period) * period + (i + a) % period]!;
      const row = (b: number, c: number) => at(0, b, c) * (1 - fx) + at(1, b, c) * fx;
      out[n] = (row(0, 0) * (1 - fy) + row(1, 0) * fy) * (1 - fz) + (row(0, 1) * (1 - fy) + row(1, 1) * fy) * fz;
    }
    return out;
  };
  const a = octave(4), b = octave(8), c = octave(16), d = octave(6), e = octave(12), data = new Uint8Array(N ** 3 * 2);
  for (let n = 0; n < N ** 3; n++) {
    data[n * 2] = Math.min(255, Math.max(0, ((a[n]! * .55 + b[n]! * .3 + c[n]! * .15 - .5) * 1.7 + .5) * 255));
    data[n * 2 + 1] = 255 * (1 - Math.abs(2 * (d[n]! * .65 + e[n]! * .35) - 1)) ** 2;
  }
  const t = new THREE.Data3DTexture(data, N, N, N);
  t.format = THREE.RGFormat; t.unpackAlignment = 2;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

/** Colour laid over the scene as it is: alpha hides what is behind, light with no alpha only adds. */
export const LAID = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
const SCREEN = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';
/** What a LAID material writes: `cover` at `alpha`, plus `glow`. Boards without a composer tone-map here, and that curve must meet the colour before its alpha: on thin layers the other order burns. */
export const finish = (cover: string, alpha: string, glow: string) => `gl_FragColor = vec4(${cover}, 1.);
  ${SCREEN}
  vec3 laid = gl_FragColor.rgb; gl_FragColor = vec4(${glow}, 1.);
  ${SCREEN}
  gl_FragColor = vec4(laid * ${alpha} + gl_FragColor.rgb, ${alpha});`;
