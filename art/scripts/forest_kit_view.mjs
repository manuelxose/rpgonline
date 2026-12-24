// Neutral-light three.js captures of the forest kit, read with the same loaders as the game (meshopt + KTX2). No dev server needed.
//   node art/scripts/forest_kit_view.mjs [--raw] [--out=dir] [--jpg] [shot ...]      no shot = all; --raw = the PNG build of forest_kit.py --raw
// It also applies the COLOR_0 contract the way the game must: never as colour, B as occlusion, leaf normals not flipped on back faces.
import { chromium } from '@playwright/test';
import { createReadStream, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), args = process.argv.slice(2);
const opt = (k) => args.find((a) => a.startsWith(`--${k}`)), raw = !!opt('raw'), jpg = !!opt('jpg');
const out = join(ROOT, opt('out=')?.slice(6) ?? 'test-results/forest_kit/view'), glb = raw ? 'test-results/forest_kit/forest_kit_raw.glb' : 'apps/web/public/assets/models/environment/caravan/forest_kit.glb';
mkdirSync(out, { recursive: true });

const TREES = ['oak_a', 'oak_b', 'beech_a', 'fir_a', 'fir_b', 'snag_a', 'snag_b', 'sapling_a', 'sapling_b'];
const LOW = ['bush_hazel_a', 'bush_hazel_b', 'bush_bramble', 'fern_a', 'fern_b', 'fern_c', 'grass_a', 'grass_b', 'grass_c', 'weeds_a', 'weeds_b', 'flowers_a', 'leaf_pile', 'mushrooms_a', 'mushrooms_b'];
const DEAD = ['trunk_great', 'trunk_felled', 'log_a', 'log_b', 'stump_a', 'stump_axe', 'branch_a', 'branch_b', 'branch_c', 'stakes', 'root_surface_a', 'root_surface_b'];
const row = (names, gap, x0 = 0, z = 0, suffix = '') => names.map((n, i) => ({ n: n + suffix, x: x0 + (i - (names.length - 1) / 2) * gap, z }));
const single = (n, cam, at, fov = 32, more = {}) => ({ put: [{ n, x: 0, z: 0 }], cam, at, fov, ...more });
let seed = 7; const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
const scatter = (names, n, r, hole = 0, c = [0, 0]) => Array.from({ length: n }, () => { const a = rnd(0, 6.283), d = Math.sqrt(rnd(hole * hole, r * r)); return { n: names[Math.floor(rnd(0, names.length))], x: c[0] + Math.cos(a) * d, z: c[1] + Math.sin(a) * d, yaw: rnd(0, 6.283), s: rnd(.8, 1.2) }; });
const grove = () => { seed = 7; return [
  { n: 'oak_b', x: -3.6, z: -3.0 }, { n: 'beech_a', x: 2.6, z: -5.2, yaw: 1 }, { n: 'fir_a', x: -7.0, z: -6.5 }, { n: 'fir_b', x: 6.6, z: -4.0, yaw: 2 }, { n: 'oak_a', x: 7.2, z: 2.2, yaw: 2.4 }, { n: 'snag_b', x: -7.6, z: 1.4, yaw: .6 }, { n: 'sapling_a', x: .2, z: -3.2 }, { n: 'sapling_b', x: -6.0, z: -1.2 },
  { n: 'fir_a_lod1', x: -2.2, z: -9.0, yaw: 2 }, { n: 'oak_a_lod1', x: 6.2, z: -9.4, yaw: 4 }, { n: 'beech_a_lod2', x: -11, z: -11 }, { n: 'fir_a_lod2', x: 1.6, z: -13 }, { n: 'oak_b_lod2', x: 11, z: -12 }, { n: 'fir_b_lod2', x: -6, z: -14 },
  { n: 'trunk_great', x: 1.4, z: 1.0, yaw: .35 }, { n: 'stump_a', x: -3.4, z: 2.6 }, { n: 'log_a', x: 4.2, z: 3.6, yaw: 2.2 }, { n: 'branch_a', x: -1.6, z: 4.0, yaw: 1.1 }, { n: 'root_surface_a', x: -2.4, z: -1.6, yaw: 3 }, { n: 'mushrooms_a', x: -2.7, z: 2.4 }, { n: 'mushrooms_b', x: 2.8, z: 2.4 }, { n: 'bush_hazel_a', x: -5.4, z: 3.6 }, { n: 'bush_hazel_b', x: 4.0, z: -2.8 }, { n: 'bush_bramble', x: 6.0, z: 4.6 }, { n: 'bush_bramble', x: -.8, z: -5.0, yaw: 2 },
  ...scatter(['fern_a', 'fern_b', 'fern_c', 'fern_a'], 34, 8, 1.5), ...scatter(['grass_a', 'grass_b', 'grass_c', 'grass_a'], 170, 9), ...scatter(['weeds_a', 'weeds_b', 'flowers_a', 'leaf_pile'], 34, 8)]; };
