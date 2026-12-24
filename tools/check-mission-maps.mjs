// Checks the ```mapa blocks of docs/MISIONES.md until Hito 04 turns them into MapDef (then validateMapDef takes over).
// Usage: node tools/check-mission-maps.mjs [path]. Exit code 1 if any map is invalid.
import { readFileSync } from 'node:fs';

const LEGEND = '#.~=-RDGLPT,FSKOEZ_%234*onglhvrHCXB^s';
const BLOCKED = '#LPT,FSK';
const file = process.argv[2] ?? new URL('../docs/MISIONES.md', import.meta.url);
const text = readFileSync(file, 'utf8');
const blocks = [...text.matchAll(/```mapa ([^\n]+)\n([\s\S]*?)```/g)].map((m) => ({ name: m[1].trim(), rows: m[2].trimEnd().split('\n') }));

let failed = 0;
for (const { name, rows } of blocks) {
  const errs = [];
  const w = rows[0].length, h = rows.length;
  rows.forEach((r, y) => { if (r.length !== w) errs.push(`fila ${y} mide ${r.length}, no ${w}`); });
  const at = (x, y) => rows[y]?.[x] ?? '#';
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = at(x, y);
    if (!LEGEND.includes(c)) errs.push(`signo desconocido '${c}' en ${x},${y}`);
    if ((y === 0 || y === h - 1 || x === 0 || x === w - 1) && c !== '#' && c !== 'L') errs.push(`borde sin muro en ${x},${y}`);
  }
  const count = (c) => rows.join('').split(c).length - 1;
  if (count('E') < 4) errs.push(`solo ${count('E')} casillas de inicio`);
  if (count('2') < 1) errs.push('ninguna ficha de búsqueda 2');
  // connectivity: 8 directions (diagonals always allowed), doors and gates count as open
  const seen = new Set();
  const queue = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) === 'E') { seen.add(`${x},${y}`); queue.push([x, y]); }
  while (queue.length) {
    const [x, y] = queue.pop();
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (seen.has(k) || nx < 0 || ny < 0 || nx >= w || ny >= h || BLOCKED.includes(at(nx, ny))) continue;
      seen.add(k); queue.push([nx, ny]);
    }
  }
  const lost = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!BLOCKED.includes(at(x, y)) && !seen.has(`${x},${y}`)) lost.push(`${x},${y}`);
  if (lost.length) errs.push(`${lost.length} casillas inalcanzables: ${lost.slice(0, 6).join(' ')}${lost.length > 6 ? '…' : ''}`);

  const inv = [...'Zo*nglhvr_%OG234'].map((c) => count(c) ? `${c}×${count(c)}` : '').filter(Boolean).join(' ');
  console.log(`${errs.length ? 'FALLA' : 'ok   '} ${name} (${w}×${h}) ${inv}`);
  for (const e of errs) console.log(`        - ${e}`);
  if (errs.length) failed++;
}
console.log(`${blocks.length} mapas, ${failed} con errores`);
process.exit(failed ? 1 : 0);
