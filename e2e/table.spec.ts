import { expect, type Page, type Locator } from '@playwright/test';
import { fastSettings, idle, view, test } from './helpers';

test.use({viewport:{width:1366,height:768}, hasTouch:true});
test.beforeEach(async({page})=>{
  await fastSettings(page);
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await idle(page);
  const ready=await page.evaluate(()=>Promise.all([...((window as any).__aoth.board.units.values())].map(v=>v.mini.root.userData.characterReady)));
  expect(ready).toEqual([true,true,true,true]);
});
async function center(locator:Locator) {
  const box=(await locator.boundingBox())!;
  return {x:box.x+box.width/2,y:box.y+box.height/2};
}
async function drag(page:Page,source:Locator,to:{x:number;y:number},cancel=false) {
  await source.hover();
  await page.mouse.down();
  await page.mouse.move(to.x,to.y,{steps:10});
  await expect(page.locator('.held-piece')).toBeVisible();
  if(cancel)await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('.held-piece')).toHaveCount(0);
  await idle(page);
}
async function handVertices(page:Page, hero:string) {
  return page.evaluate(id=>{
    const hands={right:0,left:0};
    // the heroes' weapons are pieces hung from the hand bones
    (window as any).__aoth.board.units.get(id).mini.root.traverse((m:any)=>{
      if (!m.name.startsWith('gear:')) return;
      const side=m.parent.name==='WeaponR' ? 'right' : m.parent.name==='WeaponL' ? 'left' : null;
      if (side) m.traverse((p:any)=>{ hands[side]+=p.geometry?.attributes.position.count ?? 0; });
    });
    return hands;
  },hero);
}
test('el borde del pergamino se desenrolla y se recoge con el puntero',async({page})=>{
  const grip=page.getByTestId('act-inventory'), inventory=page.getByTestId('inventory');
  const before=await center(grip);
  await page.mouse.move(before.x,before.y);
  await page.mouse.down();
  await page.mouse.move(before.x,before.y-120,{steps:10});
  await expect.poll(async()=> (await center(grip)).y).toBeLessThan(before.y-60);
  await page.mouse.up();
  await expect(grip).toHaveAttribute('aria-expanded','true');
  await expect(inventory).toBeVisible();
  await page.locator('.roll-track').evaluate(e=>Promise.all(e.getAnimations().map(a=>a.finished))); // grab it once it has unrolled
  await grip.hover();
  await page.mouse.down();
  await page.mouse.move(before.x,before.y,{steps:12});
  await page.mouse.up();
  await expect(inventory).toBeHidden();
  await expect(grip).toHaveAttribute('aria-expanded','false');
});
test('la ficha de cartón es el único panel del héroe, con atributos, capacidad y el equipo asomando',async({page})=>{
  await page.getByTestId('party-eldric').click();
  const sheet=page.getByTestId('actionbar');
  await expect(sheet.locator('.folio')).toHaveCount(1);
  await expect(sheet.getByTestId('sheet-attrs').locator('b')).toHaveText(['1','5','3','2']);
  await expect(sheet.getByTestId('sheet-capacity')).toContainText('Rescoldo');
  await expect(sheet.getByTestId('worn-ember_staff')).toBeVisible();
  await page.getByTestId('act-inventory').click();
  await expect(sheet.locator('.tucked')).toBeHidden(); // the tucked cards are the ones now out on the tray
  await expect(sheet.getByTestId('inventory').locator('[data-slot]')).toHaveCount(3);
});
test('el equipo inicial está sobre el retrato y se puede guardar y volver a equipar',async({page})=>{
  const sheet=page.getByTestId('actionbar');
  const equipped=await handVertices(page,'kael');
  expect(equipped.right).toBeGreaterThan(0);
  expect(equipped.left).toBeGreaterThan(0);
  await expect(sheet.getByTestId('worn-guard_blade')).toBeVisible();
  await expect(sheet.getByTestId('worn-guard_shield')).toBeVisible();
  await sheet.getByTestId('act-inventory').click();
  await expect(sheet.getByTestId('gear-healing_potion')).toBeVisible();
  await page.locator('.roll-track').evaluate(e=>Promise.all(e.getAnimations({subtree:true}).map(a=>a.finished))); // the tray slides out from under the sheet: measure it once it rests
  const slot=sheet.locator('[data-slot=weapon]');
  await drag(page,slot.locator('.face'),await center(sheet.locator('[data-pack]')));
  const sword=sheet.getByTestId('gear-guard_blade');
  await expect(sword).toBeVisible();
  expect(await handVertices(page,'kael')).toEqual({right:0,left:equipped.left});
  await drag(page,sword,await center(slot));
  expect(await handVertices(page,'kael')).toEqual(equipped);
  await page.keyboard.press('i'); // back under the sheet: the worn cards peek out again
  await expect(sheet.getByTestId('worn-guard_blade')).toBeVisible();
  await expect(sword).toHaveCount(0);
  expect((await view(page))!.units.kael.ap).toBe(2);
});
test('intercambiar cartas y abrir la mochila conserva las acciones',async({page})=>{
  const before = (await view(page))!;
  const stance=page.getByTestId('ab-protective_stance');
  const final=page.getByTestId('ab-unbreakable');
  const key=await stance.locator('kbd').textContent();
  await drag(page,stance,await center(final));
  await expect(final.locator('kbd')).toHaveText(key!);
  await page.getByTestId('act-inventory').click();
  const tray = page.getByTestId('actionbar');
  await expect(tray.getByTestId('inventory').locator('[data-slot]')).toHaveCount(3);
  await expect(tray.locator('[data-pack]')).toBeVisible();
  await expect(tray.locator('.hand .act')).toHaveCount(5);
  await expect(final.locator('kbd')).toHaveText(key!);
  await page.keyboard.press('i');
  await expect(tray.getByTestId('inventory')).toBeHidden();
  await expect(final).toBeVisible();
  expect((await view(page))!.revision).toBe(before.revision);
});
test('el ataque final muestra el sello y sincroniza mesa y tablero',async({page})=>{
  const card=page.getByTestId('ab-unbreakable');
  await expect(card.locator('.tag')).toContainText('1/1');
  await card.click();
  await expect(page.getByTestId('finale')).toHaveAttribute('data-cast','unbreakable');
  await idle(page);
  await expect(card.locator('.tag')).toContainText('0/1');
  expect((await view(page))!.units.kael.heroicUsed).toBe(true);
});
test('cartas sobre aliados, objetivos inválidos y cancelación',async({page})=>{
  const before=(await view(page))!;
  const card=page.getByTestId('ab-protective_stance');
  const self=await center(page.getByTestId('party-kael'));
  await drag(page,card,await center(page.getByTestId('party-sylra')));
  await drag(page,card,self,true);
  expect((await view(page))!.revision).toBe(before.revision);
  await drag(page,card,self);
  await expect.poll(async()=> (await view(page))!.units.kael.ap).toBe(1);
  expect((await view(page))!.units.kael.statuses.some(s=>s.id==='shielded')).toBeTruthy();
});
test('ficha de estamina en casilla y cámara de inspección',async({page})=>{
  await page.getByTestId('inspect-hero').click();
  await expect(page.getByTestId('return-board')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>{const w=window as any,at=w.__aoth.board.camera.matrixWorld.elements.map((v:number)=>v.toFixed(3)).join(),still=w.__still===at;w.__still=at;return still},null,{polling:300}); // the camera is on its way back
  const dest=await page.evaluate(()=>{
    const {board:b,game:g}=(window as any).__aoth;
    const rect=b.renderer.domElement.getBoundingClientRect();
    for (const c of g.reachCells()) {
      const p=b.cellWorld(c).project(b.camera);
      const x=rect.left+(p.x+1)*rect.width/2,y=rect.top+(1-p.y)*rect.height/2;
      if(document.elementFromPoint(x,y)!==b.renderer.domElement)continue;
      const hit=b.pick({clientX:x,clientY:y});
      if(hit?.x===c.x && hit.y===c.y) return {x,y,c};
    }
    throw Error('No visible movement target');
  });
  const token=page.locator('[data-piece=stamina]').first();
  const from=await center(token);
  const cdp=await page.context().newCDPSession(page);
  const touch=async(type:'touchStart'|'touchMove'|'touchEnd',point?:{x:number;y:number})=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[{x:point.x,y:point.y}]:[]});
  await touch('touchStart',from);
  await touch('touchMove',{x:from.x,y:from.y-40});
  await touch('touchMove',dest);
  await expect(page.locator('.held-piece')).toBeVisible();
  await touch('touchEnd');
  await expect.poll(async()=>{const u=(await view(page))!.units.kael;return [u.x,u.y,u.ap]}).toEqual([dest.c.x,dest.c.y,1]);
});
test('reanimación de un compañero caído con una ficha',async({page})=>{
  await page.evaluate(()=>{
    const g=(window as any).__aoth.game;
    const ally=g.session.localState.units.sylra;
    ally.downed=true;ally.hp=0;
    g.session.emitLocal([]);
  });
  await idle(page);
  await drag(page,page.locator('[data-piece=revive]'),await center(page.getByTestId('party-sylra')));
  // Reanimar rolls 2 crimson for the ally: back up with at least 1 health (§11)
  await expect.poll(async()=> (await view(page))!.units.sylra.downed).toBe(false);
  expect((await view(page))!.units.sylra.hp).toBeGreaterThanOrEqual(1);
  expect((await view(page))!.units.kael.ap).toBe(1);
});
