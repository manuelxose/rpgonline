import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HERO_ROSTER, startingLoadout, type Unit } from '@aoth/game-core';

export type Loadout = Pick<Unit, 'equipment' | 'inventory'>;
const brass = 0xc98d44, gilt = 0xffde87, steel = 0xb8c9dd, leather = 0x683728, black = 0x281a1c;
type Point = [number,number,number];
const origin: Point = [0,0,0];

// Each GLB primitive combines body and weapons by material. Keep the vertex
// buffers and animated joints intact, switching only the visible triangles.
const RIGHT = 1, LEFT = 2;
const variants = new WeakMap<THREE.BufferGeometry,Map<number,THREE.BufferGeometry>>();
function visibleGeometry(source:THREE.BufferGeometry, skeleton:THREE.Skeleton, hidden:number) {
  const index = source.index, joints = source.getAttribute('skinIndex');
  if (!hidden || !index || !joints) return source;
  let choices = variants.get(source);
  if (!choices) variants.set(source,choices=new Map());
  const cached = choices.get(hidden);
  if (cached) return cached;
  const excluded = skeleton.bones.map(bone=>{
    for (let node:THREE.Object3D|null=bone;node;node=node.parent) {
      if (node.name==='WeaponR') return !!(hidden & RIGHT);
      if (node.name==='WeaponL') return !!(hidden & LEFT);
    }
    return false;
  });
  const keep:number[]=[];
  for (let i=0;i<index.count;i+=3) {
    const a=index.getX(i), b=index.getX(i+1), c=index.getX(i+2);
    if (excluded[joints.getX(a)] || excluded[joints.getX(b)] || excluded[joints.getX(c)]) continue;
    keep.push(a,b,c);
  }
  const geometry = keep.length===index.count ? source : new THREE.BufferGeometry();
  if (geometry!==source) {
    for (const [name,attr] of Object.entries(source.attributes)) geometry.setAttribute(name,attr);
    geometry.setIndex(keep);
    geometry.boundingBox=source.boundingBox;
    geometry.boundingSphere=source.boundingSphere;
  }
  choices.set(hidden,geometry);
  return geometry;
}

// Keep the sculptor's units and axes. Bake each accessory to one draw on its socket.
function sculpt(id: string) {
  const pieces: THREE.BufferGeometry[] = [];
  function part(g: THREE.BufferGeometry, color: number, at: Point = origin, rotation: Point = origin) {
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)));
    g.translate(...at);
    const p = g.getAttribute('position'), rgb = new THREE.Color(color);
    const paint = new THREE.Float32BufferAttribute(new Float32Array(p.count*3),3);
    for (let i=0;i<p.count;i++) {
      const grain = .93 + .07*Math.sin(p.getX(i)*7+p.getY(i)*3+p.getZ(i));
      paint.setXYZ(i,rgb.r*grain,rgb.g*grain,rgb.b*grain);
    }
    g.setAttribute('color',paint);
    if (!g.index) g.setIndex(Array.from({length:p.count},(_,i)=>i));
    g.clearGroups();
    pieces.push(g);
  }
  function hoop(r:number,wire:number,z:number,color:number) {
    part(new THREE.TorusGeometry(r,wire,8,36),color,[0,0,z]);
  }
  function cord(points:Point[], r:number, color:number) {
    const path = new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    part(new THREE.TubeGeometry(path,points.length*5,r,8),color);
  }
  function gem(radius:number, at:Point, color:number) {
    part(new THREE.OctahedronGeometry(radius).scale(.76,1,.46),color,at);
  }
  if (id==='reinforced_shield') {
    part(new THREE.SphereGeometry(162,32,14).scale(1,1,.23),0x293d55);
    hoop(154,12,4,brass); hoop(139,3,18,gilt); hoop(57,7,36,brass);
    part(new THREE.SphereGeometry(45,16,10).scale(1,1,.45),steel,[0,0,37]);
    for (let i=0;i<16;i++) {
      const a=i*Math.PI/8;
      part(new THREE.SphereGeometry(6,8,6),gilt,[154*Math.sin(a),154*Math.cos(a),15]);
      if (!(i%2)) part(new THREE.OctahedronGeometry(35).scale(.27,1,.16),brass,[95*Math.sin(a),95*Math.cos(a),30],[0,0,-a]);
    }
  } else if (id==='iron_sword') {
    part(new THREE.CylinderGeometry(25,41,376,4).scale(1,1,.38),steel,[0,-188,0]);
    part(new THREE.CylinderGeometry(25,1,86,4).scale(1,1,.38),0xe2edff,[0,-419,0]);
    for (const side of [-1,1]) {
      cord([[0,-22,side*16],[0,-185,side*13],[0,-340,side*10]],3,0x405166);
      cord([[side*40,-11,0],[side*31,-215,0],[side*25,-369,0]],2,0xf4f8ff);
    }
    part(new THREE.CylinderGeometry(13,13,105,14),black,[0,60,0]);
    for (let i=0;i<8;i++) part(new THREE.TorusGeometry(13,2,5,14),brass,[0,18+12*i,0],[1.45,0,0]);
    cord([[-83,-12,0],[-45,11,0],[0,13,0],[45,11,0],[83,-12,0]],10,steel);
    part(new THREE.SphereGeometry(21,12,8),brass,[0,119,0]);
    gem(16,[0,9,13],0xe73c24);
  } else if (id==='enchanted_bow') {
    for (const sign of [-1,1]) {
      const limb:Point[]=[[0,0,0],[24,96*sign,0],[11,195*sign,0],[-46,286*sign,0],[-38,328*sign,0]];
      cord(limb,12,0x542e1b);
      cord(limb.map(([x,y,z]):Point=>[x+9,y,z+6]),4,gilt);
      cord([[-43,308*sign,0],[-88,100*sign,0],[-88,0,0]],1.8,0xffdda2);
      gem(27,[-40,314*sign,0],0x64ffe6);
      for (let i=0;i<3;i++) part(new THREE.CylinderGeometry(16,16,9,12),brass,[14+i*4,sign*(47+i*12),0],[0,0,-sign*.27]);
    }
  } else if (id==='sacred_amulet') {
    cord([[-105,93,-75],[-71,41,-12],[0,10,0],[71,41,-12],[105,93,-75]],4,gilt);
    hoop(28,6,0,brass); hoop(20,3,2,gilt);
    gem(24,[0,0,6],0x83efff);
    gem(13,[0,-40,1],gilt);
  } else if (id==='arcane_ring') {
    hoop(16,5,0,gilt);
    gem(11,[0,17,1],0xb35aff);
  } else {
    const tint = id==='antidote' ? 0x15c693 : 0xe82c48;
    part(new THREE.SphereGeometry(32,16,10).scale(.93,1.14,.86),tint);
    part(new THREE.CylinderGeometry(13,18,24,12),tint,[0,34,0]);
    part(new THREE.CylinderGeometry(12,10,14,9),leather,[0,53,0]);
    for (const y of [26,43]) part(new THREE.CylinderGeometry(19,19,6,14),gilt,[0,y,0]);
    part(new THREE.CylinderGeometry(31,31,11,16).scale(1,1,.92),leather);
    gem(10,[0,0,29],brass);
    part(new THREE.SphereGeometry(4,8,6).scale(1,2,1),0xffeded,[-13,15,21]);
  }
  const geometry = mergeGeometries(pieces);
  pieces.forEach(g=>g.dispose());
  return geometry;
}

