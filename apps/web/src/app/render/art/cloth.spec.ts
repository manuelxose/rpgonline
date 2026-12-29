// The cloth of the figures the game loads, moved as the game moves it: it lags, it comes to rest, and it goes through nobody's legs.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAST } from './cast-figure';
import { CLIPS } from './clips';
import { Cloth, ROBES } from './cloth';
import { open } from './figure-file';
import { ClipSet, bodyOf } from './refit';
import { PIECE, fitLegs } from './shanks';

const STEP = 1 / 60;
vi.setConfig({ testTimeout: 30_000 }); // the first of each opens a figure and the whole library
async function stage(kind: string) {
  const [figure, library] = await Promise.all([open(CAST[kind]?.file ?? kind), open('hero-clips')]), clips = new ClipSet(new Map(library.animations.map((c) => [c.name, c])), bodyOf(library.scene), bodyOf(figure.scene));
  if (ROBES.has(kind)) fitLegs(figure.scene, kind); // as the game does when it loads one
  const root = clone(figure.scene); root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = new THREE.MeshStandardMaterial(); }); // its own surface, as in the game
  const cell = new THREE.Group().add(root), cloth = new Cloth(root, kind), mixer = new THREE.AnimationMixer(root), in_ = cloth as unknown as { p: Float32Array; want: Float32Array; out: Float32Array; go: THREE.Vector3[]; limbs: { at: THREE.Vector3; to: THREE.Vector3 }[] };
  (cloth as unknown as { time: number }).time = 22;
  let seen: { t: number; go: THREE.Vector3[]; at: THREE.Vector3[]; swing: number; behind: number }[] = [];
  return {
    cloth, cell, root, inner: in_,
    play(name: string, seconds: number, speed = 0) {
      mixer.stopAllAction(); const own = name === 'own' && figure.animations.find((c) => c.name === 'idle'), a = mixer.clipAction(own || clips.get(own === undefined ? 'idle_guard' : name)!); a.setLoop(own || own === undefined || CLIPS[name]!.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.reset().play(); seen = [];
      for (let t = 0; t < seconds; t += STEP) { mixer.update(STEP); cell.position.z += speed * STEP; cloth.step(STEP, 0); seen.push({ t, go: in_.go.slice(0, cloth.net!.free).map((v) => v.clone()), at: Array.from({ length: cloth.net!.slot.length }, (_, i) => new THREE.Vector3().fromArray(in_.p, i * 3)), swing: in_.p.reduce((n, x, i) => n + Math.abs(x - in_.want[i]!), 0) / in_.p.length, behind: Math.min(...in_.p.map((x, i) => i % 3 === 2 ? x - in_.want[i]! : 0)) }); }
      return seen;
    },
  };
}
/** How deep a point of the net may be caught in the room round a leg, a third wider than the leg. Under a robe with legs of its own it is only the net, and every vertex keeps out by itself afterwards. Two moves are faster than cloth is let give way. */
const LIMIT: Record<string, number> = { 'silvia whirl': .1, 'varkhul rising': .11 };
const OWN: Record<string, string[]> = { varkhul: ['rising', 'kingscut', 'doom'], veyr: ['scourge', 'lash', 'judge'], morvane: ['reap', 'reap_back', 'harvest'], ashen_cultist: ['pyre', 'fell', 'gyre'], seradyn: ['voidlance', 'grasp'], edrec: ['lancet', 'stab'], last_taper: ['gutter', 'snuff'], obsidian_pilgrim: ['penance', 'crook_hook'], tide_oracle: ['breaker', 'undertow'], black_salt_alchemist: ['mace', 'vitriol'], lantern_mother: ['vigil', 'swing_lamp'], soot_seer: ['ember', 'hook_chop'] };
/** In a robe the skin goes with the thigh and the cloth does not: at rest they are further apart. */
const ROBED = new Set(['eldric', 'veyr', 'ashen_cultist', 'seradyn', 'edrec', 'last_taper', 'obsidian_pilgrim', 'tide_oracle', 'black_salt_alchemist', 'lantern_mother', 'soot_seer']);
const most = (go: THREE.Vector3[]) => Math.max(...go.map((v) => v.length()));
// the ripples start anywhere; here always at the same place. Never the same number twice: three tells one clip from another by a random name, and would go on playing the first
beforeEach(() => { let seed = 37; vi.spyOn(Math, 'random').mockImplementation(() => (seed = seed * 16807 % 2147483647) / 2147483647); });
afterEach(() => { Cloth.calm = false; vi.restoreAllMocks(); });

