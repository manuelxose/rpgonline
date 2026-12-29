import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Client, type Room } from '@colyseus/sdk';
import { matchMaker } from '@colyseus/core';
import { ABILITIES, BEASTS, HEROES, createGame, registerMap, type ArrivalState, type GameEvent, type GameState, type LobbyState, type UpdateMessage, type WelcomeMessage } from '@aoth/game-core';
import { arena } from '../../../packages/game-core/src/tools/arena';
import { createServer } from './main';
import { CryptRoom } from './crypt-room';

process.env.AOTH_DEBUG = '1';
const PORT = 2591;
let server: ReturnType<typeof createServer>;
const url = `http://localhost:${PORT}`;

beforeAll(async () => {
  CryptRoom.arrivalWait = 0; // the entrance has its own tests below
  server = createServer();
  await server.listen(PORT, '127.0.0.1');
});
afterAll(async () => {
  await server.gracefullyShutdown(false);
});

/** Collects messages so tests can await the next one of a type. */
function inbox(room: Room) {
  const queues = new Map<string, unknown[]>();
  const waiters = new Map<string, ((v: unknown) => void)[]>();
  for (const t of ['welcome', 'lobby', 'update', 'rejected', 'duplicate', 'notice', 'arrival']) {
    room.onMessage(t, (m: unknown) => {
      const w = waiters.get(t);
      if (w?.length) w.shift()!(m);
      else (queues.get(t) ?? queues.set(t, []).get(t)!).push(m);
    });
  }
  return {
    next<T>(t: string, timeout = 4000): Promise<T> {
      const q = queues.get(t);
      if (q?.length) return Promise.resolve(q.shift() as T);
      return new Promise<T>((res, rej) => {
        const list = waiters.get(t) ?? waiters.set(t, []).get(t)!;
        const take = (v: unknown) => { clearTimeout(timer); res(v as T); };
        const timer = setTimeout(() => { list.splice(list.indexOf(take), 1); rej(new Error(`timeout waiting ${t}`)); }, timeout);
        list.push(take);
      });
    },
    drain(t: string) { queues.set(t, []); },
  };
}

async function lobbyWith(n: number) {
  const host = new Client(url);
  const rooms: Room[] = [];
  const boxes: ReturnType<typeof inbox>[] = [];
  const r0 = await host.create('crypt', { nickname: 'Anfitrión' });
  rooms.push(r0); boxes.push(inbox(r0));
  for (let i = 1; i < n; i++) {
    const r = await new Client(url).joinById(r0.roomId, { nickname: `J${i}` });
    rooms.push(r); boxes.push(inbox(r));
  }
  return { rooms, boxes, code: r0.roomId };
}

const heroes = ['kael', 'sylra', 'eldric', 'maelis'];
let cmdSeq = 0;
const cmd = (room: Room, command: unknown, id = `c${++cmdSeq}`) => { room.send('cmd', { id, command }); return id; };

async function startGame(rooms: Room[], boxes: ReturnType<typeof inbox>[]) {
  heroes.forEach((h, i) => rooms[i % rooms.length].send('lobby', { action: 'claim', heroId: h }));
  for (let i = 1; i < rooms.length; i++) rooms[i].send('lobby', { action: 'ready', ready: true });
  await new Promise((r) => setTimeout(r, 150));
  for (const b of boxes) b.drain('update');
  rooms[0].send('lobby', { action: 'start', seed: 99 });
  const ups = await Promise.all(boxes.map((b) => b.next<UpdateMessage>('update')));
  return ups;
}

