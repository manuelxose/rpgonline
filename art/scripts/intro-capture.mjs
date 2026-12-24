// Mission intro cinematic filmed in the game itself: a flight over an outdoor board that ends exactly on its opening view.
//   node art/scripts/intro-capture.mjs "<atlas chapter name>" [--still <second> ...]     (dev server on ASHES_PORT, default 4200)
// Encodes with FFmpeg (VP9, no sound) to apps/web/public/assets/intros/<mapId>.webm; register it in ui/mission-intro.ts. --still only
// writes single frames, for a look, to test-results/intro-<mapId>/. The clock is stepped by hand, so a slow machine drops no frames.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

const [chapter, ...rest] = process.argv.slice(2);
if (!chapter) { console.error('usage: intro-capture.mjs <chapter> [--still <second> ...]'); process.exit(1); }
const stills = rest.flatMap((a, i) => (a === '--still' ? [Number(rest[i + 1])] : []));
// a map of its own flies by its own beats, [second, eye, look], heights above the ground there; the last beat is the board's opening view
const FLIGHTS = {
  // over the crowns, down to the road, along the wagons, the wounded round their fire, the den through the trees, and back to the party
  saradyn_escort: [[0, [44, 21, 50], [17, 2, 14]], [3.4, [33.5, 6, 35.5], [22, 1, 19]], [6.4, [24.6, 2.6, 22.4], [18, .9, 15]], [8.8, [21.2, 2.4, 17.8], [16.6, .8, 13.6]],
    [11.8, [30.2, 3, 12.6], [27, .4, 7.8]], [12.8, [30.6, 3, 12.4], [27, .4, 7.7]], [15.4, [18.4, 7, 13], [7.4, .6, 4.6]], [17.6, [15, 4.2, 10.2], [5.2, .3, 3]]],
};
const FPS = 24, HOLD = 0.6; // the last moment holds still, so the board takes over without a jump
const port = process.env.ASHES_PORT ?? '4200';
const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist', '--force_high_performance_gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'es-ES' });
page.on('pageerror', (e) => console.error('page:', e.message));
await page.routeWebSocket(new RegExp(`^ws://localhost:${port}/`), () => {}); // no live reload half-way
await page.addInitScript(() => {
  sessionStorage.setItem('aoth.intro', '1');
  localStorage.setItem('aoth.settings.v1', JSON.stringify({ quality: 'high', reducedMotion: true })); // no cinematic over the board being filmed
});
await page.goto(`http://localhost:${port}/`);
await page.getByTestId('pick-map').click();
await page.locator('.chapter', { hasText: chapter }).first().click();
await page.getByTestId('board').waitFor();
await page.waitForFunction(() => window.__aoth?.board, null, { timeout: 60000 });
await page.evaluate(() => window.__aoth.board.woodland?.ready); // a forest without trees films very fast
await page.waitForTimeout(8000); // props and figures load after the board

