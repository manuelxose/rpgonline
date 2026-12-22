// Watches the demonstration of El Puente de Raíces play itself: node art/scripts/rootbridge-demo.mjs <outDir> [minutes] [seed]
// Needs the dev server (ASHES_PORT). Every few seconds it reads window.__aoth.game.report(); VIDEO=1 also records it, SHOTS=n keeps n pictures.
// It ends with a summary, and with exit code 1 if the party stood idle, the page failed or no order was given.
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const [out = 'test-results/rootbridge/demo', minutes = '2', seed = '4242'] = process.argv.slice(2), PORT = process.env.ASHES_PORT || '4200';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, locale: 'es-ES', ...(process.env.VIDEO ? { recordVideo: { dir: out, size: { width: 1600, height: 900 } } } : {}) });
const page = await context.newPage(), errors = [], log = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => errors.push('PAGE ' + e.message.slice(0, 300)));
page.on('crash', () => errors.push('PAGE CRASHED'));
await page.routeWebSocket(new RegExp(`^ws://localhost:${PORT}/`), () => {}); // no live reload under it
await page.addInitScript((q) => { sessionStorage.setItem('aoth.intro', '1'); localStorage.setItem('aoth.settings.v1', JSON.stringify({ quality: q, music: 0, effects: 0, ambience: 0, narration: false, tutorialDone: true })); }, process.env.QUALITY || 'high');
const t0 = Date.now(), secs = () => Math.round((Date.now() - t0) / 1000);
await page.goto(`http://localhost:${PORT}/?demo&seed=${seed}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
await page.waitForFunction(() => window.__aoth?.game?.report?.()?.orders > 0, null, { timeout: 90_000 });
const loaded = secs(), games = [];
let shots = 0, idle = 0, last = null;
const every = (+minutes * 60_000) / Math.max(1, +(process.env.SHOTS || 6));
while (Date.now() - t0 < +minutes * 60_000 && !errors.includes('PAGE CRASHED')) {
  const r = await Promise.race([page.evaluate(() => ({ ...window.__aoth.game.report(), heap: performance.memory?.usedJSHeapSize / 1048576 | 0 })), new Promise((_, no) => setTimeout(() => no('hung'), 60_000))]).catch((e) => ({ failed: String(e).slice(0, 120) }));
  if (r.failed === 'hung') { errors.push(`PAGE HUNG at ${secs()} s`); break; }
  if (!r.failed) {
    idle = Math.max(idle, r.mode === 'auto' && r.orders ? r.sinceProgress : 0);
    if (r.mode === 'over' && last?.mode !== 'over') games.push({ seed: r.seed, end: r.phase, map: r.map, round: r.round, orders: r.orders, at: secs() });
    log.push({ at: secs(), map: r.map, seed: r.seed, round: r.round, phase: r.phase, mode: r.mode, style: r.style, goal: r.goal, idle: r.sinceProgress, orders: r.orders, reconsidered: r.reconsidered, recovered: r.recovered, roots: r.roots.length, hearts: r.hearts, heroes: r.units.filter((u) => u.side === 'hero').map((u) => `${u.id}@${u.x},${u.y}:${u.hp}`).join(' '), foes: r.units.filter((u) => u.side === 'enemy').length, ...r.perf, heap: r.heap });
    last = r;
  }
  if (Date.now() - t0 > shots * every + loaded * 1000) await page.screenshot({ path: `${out}/${String(shots++).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 85 }).catch(() => {});
  await page.waitForTimeout(2500);
}
await writeFile(`${out}/log.json`, JSON.stringify({ games, errors, log }, null, 1));
const fps = log.map((l) => l.fps).filter(Boolean).sort((a, b) => a - b), pct = (p) => fps[Math.floor(fps.length * p)];
console.log(JSON.stringify({ loaded, seconds: secs(), games, orders: log.at(-1)?.orders, maxIdle: idle, reconsidered: Math.max(...log.map((l) => l.reconsidered)), recovered: Math.max(...log.map((l) => l.recovered)), fps: { p10: pct(0.1), p50: pct(0.5) }, heap: [log[0]?.heap, log.at(-1)?.heap], last: log.at(-1), errors: [...new Set(errors)] }, null, 1));
await Promise.race([context.close(), new Promise((r) => setTimeout(r, 6000))]);
process.exit(errors.some((e) => e.startsWith('PAGE')) || idle > 8 || !log.at(-1)?.orders ? 1 : 0);
