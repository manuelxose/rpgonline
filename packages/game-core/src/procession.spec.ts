// La Procesión de los Huecos (MISIONES II-2b): the Palanquin on the causeway, the prisoners of the pit.
import { describe, expect, it } from 'vitest';
import { applyCommand, createGame, foes, getMap, HERO_IDS, type GameCommand, type GameState } from './index';

const P = 'p1';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, P]));
function ok(s: GameState, cmd: GameCommand) {
  const r = applyCommand(s, P, cmd, { debug: true });
  if (!r.ok) throw new Error(`${cmd.type} failed: ${r.error}`);
  return r.state;
}
/** A section with every monster gone but the first of each kind asked for. */
const quiet = (mapId: string, keep: string[] = [], seed = 4) => {
  const s = createGame({ seed, owners, mapId, act: 2 });
  const kept = new Set<string>();
  for (const u of Object.values(s.units)) {
    if (u.side !== 'enemy') continue;
    if (keep.includes(u.defId) && !kept.has(u.defId)) kept.add(u.defId); else u.dead = true;
  }
  s.revealedAreas = getMap(mapId).def.areas.map((a) => a.id);
  return s;
};
const unit = (s: GameState, defId: string) => Object.values(s.units).find((u) => u.defId === defId && !u.dead)!;
const prisoners = (s: GameState) => Object.values(s.units).filter((u) => u.defId === 'votary');

describe('La Procesión de los Huecos', () => {
  it('the Palanquin rolls two cells at the end of the Hollow turn only while a monster walks beside it', () => {
    let s = quiet('procession_causeway', ['palanquin']);
    s = ok(s, { type: 'endRound' });
    expect(unit(s, 'palanquin')).toMatchObject({ x: 1, y: 4 });
    s = quiet('procession_causeway', ['palanquin', 'hollow_guard']);
    Object.assign(unit(s, 'hollow_guard'), { x: 1, y: 3 });
    s = ok(s, { type: 'endRound' });
    expect(unit(s, 'palanquin')).toMatchObject({ x: 3, y: 4 });
  });

  it('a Palanquin through the exit wins the section for the Hollow, and Seradyn starts the next one Shielded 4', () => {
    let s = quiet('procession_causeway', ['palanquin', 'hollow_guard']);
    Object.assign(unit(s, 'palanquin'), { x: 20, y: 4 });
    Object.assign(unit(s, 'hollow_guard'), { x: 20, y: 3 });
    s = ok(s, { type: 'endRound' });
    expect(s.mapId).toBe('vow_pits');
    expect(unit(s, 'seradyn_herald').statuses.find((x) => x.id === 'shielded')?.value).toBe(4);
  });

  it('destroying the Palanquin wins the section, and Seradyn arrives unshielded', () => {
    let s = quiet('procession_causeway', ['palanquin']);
    const pal = unit(s, 'palanquin');
    pal.hp = 1;
    Object.assign(s.units.kael!, { x: 2, y: 4 });
    for (let i = 0; i < 10 && s.mapId === 'procession_causeway'; i++) {
      s.units.kael!.ap = 2; s.units.kael!.cooldowns = {};
      s = ok(s, { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: pal.id } });
    }
    expect(s.mapId).toBe('vow_pits');
    expect(unit(s, 'seradyn_herald').statuses.some((x) => x.id === 'shielded')).toBe(false);
  });

  it('breaking a prisoner\'s chains takes a Strength test; freed, they follow the hero and the Hollow may strike them', () => {
    let s = quiet('vow_pits');
    const chained = prisoners(s).find((u) => u.x === 2 && u.y === 7)!;
    expect(foes(s).some((u) => u.id === chained.id)).toBe(false); // the Hollow's offering, left alone while chained
    Object.assign(s.units.kael!, { x: 1, y: 7 });
    for (let i = 0; i < 20 && !s.units[chained.id]!.follows; i++) {
      s.units.kael!.ap = 2;
      s = ok(s, { type: 'interact', heroId: 'kael', objectId: 'shackle_2' });
    }
    expect(s.units[chained.id]!.follows).toBe('kael');
    expect(s.objects.shackle_2!.state).toBe('broken');
    expect(foes(s).some((u) => u.id === chained.id)).toBe(true);
  });

  it('freed prisoners in reach of the exit walk out before the Hollow\'s turn; two out win', () => {
    let s = quiet('vow_pits');
    const [a, b] = prisoners(s);
    Object.assign(a!, { x: 1, y: 8, follows: 'kael' });
    Object.assign(b!, { x: 3, y: 10, follows: 'kael' });
    s = ok(s, { type: 'endRound' });
    expect(s.phase).toBe('victory');
    expect(s.flags['rescued']).toBe(2);
  });
});
