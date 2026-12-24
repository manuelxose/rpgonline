import type { EnvironmentDef, MapDef } from '../map';
import { CHAMBER, OBSERVATORY } from './crucible-plans';

/** Dusk over a sea of cloud: cold light from the sky, and whatever the furnace and the lamps give back. */
export const OBSERVATORY_LIGHT: EnvironmentDef = {
  preset: 'dungeon', look: 'vault', timeOfDay: 20,
  sun: { azimuth: 285, elevation: 38, intensity: 2.0, color: '#b9b8ee' }, ambient: { sky: '#8a93c9', ground: '#5a4450', intensity: 1.15 },
  water: { shallow: '#5c8f8c', deep: '#1c3a40' }, fires: { color: '#e9a44a', power: 1.05 }, rails: 'iron',
  sky: { zenith: '#232a49', horizon: '#6a5a7e' }, fog: { color: '#4a4a6e', density: 0.004 },
  heightFog: { color: '#6d6a92', height: -2.4, density: 0.3, falloff: 0.9 }, particles: ['dust', 'mist'],
  surroundings: { terrain: 'none', trees: 0, mountains: true, ruins: true }, grading: { exposure: 1 },
  post: { bloom: 0.55, saturation: 1.05, contrast: 1.08, vignette: 0.4, lift: [0.008, 0.008, 0.02], gain: [1.03, 1, 1], dof: 0.25 },
};
/** Under the crag: basalt, low fires and the light that comes up out of the well. */
export const CHAMBER_LIGHT: EnvironmentDef = {
  preset: 'dungeon', look: 'vault', timeOfDay: 0,
  sun: { azimuth: 118, elevation: 52, intensity: 0.42, color: '#8fb0b8' }, ambient: { sky: '#4c6a70', ground: '#33261f', intensity: 0.62 },
  water: { shallow: '#3fd6bb', deep: '#0c4a4a' }, fires: { color: '#e9a44a', power: 1.1 }, rails: 'iron',
  sky: { zenith: '#07100f', horizon: '#11201f' }, fog: { color: '#0f1d1e', density: 0.006 },
  heightFog: { color: '#1f5a55', height: -2.2, density: 0.24, falloff: 1.1 }, particles: ['dust', 'mist'],
  surroundings: { terrain: 'none', trees: 0, mountains: false, ruins: false }, grading: { exposure: 0.95 },
  post: { bloom: 0.55, saturation: 1.06, contrast: 1.1, vignette: 0.44, lift: [0.002, 0.012, 0.012], gain: [1.03, 1, 0.98], dof: 0.25 },
};

export const CRUCIBLE_OBSERVATORY: MapDef = {
  id: 'crucible_observatory', name: 'El Observatorio del Hollín', environment: OBSERVATORY_LIGHT, ...OBSERVATORY,
  intro: 'El observatorio dejó de mirar al cielo el día en que alguien encendió un horno en el patio.',
  startArea: 'recepcion', keyArea: 'patio', bossArea: 'galeria',
  areas: [
    { id: 'recepcion', name: 'La recepción', rect: { x0: 2, y0: 20, x1: 9, y1: 28 } },
    { id: 'pasarela', name: 'La pasarela', rect: { x0: 8, y0: 7, x1: 9, y1: 19 }, floor: 1 },
    { id: 'soportal', name: 'Bajo la pasarela', rect: { x0: 8, y0: 7, x1: 9, y1: 19 }, floor: 0 },
    { id: 'patio', name: 'El patio del horno', rect: { x0: 10, y0: 7, x1: 24, y1: 23 } },
    { id: 'galeria', name: 'La galería de condensación', rect: { x0: 6, y0: 1, x1: 25, y1: 6 } },
    { id: 'filtros', name: 'Los filtros inferiores', rect: { x0: 13, y0: 24, x1: 31, y1: 30 } },
    { id: 'taller', name: 'El taller', rect: { x0: 25, y0: 12, x1: 35, y1: 23 } },
    { id: 'anden', name: 'El andén de carga', rect: { x0: 26, y0: 3, x1: 34, y1: 11 } },
    { id: 'salida', name: 'La salida de mantenimiento', rect: { x0: 35, y0: 4, x1: 37, y1: 8 } },
  ],
  heroSpawns: [{ x: 6, y: 25 }, { x: 5, y: 24 }, { x: 5, y: 26 }, { x: 4, y: 25 }],
  enemies: [],
  reinforcementSpawns: [], loot: {},
  decor: [
    { x: 16, y: 15, kind: 'round_pit', face: 'S' }, { x: 37, y: 6, kind: 'viaduct', face: 'E' },
  ],
  objectives: [{ id: 'cores', text: 'Saca los núcleos de condensación por el andén', total: 5 }],
  mission: { next: { mapId: 'crucible_chamber' } },
};

export const CRUCIBLE_CHAMBER: MapDef = {
  id: 'crucible_chamber', name: 'La Cámara del Crisol', environment: CHAMBER_LIGHT, ...CHAMBER,
  intro: 'El crisol cuelga de cuatro cadenas. Las cadenas no se mueven. Lo que hay dentro, sí.',
  startArea: 'esclusa', keyArea: 'anillo', bossArea: 'custodio',
  areas: [
    { id: 'esclusa', name: 'La esclusa', rect: { x0: 14, y0: 26, x1: 22, y1: 33 } },
    { id: 'anillo', name: 'El anillo de pasarelas', rect: { x0: 10, y0: 8, x1: 27, y1: 25 } },
    { id: 'custodio', name: 'La plataforma del Custodio', rect: { x0: 12, y0: 2, x1: 25, y1: 7 } },
    { id: 'termica', name: 'La regulación térmica', rect: { x0: 2, y0: 4, x1: 11, y1: 7 } },
    { id: 'termica_sur', name: 'La escalera térmica', rect: { x0: 2, y0: 8, x1: 8, y1: 12 } },
    { id: 'rellano', name: 'El rellano de poniente', rect: { x0: 2, y0: 13, x1: 9, y1: 17 } },
    { id: 'evacuacion', name: 'La galería de evacuación', rect: { x0: 2, y0: 18, x1: 9, y1: 27 } },
    { id: 'purga', name: 'La purga', rect: { x0: 28, y0: 12, x1: 36, y1: 21 } },
    { id: 'enfriamiento', name: 'El enfriamiento', rect: { x0: 28, y0: 22, x1: 36, y1: 31 } },
  ],
  heroSpawns: [{ x: 18, y: 30 }, { x: 17, y: 31 }, { x: 19, y: 31 }, { x: 18, y: 32 }],
  enemies: [],
  reinforcementSpawns: [], loot: {},
  decor: [
    { x: 18, y: 17, kind: 'round_ring', face: 'S' },
  ],
  objectives: [{ id: 'vhar', text: 'Derriba al Custodio Vhar', total: 1 }],
  mission: {},
};
