/**
 * Identity snapshot of the five protected heroes: definitions, starting kits, signature cards and SHA-256 of every tracked asset.
 * `tsx src/tools/protected-snapshot.ts --write` takes it (only on a reviewed baseline); without the flag it compares and exits 1 on a difference.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { ABILITIES } from '../content/abilities';
import { ITEMS, startingLoadout } from '../content/items';
import { HEROES, type HeroId } from '../content/units';

export const PROTECTED: HeroId[] = ['silvia', 'dorrin', 'inigo', 'manveth', 'martino'];
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const file = fileURLToPath(new URL('../fixtures/protected-heroes.json', import.meta.url));

export function definitions() {
  return Object.fromEntries(PROTECTED.map((h) => {
    const def = HEROES[h]!, kit = startingLoadout(h);
    return [h, { def, kit, cards: Object.fromEntries(def.abilities.map((a) => [a, ABILITIES[a]])), gear: Object.fromEntries(Object.values(kit.equipment).map((i) => [i, ITEMS[i!]])) }];
  }));
}
/** Git blob-independent: the hash is of the bytes on disk, LF and CRLF alike for text. */
export function assets(): Record<string, string> {
  const files = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }).split('\n')
    .filter((f) => /(silvia|dorrin|inigo|manveth|martino|hero-4\.)/.test(f) && !/\.(ts|md|py|json|mjs)$/.test(f));
  return Object.fromEntries(files.sort().map((f) => [f, createHash('sha256').update(readFileSync(join(root, f))).digest('hex')]));
}

if (process.argv[1]?.endsWith('protected-snapshot.ts')) {
  const now = JSON.parse(JSON.stringify({ definitions: definitions(), assets: assets() }));
  if (process.argv.includes('--write')) { writeFileSync(file, JSON.stringify(now, null, 1) + '\n'); console.log(`${Object.keys(now.assets).length} assets, ${PROTECTED.length} heroes written`); }
  else {
    const was = JSON.parse(readFileSync(file, 'utf8'));
    // fields the engine has added since (an item's `hands`) are not part of the identity: only what was there is compared
    const only = (a: unknown, b: unknown): unknown => (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) ? Object.fromEntries(Object.entries(b).filter(([k]) => k in a || k !== 'hands').map(([k, v]) => [k, only((a as Record<string, unknown>)[k], v)])) : b);
    const bad = [...Object.keys({ ...was.assets, ...now.assets }).filter((f) => was.assets[f] !== now.assets[f]), ...PROTECTED.filter((h) => JSON.stringify(was.definitions[h]) !== JSON.stringify(only(was.definitions[h], now.definitions[h])))];
    console.log(bad.length ? 'CHANGED: ' + bad.join(', ') : `identical: ${PROTECTED.length} heroes, ${Object.keys(was.assets).length} assets`);
    process.exit(bad.length ? 1 : 0);
  }
}
