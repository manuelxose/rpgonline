// El Paso del Cuervo (Hito 06): the outdoor map on several heights plays end to end.
import { describe, expect, it } from 'vitest';
import { GameMap, HERO_IDS, MAPS, autoplay, createGame, findPathAStar, getMap, hasLineOfSight, validateMapDef } from './index';

const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p1']));

describe('El Paso del Cuervo', () => {
  it('climbs the exposed west stair into the next storey without changing maps', () => {
    const tower = getMap('raven_tower_2');
    for (let y = 12; y > 8; y--) {
      expect(tower.canClimb(2, y, 2, y - 1)).toBe(true);
      expect(tower.hasDeck(2, y - 1)).toBe(false);
    }
    expect(tower.canClimb(2, 8, 3, 8)).toBe(true);
    expect(tower.hasDeck(4, 8)).toBe(true);
    expect(tower.canClimb(3, 8, 4, 8, 0, 1)).toBe(true);
  });
  const m = getMap('raven_pass');
  it('is valid, tiered and keeps its bridge and lookout as decks', () => {
    expect(validateMapDef(MAPS.raven_pass!)).toEqual([]);
    expect(m.maxLevel).toBe(9);
    expect(m.surfaces(17, 11)).toEqual([0, 1]);
    expect(m.surfaceLevel(17, 11, 1)).toBe(3);
    expect(m.surfaces(25, 3)).toEqual([0, 1]);
  });
  it('the upper armoury partition stops shots and leaves its doorway open', () => {
    const map = getMap('raven_tower_1');
    const state = createGame({ seed: 1, owners, mapId: map.def.id });
    const across = (y: number) => hasLineOfSight(state, map, { x: 11, y, z: 1 }, { x: 13, y, z: 1 });
    expect(map.hasDeck(12, 6)).toBe(false);
    expect(across(6)).toBe(false);
    expect(map.hasDeck(12, 4)).toBe(true);
    expect(across(4)).toBe(true);
  });
  it.each(['raven_tower_1', 'raven_tower_2', 'raven_tower_3'])('the furniture of %s upstairs blocks no room and no stair landing', (id) => {
    const def = MAPS[id]!, map = getMap(id);
    const bare = new GameMap({ ...def, deck: def.deck!.map((row) => row.replace(/[A-Z]/g, '+')) });
    const around = (x: number, y: number) => [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [x + dx, y + dy] as const));
    const rooms = (m: typeof map) => {
      const seen = new Set<number>();
      let count = 0;
      for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) {
        if (!m.hasDeck(x, y) || seen.has(y * m.width + x)) continue;
        count++;
        const open = [[x, y] as const];
        seen.add(y * m.width + x);
        for (const [cx, cy] of open) for (const [nx, ny] of around(cx, cy)) {
          if (!m.hasDeck(nx, ny) || seen.has(ny * m.width + nx)) continue;
          seen.add(ny * m.width + nx);
          open.push([nx, ny]);
        }
      }
      return count;
    };
    expect(rooms(map)).toBe(rooms(bare));
    let pieces = 0;
    for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
      if (map.hasDeck(x, y) || !bare.hasDeck(x, y)) continue;
      pieces++;
      expect(map.storeySolid(x, y)).toBe(true);
      for (const [gx, gy] of around(x, y)) {
        expect(bare.inBounds(gx, gy) && bare.terrainAt(gx, gy).walk && bare.canClimb(gx, gy, x, y, 0, 1), `${x},${y}`).toBe(false);
      }
    }
    expect(pieces).toBeGreaterThan(20);
    const state = createGame({ seed: 1, owners, mapId: id });
    for (const u of Object.values(state.units)) expect(map.surfaces(u.x, u.y), u.id).toContain(u.z ?? 0);
  });
  it('the bridge guard and the lookout archer start on their decks', () => {
    const s = createGame({ seed: 1, owners, mapId: 'raven_pass' });
    const on = Object.values(s.units).filter((u) => u.z === 1).map((u) => `${u.defId}@${u.x},${u.y}`);
    expect(on.sort()).toEqual(['grave_archer@25,3', 'hollow_guard@18,11']);
  });
  it('the falls hide the ledge behind them, and the ledge crosses the river', () => {
    const s = createGame({ seed: 1, owners, mapId: 'raven_pass' });
    expect(m.terrainAt(17, 4).kind).toBe('falls');
    expect(hasLineOfSight(s, m, { x: 20, y: 7 }, { x: 18, y: 3 })).toBe(false); // from the pool, through the curtain
    expect(hasLineOfSight(s, m, { x: 13, y: 9 }, { x: 17, y: 3 })).toBe(false); // the archer on the west bank
    expect(hasLineOfSight(s, m, { x: 15, y: 3 }, { x: 20, y: 3 })).toBe(true); // along the ledge
    const hero = s.units[HERO_IDS[0]!]!;
    Object.assign(hero, { x: 12, y: 2, z: 0 });
    const path = findPathAStar(s, m, hero, { x: 23, y: 2 });
    expect(path?.every((c) => c.y <= 3)).toBe(true); // behind the falls, not round by the bridge
  });
  it.each([1, 2, 3])('bots cross it, light both beacons, climb into the tower and fell Morvane on top (seed %i)', (seed) => {
    const r = autoplay(createGame({ seed, owners, mapId: 'raven_pass' }), { maxCommands: 9000 });
    expect(r.state.phase).toBe('victory');
    // A defeat in the pass also advances the campaign. Both tower climbs must be won on the steps.
    const sections = r.events.flatMap(e => e.type === 'log' && ['sectionWon', 'sectionLost'].includes(e.entry.msg?.key ?? '') ? [e.entry.msg!.key] : []);
    if (seed === 1) expect(sections[0]).toBe('sectionWon');
    expect(sections.slice(1)).toEqual(['sectionWon', 'sectionWon']);
    expect(r.events.flatMap(e => e.type === 'section' ? [e.mapId] : [])).toEqual(['raven_tower_1', 'raven_tower_2', 'raven_tower_3']);
    expect(r.state.mapId).toBe('raven_tower_3');
    const boss = Object.values(r.state.units).find(u => u.defId === 'morvane')!;
    expect(getMap(r.state.mapId).areaAt(boss.x, boss.y)).toBe('crown');
    expect(r.state.objective).toMatchObject({ id: 'boss', progress: 1 });
    expect(r.events.some((e) => e.type === 'moved' && e.path.some((c) => c.z))).toBe(true); // someone crossed on the bridge or the lookout
    // every figure ends on a surface that exists
    const top = getMap(r.state.mapId);
    for (const u of Object.values(r.state.units)) if (!u.dead) expect(top.surfaces(u.x, u.y), u.id).toContain(u.z ?? 0);
  }, 30_000);
  it('a rope bridge leaves the back of the fort over the void to the causeway, and the tower door leads in', () => {
    expect([13, 14, 15].map((y) => m.char(67, y))).toEqual(['<', '<', '<']);
    expect(m.isExit(67, 14)).toBe(true);
    for (const id of ['raven_pass', 'raven_tower_1', 'raven_tower_2']) {
      const slots = MAPS[id]!.rows.join('').split('<').length - 1;
      expect(slots, id).toBeGreaterThanOrEqual(HERO_IDS.length);
    }
    // the bridge: deck over the void, one cell wide, each step within a climb of the last (it sags a level in the middle)
    for (let x = 44; x <= 51; x++) {
      expect([m.terrainAt(x, 14).kind, m.hasDeck(x, 14), m.hasDeck(x, 13), m.hasDeck(x, 15)]).toEqual(['void', true, false, false]);
      expect(m.canClimb(x - 1, 14, x, 14, x === 44 ? 0 : 1, 1)).toBe(true);
    }
    expect(m.canClimb(51, 14, 52, 14, 1, 0)).toBe(true);
    expect(MAPS.raven_pass!.mission).toEqual({ ascent: true, next: { mapId: 'raven_tower_1' } });
    for (const id of ['raven_tower_1', 'raven_tower_2', 'raven_tower_3']) expect(validateMapDef(MAPS[id]!), id).toEqual([]);
  });
  it.each([[43, 52], [52, 43]])('routes a hero across the suspended deck from %i to %i', (from, to) => {
    const state = createGame({ seed: 1, owners, mapId: 'raven_pass' });
    const hero = state.units[HERO_IDS[0]!]!;
    Object.assign(hero, { x: from, y: 14, z: 0 });
    const path = findPathAStar(state, m, hero, { x: to, y: 14 });
    const deck = path?.filter(c => c.z === 1).map(c => [c.x, c.y]);
    expect(deck).toEqual(Array.from({ length: 8 }, (_, i) => [from + Math.sign(to - from) * (i + 1), 14]));
  });
});
