/**
 * A cloak knows how its wearer moves (its springs are solved into the clips) but not where the floor is: in a deep lunge its hem would sink into
 * the slab. Here, after the pose, what would go under is folded back and trails on the floor behind.
 */
import * as THREE from 'three';

const POINTS = 14, OVER = .012, MOST = 1.35;
const EDGES = new WeakMap<THREE.BufferGeometry, THREE.Vector3[]>(); // one figure, many copies

export class Drape {
  private hem?: THREE.Object3D; private chest?: THREE.Object3D;
  /** The lowest edge of the cloth, in the space of its bone. */
  private edge: THREE.Vector3[] = [];
  private p = new THREE.Vector3(); private o = new THREE.Vector3(); private back = new THREE.Vector3(); private axis = new THREE.Vector3();
  private q = new THREE.Quaternion(); private up = new THREE.Quaternion(); private r = new THREE.Quaternion();
  /** The mixer writes a bone only when its value changes: what it left there, and what was made of it. */
  private posed = new THREE.Quaternion(); private made = new THREE.Quaternion(NaN);

  constructor(figure: THREE.Object3D) {
    this.hem = figure.getObjectByName('Hem'); this.chest = figure.getObjectByName('Chest');
    if (this.hem && this.chest) figure.traverse((o) => {
      const m = o as THREE.SkinnedMesh, j = m.isSkinnedMesh ? m.skeleton.bones.indexOf(this.hem as THREE.Bone) : -1; if (j < 0) return;
      let ends = EDGES.get(m.geometry); if (!ends) EDGES.set(m.geometry, ends = Drape.ends(m, j)); this.edge.push(...ends);
    });
  }
  private static ends(m: THREE.SkinnedMesh, j: number): THREE.Vector3[] {
    const at: THREE.Vector3[] = [];
    const { position, skinIndex, skinWeight } = m.geometry.attributes as Record<string, THREE.BufferAttribute>;
    for (let i = 0; i < position!.count; i++) for (let k = 0; k < 4; k++) if (skinIndex!.getComponent(i, k) === j && skinWeight!.getComponent(i, k) > .5)
      at.push(new THREE.Vector3().fromBufferAttribute(position!, i).applyMatrix4(m.bindMatrix).applyMatrix4(m.skeleton.boneInverses[j]!));
    at.sort((a, b) => b.length() - a.length()); // the ends hang furthest from the joint
    const ends = at.slice(0, Math.max(POINTS, Math.ceil(at.length * .12))).sort((a, b) => a.x - b.x), every = Math.max(1, Math.floor(ends.length / POINTS));
    return ends.filter((_, i) => i % every === 0);
  }

  /** After the mixer has posed the figure. `floor`: height of the slab under it, in the world. */
  settle(floor: number) {
    const { hem, chest } = this; if (!hem || !chest || !this.edge.length) return;
    if (hem.quaternion.equals(this.made)) hem.quaternion.copy(this.posed); this.posed.copy(hem.quaternion); this.made.x = NaN;
    hem.updateWorldMatrix(true, false);
    const e = chest.matrixWorld.elements; if (e[5]! / Math.hypot(e[4]!, e[5]!, e[6]!) < .45) return; // lying down, the cloak is under the body
    this.o.setFromMatrixPosition(hem.matrixWorld); this.back.set(-e[8]!, 0, -e[10]!).normalize();
    const high = this.o.y - floor - OVER; let turn = 0;
    for (const c of this.edge) {
      const v = this.p.copy(c).applyMatrix4(hem.matrixWorld).sub(this.o); if (-v.y <= high) continue;
      const away = v.dot(this.back), far = Math.hypot(v.y, away); // turned about the joint, in the plane that goes straight back
      turn = Math.max(turn, Math.acos(Math.max(-1, Math.min(1, Math.max(0, high) / far))) - Math.atan2(away, -v.y));
    }
    if (turn < .004) return;
    this.axis.set(0, 1, 0).cross(this.back).negate().normalize(); // down turns toward the back
    hem.getWorldQuaternion(this.q); hem.parent!.getWorldQuaternion(this.up);
    hem.quaternion.copy(this.up.invert().multiply(this.r.setFromAxisAngle(this.axis, Math.min(MOST, turn))).multiply(this.q)); this.made.copy(hem.quaternion);
  }
}