const man = { n: 'man', x: 0, z: 0 };
const SHOTS = {
  trees: { put: [...row(TREES, 6.2), { n: 'man', x: -28, z: 0 }], cam: [0, 5, 74], at: [0, 3.9, 0], fov: 8, size: [2400, 420] },
  lods: { put: [...row(['oak_a', 'oak_a_lod1', 'oak_a_lod2'], 6.4, -22), ...row(['beech_a', 'beech_a_lod1', 'beech_a_lod2'], 5.6, -3.6), ...row(['fir_a', 'fir_a_lod1', 'fir_a_lod2'], 4.6, 12), ...row(['snag_a', 'snag_a_lod1', 'snag_a_lod2'], 4.8, 25)], cam: [0, 5, 80], at: [0, 3.9, 0], fov: 10.5, size: [2400, 420] },
  low: { put: [...row(LOW.slice(0, 5), 1.75, 0, -1.1), ...row(LOW.slice(5, 10), 1.3, 0, .55), ...row(LOW.slice(10), 1.2, 0, 1.75)], cam: [0, 4.6, 7.6], at: [0, .35, -.05], fov: 31, size: [1800, 1000] },
  dead: { put: [{ n: 'trunk_great', x: -3.4, z: -2.2 }, { n: 'trunk_felled', x: 3.8, z: -2.4 }, ...row(DEAD.slice(2, 7), 2.3, 0, 1.2), ...row(DEAD.slice(7), 2.4, 0, 3.6)], cam: [0, 8.6, 13.5], at: [0, .2, .3], fov: 32, size: [2000, 1000] },
  oak_a: single('oak_a', [0, 4.5, 17], [0, 3.6, 0], 27, { size: [1000, 1000], man }), oak_b: single('oak_b', [0, 4.2, 17], [0, 3.1, 0], 27, { size: [1000, 1000] }), beech_a: single('beech_a', [0, 4.8, 18], [0, 4.1, 0], 28, { size: [1000, 1000] }),
  fir_a: single('fir_a', [0, 5, 18], [0, 4, 0], 27, { size: [800, 1000] }), fir_b: single('fir_b', [0, 4.5, 16], [0, 3.3, 0], 26, { size: [800, 1000] }), snag_a: single('snag_a', [0, 3.5, 13], [0, 3, 0], 30, { size: [800, 1000] }), snag_b: single('snag_b', [0, 3.5, 13], [0, 2.5, 0], 28, { size: [900, 900] }),
  base: single('oak_a', [1.9, 1.35, 2.7], [0, .62, 0], 38, { size: [1300, 1000], extra: [{ n: 'fern_a', x: -.95, z: .35 }, { n: 'grass_a', x: .9, z: .8 }, { n: 'mushrooms_a', x: .15, z: 1.05 }, { n: 'grass_c', x: -.5, z: .95 }] }),
  bark: single('oak_b', [1.0, 1.7, 1.9], [-.1, 1.25, 0], 30, { size: [1000, 1000] }),
  crown: single('oak_a', [3.2, 1.2, 4.2], [-.1, 4.4, 0], 46, { size: [1300, 1000], sky: '#c9d6e2', noground: true }),
  under: { put: [{ n: 'fern_a', x: -.7, z: -.2 }, { n: 'bush_hazel_b', x: .7, z: -.9 }, { n: 'bush_bramble', x: -1.2, z: -1.3 }, { n: 'fern_b', x: .35, z: .3 }, { n: 'grass_a', x: -.1, z: .55 }, { n: 'grass_b', x: .95, z: .25 }, { n: 'grass_c', x: -1.05, z: .7 }, { n: 'weeds_a', x: -.45, z: .85 }, { n: 'flowers_a', x: .6, z: .85 }, { n: 'weeds_b', x: 1.4, z: -.15 }, { n: 'leaf_pile', x: .05, z: -.4 }, { n: 'mushrooms_b', x: .2, z: 1.0 }], cam: [0, 1.7, 3.3], at: [0, .22, 0], fov: 40, size: [1400, 1000] },
  great: single('trunk_great', [3.6, 2.5, 4.4], [.15, .4, 0], 42, { size: [1500, 900] }), great_root: single('trunk_great', [-5.2, 1.8, 2.7], [-1.4, .5, 0], 40, { size: [1300, 900] }),
  felled: single('trunk_felled', [-3.4, 2.9, 5.6], [.1, .5, 0], 45, { size: [1500, 900] }), butt: single('trunk_felled', [-4.6, 1.3, 1.5], [-2.3, .4, 0], 36, { size: [1000, 800] }),
  stumps: { put: [{ n: 'stump_axe', x: -1, z: 0 }, { n: 'stump_a', x: 1.1, z: 0 }, { n: 'stakes', x: 0, z: 1.5 }, { n: 'log_b', x: 2.6, z: 1.3, yaw: .6 }, { n: 'log_a', x: -2.7, z: 1.4, yaw: -.5 }], cam: [0, 2.3, 4.6], at: [0, .3, .4], fov: 42, size: [1500, 900] },
  hang: { put: [{ n: 'ivy_patch', x: -.9, y: 1.6, z: .5 }, { n: 'moss_drape', x: .9, y: 1.3, z: .5 }], cam: [0, 1.2, 4.2], at: [0, .9, .5], fov: 34, wall: true, size: [1200, 800] },
  grove: { put: grove(), men: [[-.6, 2.4], [2.6, 4.6], [-1.2, -.6]], cam: [7.6, 12.6, 14.2], at: [-.3, .6, -.7], fov: 36, size: [1600, 1000] },
  grove_low: { put: grove(), men: [[-.6, 2.4], [2.6, 4.6]], cam: [1.8, 1.5, 9.8], at: [-.6, 2.0, -2], fov: 50, size: [1600, 1000], sky: '#c4cfd6' },
};

