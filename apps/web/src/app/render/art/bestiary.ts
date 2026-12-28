/**
 * The bestiary: figures sculpted by art/scripts/bestiary and the reference of the inventory each one answers to.
 * Names, roles and rules live in units.ts; docs/art/bestiary/README.md is generated from here (tools/bestiary-manifest.ts).
 */
import { BEASTS } from '@aoth/game-core';

export interface Beast {
  /** Entry of the inventory, or of the expansion document. */
  ref: `REF-${number}` | `MON-${number}` | `BOSS-${number}` | `LIT-${number}` | `CRI-${number}` | `CAL-${number}` | `SAR-${number}`;
  /** Short and long side of the block it covers. */
  cells: readonly [number, number];
  /** Where that size comes from: the inventory, the rules already in the game, or our own proposal. */
  from: 'inventario' | 'reglas' | 'propuesta' | 'ampliación';
  /** Radius of the ring under it. */
  radius: number;
  /** Its body is long: it lies along its cells. */
  long?: boolean;
  /** Captains have a figure of their own, `<id>_captain`. */
  captain?: boolean;
}

export const BESTIARY = {
  hollow_guard: { ref: 'REF-15', cells: [1, 1], from: 'inventario', radius: .4, captain: true },
  crypt_brute: { ref: 'REF-18', cells: [1, 2], from: 'reglas', radius: .56, captain: true },
  seradyn: { ref: 'REF-04', cells: [1, 1], from: 'reglas', radius: .5 },
  seradyn_echo: { ref: 'REF-04', cells: [1, 1], from: 'reglas', radius: .5 },
  seradyn_herald: { ref: 'REF-04', cells: [1, 1], from: 'reglas', radius: .5 },
  odrana: { ref: 'REF-05', cells: [1, 1], from: 'propuesta', radius: .46 },
  varkhul: { ref: 'REF-07', cells: [1, 1], from: 'reglas', radius: .58 },
  ilvar: { ref: 'REF-08', cells: [1, 1], from: 'reglas', radius: .46 },
  ulvane: { ref: 'REF-09', cells: [1, 1], from: 'propuesta', radius: .46 },
  brannoc: { ref: 'REF-10', cells: [1, 1], from: 'reglas', radius: .58 },
  hollow_maw: { ref: 'REF-11', cells: [1, 2], from: 'reglas', radius: .72 },
  sootling: { ref: 'REF-12', cells: [1, 1], from: 'propuesta', radius: .36 },
  chain_jailer: { ref: 'REF-13', cells: [1, 1], from: 'reglas', radius: .42 },
  hathar: { ref: 'REF-14', cells: [1, 1], from: 'propuesta', radius: .46 },
  mire_mother: { ref: 'REF-16', cells: [2, 2], from: 'inventario', radius: .86 },
  brood_strider: { ref: 'REF-17', cells: [1, 1], from: 'propuesta', radius: .46 },
  rat_tide: { ref: 'REF-19', cells: [1, 2], from: 'inventario', radius: .5, long: true },
  umbral_wyrm: { ref: 'REF-20', cells: [2, 3], from: 'inventario', radius: .9, long: true },
  drowned: { ref: 'REF-21', cells: [1, 1], from: 'inventario', radius: .42 },
  veil_spider: { ref: 'REF-22', cells: [1, 1], from: 'propuesta', radius: .46 },
  ossuary: { ref: 'REF-23', cells: [1, 2], from: 'propuesta', radius: .62, long: true },
  edrec: { ref: 'REF-24', cells: [1, 1], from: 'propuesta', radius: .42 },
  borrowed_face: { ref: 'REF-26', cells: [1, 1], from: 'propuesta', radius: .4 },
  bell_golem: { ref: 'REF-27', cells: [1, 2], from: 'propuesta', radius: .6 },
  living_slag: { ref: 'REF-28', cells: [1, 2], from: 'reglas', radius: .6 },
  pit_behemoth: { ref: 'REF-29', cells: [2, 2], from: 'propuesta', radius: .9 },
  // La liturgia carmesí (docs/art/LITURGIA-CARMESI.md)
  chalice_priestess: { ref: 'LIT-1', cells: [1, 1], from: 'propuesta', radius: .46 },
  chalice_warden: { ref: 'LIT-2', cells: [1, 1], from: 'propuesta', radius: .46 },
  risen_penitent: { ref: 'LIT-3', cells: [1, 1], from: 'propuesta', radius: .4 },
  // El Pacto del Crisol (docs/art/PACTO-CRISOL.md)
  ash_watch: { ref: 'CRI-1', cells: [1, 1], from: 'propuesta', radius: .42 },
  slag_hound: { ref: 'CRI-2', cells: [1, 1], from: 'propuesta', radius: .46 },
  soot_automaton: { ref: 'CRI-3', cells: [1, 1], from: 'propuesta', radius: .56 },
  vhar: { ref: 'CRI-4', cells: [1, 1], from: 'propuesta', radius: .5 },
  veyr: { ref: 'CAL-1', cells: [1, 1], from: 'propuesta', radius: .46 },
  // Saradyn en llamas (docs/art/saradyn/PLANO.md)
  eliza: { ref: 'SAR-1', cells: [1, 1], from: 'reglas', radius: .46 },
} as const satisfies Record<string, Beast>;

/** Upright figures of the expansion that cover two squares: they face their prey instead of lying along the block. */
const UPRIGHT = ['ledge_sentinel', 'broken_lance', 'lantern_mother'];
/** The expansion: one figure per sheet of content/beasts.ts, with the block written there. */
export const EXPANSION: Record<string, Beast> = Object.fromEntries(Object.entries(BEASTS).map(([id, b]) => {
  const cells = b.size ?? ([1, 1] as const);
  return [id, { ref: b.ref as Beast['ref'], cells, from: 'ampliación', radius: { 1: .42, 2: .54, 4: .88, 6: .9 }[cells[0] * cells[1]]!, ...(cells[0] !== cells[1] && !UPRIGHT.includes(id) && { long: true }) }];
}));
export const ALL_BEASTS: Record<string, Beast> = { ...BESTIARY, ...EXPANSION };

export type BeastId = keyof typeof BESTIARY;
export type BeastKind = BeastId | `${BeastId}_captain`;
export const beastOf = (kind: string): Beast | undefined => ALL_BEASTS[kind.replace(/_captain$/, '')];