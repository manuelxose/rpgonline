import * as THREE from 'three';
import { edgeKey, outerEdges, type ContourEdge, type GameMap, type UndergroundEnvironment } from '@aoth/game-core';
import { gltfLoader } from './set-pieces';

const directions = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] } as const;
const tints = { crypt: 0xe9ded2, mine: 0xc6cfd1, forge: 0xd6ac91, sanctum: 0xd3cfea };
const haze = { crypt: 0x344656, mine: 0x214348, forge: 0x482f2b, sanctum: 0x373056, none: 0x242c38 };
// Local mounting points on the trestle, tomb, vent and capital in the Blender kit.
const lamps = { mine: [.43, -.17, 3.76], crypt: [0, -1.65, 2.79], forge: [0, -.46, 2.3], sanctum: [-1, 0, 3.6] };

function shaftMist(material: THREE.Material, config: UndergroundEnvironment, furnace: boolean) {
  material.transparent = true;
  // Only the submerged tips fade. Drawing the back faces first doubles the cost of each batch.
  material.side = THREE.FrontSide;
  material.customProgramCacheKey = () => furnace ? 'furnace' : 'cliff';
  material.onBeforeCompile = shader => {
    shader.uniforms['shaftTint'] = { value: new THREE.Color(haze[config.theme ?? 'none']) };
    shader.uniforms['shaftDepth'] = { value: config.abyss ?? 1 };
    shader.uniforms['shaftFog'] = { value: config.fogDensity ?? 1 };
    shader.vertexShader = 'varying float shaftY, localY;\n' + shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n shaftY = (instanceMatrix * vec4(transformed, 1.)).y; localY = transformed.y;');
    shader.fragmentShader = 'varying float shaftY, localY; uniform vec3 shaftTint; uniform float shaftDepth, shaftFog;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        ${furnace ? `
          // The vent sits just below the iron bars at the top of the quantised shaft.
          float coals = 1. - smoothstep(.005, .026, abs(localY - .961));
          outgoingLight *= vec3(.56, .34, .23);
          outgoingLight += vec3(1., .17, .013) * (coals * 1.3 + .06 * smoothstep(.55, 1., localY));
        ` : ''}
        float shaftVeil = smoothstep(0., 6. * shaftDepth, -shaftY);
        outgoingLight = mix(outgoingLight, shaftTint, clamp(shaftFog * shaftVeil * .8, 0., .95));
        diffuseColor.a *= 1.-smoothstep(2.6, 7.5, -shaftY/shaftDepth);
        #include <opaque_fragment>`);
  };
}

/** Project the editor's playable edges across the visible wall. Fill in diagonal corner
 * blocks too: these have no playable neighbour on their inward face. */
function boundary(map: GameMap, fog: Uint8Array) {
  const { width, height } = map;
  const seen = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && fog[y*width+x] > 0;
  const rows = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) =>
    seen(x, y) && map.terrainAt(x, y).kind !== 'wall' ? '.' : '#').join(''));
  const anchors = new Map<string, ContourEdge>();
  for (const edge of outerEdges(rows)) {
    const [dx, dy] = directions[edge.face];
    let { x, y } = edge;
    while (seen(x+dx, y+dy) && rows[y+dy][x+dx] === '#') { x += dx; y += dy; }
    anchors.set(edgeKey({ x, y, face: edge.face }), edge);
  }
  const edges = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (!seen(x, y)) continue;
    for (const face of Object.keys(directions) as ContourEdge['face'][]) {
      const [dx, dy] = directions[face];
      if (seen(x+dx, y+dy)) continue;
      const anchor = anchors.get(edgeKey({ x, y, face }));
      edges.push({ x, y, dx, dy, anchor, wall: rows[y][x] === '#' });
    }
  }
  return { edges, seen };
}

/** Blender modules point along +Z from the outer wall lip. All placement is visual,
 * derived from discovered cells only, and rebuilt only on discovery. */
