import { chromium, expect } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const PORT = process.env.ASHES_PORT || '4200'; // dev client port (see tools/dev.mjs)

const output = fileURLToPath(new URL('../../test-results/art-studio/', import.meta.url));
await mkdir(output, {recursive:true});
const browser = await chromium.launch({channel:process.env.PW_CHANNEL || 'chrome',args:['--ignore-gpu-blocklist']});
const page = await browser.newPage({viewport:{width:1366,height:768},locale:'es-ES'});
page.setDefaultTimeout(45000);
// No dev-server hot reload while changing tabs. The studio never connects to a game room.
await page.routeWebSocket(new RegExp(`^ws://localhost:${PORT}/`), () => {});
const failures = [];
page.on('pageerror', e=>failures.push(e.message));
page.on('console', m=>{if(m.type()==='error') failures.push(m.text())});
const click = name=>page.getByRole('button',{name,exact:true}).click();
const select = (name,value)=>page.getByRole('combobox',{name,exact:true}).selectOption(value);
async function capture(name) {
  await page.waitForTimeout(1000);
  await page.screenshot({path:output+name+'.jpg',quality:92});
  console.log(name, (await page.locator('.stats').innerText()).split('\n').slice(0,2).join(' '));
}
async function download(name) {
  const [file]=await Promise.all([page.waitForEvent('download'),click(name)]);
  const path=output+file.suggestedFilename();
  await file.saveAs(path);
  const buffer=await readFile(path);
  if(path.endsWith('.json')) expect(JSON.parse(buffer).triangles).toBeGreaterThan(10000);
  else expect(buffer.length).toBeGreaterThan(10000);
}
try {
  await page.goto(`http://localhost:${PORT}/dev/art-studio`);
  await page.getByText('Modelo GLB cargado').waitFor();
  await capture('hero');
  await click('Esqueleto'); await click('Desarmar'); await capture('bones');
  for(const name of ['Comparar','Informe JSON','Animaciones','Ángulos','Capturar PNG'])await download(name);
  await click('Losetas');
  await select('Terreno contiguo','basalt');
  await click('Girar losetas 90°');
  await capture('tiles');
  await click('Objetos'); await capture('props');
  await click('Dados'); await click('6'); await capture('dice');
  await click('Lanzar en bandeja · cara 6');
  await expect(page.getByRole('button',{name:/Lanzar en bandeja/})).toBeEnabled({timeout:20000});
  await capture('tray');
  await click('Efectos'); await select('Acción','frost_nova');
  await page.waitForTimeout(220); await click('Pausa'); await capture('fx');
  await click('Salas');
  await capture('crypt');
  for(const index of [1,2]) {
    await select('Mazmorra',{index});
    await select('Sala',{index:3});
    await click('Recorte');
    await capture(index===1?'forge':'sanctum');
  }
  expect(failures).toEqual([]);
} finally {
  await browser.close();
}
