import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, type Room } from '@colyseus/sdk';
import type { LobbyState, UpdateMessage, WelcomeMessage } from '@aoth/game-core';
import { createServer } from './main';
import { CryptRoom } from './crypt-room';
import { CampaignStore } from './store';

process.env.AOTH_DEBUG = '1';
const PORT = 2591;
let server: ReturnType<typeof createServer>;
const url = `http://localhost:${PORT}`;

beforeAll(async () => {
  CryptRoom.store = new CampaignStore(':memory:');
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
  it('campaign mode: only the host picks it; victory → next dungeon → each owner chooses an upgrade in camp', async () => {
    const { rooms, boxes } = await lobbyWith(2);
    rooms[1].send('lobby', { action: 'mode', mode: 'campaign' });
    await new Promise((r) => setTimeout(r, 100));
    rooms[0].send('lobby', { action: 'mode', mode: 'campaign' });
    let lob = await boxes[0].next<LobbyState>('lobby');
    while (lob.mode !== 'campaign') lob = await boxes[0].next<LobbyState>('lobby');
    expect(lob.mode).toBe('campaign');
    const [start] = await startGame(rooms, boxes);
    expect(start.snapshot.campaign?.index).toBe(0);
    expect(start.snapshot.mapId).toBe('crypt_of_ashes');

    rooms[0].send('lobby', { action: 'nextDungeon' });
    let u = start;
    for (let attempt = 0; attempt < 3; attempt++) {
      for (const b of boxes) b.drain('update');
      cmd(rooms[0], { type: 'debug', op: 'autoplay' });
      u = await boxes[0].next<UpdateMessage>('update', 15000);
      if (u.snapshot.phase === 'victory') break;
      rooms[0].send('lobby', { action: 'restart' }); // campaign defeat: retry the same dungeon
      u = await boxes[0].next<UpdateMessage>('update');
      expect(u.snapshot.mapId).toBe('crypt_of_ashes');
    }
    expect(u.snapshot.phase).toBe('victory');

    rooms[1].send('lobby', { action: 'nextDungeon' });
    expect((await boxes[1].next<{ text: string }>('notice')).text).toMatch(/anfitrión/);
    for (const b of boxes) b.drain('update');
    rooms[0].send('lobby', { action: 'nextDungeon' });
    const [camp] = await Promise.all(boxes.map((b) => b.next<UpdateMessage>('update')));
    expect(camp.snapshot.mapId).toBe('drowned_forges');
    expect(camp.snapshot.phase).toBe('camp');
    expect(camp.revision).toBeGreaterThan(u.revision);
    expect(camp.snapshot.units.kael.level).toBe(2);

    // kael and eldric belong to the host, sylra and maelis to the guest
    cmd(rooms[1], { type: 'upgrade', heroId: 'kael', abilityId: 'sword_strike' });
    expect((await boxes[1].next<{ error: string }>('rejected')).error).toMatch(/no te pertenece/);
    cmd(rooms[0], { type: 'upgrade', heroId: 'kael', abilityId: 'sword_strike' });
    cmd(rooms[0], { type: 'upgrade', heroId: 'eldric', abilityId: 'arcane_bolt' });
    cmd(rooms[1], { type: 'upgrade', heroId: 'sylra', abilityId: 'precise_shot' });
    cmd(rooms[1], { type: 'upgrade', heroId: 'maelis', abilityId: 'healing_light' });
    let last = camp;
    while (last.snapshot.phase === 'camp') last = await boxes[1].next<UpdateMessage>('update');
    expect(last.snapshot.phase).toBe('heroes');
    expect(last.snapshot.units.sylra.upgrades).toEqual(['precise_shot']);

    // the checkpoint is on the server: a brand-new room resumes it with the campaign code
    boxes[0].drain('lobby');
    rooms[0].send('lobby', { action: 'ready', ready: true });
    const campaignId = (await boxes[0].next<LobbyState>('lobby')).campaignId!;
    expect(campaignId).toMatch(/^[A-Z2-9]{8}$/);
    await Promise.all(rooms.map((r) => r.leave()));
    const solo = await lobbyWith(1);
    solo.rooms[0].send('lobby', { action: 'mode', mode: 'campaign' });
    solo.rooms[0].send('lobby', { action: 'start', campaignId: 'NOPE' });
    const nf = await solo.boxes[0].next<{ text: string; msg: { key: string } }>('notice');
    expect(nf.text).toMatch(/No se encontró/);
    expect(nf.msg.key).toBe('campaignNotFound');
    solo.rooms[0].send('lobby', { action: 'start', campaignId: campaignId.toLowerCase() });
    const resumed = await solo.boxes[0].next<UpdateMessage>('update');
    expect(resumed.snapshot.mapId).toBe('drowned_forges');
    expect(resumed.snapshot.phase).toBe('heroes');
    expect(resumed.snapshot.units.kael.level).toBe(2);
    expect(resumed.snapshot.units.sylra.upgrades).toEqual(['precise_shot']);
    expect(resumed.snapshot.campaign?.history).toHaveLength(1);
    await solo.rooms[0].leave();
  });
});
