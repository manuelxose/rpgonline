// Real dev board, including its fog of war. UNDERGROUND_TOUR=1 also records the orbit and reveal.
// For UNDERGROUND_COMBAT=1 run with tsx from game-core (see docs/art/UNDERGROUND.md).
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('../../test-results/underground/', import.meta.url)) + (process.argv[2] || 'after');
const maps = ['crypt_of_ashes','drowned_forges','hollow_sanctum','ingot_galleries','mother_vein','relic_vault','casting_channel','foundry_crucible'];
const port = process.env.ASHES_PORT || 4200;
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args:['--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport:{ width:1280, height:720 }, locale:'es-ES' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.setDefaultTimeout(90000);
  await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1'));
  await page.routeWebSocket(new RegExp('^ws://localhost:' + port + '/'), () => {});
  await page.goto('http://localhost:' + port);
  await page.getByTestId('new-game').click();
  await page.waitForFunction(() => window.__aoth?.game?.board);
  await mkdir(dir,{recursive:true});
  const rows = [];
  for (const map of process.argv.length > 3 ? process.argv.slice(3) : maps) {
    await page.evaluate(async id => {
      const g = window.__aoth.game;
      g.session.startLocal(false,undefined,id);
      await new Promise(resolve=>setTimeout(resolve,400));
    },map);
    await page.waitForFunction(id => window.__aoth.game.board?.map.def.id === id, map);
    await page.waitForFunction(() => {
      const b = window.__aoth.game.board;
      return b.scene.getObjectByName('underground-dome')?.material.uniforms.backgroundMap.value.image
        && b.scene.getObjectByName('underground-contour')?.children.length;
    });
    await page.waitForTimeout(1000);
    const snapshot = name => page.screenshot({path:dir+'/'+map+'-'+name+'.jpg',quality:90});
    if (process.env.UNDERGROUND_COMBAT) {
      // Play normal rules up to a reproducible hit, then let the client resolve the attack.
      const { createGame, applyCommand, botCommand, HERO_IDS } = await import('../../packages/game-core/src/index.ts');
      const owners=Object.fromEntries(HERO_IDS.map(h=>[h,'local']));
      let state=createGame({mapId:map,owners,seed:42});
      let captured=false;
      for (let i=0;i<200;i++) {
        const command=botCommand(state);
        if(!command) break;
        const result=applyCommand(state,'local',command);
        if(!result.ok) throw new Error(map+' '+result.error);
        const attack=result.events.find(e=>e.type==='attack' && e.breakdown.damage>0);
        if(attack){
          await page.evaluate(({state,attack})=>{
            const g=window.__aoth.game;
            g.session.playLocal(state);
            g.rebuildBoard();
            g.board.focusOn(state.units[attack.targetId],true,17);
          },{state,attack});
          await page.waitForFunction(()=>window.__aoth.game.board.contour.root.children.length && !window.__aoth.game.busy());
          await page.waitForTimeout(1000);
          await page.evaluate(c=>window.__aoth.game.send(c),command);
          await page.getByTestId('breakdown').waitFor({state:'visible', timeout:45000});
          await snapshot('combat');
          await page.waitForFunction(()=>!window.__aoth.game.busy());
          console.log(map, i+1, attack.abilityId);
          captured=true;
          break;
        }
        state=result.state;
      }
      if(!captured || errors.length) throw new Error(map+' '+errors.join('\n'));
      continue;
    }
    await snapshot('start');
    const info = await page.evaluate(async () => {
      const b=window.__aoth.game.board, r=b.renderer, gl=r.getContext();
      const times=[];
      let prev=performance.now();
      for(let i=0;i<32;i++){
        await new Promise(requestAnimationFrame);
        const now=performance.now(); times.push(now-prev); prev=now;
      }
      return {id:b.map.def.id,w:b.map.width,h:b.map.height, quality:b.opts.quality, dist:b.dist,
        frameMs:+times.sort((a,b)=>a-b)[16].toFixed(2), calls:r.info.render.calls,tris:r.info.render.triangles,
        gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || gl.RENDERER)};
    });
    console.log(info.id,info.w,info.h,info.frameMs,info.calls,info.tris);
    rows.push(info);
    for (const [name,dist,turn,pitch,center] of [
      ['wide',38,0],['east',19,1],['south',19,2],['west',19,3],['close',5,0],
      ['low',14,0.5,.14],['overview',36,0,1.55,true],['detail',12,0,.82,'edge'],
    ]) {
      await page.evaluate(([d,index,pitch,center]) => {
        const b=window.__aoth.game.board;
        b.dist=d; b.yawIndex=Math.round(index); b.yaw=Math.PI/4+index*Math.PI/2;
        b.pitch=pitch??.82;
        const area = b.map.def.areas.find(a => a.id === b.map.def.startArea).rect;
        if(center) b.focusOn(center==='edge'?{x:area.x0-1,y:area.y1}:{x:(b.map.width-1)/2,y:(b.map.height-1)/2},true);
        b.updateCutaway(true);
      },[dist,turn,pitch,center]);
      await page.waitForTimeout(180);
      await snapshot(name);
    }
    await writeFile(dir+'/stats.json',JSON.stringify(rows,null,2));
    if (!process.env.UNDERGROUND_TOUR) continue;
    const data = await page.evaluate(async () => {
      const b=window.__aoth.game.board, canvas=b.renderer.domElement;
      const stream=canvas.captureStream(24);
      const recorder=new MediaRecorder(stream, {mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:4000000});
      const chunks=[];
      recorder.ondataavailable=e=>chunks.push(e.data);
      const done=new Promise(resolve=>recorder.onstop=resolve);
      b.dist=24;
      recorder.start();
      const start=performance.now();
      for (;;) {
        await new Promise(requestAnimationFrame);
        const k=Math.min(1,(performance.now()-start)/4200);
        b.yaw=Math.PI/4+Math.PI*k;
        b.dist=24+13*Math.sin(k*Math.PI);
        b.pitch=.82+.4*Math.sin(k*Math.PI);
        b.updateCutaway(true);
        if(k===1)break;
      }
      recorder.stop(); await done;
      stream.getTracks().forEach(t=>t.stop());
      const reader=new FileReader();
      const ready=new Promise(resolve=>reader.onload=()=>resolve(reader.result));
      reader.readAsDataURL(new Blob(chunks));
      return ready;
    });
    await writeFile(dir+'/'+map+'.webm',Buffer.from(data.split(',')[1],'base64'));
    const idle = () => page.waitForFunction(()=>!window.__aoth.game.busy());
    await page.evaluate(()=>{
      const g=window.__aoth.game;
      g.settings.patch({diceSpeed:'fast'});
      g.debug('revealAll');
    });
    await idle();
    await page.evaluate(()=>{
      const b=window.__aoth.game.board;
      b.pitch=1.38; b.yaw=0; b.dist=38; b.updateCutaway(true);
      b.focusOn({x:b.map.width/2-.5,y:b.map.height/2-.5},true);
    });
    await page.waitForTimeout(900);
    await snapshot('full');
    if(errors.length) throw new Error(errors.join('\n'));
  }
} finally { await browser.close(); }
