// Frame cost per dungeon and quality preset, in a private Chrome with the real GPU.
// Needs the dev server on :4200 (window.__aoth is a dev-only hook). Usage: node art/scripts/bench.mjs
// BENCH_URL=http://localhost:4300/ benches another checkout's server; BENCH_MAPS=raven_pass,crypt_of_ashes picks the maps.
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const output = fileURLToPath(new URL('../../test-results/bench/', import.meta.url));
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1.5, locale: 'es-ES' });
page.setDefaultTimeout(60000);
const URL_ = process.env.BENCH_URL || 'http://localhost:4200/';
await page.routeWebSocket(/^ws:\/\/localhost:\d+\//, () => {});
await page.goto(URL_);
const intro = page.getByTestId('intro'); // loading book in front of the menu, when present
if (await intro.count()) { await expectEnabled(); await intro.click(); await intro.waitFor({ state: 'detached' }).catch(() => {}); }
await page.getByTestId('new-game').click();
function expectEnabled() { return page.waitForFunction(() => !document.querySelector('[data-testid="intro"]')?.disabled); }
await page.waitForFunction(() => window.__aoth?.game?.board);

const load = (map) => page.evaluate(async (map) => {
  const g = window.__aoth.game;
  g.rebuildForNewGame(); g.session.startLocal(false, undefined, map); await new Promise((r) => setTimeout(r, 400)); g.rebuildBoard();
}, map);

const measure = (args) => page.evaluate(async ({ quality, view }) => {
  const g = window.__aoth.game, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  g.settings.patch({ quality: quality === 'low' ? 'medium' : 'low' }); await sleep(300); // force a fresh board every row
  g.settings.patch({ quality });
  await sleep(3500);
  const b = g.board, r = b.renderer, gl = r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), px = new Uint8Array(4);
  const boss = b.map.def.areas.find((a) => a.id === b.map.def.bossArea)?.rect;
  if (view === 'boss' && boss) { await b.focusOn({ x: (boss.x0 + boss.x1) / 2, y: (boss.y0 + boss.y1) / 2 }, true); await sleep(1200); }
  if (view === 'overview' || view === 'revealed') { await b.focusOn({ x: (b.map.width - 1) / 2, y: (b.map.height - 1) / 2 }, false, 36); await sleep(1200); }
  const draw = () => { if (b.composer) { r.info.reset(); b.composer.render(1 / 60); } else r.render(b.scene, b.camera); };
  for (let i = 0; i < 10; i++) draw();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const cpu = [], qs = [];
  for (let i = 0; i < 40; i++) {
    const q = ext && gl.createQuery();
    if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
    const t = performance.now(); draw(); cpu.push(performance.now() - t);
    if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); qs.push(q); }
  }
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (let k = 0; k < 100 && qs.length && !gl.getQueryParameter(qs.at(-1), gl.QUERY_RESULT_AVAILABLE); k++) await sleep(20);
  const gpu = qs.length && !gl.getParameter(ext.GPU_DISJOINT_EXT) ? qs.map((q) => gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6) : [];
  const med = (a) => (a.length ? +a.sort((x, y) => x - y)[a.length >> 1].toFixed(2) : null);
  window.gc?.(); await sleep(200);
  let lights = 0; b.scene.traverse((o) => { if (o.isPointLight && o.visible) lights++; });
  return { map: b.state?.mapId,quality, view, gpuMs: med(gpu), cpuMs: med(cpu), calls: r.info.render.calls, tris: r.info.render.triangles,
    buffer: `${r.domElement.width}x${r.domElement.height}`, lights, bloom: !!b.composer, heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576) };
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
      const row = await measure({ quality, view });
      rows.push(row);
      console.log(Object.values(row).join('\t'));
    }
  }
}
await writeFile(output + 'bench.json', JSON.stringify(rows, null, 2));
await browser.close();
