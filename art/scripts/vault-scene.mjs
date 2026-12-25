// Writes a map in the vault look as the game builds it (which piece stands where, floors, rock, water, lamps), for
// art/scripts/masonry/render.py to raise again in Blender from the kit's masters.
//   ASHES_PORT=4300 node art/scripts/vault-scene.mjs <mapId> <out.json> [name,x,y,dist,pitch,turn ...]     (dev server running)
// Each view given (as in liturgia/shots.mjs) goes in the file with the game's own camera, so both pictures share their viewpoint.
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const [mapId, out, ...looks] = process.argv.slice(2), port = process.env.ASHES_PORT || 4200;
if (!mapId || !out) { console.error('usage: vault-scene.mjs <mapId> <out.json>'); process.exit(1); }
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, locale: 'es-ES' });
  page.setDefaultTimeout(120000); // the machine may be busy
  await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1'));
  await page.goto('http://localhost:' + port);
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => window.__aoth?.game?.board);
  await page.evaluate((id) => window.__aoth.game.session.startLocal(7, id), mapId);
  await page.waitForFunction((id) => window.__aoth.game.board?.map.def.id === id && window.__aoth.game.board.vault && !window.__aoth.game.busy(), mapId);
  await page.evaluate(() => { const { session, board } = window.__aoth.game, s = structuredClone(session.localState); s.revealedAreas = board.map.def.areas.map((a) => a.id); session.localState = s; session.emitLocal([], undefined); }); // seen whole, its gates still shut
  await page.waitForTimeout(8000);
  const views = {};
  for (const [name, ...v] of looks.map((l) => l.split(','))) views[name] = await page.evaluate(async ([x, y, dist, pitch, turn]) => {
    const b = window.__aoth.game.board, spot = { x: x - 0.5, y: y - 0.5 };
    b.focusOn(spot, true); b.yawIndex = turn; b.yaw = Math.PI / 4 + turn * Math.PI / 2;
    for (const end = performance.now() + 900; performance.now() < end; await new Promise(requestAnimationFrame)) { b.focusOn(spot, true); b.dist = dist; b.pitch = pitch; }
    const c = b.camera, at = c.position, m = c.matrixWorld.elements;
    return [at.toArray(), [at.x - m[8], at.y - m[9], at.z - m[10]], 2 * Math.atan(Math.tan(c.fov * Math.PI / 360) * c.aspect) * 180 / Math.PI];
  }, v.map(Number));
  const scene = await page.evaluate((views) => {
    const b = window.__aoth.game.board, map = b.map, pieces = {}, sheets = {}, list = (a) => Array.from(a, (v) => +v.toFixed(4));
    b.updateCutaway(true);
    b.vault.group.traverse((o) => {
      if (o.isInstancedMesh) pieces[o.name.replace(/^vault-(deck:)?/, '')] ??= { at: list(o.instanceMatrix.array), fold: o.geometry.attributes.fold ? list(o.geometry.attributes.fold.array) : null };
      else if (o.isMesh && !/flames|shaft|falls/.test(o.name)) sheets[o.name] = { position: list(o.geometry.attributes.position.array), index: o.geometry.index ? Array.from(o.geometry.index.array) : null };
    });
    const water = [], beds = [];
    for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (['water', 'deep'].includes(map.terrainAt(x, y).kind)) water.push([x, y, map.groundY(x, y)]);
    const props = map.def.decor.filter((d) => !d.kind.startsWith('bay_') && !pieces[d.kind]).map((d) => ({ kind: d.kind, x: d.x, y: d.y, face: d.face, h: map.groundY(d.x, d.y) }));
    map.def.rows.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'P') props.push({ kind: 'vault_support', x, y, face: 'S', h: map.groundY(x, y) }); }));
    for (const s of map.def.mission?.encounter?.supports ?? []) if (map.char(s.x, s.y) !== 'P') props.push({ kind: 'vault_support', x: s.x, y: s.y, face: 'S', h: map.groundY(s.x, s.y) });
    for (const o of Object.values(window.__aoth.game.session.localState.objects)) if (['sunken', 'coffer', 'shelf', 'rack'].includes(o.look)) props.push({ kind: `cache_${o.look}`, x: o.x, y: o.y, face: 'S', h: map.groundY(o.x, o.y) });
      else if (o.look === 'seal') props.push({ kind: o.state === 'open' ? 'seal_open' : 'seal_closed', x: o.x, y: o.y, face: 'S', h: map.groundY(o.x, o.y) });
      else if (o.kind === 'sarcophagus') props.push({ kind: o.state === 'open' ? 'tomb_open' : 'tomb_closed', x: o.x, y: o.y, face: 'S', h: map.groundY(o.x, o.y) });
      else if (o.kind === 'gate' && b.greatDoor(o)) props.push({ kind: 'sealed_3', x: o.x, y: o.y, face: 'S', h: map.groundY(o.x, o.y) });
    const machines = [...b.propCell.keys()].filter((p) => p.machine).map((p) => { p.root.updateWorldMatrix(true, true); let own = [...p.machine.parts.values()][0]; while (own.isBone) own = own.parent; return { kind: p.kind, model: p.machine.model, at: list(own.matrixWorld.elements) }; });
    return { machines, mapId: map.def.id, width: map.width, height: map.height, pieces, sheets, water, props, lamps: b.vault.lamps, fires: b.vault.fires, environment: map.def.environment, views };
  }, views);
  writeFileSync(out, JSON.stringify(scene));
  console.log(out, Object.entries(scene.pieces).map(([k, v]) => `${k} ${v.at.length / 16}`).join(', '), '|', scene.lamps.length, 'lamps', scene.machines.length, 'machines');
} finally { await browser.close(); }
