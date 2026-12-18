import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fbm } from './textures';
import { hasNorthSetPiece } from './set-pieces';
import type { GameMap } from '@aoth/game-core';

type Point = [number, number, number];
type Piece = { area: string; mesh: THREE.Mesh };
type Animation = (time: number, waterY: number) => void;

const iron = 0x413b3d, brass = 0xcd9254, ivory = 0xdfd1b3, silver = 0xa2aabe;
const copper = 0xb36343, patina = 0x519692, coal = 0x302937, basalt = 0x696270;

/** Bake rigid parts into a single draw per room, finish and cutaway direction. */
class Stonework {
  private positions: number[] = [];
  private normals: number[] = [];
  private uv: number[] = [];
  private colors: number[] = [];

  add(g: THREE.BufferGeometry, color: number, x: number, y: number, z: number, rz = 0) {
    g.rotateZ(rz).translate(x,y,z);
    // per-block value jitter so baked stonework reads as individual cut stones
    const c = new THREE.Color(color).multiplyScalar(.8 + .35 * Math.abs(Math.sin(x * 12.9898 + y * 78.233 + z * 37.719)));
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    for (let i=0; i<(g.index?.count ?? p.count); i++) {
      const k = g.index?.getX(i) ?? i;
      this.positions.push(p.getX(k),p.getY(k),p.getZ(k));
      this.normals.push(n.getX(k),n.getY(k),n.getZ(k));
      // Dominant-axis projection keeps the grain at the same scale on every moulding.
      const ax=Math.abs(n.getX(k)), ay=Math.abs(n.getY(k)), az=Math.abs(n.getZ(k));
      this.uv.push((ax>az && ax>ay ? p.getZ(k) : p.getX(k))*.92, (ay>ax && ay>az ? p.getZ(k) : p.getY(k))*.92);
      const ao=.67+.33*THREE.MathUtils.smoothstep(p.getY(k),.035,.52);
      this.colors.push(c.r*ao,c.g*ao,c.b*ao);
    }
    g.dispose();
  }

  block(c: number, x: number, y: number, z: number, w: number, h: number, d: number, a = 0) {
    const edge=Math.min(w,h,d);
    this.add(edge>.12 && Math.max(w,h,d)>.3 ? new RoundedBoxGeometry(w,h,d,1,.014) : new THREE.BoxGeometry(w,h,d),c,x,y,z,a);
  }

  shaft(c: number, x: number, y: number, z: number, top: number, bottom: number, h: number, sides = 8) {
    this.add(new THREE.CylinderGeometry(top,bottom,h,sides),c,x,y,z);
  }

  bar(c: number, a: Point, b: Point, r: number, end = r) {
    const start = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(start);
    const mid = start.addScaledVector(dir,.5);
    const g = new THREE.CylinderGeometry(end,r,dir.length(),6);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()));
    this.add(g,c,mid.x,mid.y,mid.z);
  }

  /** Appends another kit scaled by s and moved by (x,y,z); a uniform scale keeps its normals valid. */
  place(o: Stonework, s: number, x: number, y: number, z: number) {
    for (let i=0;i<o.positions.length;i+=3) this.positions.push(o.positions[i]!*s+x,o.positions[i+1]!*s+y,o.positions[i+2]!*s+z);
    this.normals.push(...o.normals); this.uv.push(...o.uv); this.colors.push(...o.colors);
  }

  ring(c: number, x: number, y: number, z: number, r: number, t: number, arc = Math.PI*2) {
    this.add(new THREE.TorusGeometry(r,t,5,20,arc),c,x,y,z);
  }

  bake(mat: THREE.Material, pieces: Piece[], area: string, side?: number) {
    if (!this.positions.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals,3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    const mesh = new THREE.Mesh(g,mat);
    mesh.castShadow = mesh.receiveShadow = !(mat instanceof THREE.MeshBasicMaterial);
    if (side !== undefined) mesh.userData['side'] = side;
    pieces.push({mesh,area});
    return mesh;
  }
}

