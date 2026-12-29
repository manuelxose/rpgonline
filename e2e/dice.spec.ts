import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fastSettings, idle, test, view } from './helpers';

/** Dice (docs/dados): the laboratory and a real game with the experimental profile, in the browser. */
const MANIFEST = JSON.parse(readFileSync('apps/web/public/assets/models/dice/manifest.json', 'utf-8')) as { dice: Record<string, { faces: { id: string; side: number }[] }> };
const SHOTS = 'test-results/dice/';

async function openLab(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/dev/dice-lab');
  await expect(page.getByTestId('dl-models')).not.toBeEmpty();
  return errors;
}
/** For each die in the tray: the side that looks up and the sides that are lit. */
const upSides = (page: Page) => page.evaluate(() => (window as any).__diceLab.tray.dice.map((mesh: any) => {
  mesh.updateMatrix();
  const m = mesh.matrix.elements, heights = [m[1], -m[1], m[5], -m[5], m[9], -m[9]];
  return { up: heights.indexOf(Math.max(...heights)), flat: Math.max(...heights) > .999, lit: mesh.material.flatMap((x: any, i: number) => (x.emissiveIntensity > 0 ? [i] : [])), modelled: !!mesh.material[0].normalMap };
}));
const throwIn = (page: Page, attack: [string, number][], speed: number, rerolls?: unknown) => page.evaluate(([dice, sp, re]) => (window as any).__diceLab.tray.roll(
  [{ rolls: (dice as [string, number][]).map(([die, face]) => ({ die, face })), group: 'attack', rerolls: re }], sp), [attack, speed, rerolls] as const);
const flatCount = (page: Page) => page.locator('[data-flat-dice]').count();

test('las 42 caras: cada faceId acaba arriba con su modelo, su lado y su luz', async ({ page }) => {
  const errors = await openLab(page);
  await expect(page.getByTestId('dl-models')).toHaveText('7 de 7 dados modelados en Blender');
  await expect(page.getByTestId('dl-valid')).toHaveText('Catálogo válido: 7 dados, 42 caras');
  const dice = Object.keys(MANIFEST.dice);
  for (let face = 0; face < 6; face++) {
    await throwIn(page, dice.map((d) => [d, face]), 0);
    expect(await upSides(page), `cara ${face + 1}`).toEqual(dice.map((d) => { const side = MANIFEST.dice[d]!.faces[face]!.side; return { up: side, flat: true, lit: [side], modelled: true }; }));
    await page.locator('.stage').screenshot({ path: `${SHOTS}bandeja-cara-0${face + 1}.png` });
  }
  for (const light of ['studio', 'torch', 'shadow']) {
    await page.getByTestId('dl-light-' + light).click();
    await page.getByTestId('dl-sheet').screenshot({ path: `${SHOTS}hoja-${light}.png` });
  }
  expect(errors).toEqual([]);
});

test('una tirada animada, dos dados iguales, la repetición y la cancelación', async ({ page }) => {
  const errors = await openLab(page);
  await throwIn(page, [['rojo', 0], ['rojo', 5], ['azul', 2]], 2.5);
  expect((await upSides(page)).map((d: { up: number }) => d.up)).toEqual([0, 5, 1]);
  // only the rerolled die leaves the table, and it lands on the final face
  const moved = await page.evaluate(async () => {
    const tray = (window as any).__diceLab.tray, high = [0, 0];
    const done = tray.roll([{ rolls: [{ die: 'azul', face: 4 }, { die: 'rojo', face: 1 }], group: 'attack', rerolls: [{ index: 0, from: 0, to: 4, by: 'second_reading' }] }], .35); // slow enough to see the hop at a few frames a second
    let rest: number[] | null = null;
    const watch = setInterval(() => {
      const lit = tray.dice.map((d: any) => d.material.findIndex((m: any) => m.emissiveIntensity > 0));
      if (!rest && lit[0] === 0 && lit[1] === 2) rest = tray.dice.map((d: any) => d.position.y); // both have come to rest: the first reading, a ✕, and the die that stays
      if (rest) tray.dice.forEach((d: any, i: number) => { high[i] = Math.max(high[i]!, d.position.y - rest![i]!); });
    }, 8);
    await done; clearInterval(watch);
    return { sawFirst: !!rest, high };
  });
  expect(moved.sawFirst).toBe(true);
  expect(moved.high[0]).toBeGreaterThan(1);
  expect(moved.high[1]).toBeLessThan(.01);
  expect((await upSides(page)).map((d: { up: number }) => d.up)).toEqual([4, 2]);
  // a cancelled throw settles its promise at once and leaves nothing behind
  const cancelled = await page.evaluate(async () => {
    const tray = (window as any).__diceLab.tray, done = tray.roll([{ rolls: [{ die: 'gris', face: 4 }], group: 'defense' }], 1);
    await new Promise((ok) => setTimeout(ok, 300));
    const t = performance.now(); tray.clear(); await done;
    return { ms: performance.now() - t, left: tray.dice.length };
  });
  expect(cancelled.left).toBe(0);
  expect(cancelled.ms).toBeLessThan(200);
  expect(errors).toEqual([]);
});

