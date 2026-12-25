/**
 * The stuff the masonry kit is made of (art/scripts/masonry): its baked stone, timber, iron and cloth, and the light that falls
 * on it. Every fire, window and pool of a map is baked at load into a small volume of colour and direction (bakeLamps), with
 * the shadows its walls cast, so a hall can have fifty torches for the price of two texture reads. The same shader wets the
 * stone near the water, sends the water's caustics over it and dims what the party has not seen.
 */
import * as THREE from 'three';
import type { GameMap } from '@aoth/game-core';
import { withHeightFog } from './height-fog';

export interface Lamp { x: number; y: number; z: number; color: THREE.ColorRepresentation; power: number; reach: number; /** Light of the water: it moves. */ water?: boolean; /** Not all round but in a shaft: where it falls, and how wide it is there. */ beam?: { to: [number, number, number]; r: number } }

const blank3d = () => { const t = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); t.needsUpdate = true; return t; };
/** What every material of the kit reads; one board at a time. */
export const lampField = {
  lmTex: { value: blank3d() as THREE.Data3DTexture }, lmDir: { value: blank3d() as THREE.Data3DTexture },
  lmO: { value: new THREE.Vector3() }, lmS: { value: new THREE.Vector3(1, 1, 1) },
  lmSeen: { value: null as THREE.Texture | null }, lmWater: { value: -1e3 }, lmTime: { value: 0 }, lmOn: { value: 0 },
  /** The rock the map is cut from (EnvironmentDef.stone), and how far the kit's own colour gives way to it. */
  lmStone: { value: new THREE.Vector4(1, 1, 1, 0) },
  /** The fires the water mirrors: place and strength. */
  lmFire: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) },
};

export const LAMP_GLSL = /* glsl */ `
  uniform mediump sampler3D lmTex; uniform mediump sampler3D lmDir; uniform vec3 lmO; uniform vec3 lmS; uniform sampler2D lmSeen; uniform float lmWater; uniform float lmTime; uniform float lmOn; uniform vec4 lmStone;
  float lmPool(vec2 p) { return lmWater + texture2D(lmSeen, p / lmS.xz).g * 127.5 - 64.; } // the level of the water near there
  float lmHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float lmNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(lmHash(i), lmHash(i + vec2(1, 0)), f.x), mix(lmHash(i + vec2(0, 1)), lmHash(i + 1.), f.x), f.y); }
  float lmWeb(vec2 p) { // the net of light a rippling surface throws
    float t = lmTime * .55; vec2 q = p + vec2(lmNoise(p * 1.7 + t), lmNoise(p * 1.7 + 7. - t)) * .7;
    float a = 1. - abs(2. * lmNoise(q * 2.6 + t * .6) - 1.), b = 1. - abs(2. * lmNoise(q * 3.4 - t * .5 + 13.) - 1.);
    return pow(a * b, 5.) * 2.2;
  }`;

