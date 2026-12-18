import {it,expect} from 'vitest';
import {createGame,HERO_IDS,MAPS} from '@aoth/game-core';
import {exploredPlan} from './atlas';
import {stoneAt} from '../render/art/stone';

it('el atlas no revela habitaciones cerradas ni unidades ocultas',()=>{
  // mission maps such as the forest road are one open area, seen whole from the start
  for(const map of Object.values(MAPS).filter(m=>!m.mission)){
    const state=createGame({seed:2,mapId:map.id,owners:Object.fromEntries(HERO_IDS.map(id=>[id,'p']))});
    const plan=exploredPlan(state);
    expect(plan.units.map(u=>u.id).sort()).toEqual([...HERO_IDS].sort());
    const r=map.areas.find(a=>a.id===map.startArea)!.rect;
    for(const c of plan.cells)expect('DG'.includes(map.rows[c.y][c.x])||
      (c.x>=r.x0&&c.x<=r.x1&&c.y>=r.y0&&c.y<=r.y1)).toBe(true);
    state.revealedAreas=map.areas.map(a=>a.id);
    expect(exploredPlan(state).cells.length).toBeGreaterThan(plan.cells.length);
  }
});
it('las 16 losas tienen coordenadas válidas y reproducibles',()=>{
  const seen=new Set<string>();
  for(let x=0;x<24;x++)for(let y=0;y<18;y++){
    const s=stoneAt(x,y);
    expect(stoneAt(x,y)).toEqual(s);
    for(const n of Object.values(s))expect([0,1,2,3]).toContain(n);
    seen.add([s.column,s.row].join());
  }
  expect(seen.size).toBe(16);
});
