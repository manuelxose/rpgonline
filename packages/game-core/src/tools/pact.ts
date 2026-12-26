// Balance of a mission of two encounters by party size and difficulty: the crucible pact, or the pair in MAPS=first,second; SIZES=2,3 for some parties only. Usage: tsx src/tools/pact.ts [games=30] [levels=act1,act2,advanced,expert] [outcome entering the chamber: strong|partial|setback; empty plays both]
import { createGame } from '../engine';
import { createEpicGame } from '../epic';
import { autoplay } from '../bot';
import { cargoCount } from '../cargo';
import { getMap } from '../map';
import { setupGauges } from '../gauge';
import { HERO_IDS } from '../content/units';

const games = Number(process.argv[2] ?? 30), only = process.argv[4], [A, B] = (process.env['MAPS'] ?? 'crucible_observatory,crucible_chamber').split(',') as [string, string];
if (process.env['WINDOW']) getMap(A).def.clock!.limit = Number(process.env['WINDOW']);
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'bot']));
for (const level of (process.argv[3]?.split(',') ?? ['act1', 'act2', 'advanced', 'expert']) as ('act1' | 'act2' | 'advanced' | 'expert')[]) for (const size of (process.env['SIZES'] ?? '2,3,4').split(',').map(Number)) {
  const tally: Record<string, number> = {}, add = (k: string, n = 1) => { tally[k] = +((tally[k] ?? 0) + n).toFixed(3); };
  for (let seed = 1; seed <= games; seed++) {
    const o: Parameters<typeof createGame>[0] = { seed, owners, mapId: only ? B : A, heroes: HERO_IDS.slice(0, size) };
    const s0 = level === 'act1' ? createGame(o) : level === 'act2' ? createGame({ ...o, act: 2 }) : createEpicGame(level, o);
    if (only) { s0.entered = only; delete s0.gauges; setupGauges(s0, getMap(B)); }
    let roundsA = 0, downs = 0;
    const { state: s, events } = autoplay(s0, { maxCommands: 6000, seen: (x) => { if (x.mapId === A) roundsA = x.round; } });
    for (const e of events) if (e.type === 'log' && /cae/.test(e.entry.text)) downs++;
    const of = (map: string) => s.outcomes?.find((x) => x.startsWith(`${map}:`) && !x.includes(':cargo:') && !x.includes(':gauge:'))?.split(':')[1] ?? 'none';
    if (!only) { add(`A ${of(A)}`); add('A cores', Number(s.outcomes?.find((x) => x.startsWith(`${A}:cargo:`))?.split(':')[2] ?? cargoCount(s, 'out')) / games); add('A rounds', roundsA / games); }
    add(`B ${s.mapId === B ? of(B) : 'never'}`); add('B rounds', (s.mapId === B ? s.round : 0) / games); add('B out', (s.mapId === B ? cargoCount(s, 'out') : 0) / games); add('downs', downs / games);
    if (s.phase !== 'victory' && s.phase !== 'defeat') add('stuck');
  }
  console.log(level, size, JSON.stringify(Object.fromEntries(Object.entries(tally).sort())));
}
