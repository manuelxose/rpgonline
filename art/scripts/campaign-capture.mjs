// Screenshots of the campaign book in real Chrome, against the dev server: node art/scripts/campaign-capture.mjs <outDir> [ids…]
// Mission results here are simulated (window.__aothBook.simulate). The real dungeon is played in e2e/book.spec.ts.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const PORT = process.env.ASHES_PORT || '4200'; // dev client port (see tools/dev.mjs)

const [out = 'test-results/book', ...only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [width, height] = (process.env.SIZE ?? '1920x1080').split('x').map(Number);
const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height }, locale: 'es-ES' });
await page.routeWebSocket(new RegExp(`^ws://localhost:${PORT}/`), () => {}); // no live reload half-way: other people work on the same server
// same roads on every run
await page.addInitScript((n) => { let s = n; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; }, Number(process.env.SEED ?? 7));
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });

const id = (t) => page.getByTestId(t);
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => { if (!only.length || only.includes(name)) { await page.screenshot({ path: `${out}/${name}.png` }); console.log(name); } };
const prog = () => page.evaluate(() => window.__aothBook.service.prog());
const tell = async () => { const b = id('tell-all').first(); if (await b.isVisible().catch(() => false)) await b.click(); await wait(200); };
const turn = () => wait(1300);
/** Goes on until the campaign reaches a state, taking the first open choice of each page unless told otherwise. */
const until = async (done, prefer = {}) => {
  for (let i = 0; i < 60; i++) {
    const p = await prog();
    if (done(p)) return p;
    await tell();
    const scene = p.scene && !p.chosen ? prefer[p.scene] : undefined;
    if (scene) await id(`choose-${scene}`).click();
    else if (await page.locator('[data-testid^=choose-]:enabled').count()) await page.locator('[data-testid^=choose-]:enabled').first().click();
    else if (await id('book-next').count()) await id('book-next').first().click();
    else throw new Error(`sin salida en ${p.phase} ${p.scene}`);
    await wait(1250);
    await page.waitForFunction(() => !document.querySelector('.walking'));
    if ((await prog()).phase !== p.phase || (await prog()).stop !== p.stop) await wait(3300);
  }
  throw new Error('no llega');
};
const go = async (to) => { await id(`go-${to}`).click(); await wait(400); await id('set-out').click(); };
/** The first dungeon asks each hero for a class (REGLAMENTO §19): the first of each pair. */
const enlist = async () => { await tell(); for (const b of ['kael-bulwark', 'sylra-arrow', 'eldric-pyromancer', 'maelis-warden']) if (await id(`class-${b}`).count()) { await id(`class-${b}`).click(); await wait(400); } };
const simulate = async (by) => { await enlist(); await page.evaluate((b) => window.__aothBook.simulate(b), by); await id('mark-now').click(); await turn(); };

await page.goto(`http://localhost:${PORT}`);
await page.evaluate(() => localStorage.clear());
await page.reload();
await id('campaign-book').click();
await wait(1800);
await shot('01-cerrado');
await id('book-open').click();
// the opening, stopped at fixed moments so the picture does not depend on the machine
const freeze = (t) => page.evaluate((ms) => document.getAnimations().forEach((a) => { if (!(a instanceof CSSAnimation) || /turn$/.test(a.animationName)) { a.pause(); a.currentTime = ms; } }), t);
await page.waitForSelector('.desktop.open'); await wait(40);
await freeze(650); await shot('02-abriendo-a');
await freeze(880); await shot('02-abriendo-b');
await freeze(1480); await wait(300); await shot('03-hoja');
await page.evaluate(() => document.getAnimations().forEach((a) => { if (a.playState === 'paused') a.play(); }));
await wait(2600); await tell(); await wait(1000);
await shot('04-prologo');
await id('book-next').click(); await page.waitForSelector('.leaf');
await page.evaluate(() => document.querySelector('.leaf').getAnimations({ subtree: true }).forEach((a) => { if (/turn$/.test(a.animationName)) { a.pause(); a.currentTime = 330; } }));
await shot('05-pasando-pagina');
await page.evaluate(() => document.querySelector('.leaf').getAnimations().forEach((a) => a.play())); await wait(900);
await tell(); await shot('05-capitulo-1');
// the rest of Chapter I is skipped: from the bells to the map, as in e2e/helpers.ts
await page.evaluate(() => { const s = window.__aothBook.service, b = s.prog(); s.save({ ...b, rev: b.rev + 1, scene: 'prologue_bells', chosen: undefined, journal: [...b.journal, { kind: 'scene', scene: 'prologue_bells' }] }); });
await until((p) => p.phase === 'map'); await turn();
await shot('06-mapa-inicial');
await id('go-crypt').click(); await wait(600); await shot('07-ruta-cripta');
await id('set-out').click(); await wait(3400); await tell(); await turn();
await shot('08-mision-cripta');
await simulate('heroes'); await tell(); await wait(900);
await shot('09-victoria');
await until((p) => p.phase === 'camp'); await turn();
await shot('10-campamento-mejoras');
await until((p) => p.phase === 'night'); await turn(); await tell(); await wait(900);
await shot('11-noche');
await until((p) => p.phase === 'shop', { night_watch: 'sylra' }); await turn();
await shot('12-mercado');
await until((p) => p.phase === 'event'); await turn(); await tell(); await wait(900);
await shot('13-capitulo');
await until((p) => p.phase === 'map'); await turn();
await shot('14-mapa-acto1');
await id('go-i1').click(); await wait(600); await shot('15-rutas-alternativas');
await id('inspect-map').click(); await wait(900); await shot('16-inspeccion');
await id('region-calderas').click(); await wait(1500); await shot('17-region');
await id('close-inspector').click(); await wait(400);
await page.getByText('Pensarlo mejor').click(); await go('i3'); await wait(2100); await shot('18-expedicion-en-marcha');
await wait(1800); await tell(); await wait(900); await shot('19-encuentro');
await until((p) => p.scene === 'village'); await turn(); await tell(); await wait(900); await shot('20-panorama');
await until((p) => p.scene === 'village_mirna'); await turn(); await tell(); await wait(900); await shot('21-dialogo');
await until((p) => p.phase === 'mission', { village_mirna: 'escort' }); await turn(); await tell(); await wait(900);
await shot('22-mazmorra-pendiente');
await id('mark-map').click(); await turn(); await shot('23-mapa-en-destino');
await id('mark-chronicle').click(); await turn(); await shot('24-cronica');
await id('chronicle-next').click(); await turn(); await shot('25-cronica-dias');
await page.locator('[data-testid^=reread-]').first().click(); await turn(); await shot('26-relectura');
console.log('ERRORES', JSON.stringify([...new Set(errors)], null, 1));
await browser.close();