// Roots of the hollow tree break through the sanctum's wall footings and creep along the cell margin.
// Kept under the cutaway height (0.32) and out of the cell centre so the grid still reads.
function roots(a: Stonework, glow: Stonework, map: GameMap, x: number, y: number) {
  for (const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]] as const) {
    if (!map.inBounds(x+dx,y+dy) || map.char(x+dx,y+dy)!=='#' || (x*13+y*29+dx*5+dy*7+70)%7>2) continue;
    const n=new THREE.Vector3(-dx,0,-dy), t=new THREE.Vector3(dy,0,dx);
    const foot=new THREE.Vector3(x+.5+.5*dx,0,y+.5+.5*dy);
    const at=(across: number, out: number, up: number): Point =>
      foot.clone().addScaledVector(t,across).addScaledVector(n,out).setY(up).toArray() as Point;
    const lean=((x+y)%2?1:-1)*.07;
    // pale, dead bark: dark roots vanish against the violet slate
    const bark=0xb2a59a;
    a.add(new THREE.DodecahedronGeometry(.085).scale(1.7,.8,1.05),bark,...at(lean,.06,.12));
    // A root drops down the footing, then winds over the floor margin with a gentle taper.
    const tendril=(s: number, w: number, reach: number, top: number, r0: number, phase: number, n=7) => {
      const pts: Point[] = [], radii: number[] = [];
      for (let i=0;i<n;i++) {
        const u=i/(n-1);
        pts.push(at(s*(.6+u)+w*u+.035*Math.sin(u*8+phase),.03+reach*u**1.3,.018+top*(1-u)**2.4));
        radii.push(r0*(1-u)**.8+.003);
      }
      for (let i=0;i<n-1;i++) a.bar(bark,pts[i]!,pts[i+1]!,radii[i]!,radii[i+1]!);
      return pts;
    };
    for (let k=0;k<4;k++) {
      const s=(k-1.5)*.19+lean, w=((x*7+y*3+k)%3-1)*.07, reach=.24+((x+y*5+k)%4)*.03;
      const pts=tendril(s,w,reach,.27-k%2*.07,.045,k*2.1+x);
      if (k===1 || k===2) { // a side shoot from the middle of the root
        const [bx,,bz]=pts[3]!, side=k===1?-1:1;
        a.bar(bark,pts[3]!,[bx+t.x*.09*side+n.x*.05,.02,bz+t.z*.09*side+n.z*.05],.016,.004);
      }
      if (k%2) glow.add(new THREE.OctahedronGeometry(.022).scale(1,.7,1),0xa685e5,...pts[2]!.map((v,i)=>i===1?v+.03:v) as Point);
    }
  }
}

