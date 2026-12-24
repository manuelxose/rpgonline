// Headless balance/playthrough simulation: the bot plays under the normal rules.
// Usage: pnpm simulate [games=50] [mapId|classes|specs[:xp[:hero]]|epic|relief[:raid|:rescue|:split]|skirmishes[:mapId]]   (no second argument: every dungeon at level 1)
//   skirmishes: the ones a page of the book leads to, after what may have been done before (and the crypt, only by name), with the default four and with a different legal party per game
//   specs[:xp[:hero]]: per-round figures of every specialization with that much XP spent (0 by default)
//   relief: the escort-and-rescue missions (MissionDef.relief) with 2, 3 and 4 heroes, with what the mission itself counts; a plan sends everyone to the raid or to the wounded first (ReliefPlan)
import { applyOdds, createGame } from '../engine';
import { createEpicGame } from '../epic';
import { autoplay, type ReliefPlan } from '../bot';
import { HERO_IDS, HEROES, ROSTER, type HeroId } from '../content/units';
import { ASHES_BOOK } from '../content/ashes-book';
import { gradeOf, holds, missionReport } from '../campaign-book';
import { validParty } from '../content/units';
import { MAPS } from '../map';
import { classesOf } from '../content/classes';
import { startingLoadout } from '../content/items';

const games = Number(process.argv[2] ?? 50);
const only = process.argv[3];
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'bot']));

for (const mapId of Object.keys(MAPS).filter((m) => !only || m === only)) {
  let wins = 0, losses = 0, stuck = 0, rounds = 0, commands = 0;
  const t0 = Date.now();
  for (let seed = 1; seed <= games; seed++) {
    const res = autoplay(createGame({ seed, owners, mapId }), { maxCommands: 4000 });
    commands += res.commands;
    rounds += res.state.round;
    if (res.state.phase === 'victory') wins++;
    else if (res.state.phase === 'defeat') losses++;
    else { stuck++; console.log(`${mapId} seed ${seed}: stuck at round ${res.state.round}, objective ${res.state.objective.id}, revealed ${res.state.revealedAreas.join(',')}`); }
  }
  console.log(JSON.stringify({ mapId, level: 1, games, wins, losses, stuck, winRate: wins / games, avgRounds: +(rounds / games).toFixed(1), avgCommands: Math.round(commands / games), ms: Date.now() - t0 }));
}

if (only === 'classes') {
  // fresh campaign heroes (REGLAMENTO §19): class basic, class gear and the heroic, no cards bought yet
  for (const set of [0, 1, 2]) for (const mapId of Object.keys(MAPS)) {
    let wins = 0, rounds = 0;
    for (let seed = 1; seed <= games; seed++) {
      const party = Object.fromEntries(HERO_IDS.map((h) => { const cls = classesOf(h)[set % classesOf(h).length].id; return [h, { level: 1, upgrades: [], cls, skills: [], ...startingLoadout(h, cls) }]; }));
      const res = autoplay(createGame({ seed, owners, mapId, party }), { maxCommands: 4000 });
      if (res.state.phase === 'victory') wins++;
      rounds += res.state.round;
    }
    console.log(JSON.stringify({ classes: HERO_IDS.map((h) => classesOf(h)[set % classesOf(h).length].id).join('+'), mapId, games, winRate: wins / games, avgRounds: +(rounds / games).toFixed(1) }));
  }
}

if (only === 'epic') {
  // epic play (REGLAMENTO §21): advanced and expert parties and Hollow on every dungeon
  for (const level of ['advanced', 'expert'] as const) for (const mapId of Object.keys(MAPS)) {
    let wins = 0, rounds = 0;
    for (let seed = 1; seed <= games; seed++) {
      const res = autoplay(createEpicGame(level, { seed, owners, mapId }), { maxCommands: 4000 });
      if (res.state.phase === 'victory') wins++;
      rounds += res.state.round;
    }
    console.log(JSON.stringify({ level, mapId, games, winRate: wins / games, avgRounds: +(rounds / games).toFixed(1) }));
  }
}

if (only?.startsWith('relief')) {
  const plan = only.split(':')[1] as ReliefPlan | undefined;
  for (const [mapId, def] of Object.entries(MAPS)) for (const act of [1, 2] as const) for (const size of def.mission?.relief ? [2, 3, 4] : []) {
    const heroes = HERO_IDS.slice(0, size);
    let wins = 0, stuck = 0, rounds = 0, rescued = 0, clock = 0, chests = 0, downs = 0, byClock = 0;
    for (let seed = 1; seed <= games; seed++) {
      const { state: s } = autoplay(createGame({ seed, owners, mapId, heroes, act: act === 2 ? 2 : undefined }), { maxCommands: 4000, plan });
      if (s.phase === 'victory') wins++; else if (s.phase !== 'defeat') stuck++;
      if (s.phase === 'defeat' && s.clock && s.clock.progress >= s.clock.limit) byClock++;
      rounds += s.round; rescued += Number(s.flags['rescued']) || 0; clock += s.clock?.progress ?? 0;
      chests += Object.values(s.objects).filter((o) => o.kind === 'chest' && o.state === 'open').length;
      downs += Object.values(s.units).filter((u) => u.side === 'hero' && u.downed).length;
    }
    const avg = (n: number) => +(n / games).toFixed(2);
    console.log(JSON.stringify({ mapId, act, heroes: size, games, winRate: wins / games, lostByClock: byClock / games, stuck, avgRounds: avg(rounds), avgRescued: avg(rescued), avgClock: avg(clock), avgChests: avg(chests), avgDownedAtEnd: avg(downs) }));
  }
}

