// Balance of a one-board encounter by party size and difficulty: how it ends, when a flag comes up, how long it lasts. Usage: tsx src/tools/lair.ts [games=30] [levels=act1,act2,advanced,expert] [map=wreckage] [flag=lair]; SIZES=2,3 for some parties only.
import { createGame } from '../engine';
import { createEpicGame } from '../epic';
import { getMap } from '../map';
import { autoplay } from '../bot';
import { HERO_IDS } from '../content/units';

const [games, levels, mapId, flag] = [Number(process.argv[2] ?? 30), process.argv[3] ?? 'act1,act2,advanced,expert', process.argv[4] ?? 'wreckage', process.argv[5] ?? 'lair'];
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'bot']));
for (const level of levels.split(',') as ('act1' | 'act2' | 'advanced' | 'expert')[]) for (const size of (process.env['SIZES'] ?? '2,3,4').split(',').map(Number)) {
  const tally: Record<string, number> = {}, add = (k: string, n = 1) => { tally[k] = +((tally[k] ?? 0) + n).toFixed(3); };
  for (let seed = 1; seed <= games; seed++) {
    const o: Parameters<typeof createGame>[0] = { seed, owners, mapId, heroes: HERO_IDS.slice(0, size) };
    let turned = 0, downs = 0, within = 0;
    const { state: s, events } = autoplay(level === 'act1' ? createGame(o) : level === 'act2' ? createGame({ ...o, act: 2 }) : createEpicGame(level, o), { maxCommands: 6000, seen: (x) => { if (!turned && x.flags[flag]) turned = x.round; if (!within && turned && Object.values(x.units).some((u) => u.side === 'hero' && getMap(mapId).areaAt(u.x, u.y) === 'sala')) within = x.round; } });
    for (const e of events) if (e.type === 'log' && e.entry.msg?.key === 'fallsUnconscious') downs++;
    add(s.phase === 'victory' || s.phase === 'defeat' ? s.outcomes?.find((x) => x.startsWith(`${mapId}:`))?.split(':')[1] ?? s.phase : 'stuck');
    for (const f of s.fired ?? []) add(`~${f}`);
    add(`${flag} at`, turned / games); add('in at', within / games); add('rounds', s.round / games); add('downs', downs / games);
  }
  console.log(level, size, JSON.stringify(Object.fromEntries(Object.entries(tally).sort())));
}