// Work dropped mid-shift at the foot of a north wall (the side facing the table camera), z growing into the room.
// Built at the wall-foot origin and placed 1.4x so it reads at table distance; tops stay under the cutaway height.
function unfinished(kit: Stonework, glow: Stonework, x: number, wall: number, pick: number) {
  const a=new Stonework(), hot=new Stonework(), wood=0x6b4a32, steel=0x9aa0a6;
  switch (pick%3) {
    case 2: { // quench trough with a blade still glowing where it leaves the water
      a.block(iron,0,.07,.13,.64,.14,.2);
      a.block(0x1f3534,0,.13,.13,.56,.012,.14);
      for (const s of [-1,1]) a.block(brass,s*.3,.145,.13,.04,.02,.22);
      a.bar(steel,[-.2,.125,.12],[.02,.18,.145],.022,.018);
      hot.bar(0xff7a30,[.02,.18,.145],[.18,.22,.17],.018,.006);
      for (const s of [-1,1]) a.bar(iron,[.18,.22,.17+s*.012],[.34,.012,.24+s*.04],.008);
      break;
    }
    case 1: { // crucible tipped on its side, its pour cooling on the flags, ingots stacked by the wall
      a.add(new THREE.CylinderGeometry(.085,.06,.15,10,1,true).rotateZ(Math.PI/2.4),copper,-.12,.08,.15);
      a.ring(brass,-.06,.1,.15,.08,.012);
      a.add(new THREE.CircleGeometry(.15,14).scale(1.7,1,1).rotateX(-Math.PI/2),coal,.07,.004,.2);
      hot.add(new THREE.CircleGeometry(.12,14).scale(1.6,1,1).rotateX(-Math.PI/2),0xff6a20,.06,.006,.2);
      for (let i=0;i<5;i++) a.block(i%2?copper:brass,.24,.025+Math.floor(i/3)*.045,.06+(i%3)*.065,.13,.04,.055);
      break;
    }
    case 0: { // anvil with a bar still glowing on its face, the hammer dropped beside it
      a.block(iron,0,.04,.16,.22,.08,.16);
      a.block(iron,0,.12,.16,.12,.08,.1);
      a.block(iron,0,.19,.16,.32,.06,.15);
      a.add(new THREE.ConeGeometry(.06,.15,8).rotateZ(-Math.PI/2),iron,.23,.19,.16);
      hot.bar(0xff7a30,[-.13,.23,.14],[.1,.23,.19],.016,.012);
      a.bar(wood,[-.36,.018,.3],[-.14,.018,.18],.014);
      a.block(iron,-.36,.035,.3,.06,.06,.12);
    }
  }
  kit.place(a,1.4,x,0,wall);
  glow.place(hot,1.4,x,0,wall);
}

// Nested archivolts with a central keystone. The door itself remains a separate interactive prop.
function arch(a: Stonework, x: number, sill: number, r: number, stone: number, metal: number) {
  for (const sign of [-1,1]) {
    const p = x + sign*r;
    a.shaft(stone,p,sill/2,.045,.086,.099,sill);
    a.block(stone,p,.13,.045,.25,.26,.23);
    for (const h of [.28,sill-.09,sill+.04]) a.block(metal,p,h,.045,.228,.045,.21);
    a.shaft(metal,p,sill/2,.141,.02,.02,sill-.26,5);
  }
  for (let i=0; i<11; i++) {
    const angle = Math.PI*(i+.5)/11;
    a.block(i===5?metal:i%2?stone:0x9a8d81, x+r*Math.cos(angle),sill+r*Math.sin(angle),.025,
      i===5?.265:.184,2*Math.sin(Math.PI/22)*r*.91,.184,angle);
  }
  a.ring(metal,x,sill,.114,r-.082,.017,Math.PI);
  a.ring(stone,x,sill,.032,r+.094,.029,Math.PI);
}

function buttress(a: Stonework, x: number, h: number, stone: number, metal: number) {
  a.block(stone,x,h*.49,.01,.34,h,.36);
  for (const s of [-1,1]) a.shaft(stone,x+s*.128,h/2,.176,.065,.09,h);
  for (const y of [.14,h-.196,h]) {
    a.block(stone,x,y,.016,.53,.132,.52);
    a.block(metal,x,y+.08,.016,.54,.037,.53);
  }
  a.shaft(stone,x,h+.236,.04,.025,.225,.36,4);
  a.add(new THREE.OctahedronGeometry(.076),metal,x,h+.448,.04);
}

