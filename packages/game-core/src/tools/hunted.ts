// Balance of a mission with somebody hidden and a hunter (EncounterDef.tokens, undying) by party size.
// Usage: tsx src/tools/hunted.ts [games=40] [sizes=2,3,4] [first seed=1] [mapId=saradyn_monastery]
import { createGame } from '../engine';
import { autoplay } from '../bot';
import { HERO_IDS } from '../content/units';

const games = Number(process.argv[2] ?? 40), first = Number(process.argv[4] ?? 1), mapId = process.argv[5] ?? 'saradyn_monastery';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'bot']));
for (const size of (process.argv[3] ?? '2,3,4').split(',').map(Number)) {
  const ends: Record<string, number> = {}, goals: Record<string, number> = {};
  let rounds = 0, shown = 0;
  for (let seed = first; seed < first + games; seed++) {
    const { state: s, events } = autoplay(createGame({ seed, owners, mapId, heroes: HERO_IDS.slice(0, size) }), { maxCommands: 900 });
    const end = s.outcomes?.[0]?.split(':')[1] ?? 'stuck';
    ends[end] = (ends[end] ?? 0) + 1; rounds += s.round;
    for (const e of events) { if (e.type === 'token') shown++; if (e.type === 'goal') goals[e.id] = (goals[e.id] ?? 0) + 1; }
  }
  console.log(`${size} heroes, ${games} games:`, ends, 'goals', goals, `round ${(rounds / games).toFixed(1)}, hoods lost ${(shown / games).toFixed(1)}`);
}
