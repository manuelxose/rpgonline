// The Finales (MISIONES FIN-A, FIN-B): the last descent, the Ember's altar, burning Brasal and the Maw on the throne.
import { describe, expect, it } from 'vitest';
import { applyCommand, cellsOf, createGame, getMap, HERO_IDS, isWalkable, type GameCommand, type GameState, type Unit } from './index';

const P = 'p1';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, P]));
function ok(s: GameState, cmd: GameCommand) {
  const r = applyCommand(s, P, cmd, { debug: true });
  if (!r.ok) throw new Error(`${cmd.type} failed: ${r.error}`);
  return r.state;
}
/** A section with every monster gone but those of the kinds asked for. */
const quiet = (mapId: string, keep: string[] = [], seed = 4) => {
  const s = createGame({ seed, owners, mapId, act: 2 });
  for (const u of Object.values(s.units)) if (u.side === 'enemy' && !keep.includes(u.defId)) u.dead = true;
  s.revealedAreas = getMap(mapId).def.areas.map((a) => a.id);
  return s;
};
const unit = (s: GameState, defId: string) => Object.values(s.units).find((u) => u.defId === defId)!;
/** Kael steps to a free cell beside the target and strikes it. */
const strike = (s: GameState, target: string) => {
  const map = getMap(s.mapId), t = s.units[target]! as Unit;
  const taken = (x: number, y: number) => Object.values(s.units).some((u) => !u.dead && u.id !== 'kael' && cellsOf(u).some((c) => c.x === x && c.y === y));
  const spot = cellsOf(t).flatMap((c) => [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: c.x + dx, y: c.y + dy }))))
    .find((c) => isWalkable(s, map, c.x, c.y) && !taken(c.x, c.y))!;
  Object.assign(s.units.kael!, spot);
  s.units.kael!.ap = 2; s.units.kael!.cooldowns = {};
  s.order = ['kael', ...(s.order ?? []).filter((id) => id !== 'kael')]; s.turn = 0; // his turn, whatever the initiative says
  return ok(s, { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: target } });
};

describe('El Último Fuego', () => {
  it('Ilvar comes down only when the Hollow holds the First Ember', () => {
    const has = (relics?: string[]) => Object.values(createGame({ seed: 1, owners, mapId: 'last_descent', act: 2, relics }).units).some((u) => u.defId === 'ilvar');
    expect(has()).toBe(false);
    expect(has(['first_ember'])).toBe(true);
  });

  it('the whole party past the grate wins the descent; the Maw starts at half health and the keeper of the First Ember brings it', () => {
    let s = quiet('last_descent');
    s.units.kael!.inventory.push('first_ember');
    s.objects['gate_5_9']!.state = 'open';
    Object.assign(s.units.sylra!, { x: 2, y: 10 });
    Object.assign(s.units.eldric!, { x: 3, y: 10 });
    Object.assign(s.units.maelis!, { x: 4, y: 10 });
    Object.assign(s.units.kael!, { x: 5, y: 9 });
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 5, y: 10 } });
    expect(s.mapId).toBe('ember_altar');
    const maw = unit(s, 'hollow_maw');
    expect(maw.hp).toBe(Math.ceil(maw.maxHp / 2));
    expect(s.units.kael!.inventory).toContain('vault_ember');
    expect(s.objects['ember']).toBeUndefined();
  });

  it('the Ember laid on the altar and held there at the end of two rounds in a row seals it again', () => {
    let s = quiet('ember_altar');
    s.units.kael!.inventory.push('vault_ember');
    delete s.objects['ember'];
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 9, y: 8 } });
    expect(s.flags['laid']).toBe(true);
    expect(s.units.kael!.inventory).not.toContain('vault_ember');
    s = ok(s, { type: 'endRound' });
    expect(s.phase).toBe('heroes');
    s = ok(s, { type: 'endRound' });
    expect(s.phase).toBe('victory');
  });

  it('with the Hollow holding it, the Ember lies by the Maw for the heroes to take', () => {
    const s = createGame({ seed: 1, owners, mapId: 'ember_altar', act: 2 });
    expect(s.objects['ember']).toMatchObject({ x: 9, y: 1 });
  });
});

describe('El Trono Vacío', () => {
  it('at the end of each Hollow turn one floor cell beside the fire catches', () => {
    let s = quiet('ashen_city');
    s = ok(s, { type: 'endRound' });
    const cells = Object.keys(s.lava ?? {});
    expect(cells).toHaveLength(1);
    const [x, y] = cells[0]!.split(',').map(Number) as [number, number];
    const map = getMap('ashen_city');
    expect([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => map.char(x + dx!, y + dy!) === '%')).toBe(true);
  });

  it('three neighbours out win the city, and each one saved brings a water skin to the throne', () => {
    let s = quiet('ashen_city');
    s.flags['rescued'] = 2;
    Object.assign(s.units['npc_townsfolk_0']!, { x: 21, y: 10, follows: 'kael' });
    s = ok(s, { type: 'endRound' });
    expect(s.mapId).toBe('empty_throne');
    expect(HERO_IDS.flatMap((h) => s.units[h]!.inventory).filter((i) => i === 'water_skin')).toHaveLength(3);
  });

  it('Varkhul shields the Maw and the throne heals it; Varkhul falling does not win, the Maw falling does', () => {
    let s = quiet('empty_throne', ['hollow_maw', 'varkhul', 'hollow_throne']);
    const maw = unit(s, 'hollow_maw');
    expect(maw.statuses).toContainEqual({ id: 'shielded', rounds: 1, value: 3 });
    maw.hp = maw.maxHp - 6;
    const v = unit(s, 'varkhul');
    v.statuses = [{ id: 'stunned', rounds: 1 }];
    s = ok(s, { type: 'endRound' });
    expect(s.units[maw.id]!.hp).toBe(maw.maxHp - 4);
    expect(s.units[maw.id]!.statuses.find((st) => st.id === 'shielded')?.value).toBe(3);
    s.units[v.id]!.hp = 1;
    for (let i = 0; i < 12 && !s.units[v.id]!.dead; i++) s = strike(s, v.id);
    expect(s.units[v.id]!.dead).toBe(true);
    expect(s.phase).toBe('heroes');
    expect(s.units[maw.id]!.statuses.some((st) => st.id === 'shielded')).toBe(false);
    s.units[maw.id]!.hp = 1;
    for (let i = 0; i < 12 && s.phase === 'heroes'; i++) s = strike(s, maw.id);
    expect(s.phase).toBe('victory');
  });
});
