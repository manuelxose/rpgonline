import type { MapDef } from '../map';

/**
 * LAS TIERRAS DE LABOR — two islets of scenery floating south of El Paso del Cuervo, apart from the board and from each
 * other: no areas, units, objects or rules, nobody walks there. Kept out of raven-pass.ts so the two can be edited apart;
 * withRavenIslets lays them under the map at load time, beyond a band of void (' ', open air over the painted backdrop).
 * Same legend as raven-pass.ts. The farm (fields over the brook, west path, furrows, pastures) floats under the forest edge,
 * the fire pit crossing (pond, fire pit, overturned cart, overgrown garden, caravan road) under the village.
 */
const FARM = [
  'Y&&&&Y&&&&Y&&&&Y',
  '&&Y&&wwwwww&Y&&&',
  '&..Y..........Y&',
  '&............&.&',
  '&.......Y......&',
  'Y..............Y',
  '&..&.....b&&...&',
  '&..&......&&...&',
  '&..&......&Y...&',
  '&.oY......&....&',
  'Y..&......Y....Y',
  '&..&......&....&',
  '&..&Y&&&&Y&o...&',
  '&..&&&Y&&&&...Y&',
  '&..Y&&&&Y&&....&',
  'Y..&&Y&&&&Y....Y',
  '&..&&&&Y&&&&..&&',
  '&..&Y&&&&Y&&..Y&',
  '&Y&&&&Y&&&&Y&&&&',
];
const FARM_GROUND = [
  'ffffffffffffffff',
  'ffffwwwwwwwwffff',
  'fgggwwwwwwwwgggf',
  'fggggggggggggggf',
  'fggggggggggggggf',
  'fggggggggggggggf',
  'fddfddddddffgggf',
  'fddfmmmmmmffgggf',
  'fddfddddddffgggf',
  'fddfmmmmmmfgddgf',
  'fddfddddddfgddgf',
  'fddfmmmmmmfgddgf',
  'fddffffffffgddgf',
  'fddffffffffgddgf',
  'fddffffffffgddgf',
  'fddffffffffgddgf',
  'fvvfffffffffddff',
  'fvvfffffffffddff',
  'ffffffffffffffff',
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
  const part = (row: string | undefined, len: number, fill: string, isle: string | null) => (row ? (isle ? isle.repeat(len) : row) : fill.repeat(len));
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