function forge(a: Stonework, hot: Stonework, x: number, span: number) {
  // Pressure feed, riveted flanges, loop chains and the furnace mouth.
  const half = span/2;
  for (const h of [.48,.84]) {
    a.bar(h===.48?patina:copper,[x-half,h,.12],[x+half,h,.12],.086);
    for(let i=0;i<span;i++) {
      const dx=x-half+i+.34;
      a.bar(iron,[dx-.035,h,.12],[dx+.035,h,.12],.117);
      a.bar(brass,[dx-.046,h,.12],[dx-.034,h,.12],.119);
    }
  }
  for (const s of [-1,1]) {
    const p=x+s*.79;
    a.shaft(iron,p,1,.04,.22,.274,2);
    a.shaft(copper,p,2.1,.04,.148,.25,.48);
    for (const y of [.19,1.52,1.89,2.36]) a.shaft(brass,p,y,.04,.27,.27,.06);
    a.bar(iron,[p,1.81,0],[p,1.81,.58],.044);
    for (let i=0;i<8;i++) {
      const link = new THREE.TorusGeometry(.065,.012,4,9).scale(.76,1.13,1).rotateY((i%2)*1.24);
      a.add(link,brass,p,1.77-i*.123,.48);
    }
  }
  a.block(iron,x,.76,.072,1.25,1.52,.38);
  a.block(copper,x,1.48,.085,1.42,.17,.42);
  a.ring(brass,x,.8,.267,.484,.068);
  hot.add(new THREE.CircleGeometry(.468,22),0xff6327,x,.8,.271);
  hot.add(new THREE.CircleGeometry(.306,22),0xffcb58,x,.8,.274);
  for (let i=-3;i<=3;i++) a.block(coal,x+i*.127,.8,.312,.046,2*Math.sqrt(.229-(i*.127)**2),.04);
}

function gear() {
  const a = new Stonework();
  a.ring(copper,0,0,0,.485,.057);
  a.ring(brass,0,0,.038,.431,.027);
  a.bar(iron,[0,0,-.17],[0,0,.09],.172);
  a.bar(brass,[0,0,.095],[0,0,.126],.109);
  for (let i=0;i<18;i++) {
    const t=i*Math.PI/9;
    a.block(i%3?copper:patina,Math.cos(t)*.555,Math.sin(t)*.555,0,.142,.094,.116,t);
    if(i%3===0) a.block(iron,Math.cos(t)*.29,Math.sin(t)*.29,0,.31,.069,.069,t);
  }
  return a;
}

function roseWindow(a: Stonework, glass: Stonework, x: number) {
  // Inset tracery with missing panes, visible against the star field.
  a.block(coal,x,1.26,-.12,2.18,2.54,.21);
  for(const s of [-1,1]) {
    const p=x+1.07*s;
    buttress(a,p,2.64,ivory,silver);
    a.bar(silver,[p,2.39,.02],[x,3.16,.02],.078);
    a.bar(ivory,[p,2.27,.02],[x,2.99,.02],.042);
    a.bar(0x424058,[p,.21,.122],[p-s*.39,.17,.65],.084,.034);
    a.bar(0x645878,[p-s*.39,.17,.65],[p-s*.67,.016,.75],.034,.009);
  }
  const y=1.784;
  for (const r of [.22,.72,.818]) a.ring(silver,x,y,.065,r,r===.818?.061:.027);
  glass.add(new THREE.CircleGeometry(.175,12),0xabf9ff,x,y,.064);
  for (let i=0;i<12;i++){
    const t=i*Math.PI/6, dx=Math.cos(t), dy=Math.sin(t);
    const pane = new THREE.OctahedronGeometry(1).scale(.231,.104,.042);
    if (i!==7 && i!==2) glass.add(pane,[0x9071f6,0xc0e5ff,0xd78ddb][i%3],x+.471*dx,y+.471*dy,.041,t);
    const edge=t+Math.PI/12;
    a.bar(silver,[x,y,.054],[x+.75*Math.cos(edge),y+.75*Math.sin(edge),.054],.017);
  }
  for (let i=-2;i<=2;i++){
    const p=x+i*.347;
    a.ring(silver,p,.61,.038,.154,.021,Math.PI);
    a.block(silver,p-.154,.33,.041,.039,.614,.062);
    if(i!==1) glass.block(i%2?0x6759bd:0x9581db,p,.391,.023,.24,.498,.021);
  }
}

