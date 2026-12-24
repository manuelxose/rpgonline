// El Puente de Raíces (MISIONES II-3b): Morvane's roots over the gully, and her hearts of sap.
import { describe, expect, it } from 'vitest';
import { applyCommand, createGame, getMap, HERO_IDS, type GameCommand, type GameState } from './index';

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
const roots = (s: GameState) => Object.values(s.units).filter((u) => u.defId === 'bridge_root' && !u.dead);
const morvane = (s: GameState) => Object.values(s.units).find((u) => u.defId === 'morvane')!;

describe('El Puente de Raíces', () => {
  it('at the end of each Hollow turn roots grow across the easternmost row of the bridge with a free cell, and Morvane neither moves nor fights', () => {
    let s = quiet('root_gully', ['morvane']);
    const at = { x: morvane(s).x, y: morvane(s).y };
    s = ok(s, { type: 'endRound' });
    expect(roots(s).map((r) => [r.x, r.y])).toEqual([[13, 3], [13, 4], [13, 5], [13, 6]]);
    Object.assign(s.units.kael!, { x: 12, y: 5 }); // a hero on the bridge keeps that cell clear
    s = ok(s, { type: 'endRound' });
    expect(roots(s).filter((r) => r.x < 13).map((r) => [r.x, r.y])).toEqual([[12, 3], [12, 4], [12, 6]]);
    s = ok(s, { type: 'endRound' }); // that row is full: the next one closes behind the hero
    expect(roots(s).filter((r) => r.x < 12).map((r) => [r.x, r.y])).toEqual([[11, 3], [11, 4], [11, 5], [11, 6]]);
    expect(morvane(s)).toMatchObject(at);
  });

  it('a bridge shut end to end wins the section for the Hollow, and every row of roots feeds Morvane 2 health', () => {
    let s = quiet('root_gully', ['morvane']);
    for (let i = 0; i < 6 && s.mapId === 'root_gully'; i++) s = ok(s, { type: 'endRound' });
    expect(s.mapId).toBe('sap_heart');
    const m = morvane(s);
    expect(m.maxHp).toBe(m.hp);
    expect(m.hp).toBe(createGame({ seed: 4, owners, mapId: 'sap_heart', act: 2 }).units[m.id]!.hp + 12);
  });

  it('every standing hero past the bridge wins; in the heart Morvane is a rooted 2×2 block', () => {
    let s = quiet('root_gully', ['morvane']);
    Object.assign(s.units.kael!, { x: 18, y: 5 });
    Object.assign(s.units.sylra!, { x: 19, y: 5 });
    Object.assign(s.units.eldric!, { x: 19, y: 3 });
    Object.assign(s.units.maelis!, { x: 16, y: 4 });
    s = ok(s, { type: 'move', heroId: 'maelis', to: { x: 18, y: 3 } });
    expect(s.mapId).toBe('sap_heart');
    expect(morvane(s)).toMatchObject({ tail: { x: 1, y: 1 }, rooted: true });
  });

  it('Morvane takes no harm while a heart beats', () => {
    let s = quiet('sap_heart', ['morvane', 'sap_heart']);
    Object.assign(s.units.kael!, { x: 9, y: 5 });
    const m = morvane(s);
    for (let i = 0; i < 6; i++) {
      s.units.kael!.ap = 2; s.units.kael!.cooldowns = {};
      s = ok(s, { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: m.id } });
    }
    expect(morvane(s).hp).toBe(m.hp);
    for (const u of Object.values(s.units)) if (u.defId === 'sap_heart') u.dead = true;
    for (let i = 0; i < 6 && morvane(s).hp === m.hp; i++) {
      s.units.kael!.ap = 2; s.units.kael!.cooldowns = {};
      s = ok(s, { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: m.id } });
    }
    expect(morvane(s).hp).toBeLessThan(m.hp);
  });

  it('a fallen heart with a monster beside it beats again with 3 health at the start of the Hollow turn', () => {
    let s = quiet('sap_heart', ['morvane', 'sap_heart', 'ember_crow']);
    const heart = Object.values(s.units).find((u) => u.defId === 'sap_heart' && u.x === 2)!;
    heart.dead = true; heart.hp = 0;
    const crows = Object.values(s.units).filter((u) => u.defId === 'ember_crow');
    crows.forEach((c, i) => (i === 0 ? Object.assign(c, { x: 3, y: 4, statuses: [{ id: 'stunned', rounds: 1 }] }) : (c.dead = true)));
    s = ok(s, { type: 'endRound' });
    const back = s.units[heart.id]!;
    expect(back.dead).toBe(false);
    expect(back.hp).toBe(3);
  });
});
