// La Brecha de Brasal (MISIONES INT-B): fissures with a secret attribute, reinforcements and the breakout.
import { describe, expect, it } from 'vitest';
import { applyCommand, createGame, HERO_IDS, redactState, type GameCommand, type GameState, type MapObject } from './index';

const P = 'p1';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, P]));
function ok(s: GameState, cmd: GameCommand) {
  const r = applyCommand(s, P, cmd, { debug: true });
  if (!r.ok) throw new Error(`${cmd.type} failed: ${r.error}`);
  return r.state;
}
/** The breach with every monster gone. */
const quiet = () => {
  const s = createGame({ seed: 5, owners, mapId: 'brasal_breach' });
  for (const u of Object.values(s.units)) if (u.side === 'enemy') u.dead = true;
  return s;
};
const rifts = (s: GameState) => Object.values(s.objects).filter((o) => o.kind === 'fissure');
const ATTRS = ['strength', 'knowledge', 'instinct'] as const;

/** Kael beside the fissure tries `attr` (fresh AP each time) until the fissure closes or answers no. */
function tryUntil(s: GameState, f: MapObject, attr: (typeof ATTRS)[number]): GameState {
  Object.assign(s.units.kael!, { x: f.x, y: f.y + 1 });
  for (let i = 0; i < 30; i++) {
    s.units.kael!.ap = 2;
    s = ok(s, { type: 'interact', heroId: 'kael', objectId: f.id, attribute: attr });
    const now = s.objects[f.id]!;
    if (now.state === 'idle' || now.ruledOut?.includes(attr) || s.phase !== 'heroes') break;
  }
  return s;
}

describe('La Brecha de Brasal', () => {
  it('three fissures, each closed by a different secret attribute', () => {
    const s = createGame({ seed: 5, owners, mapId: 'brasal_breach' });
    expect(rifts(s).map((f) => [f.x, f.y, f.state])).toEqual([[4, 1, 'active'], [12, 1, 'active'], [19, 1, 'active']]);
    expect(rifts(s).map((f) => f.attribute).sort()).toEqual([...ATTRS].sort());
    expect(rifts(redactState(s)).some((f) => f.attribute)).toBe(false); // secret for online players
  });

  it('a wrong attribute is ruled out and cannot be tried again; the right one closes it; all three win', () => {
    let s = quiet();
    const first = rifts(s)[0]!;
    const wrong = ATTRS.find((a) => a !== first.attribute)!;
    s = tryUntil(s, first, wrong);
    expect(s.objects[first.id]).toMatchObject({ state: 'active', ruledOut: [wrong] });
    s.units.kael!.ap = 2;
    expect(applyCommand(s, P, { type: 'interact', heroId: 'kael', objectId: first.id, attribute: wrong }, { debug: true }).ok).toBe(false);
    for (const f of rifts(s)) s = tryUntil(s, s.objects[f.id]!, f.attribute!);
    expect(rifts(s).every((f) => f.state === 'idle')).toBe(true);
    expect(s.phase).toBe('victory');
    expect(s.objective).toMatchObject({ id: 'fissures', progress: 3 });
  });

  it('each open fissure brings one monster of its kind at the start of the Hollow turn; a closed one does not', () => {
    let s = quiet();
    const [west] = rifts(s);
    s.objects[west!.id]!.state = 'idle';
    const before = Object.keys(s.units).length;
    s = ok(s, { type: 'endRound' });
    const fresh = Object.values(s.units).slice(before);
    expect(fresh.map((u) => u.defId).sort()).toEqual(['ash_hound', 'grave_archer']);
  });

  it('a monster reaching the city gate leaves the board; the fifth one wins for the Hollow', () => {
    let s = quiet();
    for (const f of rifts(s)) s.objects[f.id]!.state = 'idle';
    const guard = Object.values(s.units).find((u) => u.defId === 'hollow_guard')!;
    Object.assign(guard, { dead: false, x: 10, y: 9, awake: true });
    // the heroes wait behind the closed doors of the west room, out of its reach
    HERO_IDS.forEach((id, i) => Object.assign(s.units[id]!, { x: 1 + (i % 2), y: 6 + Math.floor(i / 2) }));
    s.escaped = 4;
    s = ok(s, { type: 'endRound' });
    expect(s.units[guard.id]).toMatchObject({ dead: true, escaped: true });
    expect(s.phase).toBe('defeat');
    expect(s.log.some((l) => l.msg?.key === 'breachLost')).toBe(true);
  });

  it('felled, Ilvar vanishes and the mission goes on', () => {
    let s = quiet();
    const ilvar = Object.values(s.units).find((u) => u.defId === 'ilvar')!;
    Object.assign(ilvar, { dead: false, x: 10, y: 4, hp: 1 });
    for (let i = 0; i < 8 && !s.units[ilvar.id]!.dead; i++) {
      s.units.kael!.ap = 2; s.units.kael!.usedThisActivation = s.units.kael!.usedThisActivation.filter((x) => x !== 'sword_strike');
      const r = applyCommand(s, P, { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: ilvar.id } }, { debug: true });
      if (r.ok) s = r.state;
    }
    expect(s.units[ilvar.id]!.dead).toBe(true);
    expect(s.phase).toBe('heroes');
    expect(s.log.some((l) => l.msg?.key === 'heraldVanishes')).toBe(true);
  });
});
