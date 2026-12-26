// What a map costs: cold load, frame times (mean and 95th percentile, no shorter than the screen's own), draw calls, triangles and memory.
//   ASHES_PORT=4260 node art/scripts/crisol/perf.mjs <map,map...> [high,low]
import { chromium } from '@playwright/test';
const [maps = 'crucible_observatory,crucible_chamber', qualities = 'high,low'] = process.argv.slice(2), port = process.env.ASHES_PORT || 4200, rows = [];
for (const map of maps.split(',')) {
  // a browser of its own for each: nothing loaded yet, no memory of the one before
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist', '--force-high-performance-gpu', '--js-flags=--expose-gc'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, locale: 'es-ES' }); page.setDefaultTimeout(180000);
    let bytes = 0; page.on('requestfinished', async (r) => { if (/\/assets\//.test(r.url())) bytes += (await r.sizes().catch(() => null))?.responseBodySize ?? 0; });
    await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1'));
    await page.goto('http://localhost:' + port); await page.getByTestId('new-game').click(); await page.waitForFunction(() => window.__aoth?.game?.board);
    await page.evaluate(() => window.__aoth.game.settings.patch({ quality: 'high' })); await page.waitForFunction(() => !window.__aoth.game.busy()); await page.waitForTimeout(2000);
    const t0 = Date.now(), before = bytes;
    await page.evaluate((id) => window.__aoth.game.session.startLocal(7, id), map);
    await page.waitForFunction((id) => window.__aoth.game.board?.map.def.id === id && !window.__aoth.game.busy(), map); const cold = (Date.now() - t0) / 1000;
    await page.evaluate(() => window.__aoth.game.debug('revealAll')); await page.waitForTimeout(5000); await page.waitForFunction(() => !window.__aoth.game.busy());
    for (const quality of qualities.split(',')) {
      await page.evaluate((quality) => window.__aoth.game.settings.patch({ quality }), quality); await page.waitForTimeout(10000);
      const row = await page.evaluate(async () => {
        const b = window.__aoth.game.board, m = b.map, boss = m.def.areas.find((a) => a.id === m.def.bossArea)?.rect, hero = Object.values(window.__aoth.game.session.localState.units).find((u) => u.side === 'hero'), out = [];
        const views = [['inicio', hero.x, hero.y, 16], ['centro', m.width / 2, m.height / 2, 19], ['general', m.width / 2, m.height / 2, 42], ...(boss ? [['jefe', (boss.x0 + boss.x1) / 2, (boss.y0 + boss.y1) / 2, 17]] : [])];
        for (const [name, x, y, dist] of views) {
          const hold = () => { b.focusOn({ x, y }, true); b.dist = dist; b.pitch = .82; };
          for (const end = performance.now() + 1500; performance.now() < end; await new Promise(requestAnimationFrame)) hold();
          // the time between two pictures the board draws: on a fast screen it sits frames out (render/pace.ts)
          const times = [], told = b.onFrame; let last = performance.now();
          b.onFrame = (s) => { const now = performance.now(); times.push(now - last); last = now; told?.(s); };
          while (times.length < 240) { hold(); await new Promise(requestAnimationFrame); }
          b.onFrame = told; times.shift();
          const mean = times.reduce((a, c) => a + c) / times.length; times.sort((a, c) => a - c);
          out.push({ view: name, mean: +mean.toFixed(1), p95: +times[Math.floor(times.length * .95)].toFixed(1), calls: b.renderer.info.render.calls, tris: +(b.renderer.info.render.triangles / 1e6).toFixed(2) });
        }
        await window.gc?.({ type: 'major', execution: 'async' }); await new Promise((r) => setTimeout(r, 300));
        const gl = b.renderer.getContext(), i = b.renderer.info.memory;
        return { out, heap: Math.round(performance.memory.usedJSHeapSize / 1048576), geometries: i.geometries, textures: i.textures, size: `${b.renderer.domElement.width}x${b.renderer.domElement.height}`, gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) };
      });
      if (!rows.length) console.log(row.gpu); rows.push(row);
      for (const v of row.out) console.log([map, quality, v.view, v.mean, v.p95, v.calls, v.tris].join('\t'));
      console.log([map, quality, row.size, `heap ${row.heap} MB`, `${row.geometries} geo`, `${row.textures} tex`, `carga ${cold.toFixed(1)} s`, `${((bytes - before) / 1048576).toFixed(0)} MB`].join('\t'));
    }
  } finally { await browser.close(); }
}