describe.each(['kael', 'eldric', 'maelis', 'torvald', 'silvia', 'manveth', 'martino', 'varkhul', 'veyr', 'morvane', 'ashen_cultist', 'seradyn', 'edrec', 'last_taper', 'obsidian_pilgrim', 'tide_oracle', 'black_salt_alchemist', 'lantern_mother', 'soot_seer'])('the cloth of %s', (kind) => {
  it('hangs on a net that fits the uniforms, and every vertex on it is shared out', async () => {
    const { cloth, root } = await stage(kind); expect(cloth.net, 'has cloth').toBeTruthy(); expect(cloth.net!.free).toBeGreaterThan(5); expect(cloth.net!.free).toBeLessThanOrEqual(56);
    let on = 0; root.traverse((o) => {
      const g = (o as THREE.Mesh).geometry, by = g?.getAttribute('clothBy'), at = g?.getAttribute('clothAt'); if (!by) return;
      for (let i = 0; i < by.count; i++) { let sum = 0; for (let k = 0; k < 4; k++) { sum += by.getComponent(i, k); expect(at!.getComponent(i, k)).toBeLessThan(cloth.net!.free); } if (sum > 0) on++; if (sum > 1.001) throw Error(`vertex ${i} moves ${sum}`); }
    });
    expect(on).toBeGreaterThan(200);
  });
  it('hangs still when nobody moves, trails when they run, and comes to rest again', async () => {
    const { play, cell } = await stage(kind), rest = ROBED.has(kind) ? 'own' : 'idle_guard'; const calm = (all: { go: THREE.Vector3[] }[]) => { const end = all.at(-1)!.go, before = all.at(-30)!.go; expect(most(end)).toBeLessThan(ROBED.has(kind) ? .25 : .1); expect(Math.max(...end.map((v, i) => v.distanceTo(before[i]!)))).toBeLessThan(ROBED.has(kind) ? .05 : .035);
      for (let t = all.length - 30; t < all.length; t++) expect(Math.max(...all[t]!.go.map((v, i) => v.distanceTo(all[t - 1]!.go[i]!))), 'it does not quiver').toBeLessThan(.003); };
    calm(play(rest, 3)); const ran = play('run_guard', 1.2, 2.6).slice(30); void cell; const back = ran.map((f) => f.behind);
    expect(Math.min(...back), 'the hem stays behind').toBeLessThan(-.03); expect(Math.max(...ran.map((f) => most(f.go))), 'but not a metre behind').toBeLessThan(.75);
    calm(play(rest, 2.5));
  });
  it('gives way to the legs and the floor in the widest blows, without a jolt', async () => {
    const { play, cloth, inner } = await stage(kind), net = cloth.net!, line = new THREE.Line3(), near = new THREE.Vector3();
    for (const blow of OWN[kind] ?? ['whirl', 'execute', 'lunge']) {
      let in_ = 0, low = 0, last: THREE.Vector3[] | null = null, was: THREE.Vector3[] | null = null, jolt = 0;
      play('idle_guard', .3);
      const shown = () => Array.from({ length: net.slot.length }, (_, i) => { const at = new THREE.Vector3().fromArray(inner.out, i * 3), slot = net.slot[i]!; return slot < 0 ? at : at.add(inner.go[slot]!); });
      const seen: { at: THREE.Vector3[]; skin: THREE.Vector3[]; limbs: THREE.Line3[] }[] = [], step = cloth.step.bind(cloth);
      cloth.step = (dt, floor) => { step(dt, floor); seen.push({ at: shown(), skin: Array.from({ length: net.slot.length }, (_, i) => new THREE.Vector3().fromArray(inner.out, i * 3)), limbs: inner.limbs.map((l) => new THREE.Line3(l.at.clone(), l.to.clone())) }); };
      play(blow, CLIPS[blow]!.dur); cloth.step = step;
      for (const { at, skin, limbs } of seen.slice(9)) { // the game blends into the blow; here it is cut to
        for (let i = 0; i < net.slot.length; i++) {
          if (net.slot[i]! < 0) continue; low = Math.min(low, at[i]!.y);
          limbs.slice(0, 4).forEach((l, k) => { line.copy(l).closestPointToPoint(at[i]!, true, near); const room = Math.min(net.room[i * limbs.length + k]!, near.distanceTo(skin[i]!)); in_ = Math.max(in_, room - near.distanceTo(at[i]!)); }); // nor asks for more than the skin leaves
          if (last && was) jolt = Math.max(jolt, at[i]!.clone().sub(last[i]!).sub(last[i]!.clone().sub(was[i]!)).length() / STEP);
        }
        was = last; last = at;
      }
      expect(low, `${blow}: under the floor`).toBeGreaterThan(-.02); expect(in_, `${blow}: inside a leg`).toBeLessThan(cloth.legged ? .14 : LIMIT[`${kind} ${blow}`] ?? .07); expect(jolt, `${blow}: a jolt, m/s in one frame`).toBeLessThan(['whirl', 'doom', 'vigil', 'gyre'].includes(blow) ? 9.5 : 7.5); // a whole turn in a third of a second
    }
  });
});