test('sin modelo, sin WebGL o con demasiados dados se ve igualmente el resultado', async ({ page, context }) => {
  await context.route('**/models/dice/verde.glb', (r) => r.fulfill({ status: 404 }));
  const errors = await openLab(page);
  await expect(page.getByTestId('dl-models')).toHaveText('6 de 7 dados modelados en Blender');
  await throwIn(page, [['verde', 2], ['rojo', 2]], 0);
  expect((await upSides(page)).map((d: { up: number; modelled: boolean }) => [d.up, d.modelled])).toEqual([[1, false], [1, true]]);
  // thirteen dice are drawn flat, all of them
  await throwIn(page, Array.from({ length: 13 }, (_, i) => ['rojo', i % 6] as [string, number]), 2.5);
  expect(await flatCount(page)).toBe(1);
  await page.locator('.stage').screenshot({ path: `${SHOTS}plana-13-dados.png` });
  // the context goes away in the middle of a throw: the same result, flat, and the turn goes on
  const ms = await page.evaluate(async () => {
    const lab = (window as any).__diceLab, done = lab.tray.roll([{ rolls: [{ die: 'azul', face: 1 }, { die: 'rojo', face: 0 }], group: 'attack' }, { rolls: [{ die: 'gris', face: 4 }], group: 'defense' }], 1);
    await new Promise((ok) => setTimeout(ok, 400));
    const t = performance.now(); lab.loseGl(); await done;
    return performance.now() - t;
  });
  expect(ms).toBeLessThan(500);
  expect(await flatCount(page)).toBe(1);
  await page.locator('.stage').screenshot({ path: `${SHOTS}plana-webgl-perdido.png` });
  await page.getByTestId('dl-lose').click(); // and back
  await page.waitForFunction(() => !(window as any).__diceLab.tray.renderer.getContext().isContextLost());
  await throwIn(page, [['azul', 5]], 0);
  expect(await flatCount(page)).toBe(0);
  expect((await upSides(page))[0].up).toBe(5);
  await page.locator('.stage').screenshot({ path: `${SHOTS}bandeja-recuperada.png` });
  expect(errors).toEqual([]);
});

test('un navegador que no da WebGL enseña la tabla y las tiradas en 2D', async ({ page, context }) => {
  await context.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind.startsWith('webgl') ? null : (real as any).call(this, kind, ...rest); } as typeof real;
  });
  const errors = await openLab(page);
  await expect(page.getByTestId('dl-models')).toHaveText('Sin WebGL: solo la tabla 2D');
  await page.getByTestId('dl-roll').click();
  await expect(page.getByTestId('dl-result')).toBeVisible();
  await expect(page.locator('[data-flat-dice]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('la simulación coincide con la probabilidad exacta y el motor real usa el perfil', async ({ page }) => {
  await openLab(page);
  const nums = async (id: string) => (await page.getByTestId(id).innerText()).match(/\d+\.\d+/g)!.map(Number);
  await page.getByTestId('dl-sim').click();
  const exact = await nums('dl-odds'), got = await nums('dl-simulated');
  got.forEach((n, i) => expect(Math.abs(n - exact[i]!), `${n} frente a ${exact[i]}`).toBeLessThan(i === 2 ? .04 : .9)); // over four standard errors at 60,000 throws
  await page.getByTestId('dl-engine').click();
  await expect(page.getByTestId('dl-events')).toContainText('reglas reference-2026-12-22');
  await expect(page.getByTestId('dl-events').getByText(/^attack azul-\d\d/)).toHaveCount(1); // one attack, thrown once
  await page.getByTestId('dl-profile').selectOption('ashes-1');
  await expect(page.getByTestId('dl-valid')).toHaveText('Catálogo válido: 6 dados, 36 caras');
});

