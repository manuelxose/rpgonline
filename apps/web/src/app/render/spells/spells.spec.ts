import * as THREE from 'three';
import { ABILITIES, UNIT_DEFS } from '@aoth/game-core';
import { describe, expect, it, vi } from 'vitest';
import { CASTS } from '../art/archetypes';
import { Effects, REACH } from '../effects';
import { BOOK, magicCards, spellOf, voiceOf } from './book';
import { BODY, MARK, RIBBON, SPRAY } from './shaders';
import type { Stage } from './phrases';
import { KNOWN, read } from './weave';

vi.mock('../art/textures', () => ({ softSprite: () => null, flameSprite: () => null }));

const stage = (id: string): Stage => ({ hand: () => new THREE.Vector3(1.3, 1.1, 1.2), from: new THREE.Vector3(1, 0, 1), to: new THREE.Vector3(3, 0, 4), chest: new THREE.Vector3(3, .7, 4), r: REACH[id] ?? 0 });
/** Everything a spell has put in the world is a number, in its place and of a size to be seen. */
const sound = (fx: Effects, id: string) => fx.group.traverse((o) => {
  const m = o as THREE.InstancedMesh; expect([...o.position.toArray(), ...o.scale.toArray(), ...o.quaternion.toArray()].every(Number.isFinite), `${id}: ${o.type}`).toBe(true);
  if (m.isInstancedMesh) expect(m.instanceMatrix.array.every(Number.isFinite), id).toBe(true);
  if (m.isMesh && m.visible) for (const [name, a] of Object.entries(m.geometry.attributes)) expect((a.array as Float32Array).every(Number.isFinite), `${id}: ${name}`).toBe(true);
});