it('is never lost to a frame without time or a figure without size, as when it first comes on', async () => {
  const { cloth, cell, inner, play } = await stage('kael'), sound = (when: string) => { for (const v of inner.go) expect(v.toArray().every(Number.isFinite), when).toBe(true); };
  cloth.step(0, 0); sound('no time'); cell.scale.setScalar(0); cloth.step(STEP, 0); cloth.step(0, 0); sound('no size'); cloth.step(STEP, NaN); sound('no floor'); cell.scale.setScalar(1); cloth.step(STEP, 0); sound('grown');
  expect(Math.max(...play('run_guard', 1, 2.6).map((f) => most(f.go)))).toBeGreaterThan(.03); sound('running'); inner.p.fill(NaN); cloth.step(STEP, 0); sound('mended');
});
it('does not swing with reduced motion', async () => {
  const { play } = await stage('kael'), swing = () => { const all = play('run_guard', 1, 2.6); return all.reduce((n, f) => n + f.swing, 0) / all.length; }; Cloth.calm = true; const still = swing(); Cloth.calm = false;
  expect(still).toBeLessThan(swing() * .35); // only what the legs push aside
});
it('falls: a cloak hangs from the shoulders of whoever bends, and does not stick out behind like a board', async () => {
  const { play, cloth, inner, root } = await stage('kael'), net = cloth.net!, chest = root.getObjectByName('Chest')!; play('idle_guard', .3);
  for (let i = 0; i < 90; i++) { chest.rotation.set(1.1, 0, 0); chest.updateMatrixWorld(true); cloth.step(STEP, 0); }
  const hem = [...net.slot.keys()].filter((i) => net.slot[i]! >= 0 && net.down[i] === 1 && net.heavy[i]! > .5), high = (of: Float32Array) => hem.reduce((n, i) => n + of[i * 3 + 1]!, 0) / hem.length;
  expect(high(inner.p)).toBeLessThan(high(inner.out) - .1);
});
it('leaves those who wear none alone, and is in the shaders it writes to', async () => {
  const figure = await open('drowned'); expect(new Cloth(clone(figure.scene), 'drowned').net).toBeNull();
  for (const of of ['standard', 'depth', 'distance'] as const) expect(THREE.ShaderLib[of].vertexShader, of).toContain('#include <skinning_vertex>');
  expect(THREE.ShaderLib.standard.vertexShader).toContain('#include <skinnormal_vertex>');
});