const REFERENCE = 'reference-2026-12-22';
describe('dice authority', () => {
  /** Kael strikes a guard put beside him; every client's own copy of the attack. */
  async function duel(rooms: Room[], boxes: ReturnType<typeof inbox>[]) {
    const foe = 'e1_hollow_guard';
    for (const [unitId, cell] of [['kael', { x: 3, y: 13 }], [foe, { x: 3, y: 12 }]] as const) {
      cmd(rooms[0], { type: 'debug', op: 'place', unitId, cell });
      await Promise.all(boxes.map((b) => b.next<UpdateMessage>('update')));
    }
    const id = cmd(rooms[0], { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: foe }, breakdown: { attackDice: [{ die: 'rojo', face: 0 }] }, dice: REFERENCE });
    const ups = await Promise.all(boxes.map((b) => b.next<UpdateMessage>('update')));
    return { id, snap: ups[0].snapshot, attacks: ups.map((u) => u.events.filter((e): e is Extract<GameEvent, { type: 'attack' }> => e.type === 'attack')) };
  }
  it('the server throws once, everybody sees the same faces, and what a client says about dice is ignored', async () => {
    const { rooms, boxes } = await lobbyWith(2);
    rooms[0].send('lobby', { action: 'start', dice: REFERENCE }); // the other player is not ready, and the field means nothing
    await boxes[0].next('notice'); // refused; waited for, since the other player's messages come by another socket
    const start = await startGame(rooms, boxes);
    expect(start[0].snapshot.dice).toBeUndefined();
    const { id, snap, attacks } = await duel(rooms, boxes);
    expect(attacks[0]).toHaveLength(1);
    expect(attacks[1]).toEqual(attacks[0]);
    expect(attacks[0][0].breakdown.profile).toBe('ashes-1');
    expect(attacks[0][0].breakdown.attackDice[0].die).toBe('ivory');
    expect(snap.rngState).toBe(0); // the next result never leaves the server
    // the same command again throws nothing
    rooms[0].send('cmd', { id, command: { type: 'activate', heroId: 'kael' } });
    expect((await boxes[0].next<{ cmdId: string }>('duplicate')).cmdId).toBe(id);
    for (const r of rooms) await r.leave();
  });
  it('the experimental profile is a switch of the development server', async () => {
    process.env.AOTH_DICE = REFERENCE;
    try {
      const { rooms, boxes } = await lobbyWith(1);
      const start = await startGame(rooms, boxes);
      expect(start[0].snapshot.dice).toBe(REFERENCE);
      const { attacks } = await duel(rooms, boxes);
      expect(attacks[0][0].breakdown.profile).toBe(REFERENCE);
      expect(attacks[0][0].breakdown.attackDice.map((r) => r.die)).toContain('azul');
      await rooms[0].leave();
    } finally { delete process.env.AOTH_DICE; }
  });
});

