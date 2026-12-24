// What the market is worth in every pair of hands (docs/OBJETOS.md §10): the same boards and dice with and without gear, one hero at a time.
// Usage: pnpm items:sim [games=12] [class… | relics]   a party where nobody has bought anything against the same party after spending the act's gold; three companions and, in turn, every specialization
import { CLASSES, RELIC_ROWS, HEROES, SPEC_OF, HERO_IDS, ITEMS, autoplay, createGame, marketDeck, startingLoadout, wear, wearBlock, worthBuying, type GameEvent, type HeroId, type HeroProgress } from '../index';

const args = process.argv.slice(2), games = Number(args.find((x) => /^\d+$/.test(x)) ?? 12), only = args.filter((x) => x in CLASSES);
/** What one hero has seen by the middle of each act, and what it has learnt. */
const ACTS = [{ act: 1 as const, gold: 300, xp: 3, mapId: 'crypt_of_ashes' }, { act: 2 as const, gold: 650, xp: 6, mapId: 'drowned_forges' }];

/** Legal cards of its own trade, in an order drawn by the seed, until the gold runs out: over many seeds, every combination turns up. */
function outfit(hero: HeroId, cls: string, seed: number, gold: number, act: 1 | 2): { h: Pick<HeroProgress, 'equipment' | 'inventory'>; bought: string[] } {
  const start = startingLoadout(hero, cls), h = { equipment: { ...start.equipment }, inventory: [...start.inventory] }, bought: string[] = [];
  let r = seed * 48271;
  const next = () => (r = (r * 48271) % 2147483647);
  const wares = [...marketDeck(1), ...(act === 2 ? marketDeck(2) : [])].map((id) => [next(), id] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  for (const id of wares) {
    const i = ITEMS[id]!;
    if (i.price! > gold || !(i.roles?.includes(HEROES[hero]!.archetype!) ?? true) || wearBlock(hero, h.equipment, id) || !worthBuying({ ...h, cls }, id)) continue;
    h.inventory.push(id);
    if (i.slot) wear(h, id);
    gold -= i.price!; bought.push(id);
  }
  return { h, bought };
}

interface Tally { games: number; won: number; stuck: number; rounds: number; dealt: number; healed: number; left: number; peak: number; held: number; led: number; downs: number; best: string }
const zero = (): Tally => ({ games: 0, won: 0, stuck: 0, rounds: 0, dealt: 0, healed: 0, left: 0, peak: 0, held: 0, led: 0, downs: 0, best: '' });
function member(hero: HeroId, cls: string, seed: number, k: (typeof ACTS)[number], geared: boolean): { h: HeroProgress; bought: string[] } {
  let xp = k.xp;
  const skills = [...CLASSES[cls]!.deck].sort((a, b) => a.xp - b.xp).filter((c) => c.xp <= xp && ((xp -= c.xp), true)).map((c) => c.ability);
  const { h, bought } = geared ? outfit(hero, cls, seed, k.gold, k.act) : { h: startingLoadout(hero, cls), bought: [] };
  return { h: { level: 1, upgrades: [], cls, skills, equipment: h.equipment, inventory: h.inventory }, bought };
}
function play(hero: HeroId, cls: string, seed: number, k: (typeof ACTS)[number], geared: boolean, t: Tally, used: Record<string, number>, more: { ours?: string[]; relics?: string[]; mercy?: number } = {}): void {
  const heroes = [hero, ...HERO_IDS.filter((x) => x !== hero)].slice(0, 4) as HeroId[];
  const { h: mine, bought } = member(hero, cls, seed, k, geared), party = Object.fromEntries(heroes.map((x, i) => [x, x === hero ? mine : member(x, SPEC_OF[x], seed * 31 + i, k, geared).h]));
  // each relic the party has won goes round the neck of whoever has room for it
  for (const id of more.ours ?? []) { const h = Object.values(party).find((x) => worthBuying(x, id)); if (h) { h.inventory.push(id); wear(h, id); } }
  const s = createGame({ seed, relics: more.relics, mercy: more.mercy, owners: Object.fromEntries(heroes.map((x) => [x, 'bot'])), heroes, mapId: k.mapId, act: k.act === 2 ? 2 : undefined, party });
  for (const id of bought) used[id] = (used[id] ?? 0) + 1;
  const led = new Set(Object.values(s.units).filter((u) => u.captain).map((u) => u.id));
  let held = 0, leads = 0, round = 0;
  const { state, events } = autoplay(s, { maxCommands: 4000, seen: (x) => {
    if (x.round === round) return;
    round = x.round;
    // a captain that begins the round unable to act or to move: control that never lets go would show here
    for (const u of Object.values(x.units)) if ((led.has(u.id) || u.captain) && !u.dead && u.awake) { leads++; if (u.statuses.some((z) => z.id === 'stunned' || z.id === 'immobilized')) held++; }
  } });
  let now = 0, how: string[] = [];
  const turn = (e?: GameEvent) => {
    if (e && e.type !== 'phase' && !(e.type === 'activated' && e.unitId === hero)) return;
    if (now > t.peak) { t.peak = now; t.best = `${how.join(' ')} [${Object.values(mine.equipment).join(' ')}] semilla ${seed}`; }
    now = 0; how = [];
  };
  for (const e of events) {
    turn(e);
    if (e.type === 'attack' && e.attackerId === hero) { t.dealt += e.breakdown.damage; now += e.breakdown.damage; how.push(`${e.abilityId}→${e.targetId}:${e.breakdown.damage}`); }
    if (e.type === 'heal' && e.sourceId === hero) t.healed += e.amount;
    if ((e.type === 'attack' || e.type === 'damage') && e.downed) t.downs++;
  }
  turn();
  const me = state.units[hero]!;
  t.games++; t.won += Number(state.phase === 'victory'); t.stuck += Number(state.phase !== 'victory' && state.phase !== 'defeat'); t.rounds += state.round;
  t.left += me.hp / me.maxHp; t.held += held; t.led += leads;
}

const used: Record<string, number> = {}, all = ACTS.map(() => [zero(), zero()] as const);
const line = (t: Tally) => `gana ${String(Math.round((t.won / t.games) * 100)).padStart(3)}% · ${(t.rounds / t.games).toFixed(1).padStart(4)} rondas · daño/ronda ${(t.dealt / t.rounds).toFixed(2)} · cura/ronda ${(t.healed / t.rounds).toFixed(2)} · caídas del grupo ${(t.downs / t.games).toFixed(1)} · ♥ al final ${String(Math.round((t.left / t.games) * 100)).padStart(3)}% · mejor turno ${t.peak} · capitán sujeto ${t.led ? Math.round((t.held / t.led) * 100) : 0}%${t.stuck ? ` · SIN TERMINAR ${t.stuck}` : ''}`;
if (args.includes('relics')) {
  // does whoever is ahead run away with it? The same boards with more and more relics on one side, drawn by the seed
  const some = (seed: number, n: number, act: 1 | 2) => RELIC_ROWS.filter((r) => r.acts.includes(act)).map((r, i) => [((seed * 7919 + i * 104729) * 48271) % 2147483647, r.id] as const).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
  const CASES: [string, number, number, number][] = [['nadie tiene reliquias', 0, 0, 0], ['el Hueco tiene 1', 0, 1, 0], ['el Hueco tiene 5', 0, 5, 0], ['el Hueco tiene 5, tras dos derrotas', 0, 5, 2], ['el grupo tiene 2', 2, 0, 0], ['el grupo tiene 4', 4, 0, 0]];
  for (const k of ACTS) for (const [name, ours, theirs, mercy] of CASES) {
    const t = zero();
    for (let seed = 1; seed <= games; seed++) { const all = some(seed, ours + theirs, k.act); play(HERO_IDS[0]!, SPEC_OF[HERO_IDS[0]!], seed, k, true, t, used, { ours: all.slice(0, ours), relics: all.slice(ours), mercy }); }
    console.log(`acto ${k.act} · ${name.padEnd(36)} ${line(t)}`);
  }
  process.exit();
}
for (const cls of only.length ? only : Object.keys(CLASSES)) {
  const c = CLASSES[cls]!, hero = (c.hero ?? HERO_IDS.find((h) => HEROES[h]!.archetype === c.archetype)) as HeroId;
  ACTS.forEach((k, a) => {
    const t = [zero(), zero()] as const;
    for (let seed = 1; seed <= games; seed++) for (const g of [0, 1] as const) play(hero, cls, seed, k, !!g, t[g], used);
    for (const g of [0, 1] as const) {
      console.log(`${cls.padEnd(15)} acto ${k.act} ${g ? `${k.gold} oro` : 'sin oro'} · ${line(t[g])}`);
      if (g) console.log(`${' '.repeat(15)} mejor turno: ${t[g].best}`);
      const sum = all[a]![g];
      for (const f of ['games', 'won', 'stuck', 'rounds', 'dealt', 'healed', 'left', 'held', 'led', 'downs'] as const) sum[f] += t[g][f];
      sum.peak = Math.max(sum.peak, t[g].peak);
    }
  });
}
ACTS.forEach((k, a) => { for (const g of [0, 1] as const) console.log(`TOTAL acto ${k.act} ${g ? `${k.gold} oro` : 'sin oro'} (${all[a]![g].games} partidas) · ${line(all[a]![g])}`); });
console.log(`objetos distintos llevados ${Object.keys(used).length} de ${new Set([...marketDeck(1), ...marketDeck(2)]).size}`);