const { mapId, FLIGHT } = await page.evaluate(({ FPS, FLIGHTS }) => {
  const b = window.__aoth.board, W = b.map.width, H = b.map.height;
  cancelAnimationFrame(b.raf);
  window.requestAnimationFrame = () => 0;
  b.setOverlay([]); // no movement grid, cursor or selection in a cinematic
  b.setSelected(null);
  b.setHover(null, true);
  const end = b.camera.position.toArray(), aim = [b.target.x, b.target.y + 0.3, b.target.z], centre = [W / 2, 0, H / 2];
  const back = end.map((v, i) => v + (v - aim[i]) * 9 / Math.hypot(...end.map((e, k) => e - aim[k])));
  // far out in the haze, round the south cliff, then down the line of the game's own view: [second, eye, look]
  const own = FLIGHTS[b.map.def.id], FLIGHT = own ? own.at(-1)[0] + 3 : 10, land = (x, z) => b.terrain?.shape.heightAt(Math.floor(x), Math.floor(z), x - Math.floor(x), z - Math.floor(z)) ?? 0;
  const keys = own ? [...own.map(([t, e, l]) => [t, [e[0], e[1] + land(e[0], e[2]), e[2]], [l[0], l[1] + land(l[0], l[2]), l[2]]]), [FLIGHT - 1.3, back, aim], [FLIGHT, end, aim]]
    : b.map.def.id === 'broken_tower'
    // low over the plain to the great fall and its gate, up the river's stair past the keep, then back over the armoury
    ? [[0, [16.8, 1.5, H + 3.5], [16, 4.9, 20]], [FLIGHT * .3, [16.4, 2.5, 30.5], [16, 3.5, 20]], [FLIGHT * .55, [22.5, 11.5, 28], [15.2, 7, 10]], [FLIGHT * .8, back, aim], [FLIGHT, end, aim]]
    : [[0, [-46, -6, H + 44], centre], [FLIGHT * .42, [-10, 6, H + 30], [W / 2, -1, H * .62]], [FLIGHT * .78, back, aim], [FLIGHT, end, aim]];
  const slope = (k, c, i) => (k === 0 || k === keys.length - 1 ? 0 : (keys[k + 1][c][i] - keys[k - 1][c][i]) / (keys[k + 1][0] - keys[k - 1][0]));
  const at = (t, c) => {
    const k = Math.min(keys.length - 2, Math.max(0, keys.findIndex((q) => q[0] > t) - 1)), d = keys[k + 1][0] - keys[k][0], u = Math.min(1, (t - keys[k][0]) / d);
    return [0, 1, 2].map((i) => (2 * u ** 3 - 3 * u * u + 1) * keys[k][c][i] + (u ** 3 - 2 * u * u + u) * d * slope(k, c, i) + (3 * u * u - 2 * u ** 3) * keys[k + 1][c][i] + (u ** 3 - u * u) * d * slope(k + 1, c, i));
  };
  for (const v of b.units.values()) v.bar.layers.disableAll(); // no health bars in a film
  let now = 0;
  // a castle keeps its walls whole until the camera comes down on the party
  const cut = b.fortress?.aim;
  if (cut) b.fortress.aim = (floor, watched, ...rest) => cut(floor, now < FLIGHT * .66 ? [] : watched, ...rest);
  const start = b.clock.getElapsed();
  b.lens = 0; // nothing is left out before the camera
  b.clock = { update() {}, getDelta: () => 1 / FPS, getElapsed: () => start + now };
  b.applyCamera = () => {
    const t = Math.min(now, FLIGHT);
    b.camera.position.set(...(t >= FLIGHT ? end : at(t, 1)));
    b.camera.lookAt(...(t >= FLIGHT ? aim : at(t, 2)));
  };
  if (own) { // a place before anyone plays there: no life bars, no rings, and the party has yet to arrive
    for (const v of b.units.values()) { v.bar.material.visible = false; v.mini.root.traverse((o) => { if (o.isPoints || o.geometry?.type === 'RingGeometry') o.material.visible = false; }); if (v.unit.side === 'hero') v.mini.root.removeFromParent(); }
    b.escort?.actor.root.removeFromParent();
    const melt = b.terrain.occlude; b.terrain.occlude = (from, watch) => melt(from, now > FLIGHT - 3 ? watch : []); // nothing opens for figures until the board's own view
  }
  // read in the same task that draws: the buffer is not kept
  window.film = (t) => { now = t; b.loop(); return b.renderer.domElement.toDataURL('image/jpeg', .96).split(',')[1]; };
  return { mapId: b.map.def.id, FLIGHT };
}, { FPS, FLIGHTS });

const dir = `test-results/intro-${mapId}`;
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const film = async (t, name) => writeFileSync(`${dir}/${name}.jpg`, Buffer.from(await page.evaluate((s) => window.film(s), t), 'base64'));
if (stills.length) for (const t of stills) { for (let i = 0; i < 8; i++) await page.evaluate((s) => window.film(s), t); await film(t, `still-${t}`); }
else {
  for (let f = 0; f < (FLIGHT + HOLD) * FPS; f++) await film(f / FPS, `f-${String(f).padStart(4, '0')}`);
  // JPEG frames are full range, and Chrome's hardware decoder gives up on such a VP9 film
  const LIMITED = ['-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];
  const video = `apps/web/public/assets/intros/${mapId}.webm`;
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', `${dir}/f-%04d.jpg`, '-c:v', 'libvpx-vp9', ...(mapId === 'broken_tower' ? ['-g', '48', '-crf', '45'] : ['-crf', '36']), '-b:v', '1250k', '-deadline', 'good', '-cpu-used', '3', '-row-mt', '1', ...LIMITED, '-an', video]); // the JPEGs' full range broke Chrome's VP9 decoder
  console.log('video', video);
}
await browser.close();