describe('CryptRoom (authoritative multiplayer)', () => {
  it('creates a private room with an invitation code and lets 3 more players join', async () => {
    const { rooms, boxes, code } = await lobbyWith(4);
    expect(code).toMatch(/^[A-Z2-9]{5}$/);
    const welcome = await boxes[3].next<WelcomeMessage>('welcome');
    expect(welcome.lobby.players).toHaveLength(4);
    await expect(new Client(url).joinById(code, {})).rejects.toBeTruthy(); // full
    await Promise.all(rooms.map((r) => r.leave()));
  });

  it('starts with 4 owners, synchronises moves and rejects unauthorized control', async () => {
    const { rooms, boxes } = await lobbyWith(4);
    const ups = await startGame(rooms, boxes);
    const owners = ups[0].snapshot.owners;
    expect(new Set(Object.values(owners)).size).toBe(4);
    expect(ups.every((u) => u.revision === ups[0].revision)).toBe(true);
    // player 1 controls sylra only: moving kael is rejected
    const bad = cmd(rooms[1], { type: 'move', heroId: 'kael', to: { x: 2, y: 14 } });
    const rej = await boxes[1].next<{ cmdId: string; error: string }>('rejected');
    expect(rej.cmdId).toBe(bad);
    // host moves kael: every client receives identical position and revision
    cmd(rooms[0], { type: 'move', heroId: 'kael', to: { x: 2, y: 13 } });
    const after = await Promise.all(boxes.map((b) => b.next<UpdateMessage>('update')));
    for (const u of after) {
      expect(u.snapshot.units.kael).toMatchObject({ x: 2, y: 13 });
      expect(u.revision).toBe(after[0].revision);
    }
    await Promise.all(rooms.map((r) => r.leave()));
  });

  it('plays the heroes that were claimed, refuses a third of one archetype and fills the party to four', async () => {
    const { rooms, boxes } = await lobbyWith(2);
    for (const heroId of ['torvald', 'jarek', 'kael']) rooms[0].send('lobby', { action: 'claim', heroId });
    expect(await boxes[0].next<unknown>('notice')).toBeTruthy(); // Kael would be the third warrior
    rooms[1].send('lobby', { action: 'claim', heroId: 'vesna' });
    rooms[1].send('lobby', { action: 'ready', ready: true });
    await new Promise((r) => setTimeout(r, 150));
    rooms[0].send('lobby', { action: 'start', seed: 7 });
    const [a, b] = await Promise.all(boxes.map((x) => x.next<UpdateMessage>('update')));
    const party = Object.values(a.snapshot.units).filter((u) => u.side === 'hero').map((u) => u.id);
    expect(party).toHaveLength(4);
    expect(party).toEqual(expect.arrayContaining(['torvald', 'jarek', 'vesna']));
    expect(party).not.toContain('kael');
    expect(a.snapshot.owners['torvald']).not.toBe(a.snapshot.owners['vesna']);
    expect(b.snapshot.units).toEqual(a.snapshot.units);
    await Promise.all(rooms.map((r) => r.leave()));
  });

  it('the siege reaches both players alike: floors, chains, gates, reinforcements and the breach', async () => {
    const { rooms, boxes } = await lobbyWith(2);
    for (let i = 0; i < 4; i++) rooms[i % 2].send('lobby', { action: 'claim', heroId: heroes[i] });
    rooms[1].send('lobby', { action: 'ready', ready: true });
    await new Promise((r) => setTimeout(r, 150));
    for (const b of boxes) b.drain('update');
    rooms[1].send('lobby', { action: 'mission', mapId: 'raven_pass' }); // only the host chooses
    rooms[0].send('lobby', { action: 'mission', mapId: 'broken_tower' });
    rooms[0].send('lobby', { action: 'mission', mapId: 'constructor' }); // and only what exists
    rooms[0].send('lobby', { action: 'start', seed: 5 });
    let seen = await Promise.all(boxes.map((b) => b.next<UpdateMessage>('update')));
    const both = async (room: Room, command: unknown) => { cmd(room, command); seen = await Promise.all(boxes.map((b) => b.next<UpdateMessage>('update', 15000))); return seen[0].snapshot; };
    expect(seen[1].snapshot.mapId).toBe('broken_tower');
    const walk = { x: 20, y: 17, z: 1 };
    await both(rooms[0], { type: 'debug', op: 'place', unitId: 'kael', cell: { x: 10, y: 20 } });
    let s = await both(rooms[0], { type: 'interact', heroId: 'kael', objectId: 'palanca_a' });
    const gates = (x: typeof s) => ['gate_8_12', 'gate_15_22', 'gate_25_12'].map((id) => x.objects[id].state);
    expect(gates(s).filter((g) => g === 'closed')).toHaveLength(1); // which one is dealt anew each game
    expect(gates(seen[1].snapshot)).toEqual(gates(s));
    await both(rooms[0], { type: 'endActivation', heroId: 'kael' });
    const before = Object.keys(s.units).length;
    for (let i = 0; i < 6 && !s.fired?.includes('boquete'); i++) {
      await both(rooms[0], { type: 'debug', op: 'healParty' });
      if (!s.gone?.includes('20,17,1')) s = await both(rooms[0], { type: 'debug', op: 'place', unitId: 'kael', cell: walk });
      // nobody closes the round over the other player's heroes
      for (const h of ['sylra', 'maelis']) if (!s.units[h].activated) s = await both(rooms[1], { type: 'endActivation', heroId: h });
      s = await both(rooms[0], { type: 'endRound' });
    }
    expect(Object.keys(s.units).length).toBeGreaterThan(before);
    for (const { snapshot } of seen) {
      expect(snapshot.gone).toContain('20,17,1');
      expect(snapshot.terrain?.['22,16']).toBe('s');
      expect([snapshot.units['kael'].x, snapshot.units['kael'].y, snapshot.units['kael'].z ?? 0]).toEqual([20, 17, 0]);
    }
    expect(seen[1].snapshot.units).toEqual(seen[0].snapshot.units);
    await Promise.all(rooms.map((r) => r.leave()));
  }, 60000);

  it('plays Rellegar\'s archives: a flight taken by one is seen by the other, and nobody is told what the pool hides', async () => {
    const { rooms, boxes } = await lobbyWith(2);
    heroes.forEach((h, i) => rooms[i % 2].send('lobby', { action: 'claim', heroId: h }));
    rooms[1].send('lobby', { action: 'ready', ready: true });
    await new Promise((r) => setTimeout(r, 150));
    rooms[0].send('lobby', { action: 'start', seed: 7, mapId: 'rellegar_archives' });
    const [a, b] = await Promise.all(boxes.map((x) => x.next<UpdateMessage>('update')));
    expect(a.snapshot.mapId).toBe('rellegar_archives');
    expect(b.snapshot).toEqual(a.snapshot);
    expect(Object.values(a.snapshot.objects).filter((o) => o.look === 'sunken' && o.holds)).toEqual([]);
    cmd(rooms[0], { type: 'debug', op: 'place', unitId: 'kael', cell: { x: 8, y: 15 } });
    await Promise.all(boxes.map((x) => x.next<UpdateMessage>('update')));
    cmd(rooms[0], { type: 'move', heroId: 'kael', to: { x: 8, y: 18 } });
    const seen = await Promise.all(boxes.map((x) => x.next<UpdateMessage>('update')));
    for (const u of seen) expect(u.snapshot.units['kael']).toMatchObject({ x: 8, y: 18 });
    await Promise.all(rooms.map((r) => r.leave()));
  });

  it('plays the crimson liturgy: a seal broken by one is out for both, the rite only grows on the server, and whoever comes back finds it where it was', async () => {
    const { rooms, boxes } = await lobbyWith(2);
    heroes.forEach((h, i) => rooms[i % 2].send('lobby', { action: 'claim', heroId: h }));
    rooms[1].send('lobby', { action: 'ready', ready: true });
    await new Promise((r) => setTimeout(r, 150));
    rooms[0].send('lobby', { action: 'start', seed: 7, mapId: 'crimson_liturgy' });
    let [a, b] = await Promise.all(boxes.map((x) => x.next<UpdateMessage>('update')));
    const both = async () => { [a, b] = await Promise.all(boxes.map((x) => x.next<UpdateMessage>('update'))); expect(b.snapshot).toEqual(a.snapshot); return a.snapshot; };
    cmd(rooms[0], { type: 'debug', op: 'place', unitId: 'maelis', cell: { x: 5, y: 7 } });
    await both();
    const dawn = async () => { for (const heroId of ['sylra', 'maelis']) { cmd(rooms[1], { type: 'endActivation', heroId }); await both(); } cmd(rooms[0], { type: 'endRound' }); return both(); };
    for (let i = 0; i < 9 && a.snapshot.objects['seal_font']!.state !== 'open'; i++) { // the second player's own hero, one test per action
      if (a.snapshot.units['maelis']!.ap < 1) await dawn();
      cmd(rooms[1], { type: 'interact', heroId: 'maelis', objectId: 'seal_font' });
      await both();
    }
    expect(a.snapshot.objects).toMatchObject({ seal_font: { state: 'open' }, seal_grave: { state: 'closed' }, gate_18_10: { state: 'closed' } });
    const s = await dawn(), told = s.clock!.progress, token = rooms[1].reconnectionToken;
    expect(s.phase).toBe('heroes');
    await rooms[1].leave(false);
    const again = await new Client(url).reconnect(token), w = await inbox(again).next<WelcomeMessage>('welcome');
    expect(w.snapshot).toEqual(s);
    expect(w.snapshot!.clock!.progress).toBe(told);
    await again.leave();
    await rooms[0].leave();
  });

  it('the last seal of the liturgy, tried by two players at once, opens the sanctuary exactly once', async () => {
    const { rooms, boxes } = await lobbyWith(2);
    heroes.forEach((h, i) => rooms[i % 2].send('lobby', { action: 'claim', heroId: h }));
    rooms[1].send('lobby', { action: 'ready', ready: true });
    await new Promise((r) => setTimeout(r, 150));
    let last!: UpdateMessage['snapshot'];
    const events: UpdateMessage['events'] = [], pair = [['kael', 0], ['sylra', 1]] as const, settle = () => new Promise((r) => setTimeout(r, 90));
    rooms[0].onMessage('update', (u: UpdateMessage) => { last = u.snapshot; events.push(...u.events); });
    rooms[0].send('lobby', { action: 'start', seed: 11, mapId: 'crimson_liturgy' });
    await settle();
    for (const [seal, cells] of [['seal_font', [[5, 7], [4, 6]]], ['seal_grave', [[5, 24], [4, 23]]], ['seal_deep', [[32, 12], [31, 11]]]] as const) {
      for (const [i, [heroId, r]] of pair.entries()) cmd(rooms[r], { type: 'debug', op: 'place', unitId: heroId, cell: { x: cells[i]![0], y: cells[i]![1] } });
      await settle();
      for (let i = 0; i < 12 && last.objects[seal]!.state !== 'open'; i++) {
        for (const [heroId, r] of pair) cmd(rooms[r], { type: 'interact', heroId, objectId: seal }); // both at the same instant: the server takes them one after the other
        await settle();
        if (last.objects[seal]!.state === 'open') break;
        for (const heroId of ['sylra', 'maelis']) cmd(rooms[1], { type: 'endActivation', heroId });
        await settle();
        cmd(rooms[0], { type: 'endRound' });
        await settle();
        await settle();
      }
      expect(last.objects[seal]!.state).toBe('open');
      expect(events.filter((e) => e.type === 'object' && e.objectId === seal && e.state === 'open')).toHaveLength(1);
    }
    expect(last.objects['gate_18_10']!.state).toBe('open');
    expect(events.filter((e) => e.type === 'object' && e.objectId === 'gate_18_10')).toHaveLength(1);
    await Promise.all(rooms.map((r) => r.leave()));
  });

  it('plays the ford: either of two players says which bundle the river takes, and only then is it shown', async () => {
    const { rooms, boxes } = await lobbyWith(2);
    heroes.forEach((h, i) => rooms[i % 2].send('lobby', { action: 'claim', heroId: h }));
    rooms[1].send('lobby', { action: 'ready', ready: true });
    await new Promise((r) => setTimeout(r, 150));
    rooms[0].send('lobby', { action: 'start', seed: 7, mapId: 'rellegar_ford' });
    const [first] = await Promise.all(boxes.map((x) => x.next<UpdateMessage>('update')));
    const bundles = Object.values(first.snapshot.objects).filter((o) => o.pool === 'fardos');
    expect(bundles).toHaveLength(5);
    expect(bundles.filter((o) => o.holds)).toEqual([]);
    cmd(rooms[1], { type: 'mark', objectId: 'bundle_ford' });
    for (const u of await Promise.all(boxes.map((x) => x.next<UpdateMessage>('update')))) expect(u.snapshot.marked).toBe('bundle_ford');
    for (const heroId of ['sylra', 'maelis']) { // the second player's own; the round does not close over them
      cmd(rooms[1], { type: 'endActivation', heroId });
      await Promise.all(boxes.map((x) => x.next<UpdateMessage>('update')));
    }
    cmd(rooms[0], { type: 'endRound' });
    for (const u of await Promise.all(boxes.map((x) => x.next<UpdateMessage>('update')))) {
      expect(u.snapshot.objects['bundle_ford']).toMatchObject({ x: 25, y: 29, state: 'closed', holds: expect.any(String) });
      expect(Object.values(u.snapshot.objects).filter((o) => o.pool === 'fardos' && o.holds)).toHaveLength(1);
    }
    await Promise.all(rooms.map((r) => r.leave()));
  });

  it('plays the bridge of Caladen: only whoever has just ended a turn orders the guards, both see it, and a dropped player finds them where they stood', async () => {
    const { rooms, boxes } = await lobbyWith(2);
    heroes.forEach((h, i) => rooms[i % 2].send('lobby', { action: 'claim', heroId: h }));
    rooms[1].send('lobby', { action: 'ready', ready: true });
    await new Promise((r) => setTimeout(r, 150));
    rooms[0].send('lobby', { action: 'start', seed: 7, mapId: 'cruce_2' });
    const both = () => Promise.all(boxes.map((x) => x.next<UpdateMessage>('update'))), refused = async (i: number, command: unknown) => { cmd(rooms[i]!, command); await boxes[i]!.next('rejected'); };
    const [first] = await both(), guard = Object.values(first!.snapshot.units).find((u) => u.levy)!, to = { x: guard.x + 1, y: guard.y };
    expect(first!.snapshot.bulwark).toMatchObject({ hp: 22, max: 22 });
    await refused(1, { type: 'order', heroId: 'sylra', unitId: guard.id, to }); // not before one of theirs is done
    cmd(rooms[1]!, { type: 'endActivation', heroId: 'sylra' });
    for (const u of await both()) expect(u.snapshot.levy).toEqual({ by: 'sylra' });
    await refused(0, { type: 'order', heroId: 'sylra', unitId: guard.id, to }); // another player's hero
    await refused(0, { type: 'order', heroId: 'kael', unitId: guard.id, to }); // or one of their own that has not played
    cmd(rooms[1]!, { type: 'order', heroId: 'sylra', unitId: guard.id, to });
    for (const u of await both()) expect(u.snapshot.units[guard.id]).toMatchObject(to);
    const token = rooms[1]!.reconnectionToken;
    await rooms[1]!.leave(false);
    const again = await new Client(url).reconnect(token), box = inbox(again), w = await box.next<WelcomeMessage>('welcome');
    expect(w.snapshot!.units[guard.id]).toMatchObject(to);
    expect(w.snapshot!.levy).toEqual({ by: 'sylra', begun: true });
    cmd(again, { type: 'dismiss', heroId: 'sylra' });
    expect((await box.next<UpdateMessage>('update')).snapshot.levy).toMatchObject({ spent: true });
    await again.leave();
    await rooms[0]!.leave();
  });

  it('ignores duplicate command ids', async () => {
    const { rooms, boxes } = await lobbyWith(1);
    await startGame(rooms, boxes);
    cmd(rooms[0], { type: 'move', heroId: 'kael', to: { x: 2, y: 13 } }, 'same-id');
    const u1 = await boxes[0].next<UpdateMessage>('update');
    cmd(rooms[0], { type: 'move', heroId: 'kael', to: { x: 2, y: 12 } }, 'same-id');
    const dup = await boxes[0].next<{ cmdId: string }>('duplicate');
    expect(dup.cmdId).toBe('same-id');
    cmd(rooms[0], { type: 'activate', heroId: 'kael' });
    const u2 = await boxes[0].next<UpdateMessage>('update');
    expect(u2.snapshot.units.kael).toMatchObject({ x: 2, y: 13 });
    expect(u2.revision).toBe(u1.revision + 1);
    await rooms[0].leave();
  });

  it('serialises simultaneous actions without corrupting state', async () => {
    const { rooms, boxes } = await lobbyWith(2);
    await startGame(rooms, boxes);
    // both players try to start an activation at the same time: only one sequence may run
    cmd(rooms[0], { type: 'move', heroId: 'kael', to: { x: 2, y: 13 } });
    cmd(rooms[1], { type: 'move', heroId: 'sylra', to: { x: 3, y: 13 } });
    const first = await boxes[0].next<UpdateMessage>('update');
    const rej = await boxes[1].next<{ error: string }>('rejected');
    expect(rej.error).toMatch(/Termina primero/);
    expect(first.snapshot.activeHeroId).toBe('kael');
    expect(first.snapshot.units.sylra).toMatchObject({ x: 3, y: 15 });
    await Promise.all(rooms.map((r) => r.leave()));
  });

  it('identical dice results reach every player', async () => {
    const { rooms, boxes } = await lobbyWith(2);
    await startGame(rooms, boxes);
    cmd(rooms[0], { type: 'debug', op: 'skipToBoss' });
    await Promise.all(boxes.map((b) => b.next<UpdateMessage>('update')));
    cmd(rooms[1], { type: 'ability', heroId: 'sylra', abilityId: 'precise_shot', target: { unitId: 'e10_varkhul' } });
    const ups = await Promise.all(boxes.map((b) => b.next<UpdateMessage>('update')));
    const a0 = ups[0].events.find((e) => e.type === 'attack');
    const a1 = ups[1].events.find((e) => e.type === 'attack');
    expect(a0).toBeTruthy();
    expect(a0).toEqual(a1);
    expect(ups[0].snapshot.units.e10_varkhul.hp).toBe(ups[1].snapshot.units.e10_varkhul.hp);
    expect(ups[0].snapshot.rngState).toBe(0); // RNG never leaves the server
    await Promise.all(rooms.map((r) => r.leave()));
  });

  it('a dropped player reconnects to the same session and keeps hero ownership', async () => {
    const { rooms, boxes } = await lobbyWith(2);
    await startGame(rooms, boxes);
    const token = rooms[1].reconnectionToken;
    const sid = rooms[1].sessionId;
    boxes[0].drain('lobby');
    await rooms[1].leave(false); // abrupt disconnect
    const lob = await boxes[0].next<LobbyState>('lobby');
    expect(lob.players.find((p) => p.id === sid)?.connected).toBe(false);
    const again = await new Client(url).reconnect(token);
    const box = inbox(again);
    const w = await box.next<WelcomeMessage>('welcome');
    expect(again.sessionId).toBe(sid);
    expect(w.snapshot?.owners.sylra).toBe(sid);
    cmd(again, { type: 'move', heroId: 'sylra', to: { x: 3, y: 13 } });
    const u = await box.next<UpdateMessage>('update');
    expect(u.snapshot.units.sylra).toMatchObject({ x: 3, y: 13 });
    await again.leave();
    await rooms[0].leave();
  });

  it('zones and held reactions belong to their owner, reach everyone and survive a reconnection', async () => {
    const reaction = HEROES.maelis.abilities.find((x) => ABILITIES[x]?.kind === 'reaction')!;
    const { rooms, boxes } = await lobbyWith(2); // host: kael, eldric · guest: sylra, maelis
    await startGame(rooms, boxes);
    const bad = cmd(rooms[0], { type: 'hold', heroId: 'maelis', abilityId: reaction, on: true });
    expect((await boxes[0].next<{ cmdId: string }>('rejected')).cmdId).toBe(bad);
    cmd(rooms[1], { type: 'ability', heroId: 'maelis', abilityId: 'moving_sanctuary', target: {} });
    const [a, b] = await Promise.all(boxes.map((x) => x.next<UpdateMessage>('update')));
    expect(a.snapshot.zones?.map((z) => [z.kind, z.by])).toEqual([['sanctuary', 'maelis']]);
    expect(b.snapshot.zones).toEqual(a.snapshot.zones);
    cmd(rooms[1], { type: 'hold', heroId: 'maelis', abilityId: reaction, on: true });
    expect((await boxes[1].next<UpdateMessage>('update')).snapshot.units.maelis.held).toEqual([reaction]);
    const token = rooms[1].reconnectionToken;
    await rooms[1].leave(false);
    const again = await new Client(url).reconnect(token);
    const w = await inbox(again).next<WelcomeMessage>('welcome');
    expect(w.snapshot?.zones).toEqual(a.snapshot.zones);
    expect(w.snapshot?.units.maelis.held).toEqual([reaction]);
    await again.leave();
    await rooms[0].leave();
  });

  it('plays the escort online: the host picks it, the acolyte changes hands and a dropped escort comes back to him', async () => {
    const { rooms, boxes } = await lobbyWith(2);
    rooms[1].send('lobby', { action: 'mission', mapId: 'saradyn_escort' }); // only the host chooses
    rooms[0].send('lobby', { action: 'mission', mapId: 'constructor' }); // and only among real missions
    rooms[0].send('lobby', { action: 'nickname', nickname: 'Ana' });
    let lob = await boxes[1].next<LobbyState>('lobby');
    while (lob.players[0]!.nickname !== 'Ana') lob = await boxes[1].next<LobbyState>('lobby');
    expect(lob.mapId).toBeUndefined();
    rooms[0].send('lobby', { action: 'mission', mapId: 'saradyn_escort' });
    const [first] = await startGame(rooms, boxes);
    expect(first!.snapshot.mapId).toBe('saradyn_escort');
    expect(first!.snapshot.units.kael!.inventory).toContain('ward_token');
    cmd(rooms[0], { type: 'useItem', heroId: 'kael', itemId: 'ward_token', targetId: 'sylra' });
    for (const b of boxes) expect((await b.next<UpdateMessage>('update')).snapshot.units.sylra!.inventory).toContain('ward_token');
    const token = rooms[1].reconnectionToken;
    await rooms[1].leave(false);
    const again = await new Client(url).reconnect(token), box = inbox(again), w = await box.next<WelcomeMessage>('welcome');
    expect(w.snapshot).toMatchObject({ mapId: 'saradyn_escort', clock: { progress: 0 } });
    expect(w.snapshot!.units.sylra!.inventory).toContain('ward_token');
    expect(Object.values(w.snapshot!.objects).filter((o) => o.kind === 'wounded')).toHaveLength(4);
    await again.leave();
    await rooms[0].leave();
  });

  it('a fight of the expansion bestiary reaches both players alike, with its floor marks, and a restart leaves none behind', async () => {
    const { rooms, boxes, code } = await lobbyWith(2);
    const [first] = await startGame(rooms, boxes);
    const def = arena('room_beasts', { enemies: ['forge_cinder', 'sump_larva', 'quarry_warden', 'thorn_beggar'].map((defId, i) => ({ defId, x: 8 + (i % 2) * 2, y: 3 + i * 2 })) });
    registerMap(def);
    const game = createGame({ seed: 3, owners: first.snapshot.owners, mapId: def.id });
    for (const u of Object.values(game.units)) u.awake = true;
    game.revision = first.revision + 1;
    (matchMaker.getLocalRoomById(code) as unknown as { game: GameState }).game = game;
    let marks = 0, beasts = 0, last = first;
    for (let round = 0; round < 6 && last.snapshot.phase === 'heroes'; round++) {
      for (const [i, room] of rooms.entries()) for (const [heroId, owner] of Object.entries(first.snapshot.owners)) {
        if (owner !== room.sessionId) continue;
        cmd(room, { type: 'endActivation', heroId });
        const outcome = await Promise.race([Promise.all(boxes.map((b) => b.next<UpdateMessage>('update'))), boxes[i].next('rejected').then(() => null)]).catch(() => null);
        if (!outcome) continue; // not this hero's turn
        expect(outcome[1].snapshot).toEqual(outcome[0].snapshot);
        marks += outcome[0].snapshot.marks?.length ?? 0; beasts += Object.values(outcome[0].snapshot.units).filter((u) => u.defId in BEASTS).length; last = outcome[0];
      }
    }
    expect(marks).toBeGreaterThan(0);
    expect(beasts).toBeGreaterThan(0);
    for (const b of boxes) b.drain('update');
    rooms[0].send('lobby', { action: 'restart' });
    const again = await boxes[0].next<UpdateMessage>('update');
    expect(again.snapshot.round).toBe(1);
    expect(again.snapshot.marks ?? []).toEqual([]);
    await Promise.all(rooms.map((r) => r.leave()));
  }, 30000);

  it('autoplay completes the dungeon and the host can return to the lobby', async () => {
    const { rooms, boxes } = await lobbyWith(1);
    await startGame(rooms, boxes);
    cmd(rooms[0], { type: 'debug', op: 'autoplay' });
    const u = await boxes[0].next<UpdateMessage>('update', 10000);
    expect(['victory', 'defeat']).toContain(u.snapshot.phase);
    // play again: a fresh expedition whose revision keeps increasing (clients drop lower revisions as stale)
    rooms[0].send('lobby', { action: 'restart' });
    const again = await boxes[0].next<UpdateMessage>('update');
    expect(again.snapshot.phase).toBe('heroes');
    expect(again.snapshot.round).toBe(1);
    expect(again.revision).toBeGreaterThan(u.revision);
    rooms[0].send('lobby', { action: 'returnToLobby' });
    let lob = await boxes[0].next<LobbyState>('lobby');
    while (lob.status !== 'lobby') lob = await boxes[0].next<LobbyState>('lobby');
    expect(lob.status).toBe('lobby');
    await rooms[0].leave();
  });
});