describe('the book of spells', () => {
  it('has a page for every card of magic, and no page for a card that is not in the game', () => {
    expect(magicCards().filter((id) => !spellOf(id))).toEqual([]);
    expect(Object.keys(BOOK).filter((id) => !ABILITIES[id])).toEqual(['blood_link']); // the rite sharing what it takes: an event, not a card
    expect(spellOf('constructor')).toBeUndefined();
  });
  it('gives each one a colour, a landing and a voice, and tells apart those of the same hero by ear', () => {
    for (const [id, s] of Object.entries(BOOK)) { expect(s.hue, id).toBeGreaterThan(0); expect(s.land ?? s.touch, id).toBeTypeOf('function'); const v = voiceOf(id); expect(v.pitch, id).toBeGreaterThan(.7); expect(v.pitch, id).toBeLessThan(1.6); }
    const said = Object.keys(BOOK).filter((id) => voiceOf(id).school === 'arcane' && voiceOf(id).pitch === 1 && voiceOf(id).weight === .1); expect(said, 'without a voice of their own').toEqual([]);
    for (const u of Object.values(UNIT_DEFS)) { const own = u.abilities.filter((a) => a in BOOK).map((a) => JSON.stringify(voiceOf(a))); expect(new Set(own).size, u.id).toBe(own.length); }
  });
  it('plays whole: it gathers, travels in the time it says, lands, touches whoever it catches and leaves nothing behind', async () => {
    const scene = new THREE.Scene(), fx = new Effects(scene, new THREE.PerspectiveCamera()), idle = fx.group.children.length, lights = () => fx.group.children.filter((o) => o instanceof THREE.PointLight && o.intensity > 0).length;
    for (const id of Object.keys(BOOK)) {
      const s = stage(id), air = fx.airOf(id, s.hand(), s.chest)!; expect(air, id).toBeGreaterThanOrEqual(0); expect(air, `${id} takes too long`).toBeLessThan(1.4);
      fx.charge(id, s, .8, 1); for (let t = 0; t < .8; t += .1) { fx.update(.1); sound(fx, id); }
      let there = false; void fx.fly(id, s, 1).then(() => { there = true; }); for (let t = 0; t < air + .15; t += .05) { fx.update(.05); sound(fx, id); }
      await Promise.resolve(); await Promise.resolve(); expect(there, `${id} arrives`).toBe(true);
      if (ABILITIES[id]?.special === 'telegraph') { expect(BOOK[id]!.warn, `${id} says nothing when it marks the floor`).toBeTypeOf('function'); fx.warn(id, s, 1); for (let i = 0; i < 12; i++) { fx.update(.1); sound(fx, id); } }
      fx.land(id, s, 1); fx.touch(id, s.to, s, 1); fx.update(.06); sound(fx, id); expect(fx.group.children.length, `${id} is seen`).toBeGreaterThan(idle);
      for (let i = 0; i < 60; i++) { fx.update(.1); if (i < 12) sound(fx, id); }
      const same = stage(id); for (const at of ['from', 'to', 'chest'] as const) expect(s[at].toArray(), `${id} moves its own ${at}`).toEqual(same[at].toArray());
      expect(fx.group.children.length, `${id} leaves something behind`).toBe(idle); expect(lights(), `${id} leaves a light on`).toBe(0);
    }
    fx.dispose(); expect(scene.children).toHaveLength(0);
  }, 60000);
  it('those that spread over the ground know how far', () => {
    const fx = new Effects(new THREE.Scene(), new THREE.PerspectiveCamera()), blind: string[] = [];
    for (const id of Object.keys(BOOK)) {
      let asked = false; const s = { ...stage(id), get r() { asked = true; return REACH[id] ?? 0; } } as Stage;
      fx.charge(id, s, .3, 1); void fx.fly(id, s, 1); fx.land(id, s, 1); for (let i = 0; i < 30; i++) fx.update(.05);
      if (asked && !REACH[id]) blind.push(id);
    }
    expect(blind).toEqual([]); fx.dispose();
  });
  it('can be cut short at any moment, and whoever waits for it is let go', async () => {
    const scene = new THREE.Scene(), fx = new Effects(scene, new THREE.PerspectiveCamera()), s = stage('dragon_unbound');
    fx.charge('dragon_unbound', s, 1, 1); const gone = fx.fly('dragon_unbound', s, 1); fx.update(.1); fx.dispose(); await gone; expect(scene.children).toHaveLength(0);
  });
  it('is over in the same instant however fast the game is told, and is not drawn at all without effects', () => {
    const fx = new Effects(new THREE.Scene(), new THREE.PerspectiveCamera()), idle = fx.group.children.length; fx.vfx = 0;
    for (const id of ['fireball', 'dragon_unbound', 'healing_light']) { fx.charge(id, stage(id), .5, 1); fx.land(id, stage(id), 1); fx.update(.02); expect(fx.group.children.filter((o) => (o as THREE.Mesh).isMesh && o.visible).length, id).toBeLessThanOrEqual(idle + 3); }
    fx.dispose();
  });
  it('for whoever wants no movement, every part of every spell comes and goes in its place', () => {
    const fx = new Effects(new THREE.Scene(), new THREE.PerspectiveCamera()), idle = fx.group.children.length; fx.still = true;
    /** Where everything drawn is, by the thing itself: what is born later is not compared with what was there. */
    const places = () => new Map(fx.group.children.filter((o) => (o as THREE.Mesh).isMesh).map((o) => {
      const m = o as THREE.InstancedMesh; m.updateMatrix(); const p = m.geometry.getAttribute('ahead') ? m.geometry.getAttribute('position').array : [];
      return [o, [...m.matrix.elements, ...(m.isInstancedMesh ? m.instanceMatrix.array : []), ...p].map((x) => Math.round(x * 1e3))] as const;
    }));
    const stays = (id: string, seconds: number) => { for (let was = places(), t = 0; t < seconds; t += .05) { fx.update(.05); sound(fx, id); const now = places(); for (const [o, at] of now) if (was.has(o)) expect(at, `${id} moves`).toEqual(was.get(o)); was = now; } };
    for (const id of Object.keys(BOOK)) {
      const s = stage(id), air = fx.airOf(id, s.hand(), s.chest)!;
      fx.charge(id, s, .8, 1); stays(id, .8); void fx.fly(id, s, 1); stays(id, air);
      if (ABILITIES[id]?.special === 'telegraph') { fx.warn(id, s, 1); stays(id, .6); }
      fx.land(id, s, 1); fx.touch(id, s.to, s, 1); fx.update(.25); expect(fx.group.children.length, `${id} is seen`).toBeGreaterThan(idle); stays(id, 1.2);
      for (let i = 0; i < 60; i++) fx.update(.1);
      expect(fx.group.children.length, `${id} leaves something behind`).toBe(idle);
    }
    fx.dispose();
  }, 60000);
  it('on a machine without strength to spare every spell is still seen, with fewer grains and no light', () => {
    const count = (lean: boolean, id: string) => {
      const fx = new Effects(new THREE.Scene(), new THREE.PerspectiveCamera()), s = stage(id); fx.lean = lean;
      fx.charge(id, s, .5, 1); fx.land(id, s, 1); fx.touch(id, s.to, s, 1); fx.update(.1);
      const seen = fx.group.children.filter((o) => (o as THREE.Mesh).isMesh && o.visible) as THREE.Mesh[], grains = seen.reduce((n, m) => n + ((m.geometry as THREE.InstancedBufferGeometry).isInstancedBufferGeometry ? (m.geometry as THREE.InstancedBufferGeometry).instanceCount : 0), 0);
      const lit = fx.group.children.some((o) => o instanceof THREE.PointLight && o.intensity > 0); fx.dispose(); return { seen: seen.length, grains, lit };
    };
    for (const id of Object.keys(BOOK)) { const full = count(false, id), lean = count(true, id); expect(lean.seen, `${id} is not seen`).toBeGreaterThan(0); expect(lean.grains, id).toBeLessThanOrEqual(full.grains * .5); expect(lean.lit, id).toBe(false); }
  });
  it('never lets a number that is not one reach the bloom, which would black out the screen', () => {
    for (const { fragment } of [SPRAY, RIBBON, MARK, BODY]) { expect(fragment).toContain('isnan'); expect(fragment.match(/pow\((?!max\(|abs\()[^,()]* - [^,()]*,/g), 'a power of something that may be negative').toBeNull(); }
  });
  it('a storm held still never piles up into one stain', () => {
    const fx = new Effects(new THREE.Scene(), new THREE.PerspectiveCamera()); fx.still = true;
    fx.land('storm_skin', stage('storm_skin'), 1); let most = 0;
    for (let i = 0; i < 40; i++) { fx.update(.05); most = Math.max(most, fx.group.children.filter((o) => (o as THREE.Mesh).geometry?.getAttribute('ahead')).length); }
    expect(most).toBeGreaterThan(1); expect(most).toBeLessThanOrEqual(5);
  });
  it('is told to WebGPU from the same text, with a branch for every style and nothing it does not know', () => {
    for (const [name, p] of Object.entries({ SPRAY, RIBBON, MARK, BODY })) for (const text of [p.vertex, p.fragment]) for (const flags of [[], ['FIGURE', 'USE_INSTANCING']]) {
      const told = read(text, new Set(flags)), known = new Set([...told.routines.keys(), ...KNOWN, 'if', 'for', 'while']);
      expect(told.routines.has('main'), name).toBe(true); expect(told.uniform.size, name).toBeGreaterThan(0);
      expect([...text.replace(/\/\/.*/g, '').matchAll(/(?<!#\w* )\b([a-z]\w*)\(/g)].map((m) => m[1]!).filter((f) => !known.has(f)), name).toEqual([]);
    }
  });
  it('every hero knows how to make each spell with their hands', () => {
    for (const id of Object.keys(BOOK)) if (id in CASTS) expect(CASTS[id]!.clip, id).toBeTruthy();
  });
});
