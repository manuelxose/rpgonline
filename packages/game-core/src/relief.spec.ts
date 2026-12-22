import { describe, expect, it } from 'vitest';
import { applyCommand, createGame, howl, turnBlock } from './engine';
import { getMap } from './map';
import { attackDiceOf, defenseDiceOf, maxHpOf, movementOf } from './stats';
import { ABILITIES } from './content/abilities';
import { UNIT_DEFS } from './content/units';
import { computeReach } from './pathfinding';
import { missionReport } from './campaign-book';
import { redactState } from './redact';
import { autoplay } from './bot';
import { validateMapDef } from './validate-map';
import { ESCORT } from './content/acolyte-road';
import type { GameCommand, GameState } from './types';

const play = (s: GameState, command: GameCommand) => { const r = applyCommand(s, 'p', command, { debug: true }); expect(r.ok, JSON.stringify(r)).toBe(true); return r.state; };
const pass = (s: GameState) => { for (const h of Object.values(s.units).filter((u) => u.side === 'hero' && !u.activated && s.phase === 'heroes')) s = play(s, { type: 'endActivation', heroId: h.id }); return s; };

describe('escort and rescue (MissionDef.relief)', () => {
  it('is a valid map', () => expect(validateMapDef(ESCORT)).toEqual([]));

  it('sets the board: wounded per hero, tougher hounds, everyone awake, the token on the first hero', () => {
    const s = createGame({ seed: 3, owners: { kael: 'p', sylra: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra'] });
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
    let s = createGame({ seed: 3, owners: { kael: 'p', sylra: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra'] });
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
    let s = createGame({ seed: 3, owners: { kael: 'p', sylra: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra'] });
    const archers = () => Object.values(s.units).filter((u) => u.defId === 'goblin_archer' && !u.dead);
    for (const u of archers().slice(1)) u.dead = true;
    for (const u of Object.values(s.units)) if (u.side === 'hero') Object.assign(u, { x: 14, y: 12 }); // far away, in the clearing
    Object.assign(s.units['sylra']!, { x: 13, y: 12 });
    Object.assign(archers()[0]!, { x: 5, y: 23, rooted: true });
    expect(getMap('saradyn_escort').areaAt(5, 23)).toBe('caravan');
    s = pass(s);
    expect(s.clock).toEqual({ progress: 2, limit: 7 });
    expect(archers().length).toBe(3); // two came in: the group of two heroes holds three
  });

  it('lets the first hero choose who escorts for free in round 1, and sends idle archers to the caravan', () => {
    let s = createGame({ seed: 3, owners: { kael: 'p', sylra: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra'] });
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
    const { state } = autoplay(createGame({ seed: 2, owners: { kael: 'p', sylra: 'p', eldric: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra', 'eldric'] }), { maxCommands: 3000 });
    expect(['victory', 'defeat']).toContain(state.phase);
    expect(Number(state.flags['rescued'])).toBeGreaterThan(0);
  });

  it('plays monsters from their own sheets by act and rank (§15)', () => {
    const mk = (act?: 2) => createGame({ seed: 1, owners: { kael: 'p', sylra: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra'], act });
    const of = (s: ReturnType<typeof mk>, defId: string, captain: boolean) => Object.values(s.units).find((u) => u.defId === defId && !!u.captain === captain)!;
    const s1 = mk(), s2 = mk(2);
    expect(Object.values(s1.units).filter((u) => u.defId === 'goblin_archer').map((u) => !!u.captain).sort()).toEqual([false, false, true]);
    // the mission's own +2 on barghests rides on top of the sheet
    expect([of(s1, 'goblin_archer', false), of(s1, 'goblin_archer', true), of(s2, 'goblin_archer', false), of(s2, 'goblin_archer', true)].map(maxHpOf)).toEqual([2, 4, 4, 6]);
    expect([of(s1, 'barghest', false), of(s1, 'barghest', true), of(s2, 'barghest', false), of(s2, 'barghest', true)].map(maxHpOf)).toEqual([6, 8, 8, 10]);
    expect(attackDiceOf(of(s2, 'goblin_archer', true), ABILITIES['goblin_arrow']!, s2)).toEqual(['ivory', 'amber', 'amber']);
    expect(attackDiceOf(of(s2, 'barghest', false), ABILITIES['barghest_bite']!, s2)).toEqual(['ivory', 'crimson']);
    // night hunter: the captain rolls one more light die against a hero who is not beside it
    const lead = of(s1, 'barghest', true), kael = s1.units['kael']!;
    expect(defenseDiceOf(lead, kael)).toEqual(['steel', 'ash']);
    expect(defenseDiceOf(lead, { ...kael, x: lead.x + 1, y: lead.y })).toEqual(['steel']);
    expect(defenseDiceOf(of(s1, 'barghest', false), kael)).toEqual(['steel']);
  });

  it('howls: heroes within 3 who fail Will tire, and a full Aliento turns it into harm', () => {
    const s = createGame({ seed: 5, owners: { kael: 'p', sylra: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra'] });
    const b = Object.values(s.units).find((u) => u.defId === 'barghest')!, kael = s.units['kael']!, sylra = s.units['sylra']!;
    Object.assign(kael, { x: b.x + 2, y: b.y, fatigue: 0 }); Object.assign(sylra, { x: b.x + 9, y: b.y + 9, fatigue: 0 });
    const attrs = UNIT_DEFS['kael']!.attributes!, will = attrs.will;
    attrs.will = -1; // no roll can pass
    try { howl({ s, map: getMap(s.mapId), events: [] } as never, b); } finally { attrs.will = will; }
    expect([kael.fatigue, sylra.fatigue]).toEqual([1, 0]);
  });

  it('lets a slippery goblin run through a hero, never a barghest', () => {
    const s = createGame({ seed: 5, owners: { kael: 'p', sylra: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra'] });
    const map = getMap(s.mapId), g = Object.values(s.units).find((u) => u.defId === 'goblin_archer')!, b = Object.values(s.units).find((u) => u.defId === 'barghest')!;
    Object.assign(s.units['kael']!, { x: 4, y: 4 });
    const enters = (m: typeof g) => { const at = { x: m.x, y: m.y }; Object.assign(m, { x: 3, y: 4 }); const ok = computeReach(s, map, m, 1).has(4 * map.width + 4); Object.assign(m, at); return ok; };
    Object.assign(g, { x: 6, y: 3 });
    expect([enters(g), enters(b)]).toEqual([true, false]);
  });

  it('plays in initiative order: heroes open the board, then everyone by roll, allies in a row sharing the turn (§5)', () => {
    let s = createGame({ seed: 3, owners: { kael: 'p', sylra: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra'] });
    expect(s.order!.slice(0, 2).sort()).toEqual(['kael', 'sylra']); // round 1 is the party's
    expect(s.order!.length).toBe(Object.values(s.units).filter((u) => u.side === 'hero' || u.awake).length);
    s = pass(s);
    expect(s.round).toBe(2);
    const side = (id: string) => s.units[id]!.side, order = s.order!;
    // every monster group stands together, and the order is the same next round
    for (const k of ['goblin_archer', 'barghest']) { const at = order.map((id, i) => (s.units[id]!.defId === k ? i : -1)).filter((i) => i >= 0); expect(at[at.length - 1]! - at[0]!).toBe(at.length - 1); }
    const block = turnBlock(s);
    expect(block.length).toBeGreaterThan(0);
    // whoever is ahead of the block has already played; a hero behind a monster waits
    expect(order.slice(0, order.indexOf(block[0]!)).every((id) => side(id) === 'enemy')).toBe(true);
    const late = order.slice(order.indexOf(block[block.length - 1]!) + 1).find((id) => side(id) === 'hero');
    if (late) expect(applyCommand(s, 'p', { type: 'activate', heroId: late }).ok).toBe(false);
    const again = pass(s);
    expect(again.order!.filter((id) => s.units[id])).toEqual(order.filter((id) => !again.units[id]!.dead));
  });

  it('is won when no hound is left', () => {
    let s = createGame({ seed: 3, owners: { kael: 'p', sylra: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra'] });
    s = play(s, { type: 'debug', op: 'killEnemies' });
    expect(s.phase).toBe('victory');
    s.flags['rescued'] = 2;
    const r = missionReport(s)!;
    expect(r.rescued).toBe(2);
    expect(r.party['kael']!.inventory).not.toContain('ward_token');
    expect(r.npcs).toBeUndefined();
  });

  it('reports how the escorted ended: led out, dead or still there', () => {
    const s = createGame({ seed: 3, owners: { kael: 'p' }, mapId: 'saradyn_escort', heroes: ['kael'] }), npc = { ...s.units['kael']!, side: 'npc' as const, hp: 3, maxHp: 6 };
    s.phase = 'defeat';
    s.units['out'] = { ...npc, id: 'out', dead: true, escaped: true };
    s.units['fallen'] = { ...npc, id: 'fallen', dead: true };
    s.units['here'] = { ...npc, id: 'here' };
    expect(missionReport(s)!.npcs).toEqual({ out: { hp: 3, max: 6 }, fallen: { hp: 0, max: 6 }, here: { hp: 3, max: 6 } });
  });
});
