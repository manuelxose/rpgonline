import { chromium } from '@playwright/test';
const b=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']});
const p=await b.newPage({locale:'es-ES',viewport:{width:1366,height:768}});
const shot=async n=>{await p.waitForTimeout(500);await p.screenshot({path:'docs/art/'+(process.argv[2]||'after')+'/'+n+'.jpg',quality:90});console.log(n)};
try {
await p.goto('http://localhost:4200');
await p.getByTestId('new-game').click();
await p.waitForFunction(()=>window.__aoth?.game?.view());
await p.evaluate(()=>window.__aoth.game.debug('revealAll'));
await p.waitForTimeout(1500);
await p.evaluate(()=>window.__aoth.game.tray.roll([{group:'attack',rolls:['crimson','amber','azure','steel','ivory'].map((die,face)=>({die,face}))}],0));
await shot('dice');
// Isolated visual fixture. Revealing fog alone does not spawn inactive groups.
const enemies=await p.evaluate(async()=>{
 const b=window.__aoth.board;
 const snapshot=structuredClone(window.__aoth.game.view());
 const result={};
 for (const [i,defId] of ['hollow_guard','grave_archer','ashen_cultist','crypt_brute'].entries()){
  result[defId]=defId;
  snapshot.units[defId]={...snapshot.units.kael,side:'enemy',id:defId,defId,x:3+i,y:6};
 }
 window.__aoth.game.session.localState.units=snapshot.units;
 b.syncUnits(snapshot);
 await Promise.all([...b.units.values()].map(v=>v.mini.root.userData.characterReady));
 return result;
});
for (const [kind,id] of Object.entries(enemies)){
 await p.evaluate(id=>{const {game,board:b}=window.__aoth;b.syncUnits(game.session.localState);const v=b.units.get(id);b.yaw=v.mini.root.rotation.y+.45;b.pitch=.55;b.focusOn(v.unit,true,4.2);b.target.y=.42;b.updateCutaway(true)},id);
 await shot(kind);
}
} finally {await b.close()}
