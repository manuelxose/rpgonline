// El Bosque de Ceniza Fría (MISIONES I-3): escort, sections, roots, bramble and the new monsters.
import { describe, expect, it } from 'vitest';
import { ABILITIES, applyCommand, chebyshev, computeReach, createGame, getMap, HERO_IDS, resolveAttack, type GameCommand, type GameState } from './index';

const P = 'p1';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, P]));
function ok(s: GameState, cmd: GameCommand) {
  const r = applyCommand(s, P, cmd, { debug: true });
  if (!r.ok) throw new Error(`${cmd.type} failed: ${r.error}`);
  return r.state;
}
/** The road with every monster gone, so a round passes untouched. */
const calmRoad = () => {
  const s = createGame({ seed: 4, owners, mapId: 'cart_road' });
  for (const u of Object.values(s.units)) if (u.side === 'enemy') u.dead = true;
  Object.assign(s.units.maelis!, { x: 20, y: 9 }); // standing on the reinforcement point keeps hounds out
  return s;
};
const cart = (s: GameState) => s.units['npc_brasal_cart']!;
const endRound = (s: GameState) => ok(s, { type: 'endRound' });

describe('El Camino del Carro', () => {
  it('the cart starts on the road as a 1×2 mission figure and rolls one cell each round', () => {
    let s = calmRoad();
    expect([cart(s).side, cart(s).x, cart(s).y, cart(s).tail]).toEqual(['npc', 2, 5, { x: -1, y: 0 }]);
    s = endRound(s);
    expect([cart(s).x, cart(s).y, cart(s).tail, s.objective.progress]).toEqual([3, 5, { x: -1, y: 0 }, 1]);
  });

  it('a monster next to it holds it; a hero in the way steps aside', () => {
    let s = calmRoad();
    const hound = Object.values(s.units).find((u) => u.defId === 'ash_hound')!;
    Object.assign(hound, { dead: false, x: 3, y: 4 });
    s = endRound(s);
    expect(cart(s).x).toBe(2);
    s.units[hound.id]!.dead = true;
    Object.assign(s.units.kael!, { x: 3, y: 5 });
    s = endRound(s);
    expect(cart(s).x).toBe(3);
    expect(getMap('cart_road').char(s.units.kael!.x, s.units.kael!.y)).not.toBe('=');
  });

  it('monsters may strike it, it ignores states, and losing it hands the section to the Hollow', () => {
    let s = calmRoad();
    cart(s).hp = 1;
    const hound = Object.values(s.units).find((u) => u.defId === 'ash_hound')!;
    Object.assign(hound, { dead: false, x: 3, y: 5, awake: true });
    for (let i = 0; i < 30 && s.mapId === 'cart_road'; i++) s = endRound(s);
    expect(s.mapId).toBe('hollow_tree');
    expect(s.firstMapId).toBe('cart_road');
    // the Hollow won the road: every hero starts the tree with 1 fatigue and no oil
    expect(HERO_IDS.every((h) => s.units[h]!.fatigue >= 1 && !s.units[h]!.inventory.includes('oil_flask'))).toBe(true);
  });

  it('reaching the exit wins the road: two oil flasks go round the party and the tree begins', () => {
    let s = calmRoad();
    Object.assign(cart(s), { x: 19, tail: { x: -1, y: 0 } });
    s.units.kael!.fatigue = 0;
    s = endRound(s);
    expect([s.mapId, s.phase, s.round]).toEqual(['hollow_tree', 'heroes', 1]);
    expect(Object.values(s.units).filter((u) => u.side === 'npc')).toHaveLength(0);
    expect(HERO_IDS.flatMap((h) => s.units[h]!.inventory).filter((i) => i === 'oil_flask')).toHaveLength(2);
    expect(s.units.kael!.fatigue).toBe(0);
    expect(s.objective).toMatchObject({ id: 'roots', total: 3 });
    expect(Object.values(s.units).filter((u) => u.defId === 'ash_root')).toHaveLength(3);
  });
});

describe('El Árbol Hueco', () => {
  const tree = () => createGame({ seed: 4, owners, mapId: 'hollow_tree' });

  it('roots take no defence dice and burning the last one wins; Morvane felled meanwhile flees', () => {
    let s = tree();
    const roots = Object.values(s.units).filter((u) => u.defId === 'ash_root');
    expect(roots[0]!.maxHp).toBe(6 + 2 * 4);
    const morvane = Object.values(s.units).find((u) => u.defId === 'morvane')!;
    morvane.hp = 1;
    Object.assign(s.units.kael!, { x: morvane.x, y: morvane.y + 2 });
    for (const r of roots.slice(0, 2)) s.units[r.id]!.dead = true;
    s.units[roots[2]!.id]!.hp = 1;
    s.units.kael!.inventory.push('oil_flask');
    const last = s.units[roots[2]!.id]!;
    Object.assign(s.units.sylra!, { x: last.x, y: last.y + 1 });
    s = ok(s, { type: 'activate', heroId: 'sylra' });
    for (let i = 0; i < 6 && s.phase !== 'victory'; i++) {
      const r = applyCommand(s, P, { type: 'ability', heroId: 'sylra', abilityId: 'precise_shot', target: { unitId: last.id } }, { debug: true });
      if (!r.ok) break;
      s = r.state;
    }
    expect(s.phase).toBe('victory');
  });

  it('bramble grows next to a living root at the end of each Hollow turn and blocks the way', () => {
    let s = tree();
    for (const u of Object.values(s.units)) if (u.side === 'enemy' && u.defId !== 'ash_root') u.dead = true;
    s = endRound(s);
    const bramble = Object.values(s.objects).filter((o) => o.kind === 'bramble');
    expect(bramble).toHaveLength(1);
    const roots = Object.values(s.units).filter((u) => u.defId === 'ash_root');
    expect(roots.some((r) => chebyshev(r, bramble[0]!) <= 1)).toBe(true);
    const reach = computeReach(s, getMap('hollow_tree'), s.units.kael!, 99);
    expect(reach.has(bramble[0]!.y * 20 + bramble[0]!.x)).toBe(false);
  });
});

describe('new monsters', () => {
  it('crows fly over obstacles; hounds bite harder in a pack', () => {
    const s = createGame({ seed: 4, owners, mapId: 'hollow_tree' });
    const crow = Object.values(s.units).find((u) => u.defId === 'ember_crow')!;
    Object.assign(crow, { x: 7, y: 5 }); // next to the trunk block (8..11, 4..6)
    const over = computeReach(s, getMap('hollow_tree'), crow, 5);
    expect(over.has(5 * 20 + 12)).toBe(true); // straight across the trunk
    // same dice, with and without a second hound next to the target (a root: no defence dice)
    const bite = (pack: boolean, seed: number) => {
      const g = structuredClone(s);
      g.rngState = seed;
      const [a, b] = Object.values(g.units).filter((u) => u.defId === 'ash_hound');
      const root = Object.values(g.units).find((u) => u.defId === 'ash_root')!; // (2,2)
      Object.assign(a!, { x: 3, y: 2 });
      Object.assign(b!, pack ? { x: 2, y: 3 } : { x: 15, y: 9 });
      const before = root.hp;
      resolveAttack({ s: g, map: getMap('hollow_tree'), events: [], debug: false }, a!, root, ABILITIES.hound_bite!);
      return before - root.hp;
    };
    const seed = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((n) => bite(false, n) > 0)!;
    expect(bite(true, seed) - bite(false, seed)).toBe(1);
  });
});