/** The edge of light that lifts a figure off a floor of its own colour: cold for the party, ember for what hunts it. */
const RIM = { hero: 'vec3(.40, .64, .84)', foe: 'vec3(1.35, .30, .12)' };
/** Puts the volume's light, the wet and the fog of war into a standard material. `wet`: 0 what never gets wet. */
export function lit<T extends THREE.MeshStandardMaterial>(m: T, key: string, wet = 1, rim?: keyof typeof RIM): T {
  m.userData['lamp'] = true;
  const own = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    own.call(m, sh, r);
    Object.assign(sh.uniforms, lampField);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLmP;\n#ifdef USE_FOLD\nattribute float fold; varying float vFold;\n#endif')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        { vec4 w = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          w = instanceMatrix * w;
        #endif
        vLmP = (modelMatrix * w).xyz; }
        #ifdef USE_FOLD
          vFold = fold;
        #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLmP;\n#ifdef USE_FOLD\nvarying float vFold;\n#endif\n' + LAMP_GLSL)
      .replace('#include <map_fragment>', `
        #ifdef USE_FOLD
          if (vLmP.y < vFold) discard; // a wall that has gone down to let the room be seen
        #endif
        #include <map_fragment>`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${/^(stone|pave-|cave|bedrock|ceremonial)/.test(key) ? 'diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), .75) * lmStone.rgb, lmStone.a);' : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float lmUp = vLmP.y - lmPool(vLmP.xz), lmDamp = ${wet.toFixed(2)} * (1. - smoothstep(.1, .85 + lmNoise(vLmP.xz * 2.3 + vLmP.y) * .9, lmUp));
        if (lmDamp > 0.) {
          float algae = lmDamp * smoothstep(.42, .72, lmNoise(vLmP.xz * 3.1 + vLmP.y * 1.7) * .6 + lmNoise(vLmP.xz * 9. - vLmP.y * 6.) * .4 + (1. - smoothstep(0., .5, lmUp)) * .3);
          diffuseColor.rgb *= mix(vec3(1.), vec3(.42, .47, .45), lmDamp);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.055, .085, .035) * (.6 + dot(diffuseColor.rgb, vec3(1.2))), algae * .8);
          roughnessFactor = mix(roughnessFactor, .2 + algae * .4, lmDamp * .85);
        }
        if (${wet.toFixed(2)} > .9) {
          float wall = 1. - smoothstep(.3, .6, abs(normalize(cross(dFdx(vLmP), dFdy(vLmP))).y)), own = dot(diffuseColor.rgb, vec3(1.1)); // the painted stone breaks every stain up
          diffuseColor.rgb *= mix(vec3(.70, .84, .92), vec3(1.), smoothstep(.5, 2.8, lmUp)); // cold with damp below, dry above
          float tide = lmUp - .46 - (lmNoise(vec2((vLmP.x + vLmP.z) * 1.7, 3.)) - .5) * .16; // where the water once stood
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .36, .31), smoothstep(.07, .01, abs(tide)) * (.2 + own * 1.1) * step(-8., lmUp) * .75);
          // lime the seepage leaves on a wall over the waterline, in runs
          float lime = smoothstep(.62, .8, lmNoise(vec2((vLmP.x + vLmP.z) * 5.5, vLmP.y * .7)) * .75 + lmNoise(vec2((vLmP.x + vLmP.z) * 17., vLmP.y * 2.3)) * .3) * smoothstep(.15, .7, lmUp) * (1. - smoothstep(1.3, 2.9, lmUp)) * (1. - smoothstep(.3, .6, abs(normalize(cross(dFdx(vLmP), dFdy(vLmP))).y)));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .36, .31), lime * (.2 + own * .8) * wall);
        }`)
      // the same for the moon: a puddle on a floor gives back a sheen, not a searchlight
      .replace('#include <lights_fragment_begin>', key.startsWith('pave-') ? `float lmGloss = material.roughness; material.roughness = max(lmGloss, .6);
        #include <lights_fragment_begin>
        material.roughness = lmGloss;` : '#include <lights_fragment_begin>')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (lmOn > 0.) {
          vec3 lmN = inverseTransformDirection(normal, viewMatrix), lmG = lmN;
          #ifndef FLAT_SHADED
            lmG = inverseTransformDirection(normalize(vNormal) * faceDirection, viewMatrix);
          #endif
          vec3 lmU = (vLmP + lmG * .17 - lmO) / lmS;
          vec4 lmC = texture(lmTex, lmU), lmD = texture(lmDir, lmU);
          lmC.rgb *= 1. + (lmNoise(vec2(lmTime * 3.1, dot(vLmP.xz, vec2(.21, .17)))) - .5) * .22 * (1. - lmD.a); // fires breathe
          vec3 d = lmD.xyz * 2. - 1.; float k = clamp(length(d), 0., 1.); d /= max(k, .001);
          float facing = mix(.5, max(dot(lmN, d), 0.) * 1.3 + .07, smoothstep(.05, .75, k));
          float web = lmD.a * smoothstep(3.4, .2, lmUp) * lmWeb(vLmP.xz + vLmP.y * vec2(.6, .4));
          vec3 lamp = lmC.rgb * facing + lmC.rgb * web * 1.6;
          lamp /= 1. + ${rim ? .3 : .13} * max(lamp.r, max(lamp.g, lamp.b)); // a pale dress or a coping by a fire keeps its folds
          ${key === 'bedrock' ? 'lamp *= .22; // the wall that is cut down for the view still keeps the halls\' fires from it' : ''}
          reflectedLight.directDiffuse += lamp * material.diffuseColor;
          vec3 V = normalize(cameraPosition - vLmP), Hh = normalize(V + d);
          float gloss = 1. - material.roughness, sharp = exp2(2. + min(gloss, .6) * 8.); // a puddle gives a fire back as a glow, not as a sun
          vec3 glint = lmC.rgb * k * pow(max(dot(lmN, Hh), 0.), sharp) * (sharp + 8.) * .011 * (.35 + gloss * gloss * 1.6) * step(0., dot(lmG, d) + .2);
          glint = mix(glint, vec3(max(glint.r, glint.b)), .16); // on dark slate a pure orange reads as blood, a yellower one as mustard
          reflectedLight.directSpecular += glint / (1. + 16. * max(glint.r, max(glint.g, glint.b))); // held down whole, so that it keeps the fire's colour
          float open = mix(.3, 1., lmC.a);
          reflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= open;
        }`)
      .replace('#include <opaque_fragment>', `${rim ? `if (lmOn > 0.) outgoingLight += (${RIM[rim]} * .85 + diffuseColor.rgb * .8) * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6) * smoothstep(-.35, .5, normal.y);` : ''}
        if (lmOn > 0. && lmWater > -100.) { // the damp that lies over the water and laps the foot of the walls
          float veil = smoothstep(1.9, .1, lmUp) * smoothstep(-.5, .1, lmUp) * (.35 + .9 * lmNoise(vLmP.xz * .7 + vec2(lmTime * .06, vLmP.y * .8 - lmTime * .04)));
          outgoingLight = mix(outgoingLight, vec3(.03, .12, .125), min(veil * .3, .45));
        }
        if (lmOn > 0.) outgoingLight *= texture2D(lmSeen, vLmP.xz / lmS.xz).r;
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `mason-${key}${rim ?? ''}`;
  return withHeightFog(m);
}

/** A copy of a kit material that can thin out from a height up, for a pillar that stands before somebody. `left`: x how much of it is left, y that height. */
export function veiled(m: THREE.MeshStandardMaterial, left: { value: THREE.Vector2 }) {
  const v = m.clone(), key = m.customProgramCacheKey();
  v.onBeforeCompile = (sh, r) => {
    m.onBeforeCompile.call(v, sh, r);
    sh.uniforms['lmLeft'] = left;
    sh.fragmentShader = 'uniform vec2 lmLeft;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
      if (lmLeft.x < .99 && vLmP.y > lmLeft.y && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) > lmLeft.x) discard;
      #include <map_fragment>`);
  };
  v.userData = { ...m.userData, veil: true };
  v.customProgramCacheKey = () => `${key}-veiled`;
  return v;
}

