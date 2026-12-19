import type { MapDef } from '../map';

/**
 * Two islets of scenery floating south of El Paso del Cuervo, apart from the board and from each other: no areas, units,
 * objects or rules, nobody walks there. Kept out of raven-pass.ts so the two can be edited apart; withRavenIslets lays
 * them under the map at load time, beyond a band of void (' ', open air over the painted backdrop). Inside each islet the
 * pieces float apart too, over the same void, joined only by narrow necks of path. Same legend as raven-pass.ts.
 * West, the islet of hanging water: a path bending down to a river bank; under the bank a crag whose pool falls in a curtain
 * over a ledge, and beside the curtain a stairwell down to a second level under the islet's ground (MapDef.roof): a passage
 * behind the falls, a hall round a pillar and a crypt; a long track south between pools to an old
 * stair going down into a crypt (`>`), a meadow cut by a stream, and a pond off the bank's east end; water runs off its edges on every side
 * (outflows.ts). East, the islet of the old camp: a field and a lair inside a ruined wall, a track between pools
 * and a meadow below them, and at the foot a caravan road with a broken wagon beside a camp round a fire pit.
 */
const FARM = [
  '       owwwww~  &..Y',
  '       ....&&.  ~~~&',
  ' Y.........&&...~ww.',
  ' ..&ww&o.o.&Y...~ww&',
  ' ............&  ~~w.',
  ' ...||ss....     ~~ ',
  ' ...ww...&..     .& ',
  ' &.........o&    o. ',
  ' ............       ',
  ' ...........&       ',
  '&...........~       ',
  '&.&&o...&~..~       ',
  'Y..&     &..&       ',
  'www~     ~~..       ',
  'w~w~     ~~.&       ',
  '&..&     &..&       ',
  ' ..      Y..&       ',
  ' ..       ..        ',
  ' ..       ..        ',
  ' &.       >>&       ',
  ' ..       >>o       ',
  ' .&                 ',
];
const FARM_GROUND = [
  'fffffffmwwwwwwfffmmf',
  'fffffffgmmmffmffwwwf',
  'ffddddddddgffgddwwwm',
  'fddrwwrrdddffgddwwwf',
  'fddssssssdddgfffwwwm',
  'fddrwwsssdddfffffwwf',
  'fddgwwssgfddfffffmff',
  'ffdgggggggddgffffggf',
  'fddgggggggddgfffffff',
  'fddgggggggddffffffff',
  'fgggggggggddwfffffff',
  'mgfgrgggrwddwfffffff',
  'mmmfffffffddffffffff',
  'wwwwfffffwwdgfffffff',
  'wwwwfffffwwdffffffff',
  'fmmfffffffddffffffff',
  'fddfffffffddffffffff',
  'fddfffffffddffffffff',
  'fddfffffffddffffffff',
  'ffdfffffffssffffffff',
  'fddfffffffsssfffffff',
  'fdffffffffffffffffff',
];
/** Heights of the islet of hanging water: its land at 4, the crag at 8 with its pool, and the level under the land at 0, reached by
 *  the two-wide stair (2) into the open pit (0) beside the falls. */
