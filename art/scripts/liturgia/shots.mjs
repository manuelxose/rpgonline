// The crimson liturgy in the real board, room by room and whole, with the numbers of each view.
//   ASHES_PORT=4380 node art/scripts/liturgia/shots.mjs [outDir] [room,room...] [--rite=0.8] [--inside]
// Rooms: vestibulo atrio funeraria abismo oratorio santuario general. --rite: share of the clock; the fog of war is lifted. --inside: the party already stands in the sanctuary.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2), opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1], plain = args.filter((a) => !a.startsWith('--'));
const out = plain[0] || 'test-results/liturgia', port = process.env.ASHES_PORT || 4200;
/** Where each view looks (cell), from how far, how steep, and which quarter turn. */
export const VIEWS = {
  vestibulo: [18, 22.5, 14, 0.8, 0], atrio: [18, 15, 20, 0.8, 0], funeraria: [5, 21, 17, 0.8, 1], abismo: [32, 15.5, 22, 0.82, 3],
  oratorio: [5, 6.5, 16, 0.85, 1], santuario: [18, 4.5, 17, 0.72, 0], general: [18.5, 13.5, 46, 1.0, 0],
};
for (const a of args) if (a.startsWith('--at=')) { const [name, ...v] = a.slice(5).split(','); VIEWS[name] = v.map(Number); } // --at=name,x,y,dist,pitch,turn
const rooms = plain[1] ? plain[1].split(',') : Object.keys(VIEWS);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, locale: 'es-ES' }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.setDefaultTimeout(120000);
  await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1'));
  await page.goto('http://localhost:' + port);
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => window.__aoth?.game?.board);
  await page.evaluate((id) => window.__aoth.game.session.startLocal(7, id), opt('map') || 'crimson_liturgy');
  await page.waitForFunction((id) => window.__aoth.game.board?.map.def.id === id && !window.__aoth.game.busy(), opt('map') || 'crimson_liturgy');
  await page.evaluate(([share, inside]) => {
    const g = window.__aoth.game;
    g.debug('revealAll');
    if (share) { const s = structuredClone(g.session.localState); s.clock.progress = Math.round(s.clock.limit * share); s.revealedAreas = g.board.map.def.areas.map((x) => x.id); if (inside) { ['kael', 'sylra', 'eldric', 'maelis'].forEach((h, i) => Object.assign(s.units[h], { x: 16 + i, y: 8 })); s.objects.gate_18_10.state = 'open'; for (const o of Object.values(s.objects)) if (o.look === 'seal') o.state = 'open'; for (const u of Object.values(s.units)) if (u.defId.startsWith('chalice')) u.awake = true; } s.marks = [{ id: 'm_look', kind: 'blood', by: Object.values(s.units).find((u) => u.defId === 'chalice_priestess')?.id ?? '', ability: 'crimson_invocation', until: s.round + 1, cells: [[16, 14], [20, 15], [17, 17], [19, 13], [15, 7], [21, 7], [18, 7], [17, 5]].map(([x, y]) => ({ x, y })) }]; g.session.localState = s; g.session.emitLocal([], undefined); }
  }, [+(opt('rite') || 0), args.includes('--inside')]);
  await page.waitForTimeout(3500);
  await page.waitForFunction(() => !window.__aoth.game.busy()).catch(() => {});
  await page.waitForTimeout(2500);
if (!args.includes('--ui')) await page.addStyleTag({ content: 'body * { visibility: hidden !important } .board canvas, canvas[data-engine] { visibility: visible !important }' });
  const rows = [];
  if (args.includes('--weigh')) console.log(await page.evaluate(() => { const all = {}; window.__aoth.game.board.scene.traverseVisible((o) => { if (!o.isMesh) return; const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1), k = o.name || o.parent?.name || o.type; all[k] = (all[k] ?? 0) + n; }); return Object.entries(all).sort((a, b) => b[1] - a[1]).slice(0, 26).map(([k, n]) => `${Math.round(n / 1000)}k ${k}`).join(' · '); }));
  for (const room of [rooms[0], ...rooms]) { // the first look is thrown away: the game is still turning to its own hero
    const row = await page.evaluate(async ([x, y, dist, pitch, turn]) => {
      const b = window.__aoth.game.board;
      b.focusOn({ x: x - 0.5, y: y - 0.5 }, true); b.dist = dist; b.pitch = pitch; b.yawIndex = turn; b.yaw = Math.PI / 4 + turn * Math.PI / 2; b.updateCutaway(true);
      for (const end = performance.now() + 900; performance.now() < end; await new Promise(requestAnimationFrame)) { b.focusOn({ x: x - 0.5, y: y - 0.5 }, true); b.dist = dist; b.pitch = pitch; } // whatever the game was still looking at
      const times = []; let prev = performance.now();
      for (let i = 0; i < 90; i++) { await new Promise(requestAnimationFrame); const now = performance.now(); times.push(now - prev); prev = now; }
      times.sort((a, c) => a - c);
      const gl = b.renderer.getContext();
      return { ms: +times[45].toFixed(1), p95: +times[85].toFixed(1), calls: b.renderer.info.render.calls, tris: b.renderer.info.render.triangles, dpr: b.renderer.getPixelRatio(), gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) };
    }, VIEWS[room]);
    await page.screenshot({ path: join(out, `${room}${opt('tag') ? '-' + opt('tag') : ''}.jpg`), quality: 90 });
    rows.push({ room, ...row }); console.log(room, row.ms, row.p95, row.calls, row.tris, row.dpr);
  }
  console.log(rows[0]?.gpu); if (errors.length) console.log('ERRORS', [...new Set(errors)].slice(0, 8).join('\n'));
  writeFileSync(join(out, 'stats.json'), JSON.stringify(rows, null, 1));
} finally { await browser.close(); }
