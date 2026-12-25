// One core from beginning to end, and the machines of both maps at work, in the real game: what each step looks like while it lasts.
//   ASHES_PORT=4260 node art/scripts/crisol/slice.mjs <outDir> [nucleo|camara] [step,step...] [--ui]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2), [out = 'test-results/crisol', which = 'nucleo', only] = args.filter((a) => !a.startsWith('--')), port = process.env.ASHES_PORT || 4200;
mkdirSync(out, { recursive: true });
const map = which === 'camara' ? 'crucible_chamber' : 'crucible_observatory';
/** name, where the hero stands, what they do, the shots (ms after it). `set`: gauge first. */
const STEPS = which === 'camara' ? [
  { name: 'termico', at: [4, 8], use: 'thermal', look: [4, 7, 8], shots: [500, 1100, 1900] },
  { name: 'enfriar', at: [30, 26], use: 'cooling', look: [30, 25, 8], shots: [600, 1300, 2300] },
  { name: 'purga', at: [34, 16], use: 'purge', look: [34, 15, 8], shots: [600, 1200, 2200] },
  { name: 'activo', gauge: 50, look: [18, 15.5, 19, 0.8], shots: [1500] }, { name: 'aviso', gauge: 75, look: [18, 15.5, 19, 0.8], shots: [900, 2600] }, { name: 'critico', gauge: 100, look: [18, 15.5, 19, 0.8], shots: [900, 2600] },
] : [
  { name: 'coger', at: [11, 14], use: 'core_1', look: [11, 14, 7], shots: [350, 900, 1700] },
  { name: 'llevar', walk: [13, 18], look: [12, 16, 8], shots: [500, 1100, 2600] },
  { name: 'estabilizar', at: [17, 4], use: 'still_high', look: [17, 3.5, 7], shots: [500, 1100, 1900, 2900] },
  { name: 'mando', at: [28, 8], use: 'lift_panel', look: [28, 7, 7], shots: [600, 1300, 2300] },
  { name: 'montacargas', at: [24, 4], walk: [28, 5], look: [26, 4.5, 11], shots: [900, 1600, 2300, 3600] },
  { name: 'entregar', at: [31, 9], use: 'terminal', look: [31, 8, 7], shots: [500, 1100, 1900] },
  { name: 'soltar', at: [31, 7], fall: true, look: [31, 7, 7], shots: [900] },
];
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, locale: 'es-ES' }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('response', (r) => { if (r.status() === 404) errors.push('404 ' + r.url()); });
  page.setDefaultTimeout(60000);
  await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1'));
  await page.goto('http://localhost:' + port);
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => window.__aoth?.game?.board);
  await page.evaluate((id) => window.__aoth.game.session.startLocal(7, id), map);
  await page.waitForFunction((id) => window.__aoth.game.board?.map.def.id === id && !window.__aoth.game.busy(), map);
  await page.evaluate(() => window.__aoth.game.debug('revealAll'));
  await page.waitForTimeout(5000); await page.waitForFunction(() => !window.__aoth.game.busy()).catch(() => {});
  if (!args.includes('--ui')) await page.addStyleTag({ content: 'body * { visibility: hidden !important } .board canvas, canvas[data-engine] { visibility: visible !important }' });
  for (const st of STEPS.filter((s) => !only || only.split(',').includes(s.name))) {
    const said = await page.evaluate(async (st) => {
      const g = window.__aoth.game, b = g.board, s = structuredClone(g.session.localState), h = s.units[s.activeHeroId ?? 'kael'] ?? s.units.kael;
      h.ap = 2; h.move = 9; for (const u of Object.values(s.units)) if (u.side === 'enemy') u.awake = false;
      if (st.at) { [h.x, h.y] = st.at; const c = h.carries && s.objects[h.carries]; if (c) { c.x = h.x; c.y = h.y; } }
      if (st.gauge !== undefined) { const k = Object.keys(s.gauges)[0]; s.gauges[k].n = st.gauge; }
      if (st.name === 'coger') { s.objects.core_1.x = 11; s.objects.core_1.y = 13; }
      if (st.name === 'soltar') { s.objects.core_2.state = 'carried'; s.objects.core_2.stable = true; s.objects.core_2.x = h.x; s.objects.core_2.y = h.y; h.carries = 'core_2'; }
      s.activeHeroId = h.id; g.session.localState = s; g.session.emitLocal([], undefined);
      await new Promise((r) => setTimeout(r, 700));
      if (st.gauge !== undefined) b.syncGauges(s, false);
      window.__look && cancelAnimationFrame(window.__look);
      const [x, y, dist, pitch = 0.62] = st.look, hold = () => { b.focusOn({ x: x - 0.5, y: y - 0.5 }, true); b.dist = dist; b.pitch = pitch; b.yawIndex = 0; b.yaw = Math.PI / 4; window.__look = requestAnimationFrame(hold); }; hold();
      await new Promise((r) => setTimeout(r, 500));
      const before = JSON.stringify(g.session.localState.log?.length);
      if (st.use) g.session.send({ type: 'interact', heroId: h.id, objectId: st.use });
      if (st.walk) g.session.send({ type: 'move', heroId: h.id, to: { x: st.walk[0], y: st.walk[1] } });
      const now = g.session.localState, me = now.units[h.id];
      return { hero: h.id, at: [me.x, me.y], ap: me.ap, carries: me.carries ?? null, log: now.log?.slice(-1)[0]?.key ?? before, objects: Object.values(now.objects).filter((o) => /^(core_[12]|still_high|terminal|lift|thermal|cooling|purge)/.test(o.id)).map((o) => `${o.id}:${o.state}${o.stable ? '*' : ''}`).join(' ') };
    }, st);
    console.log(st.name, JSON.stringify(said));
    let past = 0;
    for (const [i, ms] of st.shots.entries()) { await page.waitForTimeout(Math.max(0, ms - past)); const t = Date.now(); await page.screenshot({ path: join(out, `${st.name}-${i + 1}.jpg`), quality: 86, type: 'jpeg' }); past = ms + (Date.now() - t); }
    await page.waitForFunction(() => !window.__aoth.game.busy(), { timeout: 9000 }).catch(() => console.log('  still busy'));
  }
  if (errors.length) console.log('ERRORS', [...new Set(errors)].slice(0, 10).join('\n'));
} finally { await browser.close(); }
