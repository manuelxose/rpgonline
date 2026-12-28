/** What moves in the woodland: leaves in the wind, whatever melts out of the way of the figures, the brook, fire and smoke. */
import * as THREE from 'three';
import type { Prop } from '../contracts';
import { withHeightFog } from '../outdoors';
import { softSprite } from '../textures';

/** Shared by every patched material of the board on show. */
export const air = {
  time: { value: 0 },
  eye: { value: new THREE.Vector3(0, 100, 0) },
  /** World points to keep in sight; w is the clear radius round the line of sight, 0 = unused. */
  spots: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
  /** Per cell: R what the party has seen of it, G whether the player has to see it now, B its height; and the board's size. */
  tint: { value: null as THREE.DataTexture | null }, size: { value: new THREE.Vector2(1, 1) },
  /** The ground's two texture arrays (ground.ts): the modelled rock borrows its grain from the ground's. */
  soil: { value: null as unknown as THREE.Texture }, relief: { value: null as unknown as THREE.Texture },
};

const NOISE = `
  float wh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float wn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(wh(i), wh(i + vec3(1,0,0)), f.x), mix(wh(i + vec3(0,1,0)), wh(i + vec3(1,1,0)), f.x), f.y), mix(mix(wh(i + vec3(0,0,1)), wh(i + vec3(1,0,1)), f.x), mix(wh(i + vec3(0,1,1)), wh(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

/**
 * Patches a kit material. `leaf`: sways by its vertex colour (R how far, G phase, B light left inside the crown) and lets light
 * through; `melt`: is eaten away where it stands between the eye and a figure; `moss`: greens what faces the sky; `grain`: fine
 * stone over the baked atlas, whose texels are too few for a boulder seen from close by. For built work (lair.ts): `paint`: its
 * vertex colours, if it has any, are colours; `sides`: its map is laid from three sides by where it is, this many to a cell;
 * `cells`: the board's cells are worn into it.
 */
export function living(m: THREE.MeshStandardMaterial, o: { leaf?: boolean; melt?: boolean; moss?: number; grain?: boolean; paint?: boolean; sides?: number; cells?: { value: number } }): THREE.MeshStandardMaterial {
  const wood = o.moss === 0.7;
  if (!o.paint) m.vertexColors = false; // the colours are instructions, not paint
  if (o.leaf) { m.side = THREE.DoubleSide; m.alphaTest = 0.42; m.transparent = false; }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { aTime: air.time, aEye: air.eye, aSpots: air.spots, aTint: air.tint, aSize: air.size, ...(o.grain && { aSoil: air.soil, aRelief: air.relief }), ...(o.cells && { aGrid: o.cells }) });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${o.paint ? '' : 'attribute vec4 color;'} uniform float aTime; varying vec3 vWp; varying vec3 vWn; varying float vOpen; varying float vPhase;` + (wood ? ' varying vec4 vStem;' : ''))
      .replace('#include <project_vertex>', `
        vec4 wp = vec4(transformed, 1.0); vec3 wnv = objectNormal;
        #ifdef USE_BATCHING
          wp = batchingMatrix * wp; wnv = mat3(batchingMatrix) * wnv;
        #endif
        wp = modelMatrix * wp;
        ${wood ? `#ifdef USE_BATCHING
          vStem = vec4(batchingMatrix[3].xyz, color.a * 10.0 * length(batchingMatrix[1].xyz));
        #endif` : ''}
        ${o.leaf ? `float gust = 0.55 + 0.45 * sin(aTime * 0.37 + wp.x * 0.11 + wp.z * 0.07), ph = color.g * 6.2832;
        wp.xyz += color.r * gust * vec3(sin(aTime * 1.1 + ph + wp.x * 0.35) * 0.07 + sin(aTime * 3.7 + ph * 3.0) * 0.016, sin(aTime * 1.9 + ph * 2.0) * 0.022, cos(aTime * 0.9 + ph + wp.z * 0.3) * 0.055);` : ''}
        vWp = wp.xyz; vWn = normalize(wnv); ${o.paint ? 'vOpen = 1.0; vPhase = 0.0;' : 'vOpen = color.b; vPhase = color.g;'}
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 aEye; uniform vec4 aSpots[16]; uniform sampler2D aTint; uniform vec2 aSize; varying vec3 vWp; varying vec3 vWn; varying float vOpen; varying float vPhase; ${wood ? 'varying vec4 vStem;' : ''} ${o.cells ? 'uniform float aGrid;' : ''} ${o.grain ? 'uniform mediump sampler2DArray aSoil; uniform mediump sampler2DArray aRelief; vec3 gAx;' : ''} ${NOISE}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${o.melt ? `float hide = 1.0 - smoothstep(1.5, 4.0, length(vWp - aEye));
        for (int i = 0; i < 16; i++) { vec4 s = aSpots[i]; if (s.w <= 0.0) break; ${o.leaf ? 'if (i > 0 && vWp.y < s.y + 0.4) hide = max(hide, 1.0 - smoothstep(0.55, 0.85, length(vWp.xz - s.xz))); // nothing grows over the feet and the ring of a figure' : ''}
          ${o.moss === 0.9 ? 's.w = min(s.w, 1.7);' : ''}
          ${wood ? `// a trunk or the stems of a bush go whole or stay whole: cut where the eye passes they look like broken pipes
          vec2 run = s.xz - aEye.xz; float far = length(run), u = dot(vStem.xz - aEye.xz, run) / (far * far), w = min(s.w, 1.3);
          if (u < 1.0 - 0.25 / far && vStem.y + vStem.w > mix(aEye.y, s.y, u) - 0.35) hide = max(hide, 1.0 - smoothstep(w * 0.7, w * 0.85, length(vStem.xz - aEye.xz - run * u)));
          continue;` : ''}
          vec3 d = s.xyz - aEye; float L = length(d); d /= L; vec3 r = vWp - aEye; float a = dot(r, d); ${o.leaf ? 'if (i > 0) s.w *= 1.35; if (a > L - 0.25) continue;' : 'if (a > L - 0.6) continue;'}
          hide = max(hide, (1.0 - smoothstep(s.w * 0.55, s.w, length(r - d * a))) * ${o.leaf ? 'smoothstep(L - 0.25, L - 0.7, a)' : 'smoothstep(L - 0.6, L - 1.5, a) * smoothstep(-0.1, 0.5, vWp.y - s.y)'}); } // low rocks and the feet of trees stay whole: a hollow ring of stone hides as much and looks broken
        // crowns open over the cells a hero is choosing among: follow the sight line down to the ground and ask it
        vec3 ray = vWp - aEye; if (${wood ? 'false' : 'ray.y < -0.05'}) { vec3 g = vWp; float h = 1.0;
          for (int i = 0; i < 3; i++) { g = aEye + ray * ((h - aEye.y) / ray.y); h = texture2D(aTint, clamp(g.xz / aSize, 0.0, 1.0)).b * 8.0 - 2.0; }
          vec2 q = g.xz / aSize; float in01 = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
          hide = max(hide, in01 * 0.97 * smoothstep(0.2, 0.75, texture2D(aTint, clamp(q, 0.0, 1.0)).g) * smoothstep(1.3, 2.3, vWp.y - h)); }
        ${o.leaf ? 'hide = max(hide, 0.97 * smoothstep(0.3, 0.8, texture2D(aTint, clamp(vWp.xz / aSize, 0.0, 1.0)).g) * smoothstep(0.1, 0.28, vWp.y - texture2D(aTint, clamp(vWp.xz / aSize, 0.0, 1.0)).b * 8.0 + 2.0)); // a fern does not hide the cell it grows in' : ''}
        if (hide > 0.1 && hide > 0.1 + 0.85 * (wn(vWp * 6.0) * 0.65 + wn(vWp * 17.0) * 0.35)) discard;` : ''}`)
      .replace('#include <map_fragment>', o.sides ? `
        vec3 sN = pow(abs(normalize(vWn)), vec3(4.0)), sP = vWp * ${o.sides.toFixed(3)}; sN /= sN.x + sN.y + sN.z;
        diffuseColor.rgb *= texture2D(map, sP.zy).rgb * sN.x + texture2D(map, sP.xz).rgb * sN.y + texture2D(map, sP.xy).rgb * sN.z;` : '#include <map_fragment>')
      .replace('#include <color_fragment>', `
        ${o.paint ? '#include <color_fragment>' : `
        #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
          diffuseColor.rgb *= vColor.rgb; // the season
        #endif`}
        ${o.cells ? `{ vec2 g = abs(fract(vWp.xz - 0.5) - 0.5) / max(fwidth(vWp.xz), vec2(0.004)); diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(0.5, 1.7, min(g.x, g.y))) * aGrid * (0.16 + 0.24 * texture2D(aTint, clamp(vWp.xz / aSize, 0.0, 1.0)).g); }` : ''}
        ${o.leaf ? 'diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), diffuseColor.rgb, 0.78) * mix(vec3(0.84, 0.9, 0.82), vec3(1.08, 1.02, 0.92), vPhase) * mix(0.45, 1.0, vOpen);' : 'diffuseColor.rgb *= mix(0.55, 1.0, vOpen);'}
        ${o.grain ? `gAx = pow(abs(normalize(vWn)), vec3(4.0)); gAx /= gAx.x + gAx.y + gAx.z;
        vec3 stone = texture(aSoil, vec3(vWp.zy * 1.3, 1.0)).rgb * gAx.x + texture(aSoil, vec3(vWp.xz * 1.3, 1.0)).rgb * gAx.y + texture(aSoil, vec3(vWp.xy * 1.3, 1.0)).rgb * gAx.z;
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), diffuseColor.rgb, 0.7) * vec3(1.1, 1.0, 0.86) * clamp(dot(stone, vec3(0.3, 0.6, 0.1)) / 0.12, 0.45, 1.7); // the sky already gives it its blue` : ''}`)
      .replace('#include <opaque_fragment>', 'outgoingLight *= texture2D(aTint, clamp(vWp.xz / aSize, 0.0, 1.0)).r;\n#include <opaque_fragment>')
      .replace('#include <normal_fragment_begin>', o.leaf ? '#include <normal_fragment_begin>\nif (!gl_FrontFacing) { normal = -normal; // crowns shade as one mass: a leaf seen from behind keeps the crown\'s normal, and so must the frame its normal map is read in\n#ifdef USE_NORMALMAP_TANGENTSPACE\ntbn[2] = -tbn[2];\n#endif\n}' : '#include <normal_fragment_begin>')
      .replace('#include <normal_fragment_maps>', `${o.sides ? `
        #ifdef USE_NORMALMAP
          { vec3 a = texture2D(normalMap, sP.zy).xyz * 2.0 - 1.0, b = texture2D(normalMap, sP.xz).xyz * 2.0 - 1.0, c = texture2D(normalMap, sP.xy).xyz * 2.0 - 1.0;
            normal = normalize(normal + mat3(viewMatrix) * (vec3(0.0, a.y, a.x) * sN.x + vec3(b.x, 0.0, b.y) * sN.y + vec3(c.x, c.y, 0.0) * sN.z)); }
        #endif` : '#include <normal_fragment_maps>'}
        ${o.grain ? `vec3 rx = texture(aRelief, vec3(vWp.zy * 1.3, 1.0)).xyz * 2.0 - 1.0, ry = texture(aRelief, vec3(vWp.xz * 1.3, 1.0)).xyz * 2.0 - 1.0, rz = texture(aRelief, vec3(vWp.xy * 1.3, 1.0)).xyz * 2.0 - 1.0;
        normal = normalize(normal + mat3(viewMatrix) * (vec3(0.0, -rx.y, rx.x) * gAx.x + vec3(ry.x, 0.0, -ry.y) * gAx.y + vec3(rz.x, -rz.y, 0.0) * gAx.z) * 0.4);` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${o.moss ? `float mossy = ${o.moss.toFixed(2)} * smoothstep(0.25, 0.85, normalize(vWn).y + (wn(vWp * 2.1) - 0.5) * 0.9) * smoothstep(0.35, 0.62, wn(vWp * 0.9 + 5.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.035, 0.05, 0.014), vec3(0.13, 0.16, 0.04), wn(vWp * 24.0) * 0.6 + wn(vWp * 6.0) * 0.4), mossy * 0.8); roughnessFactor = mix(roughnessFactor, 1.0, mossy);` : ''}`);
    if (o.leaf) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0 // sun through the blade, seen from the shaded side
          float thru = pow(max(0.0, dot(normalize(vViewPosition), -directionalLights[0].direction)), 2.0) * 0.7 + 0.16;
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.9, 1.05, 0.35) * directionalLights[0].color * thru * vOpen * 0.32;
        #endif`);
  };
  m.customProgramCacheKey = () => `woodland${o.leaf ? 'l' : ''}${o.melt ? 'm' : ''}${o.moss ?? ''}${o.grain ? 'g' : ''}${o.paint ? 'p' : ''}${o.sides ?? ''}${o.cells ? 'c' : ''}`;
  return withHeightFogBatched(m);
}
/** The shared height fog reads instanceMatrix only; a batched piece's height is the one already worked out here. */
function withHeightFogBatched(m: THREE.MeshStandardMaterial) {
  withHeightFog(m);
  const own = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { own.call(m, sh, r); sh.vertexShader = sh.vertexShader.replace('vHfY = hfW.y;', 'vHfY = wp.y;').replace('vHfD = length((viewMatrix * hfW).xyz);', 'vHfD = length(mvPosition.xyz);'); };
  return m;
}

