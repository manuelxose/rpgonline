import { chromium } from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const dir='docs/art/review/';
const mode=process.argv[2]||'game';
const b=await chromium.launch({channel:'chrome', args:['--ignore-gpu-blocklist']});
const page=await b.newPage({locale:'es-ES',viewport:{width:1366,height:768},...(mode==='combat'?{recordVideo:{dir:'test-results/review-video',size:{width:1366,height:768}}}:{})});
page.setDefaultTimeout(25000);
const id=s=>page.getByTestId(s), wait=n=>page.waitForTimeout(n);
const foto=async(n,ms=200)=>{await wait(ms);await page.screenshot({path:dir+n+'.jpg',quality:90});console.log(n)};
await page.routeWebSocket(/^ws:\/\/localhost:4200\//,()=>{});
const events={errors:[]};
page.on('pageerror',e=>events.errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')events.errors.push(m.text().slice(0,320))});
const quiet=()=>page.waitForFunction(()=>window.__aoth?.game?.view() && !window.__aoth.game.busy(),null,{timeout:60000});
const state=()=>page.evaluate(()=>{const s=window.__aoth.game.view(),h=s.units.kael;return {revision:s.revision,x:h.x,y:h.y,ap:h.ap,state:h.statuses}});
const center=async l=>{const r=await l.boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2}};
const drag=async(l,p,n)=>{const a=await center(l);await page.mouse.move(a.x,a.y);await wait(250);await page.mouse.down();await page.mouse.move(p.x,p.y,{steps:10});await foto(n);await page.mouse.up();await wait(100);await quiet()};
try {
 if(mode==='studio'){
   await page.goto('http://localhost:4200/dev/art-studio?kind=sylra&view=full');
   await page.getByText('Desarmar',{exact:true}).waitFor();
   const sel=page.locator('select').last(), button=s=>page.getByRole('button',{name:s,exact:true});
   await foto('sylra',1800);
   for(const name of ['grave_archer','crypt_brute','varkhul','brannoc','seradyn']){await sel.selectOption(name);await foto(name,1100)}
   console.log(await page.locator('nav').innerText());
   await page.locator('nav button').last().click();
   await page.locator('select').last().selectOption('frost_nova');await foto('frost',210);
   await page.locator('select').last().selectOption('second_dawn');await foto('solar',330);
 } else {
   await page.goto('http://localhost:4200/');
   await id('new-game').waitFor();
   if(mode==='game')await foto('menu',500);
   await id('new-game').click();await quiet();await wait(400);
   events.glb=await page.evaluate(()=>Promise.all([...window.__aoth.board.units.values()].map(v=>v.mini.root.userData.characterReady)));
   if(mode==='game'){
    await foto('entrada',800);
    events.perf=[];
    for(const [width,height] of [[1366,768],[1920,1080],[2560,1440]]){
       await page.setViewportSize({width,height});await wait(500);
       const result=await page.evaluate(async()=>{
        const b=window.__aoth.board,gl=b.renderer.getContext(),e=gl.getExtension('WEBGL_debug_renderer_info');
        const times=[];let st=performance.now();
        for(let i=0;i<120;i++){await new Promise(requestAnimationFrame);const now=performance.now();times.push(now-st);st=now;}
        const ms=times.reduce((x,y)=>x+y)/times.length;
        return {width:innerWidth,height:innerHeight,gpu:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'?',quality:window.__aoth.game.settings.s.quality,fps:1000/ms,ms,p95:times.sort((a,b)=>a-b)[113],...b.renderer.info.render,...b.renderer.info.memory};
       });
       console.log(result.fps,result.calls);events.perf.push(result);
    }
    await page.setViewportSize({width:1366,height:768});await wait(600);
    events.before=await state();
    const card=id('ab-protective_stance');
    await drag(card,await center(id('party-sylra')),'invalida');
    events.rejected=await state();
    await drag(card,await center(id('party-kael')),'sobre-kael');
    events.applied=await state();
    const dest=await page.evaluate(()=>{
      const {game:g,board:b}=window.__aoth,r=b.renderer.domElement.getBoundingClientRect();
      for(const c of g.reachCells().reverse()){
         const q=b.cellWorld(c).project(b.camera);
         const x=r.left+(q.x+1)*r.width/2,y=r.top+(1-q.y)*r.height/2;
         const hit=b.pick({clientX:x,clientY:y});
         if(document.elementFromPoint(x,y)===b.renderer.domElement&&hit?.x===c.x&&hit?.y===c.y)return {x,y,c};
      }
    });
    events.dest=dest;
    await drag(page.locator('[data-piece=stamina]:enabled').first(),dest,'camino');
    events.moved=await state();await foto('tras-mover');
    await id('inspect-hero').click();await foto('inspeccion',400);await page.keyboard.press('Escape');
   }else{
    await page.evaluate(()=>window.__aoth.game.debug('skipToBoss'));
    await wait(500);await quiet();await foto('trono',900);
    await id('party-sylra').click();await wait(760);
    const targets=await page.evaluate(()=>{
      const {game:g,board:b}=window.__aoth,s=g.view(),u=g.selected(),r=b.renderer.domElement.getBoundingClientRect();
      return g.abilities().map(({a,reason})=>({id:a.id,reason,targets:g.validTargets(a,u,s).map(t=>{if(!t.unitId)return null;const p=b.unitWorld(t.unitId,.5).project(b.camera);return {id:t.unitId,x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};})}));
    });
    events.targets=targets;console.log(JSON.stringify(targets));
    const choice=targets.find(a=>!a.reason && a.targets[0]?.id);
    if(choice){
      await id('ab-'+choice.id).click();
      const p=choice.targets[0];
      await page.mouse.click(p.x,p.y);
      await foto('tiro',280);await foto('dados',210);await quiet();await foto('impacto',500);
      events.summary=await page.getByTestId('breakdown').innerText({timeout:2600}).catch(()=>null);
    }
   }
 }
}finally{
 await writeFile(dir+mode+'.json',JSON.stringify(events,null,2));
 await page.close();
 if(mode==='combat')await page.video().saveAs(dir+'combate.webm');
 await b.close();
}
