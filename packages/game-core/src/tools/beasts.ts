// Headless check of the expansion bestiary in an arena with water, a step up, a brazier, barrels and walls.
// Usage: npx tsx packages/game-core/src/tools/beasts.ts use [games]        which cards of each creature really come into play
//        npx tsx packages/game-core/src/tools/beasts.ts balance [games]    win rate of mustered fights by biome, party size and act
//        npx tsx packages/game-core/src/tools/beasts.ts bosses [games]     each boss with a full party of 2, 3 and 4
import { BEASTS, type Biome } from '../index';
import { arena, bout, type Bout } from './arena';

const [, , mode, count] = process.argv, games = Number(count ?? 20);
if (mode === 'use') {
  for (const [id, b] of Object.entries(BEASTS)) {
    const cards = new Set<string>();
    let wins = 0, rounds = 0;
    const friend = id === 'wicker_man' ? 'thorn_beggar' : 'wicker_man';
    for (let seed = 1; seed <= games; seed++) {
      const r = bout(arena(`use_${id}`, { enemies: [{ defId: id, x: 9, y: 6 }, { defId: id, x: 13, y: 9 }, { defId: friend, x: 10, y: 9 }, { defId: friend, x: 11, y: 8 }] }), seed, 4);
      r.cards.forEach((c) => cards.add(c)); wins += +r.won; rounds += r.rounds;
    }
    const missing = [b.hit.id, b.act.id, b.trait.id].filter((c) => !cards.has(c));
    console.log(id.padEnd(24), `wins ${wins}/${games}`, `rounds ${(rounds / games).toFixed(1)}`, missing.length ? `NEVER: ${missing.join(' ')}` : 'ok');
  }
}
if (mode === 'balance') {
  const biomes = [...new Set(Object.values(BEASTS).flatMap((b) => b.biomes))] as Biome[];
  const tell = (name: string, r: Bout[]) => { const avg = (f: (b: Bout) => number) => r.reduce((n, b) => n + f(b), 0) / r.length; console.log(name.padEnd(34), `wins ${Math.round(100 * avg((b) => +b.won))} %`, `rounds ${avg((b) => b.rounds).toFixed(1)}`, `harm ${Math.round(100 * avg((b) => b.harm))} %`, `downs ${avg((b) => b.downs).toFixed(2)}`); };
  const seeds = Array.from({ length: games }, (_, i) => i + 1);
  // what the game already asks of a party in one room, to compare with
  const known: Record<string, string[]> = {
    cripta: ['hollow_guard', 'hollow_guard', 'hollow_guard', 'ashen_cultist', 'ashen_cultist'], manada: ['ash_hound', 'ash_hound', 'ash_hound', 'ash_hound', 'barghest'],
    bruto: ['crypt_brute', 'crypt_brute', 'grave_archer', 'grave_archer'], bosque: ['goblin_archer', 'goblin_archer', 'goblin_archer', 'goblin_archer', 'barghest', 'barghest'],
  };
  const cells = [[9, 6], [10, 8], [13, 9], [11, 2], [10, 9], [9, 9]];
  for (const act of [1, 2] as const) for (const heroes of [2, 3, 4]) {
    if (heroes === 4) for (const [name, ids] of Object.entries(known)) tell(`act ${act}, ${heroes} heroes, ${name}`, seeds.map((n) => bout(arena(`k_${name}`, { enemies: ids.map((defId, i) => ({ defId, x: cells[i]![0]!, y: cells[i]![1]! })) }), n, heroes, act)));
    tell(`act ${act}, ${heroes} heroes, MUSTER`, biomes.flatMap((biome) => seeds.map((n) => bout(arena(`b_${biome}`, { muster: { biome, at: { x: 11, y: 6 }, radius: 4 } }), n, heroes, act))));
  }
}
if (mode === 'bosses') {
  for (const [id, b] of Object.entries(BEASTS)) if (b.hall) for (const heroes of [2, 3, 4]) {
    const r = Array.from({ length: games }, (_, i) => bout(arena(`boss_${id}`, { enemies: [{ defId: id, x: 10, y: 5 }] }), i + 1, heroes));
    const avg = (f: (b: Bout) => number) => r.reduce((n, b) => n + f(b), 0) / r.length;
    console.log(id.padEnd(24), `${heroes} heroes: wins ${Math.round(100 * avg((b) => +b.won))} %`, `rounds ${avg((b) => b.rounds).toFixed(1)}`, `harm ${Math.round(100 * avg((b) => b.harm))} %`, `downs ${avg((b) => b.downs).toFixed(2)}`);
  }
}