/** A game from the laboratory with Kael beside a guard, thrown with the experimental dice. */
async function playDuel(page: Page) {
  await page.evaluate(() => {
    const lab = (window as any).__diceLab, s = lab.game(), k = s.units.kael, foe = s.units.e1_hollow_guard;
    s.phase = 'heroes'; foe.x = k.x; foe.y = k.y - 1; foe.awake = true; foe.hp = foe.maxHp = 30;
    lab.session.playLocal(s, 'aoth.diceLab.v1');
    lab.go()('game');
  });
  await idle(page);
}

test('partida con el perfil experimental: reserva antes de tirar, desglose, recarga y campaña intacta', async ({ page }) => {
  await fastSettings(page);
  const errors = await openLab(page);
  await page.evaluate(() => localStorage.setItem('aoth.localSave.v1', localStorage.getItem('aoth.localSave.v1') ?? '"partida de la campaña"'));
  const campaign = await page.evaluate(() => localStorage.getItem('aoth.localSave.v1'));
  await playDuel(page);
  expect((await view(page))!.dice).toBe('reference-2026-12-22');
  // the pools and the odds are on screen before throwing
  await page.evaluate(() => { const g = (window as any).__aoth.game, s = g.view(); const foe = s.units.e1_hollow_guard; g.mode.set({ kind: 'ability', abilityId: 'sword_strike' }); g.hover.set({ x: foe.x, y: foe.y }); });
  await expect(page.getByTestId('duel')).toBeVisible();
  await expect(page.getByTestId('duel').locator('small')).toContainText('%');
  await page.screenshot({ path: `${SHOTS}partida-reserva.png` });
  const before = (await view(page))!.revision;
  const strike = () => page.evaluate(() => (window as any).__aoth.game.send({ type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: 'e1_hollow_guard' } }));
  await strike();
  await expect(page.getByTestId('breakdown')).toBeVisible();
  const faces = await page.getByTestId('breakdown').locator('aoth-die').evaluateAll((all) => all.map((d) => d.getAttribute('data-face')));
  expect(faces.length).toBeGreaterThan(2);
  for (const f of faces) expect(f).toMatch(/^(azul|rojo|amarillo|marron|gris|negro)-0[1-6]$/);
  await page.screenshot({ path: `${SHOTS}partida-desglose.png` });
  await idle(page);
  const after = (await view(page))!;
  expect(after.revision).toBeGreaterThan(before);
  // the page is reloaded: same dice, same life, and the save of the campaign was never written
  await page.goto('/dev/dice-lab');
  await expect(page.getByTestId('dl-models')).not.toBeEmpty();
  await page.evaluate(() => { const lab = (window as any).__diceLab; if (!lab.session.continueLocal('aoth.diceLab.v1')) throw new Error('sin partida guardada'); lab.go()('game'); });
  await idle(page);
  const again = (await view(page))!;
  expect(again.dice).toBe('reference-2026-12-22');
  expect(again.units['e1_hollow_guard']!.hp).toBe(after.units['e1_hollow_guard']!.hp);
  expect(again.revision).toBe(after.revision);
  expect(await page.evaluate(() => localStorage.getItem('aoth.localSave.v1'))).toBe(campaign);
  expect(errors).toEqual([]);
});

/** The player's dice wait on the table, with no face lit and nothing told, until they are thrown. */
async function throwDice(page: Page, what: RegExp, how: 'click' | 'key' = 'click', shot?: string) {
  await expect(page.getByTestId('throw-dice')).toContainText(what);
  await expect(page.getByTestId('throw-dice')).toBeFocused();
  await page.waitForTimeout(1500); // left alone they do not throw themselves
  expect(await page.evaluate(() => (window as any).__aoth.game.tray.dice.flatMap((d: any) => d.material).filter((m: any) => m.emissive.getHex() && m.emissiveMap && m.emissiveIntensity > 0).length)).toBe(0);
  await expect(page.getByTestId('breakdown').or(page.getByTestId('check'))).toHaveCount(0);
  if (shot) await page.screenshot({ path: `${SHOTS}${shot}.png` });
  if (how === 'key') await page.keyboard.press('Space'); else await page.getByTestId('throw-dice').click();
  await expect(page.getByTestId('throw-dice').filter({ hasText: what })).toHaveCount(0);
}

