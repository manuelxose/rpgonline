// Runs an art script inside headless Blender (offline production only; the game never needs Blender).
//   node tools/blender.mjs art/scripts/characters.py sylra
// Blender: BLENDER_EXE, else the newest "C:/Program Files/Blender Foundation/Blender */blender.exe", else PATH.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

function findBlender() {
  if (process.env.BLENDER_EXE) return process.env.BLENDER_EXE;
  const base = 'C:/Program Files/Blender Foundation';
  const found = existsSync(base) ? readdirSync(base)
    .filter((d) => existsSync(join(base, d, 'blender.exe')))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) : [];
  return found.length ? join(base, found.at(-1), 'blender.exe') : 'blender';
}

const [script, ...args] = process.argv.slice(2);
if (!script) { console.error('uso: node tools/blender.mjs <script.py> [args...]'); process.exit(2); }
// Blender does not put the script's folder on sys.path nor strip its own argv; the shim does both.
const shim = "import os,sys,runpy;a=sys.argv[sys.argv.index('--')+1:];sys.path.insert(0,os.path.dirname(a[0]));sys.argv=a;runpy.run_path(a[0],run_name='__main__')";
const r = spawnSync(findBlender(), ['--background', '--factory-startup', '--python-exit-code', '1', '--python-expr', shim, '--', resolve(script), ...args], { stdio: 'inherit' });
if (r.error) { console.error(`[blender] ${r.error.message}. Define BLENDER_EXE.`); process.exit(1); }
process.exit(r.status ?? 1);
