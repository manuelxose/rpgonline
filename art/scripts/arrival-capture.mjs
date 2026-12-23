// The party's entrance filmed in the real game, with the clock stepped by hand so a slow machine drops no frames.
//   node art/scripts/arrival-capture.mjs [--map crypt_of_ashes] [--heroes kael,sylra,eldric,maelis] [--quality high] [--calm] [--turn <quarter turns>] [--zoom <distance>] [--size 1280x720]
//        [--still <second> ...] [--name <folder>]            (dev server on ASHES_PORT, default 4200)
//        [--bench | --fps] [--discrete]
// Stills go to test-results/arrival/<name>/<second>.jpg. Without --still it films all of it to test-results/arrival/<name>/video.mp4 (30 fps) with the
// arrival's own sound, rendered by the game's code on an offline clock, and prints how far each blow falls from its contact. --silent leaves the sound out.
// --discrete asks Chrome for the dedicated graphics card: on a laptop with two it takes the integrated one.
// --bench measures instead of filming: GPU, CPU, draw calls and memory at the sequence's costliest moments, each against the same frame without it.
// --fps lets it run at its own pace and counts frames a second during the arrival and in the play that follows.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const stills = args.flatMap((a, i) => (a === '--still' ? [Number(args[i + 1])] : [])).sort((a, b) => a - b);
const map = opt('map', 'crypt_of_ashes'), heroes = opt('heroes', 'kael,sylra,eldric,maelis').split(','), quality = opt('quality', 'high'), name = opt('name', `${map}-${quality}`), FPS = 30;
const [width, height] = opt('size', '1280x720').split('x').map(Number);
const port = process.env.ASHES_PORT ?? '4200', dir = `test-results/arrival/${name}`;
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist', '--mute-audio', ...(args.includes('--discrete') ? ['--force_high_performance_gpu'] : [])] });
const page = await browser.newPage({ viewport: { width, height }, locale: 'es-ES' });
page.setDefaultTimeout(180_000); // a loaded machine takes its time to build the board
page.on('pageerror', (e) => console.error('page:', e.message));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/404|favicon|ShadowMap|toNonIndexed/.test(m.text())) console.error('console:', m.text().slice(0, 1500)); });
await page.routeWebSocket(new RegExp(`^ws://localhost:${port}/`), () => {}); // no live reload half-way
await page.addInitScript(([quality, calm]) => {
  sessionStorage.setItem('aoth.intro', '1');
  localStorage.setItem('aoth.settings.v1', JSON.stringify({ quality, graphicsPreset: quality, diceSpeed: 'skip', reducedMotion: calm }));
  const real = performance.now.bind(performance), raf = requestAnimationFrame.bind(window), queue = new Map();
  let held = null, id = 1e6;
  window.__real = real;
  performance.now = () => held ?? real();
  window.requestAnimationFrame = (f) => { if (held === null) return raf(f); queue.set(++id, f); return id; };
  const cancel = cancelAnimationFrame.bind(window);
  window.cancelAnimationFrame = (i) => { queue.delete(i); cancel(i); };
  window.__hold = () => { held = real(); };
  window.__step = (ms) => { held = ms; const now = [...queue.values()]; queue.clear(); for (const f of now) f(held); };
}, [quality, args.includes('--calm')]);
await page.goto(`http://localhost:${port}/`);
await page.getByTestId('new-game').click();
await page.waitForFunction(() => window.__aoth?.game?.board && !window.__aoth.game.busy());
const live = args.includes('--fps');
const start = await page.evaluate(async ({ map, heroes, turn, live }) => {
  const g = window.__aoth.game;
  g.settings.patch({ diceSpeed: 'normal' });
  if (g.board.map.def.id === map) g.rebuildForNewGame(); // another map brings its own board
  g.session.startLocal(5, map, 'basic', heroes);
  for (let i = 0; i < 200 && g.board?.map.def.id !== map; i++) await new Promise((r) => setTimeout(r, 20));
  if (g.board?.map.def.id !== map) throw new Error(`The board did not change to ${map}`);
  g.session.opening.set(null); // no film over the board
  const cues = (window.__cues = []), cue = g.audio.arrival.bind(g.audio); // what the show asks of the sound, on its own clock
  g.audio.arrival = (kind, at, late, place) => { cues.push({ kind, at: { x: at.x, y: at.y, z: at.z }, place, start: (performance.now() - g.board.arrival.show.epoch) / 1000 - late }); cue(kind, at, late, place); };
  const b = g.board, play = b.playArrival.bind(b);
  if (turn) { b.yawIndex += turn; b.yaw += turn * Math.PI / 2; b.updateCutaway(true); }
  return new Promise((done) => { b.playArrival = (elapsed, duration) => { if (!live) window.__hold(); const over = play(elapsed, duration); done({ epoch: b.arrival?.show.epoch ?? performance.now(), duration: g.session.arrival().duration, elapsed }); return over; }; });
}, { map, heroes, turn: Number(opt('turn', 0)), live });
if (start.elapsed > .25) console.warn(`The arrival was joined ${start.elapsed.toFixed(2)} s late: earlier stills show that moment`);
if (live) { // played at its own pace: frames a second during the arrival and in the same stretch of play right after it
  const rate = (ms) => page.evaluate(async (ms) => {
    const gaps = [], from = performance.now();
    for (let last = from; last - from < ms;) { await new Promise((f) => requestAnimationFrame(f)); const now = performance.now(); gaps.push(now - last); last = now; }
    const at = (k) => gaps.toSorted((a, b) => a - b)[Math.floor(gaps.length * k)];
    return { fps: +(1000 * gaps.length / gaps.reduce((a, b) => a + b)).toFixed(1), medianMs: +at(.5).toFixed(1), p95Ms: +at(.95).toFixed(1), worstMs: +at(.999).toFixed(1) };
  }, ms);
  console.log(`${map} ${quality} ${width}x${height} arrival`, JSON.stringify(await rate(start.duration * 1000 - 300)));
  await page.waitForTimeout(3500); // the fog goes
  console.log(`${map} ${quality} ${width}x${height} play`, JSON.stringify(await rate(6000)));
  await browser.close(); process.exit(0);
}
await page.waitForTimeout(1500); // props and set pieces that load after the heroes
const zoom = Number(opt('zoom', 0));
if (zoom) await page.evaluate((z) => { window.__aoth.board.arrival.near = z; }, zoom);
const shot = (t) => page.evaluate((ms) => { window.__step(ms); return window.__aoth.board.renderer.domElement.toDataURL('image/jpeg', .93).split(',')[1]; }, start.epoch + t * 1000);
const end = stills.length ? stills.at(-1) : start.duration + 2.2;
const bench = args.includes('--bench');
const ff = stills.length || bench ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', `${dir}/video.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
const gpu = await page.evaluate(() => { const gl = window.__aoth.board.renderer.getContext(); return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); });
console.log(gpu);
if (bench) {
  // with and without the arrival, frame by frame in turns (A B B A: the first after a pause always looks dearer): whatever else shares the graphics card weighs on both alike
  const cost = (label) => page.evaluate(async (label) => {
    const b = window.__aoth.board, r = b.renderer, gl = r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), px = new Uint8Array(4), show = b.arrival?.show, cpu = [], qs = [];
    const parts = show ? show.group.children.filter((o) => o.visible) : [], haze = !!show?.haze.enabled, on = (yes) => { for (const o of parts) o.visible = yes; if (show) show.haze.enabled = haze && yes; };
    for (let i = 0; i < 8; i++) b.draw(0);
    const info = { calls: r.info.render.calls, tris: r.info.render.triangles };
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (let i = 0; i < 80; i++) {
      const own = i % 4 === 0 || i % 4 === 3, q = ext && gl.createQuery(); on(own); if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      const h = window.__real(); b.draw(0); if (own) cpu.push(window.__real() - h);
      if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); qs.push([own, q]); }
      if (i % 2) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); await new Promise((f) => setTimeout(f, 4)); }
    }
    on(true);
    for (let k = 0; k < 200 && qs.length && !gl.getQueryParameter(qs.at(-1)[1], gl.QUERY_RESULT_AVAILABLE); k++) await new Promise((f) => setTimeout(f, 20));
    const at = (a, k) => (a.length ? +a.sort((x, y) => x - y)[Math.floor(a.length * k)].toFixed(2) : null), gpu = (own) => qs.filter((q) => q[0] === own).map((q) => gl.getQueryParameter(q[1], gl.QUERY_RESULT) / 1e6), all = gpu(true), bare = gpu(false);
    return { label, gpuMs: at(all, .5), gpuWithout: at(bare, .5), gpuLow: at(all, .15), gpuLowWithout: at(bare, .15), cpuMs: at(cpu, .5), ...info, geometries: r.info.memory.geometries, textures: r.info.memory.textures, programs: r.info.programs.length, heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576) };
  }, label);
  const go = async (from, to) => { for (let t = from; t < to - 1e-6; t += 1 / FPS) await page.evaluate((ms) => { const gl = window.__aoth.board.renderer.getContext(), a = window.__real(); window.__step(ms); const work = window.__real() - a; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); (window.__work ??= []).push(work); (window.__whole ??= []).push([+((ms - window.__epoch) / 1000).toFixed(2), Math.round(window.__real() - a)]); }, start.epoch + t * 1000); };
  await page.evaluate((e) => { window.__epoch = e; }, start.epoch);
  const rows = [];
  let t = 0;
  for (const [label, at] of [['descent', 1.7], ['landing', 2.0], ['two at once', 3.45], ['third landing', 5.0]]) { await go(t, at); t = at; rows.push(await cost(label)); }
  const work = await page.evaluate(() => { const a = window.__work.sort((x, y) => x - y); return { median: +a[a.length >> 1].toFixed(2), p95: +a[Math.floor(a.length * .95)].toFixed(2) }; });
  await go(t, start.duration + 1);
  for (let k = 0; k < 40 && await page.evaluate(() => !!window.__aoth.board.arrival); k++) await go(start.duration + 1 + k * .5, start.duration + 1.5 + k * .5);
  rows.push(await cost('over'));
  console.log(`${map} ${quality} frame work ms (update + draw calls) median ${work.median} p95 ${work.p95}`);
  const hitches = await page.evaluate(() => window.__whole.toSorted((a, b) => b[1] - a[1]).slice(0, 8));
  console.log('longest frames, second: ms', hitches.map((h) => h.join(': ')).join(' · '));
  console.log(Object.keys(rows[0]).join('\t'));
  for (const r of rows) console.log(Object.values(r).join('\t'));
  writeFileSync(`${dir}/bench.json`, JSON.stringify({ map, quality, heroes, size: `${width}x${height}`, gpu, work, hitches, rows }, null, 2));
} else if (ff) for (let f = 0; f / FPS <= end + 1e-6; f++) {
  const jpg = Buffer.from(await shot(f / FPS), 'base64');
  if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r));
} else {
  let t = 0;
  for (const s of stills) { // coarse steps up to a third of a second before each still
    for (; t < s - 1e-6; t = s - t > .4 ? t + .1 : Math.min(s, t + 1 / FPS)) await page.evaluate((ms) => window.__step(ms), start.epoch + t * 1000);
    writeFileSync(`${dir}/${s.toFixed(2)}.jpg`, Buffer.from(await shot(s), 'base64'));
  }
}
if (ff) { ff.stdin.end(); await new Promise((r) => ff.on('close', r)); }
if (ff && !args.includes('--silent')) {
  const { wav, blows } = await page.evaluate(async (seconds) => {
    const audio = window.__aoth.game.audio, rate = 48000, off = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate), comp = off.createDynamicsCompressor(), effects = off.createGain();
    effects.gain.value = .8; effects.connect(comp).connect(off.destination);
    const own = { ctx: audio.ctx, bus: audio.bus, halls: audio.halls, noise: audio.noise };
    const noise = off.createBuffer(1, rate * 2, rate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    Object.assign(audio, { ctx: off, bus: { ...own.bus, effects }, halls: {}, noise });
    for (const c of window.__cues) Object.getPrototypeOf(audio).arrival.call(audio, c.kind, c.at, -c.start, c.place);
    Object.assign(audio, own);
    const out = await off.startRendering(), L = out.getChannelData(0), R = out.getChannelData(1), view = new DataView(new ArrayBuffer(44 + L.length * 4)), text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
    text(0, 'RIFF'); view.setUint32(4, 36 + L.length * 4, true); text(8, 'WAVEfmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true); view.setUint32(24, rate, true); view.setUint32(28, rate * 4, true); view.setUint16(32, 4, true); view.setUint16(34, 16, true); text(36, 'data'); view.setUint32(40, L.length * 4, true);
    for (let i = 0; i < L.length; i++) { view.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); view.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
    // the blow: steepest rise of loudness (5 ms windows) within a quarter of a second of each contact
    const rms = (t) => { let s = 0; const a = Math.max(0, Math.round(t * rate)), n = rate * .005; for (let i = a; i < a + n; i++) s += (L[i] ?? 0) ** 2 + (R[i] ?? 0) ** 2; return Math.sqrt(s / n / 2); };
    const blows = window.__cues.map((c) => { const hit = c.start + 1.2; let best = 0, at = hit; for (let t = hit - .25; t < hit + .25; t += .0025) { const k = rms(t) - rms(t - .005); if (k > best) { best = k; at = t; } } return { kind: c.kind, start: +c.start.toFixed(3), contact: +hit.toFixed(3), blowOffMs: Math.round((at - hit) * 1000), peak: +Math.max(rms(at), rms(at + .01), rms(at + .02)).toFixed(3) }; });
    let bin = ''; const bytes = new Uint8Array(view.buffer); for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { wav: btoa(bin), blows };
  }, end + .5);
  writeFileSync(`${dir}/sound.wav`, Buffer.from(wav, 'base64'));
  renameSync(`${dir}/video.mp4`, `${dir}/mute.mp4`);
  await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${dir}/mute.mp4`, '-i', `${dir}/sound.wav`, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', `${dir}/video.mp4`], { stdio: 'inherit' }).on('close', r));
  rmSync(`${dir}/mute.mp4`);
  console.log('blows', JSON.stringify(blows));
}
if (args.includes('--info')) console.log(await page.evaluate(() => { const b = window.__aoth.board, a = b.arrival, r = (v) => +v.toFixed(2); return a ? JSON.stringify({ near: a.near, far: a.far, dist: r(b.dist), pitch: b.pitch, target: b.target.toArray().map(r), centre: a.show.centre.toArray().map(r), seen: a.show.extent.map((p) => p.clone().project(b.camera)).map((p) => [r(p.x), r(p.y)]) }) : 'over'; }));
console.log(dir, 'duration', start.duration, 'busy', await page.evaluate(() => window.__aoth.game.busy()));
await browser.close();
