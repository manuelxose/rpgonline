// What a map costs to draw: triangles in the scene by mesh, heaviest first, and the renderer's own count for one frame.
// ASHES_PORT=4310 node art/scripts/scene-weight.mjs <mapId> [rows]
import { chromium } from '@playwright/test';
const [mapId = 'broken_tower', rows = 22] = process.argv.slice(2), port = process.env.ASHES_PORT || 4200;
const limit = setTimeout(() => { console.error('sin respuesta en 80 s'); process.exit(1); }, 80000);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, locale: 'es-ES' });
  page.setDefaultTimeout(70000);
  await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1'));
  await page.routeWebSocket(new RegExp('^ws://localhost:' + port + '/'), () => {});
  await page.goto('http://localhost:' + port);
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => window.__aoth?.game?.board);
  await page.evaluate(async (id) => { window.__aoth.game.session.startLocal(undefined, id); await new Promise((r) => setTimeout(r, 400)); }, mapId);
  await page.waitForFunction((id) => window.__aoth.game.board?.map.def.id === id && !window.__aoth.game.busy(), mapId);
  await page.waitForTimeout(4000);
  const out = await page.evaluate(() => {
    const b = window.__aoth.game.board, list = new Map(); let calls = 0;
    b.scene.traverseVisible((o) => {
      if (!o.isMesh && !o.isPoints) return;
      const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3 * (o.isInstancedMesh ? o.count : 1);
      let p = o, path = []; while (p && p !== b.scene) { if (p.name) path.unshift(p.name); p = p.parent; }
      const key = path.slice(0, 2).join('/') || o.type; const e = list.get(key) ?? { tris: 0, meshes: 0, shadow: 0 };
      e.tris += n; e.meshes++; if (o.castShadow) e.shadow += n; calls++; list.set(key, e);
    });
    const i = b.renderer.info.render;
    return { list: [...list].sort((a, c) => c[1].tris + c[1].shadow - a[1].tris - a[1].shadow), calls, frame: { calls: i.calls, tris: i.triangles }, fps: b.fps, quality: b.opts.quality };
  });
  for (const [k, v] of out.list.slice(0, +rows)) console.log(k.padEnd(44), String(Math.round(v.tris)).padStart(9), 'sombra', String(Math.round(v.shadow)).padStart(8), 'mallas', v.meshes);
  console.log(JSON.stringify({ ...out, list: undefined }));
} finally { clearTimeout(limit); await browser.close(); }
