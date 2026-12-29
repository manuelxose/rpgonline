// Frames of a spell as the game plays it, on a clock of its own: gesture, charge, flight, impact and dice at the instants the player sees them.
//   node art/scripts/spell-sheets.mjs <out dir> <hero:ability[@class][%weapon]>…  [--weapon <item>] [--every 90] [--from 0] [--frames 24] [--zoom 8.2] [--at x,y]
//      `foe:<monster>:<ability>[!hit|!miss]` is a monster playing its own card, as it comes out or until it comes out like that
//      `--since charge|land` keeps nothing until that instant: what a monster marks on the floor breaks a turn later
//      `--set reducedMotion=true,vfx=0.4,quality=low` plays them with those settings of the player
//      `--renderer webgpu` (or `webgpu-gl`) draws them with the other renderer
//      needs the dev server (ASHES_PORT, 4200 by default); one sheet a spell. Set TABS to share the work between several tabs.
import { chromium } from '@playwright/test';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args.splice(i, 2)[1]; };
const weapon = opt('weapon', ''), renderer = opt('renderer', ''), set = Object.fromEntries(opt('set', '').split(',').filter(Boolean).map((x) => x.split('=')).map(([k, v]) => [k, /^(true|false|[\d.]+)$/.test(v) ? JSON.parse(v) : v])), since = opt('since', ''), every = +opt('every', 90), from = +opt('from', 0), frames = +opt('frames', 24), zoom = +opt('zoom', 8.2), cols = +opt('cols', 6), size = opt('size', '400x340').split('x').map(Number), at = opt('at', '').split(',').map(Number);
const [out, ...jobs] = args; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(renderer ? ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader'] : [])] });

async function tab() {
  const page = await browser.newPage({ viewport: { width: size[0] + 390, height: size[1] }, locale: 'es-ES' });
  page.on('pageerror', (e) => console.log('ERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) console.log('CONSOLE', m.text().slice(0, 1500)); });
  await page.clock.install();
  if (Object.keys(set).length) await page.addInitScript((o) => localStorage.setItem('aoth.settings.v1', JSON.stringify(o)), set);
  await page.goto(`http://localhost:${process.env.ASHES_PORT || 4200}/dev/animation-lab${renderer && '?renderer=' + renderer}`);
  await page.waitForFunction(() => window.__lab?.board, null, { timeout: 60000 });
  // the logic runs at its own rate; only the frames that are kept are painted
  const gate = () => page.evaluate(() => { const l = window.__lab; for (const r of [l.board.composer, l.board.renderer, l.tray.renderer]) if (r && !r.gated) { const paint = r.render.bind(r); r.gated = true; r.render = (...a) => { if (window.__draw || !r.painted) { r.painted = true; paint(...a); } }; } });
  const shot = async () => { await page.evaluate(() => { window.__draw = true; }); await page.clock.runFor(17); await page.evaluate(() => { window.__draw = false; }); return page.screenshot({ clip: { x: 0, y: 0, width: size[0], height: size[1] }, type: 'jpeg', quality: 88 }); };
  // the first throw of a page waits for the physics and the clips: it is not worth keeping. From then on time only passes when it is told to
  await gate();
  await page.evaluate(() => { const l = window.__lab; window.__warm = false; void l.cast(l.abilities()[0]).then(() => { window.__warm = true; }); });
  await page.waitForFunction(() => window.__warm, null, { timeout: 60000 });
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000);
  const until = async (f, arg) => { for (let i = 0; i < 300; i++) { if (await page.evaluate(f, arg)) return; await page.clock.runFor(34); await new Promise((r) => setTimeout(r, 60)); } throw new Error('no llega: ' + f); };
  const queue = jobs; let job;
  while ((job = queue.shift())) {
    const [, hero, ability, cls = '', held = weapon, end = ''] = /^(\w+):(\w+)(?:@(\w+))?(?:%(\w+))?(?:!(\w+))?$/.exec(job.replace(/^foe:/, '')), foe = job.startsWith('foe:'), t0 = Date.now();
    if (!foe) await page.evaluate(({ hero, cls, weapon }) => { const l = window.__lab; l.setHero(hero); if (cls) l.cls.set(cls); if (weapon || cls) l.setWeapon(weapon || l.weapon()); l.outcome.set('hit'); }, { hero, cls, weapon: held });
    if (foe || end) await page.evaluate((o) => window.__lab.outcome.set(o), end || 'any');
    if (!foe) await until((h) => window.__lab.board.miniature(h)?.figure && window.__lab.board.miniature('kael' === h ? 'maelis' : 'kael')?.figure, hero);
    await page.evaluate(([c, z]) => window.__lab.board.focusOn(c, true, z), [at.length > 1 ? { x: at[0], y: at[1] } : foe ? { x: 6.2, y: 5.2 } : { x: 5.9, y: 4.3 }, zoom]);
    await gate();
    await page.waitForLoadState('networkidle');
    await page.clock.runFor(900);
    await page.evaluate(([h, a]) => { window.__done = false; void (h ? window.__lab.foe(h, a) : window.__lab.cast(a)).then((r) => { window.__done = r; }); }, [foe ? hero : '', ability]);
    if (since) { // until then nothing is painted, so it costs next to nothing
      await page.evaluate((k) => { const fx = window.__lab.board.fx; if (!fx.told) { fx.told = {}; for (const n of ['charge', 'land']) { const f = fx[n].bind(fx); fx[n] = (...a) => { fx.told[n] = true; return f(...a); }; } } fx.told[k] = false; }, since);
      for (let i = 0; i < 400 && !(await page.evaluate((k) => window.__lab.board.fx.told[k] || window.__done, since)); i++) await page.clock.runFor(34);
    }
    if (from) await page.clock.runFor(from);
    const shots = []; let over = 0;
    for (let i = 0; i < frames; i++) {
      await page.clock.runFor(Math.max(1, every - 17));
      shots.push(await shot());
      if (await page.evaluate(() => !!window.__done) && ++over * every > 700) break; // what it leaves behind is part of it
    }
    const files = shots.map((b, i) => { const f = `${out}/.${hero}-${ability}-${String(i).padStart(2, '0')}.jpg`; writeFileSync(f, b); return f; });
    const sheet = `${out}/${hero}-${ability}${end && '-' + end}.jpg`;
    execFileSync('python3', ['-c', `
import sys
from PIL import Image, ImageDraw
out, cols, start, every, *files = sys.argv[1:]; cols = int(cols); im = [Image.open(f) for f in files]; w, h = im[0].size
s = Image.new('RGB', (w * cols, h * -(-len(im) // cols)))
for i, x in enumerate(im):
    ImageDraw.Draw(x).text((6, 4), f'{int(start) + (i + 1) * int(every)} ms', fill=(255, 230, 160)); s.paste(x, (i % cols * w, i // cols * h))
s.save(out, quality=86)`, sheet, String(cols), String(from), String(every), ...files]);
    for (const f of files) rmSync(f);
    const r = await page.evaluate(() => window.__done);
    console.log(sheet, `${files.length} fotogramas, ${((Date.now() - t0) / 1000).toFixed(0)} s`, r ? (r.error || r.played.join(' → ')) : '(sigue)');
    await until(() => !!window.__done); await page.clock.runFor(2500); // the next one starts on a clean table
  }
  await page.close();
}
await Promise.all(Array.from({ length: +(process.env.TABS || 1) }, tab));
await browser.close();