test('movimiento reducido: el dado aparece ya parado en su cara', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openLab(page);
  await playDuel(page);
  await page.evaluate(() => (window as any).__aoth.game.send({ type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: 'e1_hollow_guard' } }));
  await throwDice(page, /Kael · Prueba de/); // its own throw, before the blow
  await throwDice(page, /Kael · Tajo de espada/, 'click', 'partida-espera-quieta');
  await expect(page.getByTestId('breakdown')).toBeVisible();
  const [asked, shown] = await page.evaluate(() => {
    const g = (window as any).__aoth.game, b = g.presenterRef().breakdown().b;
    return [[...b.attackDice, ...b.defenseDice].length, g.tray.dice.map((d: any) => d.material.filter((m: any) => m.emissiveIntensity > 0).length)];
  });
  expect(shown).toEqual(Array(asked).fill(1));
});

test('la tirada animada se ve sobre el tablero y termina en las caras del desglose', async ({ page }) => {
  const errors = await openLab(page);
  await playDuel(page);
  await page.evaluate(() => { void (window as any).__aoth.game.send({ type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: 'e1_hollow_guard' } }); });
  await expect(page.locator('.tray.rolling')).toBeVisible();
  await throwDice(page, /Kael · Prueba de/); // its own throw, before the blow
  await throwDice(page, /Kael · Tajo de espada/, 'click', 'partida-espera');
  const told = await page.waitForFunction(() => { // settled: one lit side each
    const d = (window as any).__aoth.game.tray.dice;
    return d.length && d.every((m: any) => m.material.filter((x: any) => x.emissiveIntensity > 0).length === 1) && document.querySelector('[data-testid=log]')!.textContent;
  });
  expect(await told.jsonValue()).not.toContain('Tajo de espada'); // the chronicle waits for the dice
  await page.screenshot({ path: `${SHOTS}partida-tirada.png` });
  await expect(page.getByTestId('breakdown')).toBeVisible();
  await expect(page.getByTestId('log')).toContainText('Tajo de espada');
  expect(errors).toEqual([]);
});

test('las pruebas de atributo y levantarse tiran sus dados en la bandeja, con los dados de la campaña', async ({ page }) => {
  const errors = await openLab(page);
  await playDuel(page);
  // campaign dice, one hero on fire and another on the floor
  await page.evaluate(() => {
    const s = (window as any).__aoth.game.session.localState;
    delete s.dice;
    s.units.kael.statuses = [{ id: 'burning', rounds: 1 }];
    Object.assign(s.units.sylra, { hp: 0, downed: true });
  });
  const trayFaces = () => page.evaluate(() => (window as any).__aoth.game.tray.dice.map((m: any) => m.material.findIndex((x: any) => x.emissiveIntensity > 0)));
  const throwAndRead = async (command: object, shot: string) => {
    await page.evaluate((c) => { void (window as any).__aoth.game.send(c); }, command);
    await expect(page.locator('.tray.rolling')).toBeVisible();
    await throwDice(page, /Prueba de Instinto|Levantarse/, 'key');
    await page.waitForFunction(() => { const d = (window as any).__aoth.game.tray.dice; return d.length === 2 && d.every((m: any) => m.material.some((x: any) => x.emissiveIntensity > 0)); });
    await page.screenshot({ path: `${SHOTS}${shot}-tirada.png` });
    await expect(page.getByTestId('check')).toBeVisible();
    const check = await page.evaluate(() => (window as any).__aoth.game.presenterRef().check());
    expect(await trayFaces()).toEqual(check.dice.map((d: { face: number }) => d.face)); // a painted die shows face n on side n
    await idle(page);
    await page.screenshot({ path: `${SHOTS}${shot}.png` });
    return check;
  };
  const test = await throwAndRead({ type: 'endActivation', heroId: 'kael' }, 'prueba-atributo');
  expect(test).toMatchObject({ type: 'test', unitId: 'kael', attribute: 'instinct' });
  expect(test.dice.map((d: { die: string }) => d.die)).toEqual(['steel', 'obsidian']);
  await expect(page.getByTestId('check')).toContainText('Prueba de Instinto');
  await expect(page.getByTestId('check')).toContainText(test.passed ? 'Superada' : 'Fallada');
  await expect(page.getByTestId('check')).toContainText(`${test.shields} ▲ (máximo ${test.limit})`);
  const rise = await throwAndRead({ type: 'stand', heroId: 'sylra' }, 'levantarse');
  expect(rise.dice.map((d: { die: string }) => d.die)).toEqual(['crimson', 'crimson']);
  await expect(page.getByTestId('check')).toContainText(`Vuelve con ${rise.hpAfter} de vida`);
  expect((await view(page))!.units['sylra']!).toMatchObject({ downed: false, hp: rise.hpAfter });
  expect(errors).toEqual([]);
});
