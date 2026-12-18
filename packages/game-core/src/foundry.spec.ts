// La Fundición Desatada (MISIONES II-1b): the lava front, floodgates, the way out, the Crucible and its pour.
import { describe, expect, it } from 'vitest';
import { applyCommand, createGame, getMap, HERO_IDS, kindAt, type GameCommand, type GameState } from './index';

const P = 'p1';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, P]));
const channel = getMap('casting_channel');
function ok(s: GameState, cmd: GameCommand) {
  const r = applyCommand(s, P, cmd, { debug: true });
  if (!r.ok) throw new Error(`${cmd.type} failed: ${r.error}`);
  return r.state;
}
/** A section with every monster gone (the Crucible kept unless asked). */
const quiet = (mapId = 'casting_channel', keep: string[] = []) => {
  const s = createGame({ seed: 4, owners, mapId });
  for (const u of Object.values(s.units)) if (u.side === 'enemy' && !keep.includes(u.defId)) u.dead = true;
  return s;
};
/** Kael beside a lever tries it (fresh AP each time) until it is shut. */
function shut(s: GameState, id: string): GameState {
  const o = s.objects[id]!;
  Object.assign(s.units.kael!, { x: o.x, y: o.y === 1 ? 2 : o.y - 1 });
  for (let i = 0; i < 30 && s.objects[id]?.state !== 'pulled' && s.mapId === 'casting_channel'; i++) {
    s.units.kael!.ap = 2;
    s = ok(s, { type: 'interact', heroId: 'kael', objectId: id });
  }
  return s;
}

describe('La Fundición Desatada', () => {
  it('each Hollow turn the lava front takes one more column of floor on rows 3 to 6', () => {
    let s = quiet();
    expect(kindAt(s, channel, 1, 3)).toBe('floor');
    s = ok(s, { type: 'endRound' });
    expect([kindAt(s, channel, 1, 3), kindAt(s, channel, 1, 6), kindAt(s, channel, 2, 3)]).toEqual(['lava', 'lava', 'floor']);
  });

  it('a shut floodgate holds the lava at its column on the rows it guards', () => {
    let s = quiet();
    s = shut(s, 'lever_9_1');
    expect(s.objects.lever_9_1!.state).toBe('pulled');
    s.flags['lavaFront'] = 8;
    s = ok(s, { type: 'endRound' });
    expect(kindAt(s, channel, 9, 6)).toBe('lava'); // the south row has no gate shut
    expect(kindAt(s, channel, 9, 3)).toBe('floor'); // the north one is held
  });

  it('shutting the three floodgates wins the section; the Crucible starts with no extra lava', () => {
    let s = quiet();
    for (const id of ['lever_9_1', 'lever_14_1', 'lever_9_8']) s = shut(s, id);
    expect(s.mapId).toBe('foundry_crucible');
    expect(Object.keys(s.lava ?? {})).toHaveLength(0);
    const pot = Object.values(s.units).find((u) => u.defId === 'crucible')!;
    expect(pot.tail).toEqual({ x: 1, y: 1 }); // a 2×2 block
  });

  it('every standing hero on the exit wins too, and each open floodgate leaves a lava pool by the Crucible', () => {
    let s = quiet();
    const exits = [5, 6, 7].map((y) => ({ x: 20, y }));
    ['sylra', 'eldric', 'maelis'].forEach((id, i) => Object.assign(s.units[id]!, exits[i]));
    Object.assign(s.units.kael!, { x: 20, y: 3 });
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 20, y: 8 } });
    expect(s.mapId).toBe('foundry_crucible');
    expect(Object.values(s.lava ?? {})).toEqual([0, 0, 0]);
  });

  it('Brannoc beside the Crucible pours: its lines turn to lava until the end of the next round, never his own', () => {
    let s = quiet('foundry_crucible', ['crucible', 'brannoc']);
    const map = getMap('foundry_crucible');
    const brannoc = Object.values(s.units).find((u) => u.defId === 'brannoc')!;
    Object.assign(brannoc, { x: 11, y: 5, awake: true });
    for (const id of HERO_IDS) Object.assign(s.units[id]!, { x: 1 + HERO_IDS.indexOf(id), y: 10 });
    s = ok(s, { type: 'endRound' });
    expect(s.log.some((l) => l.msg?.key === 'cruciblePours')).toBe(true);
    expect(kindAt(s, map, 9, 3)).toBe('lava'); // north of the Crucible
    expect(kindAt(s, map, 12, 5)).toBe('floor'); // his own line stays clear
    const round = s.round;
    s = ok(s, { type: 'endRound' }); // poured again from wherever he stands; the first stream is still there
    expect(s.round).toBe(round + 1);
  });

  it('the Crucible does not budge, and destroying it wins', () => {
    let s = quiet('foundry_crucible', ['crucible']);
    const pot = Object.values(s.units).find((u) => u.defId === 'crucible')!;
    pot.hp = 1;
    Object.assign(s.units.kael!, { x: 9, y: 7 });
    for (let i = 0; i < 12 && !s.units[pot.id]!.dead; i++) {
      s.units.kael!.ap = 2; s.units.kael!.usedThisActivation = s.units.kael!.usedThisActivation.filter((x) => x !== 'sword_strike');
      const r = applyCommand(s, P, { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: pot.id } }, { debug: true });
      if (r.ok) s = r.state;
    }
    expect(s.units[pot.id]).toMatchObject({ dead: true, x: 9, y: 5 });
    expect(s.phase).toBe('victory');
  });
});