it('a wide cloak does not cost a figure its skirt, and in a closed robe all that falls from the hips is cloth', async () => {
  for (const kind of ['morvane', 'seradyn', 'chalice_priestess', 'obsidian_pilgrim']) { const { net } = (await stage(kind)).cloth; expect(new Set(Array.from(net!.trunk)).size, `${kind}: one net round the chest, another round the hips`).toBe(2); }
  for (const kind of ['ashen_cultist', 'edrec', 'black_salt_alchemist', 'lantern_mother', 'tide_oracle', 'ulvane', 'last_taper']) {
    let loose = 0, all = 0; const { root } = await stage(kind);
    root.traverse((o) => { const g = (o as THREE.Mesh).geometry, by = g?.getAttribute('clothBy'); if (by) for (let i = 0; i < by.count; i++) { all++; if (by.getX(i) + by.getY(i) + by.getZ(i) + by.getW(i) > .5) loose++; } });
    expect(loose / all, `${kind} is in cloth`).toBeGreaterThan(.025);
  }
});

it('a boot is no cloth: it goes whole with its foot', async () => {
  for (const kind of ['edrec', 'ulvane', 'veyr', 'obsidian_pilgrim', 'odrana', 'black_salt_alchemist']) {
    const { root } = await stage(kind), at = (b: string) => root.getObjectByName(b)!.getWorldPosition(new THREE.Vector3()), p = new THREE.Vector3(), line = new THREE.Line3(), near = new THREE.Vector3(); let boot = 0, loose = 0; root.updateMatrixWorld(true);
    const feet = ['L', 'R'].map((s) => new THREE.Line3(at('Foot' + s), at('Toes' + s))), tall = at('Pelvis').y - at('FootL').y;
    root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh || m.userData['limb']) return; const { skinIndex, skinWeight } = m.geometry.attributes as Record<string, THREE.BufferAttribute>, by = m.geometry.getAttribute('clothBy'), foot = m.skeleton.bones.map((b) => /^(Foot|Toes)/.test(b.name));
      for (let i = 0; i < by.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (foot[skinIndex!.getComponent(i, k)]) w += skinWeight!.getComponent(i, k); if (w < .92) continue; m.getVertexPosition(i, p).applyMatrix4(m.matrixWorld); if (Math.min(...feet.map((f) => line.copy(f).closestPointToPoint(p, true, near).distanceTo(p))) > tall * .06) continue; boot++; if (by.getX(i) + by.getY(i) + by.getZ(i) + by.getW(i) > .02) loose++; } });
    expect(boot, kind).toBeGreaterThan(30); expect(loose, kind).toBe(0);
  }
});