const PAGE = `<!doctype html><meta charset=utf-8><style>*{margin:0}</style><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><script type=module>
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'; import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); document.body.append(r.domElement); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NeutralToneMapping;
const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(new KTX2Loader().setTranscoderPath('/apps/web/public/assets/libs/basis/').detectSupport(r)).loadAsync('/${glb}');
const nodes = Object.fromEntries(gltf.scene.children.map((o) => [o.name, o])), SUN = new THREE.Vector3(-.55, .75, .55).normalize(), sunView = { value: new THREE.Vector3() }, mats = new Set();
gltf.scene.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; mats.add(o.material); });
for (const m of mats) { m.vertexColors = false; if (m.map) { m.map.anisotropy = 8; m.normalMap.anisotropy = 4; } const leaf = m.name === 'foliage'; m.needsUpdate = true;
  m.onBeforeCompile = (s) => { s.uniforms.sunView = sunView;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\\nattribute vec4 color; varying float vOpen;').replace('#include <begin_vertex>', '#include <begin_vertex>\\nvOpen = color.b;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\\nvarying float vOpen; uniform vec3 sunView;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\\nreflectedLight.indirectDiffuse *= vOpen; reflectedLight.directDiffuse *= mix(.7, 1., vOpen);' + (leaf ? 'reflectedLight.directDiffuse += diffuseColor.rgb * texture2D(metalnessMap, vMetalnessMapUv).b * pow(max(0., dot(-normal, sunView)), 1.5) * vOpen * .8;' : ''));
    if (leaf) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; }
window.info = { nodes: Object.keys(nodes).length, moved: gltf.scene.children.filter((o) => o.isGroup && o.position.lengthSq() + o.quaternion.x ** 2 > 0).length, mats: [...mats].map((m) => [m.name, m.alphaTest, m.side, m.map?.isCompressedTexture ?? false, m.map?.image?.width, m.normalMap?.image?.width]), color0: gltf.scene.children.every((o) => { let ok = true; o.traverse((c) => { if (c.isMesh && !c.geometry.attributes.color) ok = false; }); return ok; }) };
window.shot = (q) => { const sc = new THREE.Scene(); sc.background = new THREE.Color(q.sky ?? '#b9bfc4'); const hemi = new THREE.HemisphereLight('#f2f6ff', '#a8a298', 2.5), sun = new THREE.DirectionalLight('#fffaf2', 3.6); sc.add(hemi, sun, sun.target);
  const put = (o, p) => { const c = o.clone(); const g = new THREE.Group(); g.add(c); g.position.set(p.x, p.y ?? 0, p.z); g.rotation.y = p.yaw ?? 0; g.scale.setScalar(p.s ?? 1); sc.add(g); };
  const man = () => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#8a4b3c', roughness: .8 }), b = new THREE.Mesh(new THREE.CapsuleGeometry(.17, .72, 4, 12), m), h = new THREE.Mesh(new THREE.SphereGeometry(.105, 12, 10), m); b.position.y = .53; h.position.y = 1.19; b.castShadow = h.castShadow = true; g.add(b, h); return g; };
  const all = [...q.put, ...(q.extra ?? []), ...(q.men ?? []).map(([x, z]) => ({ n: 'man', x, z })), ...(q.man ? [{ n: 'man', x: 2.2, z: 1 }] : [])]; let tris = 0;
  for (const p of all) { const o = p.n === 'man' ? man() : nodes[p.n]; if (!o) throw Error('falta ' + p.n); put(o, p); }
  if (!q.noground) { const f = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: q.put.length > 40 ? '#5d5140' : '#8a8884', roughness: 1 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; sc.add(f); }
  if (q.wall) { const w = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 1), new THREE.MeshStandardMaterial({ color: '#7c7a76' })); w.position.set(0, .1, 0); w.receiveShadow = true; sc.add(w); }
  const [w, h] = q.size ?? [1200, 900]; r.setPixelRatio(1); r.setSize(w, h); const cam = new THREE.PerspectiveCamera(q.fov, w / h, .05, 300); cam.position.set(...q.cam); cam.lookAt(...q.at); cam.updateMatrixWorld(); sunView.value.copy(SUN).transformDirection(cam.matrixWorldInverse);
  const box = new THREE.Box3().setFromObject(sc).intersect(new THREE.Box3(new THREE.Vector3(-34, -1, -16), new THREE.Vector3(34, 9, 16))), c = box.getCenter(new THREE.Vector3()), R = q.put.length > 40 ? 12 : Math.min(34, Math.max(2.5, ...q.put.map((p) => Math.hypot(p.x, p.z) + 3.5))); sun.target.position.set(0, 1, 0); sun.position.copy(SUN).multiplyScalar(60).add(sun.target.position); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0006; sun.shadow.normalBias = .015; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 140 }); sun.shadow.camera.updateProjectionMatrix();
  r.render(sc, cam); sun.shadow.map?.dispose(); return { calls: r.info.render.calls, tris: r.info.render.triangles }; };
window.ready = true;
</script>`;
const TYPES = { '.js': 'text/javascript', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary' };
const server = createServer((q, s) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') return s.setHeader('content-type', 'text/html').end(PAGE); const f = join(ROOT, normalize(p)); if (!f.startsWith(ROOT) || !existsSync(f)) return s.writeHead(404).end(); s.setHeader('content-type', TYPES[extname(f)] ?? 'application/octet-stream'); createReadStream(f).pipe(s); }).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] });
try {
  const page = await browser.newPage({ viewport: { width: 2400, height: 1100 } }); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log('[page]', m.text())); page.on('pageerror', (e) => console.log('[page]', e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`); await page.waitForFunction(() => window.ready, null, { timeout: 90000 }); console.log(JSON.stringify(await page.evaluate(() => window.info)));
  for (const name of args.filter((a) => !a.startsWith('--')).length ? args.filter((a) => !a.startsWith('--')) : Object.keys(SHOTS)) {
    const info = await page.evaluate((q) => window.shot(q), SHOTS[name]); const file = join(out, `${name}.${jpg ? 'jpg' : 'png'}`);
    await page.locator('canvas').screenshot({ path: file, ...(jpg ? { type: 'jpeg', quality: 84 } : {}) }); console.log(name, JSON.stringify(info));
  }
} finally { await browser.close(); server.close(); }
