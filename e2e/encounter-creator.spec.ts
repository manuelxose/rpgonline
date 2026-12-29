import { expect, type Page } from '@playwright/test';
import { fastSettings, idle, send, test } from './helpers';

// The world creator as an encounter editor: the two shipped encounters open, change, save, copy and play as plain data, and a
// new one is made from a template without touching code.
/** The editor writes its draft down on the next turn of the interface, not inside the click. */
const draft = (page: Page) => page.evaluate(() => new Promise<any>((done) => requestAnimationFrame(() => setTimeout(() => done(JSON.parse(localStorage.getItem('aoth.editor.v1')!))))));
const openEditor = async (page: Page) => { await fastSettings(page); await page.goto('/'); await page.evaluate(() => { localStorage.removeItem('aoth.editor.v1'); localStorage.removeItem('aoth.editor.maps.v1'); }); await page.getByTestId('open-editor').click(); };
/** The click returns once the board's materials are compiled: over 30 s on a busy machine. */
const onBoard = (page: Page) => page.getByTestId('ed-play').click({ timeout: 120_000 });
const valid = (page: Page) => expect(page.getByTestId('ed-problems')).toHaveText('Mazmorra válida.');

/** Keeps what the board is asked to raise and to burn, and sends commands as Kael with a fresh turn, a picture in the middle of the scene. */
async function watched(page: Page) {
  await page.evaluate(() => {
    const b = (window as any).__aoth.game.board, seen: unknown[] = (window as any).__seen = [];
    for (const k of ['holdUp', 'consume', 'arrive']) { const was = b[k].bind(b); b[k] = async (...a: unknown[]) => { seen.push(k === 'consume' ? [k, a[0]] : [k, a[0], a[1]]); await was(...a); }; }
  });
  const seen = () => page.evaluate(() => (window as any).__seen as string[][]);
  const act = async (cmd: object, shot?: string) => {
    await page.evaluate(() => { const g = (window as any).__aoth.game, s = structuredClone(g.session.localState); Object.assign(s.units.kael, { ap: 2, move: 5, activated: false }); s.activeHeroId = 'kael'; g.session.localState = s; });
    const n = (await seen()).length;
    await send(page, cmd as never);
    if (shot) { await expect.poll(async () => (await seen()).length, { timeout: 60_000, intervals: [100] }).toBeGreaterThan(n); await page.waitForTimeout(1100); await page.screenshot({ path: shot, type: 'jpeg', quality: 88 }); }
    await idle(page);
  };
  return { act, seen };
}

test('ida y vuelta: Rellegar del juego al creador, al tablero y de vuelta sin perder nada', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openEditor(page);
  for (const id of ['rellegar_ford', 'rellegar_archives']) {
    await page.getByTestId('ed-load').selectOption(id);
    await valid(page);
    const before = await draft(page);
    // out as JSON and back in
    const json = page.locator('.ed-json'), text = await json.inputValue();
    await page.getByTestId('ed-load').selectOption('__blank');
    await page.locator('input[type=file][accept*=json]').setInputFiles({ name: `${id}.json`, mimeType: 'application/json', buffer: Buffer.from(text) });
    await expect.poll(() => draft(page)).toEqual(before);
    // played on the real board, it is the same map
    await onBoard(page);
    await idle(page);
    const played = await page.evaluate(() => (window as any).__aoth.board.map.def);
    expect({ ...played, id }).toEqual(before);
    await page.goto('/');
    await page.getByTestId('open-editor').click();
    expect(await draft(page)).toEqual(before);
  }
  await page.getByTestId('ed-mode-mission').click();
  await page.getByTestId('ed-view3d').click();
  await page.waitForTimeout(6000);
  await page.screenshot({ path: 'docs/evidencias/rellegar/creador-archivos.jpg', type: 'jpeg', quality: 88 });
  await page.getByTestId('ed-load').selectOption('rellegar_ford');
  await page.waitForTimeout(6000);
  await page.screenshot({ path: 'docs/evidencias/rellegar/creador-vado.jpg', type: 'jpeg', quality: 88 });
  expect(errors).toEqual([]);
});

