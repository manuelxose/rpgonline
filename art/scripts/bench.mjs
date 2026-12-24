// Frame cost per dungeon and quality preset, in a private Chrome with the real GPU.
// Needs the dev server (ASHES_PORT, default 4200) (window.__aoth is a dev-only hook). Usage: node art/scripts/bench.mjs
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const PORT = process.env.ASHES_PORT || '4200'; // dev client port (see tools/dev.mjs)

const output = fileURLToPath(new URL('../../test-results/' + (process.env.BENCH_DIR || 'bench') + '/', import.meta.url));
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist', '--js-flags=--expose-gc', ...(process.env.BENCH_DISCRETE ? ['--force_high_performance_gpu'] : [])] }); // a laptop gives Chrome its integrated GPU unless BENCH_DISCRETE=1
const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1.5, locale: 'es-ES' });
page.setDefaultTimeout(60000);
const transfer = {}; // bytes per asset type, as sent by the dev server (BENCH_SHOTS=1 also saves a capture per row)
page.on('requestfinished', async (req) => {
  const m = /\/assets\/.*\.(glb|webp|ogg|wasm|ktx2)$/.exec(new URL(req.url()).pathname);
  if (m) transfer[m[1]] = (transfer[m[1]] || 0) + ((await req.sizes().catch(() => null))?.responseBodySize ?? 0);
});
await page.routeWebSocket(new RegExp(`^ws://localhost:${PORT}/`), () => {});
// BENCH_RENDERER=webgpu|webgpu-gl measures three's WebGPURenderer instead of WebGLRenderer (render/renderer-kind.ts).
const RENDERER = process.env.BENCH_RENDERER || 'webgl';
await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1')); // skip the loading book, as e2e/helpers.ts does
await page.goto(`http://localhost:${PORT}/?renderer=${RENDERER}`);
await page.getByTestId('new-game').click();
await page.waitForFunction(() => window.__aoth?.game?.board);

const gpu = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'), x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
console.log('gpu', gpu); // the same board costs ten times more on one than on the other

const load = async (map) => {
  await page.evaluate(id => window.__aoth.game.session.startLocal(1, id), map);
  await page.waitForFunction(id => {
    const g = window.__aoth.game;
    return g.board?.map.def.id === id && !g.busy() && !g.cinematic();
  }, map);
};

