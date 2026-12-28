import * as THREE from 'three';
import { expect, it } from 'vitest';
import { arriving, Escort, GAP, SLACK, type Actor } from './escort';

const actor = () => { const played: string[] = [], root = new THREE.Object3D(); return { root, played, play: async (n: string) => { played.push(n); }, update: () => undefined, dispose: () => undefined } satisfies Actor & { played: string[] }; };
const run = (e: Escort, s: number, each?: (t: number) => void) => { for (let t = 0; t < s; t += 1 / 60) { each?.(t); e.update(1 / 60); } };

it('walks the way the hero walked, a step behind, and never holds the hero back', () => {
  const a = actor(), hero = new THREE.Object3D(), e = new Escort(a, { walk: 1.4, run: 3.2 }, () => 0);
  e.follow(hero); run(e, 0.5);
  expect(a.played.at(-1)).toBe('idle');
  // round a corner: 3 cells east, then 3 south; cutting across would pass near (2, 1)
  let nearest = 9; const corner = new THREE.Vector3(1.5, 0, 1.5);
  run(e, 6, (t) => { hero.position.set(Math.min(3, t * 3), 0, Math.max(0, Math.min(3, t * 3 - 3))); nearest = Math.min(nearest, a.root.position.distanceTo(corner)); });
  expect(nearest).toBeGreaterThan(1.1);
  const d = a.root.position.distanceTo(hero.position);
  expect(d).toBeGreaterThan(GAP - 0.05); expect(d).toBeLessThan(GAP + SLACK + 0.05);
  expect(a.played).toContain('run'); expect(a.played.at(-1)).toBe('idle');
});

it('waits out of sight until its hero has come in and landed', () => {
  const a = actor(), hero = new THREE.Object3D(), e = new Escort(a, { walk: 1.4, run: 3.2 }, () => 0);
  e.follow(hero); hero.visible = false; run(e, 0.1); expect(a.root.visible).toBe(false);
  hero.visible = true; hero.position.y = 2; run(e, 0.1); expect(a.root.visible).toBe(false);
  hero.position.y = 0; run(e, 0.1); expect(a.root.visible).toBe(true);
  hero.position.y = 0.9; run(e, 0.1); expect(a.root.visible).toBe(true); // a climb later on hides nobody
});

it('turns to the new escort and walks over', () => {
  const a = actor(), one = new THREE.Object3D(), two = new THREE.Object3D(), e = new Escort(a, { walk: 1.4, run: 3.2 }, () => 0);
  two.position.set(2, 0, 0); e.follow(one); run(e, 0.2); e.follow(two); run(e, 3);
  expect(a.played).toContain('hand_over');
  expect(a.root.position.distanceTo(two.position)).toBeLessThan(GAP + SLACK + 0.05);
});

it('kneels by the wounded, lets them go and comes back', async () => {
  const a = actor(), w = actor(), hero = new THREE.Object3D(), e = new Escort(a, { walk: 1.4, run: 3.2 }, () => 0);
  w.root.position.set(1, 0, 0); e.follow(hero); run(e, 0.2);
  await e.tend(w, async (s) => run(e, s));
  expect(w.played).toEqual(['aid', 'recover']); expect(w.root.visible).toBe(false);
  expect(a.played).toContain('help');
  run(e, 3); expect(a.root.position.distanceTo(hero.position)).toBeLessThan(GAP + SLACK + 0.05);
});

it('one of the hooded is found out: they stand in its place and leave, and the rest show again only if somebody is left', async () => {
  const a = actor(), hero = new THREE.Object3D(), e = new Escort(a, { walk: 1.4, run: 3.2 }, () => 0), scene = new THREE.Scene().add(a.root), wait = async (s: number) => run(e, s);
  hero.position.set(3, 0, 1); e.follow(hero); run(e, 0.2);
  for (const left of [true, false]) {
    let gone = false, hid = false; const who = { ...actor(), dispose: () => { gone = true; } }, play = who.play;
    who.play = async (n) => { await play(n); run(e, 0.1); hid = !a.root.visible; };
    const leaving = e.reveal(who, ['unveil', 'cast'], wait); if (!left) e.follow(null);
    expect(who.root.parent).toBe(scene); expect(who.root.position.distanceTo(a.root.position)).toBe(0);
    await leaving;
    expect(who.played).toEqual(['unveil', 'cast']); expect(hid).toBe(true); expect(gone).toBe(true); expect(a.root.visible).toBe(left);
  }
});

it('left behind by a hero who ran, reaches the wounded before helping', async () => {
  const a = actor(), w = actor(), hero = new THREE.Object3D(), e = new Escort(a, { walk: 1, run: 2.6 }, () => 0);
  let near = 99; w.play = async (n) => { if (n === 'aid') near = a.root.position.distanceTo(w.root.position); };
  e.follow(hero); w.root.position.set(8, 0, 0);
  await e.tend(w, async (s) => run(e, s));
  expect(near).toBeLessThan(0.6);
});

it('a figure still loading takes up its last loop on arrival, and one that comes too late is let go', async () => {
  const a = actor(), waiting = arriving(Promise.resolve(a));
  void waiting.play('idle', { loop: true }); void waiting.play('walk', { loop: true });
  await Promise.resolve(); await Promise.resolve();
  expect(a.played).toEqual(['walk']); expect(a.root.parent).toBe(waiting.root);
  let released = false;
  const late = arriving(Promise.resolve({ ...actor(), dispose: () => { released = true; } })); late.dispose();
  await Promise.resolve(); await Promise.resolve();
  expect(released).toBe(true); expect(late.root.children).toHaveLength(0);
});