describe('party arrival', () => {
  beforeEach(() => { CryptRoom.arrivalWait = 30; });
  afterEach(() => { CryptRoom.arrivalWait = 0; vi.restoreAllMocks(); });
  const move = { type: 'move', heroId: 'kael', to: { x: 2, y: 13 } };

  it('waits for every board, starts once for all, and takes no command until it ends', async () => {
    const { rooms, boxes } = await lobbyWith(2);
    const [a, b] = await startGame(rooms, boxes);
    expect(a.arrival).toEqual(b.arrival);
    expect(a.arrival!.elapsed).toBeNull();
    expect(a.arrival!.entries.map((e) => e.hero)).toEqual(Object.values(a.snapshot.units).filter((u) => u.side === 'hero').map((u) => u.id));
    const id = a.arrival!.id;

    rooms[0].send('arrival', { id });
    rooms[1].send('arrival', { id: 'another-room-1' }); // stale or forged: ignored
    cmd(rooms[0], move);
    expect((await boxes[0].next<{ msg: { key: string } }>('rejected')).msg.key).toBe('arriving');
    await expect(boxes[0].next('arrival', 150)).rejects.toThrow('timeout');

    rooms[1].send('arrival', { id });
    const starts = await Promise.all(boxes.map((x) => x.next<ArrivalState>('arrival')));
    for (const s of starts) expect(s).toMatchObject({ id, elapsed: expect.any(Number), since: expect.any(Number) });
    expect(starts[0]!.since).toBe(starts[1]!.since); // one moment for all, however late each one reads it
    rooms[1].send('arrival', { id }); // a repeated ready does not start it again
    cmd(rooms[0], move);
    expect((await boxes[0].next<{ msg: { key: string } }>('rejected')).msg.key).toBe('arriving');

    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now + a.arrival!.duration * 1000);
    boxes[0].drain('update');
    cmd(rooms[0], move);
    const after = await boxes[0].next<UpdateMessage>('update');
    expect(after.arrival).toBeUndefined();
    expect(after.snapshot.units['kael']).toMatchObject({ x: 2, y: 13 });
    await expect(boxes[1].next('arrival', 150)).rejects.toThrow('timeout');
    await Promise.all(rooms.map((r) => r.leave()));
  });

  it('hands the running arrival to a player who comes back in the middle of it', async () => {
    const { rooms, boxes } = await lobbyWith(2);
    const [a] = await startGame(rooms, boxes);
    for (const r of rooms) r.send('arrival', { id: a.arrival!.id });
    await boxes[1].next('arrival');
    const token = rooms[1].reconnectionToken;
    rooms[1].reconnection.enabled = false;
    rooms[1].connection.close();
    await new Promise((r) => setTimeout(r, 300));
    const back = await new Client(url).reconnect(token);
    const welcome = await inbox(back).next<WelcomeMessage>('welcome');
    expect(welcome.arrival).toMatchObject({ id: a.arrival!.id, entries: a.arrival!.entries });
    expect(welcome.arrival!.elapsed).toBeGreaterThan(0.25);
    await Promise.all([rooms[0].leave(), back.leave()]);
  });

  it('does not wait for someone who left, nor play when everyone has animations off, and the lobby calls it off', async () => {
    const { rooms, boxes } = await lobbyWith(2);
    const [a] = await startGame(rooms, boxes);
    rooms[0].send('arrival', { id: a.arrival!.id });
    await rooms[1].leave();
    expect((await boxes[0].next<ArrivalState>('arrival')).elapsed).not.toBeNull();

    rooms[0].send('lobby', { action: 'restart', seed: 5 });
    boxes[0].drain('update');
    const again = (await boxes[0].next<UpdateMessage>('update')).arrival!;
    expect(again.id).not.toBe(a.arrival!.id);
    rooms[0].send('arrival', { id: again.id, skip: true });
    expect(await boxes[0].next('arrival')).toBeNull();

    rooms[0].send('lobby', { action: 'restart', seed: 7 });
    const cut = (await boxes[0].next<UpdateMessage>('update')).arrival!;
    rooms[0].send('arrival', { id: cut.id });
    expect(await boxes[0].next('arrival')).toMatchObject({ id: cut.id });
    rooms[0].send('arrival', { id: cut.id, skip: true }); // skipped half way
    expect(await boxes[0].next('arrival')).toBeNull();

    rooms[0].send('lobby', { action: 'restart', seed: 6 });
    const third = (await boxes[0].next<UpdateMessage>('update')).arrival!;
    rooms[0].send('lobby', { action: 'returnToLobby' });
    rooms[0].send('arrival', { id: third.id });
    await expect(boxes[0].next('arrival', 150)).rejects.toThrow('timeout');
    await rooms[0].leave();
  });

  it('starts without the players whose board never loads', async () => {
    CryptRoom.arrivalWait = 0.2;
    const { rooms, boxes } = await lobbyWith(2);
    await startGame(rooms, boxes);
    expect((await boxes[1].next<ArrivalState>('arrival')).elapsed).not.toBeNull();
    await Promise.all(rooms.map((r) => r.leave()));
  });
});
