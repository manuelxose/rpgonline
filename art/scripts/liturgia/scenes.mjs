// The told moments of the crimson liturgy as a player sees them, frame by frame: node art/scripts/liturgia/scenes.mjs <outDir> [seals,rite,victory,defeat]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [out = 'test-results/liturgia-escenas', which = 'seals,rite,victory,defeat'] = process.argv.slice(2), port = process.env.ASHES_PORT || 4200;
mkdirSync(out, { recursive: true });
/** What each one starts from, and what is done to set it off. */
const SCENES = {
  seals: { set: (s) => { Object.assign(s.units.eldric, { x: 5, y: 24, ap: 2 }); Object.assign(s.units.kael, { x: 18, y: 12 }); s.objects.seal_deep.state = 'open'; s.objects.seal_font.state = 'closed'; s.revealedAreas = ['vestibulo', 'atrio', 'funeraria']; }, act: { type: 'interact', heroId: 'eldric', objectId: 'seal_grave' } },
  rite: { set: (s) => { inside(s); s.clock.progress = Math.ceil(s.clock.limit * 0.72); boss(s).cooldowns.blood_thread = 3; }, act: { type: 'endRound' } },
  victory: { set: (s) => { inside(s); boss(s).hp = 1; Object.assign(s.units.kael, { x: 18, y: 5 }); for (const u of Object.values(s.units)) if (u.defId === 'chalice_warden') u.dead = true; }, act: { type: 'kill' } },
  defeat: { set: (s) => { inside(s); s.clock.progress = s.clock.limit - 1; }, act: { type: 'endRound' } },
};
const HELP = 'const boss = (s) => Object.values(s.units).find((u) => u.defId === "chalice_priestess"); const inside = (s) => { s.revealedAreas = window.__aoth.game.board.map.def.areas.map((x) => x.id); ["kael", "sylra", "eldric", "maelis"].forEach((h, i) => Object.assign(s.units[h], { x: 16 + i, y: 8 })); s.objects.gate_18_10.state = "open"; for (const o of Object.values(s.objects)) if (o.look === "seal") o.state = "open"; for (const u of Object.values(s.units)) if (u.defId.startsWith("chalice")) u.awake = true; };';
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist', '--force-high-performance-gpu'] });
try {
  await Promise.all(which.split(',').map(async (name) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'es-ES' }), errors = [];
    page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
    page.setDefaultTimeout(90000);
    await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1'));
    await page.goto('http://localhost:' + port);
    await page.getByTestId('new-game').click();
    await page.waitForFunction(() => window.__aoth?.game?.board);
    await page.evaluate(() => window.__aoth.game.session.startLocal(7, 'crimson_liturgy'));
    await page.waitForFunction(() => window.__aoth.game.board?.map.def.id === 'crimson_liturgy' && !window.__aoth.game.busy());
    await page.evaluate(`(() => { ${HELP} const g = window.__aoth.game, s = structuredClone(g.session.localState); (${SCENES[name].set})(s); g.session.localState = s; g.session.emitLocal([], undefined); })()`);
    await page.waitForTimeout(3000); await page.waitForFunction(() => !window.__aoth.game.busy());
    if (name !== 'seals') await page.evaluate(() => window.__aoth.game.board.focusOn({ x: 18, y: 6 }, true, 13)); // where the party would have brought the view
    const act = SCENES[name].act;
    await page.evaluate((a) => {
      const g = window.__aoth.game, send = (c) => g.session.send(c);
      if (a.type === 'interact') { window.__try = setInterval(() => { const s = g.session.localState; if (s.objects[a.objectId].state === 'open') return clearInterval(window.__try); if (g.busy()) return g.presenterRef()?.throwDice(); s.units[a.heroId].ap = 2; s.units[a.heroId].fatigue = 0; s.activeHeroId = a.heroId; send(a); }, 300); }
      else if (a.type === 'kill') { window.__try = setInterval(() => { const s = g.session.localState, b = Object.values(s.units).find((u) => u.defId === 'chalice_priestess'); if (b.dead || s.phase !== 'heroes') return clearInterval(window.__try); if (g.busy()) return g.presenterRef()?.throwDice(); Object.assign(s.units.kael, { ap: 2 }); s.activeHeroId = 'kael'; send({ type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: b.id } }); }, 400); }
      else send(a);
    }, act);
    let last = ''; const end = Date.now() + 52000; let quiet = 0;
    for (let i = 0; Date.now() < end && i < 48 && quiet < 9; i++) {
      await page.waitForTimeout(450);
      const st = await page.evaluate(() => { const g = window.__aoth.game, p = g.presenterRef(); return { busy: g.busy(), banner: p?.banner()?.title ?? '', stage: p?.staging(), phase: g.session.localState?.phase, clock: g.session.localState?.clock?.progress, story: p?.story()?.text?.slice(0, 40) ?? '' }; });
      quiet = st.busy ? 0 : quiet + 1;
      const line = `${name} ${i} ${JSON.stringify(st)}`; if (line.slice(line.indexOf('{')) !== last) console.log(line); last = line.slice(line.indexOf('{'));
      if (st.busy) await page.screenshot({ path: join(out, `${name}-${String(i).padStart(2, '0')}.jpg`), quality: 80 });
    }
    if (errors.length) console.log(name, 'ERRORS', [...new Set(errors)].slice(0, 5).join('\n'));
    await page.close();
  }));
} finally { await browser.close(); }
