import { describe, expect, it } from 'vitest';
import {
  HERO_IDS, UNIT_DEFS, applyCommand, applyOdds, autoplay, canWithdraw, createGame, getMap, gradeOf, heraldBeside, isUnitVisible, missionReport,
  type GameCommand, type GameState, type Odds,
} from './index';

const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'p']));
const crypt = (odds: Odds = {}, seed = 1) => { const s = createGame({ seed, owners, mapId: 'crypt_of_ashes' }); applyOdds(s, odds); return s; };
const run = (s: GameState, cmd: GameCommand) => applyCommand(s, 'p', cmd);
const done = (s: GameState, cmd: GameCommand) => { const r = run(s, cmd); if (!r.ok) throw new Error(r.error); return r.state; };
const said = (s: GameState, key: string) => s.log.some((l) => JSON.stringify(l).includes(`"${key}"`));
/** Everyone passes until the next round, too sturdy to fall. */
const pass = (s: GameState): GameState => {
  const round = s.round;
  for (const h of HERO_IDS) s.units[h]!.hp = 500;
  for (let i = 0; i < 9 && s.phase === 'heroes' && s.round === round; i++) s = done(s, { type: 'endRound' });
  return s;
};
const GUARD = 'e1_hollow_guard';
const boss = (s: GameState) => Object.values(s.units).find((u) => u.defId === 'varkhul')!;
/** Varkhul awake, with Kael at his side and everyone else at the door. */
const audience = (seed: number, odds: Odds = { flags: { relief: 1 } }) => {
  const s = crypt(odds, seed), lord = boss(s);
  s.revealedAreas.push('throne');
  lord.awake = true;
  Object.assign(s.units.kael!, { x: lord.x - 1, y: lord.y });
  return s;
};

