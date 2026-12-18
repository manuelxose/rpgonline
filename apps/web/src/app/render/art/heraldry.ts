import * as THREE from 'three';
import type { GameMap } from '@aoth/game-core';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hasNorthSetPiece } from './set-pieces';

/** One woven insignia per chapter. The artwork stops at the tile margins. */
export function insignia(id: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  const forge = id === 'drowned_forges', shrine = id === 'hollow_sanctum';
  g.translate(256,256);
  const gold = forge ? '#ffb061' : shrine ? '#a7f5ff' : '#f1ca80';
  const velvet = forge ? '#15414b' : shrine ? '#453367' : '#801e32';
  g.fillStyle = velvet;
  g.fillRect(-256,-256,512,512);
  g.strokeStyle = gold; g.fillStyle = gold;
  for (const [r,w] of [[244,3],[234,6],[203,2],[199,1]]) {
    g.lineWidth=w; g.strokeRect(-r,-r,r*2,r*2);
  }
  for(let i=0;i<4;i++) {
    for(let x=-216;x<=216;x+=36){
      g.beginPath();g.moveTo(x,207);g.lineTo(x+14,218);g.lineTo(x,229);g.lineTo(x-14,218);g.closePath();g.stroke();
      g.fillRect(x-3,215,6,6);
    }
    g.rotate(Math.PI/2);
  }
  g.lineWidth=4;
  const poly=(pts:number[][],fill=true)=>{g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x!,y!):g.moveTo(x!,y!));g.closePath();if(fill)g.fill();else g.stroke();};
  // Each chapter's own crest inside the shared border: what its people did before the flame went out.
  if(forge){
    // the forge: a twelve-toothed cog around an anvil
    for (const r of [118,139]) {g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke();}
    for(let i=0;i<12;i++){g.fillRect(-15,-170,30,32);g.rotate(Math.PI/6);}
    poly([[-74,-30],[62,-30],[96,-46],[84,-12],[40,-4],[28,30],[48,52],[-48,52],[-28,30],[-40,-4],[-74,-8]]);
  } else if(shrine){
    // the choir: organ pipes under a pointed arch
    g.beginPath();g.moveTo(-112,120);g.lineTo(-112,-20);g.quadraticCurveTo(-112,-120,0,-168);g.quadraticCurveTo(112,-120,112,-20);g.lineTo(112,120);g.stroke();
    g.beginPath();g.moveTo(-124,132);g.lineTo(124,132);g.stroke();
    [70,98,124,146,124,98,70].forEach((h,i)=>{
      const x=-84+i*28;
      g.fillRect(x-9,104-h,18,h);
      g.fillStyle=velvet;g.fillRect(x-5,92-h*.35,10,7);g.fillStyle=gold; // pipe mouth
    });
  } else {
    // the crypt: the hollow eight-ray sun over a sarcophagus lid
    for (const r of [69,139,148]) {g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke();}
    for(let i=0;i<8;i++){
      g.beginPath();g.moveTo(-24,70);g.lineTo(0,i%2 ? 132 : 189);g.lineTo(24,70);g.lineTo(0,98);g.closePath();g.fill();
      g.rotate(Math.PI/4);
    }
    poly([[0,-52],[24,-30],[17,50],[-17,50],[-24,-30]],false);
    g.fillRect(-2,-32,4,62);g.fillRect(-12,-16,24,4);
  }
  g.resetTransform();
  for(let i=0;i<512;i+=2){g.fillStyle='rgba(15,6,12,.18)';g.fillRect(0,i,512,1);}
  for(let i=0;i<18000;i++){
    g.fillStyle=i%2?'#140e173d':'#fff4bf17';
    g.fillRect((i*137.1)%512,(i*i*3.713)%512,3,2);
  }
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  return new THREE.MeshStandardMaterial({map,roughness:.92,side:THREE.DoubleSide});
}

/** A hanging cloth panel facing +z, with gentle folds and a swallowtail hem. */
function standard(w: number, h: number) {
  const panel=new THREE.PlaneGeometry(w,h,12,8);
  const pos=panel.getAttribute('position');
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i)/w*.61; // folds and tail cut keep the proportions of the original .61-wide standard
    pos.setZ(i,.019*Math.sin(u*29));
    if(pos.getY(i)<-h*.49)pos.setY(i,-h*.6+h*.4*Math.abs(u));
  }
  panel.computeVertexNormals();
  return panel;
}

export function chamberArt(m: GameMap) {
  const cloth = insignia(m.def.id);
  const pieces: {mesh:THREE.Mesh; area:string}[]=[];
  for(const area of m.def.areas){
    const {x0,y0,x1,y1}=area.rect;
    const cx=(x0+x1+1)/2,cy=(y0+y1+1)/2;
    // Keep a full square under the crest and avoid obstacles or special terrain.
    if(area.id===m.def.startArea){
      const size = Math.min(2,Math.floor((y1-y0+1)/2));
      const x=Math.floor(cx-size/2),y=Math.floor(cy-size/2);
      if(Array.from({length:size*size},(_,i)=>m.char(x+i%size,y+Math.floor(i/size))).every(ch=>ch==='.')){
        const crest=new THREE.Mesh(new THREE.PlaneGeometry(size-.03,size-.03).rotateX(-Math.PI/2),cloth);
        crest.position.set(x+size/2,.003,y+size/2);
        crest.receiveShadow=true;
        pieces.push({mesh:crest,area:area.id});
      }
    }
    // The crypt's procession of standards: one between each pair of side-wall piers (piers stand every third row from y0+1).
    if(m.def.id==='crypt_of_ashes'){
      for(const [wall,inside,side] of [[x0-1,x0,Math.PI/2],[x1+1,x1,-Math.PI/2]] as const){
        if(wall<0 || wall>=m.width)continue;
        const row: THREE.BufferGeometry[]=[];
        for(let y=y0+2;y<=y1;y+=3){
          if(m.char(wall,y)!=='#' || m.char(inside,y)!=='.' || m.def.decor.some(d=>d.x===wall && d.y===y))continue;
          row.push(standard(.5,1.02).rotateY(side).translate(inside+.5-.465*Math.sin(side),.72,y+.5)); // top flush with the wall crown
        }
        if(!row.length)continue;
        const mesh=new THREE.Mesh(mergeGeometries(row),cloth); // one draw per wall
        row.forEach(g=>g.dispose());
        mesh.receiveShadow=true;
        mesh.userData['side']=side;
        pieces.push({mesh,area:area.id});
      }
    }
    // Standards at the ends of the north wall, clear of doors and sconces.
    if(y0<1)continue;
    for(const x of new Set([x0+1,x1-1])){
      if(x<x0 || x>x1 || m.char(x,y0-1)!=='#' || m.def.decor.some(d=>d.x===x && d.y===y0-1) || hasNorthSetPiece(m.def.id,area.id,x,x))continue;
      const mesh=new THREE.Mesh(standard(.61,.88),cloth);
      mesh.position.set(x+.5,.67,y0+.035);
      mesh.receiveShadow=true;
      mesh.userData['north']=true;
      pieces.push({mesh,area:area.id});
    }
  }
  return { pieces,dispose(){for(const p of pieces)p.mesh.geometry.dispose();cloth.map?.dispose();cloth.dispose();} };
}
