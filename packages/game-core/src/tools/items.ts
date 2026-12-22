// The catalogue from the command line. Everything only reports until --write is given.
// Usage: pnpm items check
//        pnpm items import <table.csv|rows.json> <shop-1|shop-2|loot> [--overwrite] [--write]
//        pnpm items audit [--write]        balance figures; --write also records how far each entry has come (states.json)
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { catalogIssues, planImport, type Issue } from '../catalog-check';
import type { ItemFile } from '../content/catalog';

const dir = fileURLToPath(new URL('../content/catalog/', import.meta.url));
const [task, ...rest] = process.argv.slice(2), flag = (f: string) => rest.includes(f), args = rest.filter((x) => !x.startsWith('--'));
const show = (l: Issue[]) => l.forEach((i) => console.log(`${i.file}${i.row ? `:${i.row}` : ''} [${i.id}] ${i.field}: ${i.text}`));
/** Whole or not at all. */
const save = (file: string, data: unknown) => { writeFileSync(`${file}.new`, `${JSON.stringify(data, null, 1)}\n`); renameSync(`${file}.new`, file); };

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
  if (issues.length) { console.log(`${issues.length} problemas: no se escribe nada`); process.exitCode = 1; } else if (flag('--write')) { save(target, plan.next); console.log(`escrito ${name}.json`); } else console.log('Solo vista previa: añade --write para guardar');
} else {
  console.log('Uso: pnpm items check | import <tabla.csv|filas.json> <shop-1|shop-2|loot> [--overwrite] [--write]');
  process.exitCode = 1;
}
