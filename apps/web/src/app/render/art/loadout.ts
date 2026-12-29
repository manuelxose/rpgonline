import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROSTER, startingLoadout, type Unit } from '@aoth/game-core';
import { HELD, stanceOf } from './archetypes';
import { paintModel } from './character-paint';

export type Loadout = Pick<Unit, 'equipment' | 'inventory'>;
const brass = 0xc98d44, gilt = 0xffde87, steel = 0xb8c9dd, leather = 0x683728, black = 0x281a1c;
type Point = [number,number,number];
const origin: Point = [0,0,0];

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

const dressed = new WeakSet<THREE.Object3D>();
/** The class weapons share one painted copy of each piece for the whole session. */
export function dress(kit: THREE.Object3D) {
  if (dressed.has(kit)) return;
  dressed.add(kit);
  kit.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.MeshStandardMaterial;
    m.name = m.name.replace(/[._]?\d+$/, '');
    if (m.map) { m.metalness *= .35; m.color.setScalar(1.2); m.emissiveMap = m.map; m.emissive.setScalar(.3); } // Tripo props, lit like the figures
    else paintModel(m);
    o.castShadow = o.receiveShadow = true;
  });
}

export class CarriedGear {
  private key = '';
  private accessories: THREE.Object3D[] = [];
  private finish = new THREE.MeshStandardMaterial({vertexColors:true,metalness:.43,roughness:.36});
  private readonly original: Loadout['equipment'];
  private readonly scale:number;
  private blade: THREE.Object3D | null = null;
  private archer = false;
  /** What sticks out of the fist. */
  reach = 0;
  private nocked = false;
  private hands = { right: false, left: false };
  private string: { bow: THREE.Object3D; tips: THREE.Vector3[]; halves: THREE.Mesh[] } | null = null;

  /** `kit`: class-gear.glb for heroes on the shared rig. Without it the figure is a placeholder that carries its own class pieces. */
  constructor(private root: THREE.Object3D, kind:string, private kit?: THREE.Object3D, private belt = 0) {
    const hero=ROSTER.find(id=>id===kind);
    this.original=hero ? startingLoadout(hero).equipment : {};
    this.scale=kit ? (root.getObjectByName('Chest')?.position.y || .1474) / 110 : .00084;
    if (kit) dress(kit);
  }

  update({equipment,inventory}: Loadout) {
    const {weapon,offhand} = equipment, charms = [equipment.trinket,equipment.trinket2];
    const potions = ['healing_potion','antidote'].filter(id=>inventory.includes(id));
    const key = [weapon,offhand,...charms,...potions].join('/');
    if (this.key===key) return;
    this.key = key;
    this.clear();
    if (!this.kit) {
      const main=this.root.getObjectByName('class-weapon'), secondary=this.root.getObjectByName('class-offhand');
      if (main) main.visible=weapon===this.original.weapon;
      if (secondary) secondary.visible=offhand===this.original.offhand;
    }
    const scale = this.scale, stance = stanceOf(weapon); this.archer = !!this.kit && stance==='bow';
    const hang = (o:THREE.Object3D,id:string,socket:string) => {
      const bone = this.root.getObjectByName(socket);
      if (!bone) return null;
      if (socket==='WeaponR') this.hands.right=true; else if (socket==='WeaponL') this.hands.left=true;
      o.name='gear:'+id;
      o.traverse(m=>m.userData['unitId']=this.root.userData['unitId']);
      this.accessories.push(o);
      bone.add(o);
      return o;
    };
    const mount = (id:string,socket:string,position:Point,rotation:Point) => {
      const mesh = new THREE.Mesh(sculpt(id),this.finish);
      mesh.userData['own']=true;
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.position.set(...position).multiplyScalar(scale);
      mesh.rotation.set(...rotation);
      mesh.scale.setScalar(scale);
      return hang(mesh,id,socket);
    };
    const piece = (id:string,socket:string) => {
      const source = this.kit?.getObjectByName(HELD[id]?.piece ?? '');
      if (!source) return null;
      const copy = source.clone();
      copy.position.set(0,0,0);
      return hang(copy,id,socket);
    };
    let held:THREE.Object3D|null=null;
    if (weapon==='iron_sword') held=mount(weapon,'WeaponR',[0,59,0],[.15,0,Math.PI]);
    else if (weapon==='enchanted_bow') held=mount(weapon,'WeaponL',[0,0,0],[.18,-Math.PI/2,0]);
    else if (weapon) held=piece(weapon,stance==='bow'?'WeaponL':'WeaponR');
    if (weapon==='twin_daggers') piece(weapon,'WeaponL');
    if (this.kit && stance==='bow') {
      const arrow=this.kit.getObjectByName('arrow')?.clone();
      if (arrow) { arrow.position.set(0,0,0); hang(arrow,'arrow','Arrow'); }
      if (held && weapon!=='enchanted_bow') this.stringBow(held); // the enchanted bow is sculpted with its cord
    }
    if (held && stance!=='bow') { this.blade=held; this.reach=new THREE.Box3().setFromObject(held.clone()).max.y; if (weapon==='iron_sword') this.reach=.42; }
    if (offhand) {
      // hands busy with a bow, a second blade or a two-handed haft: the shield or relic rides on the back
      const back = this.kit ? !['guard','mace','sling','dart'].includes(stance) : stance==='bow';
      const it = offhand==='reinforced_shield'
        ? mount(offhand,back?'Chest':'WeaponL',back?[0,-66,-227]:[0,0,92],back?[-.24,Math.PI,0]:[0,.32,0]) : piece(offhand,back?'Chest':'WeaponL');
      if (it && back && offhand!=='reinforced_shield') { it.position.set(0,-.02,-.2); it.rotation.set(-.24,Math.PI,0); }
    }
    if (charms.includes('sacred_amulet')) mount('sacred_amulet','Chest',[0,18,150],[0,0,0]);
    if (charms.includes('arcane_ring')) mount('arcane_ring',this.kit?'HandR':'WeaponR',[-3,-4,8],[0,-1.28,0]);
    potions.forEach((id,i)=>mount(id,'Pelvis',this.kit ? [i ? 82 : -82,-38,this.belt/scale-14] : [i ? 96 : -96,-35,146],[.07,i ? .24 : -.24,i ? .13 : -.16]));
  }

