// The catalogue from the command line. Everything only reports until --write is given.
// Usage: pnpm items check
//        pnpm items import <table.csv|rows.json> <shop-1|shop-2|loot> [--overwrite] [--write]
//        pnpm items matrix                 coverage tables, written to docs/objetos/MATRIZ.md
//        pnpm items audit [--write]        balance figures; --write also records how far each entry has come (states.json)
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { catalogIssues, planImport, type Issue } from '../catalog-check';
import type { ItemFile } from '../content/catalog';

const dir = fileURLToPath(new URL('../content/catalog/', import.meta.url));
const [task, ...rest] = process.argv.slice(2), flag = (f: string) => rest.includes(f), args = rest.filter((x) => !x.startsWith('--'));
const show = (l: Issue[]) => l.forEach((i) => console.log(`${i.file}${i.row ? `:${i.row}` : ''} [${i.id}] ${i.field}: ${i.text}`));
/** Whole or not at all, with one entry per line so that a change reads as one. */
const save = (file: string, text: string) => { writeFileSync(`${file}.new`, text); renameSync(`${file}.new`, file); };
const sheet = ({ items, ...head }: ItemFile) => `${JSON.stringify(head).slice(0, -1)},"items":[\n${items.map((i) => JSON.stringify(i)).join(',\n')}\n]}\n`;

if (task === 'check') {
  const issues = catalogIssues();
  show(issues);
  console.log(issues.length ? `${issues.length} problemas` : 'Catálogo correcto');
  process.exitCode = issues.length ? 1 : 0;
} else if (task === 'import' && args.length === 2 && ['shop-1', 'shop-2', 'loot'].includes(args[1]!)) {
  const [source, name] = args as [string, string], target = `${dir}${name}.json`;
  const plan = planImport(JSON.parse(readFileSync(target, 'utf8')) as ItemFile, readFileSync(source, 'utf8'), source.endsWith('.csv') ? 'csv' : 'json', source, flag('--overwrite') ? 'overwrite' : 'skip');
  // against the rest of the game as well: ids and names in the other files, what chests name
  const issues = [...plan.issues, ...(plan.issues.length ? [] : catalogIssues({ [`${name}.json`]: plan.next }))];
  show(issues);
  console.log(`nuevas ${plan.added.length}: ${plan.added.join(', ') || '—'}\niguales ${plan.same.length}`);
  for (const c of plan.changed) console.log(`distinta [${c.id}] ${c.fields.join(', ')} → ${c.written ? 'se sobrescribe' : 'se conserva la actual (--overwrite para cambiarla)'}`);
  if (issues.length) { console.log(`${issues.length} problemas: no se escribe nada`); process.exitCode = 1; } else if (flag('--write')) { save(target, sheet(plan.next)); console.log(`escrito ${name}.json`); } else console.log('Solo vista previa: añade --write para guardar');
} else if (task === 'audit') {
  const { inBand, poolWorth, review, weigh, BAND } = await import('../audit');
  const { RELIC_ROWS } = await import('../content/catalog'), relics = new Set(RELIC_ROWS.map((r) => r.id));
  // a painting of its own (docs/OBJETOS.md): a borrowed one does not count, and a relic needs its two faces
  const painted = (f: string) => existsSync(fileURLToPath(new URL(`../../../../apps/web/public/assets/illustrations/${f}.webp`, import.meta.url)));
  const artOf = (id: string) => (painted(id) && (!relics.has(id) || painted(`${id}.hollow`)) ? 'ART_READY' as const : 'ART_PENDING' as const);
  const rows = weigh().sort((a, b) => a.act - b.act || a.group.localeCompare(b.group) || a.power - b.power);
  for (const w of rows) console.log(`${w.act} ${w.group.padEnd(6)} ${w.id.padEnd(24)} ♥/ronda ${w.power.toFixed(2).padStart(6)}  precio ${String(w.price).padStart(3)}  justo ${w.fair.toFixed(0).padStart(3)}  ${(w.off * 100).toFixed(0).padStart(4)}%${inBand(w) ? '' : '  << fuera de banda'}`);
  for (const p of poolWorth()) console.log(`${p.id.padEnd(14)} ${p.results} resultados · ${p.gold.toFixed(1)} de oro por cofre · vacío ${(p.empty * 100).toFixed(1)}%`);
  const states = review(artOf), n = (s: string) => Object.values(states).filter((x) => x.state === s).length;
  console.log(`banda ±${BAND * 100}% · fuera ${rows.filter((w) => !inBand(w)).length} de ${rows.length} · ${['DRAFT', 'VALIDATED', 'BALANCED', 'GAMEPLAY_READY'].map((s) => `${s} ${n(s)}`).join(' · ')}`);
  if (flag('--write')) { save(`${dir}states.json`, `{\n${Object.entries(states).map(([id, x]) => `${JSON.stringify(id)}: ${JSON.stringify(x)}`).join(',\n')}\n}\n`); console.log('escrito states.json'); }
} else if (task === 'matrix') {
  const { coverage } = await import('./coverage'), folder = fileURLToPath(new URL('../../../../docs/objetos/', import.meta.url));
  mkdirSync(folder, { recursive: true });
  save(`${folder}MATRIZ.md`, coverage());
  console.log('escrito docs/objetos/MATRIZ.md');
} else {
  console.log('Uso: pnpm items check | matrix | audit [--write] | import <tabla.csv|filas.json> <shop-1|shop-2|loot> [--overwrite] [--write]');
  process.exitCode = 1;
}
