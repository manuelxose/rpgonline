// What the brief asks to see besides the views (views.mjs): the table at 1280 × 720, one square on two floors of the archive, what the rules make of each square, and a short film of two shoves.
//   ASHES_PORT=4420 node art/scripts/caldera/approval.mjs <outDir> [mesa,pisos,rejilla,video]
import { chromium } from '@playwright/test';
import { mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const [out = 'test-results/caldera/aprobacion', only] = process.argv.slice(2), port = process.env.ASHES_PORT || 4200, A = 'caldera_threshold', B = 'caldera_archive', wants = (k) => !only || only.split(',').includes(k);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist', '--force-high-performance-gpu'] }), errors = [];
const table = async (map, options = {}) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'es-ES', ...options }); page.setDefaultTimeout(150000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1'));
  await page.goto('http://localhost:' + port); await page.getByTestId('new-game').click(); await page.waitForFunction(() => window.__aoth?.game?.board);
  await page.evaluate((id) => window.__aoth.game.session.startLocal(7, id), map);
  await idle(page, map); await page.evaluate(() => window.__aoth.game.debug('revealAll')); await page.waitForTimeout(4000); await idle(page, map);
  return page;
};
const idle = (page, map) => page.waitForFunction((id) => { window.__aoth.game.presenterRef()?.throwDice(); return (!id || window.__aoth.game.board?.map.def.id === id) && !window.__aoth.game.busy(); }, map);
const set = async (page, change, arg) => { await page.evaluate(([f, arg]) => { const { session } = window.__aoth.game, s = structuredClone(session.localState); (0, eval)('(' + f + ')')(s, arg); session.localState = s; session.emitLocal([], undefined); }, [change.toString(), arg]); await idle(page); };
const look = (page, x, y, dist, pitch, turn = 0, ms = 1500, z) => page.evaluate(async ([x, y, dist, pitch, turn, ms, z]) => {
  const b = window.__aoth.game.board; b.yawIndex = turn; b.yaw = Math.PI / 4 + turn * Math.PI / 2; b.updateCutaway(true);
  for (const end = performance.now() + ms; performance.now() < end; await new Promise(requestAnimationFrame)) { b.focusOn({ x, y, ...(z ? { z } : {}) }, true); b.dist = dist; b.pitch = pitch; }
}, [x, y, dist, pitch, turn, ms, z]);
const nobody = (s) => { for (const u of Object.values(s.units)) if (u.side === 'enemy') delete s.units[u.id]; };
try {
  for (const [name, map] of [['caldera', A], ['archivo', B]]) {
    if (!wants('mesa') && !wants('rejilla') && !wants('pisos')) continue;
    const page = await table(map);
    if (wants('mesa')) { await page.waitForTimeout(1500); await page.screenshot({ path: join(out, `mesa-720-${name}.jpg`), type: 'jpeg', quality: 88 }); console.log('mesa', name); }
    if (wants('rejilla')) {
      const png = await page.evaluate(() => {
        const m = window.__aoth.game.board.map, Q = 26, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = m.width * Q; c.height = m.height * Q + 40; g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, c.width, c.height); g.font = '11px sans-serif'; g.textAlign = 'center';
        const tint = (l) => `hsl(${l < 0 ? 200 : 95 - l * 6} 38% ${34 + l * 2.2}%)`, count = {};
        for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) {
          const k = m.terrainAt(x, y).kind, l = m.levelAt(x, y), up = m.surfaces(x, y).filter((z) => z), walk = !['wall', 'void', 'lava', 'obstacle', 'pillar'].includes(k); count[k] = (count[k] ?? 0) + 1;
          g.fillStyle = k === 'lava' ? '#c8330d' : k === 'void' ? '#000' : k === 'wall' ? '#26262b' : k === 'obstacle' || k === 'pillar' ? '#6b6470' : tint(l); g.fillRect(x * Q + 1, y * Q + 1, Q - 2, Q - 2);
          if (up.length) { g.strokeStyle = '#58c7ff'; g.lineWidth = 3; g.strokeRect(x * Q + 3, y * Q + 3, Q - 6, Q - 6); }
          if (walk || up.length) { g.fillStyle = '#fff'; g.fillText(up.length ? `${m.surfaceLevel(x, y, up[0])}/${l}` : l, x * Q + Q / 2, y * Q + Q / 2 + 4); }
        }
        g.textAlign = 'left'; g.font = '14px sans-serif'; g.fillStyle = '#fff'; g.fillText('Lo que ven las reglas. Número: nivel del suelo (arriba/abajo si hay dos pisos). Azul: segundo piso. Rojo: lava. Negro: vacío o muro. Gris: obstáculo.', 8, m.height * Q + 25);
        return [c.toDataURL('image/png').split(',')[1], count];
      });
      (await import('node:fs')).writeFileSync(join(out, `rejilla-${name}.png`), Buffer.from(png[0], 'base64')); console.log('rejilla', name, JSON.stringify(png[1]));
    }
    if (wants('pisos')) { // one walks over, one stands under: the same square
      const [x, y, dist, z] = map === A ? [29, 13, 25, 1] : [16, 8, 17, 1];
      await set(page, nobody); await set(page, (s, [x, y]) => { Object.assign(s.units.sylra, { x, y, z: 1, activated: false, ap: 2 }); Object.assign(s.units.eldric, { x, y }); delete s.units.eldric.z; s.activeHeroId = 'sylra'; }, [x, y]);
      await look(page, x, y, dist, .75, 0, 1500, z); await page.screenshot({ path: join(out, `dos-pisos-${name}.jpg`), type: 'jpeg', quality: 88 }); console.log('pisos', name);
    }
    await page.close();
  }
  if (wants('video')) {
    const dir = join(out, 'v'), page = await table(A, { recordVideo: { dir, size: { width: 1280, height: 720 } } }), film = page.video();
    const send = (c) => page.evaluate((c) => window.__aoth.game.session.send(c), c), marks = [];
    const foe = (s, [id, defId, x, y, z]) => { const v = { ...s.units.kael, id, defId, side: 'enemy', x, y, hp: 60, maxHp: 60, awake: true, statuses: [], inventory: [], equipment: {}, cooldowns: { ash_eruption: 9 }, activated: false }; delete v.carries; delete v.z; if (z) v.z = z; s.units[id] = v; };
    await set(page, nobody); await set(page, foe, ['foe', 'obsidian_pilgrim', 31, 8]);
    for (let i = 0; i < 12; i++) {
      await set(page, (s) => { Object.assign(s.units.kael, { x: 31, y: 7, ap: 2, move: 5, hp: 14, activated: false, cooldowns: {}, statuses: [] }); delete s.units.kael.z; Object.assign(s.units.foe, { x: 31, y: 8 }); s.activeHeroId = 'kael'; });
      await look(page, 31, 8, 13, .7, 0, 900); const from = Date.now(); await send({ type: 'ability', heroId: 'kael', abilityId: 'shield_bash', target: { unitId: 'foe' } }); await page.waitForTimeout(500); await idle(page); await page.waitForTimeout(1200);
      if (await page.evaluate(() => window.__aoth.game.session.localState.units.foe.y !== 8)) { marks.push([from - 700, Date.now()]); break; }
    }
    await set(page, nobody);
    for (let i = 0; i < 12; i++) {
      await set(page, foe, ['keeper', 'veyr', 28, 13, 1]); await set(page, (s) => { for (const [id, y] of [['kael', 22], ['eldric', 23], ['maelis', 24]]) { Object.assign(s.units[id], { x: 5, y, activated: true }); delete s.units[id].z; } Object.assign(s.units.sylra, { x: 29, y: 13, z: 1, hp: 14, statuses: [], activated: true }); });
      await look(page, 29, 13, 14, .82, 0, 900); const from = Date.now(); await send({ type: 'endRound' }); await page.waitForTimeout(500); await idle(page); await page.waitForTimeout(1000);
      if (await page.evaluate(() => !window.__aoth.game.session.localState.units.sylra.z)) { marks.push([from - 700, Date.now()]); break; }
    }
    const end = Date.now(); await page.close(); const raw = await film.path(), long = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', raw]).toString(), at = (t) => (long - (end - t) / 1000).toFixed(2);
    const cut = marks.map(([a, b], i) => `[0:v]trim=${at(a)}:${at(b)},setpts=PTS-STARTPTS[v${i}]`).join(';') + ';' + marks.map((_, i) => `[v${i}]`).join('') + `concat=n=${marks.length}[v]`;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-filter_complex', cut, '-map', '[v]', '-c:v', 'libx264', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, 'empujones.mp4')]); rmSync(dir, { recursive: true });
    console.log('video', marks.map(([a, b]) => `${at(a)}–${at(b)}`).join(' '), 'de', long);
  }
  if (errors.length) console.log('ERRORS', [...new Set(errors)].slice(0, 5).join('\n'));
} finally { await browser.close(); }