function edgeDetail(a: Stonework, foam: Stonework, map: GameMap, x: number, y: number) {
  const kind=map.terrainAt(x,y).kind;
  const cx=x+.5, z=y+.5;
  if (kind==='platform') {
    for(let k=0;k<5;k++) {
      const p=z-.4+k*.2;
      a.block([0x8e573a,0x71442d,0x97633e][(x+y+k)%3],cx,.02,p,.983,.098,.189);
      for (const s of [-1,1]) a.shaft(iron,cx+s*.398,.069,p,.022,.023,.009,6);
      a.block(0x593927,cx+.046*k,.069,p+.047,.31,.002,.006);
    }
  }
  if (kind!=='floor' && kind!=='platform') return;
  for (const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]) {
    if(!map.inBounds(x+dx,y+dy)) continue;
    const neighbor=map.terrainAt(x+dx,y+dy).kind;
    if(neighbor==='wall' && map.char(x+dx,y+dy)==='#') {
      // Splayed plinth. Keeps the tactical cell centre clear.
      a.block(0x756253,cx+.464*dx,.044,z+.464*dy,dx?.072:.99,.092,dy?.072:.99);
      a.block(0x948471,cx+.478*dx,.098,z+.478*dy,dx?.05:.985,.02,dy?.05:.985);
      const n=(x*3+y*7+dx+dy+19)%5;
      for (let j=0;j<n;j++){
        const d=.026+((x*4+y*3+j)%5)*.009;
        const offset=j*.113-.297;
        a.add(new THREE.DodecahedronGeometry(d).scale(1,.66,.85),j%2?0x917d69:0x534742,
          cx+offset*dy+dx*(.402-j*.037),.019,z+offset*dx+dy*(.403-j*.044));
      }
    }
    if(neighbor==='water') {
      a.block(0x354a48,cx+dx*.49,-.062,z+dy*.49,dx?.035:.98,.119,dy?.035:.98);
      for(let j=0;j<7;j++){
        const u=(j-3)*.131, d=.544+.019*Math.cos(j+x+y);
        foam.block(j%2?0x77bbc1:0x518f92,cx+u*dy+dx*d,.005,z+u*dx+dy*d,dx?.03:.149,.006,dy?.03:.149);
        if (j%3===0) a.add(new THREE.IcosahedronGeometry(.053).scale(1,.42,1),0x526334,
          cx+u*dy+dx*.456,.002,z+u*dx+dy*.456);
      }
    }
  }
}

function funerary(a: Stonework, glow: Stonework, x: number, z: number) {
  a.shaft(basalt,x,.079,z,.124,.15,.16);
  a.shaft(copper,x,.24,z,.19,.085,.21);
  a.shaft(brass,x,.37,z,.084,.19,.087);
  a.shaft(brass,x,.429,z,.096,.097,.045);
  for(let i=0;i<3;i++){
    const p=x-.21+i*.089, h=.13+.067*(i%2);
    a.shaft(ivory,p,h/2,z+.22,.028,.034,h);
    glow.add(new THREE.OctahedronGeometry(.034).scale(.65,1.65,.65),0xffc362,p,h+.048,z+.22);
  }
}

let patinaMap: THREE.DataTexture | undefined;
function weathering() {
  if(patinaMap) return patinaMap;
  const size=256, data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const u=x/size,v=y/size;
    const sediment=fbm(u*6,v*6,6,341);
    const grain=fbm(u*72,v*72,72,537,2);
    const vein=Math.abs(fbm(u*5,v*5,5,21)-.5);
    const shade=THREE.MathUtils.clamp(105+sediment*150+grain*95-(vein<.009?42:0)-(grain<.23?56:0),42,255);
    data.set([shade,shade,shade,255],4*(x+y*size));
  }
  const map=new THREE.DataTexture(data,size,size);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return patinaMap=map;
}

