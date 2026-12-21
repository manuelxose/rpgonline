import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVEL_HEIGHT, type GameMap } from '@aoth/game-core';
import { ashlarMaterial, stoneBox } from './sky-tower';
import { stoneAt, tileGeometry } from './stone';
import { palaceFloor } from './palace-floor';
import { mountTowerPiece, towerFurniture } from './tower-pieces';

/** The wall and ceiling share one cut per bay. Coordinates are local to the drum;
 * the upper chambers, like the pick mesh, use board coordinates. */
export function vaultedHall(map: GameMap, drum: THREE.Group, radius: number, upper: THREE.Group) {
  const crown = map.def.id === 'raven_tower_3';
  const wind = map.def.id === 'raven_tower_2';
  const level = map.def.storeyLevel! * LEVEL_HEIGHT;
  const masonry = ashlarMaterial(), trim = ashlarMaterial();
  masonry.color.setHex(0x958b82);
  trim.color.setHex(0xe4c49b);
  masonry.side = THREE.DoubleSide;
  const bays: { root: THREE.Group; angle: number }[] = [];
  const dispose: { dispose(): void }[] = [masonry, trim];
  function batch(parent: THREE.Group, parts: THREE.BufferGeometry[], material: THREE.Material) {
    if (!parts.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(parts)!, material);
    mesh.raycast = () => {};
    mesh.receiveShadow = true;
    parent.add(mesh);
    parts.forEach(g => g.dispose());
  }
  {
    const glass = new THREE.TextureLoader().load('/assets/textures/tower/raven-glass.webp');
    glass.colorSpace = THREE.SRGBColorSpace;
    const panes = new THREE.MeshBasicMaterial({ map: glass, color: 0xc5deff, side: THREE.DoubleSide });
    const dark = new THREE.MeshBasicMaterial({ color: 0x100f16, vertexColors: true, transparent: true, depthWrite: false });
    dispose.push(glass, panes, dark);
    // The guardroom is entirely inside stone. The western breach in the belfry
    // still overlooks the valley and lower tiers of the tower.
    const shade = new THREE.RingGeometry(0, 90, 96, 12);
    const points = shade.getAttribute('position');
    const rgba = new THREE.BufferAttribute(new Float32Array(points.count * 4), 4);
    for (let k = 0; k < points.count; k++) {
      const x = points.getX(k), y = points.getY(k);
      const r = Math.hypot(x, y);
      const facing = (wind ? -x : y) / Math.max(r, .01);
      const opening = crown ? THREE.MathUtils.smoothstep(facing, -.18, .64)
        : wind ? THREE.MathUtils.smoothstep(facing, .49, .96) : 0;
      const fade = THREE.MathUtils.smoothstep(r, 10, 32);
      rgba.setXYZW(k, 1, 1, 1, 1 - opening * (1 - fade * .93));
    }
    shade.setAttribute('color', rgba);
    const voidFloor = new THREE.Mesh(shade, dark);
    voidFloor.rotation.x = -Math.PI / 2;
    voidFloor.position.y = -.12;
    voidFloor.raycast = () => {};
    drum.add(voidFloor);
    const pitch = Math.PI / 8, span = 2 * radius * Math.tan(pitch / 2);
    const spring = level + 3.65, sill = level - 1.65;
    for (let i = 0; i < 16; i++) {
      if ((wind && i >= 11 && i <= 13) || (crown && i >= 4 && i <= 12)) continue;
      const a = i * pitch, root = new THREE.Group();
      root.position.set(radius * Math.sin(a), 0, radius * Math.cos(a));
      root.rotation.y = a + Math.PI;
      bays.push({ root, angle: a });
      drum.add(root);
      const shell: THREE.BufferGeometry[] = [], ribs: THREE.BufferGeometry[] = [];
      const box = (arr: THREE.BufferGeometry[], w: number, h: number, d: number, x: number, y: number, z: number) =>
        arr.push(stoneBox(w, h, d).translate(x, y, z));
      box(shell, span + .32, spring + 2.2, 1, 0, spring / 2 + .1, -.4);
      // The near cut shows the thickness of the wall up to the selected storey.
      const base = stoneBox(span + .18, level + .25, .6)
        .translate(0, (level + .25) / 2, radius + .08).rotateY(a)
        .translate(map.width / 2, 0, map.height / 2);
      batch(upper, [base], masonry);
      for (const y of [sill - .24, spring - .22, spring + .12]) {
        box(ribs, span + .12, .15, .41, 0, y, .21);
      }
      const pier = span / 2;
      box(shell, .78, spring, .7, pier, spring / 2, .28);
      for (const x of [pier - .24, pier, pier + .24]) {
        ribs.push(new THREE.CylinderGeometry(.13, .17, spring, 8).translate(x, spring / 2, .68));
      }
      for (const y of [level - .18, spring - .15, spring + .13]) {
        box(ribs, 1.03, .23, .95, pier, y, .42);
      }
      if (wind || i !== 12) {
        const w = span * .265, h = 3.18;
        // A pointed lancet with a leaded centre mullion and a double archivolt.
        const outline = new THREE.Shape();
        outline.moveTo(-w, 0); outline.lineTo(-w, h);
        outline.quadraticCurveTo(-w, h + .72, 0, h + 1.33);
        outline.quadraticCurveTo(w, h + .72, w, h);
        outline.lineTo(w, 0); outline.closePath();
        const panel = new THREE.ShapeGeometry(outline);
        const uv = panel.getAttribute('uv');
        for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) / (2 * w) + .5, uv.getY(j) / (h + 1.33));
        const light = new THREE.Mesh(panel, panes);
        light.position.set(0, sill, .14);
        light.raycast = () => {};
        root.add(light);
        box(ribs, 2 * w + .6, .18, .62, 0, sill, .26);
        box(shell, .077, h + .95, .15, 0, sill + (h + .95) / 2, .23);
        for (const sign of [-1, 1]) for (const band of [0, .18]) {
          const x = (w + band) * sign;
          box(ribs, .14, h, .25, x, sill + h / 2, .26);
          const arch = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, sill + h, .28),
            new THREE.Vector3(x, sill + h + .72, .28), new THREE.Vector3(0, sill + h + 1.33 + band, .28));
          ribs.push(new THREE.TubeGeometry(arch, 10, .088, 6, false));
        }
      }
      // Curved masonry webs spring from the capitals. The inner edge is the cut
      // through the vault, leaving the tactical centre open to the camera.
      const surface = (u: number, t: number) => {
        const arc = t * 1.51, z = 3.8 * (1 - Math.cos(arc));
        return new THREE.Vector3(u * (span + .09) * (1 - z / radius),
          spring + 2.9 * Math.sin(arc) + .85 * Math.cos(u * Math.PI) * t, z + .11);
      };
      const web = new THREE.PlaneGeometry(1, 1, 8, 10);
      const pos = web.getAttribute('position');
      for (let k = 0; k < pos.count; k++) {
        const v = surface(pos.getX(k), pos.getY(k) + .5);
        pos.setXYZ(k, v.x, v.y, v.z);
      }
      web.computeVertexNormals();
      shell.push(web);
      for (const tip of [-.5, 0, .5]) {
        const curve = new THREE.CatmullRomCurve3(Array.from({ length: 11 }, (_, j) => {
          const t = j / 10, v = surface(.5 + (tip - .5) * t, t);
          v.z += .51 * (1 - t); v.y -= .12;
          return v;
        }));
        ribs.push(new THREE.TubeGeometry(curve, 14, tip === .5 ? .21 : .145, 8, false));
      }
      batch(root, shell, masonry);
      batch(root, ribs, trim);
    }
  }

  const plan = map.def.deck!;
  const floorCells: [number, number][] = [];
  const partitions: THREE.BufferGeometry[] = [], caps: THREE.BufferGeometry[] = [];
  const lanterns: THREE.BufferGeometry[] = [];
  const flame = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.12, .23) });
  dispose.push(flame);
  const wall = (x: number, y: number) => plan[y]?.[x] === '#';
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (wall(x, y)) {
      const along = wall(x + 1, y) || wall(x - 1, y);
      const across = wall(x, y + 1) || wall(x, y - 1);
      const w = along ? 1 : .68, d = across ? 1 : .68;
      partitions.push(stoneBox(1, .34, 1).translate(x + .5, level - .17, y + .5));
      partitions.push(stoneBox(w, 1.53, d).translate(x + .5, level + .765, y + .5));
      caps.push(stoneBox(w + .07, .16, d + .07).translate(x + .5, level + 1.55, y + .5));
      caps.push(stoneBox(w + .12, .23, d + .12).translate(x + .5, level + .11, y + .5));
      if ((x + 2 * y) % 5 === 1) {
        caps.push(new THREE.CylinderGeometry(.28, .18, .28, 8).translate(x + .5, level + 1.77, y + .5));
        lanterns.push(new THREE.SphereGeometry(.163, 8, 6).scale(1, 1.42, 1).translate(x + .5, level + 1.98, y + .5));
      }
    } else if (map.hasDeck(x, y) || map.storeySolid(x, y)) {
      floorCells.push([x, y]);
      for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
        if (!wall(x + dx, y + dy) || !wall(x - dx, y - dy)) continue;
        const arc = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(x + .5 - dx * .73, level + 1.45, y + .5 - dy * .73),
          new THREE.Vector3(x + .5, level + 2.85, y + .5),
          new THREE.Vector3(x + .5 + dx * .73, level + 1.45, y + .5 + dy * .73));
        caps.push(new THREE.TubeGeometry(arc, 12, .15, 8, false));
      }
    }
  }
  batch(upper, partitions, masonry);
  batch(upper, caps, trim);
  batch(upper, lanterns, flame);
  const tiles = new THREE.InstancedMesh(tileGeometry(floorCells.length), palaceFloor(), floorCells.length);
  tiles.receiveShadow = true;
  const pose = new THREE.Matrix4();
  floorCells.forEach(([x, y], i) => {
    const { column, row, turn } = stoneAt(x, y);
    tiles.geometry.getAttribute('slab').setXY(i, column, 3 - row);
    tiles.setMatrixAt(i, pose.makeRotationY(turn * Math.PI / 2).setPosition(x + .5, level - .09, y + .5));
    const cx = Math.floor(map.width / 2), cy = Math.floor(map.height / 2);
    const edge = wall(x - 1, y) || wall(x + 1, y) || wall(x, y - 1) || wall(x, y + 1);
    // The rot stains the flagstones around every root.
    const rot = [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => plan[y + dy]?.[x + dx] === 'P'));
    const tone = rot ? 0x4f3f52 : edge ? 0x6a6859 : Math.abs(x - cx) < 3 ? 0xd3c6aa : y < cy ? 0x9db3c7 : 0xb3a38a;
    tiles.setColorAt(i, new THREE.Color(tone));
  });
  upper.add(tiles);
  dispose.push(tiles, tiles.material);
  for (const { x, z, piece } of towerFurniture(map)) {
    const holder = new THREE.Group();
    holder.position.set(x, level, z);
    upper.add(holder);
    dispose.push({ dispose: mountTowerPiece(holder, null, piece) });
  }
  return {
    cutaway(sx: number, sz: number) {
      for (const { root, angle } of bays) root.visible = sx * Math.sin(angle) + sz * Math.cos(angle) <= .1;
    },
    dispose() { dispose.forEach(item => item.dispose()); },
  };
}