it('knows what lies under what: a robe under its apron, a lining under its face, a leg under all, and no sole under the floor', async () => {
  const { root } = await stage('black_salt_alchemist'), p = new THREE.Vector3(); let under = 0, outer = 0, lining = 0, legs = 0; root.updateMatrixWorld(true); const foot = root.getObjectByName('FootL')!.getWorldPosition(new THREE.Vector3()).y;
  root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const deep = m.geometry.getAttribute('clothDeep'), by = m.geometry.getAttribute('clothBy'); expect(deep, m.name).toBeTruthy();
    for (let i = 0; i < deep.count; i++) {
      if (deep.getY(i) > .9) { legs++; m.getVertexPosition(i, p).applyMatrix4(m.matrixWorld); if (p.y < foot * .5) expect(deep.getX(i), 'a sole is drawn where it is').toBeLessThan(.02); }
      else if (by.getX(i) + by.getY(i) + by.getZ(i) + by.getW(i) > .02) { if (deep.getY(i) > .4) lining++; else if (deep.getX(i) > .1) under++; else outer++; }
    } });
  expect(legs).toBeGreaterThan(500); expect(lining).toBeGreaterThan(500); expect(under).toBeGreaterThan(500); expect(outer).toBeGreaterThan(under);
});
it('a leg swings under a gown without winding it up, and a whirl opens it like a bell', async () => {
  const { play, cloth, inner, root } = await stage('ashen_cultist'), net = cloth.net!, own = cloth as unknown as { bent: THREE.Matrix3[]; old: THREE.Vector3[]; now: THREE.Vector3[]; flare: number }, step = cloth.step.bind(cloth), hem = [...net.slot.keys()].filter((i) => net.slot[i]! >= 0 && net.down[i] === 1 && Math.abs(net.heavy[i]! - .8) < 1e-3);
  expect(hem.length).toBeGreaterThan(5); const hips = root.getObjectByName('Pelvis')!, at = new THREE.Vector3(), wide = () => { hips.getWorldPosition(at); return hem.reduce((n, i) => n + Math.hypot(inner.p[i * 3]! - at.x, inner.p[i * 3 + 2]! - at.z), 0) / hem.length; };
  play('own', 2); const still = wide(), front = new THREE.Vector3(), way = new THREE.Vector3(), to = new THREE.Vector3(), rest = hips.getWorldQuaternion(new THREE.Quaternion()).invert(), turn = new THREE.Quaternion(); let most_ = 0, worst = 1;
  cloth.step = (dt, floor) => { step(dt, floor); most_ = Math.max(most_, wide());
    for (let k = 0; k < 2; k++) { way.subVectors(own.old[k * 2 + 1]!, own.old[k * 2]!).applyMatrix3(own.bent[k]!).normalize(); to.subVectors(own.now[k * 2 + 1]!, own.now[k * 2]!).normalize(); expect(way.dot(to), 'it points where the leg does').toBeGreaterThan(.999);
      hips.getWorldQuaternion(turn).multiply(rest); worst = Math.min(worst, front.set(1, 0, 0).applyMatrix3(own.bent[k]!).dot(way.set(1, 0, 0).applyQuaternion(turn))); } };
  play('gyre', CLIPS['gyre']!.dur); cloth.step = step;
  expect(worst, 'what is beside the leg stays beside it, however far the hips turn over the foot').toBeGreaterThan(.5); expect(most_ / still, 'the hem flies out').toBeGreaterThan(1.12); play('own', 2); expect(wide() / still, 'and falls back').toBeLessThan(1.05); expect(own.flare).toBeLessThan(.01);
});
it('a rag sewn to the thigh lies on the floor when its owner kneels', async () => {
  const { root } = await stage('blind_cartographer'); let rags = 0; root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const { skinIndex, skinWeight, clothBy, clothDeep } = m.geometry.attributes as Record<string, THREE.BufferAttribute>, thigh = m.skeleton.bones.map((b) => /^Thigh/.test(b.name));
    for (let i = 0; i < skinIndex!.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (thigh[skinIndex!.getComponent(i, k)]) w += skinWeight!.getComponent(i, k); if (w < .6 || clothDeep!.getY(i) > .9) continue; rags++; if (clothBy!.getX(i) + clothBy!.getY(i) + clothBy!.getZ(i) + clothBy!.getW(i) <= 0) throw Error(`vertex ${i} may go through the floor`); } });
  expect(rags).toBeGreaterThan(500);
});
it('a robe is drawn over a raised thigh, rags and all; an open cloak stays beside it', async () => {
  const over = async (kind: string) => { const { root } = await stage(kind); let on = 0, beside = 0; root.traverse((o) => { const deep = (o as THREE.Mesh).geometry?.getAttribute('clothDeep'); if (deep?.itemSize === 4) for (let i = 0; i < deep.count; i++) if (deep.getW(i) > .5) on++; else beside++; }); return { on, beside }; };
  const seer = await over('soot_seer'), map = await over('blind_cartographer'); expect(seer.on).toBeGreaterThan(5000); expect(seer.beside, 'nothing of hers is a cloak').toBe(0); expect(map.beside).toBeGreaterThan(500); expect(map.on).toBeGreaterThan(map.beside);
});
it('of two layers that all but touch, only one lies under the other: the face of a robe is not under its own lining', async () => {
  for (const kind of ['lantern_mother', 'ashen_cultist', 'tide_oracle', 'soot_seer', 'cold_crystal_monk']) {
    const { root } = await stage(kind), t = new THREE.Triangle(), faces = new Map<string, { all: number; hidden: number }>(); let lined = 0, inside = 0;
    root.traverse((o) => { const m = o as THREE.Mesh, g = m.geometry, deep = g?.getAttribute('clothDeep'), by = g?.getAttribute('clothBy'); if (deep?.itemSize !== 4 || !by) return; const idx = g.index!, piece = PIECE.get(g)!;
      for (let k = 0; k < idx.count; k += 3) { const v = [0, 1, 2].map((n) => idx.getX(k + n)); if (!v.every((i) => deep.getY(i) < .9 && by.getX(i) + by.getY(i) + by.getZ(i) + by.getW(i) > .5)) continue;
        t.setFromAttributeAndIndices(g.getAttribute('position'), v[0]!, v[1]!, v[2]!); const area = t.getArea(), hidden = area * v.filter((i) => deep.getX(i) > .1).length / 3; if (deep.getY(v[0]!) > .4) { lined += area; inside += hidden; continue; }
        const key = `${m.name}:${piece[v[0]!]}`, face = faces.get(key) ?? { all: 0, hidden: 0 }; face.all += area; face.hidden += hidden; faces.set(key, face); } });
    const robe = [...faces.values()].sort((a, b) => b.all - a.all)[0]!; expect(robe.hidden / robe.all, `${kind}: how much of its face says it is hidden`).toBeLessThan(.25); expect(inside / lined, `${kind}: and its lining is`).toBeGreaterThan(.85);
  }
});
it('cloth under other cloth is drawn deeper wherever its own face is to be seen: a leg that pushes it aside does not bring it to the front', async () => {
  const { root } = await stage('obsidian_pilgrim'); let seen = 0; root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh || !m.geometry.getAttribute('clothDeep')) return; const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    (m.material as THREE.Material).onBeforeCompile(shader as never, null as never); const sign = /clothBack \*= clamp\(([^;]*), -(\.\d+), 1\.\);/.exec(shader.vertexShader)?.slice(1); if (!sign) return; seen++; expect(sign[0]).toContain('max('); expect(Number(sign[1]), 'nor may the far side of a skirt come through the near one').toBeLessThan(.5); expect(sign[0], 'the way it is pushed').toContain('dot(clothOut, clothSee)'); expect(sign[0], 'its own face').toContain('dot(clothFace, clothSee)'); });
  expect(seen).toBeGreaterThan(0);
});
it('the light on a fold comes from the shape of the fold, and shines on none', async () => {
  const { root } = await stage('black_salt_alchemist'); let seen = 0; root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh || !m.geometry.getAttribute('clothDeep')) return; const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    (m.material as THREE.Material).onBeforeCompile(shader as never, null as never); const own = shader.fragmentShader; if (!own.includes('clothFold(')) return; seen++; expect(own, 'measured from one pixel to the next, a side seen edge on is a row of dots').not.toMatch(/dFd[xy]\(\s*(clothHigh|-vViewPosition)/);
    expect(own.indexOf('roughnessFactor = mix('), 'dark cloth does not turn to glass over a knee').toBeGreaterThan(own.indexOf('#include <roughnessmap_fragment>')); });
  expect(seen).toBeGreaterThan(0);
});
