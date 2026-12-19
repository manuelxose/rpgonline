// Exports an outdoor board as the game draws it (terrain, props, figures) to a GLB for Blender cinematics.
//   node art/scripts/board-to-glb.mjs <atlas chapter name> <out dir>     (dev server on ASHES_PORT, default 4200)
// Writes <out>/board.glb, <out>/board.json (camera, map size, sun) and <out>/board.png (the in-game look, for reference).
// Shader materials (water, sky, fog, particles) do not survive glTF; the Blender scene redraws those.
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [chapter, out] = process.argv.slice(2);
if (!chapter || !out) { console.error('usage: board-to-glb.mjs <chapter> <out dir>'); process.exit(1); }
mkdirSync(out, { recursive: true });
const port = process.env.ASHES_PORT ?? '4200';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('pageerror', (e) => console.error('page:', e.message));
await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1')); // straight to the menu, as the e2e tests do
await page.goto(`http://localhost:${port}/`);
await page.getByTestId('pick-map').click();
await page.locator('.chapter', { hasText: chapter }).first().click();
await page.getByTestId('board').waitFor();
await page.waitForFunction(() => (window).__aoth?.board, null, { timeout: 60000 });
await page.waitForTimeout(6000); // props and figures load after the board
await page.screenshot({ path: join(out, 'board.png') });
// three's exporter, bundled with its own copy of three: it reads the scene by duck typing (isMesh, isMaterial...)
const bundle = await build({ stdin: { contents: "import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'; window.GLTFExporter = GLTFExporter;", resolveDir: process.cwd() }, bundle: true, format: 'iife', write: false });
await page.addScriptTag({ content: bundle.outputFiles[0].text });
const { glb, info } = await page.evaluate(async () => {
  const b = window.__aoth.board, hidden = [];
  b.setOverlay([]); // no movement grid in a cinematic
  const exportable = (m) => [m].flat().every((x) => x && (x.isMeshStandardMaterial || x.isMeshBasicMaterial || x.isMeshLambertMaterial || x.isMeshPhongMaterial) && !x.isShaderMaterial);
  b.scene.traverse((o) => {
    const drop = o.isPoints || o.isLine || o.isSprite || (o.isMesh && (!exportable(o.material) || o.material.transparent && o.material.opacity < 0.05));
    if (drop && o.visible) { o.visible = false; hidden.push(o); }
  });
  // compressed (KTX2) and data textures do not export: drop them for the export, put them back after (the procedural
  // ground and rock are canvases and travel)
  const slots = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap', 'lightMap'], stashed = [];
  const plain = (t) => { const i = t.image; return !t.isCompressedTexture && !t.isDataTexture && i && (i instanceof HTMLImageElement || i instanceof HTMLCanvasElement || i instanceof ImageBitmap || (typeof OffscreenCanvas !== 'undefined' && i instanceof OffscreenCanvas)); };
  b.scene.traverse((o) => { if (o.isMesh && o.visible) for (const m of [o.material].flat()) for (const k of slots) if (m[k] && !plain(m[k])) { stashed.push([m, k, m[k]]); m[k] = null; } });
  const data = await new window.GLTFExporter().parseAsync(b.scene, { binary: true, onlyVisible: true });
  stashed.forEach(([m, k, t]) => { m[k] = t; });
  hidden.forEach((o) => { o.visible = true; });
  const bytes = new Uint8Array(data);
  let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const c = b.camera;
  return { glb: btoa(s), info: { mapId: b.map.def.id, width: b.map.width, height: b.map.height, environment: b.map.def.environment,
    heroSpawns: b.map.def.heroSpawns, dropped: stashed.map(([m, k]) => `${m.name || m.type}.${k}`), camera: { position: c.position.toArray(), quaternion: c.quaternion.toArray(), fov: c.fov } } };
});
writeFileSync(join(out, 'board.glb'), Buffer.from(glb, 'base64'));
writeFileSync(join(out, 'board.json'), JSON.stringify(info, null, 1));
console.log('exported', info.mapId, (glb.length * 0.75 / 1e6).toFixed(1), 'MB');
await browser.close();
