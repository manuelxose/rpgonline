/**
 * The bestiary: figures sculpted by art/scripts/bestiary and the reference of the inventory each one answers to.
 * Names, roles and rules live in units.ts; docs/art/bestiary/README.md is generated from here (tools/bestiary-manifest.ts).
 */
export interface Beast {
  ref: `REF-${number}`;
  /** Short and long side of the block it covers. */
  cells: readonly [number, number];
  /** Where that size comes from: the inventory, the rules already in the game, or our own proposal. */
  from: 'inventario' | 'reglas' | 'propuesta';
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
  morvane: { ref: 'REF-06', cells: [1, 2], from: 'reglas', radius: .56 },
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
  ashen_cultist: { ref: 'REF-25', cells: [1, 1], from: 'reglas', radius: .4 },
  borrowed_face: { ref: 'REF-26', cells: [1, 1], from: 'propuesta', radius: .4 },
  bell_golem: { ref: 'REF-27', cells: [1, 2], from: 'propuesta', radius: .6 },
  living_slag: { ref: 'REF-28', cells: [1, 2], from: 'reglas', radius: .6 },
  pit_behemoth: { ref: 'REF-29', cells: [2, 2], from: 'propuesta', radius: .9 },
} as const satisfies Record<string, Beast>;

export type BeastId = keyof typeof BESTIARY;
export type BeastKind = BeastId | `${BeastId}_captain`;
export const beastOf = (kind: string): Beast | undefined => (BESTIARY as Record<string, Beast>)[kind.replace(/_captain$/, '')];