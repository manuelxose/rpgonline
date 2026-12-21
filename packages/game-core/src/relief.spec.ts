import { describe, expect, it } from 'vitest';
import { applyCommand, createGame } from './engine';
import { getMap } from './map';
import { movementOf } from './stats';
import { missionReport } from './campaign-book';
import { redactState } from './redact';
import { autoplay } from './bot';
import { validateMapDef } from './validate-map';
import { RELLEGAR } from './content/saradyn';
import type { GameCommand, GameState } from './types';

const play = (s: GameState, command: GameCommand) => { const r = applyCommand(s, 'p', command, { debug: true }); expect(r.ok, JSON.stringify(r)).toBe(true); return r.state; };
const pass = (s: GameState) => { for (const h of Object.values(s.units).filter((u) => u.side === 'hero' && !u.activated && s.phase === 'heroes')) s = play(s, { type: 'endActivation', heroId: h.id }); return s; };

describe('escort and rescue (MissionDef.relief)', () => {
  it('is a valid map', () => expect(validateMapDef(RELLEGAR)).toEqual([]));

  it('sets the board: wounded per hero, tougher hounds, everyone awake, the token on the first hero', () => {
    const s = createGame({ seed: 3, owners: { kael: 'p', sylra: 'p' }, mapId: 'rellegar_rest', heroes: ['kael', 'sylra'] });
    expect(Object.values(s.objects).filter((o) => o.kind === 'wounded')).toHaveLength(2);
    expect(Object.values(s.objects).filter((o) => o.kind === 'chest')).toHaveLength(2);
    expect(Object.values(redactState(s).units).filter((u) => u.side === 'enemy').length).toBeGreaterThan(0); // seen from the start
    const all = Object.values(s.units).filter((u) => u.side === 'enemy');
    expect(all.every((u) => u.awake)).toBe(true);
    expect(all.filter((u) => u.defId === 'barghest' && !u.captain).every((u) => u.bonusHp === 2)).toBe(true);
    const free = createGame({ seed: 3, owners: {}, mapId: 'crypt_of_ashes', heroes: ['kael', 'sylra'] });
    expect(s.units['kael']!.inventory).toContain('ward_token');
    expect(movementOf(s.units['kael']!, s)).toBe(movementOf(free.units['kael']!, free) - 1);
  });

  it('hands the token to an adjacent hero as an action, who then lifts a wounded at turn end', () => {
    let s = createGame({ seed: 3, owners: { kael: 'p', sylra: 'p' }, mapId: 'rellegar_rest', heroes: ['kael', 'sylra'] });
    const w = Object.values(s.objects).find((o) => o.kind === 'wounded')!;
    Object.assign(s.units['sylra']!, { x: w.x - 1, y: w.y });
    Object.assign(s.units['kael']!, { x: w.x - 2, y: w.y });
    s = play(s, { type: 'useItem', heroId: 'kael', itemId: 'ward_token', targetId: 'sylra' });
    expect(s.units['kael']!.inventory).not.toContain('ward_token');
    expect(s.units['sylra']!.inventory).toContain('ward_token');
    s = play(s, { type: 'endActivation', heroId: 'kael' });
    expect(s.flags['rescued']).toBeUndefined(); // only the carrier lifts
    s = play(s, { type: 'endActivation', heroId: 'sylra' });
    expect(s.flags['rescued']).toBe(1);
    expect(Object.values(s.objects).filter((o) => o.kind === 'wounded')).toHaveLength(1);
  });

  it('ticks the clock twice a Hollow turn while an archer holds the caravan, and brings in archers at its end', () => {
    let s = createGame({ seed: 3, owners: { kael: 'p', sylra: 'p' }, mapId: 'rellegar_rest', heroes: ['kael', 'sylra'] });
    const archers = () => Object.values(s.units).filter((u) => u.defId === 'goblin_archer' && !u.dead);
    for (const u of archers().slice(1)) u.dead = true;
    for (const u of Object.values(s.units)) if (u.side === 'hero') Object.assign(u, { x: 14, y: 12 }); // far away, in the clearing
    Object.assign(s.units['sylra']!, { x: 13, y: 12 });
    Object.assign(archers()[0]!, { x: 5, y: 23, rooted: true });
    expect(getMap('rellegar_rest').areaAt(5, 23)).toBe('caravan');
    s = pass(s);
    expect(s.clock).toEqual({ progress: 2, limit: 7 });
    expect(archers().length).toBe(2); // one came in: the group of two heroes holds two
  });

  it('lets the first hero choose who escorts for free in round 1, and sends idle archers to the caravan', () => {
    let s = createGame({ seed: 3, owners: { kael: 'p', sylra: 'p' }, mapId: 'rellegar_rest', heroes: ['kael', 'sylra'] });
    const ap = s.units['kael']!.ap;
    s = play(s, { type: 'useItem', heroId: 'kael', itemId: 'ward_token', targetId: 'sylra' });
    expect(s.units['kael']!.ap).toBe(ap);
    for (const u of Object.values(s.units)) if (u.side === 'hero') Object.assign(u, { x: 14, y: 12 });
    Object.assign(s.units['sylra']!, { x: 13, y: 12 });
    const far = (st: GameState) => Math.min(...Object.values(st.units).filter((u) => u.defId === 'goblin_archer' && !u.dead).map((u) => 21 - u.y));
    const before = far(s);
    s = pass(s);
    expect(far(s)).toBeLessThan(before);
  });

  it('is played by the bot: the carrier reaches the wounded', () => {
    const { state } = autoplay(createGame({ seed: 2, owners: { kael: 'p', sylra: 'p', eldric: 'p' }, mapId: 'rellegar_rest', heroes: ['kael', 'sylra', 'eldric'] }), { maxCommands: 3000 });
    expect(['victory', 'defeat']).toContain(state.phase);
    expect(Number(state.flags['rescued'])).toBeGreaterThan(0);
  });

  it('is won when no hound is left', () => {
    let s = createGame({ seed: 3, owners: { kael: 'p', sylra: 'p' }, mapId: 'rellegar_rest', heroes: ['kael', 'sylra'] });
    s = play(s, { type: 'debug', op: 'killEnemies' });
    expect(s.phase).toBe('victory');
    s.flags['rescued'] = 2;
    const r = missionReport(s)!;
    expect(r.rescued).toBe(2);
    expect(r.party['kael']!.inventory).not.toContain('ward_token');
  });
});