const FARM_LEVELS = [
  '00000004444444004444',
  '00000004444444004444',
  '04444444444444444444',
  '04488888444444444444',
  '04400000444444004444',
  '04404422444400000440',
  '04404444444400000440',
  '04000040000440000440',
  '04004000400440000000',
  '04000040000440000000',
  '44444440000440000000',
  '44444444444440000000',
  '44440000044440000000',
  '44440000044440000000',
  '44440000044440000000',
  '44440000044440000000',
  '04400000044440000000',
  '04400000004400000000',
  '04400000004400000000',
  '04400000004440000000',
  '04400000004440000000',
  '04400000000000000000',
];
/** The islet's ground over the lower level: walkable on top at level 4 (MapDef.roof). */
const FARM_ROOF = [
  '....................',
  '....................',
  '....................',
  '....................',
  '...444..............',
  '...4................',
  '...4................',
  '..4444.4444.........',
  '..44.444.44.........',
  '..4444.4444.........',
  '.......4444.........',
  '....................',
  '....................',
  '....................',
  '....................',
  '....................',
  '....................',
  '....................',
  '....................',
  '....................',
  '....................',
  '....................',
];
const CROSSING = [
  '   ..           ',
  ' &...&.  &...###',
  ' Y.o..&  .&....#',
  ' &.....  ..&..&#',
  ' Y..o......,,..#',
  ' &.&..&  &,,.&.#',
  ' Y....Y  .,...&#',
  ' &&...&  ,.&..&#',
  '    ..      ..  ',
  '    ..      ..  ',
  '   &..&   &...&Y',
  '   .~~~   &....&',
  '   ..~~   ..o..&',
  '   &..&   &...&Y',
  '   ~..~   Y..&.&',
  '   ~..~   &&..&Y',
  '   &..&     ..  ',
  '   &..Y     ..  ',
  '    ..      ..  ',
  '    ..      ..  ',
  '   &....&  &...Y',
  '   Y..&..  ....&',
  '&........  ....&',
  '...............Y',
  '&.&&.....  &..&&',
  '   &Y&&o&  Y&&Y&',
];
const CROSSING_GROUND = [
  'fffddfffffffffff',
  'ffgdgfgfffgggrrr',
  'ffgdggfffgfggggr',
  'ffgddggffgdfggfr',
  'ffggdddddddvgggr',
  'ffgfdgffffvvdfgr',
  'ffggdgfffgvvdgfr',
  'fffgdgfffgvfdgfr',
  'ffffddffffffddff',
  'ffffddffffffddff',
  'ffffddfffffgdgff',
  'fffmwwwffffgdggf',
  'fffgdwwfffgggggf',
  'ffffddfffffgggff',
  'fffwddwffffggfgf',
  'fffwddwfffffggff',
  'ffffddffffffddff',
  'ffffddffffffddff',
  'ffffddffffffddff',
  'ffffddffffffddff',
  'ffffggggffffgggf',
  'ffffddfddffgdddf',
  'fddddddddffgdddf',
  'ddddgggggddgdddf',
  'fgffgggggfffggff',
  'fffffffmffffffff',
];
/** Same terrain as the scenery on the pass, with one cell of open air around the playable board.
 * Edits use the source tile coordinates so paths and props stay aligned with the two original islands. */
export function playableIslet(id: 'farm' | 'crossing', edits: [number, number, string][]) {
  const [tiles, soil, levels, roof] = id === 'farm' ? [FARM, FARM_GROUND, FARM_LEVELS, FARM_ROOF] : [CROSSING, CROSSING_GROUND, flat(CROSSING), null];
  const pad = (lines: string[], fill: string) => {
    const rim = fill.repeat(lines[0].length + 2);
    return [rim, ...lines.map(line => fill + line + fill), rim];
  };
  const rows = pad(tiles, ' ');
  for (const [x, y, tile] of edits) {
    const row = rows[y + 1];
    rows[y + 1] = row.slice(0, x + 1) + tile + row.slice(x + 2);
  }
  return { rows, ground: pad(soil, 'f'), elevation: pad(levels, '0'), ...(roof ? { roof: pad(roof, '.') } : {}) };
}

/** Level 1 on land, 0 in the open air around it. */
const flat = (tiles: string[]) => tiles.map(row => row.replace(/[^ ]/g, '1').replace(/ /g, '0'));

/** Rows of open air between the board and the islets. */
const GAP = 6;

/** The map with both islets under it; an export that already has them (from the editor) comes back as it is. */
export function withRavenIslets(base: MapDef): MapDef {
  if (base.rows.at(-1)?.endsWith(CROSSING.at(-1)!)) return base;
  const w = base.rows[0]!.length, ax = w - CROSSING[0]!.length;
  if (ax < FARM[0]!.length + 2) throw new Error('El Paso del Cuervo is too narrow for its islets');
  // fill outside the islets; isle replaces their own characters (their height, no deck)
  const part = (row: string | undefined, len: number, fill: string, isle: string | null) => (row ? (isle ? row.replace(/[^ ]/g, isle).replace(/ /g, fill) : row) : fill.repeat(len));
  const band = (farm: string[], crossing: string[], fill: string, isle: string | null) =>
    Array.from({ length: GAP + Math.max(farm.length, crossing.length) }, (_, i) => i < GAP ? fill.repeat(w)
      : part(farm[i - GAP], FARM[0]!.length, fill, isle) + fill.repeat(ax - FARM[0]!.length) + part(crossing[i - GAP], CROSSING[0]!.length, fill, isle));
  return {
    ...base,
    rows: [...base.rows, ...band(FARM, CROSSING, ' ', null)],
    ground: base.ground && [...base.ground, ...band(FARM_GROUND, CROSSING_GROUND, 'f', null)],
    elevation: base.elevation && [...base.elevation, ...band(FARM_LEVELS, flat(CROSSING), '0', null)],
    deck: base.deck && [...base.deck, ...band(FARM, CROSSING, '.', '.')],
    roof: [...(base.roof ?? base.rows.map(() => '.'.repeat(w))), ...band(FARM_ROOF, CROSSING.map(row => '.'.repeat(row.length)), '.', null)],
  };
}
