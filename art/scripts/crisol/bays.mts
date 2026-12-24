// Every place of a map where a wall can carry a `bay_*` (it needs two cells of wall, level, facing the room and away from corners).
//   npx tsx art/scripts/crisol/bays.mts <mapId> [--check]   (only whether the ones it has all stand)
import { getMap, type GameMap } from '../../../packages/game-core/src/index';
import { stoodOn } from '../../../apps/web/src/app/render/art/kit-props';
import { vaultPlaces } from '../../../apps/web/src/app/render/art/vault';

const map: GameMap = getMap(process.argv[2]!), own = map.def.decor;
const shape = { profile: () => null };
const bays = (decor: typeof own) => { map.def.decor = decor; return Object.entries(vaultPlaces(map, shape)).filter(([k]) => k.startsWith('bay_')).flatMap(([, v]) => v).length; };
const keep = own.filter((d) => !d.kind.startsWith('bay_'));
if (!process.argv.includes('--check')) for (const face of ['S', 'E', 'N', 'W'] as const) {
  const rows: string[] = [];
  for (let y = 0; y < map.height; y++) { const xs = []; for (let x = 0; x < map.width; x++) if (bays([...keep, { kind: 'bay_cloth', x, y, face }])) xs.push(x); if (xs.length) rows.push(`  y${y}: ${xs.join(' ')}`); }
  console.log(face + '\n' + rows.join('\n'));
}
const wanted = own.filter((d) => d.kind.startsWith('bay_')), lost = wanted.filter((d) => !bays([...keep, d]));
console.log(`${wanted.length} bays on the map, ${bays(own)} stand`, lost.length ? `dropped: ${JSON.stringify(lost)}` : '');
const bare = []; for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (map.char(x, y) === 'b' && map.levelAt(x, y) > -6 && !keep.some((d) => stoodOn(d, x, y))) bare.push(`${x},${y}`);
console.log('scenery cells with nothing on them:', bare.join(' ') || 'none');
