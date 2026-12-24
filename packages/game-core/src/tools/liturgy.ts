// Balance of a rite (EncounterDef.rite) by party size and difficulty. Usage: tsx src/tools/liturgy.ts [games=40] [mapId=crimson_liturgy] [levels=act1,act2,advanced,expert]
import { createGame } from '../engine';
import { createEpicGame } from '../epic';
import { autoplay } from '../bot';
import { HERO_IDS } from '../content/units';

const games = Number(process.argv[2] ?? 40), mapId = process.argv[3] ?? 'crimson_liturgy';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'bot']));
for (const level of (process.argv[4]?.split(',') ?? ['act1', 'act2', 'advanced', 'expert']) as ('act1' | 'act2' | 'advanced' | 'expert')[]) for (const size of [2, 3, 4]) {
  let wins = 0, late = 0, byRite = 0, fallen = 0, stuck = 0, rounds = 0, opened = 0, doorAt = 0, clock = 0, risen = 0, worn = 0, shared = 0;
  for (let seed = 1; seed <= games; seed++) {
    const o = { seed, owners, mapId, heroes: HERO_IDS.slice(0, size) };
    const start = level === 'act1' ? createGame(o) : level === 'act2' ? createGame({ ...o, act: 2 }) : createEpicGame(level, o);
    const { state: s, events } = autoplay(start, { maxCommands: 4000 });
    if (s.phase === 'victory') wins++; else if (s.phase !== 'defeat') stuck++;
    if (s.outcomes?.includes(`${mapId}:spilled`)) late++;
    if (s.outcomes?.includes(`${mapId}:completed`)) byRite++;
    if (s.outcomes?.includes(`${mapId}:hollow`)) fallen++;
    let round = 1;
    for (const e of events) {
      if (e.type === 'phase') round = e.round;
      if (e.type === 'object' && e.objectId.startsWith('gate_') && e.state === 'open') { opened++; doorAt += round; }
      if (e.type === 'spawned' && e.from === 'grave') risen++;
      if (e.type === 'link') shared += e.amount;
      if (e.type === 'log' && e.entry.text.includes('pisa la sangre')) worn++;
    }
    rounds += s.round; clock += s.clock?.progress ?? 0;
  }
  const avg = (n: number) => +(n / games).toFixed(1);
  console.log(JSON.stringify({ level, heroes: size, winRate: +(wins / games).toFixed(2), late: avg(late), byRite: +(byRite / games).toFixed(2), fallen: +(fallen / games).toFixed(2), stuck, rounds: avg(rounds), doorOpened: opened / games, doorRound: +(doorAt / Math.max(1, opened)).toFixed(1), clock: avg(clock), risen: avg(risen), wiped: avg(worn), shared: avg(shared) }));
}
