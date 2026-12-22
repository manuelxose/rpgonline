// Whole campaigns played by the bot on the real boards, from the first page to the last (docs/OBJETOS.md §10).
// Usage: pnpm items:campaign [from=1] [to=1] [--trace]   one line per mission; --trace adds what the Hollow thought about its relics
import { ASHES_BOOK, ITEMS, RELICS, autoplay, missionReport, played, simulateCampaign, startBook } from '../index';

const [from = 1, to = from] = process.argv.slice(2).filter((x) => !x.startsWith('--')).map(Number), trace = process.argv.includes('--trace');
const name = (id: string) => ITEMS[id]?.name ?? id, dark = (id: string) => RELICS[id]?.name ?? id;
for (let seed = from; seed <= to; seed++) {
  const thoughts: string[][] = [];
  const t0 = Date.now(), { visits, end } = simulateCampaign(ASHES_BOOK, startBook(ASHES_BOOK, seed), played((s) => {
    // the trace keeps the last lines only: gather them as the game goes on
    const lines: string[] = [];
    const r = autoplay(s, { maxCommands: 4000, seen: (x) => { for (const l of x.aiTrace) if (/ (usa|guarda) /.test(l) && !lines.includes(l)) lines.push(l); } });
    thoughts.push([...(r.state.arsenal?.why ?? []), ...lines]);
    return r.state;
  }, missionReport, (_, place) => { if (place.kind === 'skirmish') thoughts.pop(); }));
  console.log(`\n# semilla ${seed} · ${visits.length} misiones · ${visits.filter((v) => v.by === 'heroes').length} ganadas · final ${end.phase} · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  visits.forEach((v, i) => {
    const relics = (v.account.relics ?? []).map((r) => `${r.to === 'hollow' ? `el Hueco: ${dark(r.id)}` : `${r.from ? 'recuperada: ' : ''}${name(r.id)}`}`).join(', ');
    console.log(`${v.by === 'heroes' ? 'GANA ' : 'CAE  '} ${v.name.padEnd(30)} oro ${v.account.gold.join('→').padEnd(9)} ${relics && `reliquia ${relics}`}${v.account.items?.length ? ` · trae ${v.account.items.map(name).join(', ')}` : ''}${v.bought.length ? ` · compra ${v.bought.map((b) => `${name(b.item)} (${b.hero})`).join(', ')}` : ''}${v.arsenal ? ` · el Hueco llevó ${Object.entries(v.arsenal).map(([id, a]) => `${dark(id)} [${a.by}, ${a.used} usos${a.lost ? ', perdida' : ''}]`).join(', ')}` : ''}`);
    if (trace) for (const l of thoughts[i] ?? []) console.log(`        ${l}`);
  });
}