export class CarriedGear {
  private key = '';
  private accessories: THREE.Mesh[] = [];
  private finish = new THREE.MeshStandardMaterial({vertexColors:true,metalness:.43,roughness:.36});
  private readonly original: Loadout['equipment'];
  private readonly skins = new Map<THREE.SkinnedMesh,THREE.BufferGeometry>();
  private readonly scale:number;
  constructor(private root: THREE.Object3D, private kind:string, classic=false) {
    const hero=HERO_ROSTER.find(id=>id===kind);
    this.original=hero ? startingLoadout(hero).equipment : {};
    this.scale=classic ? .00084 : (root.getObjectByName('Chest')?.position.y || .1474) / 110;
    if (hero) root.traverse(obj=>{
      if (obj instanceof THREE.SkinnedMesh) this.skins.set(obj,obj.geometry);
    });
  }

  private showClassPieces(weapon?:string,offhand?:string) {
    const right = weapon===this.original.weapon;
    // Sylra holds the bow on the left and the arrow on the right.
    const left = this.kind==='sylra' ? right : offhand===this.original.offhand;
    const hidden=(right ? 0 : RIGHT) | (left ? 0 : LEFT);
    for (const [skin,source] of this.skins) {
      skin.geometry=visibleGeometry(source,skin.skeleton,hidden);
    }
    if (!this.skins.size) {
      const main=this.root.getObjectByName('class-weapon');
      const secondary=this.root.getObjectByName('class-offhand');
      if (main) main.visible=right;
      if (secondary) secondary.visible=left;
    }
  }

  update({equipment,inventory}: Loadout) {
    const {weapon,offhand,trinket} = equipment;
    const potions = ['healing_potion','antidote'].filter(id=>inventory.includes(id));
    const key = [weapon,offhand,trinket,...potions].join('/');
    if (this.key===key) return;
    this.key = key;
    this.clear();
    this.showClassPieces(weapon,offhand);
    const scale = this.scale;
    const mount = (id:string,socket:string,position:Point,rotation:Point) => {
      const bone = this.root.getObjectByName(socket);
      if (!bone) return;
      const mesh = new THREE.Mesh(sculpt(id),this.finish);
      mesh.name='gear:'+id;
      mesh.userData['unitId']=this.root.userData['unitId'];
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.position.set(...position).multiplyScalar(scale);
      mesh.rotation.set(...rotation);
      mesh.scale.setScalar(scale);
      this.accessories.push(mesh);
      bone.add(mesh);
    };
    if (weapon==='iron_sword') mount(weapon,'WeaponR',[0,59,0],[.15,0,Math.PI]);
    if (weapon==='enchanted_bow') mount(weapon,offhand==='solar_relic'?'WeaponR':'WeaponL',[0,0,0],[.18,-Math.PI/2,0]);
    if (offhand==='reinforced_shield') {
      const bow = weapon==='forest_bow' || weapon==='enchanted_bow';
      if (bow) mount(offhand,'Chest',[0,-66,-227],[-.24,Math.PI,0]);
      else mount(offhand,'WeaponL',[0,0,92],[0,.32,0]);
    }
    if (trinket==='sacred_amulet') mount(trinket,'Chest',[0,18,150],[0,0,0]);
    if (trinket==='arcane_ring') mount(trinket,this.skins.size?'Finger1R':'WeaponR',[-3,-4,8],[0,-1.28,0]);
    potions.forEach((id,i)=>mount(id,'Pelvis',[i ? 96 : -96,-35,146],[.07,i ? .24 : -.24,i ? .13 : -.16]));
  }

  private clear() {
    this.accessories.forEach(m=>{m.removeFromParent();m.geometry.dispose();});
    this.accessories.length=0;
  }
  dispose() { this.clear(); this.skins.clear(); this.finish.dispose(); }
}
