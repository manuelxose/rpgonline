import type { MapDef } from '../map';

/**
 * Two islets of scenery floating south of El Paso del Cuervo, apart from the board and from each other: no areas, units,
 * objects or rules, nobody walks there. Kept out of raven-pass.ts so the two can be edited apart; withRavenIslets lays
 * them under the map at load time, beyond a band of void (' ', open air over the painted backdrop; also inside an islet,
 * round its arms). Same legend as raven-pass.ts.
 * West, the islet of hanging water: a path bending down to a river bank, a long track south between pools to an old
 * stair, a meadow cut by a stream, and a pond off the bank's east end; water runs off its edges on every side
 * (outflows.ts). East, the fire pit crossing (pond, fire pit, overturned cart, overgrown garden, caravan road).
 */
const FARM = [
  '     owwwww~ &..Y',
  '     ....&&..~~~&',
  ' Y.......&&..~ww.',
  ' ..&...o.&Y..~ww&',
  ' ..  &&....& ~~w.',
  ' .&    &..&   ~~ ',
  ' ..    &...   .& ',
  ' &.    ~..&   o. ',
  '&..Y   ~..~      ',
  '&.&.   ~..~      ',
  'Y..&   &..&      ',
  'www~   ~~..      ',
  'w~w~   ~~.&      ',
  '&..&   &..&      ',
  ' ..    Y..&      ',
  ' &.     ..&      ',
  ' ..     o..      ',
  ' .&              ',
];
const FARM_GROUND = [
  'fffffmwwwwwwffmmf',
  'fffffgmmmffmdwwwf',
  'ffddddddgffgdwwwm',
  'fddfdddddffgdwwwf',
  'fddffffdddgffwwwm',
  'fdffffffddffffwwf',
  'fddfffffddgfffmff',
  'ffdffffwddffffggf',
  'fggffffwddwffffff',
  'mgfgfffwddwffffff',
  'mmmfffffddfffffff',
  'wwwwfffwwdgffffff',
  'wwwwfffwwdfffffff',
  'fmmfffffddfffffff',
  'fddfffffddfffffff',
  'ffdfffffssfffffff',
  'fddfffffsssffffff',
  'fdfffffffffffffff',
];
const CROSSING = [
  'Y&&&&Y&&&&Y&&&&Y&&&&Y&',
  '&&Y&&&&Y&......&&Y&&&&',
  '&&&...&........&&&&Y&&',
  '&Y&...Y....F...&Y&&&&Y',
  '&&&...&...o.o..&&&Y&&&',
  'Y&&...&&&......Y&&&&Y&',
  '&&Y...&Y&......&&Y&&&&',
  '&o.....Y&..........Y&&',
  '&.~~~~~.&..b....Y....Y',
  '&.~www~...........Y..&',
  'Y.~www~..........o..Y&',
  '&.~~~~~.&......&&Y&&&&',
  '&Y......&......&&&&Y&&',
  '&Y&&&&Y&&......&Y&&&&Y',
  '&&&Y&&&...........Y&&&',
  'Y&&&&Y&...........&&Y&',
  '&&Y&&&&Y&..b......&&&&',
  '&&&&Y&&&&......&&&&Y&&',
  '&Y&&&&Y&&o.....&Y&&&&Y',
  '&&&Y&&&&Y&&&&Y&&&&Y&&&',
];
const CROSSING_GROUND = [
  'ffffffffffffffffffffff',
  'fffffffffddddddfffffff',
  'fffvvvfggvvvvvvfffffff',
  'fffvvvfggvddddvfffffff',
  'fffvvvfggvddddvfffffff',
  'fffvvvfffvvvvvvfffffff',
  'fffvvvfffddddddfffffff',
  'fgggggggfggddgggggggff',
  'fgwwwwwgfggddggggggggf',
  'fgwwwwwgdddddddggggggf',
  'fgwwwwwgdddddddgggggff',
  'fgwwwwwgfggddggfffffff',
  'fgggggggfggddggfffffff',
  'fffffffffggddggfffffff',
  'fffffffggggdddddddffff',
  'fffffffggggdddddddffff',
  'fffffffffggdddddddffff',
  'fffffffffggddggfffffff',
  'fffffffffggddggfffffff',
  'ffffffffffffffffffffff',
];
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
    Array.from({ length: GAP + crossing.length }, (_, i) => i < GAP ? fill.repeat(w)
      : part(farm[i - GAP], FARM[0]!.length, fill, isle) + fill.repeat(ax - FARM[0]!.length) + part(crossing[i - GAP], CROSSING[0]!.length, fill, isle));
  return {
    ...base,
    rows: [...base.rows, ...band(FARM, CROSSING, ' ', null)],
    ground: base.ground && [...base.ground, ...band(FARM_GROUND, CROSSING_GROUND, 'f', null)],
    elevation: base.elevation && [...base.elevation, ...band(FARM, CROSSING, '0', '1')],
    deck: base.deck && [...base.deck, ...band(FARM, CROSSING, '.', '.')],
  };
}
