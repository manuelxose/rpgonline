// Every material of the spells, in each of its styles, drawn by WebGLRenderer from its GLSL and by WebGPURenderer from what weave.ts makes of it: how far apart they are.
//   node art/scripts/weave-check.mjs <out dir> [webgpu|webgpu-gl]      one sheet a program: GLSL, nodes and four times the difference. Fails if a style is more than MOST away.
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const [out, kind = 'webgpu'] = process.argv.slice(2), MOST = 3, root = new URL('../../', import.meta.url).pathname; mkdirSync(out, { recursive: true });
const page_ = `
import * as THREE from 'three';
import { RenderTarget, WebGPURenderer } from 'three/webgpu';
import { Kit, SHAPES, imprint } from './kit';
import { weave } from './weave';
const S = 96, kinds = ['mote flame smoke spark flake drop scrap', 'energy water bolt shade thread flame script gore sound', 'sigil scorch frost ripple rays cracks pool shock web fold slabs print feather moss cog', 'plain hex scales rays water flame ice wind lattice void page bell solid pane bark', 'plain flame ice void solid', 'plain flame ice void solid', 'plain flame solid'].map((x) => x.split(' '));
const names = ['spray', 'ribbon', 'mark', 'body', 'copies', 'borrowed', 'boned'], v = (x, y, z) => new THREE.Vector3(x, y, z);
function rand(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
/** One thing of each, always the same: what is left to chance comes from a die with a fixed seed. */
function scene(kind, as, woven) {
  const chance = Math.random; Math.random = rand(1234 + kind * 100);
  const live = [], group = new THREE.Group(), k = new Kit({ group, eye: v(0, 2, 3), vfx: 1, still: false, lean: false, weave: woven ? weave : undefined, add: (l) => live.push(l), acquireLight: () => null });
  const look = { as, lit: 0xff9a40, deep: 0x7a1c60, gain: 1, thick: .8, heat: .6 }, orb = SHAPES.ball;
  if (kind === 0) k.spray({ ...look, drag: 1, fall: 1, swirl: 1, wander: .5, stretch: as === 'spark' ? .4 : 0, pull: 0 }, (i) => ({ p: v((i % 4 - 1.5) * .5, Math.floor(i / 4) * .5 - .6, 0), v: v(.3, .5, .2), life: 1.4, s: .5, to: .7, spin: 2 }), { count: 12, core: () => v(0, 0, 0) });
  if (kind === 1) k.ribbon({ ...look, w: .3 }, 2, (pts) => pts.forEach((p, i) => { const u = i / (pts.length - 1); p.set(u * 2.4 - 1.2, Math.sin(u * 5) * .5, Math.cos(u * 4) * .4); }));
  if (kind === 2) k.mark({ ...look, points: 5, spin: .6 }, v(0, -.2, 0), 1.3, 2, { open: () => .8, heat: () => .8 });
  if (kind === 3) k.body(orb, { ...look, wob: .2, rough: 1.2, twist: .4, soft: as === 'rays' ? 1.2 : 0 }, 2, (o) => { o.scale.set(.9, 1, .8); o.rotation.set(.3, .5, 0); }, { open: () => .85 });
  if (kind === 4) k.bodies(SHAPES.crystal, { ...look, wob: .1 }, 5, 2, (o, i) => { o.position.set((i - 2) * .5, -.7, i % 2 * .4); o.rotation.set(0, i, (i - 2) * .2); o.scale.set(1, 1 + i * .2, 1); });
  if (kind >= 5) {
    const g = new THREE.CapsuleGeometry(.35, .9, 6, 20).translate(0, .8, 0); let m = new THREE.Mesh(g);
    if (kind === 6) { const n = g.attributes.position.count, at = [], w = []; for (let i = 0; i < n; i++) { const u = Math.min(1, Math.max(0, g.attributes.position.getY(i) / 1.6)); at.push(0, 1, 0, 0); w.push(1 - u, u, 0, 0); } g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(at, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4)); const a = new THREE.Bone(), b = new THREE.Bone(); b.position.y = .8; a.add(b); m = new THREE.SkinnedMesh(g); m.add(a); m.bind(new THREE.Skeleton([a, b])); b.rotation.z = .7; m.updateMatrixWorld(true); m.skeleton.update(); }
    m.position.set(0, -.9, 0); m.updateMatrixWorld(true); k.figure({ parts: [imprint(m, false)], at: v(0, -.9, 0), h: 1.6 }, { ...look, wob: .06 }, 2, { open: () => .8 });
  }
  for (let t = 0; t < 8; t++) for (const l of live) l.update(.05);
  Math.random = chance;
  const s = new THREE.Scene(); s.background = new THREE.Color(0x202830); s.add(group); const wall = new THREE.Mesh(new THREE.PlaneGeometry(6, .5), new THREE.MeshBasicMaterial({ color: 0x8090a0 })); wall.position.set(0, .1, -1.4); s.add(wall); return s;
}
window.check = async (kind) => {
  const cam = new THREE.PerspectiveCamera(42, 1, .1, 30); cam.position.set(0, 2, 3); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const gl = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }), gpu = new WebGPURenderer({ antialias: false, forceWebGL: kind === 'webgpu-gl' });
  await gpu.init(); const aim = [gl, gpu].map((r, i) => { r.setSize(S, S, false); r.toneMapping = THREE.NoToneMapping; const t = i ? new RenderTarget(S, S) : new THREE.WebGLRenderTarget(S, S); r.setRenderTarget(t); return t; }); // read from a texture: a browser without a screen cannot show what WebGPU draws
  const read = async (r, t, up) => { const raw = await r.readRenderTargetPixelsAsync(t, 0, 0, S, S, ...(r === gl ? [new Uint8Array(S * S * 4)] : [])), im = new ImageData(S, S), wide = raw.length / S; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let q = 0; q < 4; q++) im.data[((up ? S - 1 - y : y) * S + x) * 4 + q] = q === 3 ? 255 : 255 * (raw[y * wide + x * 4 + q] / 255) ** (1 / 2.2); return im; };
  scene(0, 'mote', false); // what is made only once also draws from the die
  const report = [], sheets = {};
  for (let k = 0; k < kinds.length; k++) {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = S * kinds[k].length; c.height = S * 3;
    for (let i = 0; i < kinds[k].length; i++) {
      const as = kinds[k][i], px = [];
      for (const [row, r] of [[0, gl], [1, gpu]]) { const s = scene(k, as, row === 1); r.render(s, cam); const im = await read(r, aim[row], !row || kind === 'webgpu-gl'); g.putImageData(im, i * S, row * S); px.push(im); }
      const d = new ImageData(S, S); let sum = 0, shown = 0; const back = px[0].data;
      for (let p = 0; p < d.data.length; p += 4) { let e = 0, m = 0; for (let q = 0; q < 3; q++) { const x = Math.abs(px[0].data[p + q] - px[1].data[p + q]); d.data[p + q] = Math.min(255, x * 4); e += x; m += Math.abs(back[p + q] - back[q]); } d.data[p + 3] = 255; sum += e / 3; shown += m > 24 ? 1 : 0; }
      g.putImageData(d, i * S, S * 2); report.push([names[k] + ' ' + as, +(sum / (S * S)).toFixed(2), Math.round(shown / (S * S) * 100)]);
    }
    sheets[names[k]] = c.toDataURL('image/png');
  }
  return { backend: gpu.backend.constructor.name, report, sheets };
};`;
const js = (await build({ stdin: { contents: page_, resolveDir: `${root}apps/web/src/app/render/spells`, loader: 'js' }, bundle: true, format: 'esm', write: false, logLevel: 'error' })).outputFiles[0].text;
const server = createServer((q, a) => { a.setHeader('content-type', q.url === '/x.js' ? 'text/javascript' : 'text/html'); a.end(q.url === '/x.js' ? js : '<!doctype html><script type=module src=/x.js></script>'); }).listen(0);
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader'] }), page = await browser.newPage(), said = new Map();
const hear = (m) => said.set(m.slice(0, 700), (said.get(m.slice(0, 700)) ?? 0) + 1);
page.on('pageerror', (e) => hear(e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) hear(m.text()); });
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForFunction(() => window.check, null, { timeout: 20000 });
const { backend, report, sheets } = await page.evaluate((k) => window.check(k), kind); await browser.close(); server.close();
for (const [name, url] of Object.entries(sheets)) writeFileSync(`${out}/${kind}-${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
console.log(backend); for (const [name, d, shown] of report) console.log(`${d > MOST ? '✘' : '✓'} ${name}: ${d} (${shown}% drawn)`);
for (const [m, n] of said) console.log(`${n}× ${m}`);
process.exit(report.some(([, d]) => d > MOST) ? 1 : 0);
