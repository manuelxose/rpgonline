/**
 * What the board ends on, read from the map alone: where water reaches the end of the board — its outer rim, or the open
 * air (`void`) between floating islets — it cannot stop against trees: it falls. From every edge cell we look inward
 * past the rim's own vegetation (up to SPILL cells of tree or thicket): if water lies there, the board ends in water. That
 * vegetation is drawn as the water running on to the edge (`spill`), a streaked sheet pours over the edge, and the trees and
 * thickets on its banks give way to rocks, so it falls between rocks (or alone where its banks are bare). Presentation only:
 * the cells keep their terrain for the rules. The edge a river comes in from above is left to waterfall.ts.
 */
import * as THREE from 'three';
import type { GameMap } from '@aoth/game-core';

type Side = 'N' | 'S' | 'E' | 'W';
type Cell = { x: number; y: number };
/** A run of edge cells ending in water: `cells` are the outermost ones (the lip), `spill` the rim vegetation drawn as water, `top` the water's level. */
export interface Outflow { side: Side; dx: number; dy: number; cells: Cell[]; spill: Cell[]; top: number }
export interface WaterEnds { flows: Outflow[]; spill: Set<number>; banks: Set<number> }

const WET = new Set(['water', 'deep']), RIM = new Set(['tree', 'thicket']);
/** How many rim cells (trees, thickets) may stand between water and the end of the board. */
const SPILL = 2;
const SIDES: [Side, number, number][] = [['N', 0, -1], ['S', 0, 1], ['W', -1, 0], ['E', 1, 0]];
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Runs of edge cells (off the board or open air beyond them) that end in water; `skip` leaves out one outer edge (a river's source). */
export function findOutflows(map: GameMap, skip?: 'N' | 'S' | null): Outflow[] {
  const ends = (x: number, y: number) => !map.inBounds(x, y) || map.terrainAt(x, y).kind === 'void';
  const kind = (c: Cell) => map.terrainAt(c.x, c.y).kind;
  const out: Outflow[] = [];
  for (const [side, dx, dy] of SIDES) {
    let run: Outflow | null = null;
    // walk along the edge direction so neighbouring cells of one run come in order
    const cells: Cell[] = [];
    if (dy) { for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) cells.push({ x, y }); }
    else { for (let x = 0; x < map.width; x++) for (let y = 0; y < map.height; y++) cells.push({ x, y }); }
    for (const c of cells) {
      let water: Cell | null = null;
      const spill: Cell[] = [];
      if (kind(c) !== 'void' && ends(c.x + dx, c.y + dy) && !(side === skip && !map.inBounds(c.x + dx, c.y + dy)))
        for (let k = 0; k <= SPILL; k++) {
          const p = { x: c.x - dx * k, y: c.y - dy * k };
          if (!map.inBounds(p.x, p.y)) break;
          if (WET.has(kind(p))) { water = p; break; }
          if (!RIM.has(kind(p))) break;
          spill.push(p);
        }
      const last = run?.cells.at(-1);
      const next = !!last && (dy ? last.y === c.y && last.x === c.x - 1 : last.x === c.x && last.y === c.y - 1);
      if (!water) { run = null; continue; }
      const top = map.groundY(water.x, water.y) - 0.05;
      if (run && next) { run.cells.push(c); run.spill.push(...spill); run.top = Math.max(run.top, top); }
      else { run = { side, dx, dy, cells: [c], spill, top }; out.push(run); }
    }
  }
  return out;
}

/** Tree and thicket cells beside an outflow and its spill (as y * width + x): they grow rocks instead, so the water falls between rocks. */
export function outflowBanks(map: GameMap, flows = findOutflows(map)): Set<number> {
  const banks = new Set<number>(), spilt = new Set(flows.flatMap((f) => f.spill.map((c) => c.y * map.width + c.x)));
  for (const f of flows) for (const c of [...f.cells, ...f.spill]) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = c.x + dx, y = c.y + dy, i = y * map.width + x;
    if (map.inBounds(x, y) && RIM.has(map.terrainAt(x, y).kind) && !spilt.has(i)) banks.add(i);
  }
  return banks;
}

const cache = new WeakMap<GameMap, Map<string, WaterEnds>>();
/** Everything the renderers need about where the board ends in water, computed once per map and source edge. */
export function waterEnds(map: GameMap, skip?: 'N' | 'S' | null): WaterEnds {
  const byMap = cache.get(map) ?? new Map<string, WaterEnds>();
  cache.set(map, byMap);
  let e = byMap.get(skip ?? '');
  if (!e) {
    const flows = findOutflows(map, skip);
    e = { flows, spill: new Set(flows.flatMap((f) => f.spill.map((c) => c.y * map.width + c.x))), banks: outflowBanks(map, flows) };
    byMap.set(skip ?? '', e);
  }
  return e;
}

/** Streaked sheets scrolling down from every outflow, curving out from the edge and turning to spray as they fall. */
export function buildOutflowFalls(map: GameMap, flows: Outflow[]) {
  const group = new THREE.Group();
  group.name = 'outflow-falls';
  const textures: THREE.Texture[] = [], disposables: { dispose(): void }[] = [];
  if (!flows.length) return { group, update() {}, dispose() { group.removeFromParent(); } };
  const fc = document.createElement('canvas');
  fc.width = 64; fc.height = 256;
  const g2 = fc.getContext('2d')!;
  for (let x = 0; x < 64; x++) { const v = 150 + Math.random() * 105; g2.fillStyle = `rgba(${v},${v + 8},${v + 12},${0.35 + Math.random() * 0.5})`; g2.fillRect(x, 0, 1, 256); }
  for (let k = 0; k < 220; k++) { g2.fillStyle = `rgba(255,255,255,${Math.random() * 0.5})`; g2.fillRect(Math.random() * 64, Math.random() * 256, 1, 6 + Math.random() * 30); }
  for (const f of flows) {
    const n = f.cells.length, mid = f.cells.reduce((a, c) => ({ x: a.x + c.x / n, y: a.y + c.y / n }), { x: 0, y: 0 });
    const top = f.top, width = n + 0.2, drop = 30;
    const t = new THREE.CanvasTexture(fc);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.max(1, n / 4), 3); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: 0xdfe8ea, vertexColors: true });
    const g = new THREE.PlaneGeometry(width, drop, Math.max(1, n), 12);
    const p = g.getAttribute('position') as THREE.BufferAttribute, fade = new Float32Array(p.count * 4).fill(1);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), d = drop / 2 - y; // 0 at the lip, `drop` at the bottom
      p.setZ(i, d * d * 0.004); // curves out from the edge as it falls
      fade[i * 4 + 3] = smooth(-drop / 2, drop * 0.27, y); // turns to spray far down
    }
    g.setAttribute('color', new THREE.BufferAttribute(fade, 4));
    const sheet = new THREE.Mesh(g, m);
    // local +z points out of the board; the lip sits on the water's edge
    sheet.rotation.y = Math.atan2(f.dx, f.dy);
    sheet.position.set(mid.x + 0.5 + f.dx * 0.52, top - drop / 2, mid.y + 0.5 + f.dy * 0.52);
    sheet.renderOrder = 3;
    group.add(sheet);
    textures.push(t);
    disposables.push(g, m, t);
  }
  return {
    group,
    update(time: number) { for (const t of textures) t.offset.y = time * 0.9; },
    dispose() { disposables.forEach((d) => d.dispose()); group.removeFromParent(); },
  };
}
