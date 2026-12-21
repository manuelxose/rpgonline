import * as THREE from 'three';
import { tabletopFigure } from './stand-in';

export const SPLIG_PORTRAIT = 'assets/illustrations/splig.webp';

/** The printed counter sits in a pivoting brass bezel so the portrait reads from every seat. */
export function spligFigure(camera: THREE.Camera) {
  const root = new THREE.Group(), bezel = new THREE.Group();
  root.name = 'splig-counter';
  root.add(bezel);
  bezel.position.y = .59;
  const portrait = new THREE.TextureLoader().load(SPLIG_PORTRAIT);
  portrait.colorSpace = THREE.SRGBColorSpace;
  const paint = new THREE.MeshBasicMaterial({ map: portrait, toneMapped: false });
  const brass = new THREE.MeshStandardMaterial({ color: 0xe4ac52, metalness: .52, roughness: .37 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x41221c, metalness: .35, roughness: .65 });
  const pieces: THREE.Mesh[] = [];
  function part(parent: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, y: number, z = 0) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, y, z);
    mesh.castShadow = mat !== paint;
    parent.add(mesh);
    pieces.push(mesh);
    return mesh;
  }
  part(root, new THREE.CylinderGeometry(.33, .39, .1, 48), iron, .055);
  part(root, new THREE.TorusGeometry(.35, .018, 6, 48).rotateX(Math.PI / 2), brass, .09);
  part(root, new THREE.CylinderGeometry(.065, .11, .49, 16), iron, .34, -.15);
  part(root, new THREE.CylinderGeometry(.05, .05, .16, 16).rotateX(Math.PI / 2), brass, .59, -.09);
  part(bezel, new THREE.CylinderGeometry(.46, .46, .09, 64).rotateX(Math.PI / 2), iron, 0);
  part(bezel, new THREE.CircleGeometry(.405, 64), paint, 0, .048).name = 'splig-portrait';
  for (const radius of [.405, .455]) part(bezel, new THREE.TorusGeometry(radius, .012, 8, 64), brass, 0, .05);
  const studs = new THREE.InstancedMesh(new THREE.SphereGeometry(.014, 8, 6), brass, 16);
  const pose = new THREE.Matrix4();
  for (let i = 0; i < studs.count; i++) {
    const a = i * Math.PI * 2 / studs.count;
    studs.setMatrixAt(i, pose.makeTranslation(.43 * Math.cos(a), .43 * Math.sin(a), .046));
  }
  bezel.add(studs);
  const view = new THREE.Euler(0, 0, 0, 'YXZ');
  return tabletopFigure('splig', 1.06, {
    root,
    update() {
      view.setFromQuaternion(camera.quaternion);
      root.rotation.y = view.y - root.parent!.rotation.y;
      bezel.rotation.x = view.x;
    },
    dispose() {
      for (const mesh of pieces) mesh.geometry.dispose();
      studs.dispose();
      studs.geometry.dispose();
      for (const resource of [portrait, paint, brass, iron]) resource.dispose();
    },
  });
}