test('editar un encuentro: objeto, pilar, derrumbe, evento, decoración, bosque, copia y partida', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openEditor(page);
  await page.getByTestId('ed-load').selectOption('__tpl_under');
  await valid(page);

  await page.getByTestId('ed-mode-mission').click();
  await page.getByTestId('ed-m-support').click();
  await page.getByTestId('ed-cell-18-9').click();
  const pillar = page.getByTestId('ed-item-supports-pilar_1');
  await expect(pillar).toHaveAttribute('open', ''); // what was just placed opens for editing
  await pillar.getByLabel('Integridad').fill('2');
  await pillar.getByLabel('Integridad').blur();
  await pillar.getByLabel('Añadir: Al caer').selectOption('block');
  await pillar.getByRole('button', { name: 'Marcar en el mapa' }).click();
  await page.getByTestId('ed-cell-19-9').click();
  await page.getByTestId('ed-cell-18-10').click();
  await page.getByTestId('ed-cell-18-10').click(); // and out again
  expect((await draft(page)).mission.encounter.supports.at(-1)).toEqual({ id: 'pilar_1', x: 18, y: 9, integrity: 2, fall: [{ type: 'block', cells: [{ x: 19, y: 9 }] }] });

  await page.getByTestId('ed-m-satchel').click();
  await page.getByTestId('ed-cell-11-9').click();
  const events = page.getByTestId('ed-sec-triggers');
  await events.locator('summary').first().click();
  const before = await events.locator('details').count();
  await events.getByRole('button', { name: 'Añadir', exact: true }).click();
  await expect(events.locator('details')).toHaveCount(before + 1); // until it is drawn, the last one is another
  const event = events.locator('details').last();
  await event.locator('summary').click();
  await event.getByLabel('Cuándo').selectOption('opened');
  await expect(page.getByTestId('ed-problems')).toContainText('no existe'); // an unfinished rule is explained at once
  await event.getByRole('combobox', { name: 'Objeto', exact: true }).selectOption('satchel_1');
  await event.getByLabel('Añadir: Hace').selectOption('say');
  await event.getByLabel('Texto (español)').fill('El zurrón guarda un mapa.');
  await event.getByLabel('Texto (español)').blur();
  await event.getByLabel('Texto (inglés)').fill('The satchel holds a map.');
  await event.getByLabel('Texto (inglés)').blur();
  await valid(page);

  await page.getByTestId('ed-mode-decor').click();
  await page.getByTestId('ed-decor-barrels').click();
  await page.getByTestId('ed-face-W').click();
  await page.getByTestId('ed-cell-20-6').click();
  expect((await draft(page)).decor.at(-1)).toEqual({ kind: 'barrels', x: 20, y: 6, face: 'W' });

  await page.getByTestId('ed-mode-paint').click();
  const wood = (await draft(page)).rows;
  await page.getByTestId('ed-regrow').click();
  expect((await draft(page)).rows).not.toEqual(wood);
  await valid(page);

  const first = await draft(page);
  await page.getByTestId('ed-save').click();
  await page.getByTestId('ed-duplicate').click();
  expect((await draft(page)).id).not.toBe(first.id);
  await page.getByTestId('ed-load').selectOption(`saved:${first.id}`);
  expect(await draft(page)).toEqual(first);

  await onBoard(page);
  await idle(page);
  const s = await page.evaluate(() => (window as any).__aoth.game.session.localState);
  expect([s.mapId, s.objects['pilar_1'].hp, s.objects['satchel_1'].state]).toEqual(['editor_draft', 2, 'closed']);
  expect(errors).toEqual([]);
});

test('la sangre de un rito se afloja, se edita y se quita desde el panel', async ({ page }) => {
  await openEditor(page);
  await page.getByTestId('ed-load').selectOption('crimson_liturgy');
  await page.getByTestId('ed-mode-mission').click();
  const section = page.getByTestId('ed-sec-mild'), first = page.getByTestId('ed-item-mild-0');
  const mild = async () => (await draft(page)).mission.encounter.rite.blood.mild;
  await section.locator('summary').first().click();
  expect((await mild()).map((m: any) => [m.when, m.major])).toEqual([3, 4].map((max) => [[{ type: 'act', act: 2 }, { type: 'party', max }], max === 4 ? 2 : undefined]));
  await first.locator('summary').first().click();
  for (const left of [1, 0]) { // the form stays open and shows the next one
    await first.getByRole('button', { name: 'Quitar', exact: true }).last().click();
    expect((await mild()) ?? []).toHaveLength(left);
  }
  await valid(page);
  await section.getByRole('button', { name: 'Añadir', exact: true }).last().click();
  expect(await mild()).toEqual([{ when: [{ type: 'party', max: 2 }], minor: 0 }]);
  await first.locator('summary').first().click();
  await first.getByLabel('Máximo', { exact: true }).fill('3');
  await first.getByLabel('Máximo', { exact: true }).blur();
  expect((await mild())[0].when).toEqual([{ type: 'party', max: 3 }]);
  await valid(page);
});

