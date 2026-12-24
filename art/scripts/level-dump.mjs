// The board of a map as the game builds it, for its master Blender scene (art/scripts/tower_scene.py).
//   ASHES_PORT=4310 node art/scripts/level-dump.mjs <mapId> <out dir>     (dev server)
// STAGE='{"kael":[17,15,2],...}' stands figures (unit id or enemy kind: x, y, z) for a picture.
// Writes <out>/board.glb (every node carries extras.col, the collection it belongs in) and <out>/map.json (the definition, plus
// surfaces and lights). Materials the game patches in shaders travel by name (ROCK, LAND, GROUND, WATER...): Blender has its own for them.
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [mapId, out] = process.argv.slice(2);
if (!mapId || !out) { console.error('usage: level-dump.mjs <mapId> <out dir>'); process.exit(1); }
mkdirSync(out, { recursive: true });
const port = process.env.ASHES_PORT ?? '4200';
const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, locale: 'es-ES' });
page.on('pageerror', (e) => console.error('page:', e.message));
await page.addInitScript(() => sessionStorage.setItem('aoth.intro', '1'));
await page.routeWebSocket(new RegExp(`^ws://localhost:${port}/`), () => {});
await page.goto(`http://localhost:${port}/`);
await page.getByTestId('new-game').click();
await page.waitForFunction(() => window.__aoth?.game?.board);
await page.evaluate((m) => window.__aoth.game.session.startLocal(1, m), mapId);
await page.waitForFunction((m) => window.__aoth.game.board?.map.def.id === m && !window.__aoth.game.busy(), mapId);
await page.evaluate((stage) => {
  const b = window.__aoth.game.board, s = structuredClone(b.state), used = new Set();
  for (const [key, [x, y, z]] of Object.entries(stage)) {
    const u = Object.values(s.units).find((k) => !used.has(k.id) && (k.id === key || k.defId === key.split('#')[0]));
    if (u) { used.add(u.id); u.x = x; u.y = y; if (z) u.z = z; else delete u.z; }
  }
  b.sync(s, true);
}, JSON.parse(process.env.STAGE ?? '{}'));
await page.waitForTimeout(12000); // kits, plants and figures load after the board
const bundle = await build({ stdin: { contents: "import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'; window.GLTFExporter = GLTFExporter;", resolveDir: join(process.cwd(), 'apps/web') }, bundle: true, write: false, format: 'iife', logLevel: 'error' });
await page.addScriptTag({ content: bundle.outputFiles[0].text });
const { glb, info } = await page.evaluate(async () => {
  const b = window.__aoth.game.board, undo = [], put = (o, k, v) => { const was = o[k]; undo.push(() => { o[k] = was; }); o[k] = v; };
  b.setOverlay([]);
  const Standard = (() => { let m; b.scene.traverse((o) => { m ??= [o.material].flat().find((x) => x?.type === 'MeshStandardMaterial'); }); return m.constructor; })();
  const named = new Map(), stand = (name, side) => { if (!named.has(name)) named.set(name, new Standard({ name, side })); return named.get(name); };
  const top = (o) => { while (o.parent && o.parent !== b.scene) o = o.parent; return o.name; };
  const FIT_OUT = /siege-(rack|stand|surgeon|cot|supplies|windlass|great_bell)|prop:(chest|lever)/, WAYS = /ladder|flight|step|bridge_|terrain-deck|beam|iron_gate/;
  const collection = (o, t) => {
    const n = `${t}/${o.name}`;
    if (/cascade-\d|\/river|river-|water/.test(n) || o.userData.water) return 'Water';
    if (/plant-|tree-/.test(n)) return 'Vegetation';
    if (/^mini/.test(t)) return 'Figures';
    if (/^surroundings/.test(t)) return 'Mountains';
    if (/cave/.test(n) || FIT_OUT.test(n)) return 'Interior spaces';
    if (WAYS.test(n)) return 'Bridges and traversal';
    if (/fortress-crag|castle-crags|cascade-rocks|^terrain/.test(n)) return 'Terrain';
    if (/^fortress/.test(t)) return 'Architecture';
    return 'Props';
  };
  // textures travel only when they are plain pictures; compressed ones stay in the kits' own Blender files
  const SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap'];
  const plain = (t) => !t.isCompressedTexture && !t.isDataTexture && !t.isDataArrayTexture && (t.image instanceof HTMLImageElement || t.image instanceof HTMLCanvasElement || t.image instanceof ImageBitmap);
  const seen = new Set(), lights = [];
  b.scene.traverse((o) => {
    if (o.isPointLight && o.parent && /^prop:/.test(top(o))) { const p = o.getWorldPosition(o.position.clone()); lights.push({ at: p.toArray(), color: `#${o.color.getHexString()}`, kind: top(o).slice(5) }); }
    if (o.isPoints || o.isLine || o.isSprite) return put(o, 'visible', false);
    if (!o.isMesh) { if (!o.isLight && !o.isCamera) put(o, 'userData', {}); return; }
    const t = top(o), mats = [o.material].flat();
    const shader = mats[0].isShaderMaterial, water = t === 'terrain' && shader;
    if (/fortress-(section|floors)|^sky/.test(o.name) || !o.visible || (!t && !shader) || (!water && mats.every((m) => m.isMeshBasicMaterial || m.isShaderMaterial)) || t === 'sky' || (t === '' )) return put(o, 'visible', false);
    const col = collection(water && !o.name ? { name: 'water', userData: {} } : o, t);
    if (water && !o.name) put(o, 'name', 'water');
    put(o, 'userData', { col });
    if (o.isInstancedMesh && o.instanceColor) put(o, 'instanceColor', null);
    const g = o.geometry;
    // the falls open over their doorway in the shader (render/art/cascade.ts): the same shift, written into the vertices
    const { uDoor, uPart } = mats[0].uniforms ?? {}, dir = mats[0].userData.dir;
    // a modelled river's threads are ribbons only in their shader (render/art/river-model.ts): the same, seen from the south and above
    if (o.name === 'river-threads') {
      const A = g.attributes, D = uDoor.value, ease = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); }, out = new Float32Array(A.position.count * 3), gone = [], v = (a) => o.position.clone().set(...a);
      for (let i = 0; i < A.position.count; i++) {
        const x = A.position.getX(i), y = A.position.getY(i), z = A.position.getZ(i), along = v([A.along.getX(i), A.along.getY(i), A.along.getZ(i)]), air = A.kind.getX(i);
        const s = D.x - x, gap = z >= 22.9 && z <= 24.9 ? D.z * uPart.value * ease(D.w + 0.9, D.w - 0.9, y) * air : 0, k = gap > 0 ? Math.max(0, 1 - Math.abs(s) / (D.z * 2.7)) : 0;
        const flat = along.clone().cross(v([0, 1, 0])).normalize(), turned = along.clone().cross(v([0.25, 0.5, 0.83])).normalize();
        if (flat.dot(turned) < 0) flat.negate();
        const up = Math.max(air, ease(0.35, 0.8, Math.abs(along.y))), wide = A.run.getX(i) * A.kind.getZ(i) * (0.05 + 0.06 * A.run.getZ(i)) * (1 + 1.1 * up), side = flat.lerp(turned, up).normalize();
        gone[i] = gap > 0.02 && Math.abs(s + Math.sign(s) * gap * k) < gap;
        out.set([x - Math.sign(s) * gap * k + side.x * wide, y + side.y * wide, z + k * uPart.value * 0.3 + side.z * wide], i * 3);
      }
      const c = g.clone(), ix = g.index.array, keep = [];
      for (let i = 0; i < ix.length; i += 3) if (!gone[ix[i]] && !gone[ix[i + 1]] && !gone[ix[i + 2]]) keep.push(ix[i], ix[i + 1], ix[i + 2]);
      const P = A.position.clone(); P.array = out; c.setAttribute('position', P); c.setIndex(keep); put(o, 'geometry', c);
    }
    if (dir && uDoor.value.z) {
      const D = uDoor.value, p = g.getAttribute('position').clone(), uv = g.getAttribute('uv'), smooth = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
      const inside = Array.from({ length: p.count }, (_, i) => {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = (x - D.x) * -dir.z + (z - D.y) * dir.x, gap = D.z * uPart.value * smooth(D.w + 0.35, D.w - 0.75, y);
        const k = gap > 0 ? Math.max(0, 1 - Math.abs(s) / (D.z * 2.7)) : 0, off = Math.sign(s) * gap * k, push = k * uPart.value * 0.3 + 0.3 * smooth(0, 0.035, uv.getY(i));
        p.setXYZ(i, x - dir.z * off + dir.x * push, y, z + dir.x * off + dir.z * push);
        return gap > 0.05 ? Math.sign(s) || 2 : 0; // 2: on the very middle
      });
      const c = g.clone(), ix = [...g.index.array], keep = [];
      for (let i = 0; i < ix.length; i += 3) { const t = ix.slice(i, i + 3).map((v) => inside[v]); if (!t.includes(2) && !(t.includes(1) && t.includes(-1))) keep.push(...ix.slice(i, i + 3)); }
      c.setAttribute('position', p); c.setIndex(keep); put(o, 'geometry', c);
    }
    if (g.getAttribute('gw0') && !g.getAttribute('_gw0')) { g.setAttribute('_gw0', g.getAttribute('gw0')); g.setAttribute('_gw1', g.getAttribute('gw1')); undo.push(() => { g.deleteAttribute('_gw0'); g.deleteAttribute('_gw1'); }); }
    const swap = mats.map((m, i) => {
      const key = m.customProgramCacheKey?.() ?? '';
      if (shader) return stand(o.name === 'river-threads' ? 'THREADS' : /cascade/.test(o.name) ? 'CASCADE' : 'WATER', 2);
      if (o.name === 'terrain-ground' && i === 0) return stand('GROUND', 0);
      if (key.startsWith('land') || o.name === 'land') return stand('LAND', 0);
      if (key.includes('rock')) return stand('ROCK', 2);
      return m;
    });
    put(o, 'material', Array.isArray(o.material) ? swap : swap[0]);
    for (const m of swap) if (!seen.has(m)) { seen.add(m); put(m, 'userData', {}); for (const k of SLOTS) if (m[k] && !plain(m[k])) put(m, k, null); if (!m.name) put(m, 'name', m.map?.image?.src?.split('/').pop().replace(/-color\.webp$/, '') || 'plain'); }
  });
  const data = await new window.GLTFExporter().parseAsync(b.scene, { binary: true, onlyVisible: true });
  undo.reverse().forEach((f) => f());
  const bytes = new Uint8Array(data);
  let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const m = b.map, surfaces = [], walls = [];
  for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) {
    for (const z of m.surfaces(x, y)) if (z || m.terrainAt(x, y).walk) surfaces.push([x, y, z, m.surfaceY(x, y, z), m.floorOf(x, y, z)]);
    if (m.terrainAt(x, y).kind === 'wall') walls.push([x, y, m.surfaceY(x, y, 0), Math.max(m.surfaceY(x, y, 0) + 2, ...m.surfaces(x, y).filter((z) => z).map((z) => m.surfaceY(x, y, z)))]);
  }
  return { glb: btoa(s), info: { def: m.def, width: m.width, height: m.height, surfaces, walls, lights } };
});
writeFileSync(join(out, 'board.glb'), Buffer.from(glb, 'base64'));
writeFileSync(join(out, 'map.json'), JSON.stringify(info));
console.log('exported', mapId, (glb.length * 0.75 / 1e6).toFixed(1), 'MB', info.surfaces.length, 'surfaces', info.walls.length, 'walls', info.lights.length, 'lights');
await browser.close();