export function buildEnvironment(map: GameMap, pieces: Piece[], detailed=true) {
  const foundry = map.def.id==='drowned_forges', shrine = map.def.id==='hollow_sanctum';
  // vertex tints are authored bright; the shade sinks them into the textured masonry's value range
  const shade = foundry ? .7 : shrine ? .5 : .32;
  const grain=weathering();
  const solid = new THREE.MeshStandardMaterial({vertexColors:true,map:grain,bumpMap:detailed?grain:null,bumpScale:.007,roughness:.89,roughnessMap:grain,metalness:.1,color:new THREE.Color(shade,shade*.97,shade*.93)});
  const light = new THREE.MeshBasicMaterial({vertexColors:true});
  const updates: Animation[] = [];
  const stone=foundry?iron:shrine?ivory:0xb5a089, metal=shrine?silver:brass;
  let work=0; // cycles the forges' interrupted-work vignettes so neighbours differ
  for (const {id,rect:{x0,y0,x1,y1}} of map.def.areas) {
    const ground=new Stonework(), water=new Stonework(), glow=new Stonework();
    for(let x=x0;x<=x1;x++) for(let y=y0;y<=y1;y++) edgeDetail(ground,water,map,x,y);
    if (shrine) for(let x=x0;x<=x1;x++) for(let y=y0;y<=y1;y++) if(map.terrainAt(x,y).kind==='floor') roots(ground,glow,map,x,y);
    const foam=water.bake(light,pieces,id);
    if (foam) updates.push((t,h)=>foam.position.y=h+.002*Math.sin(t*2.7));

    // Fit architecture only to continuous runs of real masonry. Never cover exits or switches.
    const north = new Stonework(), lit = new Stonework();
    const length = x1-x0+1, center=(x0+x1+1)/2;
    const spans: {start:number; end:number}[]=[];
    for (let i=x0; i<=x1 && y0>0; i++) {
      if (map.char(i,y0-1)!=='#') continue;
      const start=i;
      while(i<x1 && map.char(i+1,y0-1)==='#') i++;
      spans.push({start,end:i});
    }
    for (const {start,end} of spans) {
      if (hasNorthSetPiece(map.def.id,id,start,end)) continue; // a Blender section (set-pieces.ts) dresses this wall
      const span=end-start+1, x=(start+end+1)/2;
      if (span>=3 && foundry) {
        forge(north,lit,x,span);
        const wheel=gear().bake(solid,pieces,id,0)!;
        wheel.position.set(x+1.168,.713,y0+.362);
        updates.push(t=>wheel.rotation.z=t*.31);
      } else if (span>=3 && shrine) {
        roseWindow(north,lit,x);
        const gems=new Stonework();
        for(const s of [-1,1]) gems.add(new THREE.OctahedronGeometry(.177).scale(.73,1.81,.73),0xb991f8,1.53*s,0,0);
        const crystal=gems.bake(light,pieces,id,0)!;
        crystal.position.set(x,1.53,y0+.183);
        updates.push(t=>crystal.position.y=1.53+.086*Math.sin(1.7*t));
      } else if(span>=2){
        north.block(0x605349,x,.826,-.193,span-.071,1.65,.352);
        for(let bay=start;bay<=end;bay++) {
          north.block(stone,bay+.5,1.703,-.192,.994,.13,.424);
          for(let j=0;j<4;j++) north.block(stone,bay+.125+j*.25,1.605,.039,.096,.086,.102);
          for(let course=0;course<6;course++) {
            const offset=course%2?.28:.5;
            for(const [a,b] of [[.01,offset],[offset+.009,.99]]) {
              north.block(0x65594e,bay+(a+b)/2,.136+course*.262,-.031,b-a,.254,.077);
            }
          }
        }
        north.block(metal,x,1.614,-.038,span,.039,.179);
        for(let i=start;i<=end;i++){
          const p=i+.5;
          arch(north,p,1.068,.392,stone,metal);
          north.add(new THREE.OctahedronGeometry(.077).scale(.85,1.35,.61),brass,p,1.479,.145);
        }
        buttress(north,start+.091,1.81,stone,metal);
        buttress(north,end+.909,1.81,stone,metal);
      }
    }
    if (foundry && y0>0) {
      // Interrupted work on the free stretches of the north footing: clear of doors, furnaces, their gears and the corner ember channels.
      const furnaces=spans.filter(s=>s.end-s.start>=2).map(s=>(s.start+s.end+1)/2);
      for (let x=x0+1;x<x1;x++) {
        const cx=x+.5;
        if (map.char(x,y0-1)!=='#' || map.char(x,y0)!=='.') continue;
        if (furnaces.some(f=>cx>f-1.25 && cx<f+1.9)) continue;
        unfinished(ground,glow,cx,y0,work++);
      }
    }
    if (id===map.def.startArea || id===map.def.bossArea || id===map.def.keyArea) {
      for(let i=x0+1; i<x1; i++){
        if (!'DG'.includes(map.char(i,y0-1))) continue;
        arch(north,i+.5,1.39,.626,stone,metal);
        north.add(new THREE.OctahedronGeometry(.135).scale(.78,1.5,.51),metal,i+.5,2.034,.103);
      }
    }
    for(const kit of [north.bake(solid,pieces,id,0),lit.bake(light,pieces,id,0)]) if(kit) kit.position.z=y0;

    // Wing piers and wall lamps frame the procession without crowding the aisle.
    for(const sign of [-1,1]) {
      const side=sign===1?Math.PI/2:-Math.PI/2;
      const wing=new Stonework();
      const wall=sign===1?x0-1:x1+1;
      if (wall<0 || wall>=map.width) continue;
      for(let j=y0+1;j<=y1;j+=3) {
        if(map.char(wall,j)!=='#') continue;
        const p=-(j+.001)*sign;
        buttress(wing,p,1.43,stone,metal);
        if(j+1<=y1 && map.char(wall,j+1)==='#'){
          wing.block(stone,p-.5*sign,1.093,.028,1,.093,.132);
          wing.block(metal,p-.5*sign,1.154,.035,1,.032,.141);
        }
      }
      const mesh=wing.bake(solid,pieces,id,side);
      if(mesh){mesh.rotation.y=side;mesh.position.x=sign===1?x0:x1+1;}
    }

    if (id==='hall' || id==='entrance' || id==='throne'){
      for(const x of [x0+.38,x1+.62]) {
        const y=id==='entrance'?y0+1:y1-1;
        if(map.char(Math.floor(x),y)==='.') funerary(ground,glow,x,y+.32);
      }
    }
    if (id==='ritual' || id==='choir'){
      for(let i=0;i<16;i++){
        const t=i*Math.PI/8;
        const x=center+2.18*Math.cos(t),z=(y0+y1+1)/2+2.18*Math.sin(t);
        if(map.inBounds(Math.floor(x),Math.floor(z)) && map.char(Math.floor(x),Math.floor(z))==='.')
          glow.add(new THREE.OctahedronGeometry(.05).scale(1,.2,1),0x75b1e6,x,.013,z);
      }
    }
    if(foundry && length>3){
      for(const side of [-1,1]){
        const x=side<0?x0+.14:x1+.86;
        // Drainage channel: full-length segments join into one sunken run of dark turquoise water between rusted lips.
        for(let y=y0;y<=y1;y++){
          if(map.char(Math.floor(x),y)!=='.') continue;
          ground.block(iron,x,.006,y+.5,.2,.012,1);
          for(const s of [-1,1]) ground.block(0x904d32,x+s*.088,.026,y+.5,.026,.028,1);
          glow.block(0x1f6f74,x,.016,y+.5,.15,.004,1);
        }
      }
    }
    ground.bake(solid,pieces,id);
    glow.bake(light,pieces,id);
  }
  return {
    update(t:number,waterY:number) { for(const f of updates) f(t,waterY); },
    dispose() { solid.dispose(); light.dispose(); },
  };
}