test('mazmorra de cantería: de la plantilla a una obra propia, con sus arcos, pretiles y pasarelas, y de vuelta al creador', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openEditor(page);
  await page.getByTestId('ed-load').selectOption('__blank'); // a new dungeon is of dressed stone from the start
  expect((await draft(page)).environment.look).toBe('vault');
  await page.getByTestId('ed-load').selectOption('__tpl_dungeon');
  await valid(page);
  const pieces = () => page.evaluate(() => { const n: Record<string, number> = {}; (window as any).__aoth.board.vault.group.traverse((o: any) => { if (o.isInstancedMesh) { const k = o.name.slice(6).replace(/^(portal_\d)r$/, '$1'); n[k] = Math.max(n[k] ?? 0, o.count); } }); /* an arch whole or fallen is an arch */ return n; });
  const play = async () => { await onBoard(page); await idle(page); await page.waitForTimeout(4000); };
  await play();
  const kinds = ['wall_a', 'pier_b', 'portal_4', 'steps_a', 'cheek', 'newel_lamp', 'retain', 'kerb_a', 'bay_shelf', 'bay_window'];
  await expect.poll(async () => { const n = await pieces(); return kinds.filter((k) => !n[k]); }, { timeout: 30000 }).toEqual([]); // each comes in as its model loads
  const before = await pieces();

  await page.goto('/');
  await page.getByTestId('open-editor').click();
  // a gallery along the north of the canal, two levels over the quay, and a causeway across the water
  await page.getByTestId('ed-mode-height').click();
  await page.getByTestId('ed-radius').fill('0');
  await page.getByTestId('ed-sculpt-raise').click();
  for (const x of [13, 14, 15]) for (let i = 0; i < 2; i++) await page.getByTestId(`ed-cell-${x}-9`).click();
  await page.getByTestId('ed-mode-paint').click();
  await page.getByTestId('ed-tool-.').click();
  for (const x of [2, 3, 4, 5, 6, 7, 8]) await page.getByTestId(`ed-cell-${x}-12`).click();
  await page.getByTestId('ed-mode-height').click();
  for (const x of [2, 3, 4, 5, 6, 7, 8]) await page.getByTestId(`ed-cell-${x}-12`).click();
  await page.getByTestId('ed-mode-paint').click();
  // a cross wall in the armoury with its doorway, other paving, a hearth in the thickness of the wall
  await page.getByTestId('ed-tool-#').click();
  for (const x of [18, 19, 22, 23]) await page.getByTestId(`ed-cell-${x}-15`).click();
  await page.getByTestId('ed-mode-ground').click();
  await page.getByTestId('ed-ground-x').click();
  for (const x of [19, 20, 21, 22]) await page.getByTestId(`ed-cell-${x}-16`).click();
  await page.getByTestId('ed-mode-decor').click();
  await page.getByTestId('ed-decor-bay_cloth').click();
  await page.getByTestId('ed-face-E').click();
  await page.getByTestId('ed-cell-1-15').click();
  await page.getByTestId('ed-mode-env').click();
  await page.getByTestId('ed-fires').fill('1.4');
  await page.getByTestId('ed-fires').dispatchEvent('change');
  await valid(page);
  const made = await draft(page);
  expect(made.environment.fires.power).toBe(1.4);
  await play();
  const after = await pieces();
  expect(after['portal_2'], 'the new doorway has its arch').toBeGreaterThan(0);
  expect(after['bay_cloth']).toBeGreaterThan(before['bay_cloth'] ?? 0);
  expect(after['edge'] ?? 0, 'the gallery has an edge').toBeGreaterThan(before['edge'] ?? 0);
  expect(await page.evaluate(() => (window as any).__aoth.board.vault.group.getObjectByName('pavement-ruined') != null)).toBe(true);
  await page.evaluate(async () => { const b = (window as any).__aoth.board; b.setOverlay([]); b.fog.fill(2); b.matricesDirty = true; b.focusOn({ x: 11, y: 12 }, true, 27); await new Promise((r) => setTimeout(r, 1500)); });
  await page.screenshot({ path: 'docs/evidencias/rellegar/creador-canteria.jpg', type: 'jpeg', quality: 88 });
  // and the creator still has it, to go on
  await page.goto('/');
  await page.getByTestId('open-editor').click();
  expect(await draft(page)).toEqual(made);
  expect(errors).toEqual([]);
});

