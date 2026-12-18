/** Presentation only. The map keeps its look when copied or registered under a draft id. */
export const UNDERGROUND_THEMES = ['crypt', 'forge', 'sanctum', 'mine', 'none'] as const;
export type UndergroundTheme = typeof UNDERGROUND_THEMES[number];
export interface ContourEdge { x: number; y: number; face: 'N' | 'E' | 'S' | 'W' }

/** Multipliers default to one, normalized offsets and rotation (degrees) to zero. */
export const ENVIRONMENT_RANGES = {
  depth: [.5, 2], parallax: [0, 2], ambient: [0, 2], fogDensity: [0, 2], particles: [0, 2],
  scale: [.5, 2], offsetX: [-1, 1], offsetY: [-1, 1], rotation: [-180, 180], wallHeight: [.5, 2], abyss: [.5, 2],
} as const;
export type UndergroundEnvironment = Partial<Record<keyof typeof ENVIRONMENT_RANGES, number>> & {
  preset?: string;
  theme?: UndergroundTheme;
  /** Theme key, local asset path or embedded raster image. */
  background?: string;
  foreground?: string;
  midground?: UndergroundTheme;
  contour?: UndergroundTheme;
  visible?: boolean;
  fogColor?: string;
  overrides?: (ContourEdge & { module: UndergroundTheme })[];
};

export const ENVIRONMENT_PRESETS: Record<string, UndergroundEnvironment> = {
  crypt_of_ashes: { theme: 'crypt', fogColor: '#0c0908' },
  drowned_forges: { theme: 'forge', fogColor: '#080a0b', fogDensity: 1.1 },
  hollow_sanctum: { theme: 'sanctum', fogColor: '#0a0812', depth: 1.15 },
  relic_vault: { theme: 'crypt', fogColor: '#14121b', depth: .85, wallHeight: 1.1, rotation: 92, ambient: 1.35 },
  casting_channel: { theme: 'forge', fogColor: '#180e0b', particles: 1.15, rotation: -76, ambient: 1.3 },
  foundry_crucible: { theme: 'forge', fogColor: '#1d110e', particles: 1.25, abyss: 1.15, rotation: 120, ambient: 1.4 },
  ingot_galleries: { theme: 'mine', fogColor: '#122225', wallHeight: .9, ambient: 1.75, fogDensity: .8 },
  mother_vein: { theme: 'mine', fogColor: '#102021', abyss: 1.3, depth: 1.1, rotation: -82, ambient: 1.55 },
};

// Two embedded layers must leave room for the rest of the draft in local storage.
export const MAX_LAYER_BYTES = 1_200_000;
export function isLayerImage(value: unknown): value is string {
  return typeof value === 'string' && (
    /^\/?assets\/(?:[\w-]+\/)*[\w.-]+\.(?:png|webp|jpe?g)$/i.test(value)
    || value.length <= MAX_LAYER_BYTES * 4 / 3 + 32 && /^data:image\/(?:png|webp|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(value)
  );
}

export function validateEnvironment(env: UndergroundEnvironment | undefined, rows: string[]): string[] {
  if (env === undefined) return [];
  if (!env || typeof env !== 'object' || Array.isArray(env)) return ['Entorno no válido.'];
  const errors: string[] = [];
  if (env.preset !== undefined && (typeof env.preset !== 'string' || !Object.hasOwn(ENVIRONMENT_PRESETS, env.preset))) errors.push('Entorno: preset desconocido.');
  for (const key of ['theme', 'midground', 'contour', 'background', 'foreground'] as const) {
    const value = env[key];
    if (value === undefined || UNDERGROUND_THEMES.includes(value as UndergroundTheme)) continue;
    if ((key === 'background' || key === 'foreground') && isLayerImage(value)) continue;
    errors.push('Entorno: valor no válido para ' + key + '.');
  }
  for (const key of Object.keys(ENVIRONMENT_RANGES) as (keyof typeof ENVIRONMENT_RANGES)[]) {
    const value = env[key], [min, max] = ENVIRONMENT_RANGES[key];
    if (value !== undefined && (!Number.isFinite(value) || value < min || value > max)) errors.push('Entorno: ' + key + ' debe estar entre ' + min + ' y ' + max + '.');
  }
  if (env.visible !== undefined && typeof env.visible !== 'boolean') errors.push('Entorno: visibilidad no válida.');
  if (env.fogColor !== undefined && (typeof env.fogColor !== 'string' || !/^#[a-f\d]{6}$/i.test(env.fogColor))) errors.push('Entorno: color de niebla no válido.');
  if (env.overrides !== undefined) {
    const edges = new Set(outerEdges(rows).map(edgeKey));
    if (!Array.isArray(env.overrides) || env.overrides.some(o => !o || !Number.isInteger(o.x) || !Number.isInteger(o.y)
      || typeof o.face !== 'string' || !UNDERGROUND_THEMES.includes(o.module) || !edges.delete(edgeKey(o)))) {
      errors.push('Entorno: el contorno contiene módulos no válidos, repetidos o fuera del borde.');
    }
  }
  return errors;
}

export function edgeKey(edge: ContourEdge) { return [edge.x, edge.y, edge.face].join(','); }

/** Flood only exterior rock. A one-cell partition between rooms is never a cliff. */
export function outerEdges(rows: readonly string[]): ContourEdge[] {
  const w = rows[0]?.length ?? 0, h = rows.length;
  const solid = (x: number, y: number) => rows[y]?.[x] === '#' || rows[y]?.[x] === 'L';
  const interior = (x: number, y: number) => x >= 0 && x < w && y >= 0 && y < h && !solid(x, y);
  const queue: number[] = [], seen = new Set<number>(), edges: ContourEdge[] = [];
  function visit(x: number, y: number) {
    const i = y * w + x;
    if (seen.has(i) || !solid(x, y)) return;
    seen.add(i);
    if (interior(x - 1, y) && interior(x + 1, y) || interior(x, y - 1) && interior(x, y + 1)) return;
    queue.push(i);
  }
  for (let x = 0; x < w; x++) { visit(x, 0); visit(x, h - 1); }
  for (let y = 0; y < h; y++) { visit(0, y); visit(w - 1, y); }
  const directions = [[0, 1, 'N'], [-1, 0, 'E'], [0, -1, 'S'], [1, 0, 'W']] as const;
  for (const i of queue) {
    for (const [dx, dy, face] of directions) {
      const x = i % w + dx, y = Math.floor(i / w) + dy;
      if (interior(x, y)) edges.push({ x, y, face });
      else visit(x, y);
    }
  }
  return edges;
}
