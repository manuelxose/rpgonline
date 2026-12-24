import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, type Room } from '@colyseus/sdk';
import type { LobbyState, UpdateMessage, WelcomeMessage } from '@aoth/game-core';
import { createServer } from './main';

process.env.AOTH_DEBUG = '1';
const PORT = 2591;
let server: ReturnType<typeof createServer>;
const url = `http://localhost:${PORT}`;

beforeAll(async () => {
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
  for (const t of ['welcome', 'lobby', 'update', 'rejected', 'duplicate', 'notice']) {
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
        const timer = setTimeout(() => rej(new Error(`timeout waiting ${t}`)), timeout);
        (waiters.get(t) ?? waiters.set(t, []).get(t)!).push((v) => { clearTimeout(timer); res(v as T); });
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
    rooms[1].send('lobby', { action: 'map', mapId: 'raven_pass' }); // only the host chooses
    rooms[0].send('lobby', { action: 'map', mapId: 'broken_tower' });
    rooms[0].send('lobby', { action: 'map', mapId: 'constructor' }); // and only what exists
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
