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
const FPS = 24, FLIGHT = 10, HOLD = 1; // the last second holds still, so the board takes over without a jump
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
await page.waitForTimeout(8000); // props and figures load after the board

const mapId = await page.evaluate(({ FPS, FLIGHT }) => {
  const b = window.__aoth.board, W = b.map.width, H = b.map.height;
  cancelAnimationFrame(b.raf);
  window.requestAnimationFrame = () => 0;
  b.setOverlay([]); // no movement grid, cursor or selection in a cinematic
  b.setSelected(null);
  b.setHover(null, true);
  const end = b.camera.position.toArray(), aim = [b.target.x, b.target.y + 0.3, b.target.z], centre = [W / 2, 0, H / 2];
  const back = end.map((v, i) => v + (v - aim[i]) * 9 / Math.hypot(...end.map((e, k) => e - aim[k])));
  // far out in the haze, round the south cliff, then down the line of the game's own view: [second, eye, look]
  const keys = b.map.def.id === 'broken_tower'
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
  // read in the same task that draws: the buffer is not kept
  window.film = (t) => { now = t; b.loop(); return b.renderer.domElement.toDataURL('image/jpeg', .96).split(',')[1]; };
  return b.map.def.id;
}, { FPS, FLIGHT });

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
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', `${dir}/f-%04d.jpg`, ...LIMITED, '-c:v', 'libvpx-vp9', '-g', '48', '-crf', mapId === 'broken_tower' ? '45' : '34', /* wet stone and water cost thrice as much */ '-b:v', '0', '-row-mt', '1', '-an', video]);
  console.log('video', video);
}
await browser.close();
