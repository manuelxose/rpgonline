import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const dir = 'docs/art/' + (process.argv[2] || 'after');
await mkdir(dir, {recursive:true});
const browser = await chromium.launch({channel:'chrome', args:['--ignore-gpu-blocklist']});
const page = await browser.newPage({locale:'es-ES',viewport:{width:1366,height:768}});
page.setDefaultTimeout(12000);
page.on('pageerror', e=>console.error(e.message));
const id = key => page.getByTestId(key);
const home = async()=> {await page.goto('http://localhost:4200/'); await id('new-game').waitFor()};
const snap = async (name,delay=300)=>{await page.waitForTimeout(delay); await page.screenshot({path:dir+'/'+name+'.jpg',quality:90}); console.log(name)};
const idle = async()=> page.waitForFunction(()=>window.__aoth?.game?.view() && !window.__aoth.game.busy());
const dbg = async op=>{await page.evaluate(op=>window.__aoth.game.debug(op),op);await page.waitForTimeout(300);await idle()};
const metrics=[];
try {
await page.addInitScript(()=>localStorage.setItem('aoth.settings.v1', JSON.stringify({music:0,effects:0,ambience:0,diceSpeed:'skip'})));
await home(); await snap('menu',800);
await id('new-game').click(); await idle(); await snap('game',1400);
for (const [width,height] of [[1366,768],[1920,1080],[2560,1440]]) {
 await page.setViewportSize({width,height}); await snap('board-'+width,650);
 const data=await page.evaluate(async()=>{
  const b=window.__aoth.board,gl=b.renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
  const times=[]; let last=performance.now();
  for(let i=0;i<60;i++){await new Promise(requestAnimationFrame);const now=performance.now();times.push(now-last);last=now}
  const sizes=new Map();
  b.scene.traverse(o=>{for(const m of [o.material].flat()) if(m) for(const t of Object.values(m)) if(t?.isTexture && t.image?.width) sizes.set(t.uuid,t.image.width*t.image.height*4*4/3)});
  const ms=times.reduce((a,b)=>a+b)/times.length;
  return {width:innerWidth,device:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'?',ms,fps:1000/ms,p95:times.sort((a,b)=>a-b)[56],...b.renderer.info.render,...b.renderer.info.memory,textureBytes:[...sizes.values()].reduce((a,b)=>a+b,0),loadMs:performance.getEntriesByType('navigation')[0].loadEventEnd,bytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.transferSize,0)};
 });
 metrics.push(data);console.log(data.fps,data.device);await writeFile(dir+'/metrics.json',JSON.stringify(metrics,null,2));
}
await page.setViewportSize({width:1920,height:1080});
await id('party-kael').click(); await id('act-move').click(); await snap('move');
await page.locator('[data-testid^=ab-]').first().click();await snap('attack');
await id('act-inventory').click();await snap('inventory');await page.keyboard.press('Escape');
await dbg('revealAll');
for (const [name,x,y] of [['hall',4,6],['water',11,14],['ritual',13,5],['throne',19,6]]) {
 await page.evaluate(([x,y])=>window.__aoth.board.focusOn({x,y},true,10),[x,y]);await snap(name);
}
const seen=new Set();
for (const map of ['crypt_of_ashes','drowned_forges','hollow_sanctum']) {
 if(map!=='crypt_of_ashes'){await page.evaluate(map=>window.__aoth.game.session.startLocal(false,100,map),map);await page.waitForTimeout(900);await idle();await dbg('revealAll')}
 await dbg('skipToBoss');await dbg('revealAll');await snap(map,800);
 const units=await page.evaluate(()=>[...window.__aoth.board.units].map(([id,v])=>[id,v.unit.defId,v.unit.side]));
 for(const [key,kind,side] of units){
  if(seen.has(kind))continue;seen.add(kind);
  for(const angle of side==='hero'?[0,1]:[0]){
   await page.evaluate(([key,angle])=>{const b=window.__aoth.board,v=b.units.get(key);b.yaw=v.mini.root.rotation.y+0.32+Math.PI*angle;b.pitch=.43;b.focusOn(v.unit,true,3.8);b.target.y=.48;b.updateCutaway(true)},[key,angle]);
   await snap(kind+'-'+angle,220);
  }
 }
}
await dbg('downParty');await snap('defeat');
await home();await id('new-campaign').click();await idle();await dbg('autoplay');await snap('result');
if(await id('next-dungeon').isVisible()){await id('next-dungeon').click();await snap('camp')}
await home();await id('open-editor').click();await snap('editor',700);
await home();await id('create-room').click();await id('nickname').fill('Revisión');await id('submit-room').click();await id('lobby-code').waitFor();await snap('lobby',700);
} finally {await browser.close()}