/** Figures, props and whatever else stands in the halls: the same light on materials that are not the kit's. `edged`: with that edge of light, which only the dark needs. */
export function lampLit(root: THREE.Object3D, edged = true) {
  for (const top of root.children) top.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as THREE.MeshStandardMaterial[]) {
      if (!m.isMeshStandardMaterial || m.transparent || m.userData['lamp']) continue;
      lit(m, m.customProgramCacheKey(), 0, edged ? top.userData['rim'] as keyof typeof RIM | undefined : undefined);
      m.needsUpdate = true;
    }
  });
}

export interface Flame { x: number; y: number; z: number; /** Height of the tongue. */ size: number; /** 0: only the glow in the air, for candles that have their own. */ tongue: number; /** The wall cell it burns in: it goes out when that wall goes down. */ cell?: number }
/** Every fire of a map in one draw: tongues that lick and breathe, and the glow they put in the damp air. Unseen ones stay dark. */
export function flames(all: Flame[], color: THREE.ColorRepresentation = '#ff9a40') {
  const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1);
  g.index = quad.index; g.setAttribute('position', quad.attributes['position']!);
  g.setAttribute('at', new THREE.InstancedBufferAttribute(Float32Array.from(all.flatMap((f) => [f.x, f.y, f.z, f.size])), 4));
  g.setAttribute('tongue', new THREE.InstancedBufferAttribute(Float32Array.from(all, (f) => f.tongue), 1));
  g.instanceCount = all.length;
  const m = new THREE.ShaderMaterial({
    uniforms: { ...lampField, tint: { value: new THREE.Color(color) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 at; attribute float tongue; varying vec2 vP; varying float vTongue; varying vec3 vAt;
      void main() {
        vP = position.xy * 5. + vec2(0., .6); vTongue = tongue; vAt = (modelMatrix * vec4(at.xyz, 1.)).xyz; // in tongues: x to the side, y up from the embers
        vec4 v = viewMatrix * vec4(vAt, 1.); v.xy += vP * at.w;
        gl_Position = projectionMatrix * v;
        v.z += at.w * 1.1; vec4 n = projectionMatrix * v; gl_Position.z = n.z / n.w * gl_Position.w; // the glow is not cut by what stands beside it
      }`,
    fragmentShader: `varying vec2 vP; varying float vTongue; varying vec3 vAt; uniform vec3 tint;
      ${LAMP_GLSL}
      void main() {
        float seed = lmHash(vAt.xz) * 40., t = lmTime, breath = .86 + .28 * lmNoise(vec2(t * 3.3, seed));
        float d = length((vP - vec2(0., .35)) * vec2(1., .9)), glow = pow(max(0., 1. - d / 2.3), 3.) * .2 * breath;
        vec3 c = tint * glow;
        if (vTongue > 0. && vP.y > -.15 && vP.y < 1.5 && abs(vP.x) < .8) {
          float y = vP.y / (1.05 * breath), up = clamp(y, 0., 1.);
          float n = lmNoise(vec2(vP.x * 3.4 + seed, vP.y * 2.6 - t * 3.4)) * .65 + lmNoise(vec2(vP.x * 8. - seed, vP.y * 5.5 - t * 6.1)) * .35;
          float w = .46 * pow(1. - up, .75) * smoothstep(-.14, .16, y) + .02;
          float body = 1. - smoothstep(.25, 1., abs(vP.x + (n - .5) * up * .9) / w + max(0., y - .55) * n * 1.7);
          body *= 1. - smoothstep(.8, 1.15, y);
          c += mix(tint * vec3(1., .42, .16), tint * .35 + vec3(.65, .55, .3), body * body) * body * (1.45 - up * .5);
        }
        gl_FragColor = vec4(c * texture2D(lmSeen, vAt.xz / lmS.xz).r, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'vault-flames'; mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.raycast = () => {};
  return mesh;
}

const DIR = '/assets/textures/masonry/';
function tex(file: string, colour = false, dir = DIR) {
  const t = new THREE.TextureLoader().load(`${dir}${file}.webp`);
  t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Colour, normal and packed occlusion-roughness-metal of a baked set. `down`: a normal map whose green runs against v. */
const set = (name: string, down: boolean) => {
  const orm = tex(`${name}-orm`);
  return { map: tex(`${name}-color`, true), normalMap: tex(`${name}-normal`), normalScale: new THREE.Vector2(1, down ? -1 : 1), aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1 };
};

const made = new Map<string, THREE.Material>();
/** Cast iron and copper: the rock's own grain, from three sides of the piece as it was made, for the soot in it and where hands have rubbed it bright. */
function metal(gloss: number, metalness: number) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, color: new THREE.Color(2.3, 2.3, 2.3), map: tex('rock', true, '/assets/textures/ground/'), roughness: 1 - gloss, metalness });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMtP; varying vec3 vMtN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMtP = position; vMtN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMtP; varying vec3 vMtN; float mtG;')
      .replace('#include <map_fragment>', `
        { vec3 n = pow(abs(normalize(vMtN)), vec3(4.)), p = vMtP * 1.15; n /= n.x + n.y + n.z; const vec3 l = vec3(.3, .6, .1);
          mtG = smoothstep(.12, .62, dot(texture2D(map, p.zy).rgb, l) * n.x + dot(texture2D(map, p.xz).rgb, l) * n.y + dot(texture2D(map, p.xy).rgb, l) * n.z);
          diffuseColor.rgb *= .5 + .8 * mtG; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + .42 - .6 * mtG, .16, 1.);');
  };
  return m;
}
/** What fills the glass: light through a liquid, deeper towards its middle, with bubbles that climb (or rise and burst, seen from above).
 *  `tint`: a colour of its own and how far it has taken over; `boil`: how hard it goes. */
export function fluidMaterial(tint = { value: new THREE.Vector4(0, 0, 0, 0) }, boil = { value: 1 }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, color: new THREE.Color(0.5, 0.5, 0.5), roughness: 0.2 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { flTint: tint, flBoil: boil });
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 flTint; uniform float flBoil;').replace('#include <emissivemap_fragment>', `
      { vec3 V = normalize(cameraPosition - vLmP), c = mix(vColor.rgb * 2., flTint.rgb, flTint.a), side = normalize(cross(vec3(0., 1., 0.), V));
        float open = step(.75, inverseTransformDirection(normal, viewMatrix).y), n = abs(dot(normal, normalize(vViewPosition))), b = 0.; // a wide face to the sky boils from under it
        vec2 q = mix(vec2(dot(vLmP, side), vLmP.y) * 10., vLmP.xz * 3.6, open);
        for (int i = 0; i < 3; i++) {
          float k = float(i); vec2 p = q * (1. + k * .6) + vec2(k * 3.7, -lmTime * (.7 + .5 * k) * flBoil * (1. - open)), at = floor(p); float h = lmHash(at + k * 17.), life = mix(1., fract(lmTime * (.25 + .5 * fract(h * 53.)) * flBoil + h * 9.), open);
          float r = (.10 + .20 * fract(h * 7.)) * mix(1., 1.5 * sqrt(life), open), d = length(fract(p) - .5 - (vec2(fract(h * 17.), fract(h * 31.)) - .5) * .4);
          b += step(.52, h) * (smoothstep(r, r * .8, d) - .7 * smoothstep(r * .8, r * .45, d)) * mix(1., smoothstep(1., .85, life), open);
        }
        float swirl = lmNoise(q * .22 + vec2(lmTime * .13 * flBoil, -lmTime * .09)) * .6 + lmNoise(q * .55 - lmTime * .17 * flBoil) * .4;
        diffuseColor.rgb = c * .22;
        totalEmissiveRadiance += c * c * (mix(.32 + .55 * pow(n, .8), .5, open) * mix(.55 + .8 * swirl, .10 + 1.9 * swirl * swirl, open) + b * mix(.55, .4, open)); }`);
  };
  m.customProgramCacheKey = () => 'fluid';
  return lit(m, 'fluid', 0);
}
/** The baked limestone, a shade darker and colder: its warmth has to come from the fires. */
const STONE = new THREE.Color(0.74, 0.79, 0.88);
/** The material a slot of a mason_ piece stands for (lay.py). Tints are stored at half there. `fold`: for walls that go down. */
export function masonSlot(name: string, fold = false): THREE.MeshStandardMaterial {
  const key = name + (fold ? '-fold' : '');
  let m = made.get(key) as THREE.MeshStandardMaterial | undefined;
  if (m) return m;
  const tint = new THREE.Color(2, 2, 2), base = { vertexColors: true, color: tint };
  if (name === 'glow') { // light itself; the folded walls' own is clipped with them
    m = new THREE.MeshStandardMaterial({ ...base, color: 0x000000, roughness: 1 });
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vColor.rgb * 5.;'); };
  } else if (name === 'stone' || name === 'wood') m = new THREE.MeshStandardMaterial({ ...base, ...set(name, true), ...(name === 'stone' ? { color: STONE.clone().multiplyScalar(2) } : { color: tint.multiplyScalar(1.25), metalness: 0.45 }) }); // old iron keeps some colour of its own: there is little here for it to mirror
  else if (name === 'cloth') m = new THREE.MeshStandardMaterial({ ...base, map: tex('cloth', true), roughness: 0.92, side: THREE.DoubleSide });
  else if (name === 'ceremonial') m = new THREE.MeshStandardMaterial({ ...base, ...set('pave-ceremonial', false) });
  else if (name === 'rock') return bedrockMaterial();
  else if (name === 'cave') m = rockMaterial(new THREE.Color(3.1, 3.0, 2.85), true); // twice over for the kit's colours, and warmer than the crags outside
  else if (name === 'iron') m = metal(0.48, 0.5);
  else if (name === 'copper') m = metal(0.56, 0.55);
  else if (name === 'glass') { // seen at its edges and where a lamp catches it
    m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.08, transparent: true, depthWrite: false });
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ndiffuseColor.a = mix(.10, .60, pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.));'); };
  } else if (name === 'fluid') { m = fluidMaterial(); made.set(key, m); return m; }
  else if (name === 'brass') m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.34, metalness: 0.85 });
  else if (name === 'blood') m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.14 });
  else m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.9 });
  if (fold) m.defines = { ...m.defines, USE_FOLD: 1 };
  made.set(key, lit(m, key, ['glow', 'cloth', 'glass', 'iron', 'copper'].includes(name) ? 0 : 1));
  return m;
}
export function pavingMaterial(kind: string) {
  const key = `pave-${kind}`;
  // the two darkest rocks are lifted a little: a floor has to show who stands on it
  if (!made.has(key)) made.set(key, lit(new THREE.MeshStandardMaterial({ ...set(key, false), color: kind === 'ceremonial' ? new THREE.Color(0.42, 0.53, 0.6) : STONE.clone().multiplyScalar(kind === 'setts' ? 1.9 : kind === 'quayside' ? 1.35 : 1) }), key, 0.6));
  return made.get(key) as THREE.MeshStandardMaterial;
}
/** The living rock, laid on from three sides because it falls too steeply for one flat projection; its tone is its relief too. */
export function bedrockMaterial() {
  if (!made.has('bedrock')) made.set('bedrock', lit(rockMaterial(), 'bedrock', 0));
  return made.get('bedrock') as THREE.MeshStandardMaterial;
}
/** `near`: seen from close by, its relief is read from the picture itself and not from one pixel to the next. */
function rockMaterial(color = new THREE.Color(1.3, 1.36, 1.44), near = false) {
    const m = new THREE.MeshStandardMaterial({ map: tex('rock', true, '/assets/textures/ground/'), vertexColors: true, color, roughness: 0.95 });
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
        vec3 rkW = inverseTransformDirection(normalize(vNormal), viewMatrix), rkN = pow(abs(rkW), vec3(4.)), rkP = vLmP * .3; rkN /= rkN.x + rkN.y + rkN.z;
        vec3 rkC = texture2D(map, rkP.zy).rgb * rkN.x + texture2D(map, rkP.xz).rgb * rkN.y + texture2D(map, rkP.xy).rgb * rkN.z;
        float rkH = dot(rkC, vec3(.3, .6, .1)); rkC = mix(vec3(rkH), rkC, .55); // no sun down here: little of its moss and rust
        diffuseColor.rgb *= rkC * (.55 + ${near ? '.03' : '.6'} * smoothstep(.2, .9, rkW.y)); // ledges catch the light, the risers between them stay dark; near by, the lamps do it alone`)
        .replace('#include <normal_fragment_maps>', near ? `
        { vec3 rkA = step(max(rkN.yzx, rkN.zxy), rkN), rkU = rkA.x > .5 ? vec3(0., 0., 1.) : vec3(1., 0., 0.), rkV = rkA.y > .5 ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
          vec2 rkQ = vec2(dot(rkP, rkU), dot(rkP, rkV)); const vec3 rkL = vec3(.3, .6, .1); const float rkE = .004;
          float rk0 = dot(texture2D(map, rkQ).rgb, rkL), rkX = dot(texture2D(map, rkQ + vec2(rkE, 0.)).rgb, rkL) - rk0, rkY = dot(texture2D(map, rkQ + vec2(0., rkE)).rgb, rkL) - rk0;
          vec3 rkG = rkU * rkX + rkV * rkY; rkG -= rkW * dot(rkG, rkW);
          normal = normalize(normal - (viewMatrix * vec4(rkG, 0.)).xyz * 3.2); }` : `
        { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), r0 = cross(q1, normal), r1 = cross(normal, q0); float det = dot(q0, r0);
          normal = normalize(abs(det) * normal - .08 * sign(det) * (dFdx(rkH) * r0 + dFdy(rkH) * r1)); }`);
    };
    m.customProgramCacheKey = () => (near ? 'cave' : 'bedrock');
    return m;
}

/** What runs from the outfalls: a sheet that bends over the lip, streaked and thinning as it drops, and the foam where it lands. `y` is the lip, `to` the water's face. */
export function falls(all: { x: number; y: number; z: number; turn: number; /** As many times the width of a gutter's. */ broad?: number }[], level: (p: { x: number; z: number; turn: number }) => number) {
  const pos: number[] = [], uv: number[] = [], foam: number[] = [], idx: number[] = [], N = 14, C = 6;
  for (const p of all) {
    const c = Math.cos(p.turn), s = Math.sin(p.turn), to = level(p), drop = p.y - to, broad = p.broad ?? 1, pool = broad > 1 ? 3 : 1.3;
    const add = (x: number, y: number, z: number, u: number, v: number, f: number) => { pos.push(p.x + x * c + z * s, y, p.z - x * s + z * c); uv.push(u, v); foam.push(f); };
    const grid = (rows: number, cols: number, at: (i: number, k: number) => void) => {
      const b = pos.length / 3;
      for (let k = 0; k <= rows; k++) for (let i = 0; i <= cols; i++) at(i, k);
      for (let k = 0; k < rows; k++) for (let i = 0; i < cols; i++) { const q = b + k * (cols + 1) + i; idx.push(q, q + 1, q + cols + 1, q + 1, q + cols + 2, q + cols + 1); }
    };
    grid(N, C, (i, k) => {
      const u = i / C, t = Math.max(0, k - 2) / (N - 2), w = (0.36 - 0.12 * Math.sqrt(t) / broad) * broad, d = drop * t * t;
      add((u - 0.5) * w, p.y + 0.02 - d, (k < 2 ? -0.24 + k * 0.1 : -0.04 + 0.26 * t) + 0.05 * Math.sin(u * Math.PI) * (broad > 1 ? 1 + Math.sin(u * 21) * 0.6 : 1), u, d, broad > 1 ? 0.25 : 0);
    });
    grid(1, 1, (i, k) => add((i - 0.5) * pool, to + 0.02, 0.22 + (k - 0.5) * pool, i, k, broad > 1 ? 2 : 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('foam', new THREE.Float32BufferAttribute(foam, 1)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms: lampField, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute float foam; varying vec2 vQ; varying float vFoam; varying vec3 vP; void main() { vQ = uv; vFoam = foam; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vQ; varying float vFoam; varying vec3 vP;
      ${LAMP_GLSL}
      void main() {
        float white, body;
        if (vFoam > .5) {
          vec2 q = vQ * 2. - 1.; float d = length(q), a = atan(q.y, q.x);
          float n = lmNoise(vec2(cos(a), sin(a)) * 3.2 + vec2(d * 5. - lmTime * 2.2)) * .6 + lmNoise(q * 9. - lmTime * .7) * .4;
          float ring = .5 + .5 * sin(d * 24. - lmTime * 4.5 + n * 5.); // ripples that run out from a soft boil
          white = mix(.35, .9, n) * smoothstep(.6, 0., d) + ring * .3; body = (smoothstep(.5, 0., d) * (.25 + .5 * n) + ring * n * .32) * smoothstep(1., .35, d) * vFoam;
        } else {
          float fall = sqrt(max(vQ.y, 0.)) * 3.4 - lmTime * 2.7; // it gathers speed, so the streaks draw out
          float big = step(.1, vFoam), wx = vQ.x * (1. + big * .5), n = lmNoise(vec2(wx * 9. + vP.x * 3., fall)) * .6 + lmNoise(vec2(wx * 23., fall * 1.9)) * .4, side = smoothstep(0., .2 - big * .13, vQ.x) * smoothstep(1., .8 + big * .13, vQ.x);
          white = smoothstep(.35, .85, n + vQ.y * .16); body = side * (.42 + big * .3 + (.5 - big * .22) * white) * mix(1., smoothstep(.12, .5, n), min(vQ.y * .7, .9) * (1. - big * .7)); // and tears into threads
        }
        gl_FragColor = vec4(mix(vec3(.03, .17, .17), vec3(.3, .5, .49) * (1. + step(.1, vFoam) * step(vFoam, .5) * .9), white) * texture2D(lmSeen, vP.xz / lmS.xz).r, body);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'falls'; mesh.raycast = () => {}; mesh.renderOrder = 3;
  return { mesh, dispose() { g.dispose(); m.dispose(); } };
}

// ---------------------------------------------------------------- the light volume
/** Texels to a cell, across and up. */
const FINE = 3;
/** How much of a shaft of light passes a point: whole along its axis, nothing outside it. */
function within(l: Lamp, x: number, y: number, z: number) {
  const { to, r } = l.beam!, ax = to[0] - l.x, ay = to[1] - l.y, az = to[2] - l.z, long = Math.hypot(ax, ay, az), px = x - l.x, py = y - l.y, pz = z - l.z;
  const off = Math.hypot(py * az - pz * ay, pz * ax - px * az, px * ay - py * ax) / long;
  return 0.2 * (1 - THREE.MathUtils.smoothstep(off, r * 0.7, r * 1.25));
}
/** The dust in those shafts, one pale column each: thick along its middle, gone at both ends. */
export function shafts(lamps: Lamp[]) {
  const group = new THREE.Group(), m = new THREE.ShaderMaterial({
    uniforms: lampField, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vUp; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vUp = uv.y; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vUp;
      ${LAMP_GLSL}
      void main() {
        float body = pow(abs(dot(normalize(vN), normalize(vV))), 2.2), dust = .55 + .6 * lmNoise(vec2(dot(vP.xz, vec2(.9, -.7)) * 2.4 + lmTime * .05, vP.y * .8 - lmTime * .07)) * lmNoise(vP.xz * 1.3 + vP.y);
        gl_FragColor = vec4(vec3(.34, .52, .60) * body * dust * smoothstep(0., .3, vUp) * smoothstep(1., .55, vUp) * .34 * texture2D(lmSeen, vP.xz / lmS.xz).r, 1.);
        #include <colorspace_fragment>
      }`,
  });
  group.name = 'vault-shafts';
  for (const l of lamps) if (l.beam) {
    const from = new THREE.Vector3(l.x, l.y, l.z), axis = from.clone().sub(new THREE.Vector3(...l.beam.to)), long = axis.length();
    const g = new THREE.CylinderGeometry(l.beam.r * 0.62, l.beam.r * 1.1, long, 32, 6, true), mesh = new THREE.Mesh(g, m);
    mesh.position.set(...l.beam.to).addScaledVector(axis, 0.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
    mesh.name = 'vault-shaft'; mesh.renderOrder = 6; mesh.raycast = () => {}; group.add(mesh);
  }
  return { group, dispose() { m.dispose(); for (const c of group.children) (c as THREE.Mesh).geometry.dispose(); } };
}

/**
 * Bakes the lamps' light over the board. `solid(x, y, z)` says what stops it. Colour and how open to the air a point is go to
 * one texture, the direction most of the light comes from (and how much of it is the water's) to the other.
 */
export function bakeLamps(map: GameMap, lamps: Lamp[], solid: (x: number, y: number, z: number) => boolean) {
  let high = 0;
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) high = Math.max(high, map.levelAt(x, y));
  const y0 = map.minLevel * 0.5 - 0.7, top = high * 0.5 + 3.7;
  const nx = map.width * FINE, nz = map.height * FINE, ny = Math.ceil((top - y0) * FINE), n = nx * ny * nz;
  // what stops light, twice as fine
  const G = FINE * 2, gx = map.width * G, gz = map.height * G, gy = ny * 2, wall = new Uint8Array(gx * gy * gz);
  for (let k = 0; k < gz; k++) for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) if (solid((i + 0.5) / G, y0 + (j + 0.5) / G, (k + 0.5) / G)) wall[(k * gy + j) * gx + i] = 1;
  const blocked = (x: number, y: number, z: number) => {
    const i = Math.floor(x * G), j = Math.floor((y - y0) * G), k = Math.floor(z * G);
    return i >= 0 && j >= 0 && k >= 0 && i < gx && j < gy && k < gz && wall[(k * gy + j) * gx + i] === 1;
  };
  const rgb = new Float32Array(n * 3), dir = new Float32Array(n * 3), lum = new Float32Array(n), wet = new Float32Array(n);
  const stone = new Uint8Array(n);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (blocked((i + 0.5) / FINE, y0 + (j + 0.5) / FINE, (k + 0.5) / FINE)) stone[(k * ny + j) * nx + i] = 1;
  const c = new THREE.Color();
  for (const l of lamps) {
    c.set(l.color);
    const bright = (c.r * 0.3 + c.g * 0.55 + c.b * 0.15) || 1, R = l.reach;
    const i0 = Math.max(0, Math.floor((l.x - R) * FINE)), i1 = Math.min(nx - 1, Math.ceil((l.x + R) * FINE)), k0 = Math.max(0, Math.floor((l.z - R) * FINE)), k1 = Math.min(nz - 1, Math.ceil((l.z + R) * FINE));
    const j0 = Math.max(0, Math.floor((l.y - R - y0) * FINE)), j1 = Math.min(ny - 1, Math.ceil((l.y + R - y0) * FINE));
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = (i + 0.5) / FINE, py = y0 + (j + 0.5) / FINE, pz = (k + 0.5) / FINE, dx = l.x - px, dy = l.y - py, dz = l.z - pz, d = Math.hypot(dx, dy, dz);
      if (d >= R || blocked(px, py, pz)) continue;
      const steps = Math.ceil(d * G * 0.6), clear = Math.min(1, 0.3 / d); // the first stretch out of a wall lamp is always free
      let free = 1;
      for (let s = 1; s < steps && free > 0; s++) { const t = s / steps; if (t < 1 - clear && blocked(px + dx * t, py + dy * t, pz + dz * t)) free -= 0.5; }
      if (free <= 0) continue;
      const f = 1 - (d / R) ** 2, a = l.power * free * (l.beam ? within(l, px, py, pz) : f * f / (0.35 + d * d)), q = (k * ny + j) * nx + i;
      rgb[q * 3]! += c.r * a; rgb[q * 3 + 1]! += c.g * a; rgb[q * 3 + 2]! += c.b * a;
      const w = a * bright; lum[q]! += w; if (l.water) wet[q]! += w;
      dir[q * 3]! += dx / (d + 0.05) * w; dir[q * 3 + 1]! += dy / (d + 0.05) * w; dir[q * 3 + 2]! += dz / (d + 0.05) * w;
    }
  }
  // a flame is not a point: the edge of its shadow is as soft as this one step to each side
  for (const step of [1, nx * ny]) for (const [f, size] of [[rgb, 3], [dir, 3], [lum, 1], [wet, 1]] as const) {
    const was = f.slice();
    for (let k = 1; k < nz - 1; k++) for (let j = 0; j < ny; j++) for (let i = 1; i < nx - 1; i++) {
      const q = (k * ny + j) * nx + i;
      if (stone[q]) continue;
      const a = stone[q - step] ? q : q - step, b = stone[q + step] ? q : q + step;
      for (let c = 0; c < size; c++) f[q * size + c] = was[q * size + c]! * 0.4 + (was[a * size + c]! + was[b * size + c]!) * 0.3;
    }
  }
  // points inside the stone take their free neighbours' light, so a wall's face never reads the dark behind it
  const colour = new Uint16Array(n * 4), towards = new Uint8Array(n * 4), half = THREE.DataUtils.toHalfFloat;
  const at = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
  const AROUND = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const q = at(i, j, k), px = (i + 0.5) / FINE, py = y0 + (j + 0.5) / FINE, pz = (k + 0.5) / FINE;
    let r = rgb[q * 3]!, g = rgb[q * 3 + 1]!, b = rgb[q * 3 + 2]!, x = dir[q * 3]!, y = dir[q * 3 + 1]!, z = dir[q * 3 + 2]!, s = lum[q]!, w = wet[q]!, m = 1;
    if (stone[q]) {
      // of its two sides the brighter counts: a parapet beside a fire is lit right across. Which face the light reaches, its direction tells
      m = 0;
      for (const [dx, dy, dz] of AROUND) for (const far of [1, 2]) {
        const ii = i + dx * far, jj = j + dy * far, kk = k + dz * far;
        if (ii < 0 || jj < 0 || kk < 0 || ii >= nx || jj >= ny || kk >= nz || stone[at(ii, jj, kk)]) continue;
        const o = at(ii, jj, kk), v = lum[o]! + 1e-4; m += v; r += rgb[o * 3]! * v; g += rgb[o * 3 + 1]! * v; b += rgb[o * 3 + 2]! * v; x += dir[o * 3]! * v; y += dir[o * 3 + 1]! * v; z += dir[o * 3 + 2]! * v; s += lum[o]! * v; w += wet[o]! * v;
        break;
      }
      m = m || 1;
    }
    let open = 0; // how much stone stands round it: the dark of corners, stairwells and alcoves
    for (const [dx, dy, dz] of AROUND) for (const h of [0.45, 1.1]) if (!blocked(px + dx * h, py + Math.max(dy, -0.2) * h, pz + dz * h)) open++;
    colour.set([half(Math.min(r / m, 60)), half(Math.min(g / m, 60)), half(Math.min(b / m, 60)), half(open / 12)], q * 4);
    const e = s > 1e-5 ? 127 / s : 0;
    towards.set([128 + x * e, 128 + y * e, 128 + z * e, s > 1e-5 ? 255 * w / s : 0], q * 4);
  }
  const volume = (data: Uint16Array | Uint8Array, type: THREE.TextureDataType) => {
    const t = new THREE.Data3DTexture(data as Uint8Array<ArrayBuffer>, nx, ny, nz);
    t.format = THREE.RGBAFormat; t.type = type; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    return t;
  };
  const light = volume(colour, THREE.HalfFloatType), way = volume(towards, THREE.UnsignedByteType);
  lampField.lmTex.value = light; lampField.lmDir.value = way; lampField.lmOn.value = 1;
  lampField.lmO.value.set(0, y0, 0); lampField.lmS.value.set(map.width, ny / FINE, map.height);
  return {
    /** Light at a point, for what is not made of the kit's materials. */
    at(x: number, y: number, z: number, out: THREE.Color) {
      const i = Math.floor(x * FINE), j = Math.floor((y - y0) * FINE), k = Math.floor(z * FINE);
      if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return out.setRGB(0, 0, 0);
      const q = at(i, j, k) * 3;
      return out.setRGB(rgb[q]!, rgb[q + 1]!, rgb[q + 2]!);
    },
    dispose() { lampField.lmOn.value = 0; light.dispose(); way.dispose(); },
  };
}
