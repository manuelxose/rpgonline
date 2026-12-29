import { describe, expect, it } from 'vitest';
import { createEpicGame, getMap, MAPS, planArrival } from '@aoth/game-core';
import { OPEN, SOLID } from './mist-field';
import { ArrivalShow, dropOf, headroom, jointed, survey } from './show';

const TALL = 1.55, RES = 6, PARTY = ['kael', 'sylra', 'eldric', 'maelis'] as const;
const start = (mapId: string) => { const state = createEpicGame('basic', { seed: 5, owners: {}, mapId, heroes: PARTY }); return { map: getMap(mapId), state, party: PARTY.map((h) => state.units[h]!) }; };

describe('arrival: room above and ground around', () => {
  it('on every map, each hero starts above its own cell and below whatever covers it', () => {
    for (const id of Object.keys(MAPS)) {
      const { map, state, party } = start(id);
      expect(planArrival(state, 'x')!.entries.map((e) => e.hero).sort(), id).toEqual([...PARTY].sort());
      for (const u of party) {
        const feet = map.surfaceY(u.x, u.y, u.z ?? 0), room = headroom(map, u, feet), drop = dropOf(TALL, room);
        expect(drop, `${id} ${u.id}`).toBeGreaterThan(0);
        if (Number.isFinite(room)) expect(drop + TALL, `${id} ${u.id}`).toBeLessThanOrEqual(Math.max(room, TALL + .12) + 1e-6);
        else expect(drop, `${id} ${u.id}`).toBeCloseTo(1.9 * TALL);
      }
    }
  });
  it('light runs along the joints of slabs, never across bare earth', () => {
    const on = (id: string) => { const { map, party } = start(id); return jointed(map, party); };
    expect([on('crypt_of_ashes'), on('raven_tower_1'), on('raven_pass')]).toEqual([true, true, false]);
  });

  it('under a bridge deck the way down is shorter; on the deck it is not', () => {
    const { map } = start('raven_pass');
    let under = 0;
    for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (map.hasDeck(x, y) && map.terrainAt(x, y).walk) {
      under++;
      const room = headroom(map, { x, y }, map.surfaceY(x, y, 0));
      expect(room).toBeLessThan(6);
      expect(dropOf(TALL, room) + TALL).toBeLessThanOrEqual(Math.max(room, TALL + .12) + 1e-6);
      expect(headroom(map, { x, y, z: 1 }, map.surfaceY(x, y, 1))).toBe(Infinity);
    }
    expect(under).toBeGreaterThan(0);
  });
  it('fog reaches the party, stops at walls, and for a party on a deck never lies on the floor below', () => {
    const { map, state, party } = start('crypt_of_ashes'), s = survey(map, state, party, RES, (x, y) => map.surfaceY(x, y, 0));
    const kind = (x: number, y: number) => s.kind[Math.floor((y + .5 - s.z0) * RES) * s.w * RES + Math.floor((x + .5 - s.x0) * RES)];
    for (const u of party) expect(kind(u.x, u.y)).toBe(OPEN);
    let walls = 0;
    for (let y = Math.max(0, s.z0); y < Math.min(map.height, s.z0 + s.d); y++) for (let x = Math.max(0, s.x0); x < Math.min(map.width, s.x0 + s.w); x++) if (map.terrainAt(x, y).kind === 'wall') { walls++; expect(kind(x, y)).toBe(SOLID); }
    expect(walls).toBeGreaterThan(0);

    const pass = start('raven_pass'), m = pass.map, decks: { x: number; y: number; z: number }[] = [];
    for (let y = 0; y < m.height && !decks.length; y++) for (let x = 0; x < m.width; x++) if (m.hasDeck(x, y)) { decks.push({ x, y, z: 1 }); break; }
    const up = survey(m, pass.state, decks as never, RES, (x, y, _u, _v, deck) => m.surfaceY(x, y, deck ? 1 : 0)), top = m.surfaceY(decks[0]!.x, decks[0]!.y, 1);
    for (let i = 0; i < up.kind.length; i++) if (up.kind[i] === OPEN) expect(top - up.floor[i]!).toBeLessThan(1.6);
  });

  it('hands the view over once its last instant has been drawn, however long that frame took', () => {
    const show = Object.assign(Object.create(ArrivalShow.prototype) as ArrivalShow, { over: false, last: 2.9, plan: { duration: 3 }, epoch: performance.now() - 4000 });
    expect(show.clock).toBeGreaterThan(3); expect(show.complete).toBe(false); // the next frame still has to take the view home
    show['last'] = 3.02; expect(show.complete).toBe(true);
  });
});
