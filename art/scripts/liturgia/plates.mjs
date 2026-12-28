// The book's plates of the crimson liturgy, of the crucible pact, of Arrizon's archive, of Saradyn in flames and of the carriage's wreck: photographs of the real board, with the camera down among the figures, for plates.py to paint over.
//   ASHES_PORT=4380 node art/scripts/liturgia/plates.mjs <outDir> [name,name]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [out = 'test-results/liturgia-laminas', only] = process.argv.slice(2), port = process.env.ASHES_PORT || 4200;
/** eye, target (cells and metres up), field of view, picture size; share of the rite, or the map, its gauge and who stands where. */
const PLATES = {
  'liturgia-altar': { eye: [16.9, 6.0, 8.3], at: [18.5, 5.25, 2.4], fov: 52, rite: 0.85, size: [1086, 1448] },
  'liturgia-door': { eye: [20.6, 4.3, 16.4], at: [18.3, 4.1, 10.4], fov: 50, rite: 0, size: [1672, 941] },
  'liturgia-names': { eye: [7.7, 2.4, 19.4], at: [4.6, 0.55, 24.4], fov: 50, rite: 0, size: [1086, 1448] },
  'liturgia-well': { eye: [9.7, 5.6, 8.7], at: [5.0, 1.3, 4.7], fov: 50, rite: 0, size: [1086, 1448] },
  'crisol-dome': { map: 'crucible_observatory', eye: [19.5, 5.2, 27], at: [15.6, 2.6, 8], fov: 52, gauge: ['alarm', 6], put: {}, size: [1086, 1448] },
  'crisol-yard': { map: 'crucible_observatory', eye: [22.4, 3.6, 22.6], at: [14.6, 2.7, 8], fov: 48, gauge: ['alarm', 8], put: { soot_automaton: [12, 12], kael: [23, 22] }, size: [1672, 941] },
  'crisol-mist': { map: 'crucible_observatory', eye: [30, 7, 11], at: [38, 1.5, 4], fov: 56, gauge: ['alarm', 2], put: {}, size: [1086, 1448] },
  'crisol-well': { map: 'crucible_chamber', eye: [20.6, 3.9, 26.2], at: [17.4, 2.0, 11], fov: 48, gauge: ['pressure', 80], put: { vhar: [18, 7], kael: [18, 29] }, size: [1672, 941] },
  'archivo-bridge': { map: 'caldera_threshold', eye: [22.8, 4.9, 17.2], at: [30.2, 1.7, 11.8], fov: 56, put: { kael: [28, 14, 1] }, size: [1672, 941] },
  'archivo-hall': { map: 'caldera_archive', eye: [19.2, 3.3, 20.4], at: [15.9, 1.7, 10.4], fov: 60, gauge: ['heat', 30], put: { veyr: [17, 15] }, size: [1672, 941] },
  'archivo-shelves': { map: 'caldera_archive', eye: [18.6, 1.9, 17.2], at: [15.9, 1.8, 9.6], fov: 52, gauge: ['heat', 14], put: { veyr: [17, 12] }, size: [1086, 1448] },
  'archivo-fire': { map: 'caldera_archive', eye: [20.6, 2.7, 19.4], at: [13.8, 1.25, 14.6], fov: 54, gauge: ['heat', 70], put: { veyr: [16, 16] }, fire: true, size: [1086, 1448] },
  // `hoods`: where the hooded monks wait and the cell they look at; `cast`: whoever the board does not hold yet, made out of one it does; `look`: the cell a figure looks at; `open`: doors
  'llamas-monjes': { map: 'saradyn_monastery', eye: [19.6, 6.9, 19.4], at: [14.7, 5.75, 11.4], fov: 46, cast: { alric: 'eliza' }, put: { alric: [15, 9] }, look: { alric: [16, 15] }, hoods: [[12, 15, 19, 17], [13, 17, 16, 13], [16, 17, 15, 13], [18, 15, 16, 19], [17, 12, 15, 9]], size: [1672, 941] },
  'llamas-capuchas': { map: 'saradyn_monastery', eye: [19.4, 6.7, 18.7], at: [15.7, 5.9, 11], fov: 50, cast: { alric: 'eliza' }, put: { alric: [16, 10] }, look: { alric: [18, 16] }, hoods: [[17, 15, 15, 20], [18, 13, 15, 17], [14, 12, 16, 9]], size: [1086, 1448] },
  'llamas-puerta': { map: 'saradyn_monastery', eye: [30.6, 2.0, 26.4], at: [27.4, 1.3, 18.4], fov: 46, put: {}, hoods: [[27, 18, 27, 10], [28, 20, 27, 10], [27, 21, 28, 10], [29, 22, 27, 10], [27, 23, 30, 30]], open: ['gate_27_19', 'gate_28_19'], size: [1672, 941] },
  'llamas-cripta': { map: 'saradyn_monastery', eye: [29.8, 0.9, 27.8], at: [27.5, 1.6, 21.4], fov: 54, cast: { alric: 'veil_spider' }, put: { eliza: [28, 24], alric: [29, 22] }, look: { alric: [30, 28] }, hoods: [[27, 23, 28, 28]], size: [1086, 1448] },
  'restos-bridge': { map: 'wreckage', eye: [20.5, 12.6, 42.5], at: [10.6, 7.4, 27.5], fov: 52, put: { mire_mother: [10, 32], kael: [11, 25], morvane: [10, 37] }, size: [1672, 941] },
  'restos-hall': { map: 'wreckage', eye: [42.6, 8.4, 31.2], at: [38.2, 6.9, 18.6], fov: 58, put: { morvane: [39, 21], merick: [42, 24], kael: [37, 27] }, size: [1672, 941] },
};
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 1086, height: 1448 }, deviceScaleFactor: 2, locale: 'es-ES' });
  page.setDefaultTimeout(120000); page.on('pageerror', (e) => console.log('ERROR', e.message));
  await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1')); // twice the size of the plate: the brush works on the big one
  await page.goto('http://localhost:' + port);
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => window.__aoth?.game?.board);
  let on = '';
  await page.addStyleTag({ content: 'body * { visibility: hidden !important } .board canvas, canvas[data-engine] { visibility: visible !important }' });
  for (const [name, p] of Object.entries(PLATES)) {
    if (only && !only.split(',').includes(name)) continue;
    const map = p.map ?? 'crimson_liturgy';
    if (on !== map || p.hoods) { // hoods and cast start from a whole board
      on = map; await page.evaluate((m) => window.__aoth.game.session.startLocal(7, m), map);
      await page.waitForFunction((m) => window.__aoth.game.board?.map.def.id === m, map);
      await page.evaluate(() => window.__aoth.game.skipArrival()); await page.waitForFunction(() => !window.__aoth.game.busy() && !window.__aoth.game.cinematic());
      await page.evaluate(() => window.__aoth.game.debug('revealAll')); await page.waitForTimeout(3000); // whoever lives in a room comes with it
    }
    await page.setViewportSize({ width: p.size[0], height: p.size[1] });
    await page.evaluate((p) => {
      const g = window.__aoth.game, b = g.board, s = structuredClone(g.session.localState);
      s.revealedAreas = b.map.def.areas.map((x) => x.id); const units = Object.values(s.units);
      if (p.map) {
        if (p.gauge) s.gauges[p.gauge[0]].n = p.gauge[1];
        s.trails = p.fire ? b.map.def.mission.encounter.triggers.flatMap((t) => t.do).filter((d) => d.type === 'burn' && !d.out).flatMap((d) => d.cells).map((c) => ({ ...c, by: 'fire' })) : [];
        for (const [who, from] of Object.entries(p.cast ?? {})) { const u = structuredClone(units.find((x) => x.defId === from)); Object.assign(u, { id: who + '_1', defId: who }); s.units[u.id] = u; units.push(u); }
        if (p.hoods) { for (const o of Object.values(s.objects)) if (o.kind === 'token') delete s.objects[o.id]; p.hoods.forEach(([x, y], i) => { s.objects['hood_' + i] = { id: 'hood_' + i, kind: 'token', x, y, state: 'closed', holds: 'red' }; }); }
        for (const id of p.open ?? []) s.objects[id].state = 'open';
        for (const u of units) { const at = p.put[u.defId]; if (at) Object.assign(u, { x: at[0], y: at[1], ...(at[2] ? { z: at[2] } : {}), awake: true }); else delete s.units[u.id]; }
      } else {
        s.clock.progress = Math.round(s.clock.limit * p.rite); for (const u of units) if (u.defId.startsWith('chalice')) u.awake = true;
        Object.assign(units.find((u) => u.defId === 'chalice_priestess'), { x: 17, y: 3 });
        for (const u of units) if (u.side === 'hero') Object.assign(u, { x: 21, y: 25 });
      }
      g.session.localState = s; g.session.emitLocal([], undefined);
      window.__plate = p;
      if (b.plated) return; b.plated = true;
      const apply = b.applyCamera.bind(b);
      b.applyCamera = () => { const q = window.__plate; b.target.set(...q.at); b.dist = Math.hypot(...q.eye.map((v, i) => v - q.at[i])); apply(); b.camera.position.set(...q.eye); b.camera.lookAt(...q.at); b.camera.fov = q.fov; b.camera.updateProjectionMatrix(); b.camera.updateMatrixWorld(); };
    }, p);
    if (p.hoods) { // sculpted figures come after their stand-ins
      await page.evaluate(() => { const { board: b, session } = window.__aoth.game; b.sync(session.localState, true); });
      await page.waitForFunction((who) => who.every((d) => [...window.__aoth.game.board.units.values()].some((v) => v.unit.defId === d)), Object.keys(p.put));
      await page.evaluate(() => Promise.all([...window.__aoth.game.board.units.values()].map((v) => v.mini.root.userData.characterReady)));
    }
    await page.waitForTimeout(5000); // the presenter hides whoever no hero sees: the board is told again who is there
    const clear = () => { const { board: b, session } = window.__aoth.game; const { look = {}, hoods = [] } = window.__plate, face = (root, from, to) => { if (root) root.rotation.set(0, Math.atan2(to[0] - from[0], to[1] - from[1]), 0); }; b.sync(session.localState, true); b.setSelected(null); b.grid.visible = b.overlay.visible = b.hoverMesh.visible = false; b.grid.material.opacity = 0; hoods.forEach(([x, y, ...to], i) => face(b.figures.get('hood_' + i)?.root, [x, y], to)); for (const v of b.units.values()) { if (look[v.unit.defId]) face(v.mini.root, [v.unit.x, v.unit.y], look[v.unit.defId]); v.bar.material.visible = false; if (v.mini.root.userData.plinth) v.mini.root.userData.plinth.visible = false; v.mini.root.traverse((o) => { if (o.isPoints || /^(Ring|Torus|Octahedron)Geometry$/.test(o.geometry?.type)) o.material.visible = false; }); } };
    await page.evaluate(clear);
    await page.waitForTimeout(1500); await page.evaluate(clear); await page.waitForTimeout(150); // the turn's own marks may have come back meanwhile
    await page.screenshot({ path: join(out, name + '.png') });
    console.log(name);
  }
} finally { await browser.close(); }
