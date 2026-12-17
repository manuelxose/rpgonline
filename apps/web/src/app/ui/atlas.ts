import { getMap, type GameState } from '@aoth/game-core';

/** Derive a schematic strictly from discovered rooms and the player's snapshot. */
export function exploredPlan(s: GameState) {
  const m = getMap(s.mapId);
  const known = new Set(s.revealedAreas);
  const cells: {x:number;y:number;tone:string}[] = [];
  let left = m.width, top = m.height, right = 0, bottom = 0;
  for (let y=0;y<m.height;y++) for(let x=0;x<m.width;x++) {
    const area=m.areaAt(x,y);
    const portal='DG'.includes(m.char(x,y));
    if(area ? !known.has(area) : !portal || !m.areasAround(x,y).some(a=>known.has(a))) continue;
    const terrain=m.terrainAt(x,y);
    if(terrain.kind==='wall') continue;
    left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
    const tone=portal?'#efbd59':!terrain.walk?'#463f3e':terrain.kind==='water'&&!s.flags['drained']?'#387187':'#97856b';
    cells.push({x,y,tone});
  }
  const units=Object.values(s.units).filter(u=>!u.dead && cells.some(c=>c.x===u.x && c.y===u.y));
  const box=[left-.6,top-.6,Math.max(1,right-left+2.2),Math.max(1,bottom-top+2.2)].join(' ');
  return {cells,units,box};
}
