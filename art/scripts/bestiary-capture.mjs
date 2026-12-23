// Puts each creature of the bestiary in a real game (Crypt, throne room), captures it, lets the Hollow play its turn with it and measures the frame.
//   node art/scripts/bestiary-capture.mjs [id,id|all]   → docs/art/bestiary/<id>/game.webp and docs/art/bestiary/metrics.json
// Needs the dev server (ASHES_PORT, 4200 by default) and Chrome.
import { chromium } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const DOCS = 'docs/art/bestiary/', OUT = DOCS + 'metrics.json', port = process.env.ASHES_PORT || 4200;
const beasts = JSON.parse(readFileSync(DOCS + 'manifest.json', 'utf8')).map(({ id, cells: [w, l] }) => ({ fig: id, id: id.replace(/_captain$/, ''), w, l })); // written by tools/bestiary-manifest.ts
const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : null;
const metrics = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, locale: 'es-ES' });
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.setDefaultTimeout(120000);
await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1'));
await page.routeWebSocket(new RegExp(`^ws://localhost:${port}/`), () => {});
await page.goto(`http://localhost:${port}`);
await page.getByTestId('new-game').click();
await page.waitForFunction(() => window.__aoth?.game?.board);
// the heroes' entrance (render/arrival): called off while it still loads, it would leave them unseen; the next games never start theirs
await page.waitForFunction(() => window.__aoth.game.session.arrival()?.began != null);
await page.evaluate(() => window.__aoth.game.skipArrival());
const calm = () => page.waitForFunction(() => !window.__aoth.game.busy() && !window.__aoth.game.cinematic());
await page.evaluate(() => { const g = window.__aoth.game; g.session.startLocal(7, 'crypt_of_ashes'); g.skipArrival(); }); await calm();
await page.evaluate(() => window.__aoth.game.debug('skipToBoss')); await calm();
const base = await page.evaluate(() => structuredClone(window.__aoth.game.session.localState));
let bad = 0;
for (const b of beasts.filter((x) => !only || only.includes(x.fig))) {
  errors.length = 0;
  const started = Date.now();
  await page.evaluate(({ base, b }) => {
    const s = structuredClone(base), was = Object.values(s.units).find((u) => u.defId === 'varkhul'), boss = { ...was, id: 'beast_' + b.fig };
    for (const u of Object.values(s.units)) if (u.side === 'enemy') delete s.units[u.id]; // a new id: the board keeps the figure of a unit it already knows
    s.units[boss.id] = boss;
    Object.assign(boss, { defId: b.id, x: 19, y: 4, hp: 60, maxHp: 60, awake: true, captain: b.fig !== b.id || undefined, tail: b.w * b.l > 1 ? { x: b.w - 1, y: b.l - 1 } : undefined });
    if (!boss.tail) delete boss.tail;
    if (!boss.captain) delete boss.captain;
    s.flags = { ...s.flags, bossDefensive: true, bossEnraged: true };
    Object.values(s.units).filter((u) => u.side === 'hero').forEach((h, i) => { h.x = 18 + i; h.y = 5 + s.units[boss.id].y - 4 + b.l; });
    s.id = 'bestiary_' + b.fig;
    window.__aoth.game.session.playLocal(s, 'aoth.bestiary'); window.__aoth.game.skipArrival();
  }, { base, b });
  await calm();
  const mini = await page.waitForFunction((id) => {
    const v = [...window.__aoth.game.board.units.values()].find((x) => x.unit.defId === id && !x.unit.dead);
    let skinned = false; v?.mini.root.traverse((o) => { if (o.isSkinnedMesh) skinned = true; });
    return skinned && v.mini.kind;
  }, b.id).then((h) => h.jsonValue());
  const load = Date.now() - started;
  await page.evaluate(({ x, y, zoom }) => { const g = window.__aoth.game.board; g.setOverlay([]); g.yaw = Math.PI / 4; g.yawIndex = 0; g.focusOn({ x, y }, true, zoom); }, { x: 19 + (b.w - 1) / 2 - .35, y: 4 + (b.l - 1) / 2 - .2, zoom: 6.5 + .5 * Math.max(b.w, b.l) });
  const hide = await page.addStyleTag({ content: '* { visibility: hidden } canvas.board-canvas { visibility: visible }' });
  await page.waitForTimeout(2600);
  const shot = await page.screenshot({ type: 'png' });
  const webp = await page.evaluate(async (b64) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = new OffscreenCanvas(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); const f = await c.convertToBlob({ type: 'image/webp', quality: .86 }); let s = ''; for (const x of new Uint8Array(await f.arrayBuffer())) s += String.fromCharCode(x); return btoa(s); }, shot.toString('base64'));
  writeFileSync(`${DOCS}${b.fig}/game.webp`, Buffer.from(webp, 'base64'));
  const frame = await page.evaluate(async () => {
    const g = window.__aoth.game.board, r = g.renderer, cpu = []; let n = 0; const t0 = performance.now();
    await new Promise((ok) => { const tick = () => { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(tick) : ok(); }; tick(); });
    const fps = Math.round(n / ((performance.now() - t0) / 1000));
    for (let i = 0; i < 20; i++) { const t = performance.now(); g.draw(); cpu.push(performance.now() - t); }
    return { fps, drawMs: +cpu.sort((a, c) => a - c)[10].toFixed(2), calls: r.info.render.calls, triangles: r.info.render.triangles, textures: r.info.memory.textures };
  });
  await hide.evaluate((n) => n.remove());
  // the Hollow's turn: it must walk, strike and give the turn back without a single error
  const heroes = await page.evaluate(() => Object.values(window.__aoth.game.session.localState.units).filter((u) => u.side === 'hero').map((u) => u.id));
  for (const heroId of heroes) { await page.evaluate((c) => window.__aoth.game.send(c), { type: 'endActivation', heroId }); await calm(); }
  await page.evaluate(() => { if (window.__aoth.game.session.localState.phase === 'heroes') window.__aoth.game.send({ type: 'endRound' }); }); await calm();
  const after = await page.evaluate((id) => { const s = window.__aoth.game.session.localState, u = Object.values(s.units).find((x) => x.defId === id); return { round: s.round, x: u?.x, y: u?.y, tail: u?.tail ?? null, hurt: Object.values(s.units).filter((h) => h.side === 'hero' && h.hp < h.maxHp).length }; }, b.id);
  metrics[b.fig] = { ...frame, loadMs: load, turn: after, errors: errors.slice(0, 4) };
  if (mini !== b.fig || errors.length) bad++;
  console.log(b.fig, mini === b.fig ? 'ok' : `DIBUJA ${mini}`, JSON.stringify(metrics[b.fig]).slice(0, 300));
  writeFileSync(OUT, JSON.stringify(metrics, null, 1) + '\n');
}
await browser.close();
process.exitCode = bad ? 1 : 0;