const measure = (args) => page.evaluate(async ({ quality, view, table }) => {
  const g = window.__aoth.game, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const def = g.board.map.def, underground = def.underground;
  if (table) def.underground = undefined;
  g.settings.patch({ quality: quality === 'low' ? 'medium' : 'low' }); await sleep(300); // force a fresh board every row
  g.settings.patch({ quality });
  await sleep(3500); await g.board.woodland?.ready;
  const b = g.board, r = b.renderer;
  // the big models arrive when they arrive: measure once nothing new has reached the scene for three seconds
  for (let last = '', still = 0, i = 0; still < 6 && i < 120; i++) {
    let n = 0; b.scene.traverse(() => n++);
    const now = [n, r.info.memory.geometries, r.info.memory.textures].join();
    still = now === last ? still + 1 : 0; last = now; await sleep(500);
  }
  if (table) {
    def.underground = underground;
    await b.focusParty(true); // Match the exact framing of the underground variant.
    await sleep(250);
  }
  if (underground?.theme && !table) {
    for (let i=0; i<200 && (!b.contour?.root.children.length || !b.scene.getObjectByName('underground-dome')?.material.uniforms.backgroundMap.value.image); i++) await sleep(100);
    if (!b.contour?.root.children.length || !b.scene.getObjectByName('underground-dome')?.material.uniforms.backgroundMap.value.image) throw new Error('Missing layers: ' + def.id);
  }  const boss = b.map.def.areas.find((a) => a.id === b.map.def.bossArea)?.rect;
  if (view === 'boss' && boss) { await b.focusOn({ x: (boss.x0 + boss.x1) / 2, y: (boss.y0 + boss.y1) / 2 }, true); await sleep(1200); }
  if (view === 'overview' || view === 'revealed') { await b.focusOn({ x: (b.map.width - 1) / 2, y: (b.map.height - 1) / 2 }, false, 36); await sleep(1200); }
  const cpu = [], gpu = [];
  let calls;
  if (r.isWebGPURenderer) { // timestamp queries, resolved per frame: info.render.timestamp is that frame's GPU time in ms
    for (let i = 0; i < 10; i++) b.draw();
    await r.resolveTimestampsAsync('render');
    for (let i = 0; i < 40; i++) {
      const t = performance.now(); b.draw(); cpu.push(performance.now() - t);
      calls = r.info.render.drawCalls;
      await r.resolveTimestampsAsync('render');
      if (r.info.render.timestamp > 0) gpu.push(r.info.render.timestamp);
    }
  } else {
    const gl = r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), px = new Uint8Array(4), qs = [];
    for (let i = 0; i < 10; i++) b.draw();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (let i = 0; i < 40; i++) {
      const q = ext && gl.createQuery();
      if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      const t = performance.now(); b.draw(); cpu.push(performance.now() - t);
      if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); qs.push(q); }
    }
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (let k = 0; k < 100 && qs.length && !gl.getQueryParameter(qs.at(-1), gl.QUERY_RESULT_AVAILABLE); k++) await sleep(20);
    if (qs.length && !gl.getParameter(ext.GPU_DISJOINT_EXT)) gpu.push(...qs.map((q) => gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6));
    calls = r.info.render.calls;
  }
  const med = (a) => (a.length ? +a.sort((x, y) => x - y)[a.length >> 1].toFixed(2) : null);
  await window.gc?.({ type: 'major', execution: 'async' }); await sleep(200); // the synchronous one crashes the tab
  let lights = 0; b.scene.traverse((o) => { if (o.isPointLight && o.visible) lights++; });
  return { map: b.state?.mapId,quality, view, gpuMs: med(gpu), cpuMs: med(cpu), calls, tris: r.info.render.triangles,
    buffer: `${r.domElement.width}x${r.domElement.height}`, lights, bloom: !!(b.composer || b.pipeline), heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576) };
}, args);

// BENCH_VIEWS=boss,revealed and BENCH_QUALITIES=medium narrow a run while iterating.
const VIEWS = (process.env.BENCH_VIEWS || 'start,overview,boss,revealed').split(',');
const QUALITIES = (process.env.BENCH_QUALITIES || 'low,medium,high,ultra').split(',');
const rows = [];
for (const map of (process.env.BENCH_MAPS || 'crypt_of_ashes,drowned_forges,hollow_sanctum').split(',')) {
  await load(map);
  let skipped = false;
  for (const view of VIEWS) {
    if ((view === 'boss' || view === 'revealed') && !skipped) { // debug op: opens doors, reveals every area, clears minions, puts the party next to the boss
      skipped = true;
      await page.evaluate(() => window.__aoth.game.debug('skipToBoss'));
      await page.waitForFunction(() => !window.__aoth.game.busy());
    }
    for (const quality of QUALITIES) {
      for (const table of process.env.BENCH_AB ? [true, false] : [false]) {
        const row = await measure({ quality, view, table });
        if (row.map !== map) throw new Error('Failed to switch to ' + map);
        if (process.env.BENCH_AB) row.variant = table ? 'table' : 'underground';
        rows.push(row);
        if (process.env.BENCH_SHOTS) await page.screenshot({ path: `${output}${map}-${view}-${quality}${table ? '-table' : ''}.png` });
        console.log(Object.values(row).join('\t'));
      }
    }
  }
}
console.log('transfer bytes', JSON.stringify(transfer));
await writeFile(output + `bench-${RENDERER}.json`, JSON.stringify({ renderer: RENDERER, gpu, rows, transfer }, null, 2));
await browser.close();