export function buildUndergroundContour(map: GameMap, config: UndergroundEnvironment, detailed: boolean, renderer: THREE.WebGLRenderer, high: boolean) {
  const root = new THREE.Group();
  root.name = 'underground-contour';
  const contour = config.contour ?? config.theme ?? 'none';
  const midground = config.midground ?? config.theme ?? 'none';
  const overrides = new Map(config.overrides?.map(o => [edgeKey(o), o.module]));
  const models = new Map<string, THREE.Mesh>();
  const batches = new Map<string, THREE.InstancedMesh>();
  const lights = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({
    size: 1.85, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  lights.name = 'lamps';
  lights.raycast = () => {};
  lights.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float r = length(gl_PointCoord - .5);
      outgoingLight = mix(vec3(1., .26, .045), vec3(1., .95, .63), 1.-smoothstep(.04, .1, r));
      diffuseColor.a = 1.-smoothstep(.05, .12, r) + .78*exp(-r*8.);
      #include <opaque_fragment>`);
  };
  let latest: Uint8Array | undefined;
  let disposed = false;

  function clear() {
    for (const batch of batches.values()) batch.dispose();
    batches.clear();
    root.clear();
  }

  function sync(fog: Uint8Array) {
    if (disposed) return;
    latest = fog;
    if (!models.size) return;
    clear();
    const { edges, seen } = boundary(map, fog);
    const occupied: [number, number][] = [];
    const flames: number[] = [];
    const matrix = new THREE.Matrix4(), scale = new THREE.Vector3(), color = new THREE.Color();
    const override = (anchor?: ContourEdge) => anchor && overrides.get(edgeKey(anchor));
    // Reserve room for hand-placed structures before filling the larger gaps.
    edges.sort((a, b) => Number(!!override(b.anchor)) - Number(!!override(a.anchor)));
    for (const { x, y, dx, dy, anchor, wall } of edges) {
      const custom = override(anchor);
      if (custom === 'none') continue;
      const rock = custom ?? contour, structure = custom ?? midground;
      const px = x+.5+.5*dx, pz = y+.5+.5*dy, yaw = Math.atan2(dx, dy);
      // Stable per edge across camera turns, discoveries and quality switches.
      let seed = Math.imul(x+101, 73856093) ^ Math.imul(y+101, 19349663) ^ Math.imul(2*dx+dy, 83492791);
      const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      const place = (name: string, offset: number, h: number, angle: number, sx: number, sy: number, sz: number,
                     tint: number, brightness: number, lateral = 0) => {
        const model = models.get(name)!;
        let batch = batches.get(name);
        if (!batch) {
          batch = new THREE.InstancedMesh(model.geometry, model.material, edges.length*4);
          batch.name = name;
          batch.renderOrder = -10;
          batch.count = 0;
          batch.raycast = () => {};
          batch.receiveShadow = high && name !== 'cliff2';
          batches.set(name, batch);
          root.add(batch);
        }
        // Include glTF's per-node transform to undo meshopt position quantisation.
        matrix.makeRotationY(yaw+angle).scale(scale.set(sx, sy, sz))
          .setPosition(px+dx*offset+dy*lateral, h, pz+dy*offset-dx*lateral);
        batch.setMatrixAt(batch.count, matrix.multiply(model.matrixWorld));
        batch.setColorAt(batch.count++, color.setHex(tint).multiplyScalar(brightness));
      };
      const abyss = config.abyss ?? 1;
      const open = !seen(x+dx*2, y+dy*2) && !seen(x+dx*3, y+dy*3);
      const featured = !!custom || !!anchor && rand() < .28;
      if (rock !== 'none') {
        const crag = () => 'cliff' + Math.floor(rand()*2);
        const tint = tints[rock];
        const h = wall && open ? -.11 + rand()*.54*(config.wallHeight ?? 1) : -.38;
        const depth = open ? .85+rand()*1.14 : .54;
        const shade = 1.55+rand()*1.18;
        place(crag(), .1, h, rand()*.68-.34, .96+rand()*.4, (1.13+rand()*.72)*abyss, depth, tint, shade);
        if (detailed && open && rand() < .48) place('rubble', .31, h+.06, rand()*1.8, 1, 1, 1, tint, shade);
        if (open && rand() < .47) {
          place('cliff2', 1.35, -.64-rand()*1.45*abyss, rand()*3, .95+rand()*1.2, 1.63*abyss, 1.2+rand()*1.8, tint, 1.9);
        }
      }
      if (structure === 'none' || !featured || !open) continue;
      // Clearance for the widest landing, including its two neighbouring columns.
      let free = true;
      for (let i = 1; i <= 7; i++) for (let j = -1; j <= 1; j++) {
        if (seen(x+dx*i+dy*j, y+dy*i-dx*j)) free = false;
      }
      if (!free || occupied.some(([u, v]) => Math.hypot(u-px, v-pz) < 4.5)) continue;
      occupied.push([px, pz]);
      const base = -.16-rand()*.6*abyss, sx = .86+rand()*.18, sy = .9+rand()*.16, sz = 1.19+rand()*.33;
      place(structure, 0, base, 0, sx, sy, sz, 0xffffff, 2.4);
      const [u, v, w] = lamps[structure];
      flames.push(px+dy*u*sx+dx*w*sz, base+v*sy, pz-dx*u*sx+dy*w*sz);
      // Join the landing to the room on a sloping shelf, below the stairs or trestle.
      place('cliff2', w*sz*.48, base-(structure === 'mine' ? 1.25 : 2.15)*sy,
        0, 1.65, 1.6*abyss, w*sz*.83, tints[structure], 2.15);
      // The remote landing catches the end of the broken span and disappears into the shaft.
      place('cliff2', w*sz, base-(structure === 'mine' ? 1.6 : 2.9)*sy,
        rand()*.3, 1.85, 1.65*abyss, 2.1, tints[structure], 2.1);
      // Only some landings continue into the far galleries. Check the entire sightline
      // against discovered cells so a later room can replace these outcrops.
      if (occupied.length % 2 === 0) continue;
      for (let i = 7; i <= 16; i++) for (let j = -4; j <= 4; j++) {
        if (seen(x+dx*i+dy*j, y+dy*i-dx*j)) free = false;
      }
      if (!free) continue;
      const ledge = 8+rand()*3, bend = rand()*3-1.5, shelf = -(.9+rand()*1.55)*abyss;
      place('cliff2', (ledge+w*sz)*.5, shelf-1.9, 0, 2.0, 1.45*abyss,
        (ledge-w*sz)*.9, tints[structure], 2.15, bend*.5);
      place('cliff2', ledge-1.7, shelf-2.75, rand(), 2.6, 1.65*abyss, 3.2, tints[structure], 1.95, bend*.5);
      place('cliff2', ledge+2.6, shelf-2.3, rand(), 3.6, 2*abyss, 2.6, tints[structure], 1.6, bend);
      place('cliff2', ledge+4.1, shelf-.3, rand(), 3.2, 2.3*abyss, 1.75, tints[structure], 1.65, bend+2);
      place(structure, ledge-1, shelf, 0, .87, .85, 1.18, 0xffffff, 2, bend);
      flames.push(px+dy*(bend+u*.87)+dx*(ledge-1+w*1.18), shelf+v*.85,
        pz-dx*(bend+u*.87)+dy*(ledge-1+w*1.18));
    }
    if (flames.length) {
      lights.geometry.dispose();
      lights.geometry = new THREE.BufferGeometry();
      lights.geometry.setAttribute('position', new THREE.Float32BufferAttribute(flames, 3));
      root.add(lights);
    }
  }

  function release() {
    lights.geometry.dispose();
    lights.material.dispose();
    const materials = new Set<THREE.Material>();
    for (const mesh of models.values()) {
      mesh.geometry.dispose();
      materials.add(mesh.material as THREE.Material);
    }
    for (const mat of materials) {
      for (const tex of new Set(Object.values(mat))) if (tex instanceof THREE.Texture) tex.dispose();
      mat.dispose();
    }
    models.clear();
  }
  if (contour !== 'none' || midground !== 'none' || overrides.size) {
    void gltfLoader(renderer).loadAsync('/assets/models/environment/underground_contour.glb').then(({ scene }) => {
      scene.updateMatrixWorld(true);
      scene.traverse(o => {
        // Reserve variant 2 for the distant band, using its LOD1 in every preset.
        if (o instanceof THREE.Mesh && o.name.endsWith('_low') === (!high || o.name.startsWith('cliff2'))) {
          if (!detailed) o.material.normalMap = null;
          shaftMist(o.material, config, o.name.replace(/_low$/, '') === 'forge');
          models.set(o.name.replace(/_low$/, ''), o);
        }
      });
      if (disposed) release();
      else if (latest) sync(latest);
    }).catch(error => console.warn('Underground contour unavailable', error));
  }
  return { root, sync, dispose() { disposed = true; clear(); release(); root.removeFromParent(); } };
}
