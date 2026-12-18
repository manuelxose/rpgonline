// La Bóveda del Relicario (MISIONES INT-A): the Ember, lever gates, the exit and Ilvar.
import { describe, expect, it } from 'vitest';
import { applyCommand, computeReach, createGame, getMap, HERO_IDS, type GameCommand, type GameState } from './index';

const P = 'p1';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, P]));
const map = getMap('relic_vault');
function ok(s: GameState, cmd: GameCommand) {
  const r = applyCommand(s, P, cmd, { debug: true });
  if (!r.ok) throw new Error(`${cmd.type} failed: ${r.error}`);
  return r.state;
}
/** The vault with only Ilvar left, standing far away unless placed. */
const quiet = () => {
  const s = createGame({ seed: 3, owners, mapId: 'relic_vault' });
  for (const u of Object.values(s.units)) if (u.side === 'enemy' && u.defId !== 'ilvar') u.dead = true;
  return s;
};
const ilvar = (s: GameState) => Object.values(s.units).find((u) => u.defId === 'ilvar')!;

describe('La Bóveda del Relicario', () => {
  it('the Ember lies in the vault; a hero ending a move next to it takes it, and it burns 1 fatigue each turn', () => {
    let s = quiet();
    expect(s.objects.ember).toMatchObject({ kind: 'ember', x: 10, y: 2 });
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 10, y: 3 } });
    expect(s.objects.ember).toBeUndefined();
    expect(s.units.kael!.inventory).toContain('vault_ember');
    s.units.kael!.fatigue = 0;
    s.units.kael!.activated = false;
    s.activeHeroId = null;
    s.units.kael!.usedThisActivation = [];
    s = ok(s, { type: 'activate', heroId: 'kael' });
    expect(s.units.kael!.fatigue).toBe(1);
  });

  it('a knocked-down carrier drops it where it stood', () => {
    let s = quiet();
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 10, y: 3 } });
    s = ok(s, { type: 'debug', op: 'downParty' });
    expect(s.units.kael!.downed).toBe(true);
    expect(s.objects.ember).toMatchObject({ x: 10, y: 3 });
    expect(s.units.kael!.inventory).not.toContain('vault_ember');
  });

  it('levers open and close the lower gates, which no hand opens', () => {
    let s = quiet();
    expect(['gate_3_9', 'gate_6_10', 'gate_18_9', 'gate_17_10'].map((g) => s.objects[g]!.state)).toEqual(['closed', 'closed', 'closed', 'closed']);
    Object.assign(s.units.kael!, { x: 2, y: 5 });
    s = ok(s, { type: 'interact', heroId: 'kael', objectId: 'lever_2_4' });
    expect([s.objects.gate_3_9!.state, s.objects.gate_6_10!.state, s.objects.gate_18_9!.state]).toEqual(['open', 'open', 'closed']);
    s = ok(s, { type: 'interact', heroId: 'kael', objectId: 'lever_2_4' });
    expect(s.objects.gate_6_10!.state).toBe('closed');
    Object.assign(s.units.sylra!, { x: 7, y: 10 });
    expect(applyCommand(s, P, { type: 'interact', heroId: 'sylra', objectId: 'gate_6_10' }).ok).toBe(false);
  });

  it('leaving with the Ember costs 1 more movement unless the carrier holds the Seal of Passage, and wins', () => {
    let s = quiet();
    Object.assign(s.units.kael!, { x: 19, y: 11 });
    s.units.kael!.inventory.push('vault_ember');
    delete s.objects.ember;
    const cost = () => computeReach(s, map, s.units.kael!, 9).get(12 * map.width + 20)!.cost;
    expect(cost()).toBe(2);
    s.units.kael!.inventory.push('passage_seal');
    expect(cost()).toBe(1);
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 20, y: 12 } });
    expect(s.phase).toBe('victory');
    expect(s.objective).toMatchObject({ id: 'ember', progress: 1 });
    expect(s.units.kael!.inventory).not.toContain('vault_ember');
  });

  it('Ilvar walks through closed gates, runs with the Ember and wins leaving with it', () => {
    let s = quiet();
    const thief = ilvar(s);
    Object.assign(thief, { x: 5, y: 10, awake: true });
    thief.inventory.push('vault_ember');
    delete s.objects.ember;
    for (let i = 0; i < 3 && s.phase === 'heroes'; i++) s = ok(s, { type: 'endRound' });
    expect(s.phase).toBe('defeat');
    expect(s.log.some((l) => l.msg?.key === 'emberStolen')).toBe(true);
  });

  it('Ilvar goes for the Ember on the floor and passes the closed door of his room', () => {
    let s = quiet();
    s = ok(s, { type: 'endRound' });
    const thief = ilvar(s);
    expect(thief.x).toBeGreaterThan(4); // out through the closed door at (4,6)
    expect(s.objects.door_4_6!.state).toBe('closed');
  });

  it('felled, Ilvar vanishes and drops the Ember; the mission goes on', () => {
    let s = quiet();
    const thief = ilvar(s);
    Object.assign(thief, { x: 11, y: 6, hp: 1 });
    thief.inventory.push('vault_ember');
    delete s.objects.ember;
    for (let i = 0; i < 8 && !s.units[thief.id]!.dead; i++) {
      s.units.kael!.ap = 2; s.units.kael!.usedThisActivation = s.units.kael!.usedThisActivation.filter((x) => x !== 'sword_strike');
      const r = applyCommand(s, P, { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: thief.id } }, { debug: true });
      if (r.ok) s = r.state;
    }
    expect(s.units[thief.id]!.dead).toBe(true);
    expect(s.phase).toBe('heroes');
    expect(s.objects.ember).toMatchObject({ x: 11, y: 6 });
    expect(s.log.some((l) => l.msg?.key === 'heraldVanishes')).toBe(true);
  });
});
