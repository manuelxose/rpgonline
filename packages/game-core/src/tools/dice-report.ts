// What the experimental dice change, measured (docs/dados/BALANCE.md). Prints Markdown.
// Usage: pnpm --filter @aoth/game-core dice odds                                  exact tables, no game played
//        pnpm --filter @aoth/game-core dice play <mapId> <act 1|2> [games=20]     bot games: both dice, each with both AIs
import { createGame } from '../engine';
import { autoplay } from '../bot';
import { ABILITIES } from '../content/abilities';
import { HERO_IDS, UNIT_DEFS } from '../content/units';
import { ALL_DICE, DICE, DICE_PROFILES, TEST_DICE, attackOdds, diceOf, expectedSymbols, testChance } from '../dice';
import { MAPS } from '../map';
import { attackDiceOf, defenseDiceOf, maxHpOf } from '../stats';
import type { DiceProfileId, DieId, DieSymbol, Unit } from '../types';

const [mode, mapId, act = '1', n = '20'] = process.argv.slice(2);
const PROFILES = Object.keys(DICE_PROFILES) as DiceProfileId[];
const row = (...c: (string | number)[]) => console.log(`| ${c.join(' | ')} |`);
const table = (...head: string[]) => { console.log(''); row(...head); row(...head.map(() => '---')); };
const pct = (p: number) => `${(p * 100).toFixed(1)} %`;

if (mode === 'odds') {
  const COLS: [DieSymbol, string][] = [['damage', '♥'], ['range', 'alcance'], ['ember', '✦'], ['shield', '▲'], ['miss', '✕']];
  console.log('### Media por dado');
  table('Función', 'Dado de ASHES', ...COLS.map(([, c]) => c), 'Dado de referencia', ...COLS.map(([, c]) => c));
  for (const d of Object.keys(DICE) as DieId[]) {
    const r = diceOf({ dice: 'reference-2026-12-22' }, [d])[0]!, cells = (x: DieId) => COLS.map(([k]) => expectedSymbols(x)[k]).map((v) => (v ? v.toFixed(2) : '·'));
    row(ALL_DICE[d].kind, d, ...cells(d), r, ...cells(r));
  }
  console.log('\n### Prueba de atributo (acero + obsidiana y sus sustitutos)');
  table('Atributo', ...PROFILES);
  for (const a of [1, 2, 3, 4, 5]) row(a, ...PROFILES.map((dice) => pct(testChance(a, { dice }))));
  console.log(`\nDados: ${PROFILES.map((dice) => diceOf({ dice }, TEST_DICE).join(' + ')).join(' · ')}`);

  // the basic attack of everyone against everyone's defence, at the least range the card needs, straight from the content
  const unit = (defId: string, a: 1 | 2): Unit => ({ id: defId, defId, side: UNIT_DEFS[defId]!.side, statuses: [], equipment: {}, inventory: [], upgrades: [], act: a } as unknown as Unit);
  const foes = Object.keys(UNIT_DEFS).filter((id) => UNIT_DEFS[id]!.side === 'enemy' && ABILITIES[UNIT_DEFS[id]!.basic]?.dice?.length);
  for (const [title, from, to] of [['Héroes contra monstruos', [...HERO_IDS], foes], ['Monstruos contra héroes', foes, [...HERO_IDS]]] as const) for (const a of [1, 2] as const) {
    console.log(`\n### ${title}, acto ${a} (media de ${from.length} × ${to.length} ataques básicos, cálculo exacto)`);
    table('Reglas', 'Falla (✕)', 'Daño medio', 'Ataques sin daño', 'Remata de un golpe');
    for (const dice of PROFILES) {
      const all = from.flatMap((x) => to.map((y) => {
        const u = unit(x, a), v = unit(y, a), card = ABILITIES[UNIT_DEFS[x]!.basic]!, pools = [diceOf({ dice }, attackDiceOf(u, card)), diceOf({ dice }, defenseDiceOf(v, u))] as const;
        const o = attackOdds(...pools, { hp: maxHpOf(v), card });
        return { miss: o.miss, harm: o.harm, kill: o.kill, none: 1 - attackOdds(...pools, { hp: 1, card }).kill };
      }));
      const mean = (k: keyof (typeof all)[number]) => all.reduce((s, o) => s + o[k], 0) / all.length;
      row(dice, pct(mean('miss')), mean('harm').toFixed(2), pct(mean('none')), pct(mean('kill')));
    }
  }
} else if (mode === 'play' && MAPS[mapId!]) {
  const owners = Object.fromEntries(HERO_IDS.map((h) => [h, 'bot']));
  table('Mapa', 'Acto', 'Dados', 'IA', 'Partidas', 'Victorias', 'Derrotas', 'Sin acabar', 'Rondas', 'Daño de héroes por ronda', 'Daño parado por ronda');
  for (const dice of PROFILES) for (const exact of [false, true]) {
    DICE_PROFILES[dice].exactAi = exact; // this process only: tells what the dice change from what the AI changes
    let wins = 0, losses = 0, rounds = 0, dealt = 0, blocked = 0;
    for (let seed = 1; seed <= Number(n); seed++) {
      const { state: s } = autoplay(createGame({ seed, owners, mapId, act: Number(act) as 1 | 2, dice }), { maxCommands: 4000 });
      if (s.phase === 'victory') wins++; else if (s.phase === 'defeat') losses++;
      rounds += s.round;
      for (const st of Object.values(s.stats)) { dealt += st.damageDealt; blocked += st.damageBlocked; }
    }
    row(mapId!, act, dice, exact ? 'exacta' : 'de campaña', n, wins, losses, Number(n) - wins - losses, (rounds / Number(n)).toFixed(1), (dealt / rounds).toFixed(2), (blocked / rounds).toFixed(2));
  }
} else { console.error(`uso: dice odds | dice play <${Object.keys(MAPS).join('|')}> <1|2> [partidas]`); process.exit(2); }
