// The arena of the expansion bestiary, shared by its tests and its balance runs (beasts.ts): water, a step up, a brazier, barrels and walls.
import { HERO_IDS, autoplay, cellsOf, createGame, registerMap, type GameState, type MapDef } from '../index';

const rows = [
  '#################', '#.......~~......#', '#..B....~~...B..#', '#.......~~......#', '#.....#....#....#', '#....F......~...#', '#...........~~..#',
  '#.....#....#~~..#', '#...........~...#', '#..B............#', '#...............#', '#################',
];
const elevation = rows.map((r, y) => [...r].map((_, x) => (x >= 12 && x <= 15 && y >= 9 && y <= 10 ? '1' : '0')).join(''));
export const arena = (id: string, extra: Partial<MapDef>): MapDef => ({
  id, name: id, rows, elevation, intro: '', areas: [{ id: 'all', name: 'Todo', rect: { x0: 1, y0: 1, x1: 15, y1: 10 } }], startArea: 'all', keyArea: 'all', bossArea: 'all',
  heroSpawns: [{ x: 2, y: 5 }, { x: 2, y: 7 }, { x: 1, y: 6 }, { x: 1, y: 8 }], enemies: [], reinforcementSpawns: [], loot: {}, decor: [],
  objectives: [{ id: 'rout', text: 'Derrotad a todos', total: 1 }], mission: { destroy: '*' }, ...extra,
});
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'bot']));

export interface Bout { state: GameState; won: boolean; rounds: number; cards: Set<string>; marks: number; /** Harm the heroes took, over their health together. */ harm: number; downs: number }
/** Plays one fight to the end with the bot, checking after every command that no two bodies share a square. */
export function bout(def: MapDef, seed: number, heroes: number, act?: 1 | 2, saved = false): Bout {
  registerMap(def);
  let s = createGame({ seed, owners, mapId: def.id, heroes: HERO_IDS.slice(0, heroes), act });
  for (const u of Object.values(s.units)) u.awake = true;
  const cards = new Set<string>();
  const health = Object.values(s.units).filter((u) => u.side === 'hero').reduce((n, u) => n + u.maxHp, 0);
  let marks = 0, harm = 0, downs = 0;
  for (let n = 0; n < 3000 && s.phase === 'heroes'; n++) {
    const r = autoplay(s, { maxCommands: 1 });
    if (!r.commands) break;
    s = saved ? (JSON.parse(JSON.stringify(r.state)) as GameState) : r.state;
    for (const e of r.events) {
      if (e.type === 'abilityCast') cards.add(e.abilityId);
      if (e.type === 'marks') marks++;
      if (e.type === 'damage' && s.units[e.targetId]?.side === 'hero') { harm += e.amount; downs += +e.downed; }
      if (e.type === 'attack' && s.units[e.targetId]?.side === 'hero') { harm += e.breakdown.damage; downs += +e.downed; }
      if (e.type === 'log') for (const m of JSON.stringify(e.entry).matchAll(/"ability:([a-z_]+)/g)) cards.add(m[1]!);
    }
    const seen = new Map<string, string>();
    for (const u of Object.values(s.units)) if (!u.dead && !u.hidden) for (const c of cellsOf(u)) {
      const k = `${c.x},${c.y},${u.z ?? 0}`;
      if (seen.has(k)) throw new Error(`${def.id} seed ${seed} round ${s.round}: ${u.id} and ${seen.get(k)} share ${k}`);
      seen.set(k, u.id);
    }
  }
  return { state: s, won: s.phase === 'victory', rounds: s.round, cards, marks, harm: harm / health, downs };
}