/** Shallow, clear, running: the bed shows through and the surface only bends the light. `body`: how little of it, where it is a river. */
/** `body`: how much the deep water hides; `rapid`: how white it runs. */
export function brookMaterial(body = 0.74, rapid = 0): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x1c322c, roughness: 0.13, metalness: 0, transparent: true, depthWrite: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms['aTime'] = air.time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float deep; varying float vDeep; varying vec2 vRun; varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = uv; vWp = position; vDeep = deep;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float aTime; varying float vDeep; varying vec2 vRun; varying vec3 vWp; ${NOISE}
      float ripple(vec2 p) { return wn(vec3(p * vec2(5.0, 2.6) - vec2(0.0, aTime * 0.9), aTime * 0.35)) * 0.6 + wn(vec3(p * vec2(11.0, 6.0) - vec2(0.0, aTime * 1.7), aTime * 0.5)) * 0.4; }`)
      .replace('#include <map_fragment>', `
        float e = 0.02, h0 = ripple(vRun); vec2 slope = vec2(ripple(vRun + vec2(e, 0.0)) - h0, ripple(vRun + vec2(0.0, e)) - h0) / e;
        float bank = 1.0 - smoothstep(0.015, 0.07, vDeep); // the edges break white over the stones
        float foam = bank * smoothstep(0.4, 0.85, wn(vec3(vWp.xz * 11.0, aTime * 0.9)) * 0.6 + wn(vec3(vWp.xz * 4.0, aTime * 0.4)) * 0.4) * 0.4;
        ${rapid ? `foam = min(1.0, foam * 2.4 + ${rapid.toFixed(2)} * smoothstep(0.5, 0.95, wn(vec3(vRun.x * 9.0, vRun.y * 0.8 - aTime * 1.2, aTime * 0.25)) * 0.5 + wn(vec3(vRun.x * 27.0, vRun.y * 2.6 - aTime * 2.4, 3.0)) * 0.5) * (0.35 + 0.65 * wn(vec3(vWp.xz * 0.9, aTime * 0.15))));` : ''}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.77, 0.74), foam * 0.75); diffuseColor.a = max(mix(0.3, ${body.toFixed(2)}, smoothstep(0.03, ${(body * 0.27).toFixed(2)}, vDeep)), foam * 0.8) * smoothstep(0.0, 0.02, vDeep);`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 0.3; reflectedLight.indirectSpecular *= 0.55; // under the crowns the sun does not draw white stripes on it')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(slope.x * 0.036, 0.0, slope.y * 0.036, 0.0)).xyz);');
  };
  m.customProgramCacheKey = () => `woodland-brook${body}-${rapid}`;
  return m;
}

/** A fire of real size: tongues on crossed cards, embers, a column of smoke and a light for the board's pool. */
export function fire(at: THREE.Vector3, seed: number, size: number, o: { smoke?: number; power?: number } = {}): Prop & { on: boolean } {
  const root = new THREE.Group(), power = o.power ?? 1; root.position.copy(at);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { t: { value: 0 }, s: { value: seed * 1.7 }, k: { value: power } },
    vertexShader: `attribute float aId; varying vec2 vUv; varying float vId; void main() { vUv = uv; vId = aId; float z = 0.5 + 0.6 * fract(aId * 0.618), o = ${(0.17 * size).toFixed(3)} * (1.15 - z); vec4 c = modelViewMatrix * vec4(sin(aId * 2.4) * o, 0.0, cos(aId * 2.4) * o, 1.0);
      vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), side = normalize(cross(up, vec3(0.0, 0.0, 1.0))); gl_Position = projectionMatrix * vec4(c.xyz + side * position.x * z + up * position.y * z, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying float vId; uniform float t, s, k;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 p = vec2(vUv.x - 0.5, vUv.y); float q = s + vId * 5.3, w = n(vec2(p.x * 4.0 + q, p.y * 3.0 - t * 2.3 + q)) * 0.6 + n(vec2(p.x * 9.0 - q, p.y * 7.0 - t * 4.1)) * 0.4;
        p.x += (w - 0.5) * 0.42 * p.y; float body = 0.27 * pow(max(0.0, 1.0 - p.y), 0.8) * smoothstep(0.0, 0.2, p.y + 0.05);
        float f = pow(smoothstep(body * 1.25, 0.0, abs(p.x)), 1.4) * smoothstep(0.95, 0.35, p.y + (w - 0.5) * 0.9) * (0.7 + 0.3 * sin(t * 7.0 + q));
        gl_FragColor = vec4(mix(vec3(1.3, 0.2, 0.02), vec3(2.3, 1.25, 0.38), smoothstep(0.2, 0.95, f * (1.2 - p.y))) * f * 0.5 * k, f); }`,
  });
  const card = new THREE.PlaneGeometry(0.5 * size, 0.74 * size).translate(0, 0.33 * size, 0), n = 11, flames = new THREE.InstancedBufferGeometry();
  flames.index = card.index; flames.setAttribute('position', card.getAttribute('position')); flames.setAttribute('uv', card.getAttribute('uv')); flames.instanceCount = n;
  flames.setAttribute('aId', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i), 1));
  const blaze = new THREE.Mesh(flames, mat); blaze.renderOrder = 4; blaze.frustumCulled = false; root.add(blaze);
  const N = 16, pos = new Float32Array(N * 3), eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const em = new THREE.PointsMaterial({ color: new THREE.Color(2.6, 0.9, 0.22), map: softSprite(), size: 0.035 * size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), embers = new THREE.Points(eg, em); embers.frustumCulled = false; root.add(embers);
  const puffs: THREE.Sprite[] = [], S = Math.round(9 * (o.smoke ?? 1));
  for (let i = 0; i < S; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: softSprite(), color: 0x8d8a84, transparent: true, opacity: 0, depthWrite: false })); p.renderOrder = 5; p.raycast = () => {}; puffs.push(p); root.add(p); }
  const light = new THREE.PointLight(0xff8a3c, 1, 5.5 * size, 1.7); light.position.y = 0.5 * size; light.visible = false; root.add(light);
  const self: Prop & { on: boolean } = {
    kind: 'brazier', root, lights: [light], on: true,
    update(_dt, t) {
      root.visible = self.on; if (!self.on) { light.intensity = 0; return; }
      mat.uniforms['t']!.value = t;
      light.intensity = power * size * (4.6 + Math.sin(t * 11 + seed) * 0.4 + Math.sin(t * 23.7 + seed * 3) * 0.35 + Math.sin(t * 4.3 + seed) * 0.5);
      for (let i = 0; i < N; i++) { const k = (t * (0.24 + (i % 4) * 0.07) + i * 0.37 + seed) % 1, a = i * 2.4 + seed; pos[i * 3] = (Math.sin(a + k * 5) * 0.07 + Math.cos(a) * 0.14 * (0.4 + k)) * size; pos[i * 3 + 1] = (0.15 + k * 1.7) * size; pos[i * 3 + 2] = (Math.cos(a * 1.3 + k * 4) * 0.07 + Math.sin(a) * 0.14 * (0.4 + k)) * size; }
      (eg.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      puffs.forEach((p, i) => { const k = (t * 0.085 + i / S + seed * 0.13) % 1; p.position.set((k * 0.7 + Math.sin(t * 0.4 + i) * 0.12 * k) * size, (0.55 + k * 3.4) * size, (k * -0.35 + Math.cos(t * 0.3 + i * 2) * 0.1 * k) * size); p.scale.setScalar((0.3 + k * 1.5) * size); (p.material as THREE.SpriteMaterial).opacity = 0.17 * Math.sin(Math.PI * Math.min(1, k * 1.1)) * (1 - k * 0.4); });
    },
    setState: async () => undefined, setHighlight: () => undefined,
    dispose() { root.removeFromParent(); card.dispose(); flames.dispose(); mat.dispose(); eg.dispose(); em.dispose(); puffs.forEach((p) => p.material.dispose()); },
  };
  return self;
}