/** What the party may have done before each one. */
const BEFORE: Record<string, string[][]> = {
  c1_e2: [['market_saved'], ['market_saved', 'hounds_thinned'], ['streets_saved'], ['streets_saved', 'hounds_thinned']],
  c1_e4: [[], ['streets_saved'], ['crypt_retreat'], ['crypt_retreat', 'streets_saved']],
  crypt: [[], ['plan_steel'], ['plan_relief'], ['plan_steel', 'stair_scouted'], ['plan_steel', 'rope_answered'], ['plan_relief', 'stair_scouted', 'rope_answered']],
};
if (only?.startsWith('skirmishes')) {
  for (const place of ASHES_BOOK.places.filter((x) => (x.kind === 'skirmish' && only === 'skirmishes') || ((x.kind === 'skirmish' || BEFORE[x.id]) && only.endsWith(`:${x.mapId}`)))) for (const mixed of [false, true]) for (const flags of BEFORE[place.id] ?? [[]]) {
    const grades: Record<string, number> = {};
    let rounds = 0, downs = 0, stuck = 0;
    for (let seed = 1; seed <= games; seed++) {
      let heroes: readonly HeroId[] = HERO_IDS;
      for (let i = seed; mixed && (heroes === HERO_IDS || !validParty(heroes)); i += 97) heroes = [0, 1, 2, 3].map((k) => ROSTER[(i * (3 + 4 * k) + k * k * i) % ROSTER.length]!);
      const s = createGame({ seed, owners: Object.fromEntries(heroes.map((h) => [h, 'bot'])), mapId: place.mapId, heroes });
      for (const o of place.odds ?? []) if (o.when.every((c) => holds({ flags, results: {}, reports: {}, party: {} }, c))) applyOdds(s, o);
      const end = autoplay(s, { maxCommands: 2000 }).state, r = missionReport(end);
      if (!r) { stuck++; continue; }
      const g = gradeOf(r);
      grades[g] = (grades[g] ?? 0) + 1;
      rounds += r.rounds; downs += Object.values(r.hp).filter((h) => h.hp <= 0).length;
    }
    const pct = Object.fromEntries(Object.entries(grades).map(([g, n]) => [g, +(n / games).toFixed(2)]));
    console.log(JSON.stringify({ map: place.mapId, party: mixed ? 'mixed' : 'default', before: flags.join('+'), games, ...pct, stuck, avgRounds: +(rounds / games).toFixed(1), avgDowned: +(downs / games).toFixed(1) }));
  }
}

// what one hero does per round with each specialization at the same XP: the other three are always the first of the other archetypes, without cards bought
if (only?.startsWith('specs')) {
  const xp = Number(only.split(':')[1] ?? 0), mapId = 'crypt_of_ashes';
  const kit = (h: HeroId, cls: string, skills: string[] = []) => ({ level: 1, upgrades: [], cls, skills, ...startingLoadout(h, cls) });
  for (const hero of ROSTER.filter((h) => !only.split(':')[2] || h === only.split(':')[2])) for (const k of classesOf(hero).filter((c, i) => !i || c.hero)) {
    let left = xp;
    const skills = [...k.deck].sort((a, b) => (xp >= 8 ? b.xp - a.xp : a.xp - b.xp)).filter((d) => d.xp <= left && ((left -= d.xp), true)).map((d) => d.ability);
    const heroes = HERO_IDS.map((h) => (HEROES[h].archetype === HEROES[hero].archetype ? hero : h));
    const party = Object.fromEntries(heroes.map((h) => [h, h === hero ? kit(h, k.id, skills) : kit(h, classesOf(h)[0]!.id)]));
    const t = { damage: 0, taken: 0, healed: 0, cells: 0, control: 0, fatigue: 0, cards: 0, answers: 0, downs: 0 };
    let wins = 0, rounds = 0;
    for (let seed = 1; seed <= games; seed++) {
      let s = createGame({ seed, owners: Object.fromEntries(heroes.map((h) => [h, 'bot'])), mapId, heroes, party });
      for (let n = 0; n < 4000 && s.phase === 'heroes'; n++) {
        const r = autoplay(s, { maxCommands: 1 }), acting = r.events.find((e) => e.type === 'activated')?.unitId ?? s.activeHeroId;
        if (!r.commands) break;
        t.fatigue += Math.max(0, r.state.units[hero]!.fatigue - s.units[hero]!.fatigue);
        for (const e of r.events) {
          if (e.type === 'attack' && e.attackerId === hero) t.damage += e.breakdown.damage;
          else if (e.type === 'attack' && e.targetId === hero) t.taken += e.breakdown.damage;
          else if (e.type === 'damage' && e.targetId === hero) t.taken += e.amount;
          else if (e.type === 'heal' && e.sourceId === hero) t.healed += e.amount;
          else if (e.type === 'moved' && e.unitId === hero && e.mode !== 'knockback') t.cells += e.path.length;
          else if (acting === hero && e.type === 'moved' && e.mode === 'knockback') t.control++;
          else if (acting === hero && e.type === 'status' && e.added && r.state.units[e.targetId]?.side !== 'hero') t.control++;
          else if (e.type === 'abilityCast' && e.unitId === hero) t.cards++;
          else if (e.type === 'answer' && e.unitId === hero) t.answers++;
          if ((e.type === 'attack' || e.type === 'damage') && e.targetId === hero && e.downed) t.downs++;
        }
        s = r.state;
      }
      if (s.phase === 'victory') wins++;
      rounds += s.round;
    }
    const each = Object.fromEntries(Object.entries(t).map(([key, n]) => [key, +(n / (key === 'downs' ? games : rounds)).toFixed(2)]));
    console.log(JSON.stringify({ spec: k.id, hero, xp, spent: xp - left, games, winRate: +(wins / games).toFixed(2), rounds: +(rounds / games).toFixed(1), ...each }));
  }
}