describe('the crypt listens (Chapter I)', () => {
  it('is the crypt of always when nothing was done before', () => {
    const plain = createGame({ seed: 3, owners, mapId: 'crypt_of_ashes' });
    expect(crypt({}, 3)).toEqual(plain);
    for (const h of HERO_IDS) plain.units[h]!.y = 16;
    expect(canWithdraw(plain)).toBe(false);
    expect(run(plain, { type: 'withdraw', heroId: 'kael' }).ok).toBe(false);
    expect(run(audience(1, {}), { type: 'leaveName', heroId: 'kael' }).ok).toBe(false);
  });

  it('lets the party withdraw with everyone standing on the stairs, and only then', () => {
    let s = crypt({ flags: { stair: 1 } });
    const map = getMap(s.mapId);
    expect(run(s, { type: 'withdraw', heroId: 'kael' }).ok).toBe(false);
    HERO_IDS.forEach((h, i) => Object.assign(s.units[h]!, { x: 2 + i, y: 16 }));
    expect(map.terrainAt(2, 16).kind).toBe('stairs');
    s.units[HERO_IDS[3]!]!.y = 15;
    expect(run(s, { type: 'withdraw', heroId: 'kael' }).ok).toBe(false);
    Object.assign(s.units[HERO_IDS[3]!]!, { downed: true, hp: 0 }); // the fallen are carried
    expect(canWithdraw(s)).toBe(true);
    s = done(s, { type: 'withdraw', heroId: 'kael' });
    const r = missionReport(s)!;
    expect([s.phase, r.by, r.withdrew, gradeOf(r)]).toEqual(['defeat', 'hollow', true, 'retreat']);
    expect(run(s, { type: 'withdraw', heroId: 'kael' }).ok).toBe(false);
  });

  it('«Dejad el nombre»: beside the herald, one action, once; heard or not, by a test of Will', () => {
    const heard = new Set<boolean>();
    for (let seed = 1; seed <= 40 && heard.size < 2; seed++) {
      const far = crypt({ flags: { relief: 1 } }, seed);
      expect(run(far, { type: 'leaveName', heroId: 'kael' }).ok).toBe(false);
      let s = audience(seed);
      expect(heraldBeside(s, s.units.kael!)!.id).toBe(boss(s).id);
      const ap = s.units.kael!.ap || 2;
      s = done(s, { type: 'leaveName', heroId: 'kael' });
      expect(s.units.kael!.ap).toBe(ap - 1);
      const stunned = boss(s).statuses.some((x) => x.id === 'stunned');
      heard.add(stunned);
      expect(said(s, stunned ? 'nameHeard' : 'nameUnheard')).toBe(true);
      expect(run(s, { type: 'leaveName', heroId: 'kael' }).ok).toBe(false);
      if (stunned) {
        const at = [boss(s).x, boss(s).y];
        s = pass(s);
        expect([boss(s).x, boss(s).y]).toEqual(at);
        expect(boss(s).statuses.some((x) => x.id === 'stunned')).toBe(false); // one activation, not two
        expect(said(s, 'enemyStunned')).toBe(true);
      }
    }
    expect([...heard].sort()).toEqual([false, true]);
  });

  it('guard forty-three strikes no one until somebody attacks', () => {
    const s = crypt({ still: GUARD });
    for (const u of Object.values(s.units)) if (u.side === 'enemy' && u.id !== GUARD) u.dead = true;
    const guard = s.units[GUARD]!;
    s.revealedAreas.push('hall');
    guard.awake = true;
    Object.assign(s.units.kael!, { x: guard.x, y: guard.y + 1 });
    const later = pass(pass(pass(s)));
    expect([later.units[GUARD]!.x, later.units[GUARD]!.y, later.units.kael!.hp]).toEqual([guard.x, guard.y, 500]);
    const struck = done(s, { type: 'ability', heroId: 'kael', abilityId: UNIT_DEFS.kael!.basic, target: { unitId: GUARD } });
    expect([struck.units[GUARD]!.still, said(struck, 'stillWakes')]).toEqual([undefined, true]);
  });

  it('the hall seen from the stairs sleeps on until somebody gets in', () => {
    const s = crypt({ scouted: 'hall' }), map = getMap(s.mapId), dark = crypt();
    expect(isUnitVisible(dark, map, dark.units[GUARD]!)).toBe(false);
    expect([isUnitVisible(s, map, s.units[GUARD]!), s.units[GUARD]!.awake]).toEqual([true, false]);
    const after = pass(s);
    expect(after.units[GUARD]).toMatchObject({ x: s.units[GUARD]!.x, y: s.units[GUARD]!.y, awake: false });
    // the door still wakes them
    const door = Object.values(after.objects).find((o) => o.kind === 'door' && o.x === 3 && o.y === 11)!;
    Object.assign(after.units.kael!, { x: 3, y: 12 });
    const r = done(after, { type: 'interact', heroId: 'kael', objectId: door.id });
    expect([r.units[GUARD]!.awake, r.scouted, r.revealedAreas.filter((a) => a === 'hall').length]).toEqual([true, [], 1]);
  });

  it('while the bell rings, guards with no hero near look at the stairs', () => {
    const at = (round: number, odds: Odds, y: number) => {
      let s = crypt(odds);
      for (const u of Object.values(s.units)) if (u.side === 'enemy' && u.id !== GUARD) u.dead = true;
      s.revealedAreas.push('hall');
      Object.values(s.objects).filter((o) => o.kind === 'door').forEach((o) => { o.state = 'open'; });
      s.round = round;
      const g = Object.assign(s.units[GUARD]!, { awake: true, x: 3, y: 3 });
      HERO_IDS.forEach((h, i) => Object.assign(s.units[h]!, { x: 3 + i, y: i ? 14 : y }));
      s = pass(s);
      return s.units[GUARD]!.x !== g.x || s.units[GUARD]!.y !== g.y || s.units.kael!.hp < 500;
    };
    expect(at(4, { flags: { bell: 1 } }, 9)).toBe(false);
    expect(at(5, { flags: { bell: 1 } }, 9)).toBe(true);
    expect(at(4, {}, 9)).toBe(true);
    expect(at(4, { flags: { bell: 1 } }, 6)).toBe(true); // three cells away
  });

  it('can still be won with all of it at once', () => {
    let wins = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = autoplay(crypt({ flags: { stair: 1, relief: 1, bell: 1 }, still: GUARD, scouted: 'hall' }, seed), { maxCommands: 4000 }).state;
      expect(['victory', 'defeat']).toContain(s.phase);
      if (s.phase === 'victory') wins++;
    }
    expect(wins).toBeGreaterThan(3);
  }, 30_000);
});