test('un mapa propio alza su objeto, sale a la luz con él y quema a quien puede volver de una llama', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openEditor(page);
  await page.getByTestId('ed-load').selectOption('__tpl_dungeon');
  const def = await draft(page), enc = def.mission.encounter;
  enc.props.push({ id: 'zurron', look: 'satchel', x: 9, y: 17, name: 'arca', holds: 'anillo' });
  enc.contents.anillo = { text: 'hay_frasco', do: [{ type: 'give', item: 'arcane_ring' }] };
  enc.triggers = [
    { id: 'fuera', on: { type: 'enters', area: 'canal' }, when: [{ type: 'holding', item: 'arcane_ring', self: true }], do: [{ type: 'end', by: 'heroes', outcome: 'anillo' }] },
    { id: 'vuelve', on: { type: 'killed', defId: 'hollow_guard' }, do: [{ type: 'later', rounds: 3, do: [{ type: 'spawn', defId: 'hollow_guard', at: 'fondo', enter: 'flame' }] }] },
  ];
  def.enemies.push({ defId: 'hollow_guard', x: 14, y: 17 });
  await page.locator('input[type=file][accept*=json]').setInputFiles({ name: 'propio.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(def)) });
  await valid(page);
  // the ending, from the panel
  await page.getByTestId('ed-mode-mission').click();
  const endings = page.getByTestId('ed-sec-outcomes');
  await endings.locator('summary').first().click();
  await endings.getByLabel('Id nuevo en Finales').fill('anillo');
  await endings.getByRole('button', { name: 'Añadir' }).click();
  const ending = page.getByTestId('ed-item-outcomes-anillo');
  await ending.locator('summary').click();
  for (const [label, text] of [['Título (español)', 'Con el anillo'], ['Título (inglés)', 'With the ring'], ['Lo que se cuenta (español)', 'El anillo ve la luz.'], ['Lo que se cuenta (inglés)', 'The ring sees the light.']]) {
    await ending.getByLabel(label!).fill(text!); await ending.getByLabel(label!).blur();
  }
  await ending.getByLabel('Escena').selectOption('light');
  await ending.getByLabel('Objeto que se alza').selectOption('arcane_ring');
  await valid(page);

  await onBoard(page);
  await idle(page);
  const { act, seen } = await watched(page);
  await act({ type: 'interact', heroId: 'kael', objectId: 'zurron' }, 'test-results/propio-anillo.jpg');
  await act({ type: 'debug', op: 'killEnemies' });
  const burnt = (await seen()).filter((x) => x[0] === 'consume').length;
  await act({ type: 'move', heroId: 'kael', to: { x: 10, y: 15 } }, 'test-results/propio-luz.jpg');
  await expect(page.getByText('Con el anillo')).toBeVisible();
  expect((await seen()).filter((x) => x[0] === 'holdUp')).toEqual([['holdUp', 'kael', 'arcane_ring'], ['holdUp', 'kael', 'arcane_ring']]);
  expect(burnt, 'the guards burn, the archers do not').toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('la plantilla de cantería se juega tal cual: farol, llegadas, llama y salida a la luz', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openEditor(page);
  await page.getByTestId('ed-load').selectOption('__tpl_dungeon');
  await valid(page);
  await onBoard(page);
  await idle(page);
  const { act, seen } = await watched(page), state = () => page.evaluate(() => (window as any).__aoth.game.session.localState);
  const place = async (x: number, y: number) => { await send(page, { type: 'debug', op: 'place', unitId: 'kael', cell: { x, y } } as never); await idle(page); };
  await act({ type: 'debug', op: 'revealAll' });
  await act({ type: 'debug', op: 'killEnemies' });
  expect((await seen()).filter((x) => x[0] === 'consume').length, 'only the cultist burns').toBe(1);
  const box = (Object.values((await state()).objects) as any[]).find((o) => o.holds === 'farol')!;
  await place(box.x, box.y + 1);
  for (let i = 0; i < 12 && (await state()).objects[box.id].state === 'closed'; i++) await act({ type: 'interact', heroId: 'kael', objectId: box.id }); // it is a test: it can fail
  expect((await seen()).filter((x) => x[0] === 'holdUp')).toEqual([['holdUp', 'kael', 'sunk_lantern']]);
  expect((await seen()).filter((x) => x[0] === 'arrive').map((x) => x[2])).toContain('grave');
  await place(10, 16);
  await act({ type: 'move', heroId: 'kael', to: { x: 10, y: 17 } }, 'docs/evidencias/rellegar/plantilla-final.jpg');
  await expect(page.getByText('El farol, a salvo')).toBeVisible();
  expect((await seen()).at(-1)).toEqual(['holdUp', 'kael', 'sunk_lantern']);
  expect((await state()).outcomes).toEqual(['editor_draft:fuera', 'editor_draft:carries:sunk_lantern']);
  expect(errors).toEqual([]);
});