  private stringBow(bow:THREE.Object3D) {
    const tips=[new THREE.Vector3(0,-9,0),new THREE.Vector3(0,9,0)], p=new THREE.Vector3();
    tips[0].y=9; tips[1].y=-9;
    bow.traverse(o=>{
      if (!(o instanceof THREE.Mesh)) return;
      const at=o.geometry.getAttribute('position');
      for (let i=0;i<at.count;i++) { p.fromBufferAttribute(at,i); if (p.y<tips[0].y) tips[0].copy(p); if (p.y>tips[1].y) tips[1].copy(p); }
    });
    const halves=tips.map(()=>{ const m=new THREE.Mesh(cord,cordMat); bow.add(m); return m; });
    this.string={bow,tips,halves};
  }

  /** After the skeleton moved: the bowstring runs from both tips to the nocking hand. */
  pose() {
    if (!this.archer) return;
    const nock=this.root.getObjectByName('Nock');
    if (!nock) return;
    // from the quiver to the string the arrow is in the hand and points at the bow it goes to
    const held=this.root.getObjectByName('Arrow')!.scale.x>.5, drawn=this.nocked=held && (this.nocked || Math.hypot(nock.position.x,nock.position.y)<.07); // .07: no slow frame may step over it; once caught it goes wherever the hand takes it
    if (held) nock.quaternion.setFromUnitVectors(ahead,dir.copy(nock.position).negate().normalize()); else nock.quaternion.identity();
    if (!this.string) return;
    const {tips,halves}=this.string;
    const at=drawn ? nock.position : mid.copy(tips[0]).add(tips[1]).multiplyScalar(.5);
    halves.forEach((h,i)=>{
      dir.copy(at).sub(tips[i]);
      h.position.copy(tips[i]).addScaledVector(dir,.5);
      h.scale.set(1,dir.length(),1);
      h.quaternion.setFromUnitVectors(up,dir.normalize());
    });
  }

  /** What each hand has hold of. */
  get held() { return { right: this.hands.right, left: this.hands.left, nocked: this.nocked }; }

  /** World ends of the striking part of the weapon, for its trail. */
  edge(a:THREE.Vector3,b:THREE.Vector3) {
    if (!this.blade?.parent) return false;
    const grip=this.blade.parent;
    grip.updateWorldMatrix(true,false);
    grip.localToWorld(a.set(0,this.reach*.62,0)); grip.localToWorld(b.set(0,this.reach,0));
    return true;
  }

  private clear() {
    this.accessories.forEach(m=>{m.removeFromParent();if (m.userData['own'] && m instanceof THREE.Mesh) m.geometry.dispose();});
    this.accessories.length=0; this.hands={right:false,left:false};
    this.blade=null; this.string=null;
  }
  dispose() { this.clear(); this.finish.dispose(); }
}
const up=new THREE.Vector3(0,1,0), dir=new THREE.Vector3(), mid=new THREE.Vector3(), ahead=new THREE.Vector3(0,0,1);
const cord=new THREE.CylinderGeometry(.0028,.0028,1,4), cordMat=new THREE.MeshStandardMaterial({color:0xe8dcc0,roughness:.8});
