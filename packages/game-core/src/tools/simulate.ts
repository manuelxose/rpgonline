// Headless balance/playthrough simulation: the bot plays under the normal rules.
// Usage: pnpm simulate [games=50] [mapId|campaign|classes|epic]   (no second argument: every dungeon at level 1, then the campaign)
import { createGame } from '../engine';
import { createEpicGame } from '../epic';
import { autoplay } from '../bot';
import { HERO_IDS } from '../content/units';
import { MAPS } from '../map';
import { classesOf } from '../content/classes';
import { startingLoadout } from '../content/items';
import { advanceCampaign, canAdvanceCampaign, retryDungeon, startCampaign, isCampaignComplete } from '../campaign';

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
  for (const set of [0, 1]) for (const mapId of Object.keys(MAPS)) {
    let wins = 0, rounds = 0;
    for (let seed = 1; seed <= games; seed++) {
      const party = Object.fromEntries(HERO_IDS.map((h) => { const cls = classesOf(h)[set].id; return [h, { level: 1, upgrades: [], cls, skills: [], ...startingLoadout(h, cls) }]; }));
      const res = autoplay(createGame({ seed, owners, mapId, campaign: { index: 0, party, pending: [], history: [] } }), { maxCommands: 4000 });
      if (res.state.phase === 'victory') wins++;
      rounds += res.state.round;
    }
    console.log(JSON.stringify({ classes: HERO_IDS.map((h) => classesOf(h)[set].id).join('+'), mapId, games, winRate: wins / games, avgRounds: +(rounds / games).toFixed(1) }));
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

if (!only || only === 'campaign') {
  // whole campaign with progression; a defeat retries the same dungeon (up to 3 attempts each)
  let completed = 0;
  const perDungeon: { attempts: number; wins: number; rounds: number }[] = [0, 1, 2].map(() => ({ attempts: 0, wins: 0, rounds: 0 }));
  const t0 = Date.now();
  for (let seed = 1; seed <= games; seed++) {
    let s = startCampaign({ seed, owners });
    let tries = 0;
    for (;;) {
      s = autoplay(s, { maxCommands: 4000 }).state;
      const d = perDungeon[s.campaign!.index];
      d.attempts++;
      if (s.phase === 'victory') { d.wins++; d.rounds += s.round; tries = 0; }
      if (isCampaignComplete(s)) { completed++; break; }
      if (canAdvanceCampaign(s)) { s = advanceCampaign(s, seed * 101 + s.campaign!.index); continue; }
      if (++tries >= 3) break;
      s = retryDungeon(s, seed * 977 + tries);
    }
  }
  console.log(JSON.stringify({
    campaign: true, games, completed, completionRate: completed / games, ms: Date.now() - t0,
    dungeons: perDungeon.map((d, i) => ({ dungeon: i + 1, attempts: d.attempts, winRatePerAttempt: d.attempts ? +(d.wins / d.attempts).toFixed(2) : 0, avgRounds: d.wins ? +(d.rounds / d.wins).toFixed(1) : 0 })),
  }));
}
