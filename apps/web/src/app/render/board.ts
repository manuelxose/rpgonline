/**
 * Board renderer: the diorama. Pure presentation; it never decides game outcomes.
 * Grid (x, y) maps to world (x + 0.5, level, y + 0.5).
 */
import * as THREE from 'three';
import { studioReflections } from './reflections';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { RenderPipeline, WebGPURenderer } from 'three/webgpu';
import { gpuModule, rendererKind } from './renderer-kind';
import { FIRE, UNIT_DEFS, blazeOf, bulwarkOf, bulwarkStage, cargoOf, computeReach, encounterOf, hasSunk, pathFromReach, sinkingOf,
  ABILITIES, CRYPT_MAP, ITEMS, gaugesOf, gaugeStage, tokensOf, getMap, linkBetween, riteOf, illustrationOf, isHeroId, kindAt, raidersInside, ROSTER, ZONES, zoneAt, zoneCells, type Zone, type ArrivalPlan, type Cell, type EnvironmentDef, type Floor, type GameMap, type GameState, type MapObject, type Unit, type Telegraph, type Mark, type MarkKind, type SpawnFrom,
} from '@aoth/game-core';
import { buildTerrain, riverMaterial, wildRubble, type Terrain } from './art/terrain';
import { buildWoodland, hasWoodland, type Woodland } from './art/woodland';
import { loadKits } from './art/woodland/kit';
import { pail } from './art/pail';
import { HABIT_GAIT, loadAcolyte, loadHabit, loadVillager, loadWounded, readHabit, RUN_SPEED, settle, WALK_SPEED } from './art/saradyn-folk';
import { arriving, Escort, joinUp, Runaway, still, type Actor } from './escort';
import { staticFigure } from './art/islet-props';
import { buildFortress, SECTION, type Fortress } from './art/fortress';
import { castlePlan } from './art/modelled-castle';
import { buildSiege, KIT as SIEGE_KIT } from './art/siege';
import { buildFort, lowerFort } from './art/raven-fort';
import { buildVault, hidesRoom, vaultMist } from './art/vault';
import { pacer } from './pace';
import { lavaSheet } from './art/sculpted';
import { dressTowerProp, towerPiece } from './art/tower-pieces';
import { buildCave, type Cave } from './art/cave';
import { buildGorge, type Gorge } from './art/gorge';
import { buildHeartwood } from './art/heartwood';
import { beltLantern, type BeltLantern } from './art/belt-lantern';
import { asHound, skylit } from './art/hound';
import { crowFigure } from './art/crow-figure';
import { pathWalk } from './path-walk';
import { xray } from './art/roots';
import { isPlant, plantFigure } from './art/root-figures';
import { isKit, KIT, loadKit, stoodOn } from './art/kit-props';
import type { SoundSource } from '../core/soundscape';
import { RiteFont, bloodStains } from './art/rite';
import { DioramaPass, GradeShader, buildBackdrop, buildSky, buildSurroundings, createFireflies, createLeaves, createSunShafts, heightFog, sunDirection, withHeightFog, type Surroundings } from './art/outdoors';
import { Cloth } from './art/cloth';
import type { Deed, FigureEvent, Miniature, MiniatureKind, OneShotAnim, Prop, PropKind, Quality } from './art/contracts';
import { chamberArt } from './art/heraldry';
import { buildEnvironment as buildArchitecture } from './art/environment';
import { undergroundDome } from './art/underground';
import { buildUndergroundContour } from './art/underground-contour';
import { loadKitWall, loadSetPieces } from './art/set-pieces';
import { copingGeometry, flagstones, masonry, stoneAt, stoneFamily, stoneTone, tileGeometry } from './art/stone';
import { beastOf } from './art/bestiary';
import { baseRadius, createMiniature } from './art/miniatures';
import { LOOKS } from './art/archetypes';
import { propFigure } from './art/stand-in';
import { runeCircleTexture, softSprite } from './art/textures';
import { createProp } from './art/props';
import { mergeable } from './art/bake';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createDust, createEmbers, createGroundMist, createMagicMotes, createShaftMist } from './art/atmosphere';
import {
  getRuneMaterial, getTableMaterial,
  getWaterMaterial, updateRunes, updateWater,
} from './art/materials';
import { Tweener, ease } from './art/tween';
import { Effects } from './effects';
import { imprint, type Shape } from './spells/kit';
import { PASSAGE } from './spells/phrases';
import { ArrivalShow, type ArrivalCue } from './arrival/show';
import { cursorStep } from './cursor';
import { SPEC_GLYPHS } from '../ui/spec-glyphs';

export type OverlayKind = 'reach' | 'attack' | 'magic' | 'heal' | 'hazard' | 'target' | 'buff';
export type Palette = Record<OverlayKind | 'hover', number>;
/** Colorblind palette is Okabe–Ito: no red/green pair, attack and hazard also differ in lightness. */
export const PALETTES: Record<'normal' | 'colorblind', Palette> = {
  normal: { reach: 0x329dff, attack: 0xd0383a, magic: 0x9b5cff, heal: 0x47c776, hazard: 0xff8a2a, target: 0xffc860, buff: 0x47c776, hover: 0xffc860 },
  colorblind: { reach: 0x56b4e9, attack: 0xd55e00, magic: 0xcc79a7, heal: 0x009e73, hazard: 0xf0e442, target: 0xffffff, buff: 0x009e73, hover: 0xffffff },
};

/** What a mark of the expansion bestiary means for whoever stands on it: a blow to come, harm, a hindrance, or something of its owner's. */
const MARK_LOOK: Record<MarkKind, OverlayKind> = {
  blow: 'attack', charge: 'attack', harm: 'hazard', surge: 'hazard', spike: 'hazard',
  blood: 'attack', toll: 'magic', mud: 'magic', chill: 'magic', snare: 'magic', duel: 'magic',
  cover: 'target', light: 'target', shard: 'target', perch: 'target', echo: 'target', refuge: 'target', vestige: 'target',
};

export interface BoardOptions {
  graphics?: import('../core/settings').Graphics;
  quality: Quality;
  reducedMotion: boolean;
  /** Strength of the combat effects, 0 to 1. */
  vfx?: number;
  /** A hero's foot touched the ground. */
  onFootfall?: (unitId: string) => void;
  cameraShake: boolean;
  showGrid: boolean;
  cutaway: boolean;
  colorblind: boolean;
  onHover: (c: Cell | null) => void;
  onClick: (c: Cell, button: number) => void;
  /** Debug map design: while it answers true, a left drag carries a figure and `onDropUnit` gets the cell it lands on. */
  canDragUnits?: () => boolean;
  onDropUnit?: (unitId: string, c: Cell) => void;
  /** The floor on view changed (the player's pick, or the selected figure's under 'auto'). */
  onFloor?: (f: Floor) => void;
}

/** Floor to show: one of the map's floors (GameMap.floors), or 'auto', the selected figure's (one under a roof opens the lower floor). */
export type FloorView = 'auto' | Floor;

/** The glow of a status: a low hem of light round the base that dies as it climbs. */
const skirt = (() => {
  const g = new THREE.CylinderGeometry(1, .9, .34, 40, 6, true).translate(0, .19, 0), y = g.getAttribute('position'), c = new Float32Array(y.count * 3);
  for (let i = 0; i < y.count; i++) c.fill(Math.max(0, 1 - (y.getY(i) - .02) / .34) ** 1.8, i * 3, i * 3 + 3);
  return g.setAttribute('color', new THREE.BufferAttribute(c, 3));
})();
interface UnitView { mini: Miniature; bar: THREE.Sprite; barKey: string; unit: Unit; moving: boolean; aura: THREE.Mesh; token?: THREE.Mesh }

/** Per-dungeon light identity (ART-BIBLE): crypt amber + moon, forge furnace + cold water, sanctum violet.
 *  `amb` scales the board's ambient rig (the art studio keeps it full) so torches and braziers carry the room; `floor` tints pale flagstones. */
export const MOODS: Record<string, { void: number; sky: number; ground: number; hemi: number; moon: number; moonI: number; warm: number; warmI: number; amb: number; floor: number; mist: number }> = {
  crypt_of_ashes: { void: 0x0c0908, sky: 0xc2c6d4, ground: 0x4e3626, hemi: 1.25, moon: 0xb0c6ee, moonI: 1.6, warm: 0xffa55a, warmI: .95, amb: .5, floor: 0x8f877c, mist: 0xd6cabb },
  // Turquoise #56b5bc carries the key and sky over rust bounce; furnaces and torches stay the warm accents (ART-BIBLE).
  drowned_forges: { void: 0x080a0b, sky: 0x7cc4c8, ground: 0x5c2c16, hemi: 1.2, moon: 0x6cc2c8, moonI: 1.7, warm: 0xff7a30, warmI: .8, amb: .62, floor: 0xc6cdcd, mist: 0xa6ccca },
  // Cold silver key on grey marble; violet #a685e5 lives in the sky fill, the warm rim and emissives, shadows sink to obsidian #100e18.
  // El Bosque de Ceniza Fría: grey-green dusk under a cold sky, embers as the only warmth (stand-in until its region art)
  cart_road: { void: 0x08090a, sky: 0xaab8b0, ground: 0x2e3326, hemi: 1.2, moon: 0xc4d2cc, moonI: 1.55, warm: 0xff9a48, warmI: .6, amb: .55, floor: 0x7d7c6c, mist: 0xb9c2b8 },
  hollow_tree: { void: 0x07080a, sky: 0x9aa89e, ground: 0x2a2c22, hemi: 1.15, moon: 0xb8c8c0, moonI: 1.5, warm: 0xff8a3a, warmI: .65, amb: .5, floor: 0x726f60, mist: 0xaeb8ae },
  // La Bóveda del Relicario: cold limestone under the Ember's orange heart (stand-in until its own art)
  brasal_breach: { void: 0x0a0807, sky: 0xb4b0a8, ground: 0x3a2618, hemi: 1.15, moon: 0xb8c0d8, moonI: 1.45, warm: 0xff7a34, warmI: 1.05, amb: .5, floor: 0x857a6e, mist: 0xc8b8a6 },
  relic_vault: { void: 0x0a0807, sky: 0xb8bccb, ground: 0x3e2c20, hemi: 1.2, moon: 0xaebfe0, moonI: 1.5, warm: 0xff8f3f, warmI: 1.0, amb: .5, floor: 0x8a8279, mist: 0xcfc3b4 },
  casting_channel: { void: 0x0b0706, sky: 0xb0a090, ground: 0x4a2412, hemi: 1.1, moon: 0xa8b4cc, moonI: 1.3, warm: 0xff6a24, warmI: 1.25, amb: .5, floor: 0x7e7064, mist: 0xc8a88a },
  foundry_crucible: { void: 0x0b0706, sky: 0xb0a090, ground: 0x4a2412, hemi: 1.1, moon: 0xa8b4cc, moonI: 1.3, warm: 0xff6a24, warmI: 1.3, amb: .5, floor: 0x7e7064, mist: 0xc8a88a },
  // Las Minas del Lingote (MISIONES, paleta Forjas y Minas): soot #3a2f28, red-hot metal #c8782a, black water #2f4a52; warm and low (stand-in until its own kit)
  ingot_galleries: { void: 0x090807, sky: 0x8aa6a8, ground: 0x3a2f28, hemi: 1.1, moon: 0x7fa2aa, moonI: 1.35, warm: 0xff8a36, warmI: 1.1, amb: .5, floor: 0x7a6e62, mist: 0xa8a49a },
  mother_vein: { void: 0x080909, sky: 0x6f9aa0, ground: 0x3a2f28, hemi: 1.1, moon: 0x6aa0aa, moonI: 1.45, warm: 0xff8a36, warmI: 1.05, amb: .52, floor: 0x76706a, mist: 0x98aaa8 },
  // El Scriptorium Sumergido (paleta Santuario y Scriptorium): washed stone #2b2a33, void #7a5ac8, moss #3f6b55; violet moon and candles (stand-in until its own kit)
  drowned_archives: { void: 0x08090b, sky: 0x8e9cb0, ground: 0x2b2a33, hemi: 1.15, moon: 0xa996e0, moonI: 1.55, warm: 0xffb066, warmI: .7, amb: .5, floor: 0x8a9088, mist: 0x9fb0a8 },
  echo_chamber: { void: 0x0a0812, sky: 0xa996e0, ground: 0x2b2a33, hemi: 1.15, moon: 0xc8b8f0, moonI: 1.7, warm: 0xa685e5, warmI: .75, amb: .5, floor: 0x9a98a4, mist: 0xb2aed0 },
  // La Procesión de los Huecos (paleta Calzada y Fosa): slate #24202a, void #7a5ac8, worn gold #c9a45c; procession torches
  procession_causeway: { void: 0x09080c, sky: 0x8a80a8, ground: 0x24202a, hemi: 1.1, moon: 0xa996e0, moonI: 1.4, warm: 0xffa04a, warmI: 1.0, amb: .5, floor: 0x8c8690, mist: 0x9a94a8 },
  // Capítulo I (stand-in palettes until Brasal's own kit): the square before dawn with fire on its doors, the flooding gallery, smoke in the streets
  c1_e2: { void: 0x07080b, sky: 0x8492ac, ground: 0x3a2a20, hemi: 1.12, moon: 0xaec0e0, moonI: 1.45, warm: 0xff8a3c, warmI: 1.15, amb: .52, floor: 0x8a847a, mist: 0xa8a8ac },
  c1_e3: { void: 0x080909, sky: 0x6f9aa0, ground: 0x3a2f28, hemi: 1.1, moon: 0x6aa0aa, moonI: 1.45, warm: 0xff8a36, warmI: 1.05, amb: .54, floor: 0x76706a, mist: 0x98aaa8 },
  c1_e4: { void: 0x0a0807, sky: 0xa89c90, ground: 0x33271f, hemi: 1.12, moon: 0xb8bccc, moonI: 1.35, warm: 0xff8436, warmI: 1.0, amb: .52, floor: 0x857b70, mist: 0xb4a898 },
  vow_pits: { void: 0x08070b, sky: 0x9a88c8, ground: 0x24202a, hemi: 1.1, moon: 0xb8a6ea, moonI: 1.5, warm: 0xc9a45c, warmI: .9, amb: .5, floor: 0x86808e, mist: 0xa69ec0 },
  // La Torre del Vigía (stand-in palette until its own kit): cold ridge night, wind-grey stone, the lantern's warm gold
  outer_stair: { void: 0x07090c, sky: 0x7d8ea8, ground: 0x2a2c30, hemi: 1.15, moon: 0xb8c8e6, moonI: 1.6, warm: 0xffb45a, warmI: .8, amb: .5, floor: 0x8a8c90, mist: 0x9aa6b4 },
  great_lantern: { void: 0x0a0908, sky: 0x8a8aa0, ground: 0x2e2a26, hemi: 1.1, moon: 0xaab8d8, moonI: 1.3, warm: 0xffc070, warmI: 1.3, amb: .52, floor: 0x8e8880, mist: 0xa6a09a },
  // El Puente de Raíces (stand-in palette until its own kit): grey ash forest, sap green, Morvane's harvest gold
  root_gully: { void: 0x07080a, sky: 0x8a9a88, ground: 0x2a2a26, hemi: 1.1, moon: 0xb0c4b0, moonI: 1.5, warm: 0xd8b060, warmI: .7, amb: .5, floor: 0x8a8a80, mist: 0x9aa89a },
  last_descent: { void: 0x060504, sky: 0x8a7a68, ground: 0x2a2420, hemi: 1.0, moon: 0xb0a090, moonI: 1.3, warm: 0xe0904a, warmI: 1.0, amb: .48, floor: 0x86786a, mist: 0x8a7c6c },
  ember_altar: { void: 0x070403, sky: 0x9a6a50, ground: 0x2e2018, hemi: 1.0, moon: 0xc0a088, moonI: 1.2, warm: 0xff8a3a, warmI: 1.3, amb: .5, floor: 0x8a7464, mist: 0x9a7460 },
  ashen_city: { void: 0x080402, sky: 0xa06a48, ground: 0x30201a, hemi: 1.05, moon: 0xc8a080, moonI: 1.2, warm: 0xff7a30, warmI: 1.4, amb: .52, floor: 0x8c7666, mist: 0xa07a62 },
  empty_throne: { void: 0x060304, sky: 0x8a5a58, ground: 0x2a1a1c, hemi: 1.0, moon: 0xb89090, moonI: 1.25, warm: 0xe8603a, warmI: 1.2, amb: .48, floor: 0x847070, mist: 0x8a6a6a },
  sap_heart: { void: 0x080a07, sky: 0x88a078, ground: 0x2a2e24, hemi: 1.1, moon: 0xa8c890, moonI: 1.45, warm: 0x9ad060, warmI: .9, amb: .52, floor: 0x8a9080, mist: 0x9cb08c },
  hollow_sanctum: { void: 0x0a0812, sky: 0xa996e0, ground: 0x100e18, hemi: 1.15, moon: 0xdde3f0, moonI: 1.85, warm: 0xa685e5, warmI: .7, amb: .5, floor: 0xb3b6bb, mist: 0xb2aed0 },
};

/**
 * Stand-ins for the forest figures until their models pass the art gates (docs/art, AGENTS.md): existing models
 * that do not appear in the same maps, or existing props. Never new primitive figures.
 */
export const STAND_IN: Record<string, MiniatureKind> = { ash_hound: 'barghest', tavia: 'seradyn', votary: 'maelis', ennis: 'maelis', townsfolk: 'maelis', tiso: 'aldous', miner: 'dorrin', cave_spider: 'veil_spider', lady_eliza: 'eliza' };
/** A long-bodied beast lies along the cells it covers: of the two ways to lie, the one that looks nearest to `yaw`. */
const lying = (kind: MiniatureKind, u: Unit, yaw: number) => {
  const x = Math.abs(u.tail?.x ?? 0), y = Math.abs(u.tail?.y ?? 0);
  if (x === y || !beastOf(kind)?.long) return yaw;
  const axis = x > y ? Math.PI / 2 : 0;
  return Math.cos(yaw - axis) >= 0 ? axis : axis + Math.PI;
};
/** A rune of II-1a still waiting for its charge glows like an open fissure. */
const carrierOf = (s: GameState, o: MapObject) => Object.values(s.units).find((u) => u.carries === o.id)?.id;
/** A load's state, with what has happened to it. */
const loadState = (o: Pick<MapObject, 'state' | 'stable' | 'scorched'>) => (o.stable ? `${o.state}:stable` : o.scorched ? `${o.state}:scorched` : o.state);
const propState = (o: MapObject) => (o.kind === 'charge' && o.state === 'empty' ? 'active' : o.state);
const PROP_STAND_IN: Record<string, { prop: PropKind; height: number; rotation?: 0 | 1 | 2 | 3 }> = {
  ash_root: { prop: 'broken_pillar', height: 1.1 },
  mourning_root: { prop: 'broken_pillar', height: 1.1 },
  brasal_cart: { prop: 'sarcophagus', height: 0.9, rotation: 1 },
  crucible: { prop: 'brazier', height: 1.6 }, // the Crucible of II-1b, a big brazier over its 2×2 block
  echo_mirror: { prop: 'seal', height: 1.4 }, // the mirrors of II-2a, standing seals until their own model
  palanquin: { prop: 'sarcophagus', height: 1.0 }, // Seradyn's litter in II-2b, an ebony sarcophagus on the road
  hollow_throne: { prop: 'throne', height: 1.3 }, // FIN-B: the one seat of the throne that can be broken
};

const TOKEN_GEO = new THREE.CylinderGeometry(0.17, 0.19, 0.045, 40);
/** The coin a hero leaves when out of sight: a worn border, and an eye that is closed. */
let tokenArt: THREE.CanvasTexture | undefined;
function tokenFace() {
  if (tokenArt) return tokenArt;
  const c = document.createElement('canvas'), g = c.getContext('2d')!, ring = (r: number, w: number) => { g.lineWidth = w; g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); };
  c.width = c.height = 128; g.fillStyle = '#d8d0c0'; g.fillRect(0, 0, 128, 128); g.strokeStyle = g.fillStyle = '#4a3a22'; g.lineCap = 'round';
  ring(58, 3); ring(46, 2); for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; g.beginPath(); g.arc(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52, 1.8, 0, 7); g.fill(); }
  g.lineWidth = 5; g.beginPath(); g.moveTo(34, 58); g.quadraticCurveTo(64, 86, 94, 58); g.stroke(); // the lid, and its lashes
  g.lineWidth = 4; for (const x of [-22, -11, 0, 11, 22]) { const y = 72 - x * x * .014; g.beginPath(); g.moveTo(64 + x, y); g.lineTo(64 + x * 1.35, y + 12); g.stroke(); }
  tokenArt = new THREE.CanvasTexture(c); tokenArt.colorSpace = THREE.SRGBColorSpace; tokenArt.anisotropy = 4;
  return tokenArt;
}
const FOE_RINGS = new Map<number, THREE.BufferGeometry>();
const FOE_MAT = new THREE.MeshBasicMaterial({ color: 0xd8324a, transparent: true, opacity: 0.95, depthWrite: false });
/** The same rings faintly through whatever stands before them: drawn after the scenery (0) and before the figures (2), which cover them. */
const through = (color: number) => new THREE.MeshBasicMaterial({ color, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false });
const FOE_THROUGH = through(0x5a0f1c), ACTIVE_THROUGH = through(0xa87c30);
/** Round whoever acts: a gold ring, a low curtain of light rising from it and a gem in the air. All of it shows through whatever stands before them,
 * but not over the figure itself: ring and curtain are drawn before the figures (2), which cover them. */
function activeMark() {
  const g = new THREE.Group(), gem = new THREE.Group(), cut = new THREE.OctahedronGeometry(0.16).scale(1, 1.5, 1), band = new THREE.RingGeometry(1.3, 1.5, 48).rotateX(-Math.PI / 2);
  for (const [color, k] of [[0x1c1206, 1.35], [0xffb52e, 1]] as const) { const m = new THREE.Mesh(cut, new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false, fog: false })); m.scale.setScalar(k); m.renderOrder = 17 - k; gem.add(m); }
  const ring = new THREE.Mesh(band, new THREE.MeshBasicMaterial({ color: 0xffc648, transparent: true, opacity: 1, depthWrite: false, fog: false })), ghost = new THREE.Mesh(band, ACTIVE_THROUGH);
  const wall = new THREE.CylinderGeometry(1.4, 1.4, 0.8, 40, 1, true).translate(0, 0.4, 0), tint: number[] = [];
  for (let i = 0; i < wall.attributes['position']!.count; i++) { const k = wall.attributes['position']!.getY(i) > 0.1 ? 0 : 0.6; tint.push(k, k * 0.62, k * 0.18); }
  wall.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  const curtain = new THREE.Mesh(wall, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false }));
  curtain.renderOrder = ghost.renderOrder = 1; curtain.name = 'curtain'; ring.position.y = ghost.position.y = 0.035;
  g.add(gem, ring, ghost, curtain); g.visible = false;
  g.traverse((o) => { o.raycast = () => {}; });
  return g;
}
// captains (§15): a second, glowing ember ring and a few red sparks on the plinth
const CAPTAIN_MAT = new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
const EMBER_MAT = new THREE.PointsMaterial({ color: 0xff6a2a, size: 0.05, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });

const WALL_H = 1.25;
const CUT_H = 0.32;
const levelOf = (kind: string) => (kind === 'water' ? -0.14 : kind === 'platform' ? 0.07 : kind === 'pit' ? -0.22 : 0);

/** Lava tile: dark cooled crust broken by glowing cracks; used as colour and glow map so only the cracks shine. */
function makeLavaTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const base = g.createRadialGradient(64, 64, 10, 64, 64, 90);
  base.addColorStop(0, '#5a1a06'); base.addColorStop(1, '#2a0c04');
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.lineCap = 'round';
  for (const [w, col] of [[7, 'rgba(255,90,20,.55)'], [3, '#ffb040'], [1.2, '#fff0a0']] as const) {
    seed = 7;
    g.strokeStyle = col; g.lineWidth = w;
    for (let k = 0; k < 9; k++) {
      let x = rnd() * 128, y = rnd() * 128;
      g.beginPath(); g.moveTo(x, y);
      for (let j = 0; j < 5; j++) { x += (rnd() - 0.5) * 50; y += (rnd() - 0.5) * 50; g.lineTo(x, y); }
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const disposeZone = (g: THREE.Group) => {
  g.removeFromParent();
  for (const m of g.children as THREE.InstancedMesh[]) { const mat = m.material as THREE.MeshBasicMaterial; mat.map?.dispose(); mat.dispose(); m.geometry.dispose(); m.dispose(); }
};
/** The emblem of the first card that leaves this mark. */
function emblemTexture(kind: Zone['kind']): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!, path = new Path2D(SPEC_GLYPHS[Object.values(ABILITIES).find((a) => a.zone?.kind === kind)!.id]);
  g.scale(128 / 24, 128 / 24); g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = '#0008'; g.lineWidth = 2.6; g.stroke(path);
  g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(path);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeTileTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.translate(64,64);
  // Engraved, not glazed: light gathers along the inner edge and fades before the centre,
  // so the stone stays readable under the marker. Corner brackets carry the shape cue.
  for (let i=0;i<4;i++) {
    const glow = g.createLinearGradient(0,-63,0,-40);
    glow.addColorStop(0,'rgba(255,255,255,.34)'); glow.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=glow; g.beginPath(); g.moveTo(-63,-63); g.lineTo(63,-63); g.lineTo(40,-40); g.lineTo(-40,-40); g.fill();
    g.strokeStyle='rgba(255,255,255,.42)'; g.lineWidth=1.4;
    g.beginPath();g.moveTo(-36,-57);g.lineTo(36,-57);g.stroke();
    g.strokeStyle='white';g.lineWidth=3;
    g.beginPath();g.moveTo(-60,-36);g.lineTo(-60,-53);g.lineTo(-53,-60);g.lineTo(-36,-60);g.stroke();
    g.fillStyle='white';g.beginPath();g.moveTo(-51,-46);g.lineTo(-46,-51);g.lineTo(-41,-46);g.lineTo(-46,-41);g.fill();
    g.rotate(Math.PI/2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** What a creature left on the floor: stripes if it hurts, dots if it hinders, a ring if it harms nobody. Never the bare frame of a square one can walk to. */
const markTextures = new Map<string, THREE.Texture>();
function markTexture(look: OverlayKind): THREE.Texture {
  const shape = look === 'magic' ? 'dots' : look === 'target' ? 'ring' : 'stripes', made = markTextures.get(shape);
  if (made) return made;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.strokeStyle = g.fillStyle = 'white';
  g.globalAlpha = 0.16; g.fillRect(6, 6, 116, 116);
  g.globalAlpha = 0.95; g.lineWidth = 5; g.strokeRect(8, 8, 112, 112);
  g.beginPath(); g.rect(8, 8, 112, 112); g.clip();
  g.globalAlpha = 0.62;
  if (shape === 'stripes') { g.lineWidth = 11; for (let i = -128; i < 256; i += 28) { g.beginPath(); g.moveTo(i, 128); g.lineTo(i + 128, 0); g.stroke(); } }
  else if (shape === 'dots') for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.beginPath(); g.arc(25 + x * 26, 25 + y * 26, 6.5, 0, 7); g.fill(); }
  else { g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 34, 0, 7); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  markTextures.set(shape, t);
  return t;
}
/** Every loader three has reports here. */
let loading = false;
THREE.DefaultLoadingManager.onStart = () => { loading = true; };
THREE.DefaultLoadingManager.onLoad = () => { loading = false; };

export class BoardRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  readonly fx: Effects;
  readonly tween = new Tweener();
  readonly map: GameMap;
  private art: ReturnType<typeof chamberArt>;
  private architecture: ReturnType<typeof buildArchitecture>;
  private tones: THREE.Color[] = [];
  private cornice!: THREE.InstancedMesh;
  private clock = new THREE.Timer();
  private raf = 0;
  private disposed = false;

  // board
  private floorDry!: THREE.InstancedMesh;
  private floorWet!: THREE.InstancedMesh;
  private walls!: THREE.InstancedMesh;
  private cellIndex: { mesh: 'dry' | 'wet' | 'wall'; i: number }[] = [];
  private fog: Uint8Array; // 0 hidden, 1 dim, 2 lit
  private rise: Float32Array; // tile reveal animation 0..1
  private wallScale: Float32Array; // current cutaway height factor
  private wallTarget: Float32Array;
  private matricesDirty = true;
  private water!: THREE.Mesh;
  private daylight: { light: THREE.Light; open: number; below: number; colour: THREE.Color }[] = [];
  private flooded = new Set<string>();
  private floodSheets = new THREE.Group();
  private runeCircles: THREE.Mesh[] = [];
  private grid!: THREE.LineSegments;
  private gridInk = 1;
  private overlayInk = 0.83;

  // dynamic content
  private units = new Map<string, UnitView>();
  private active = activeMark(); private glow = 1;
  /** Mission figures that are not units: the wounded by object id, and the escorted who walks beside the hero carrying the token. */
  private figures = new Map<string, Actor>();
  private escort?: Escort;
  /** People running out of a house on fire. */
  private runaways: Runaway[] = [];
  /** Whoever goes hooded with a hero (tokens.ts of the rules), one figure for all of them: the colours are nobody's business. */
  private hooded = new Map<string, Escort>();
  /** The wounded being helped up: gone from the rules, not yet from the scene. */
  private tending?: string;
  private props = new Map<string, Prop>();
  private propCell = new Map<Prop, Cell>();
  /** Rigid parts of static props merged per material and fog group; each child shows with the cell in userData.cell. */
  private staticKit = new THREE.Group();
  private trapMeshes = new Map<string, THREE.Object3D>();
  private ambient: { update(dt: number, t: number): void; dispose(): void; object: THREE.Object3D; area?: string }[] = [];
  private telegraphMeshes = new Map<string, THREE.InstancedMesh>();
  private zoneMeshes = new Map<string, THREE.Group>();
  /** Glowing tiles over every lava cell, the map's own and what spread or was poured (MISIONES II-1b). */
  private lavaMesh?: THREE.InstancedMesh;
  private pitMesh?: THREE.InstancedMesh;
  private state: GameState | null = null;

  // overlays
  private overlay!: THREE.InstancedMesh;
  private hoverMesh!: THREE.Mesh;
  private pathDots!: THREE.InstancedMesh;
  private selectedId: string | null = null;

  // camera
  private target = new THREE.Vector3(4, 0, 14);
  private yawIndex = 0;
  private yaw = Math.PI / 4;
  private pitch = 0.82;
  private inspection?: {id:string; yaw:number; distance:number; pitch:number};
  inspectUnit(id?:string) {
    const mini=id && this.units.get(id)?.mini;
    this.inspection=mini && id ? {id, yaw:mini.root.rotation.y+.34, distance:mini.height*2.35, pitch:.23} : undefined;
    this.keys.clear();
    this.updateCutaway(true);
  }
  private dist = 13.3;
  /** Heroes who have not come in yet, and the entrance that brings them (arrival/show.ts). */
  private held = new Set<string>();
  /** Goes up when an entrance ends, so one still loading knows it was called off. */
  private callOff = 0;
  private arrival: { show: ArrivalShow; playing: boolean; end: () => void; over: Promise<void>; home: THREE.Vector3; far: number; near: number; speed: THREE.Vector4; from: THREE.Vector4 | null } | null = null;
  /** Distance the player likes: what the camera returns to after closing in on a blow. */
  private homeDist = 13.3;
  /** What the camera eases toward by itself; the player's hand lets go of it where it stands. */
  private aim: { at: string | Cell; close: number; hold: number } | null = null;
  /** How far over the ground the view was last told to look (focusOn): kept until it is sent elsewhere. */
  private lift = 0;
  private readonly aimV = new THREE.Vector3(); // x, z of the view centre and distance
  private handsOff = 0;
  private readonly lanterns = new Map<string, BeltLantern>();
  /** The cup of the rite held on this map, on its altar. */
  private font: RiteFont | null = null;
  private grade: ShaderPass | null = null;
  private shakeT = 0;
  private shakeAmp = 0;
  private keys = new Set<string>();
  private dragging: { x: number; y: number } | null = null;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private hoverCell: Cell | null = null;
  get palette(): Palette { return PALETTES[this.opts.colorblind ? 'colorblind' : 'normal']; }
  private pointerDown: { x: number; y: number; button: number } | null = null;
  private resizeObs: ResizeObserver;
  fps = 0;
  /** Laboratory: 0 pauses the scene, below 1 slows it down. */
  timeScale = 1;
  /** Laboratory: seconds to advance on the next frame while paused. */
  nudge = 0;
  /** Laboratory: called after each frame with its real length. */
  onFrame?: (elapsed: number) => void;
  /** A film covers the board: it loads and gets ready, but drawing it unseen would build its shaders one by one and freeze the film. */
  curtain = false;
  private unseen: 'cold' | 'asked' | 'warm' = 'cold';
  /** What sounds on an open board (art/woodland), and how the present view hears it. */
  sounds() { return this.woodland?.sounds ?? (this.vault && this.works.length ? this.works : undefined); }
  /** Halls full of machinery sound of it, and of whatever falls or runs there. */
  private get works() {
    const near = (d: { x: number; y: number }, kind: SoundSource['kind'], reach: number): SoundSource => ({ kind, x: d.x + 0.5, z: d.y + 0.5, reach });
    const at = this.map.def.decor.flatMap((d) => (d.kind === 'furnace' ? [near(d, 'furnace', 15)] : d.kind === 'crucible' ? [near(d, 'cauldron', 17)] : /^(vat|alembic)_/.test(d.kind) ? [near(d, 'cauldron', 4)] : d.kind === 'fire_basket' ? [near(d, 'fire', 6)] : []));
    // a lake of lava turns over like a great pot: one voice every few cells of it
    for (let y = 2; y < this.map.height; y += 5) for (let x = 2; x < this.map.width; x += 5) if (this.map.terrainAt(x, y).kind === 'lava') at.push(near({ x, y }, 'cauldron', 12));
    const lit = (this.map.def.mission?.encounter?.props ?? []).filter((p) => p.look === 'brazier').map((p) => near(p, 'fire', 7));
    return lit.length || at.some((s) => s.kind === 'furnace' || s.kind === 'cauldron') ? [...at, ...lit] : [];
  }
  /** Under the ground: neither woods nor heights around, so no wind to hear. */
  get deep() { const around = this.env?.surroundings; return around?.terrain === 'none' && !around.mountains; }
  ear() {
    if (!this.woodland) return null;
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0), t = this.target, near = THREE.MathUtils.clamp(1.25 - this.dist / 60, 0.45, 1);
    return (x: number, z: number, reach: number) => ({ near: near * Math.max(0, 1 - Math.hypot(x - t.x, z - t.z) / reach) ** 1.4, pan: THREE.MathUtils.clamp(((x - t.x) * right.x + (z - t.z) * right.z) / 14, -0.8, 0.8) });
  }
  /** How loud nearby waterfalls are (0–1) for the current view and on which side (-1–1); silent on maps without terrain. */
  roar() { return this.terrain?.roarAt(this.target, this.dist, this.yaw) ?? { level: 0, pan: 0 }; }
  private fill!: THREE.DirectionalLight;
  private fpsAcc = { t: 0, n: 0 };
  private propLightBudget: number;
  /** Real lights that follow the nearest visible prop emitters; the count never changes, so shaders never recompile. */
  private lightPool: { light: THREE.PointLight; src: THREE.PointLight | null; fade: number; last: number }[] = [];
  private poolTick = 0;
  private moon: THREE.DirectionalLight | null = null;
  /** Shadow maps of the static board: redrawn every frame while something animates, otherwise four times a second. */
  private shadowRefresh = true;
  private shadowTick = 0;
  private shadowHot = 0;
  private acting = 0;
  /** Only when the "bloom" setting is on: HDR pass whose threshold catches flames, coals and magic, not lit stone. */
  private composer: EffectComposer | null = null;
  private contour?: ReturnType<typeof buildUndergroundContour>;
  /** Underground maps (MapDef.underground) borrow the look (mood, stone, set pieces) of their preset's dungeon. */
  private get visualId() { return this.map.def.underground?.preset ?? this.map.def.id; }
  /** HD-2D diorama focus (outdoors, medium quality and up). */
  private diorama: DioramaPass | null = null;
  /** Outdoor maps (MapDef.environment): heightfield terrain, sky and valley instead of the dungeon's table and void. */
  private env?: EnvironmentDef;
  private terrain: Terrain | null = null;
  /** A woodland map's land (art/woodland): it is the terrain, and carries its own fires, grid and see-through. */
  private woodland: Woodland | null = null;
  /** The ravine of root_gully (gorge.ts) or the chamber of sap_heart (heartwood.ts): it is the terrain, and also carries its own torches, grid and see-through. */
  private gorge: Gorge | null = null;
  private fort?: ReturnType<typeof buildFort>;
  /** Castles with stacked floors (MapDef.upper). */
  private fortress: Fortress | null = null;
  private siege: ReturnType<typeof buildSiege> | null = null;
  private aimIn = 0;
  private vault?: ReturnType<typeof buildVault>;
  /** What stands of the masonry kit under the open sky (look 'twilight'), and the baked light of that board. */
  private ruins?: ReturnType<typeof buildVault>;
  /** The lower floor under the terrain (MapDef.roof), and the floor on view: 1 the decks, 0 the ground, -1 the lower floor with the
   *  rock over it cut away. */
  private cave: Cave | null = null;
  private viewLevel: Floor = 0;
  private floorView: FloorView = 'auto';
  private carrying: string | null = null;
  private roofMats: THREE.Material[] | null = null;
  /** Camera tilt before the caves opened: looking into one needs a steeper view over the rock around it. */
  private pitchAbove: number | null = null;
  private targetAbove: THREE.Vector3 | null = null; // where the camera looked before it went down to the lower floor
  private distAbove: number | null = null; // and from how far
  private nearLower: Uint8Array | null = null; // cells within two of the lower floor, whose trees fold away while it is on view
  private readonly cutRoof = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); // still casts the cave's shadow
  private surroundings?: Surroundings;
  private sky?: THREE.Mesh;
  private wallH = WALL_H;
  /** Outdoor fog of war: ground brightness per cell (unseen ground stays visible, only dimmer). */
  private seenTint?: Float32Array;
  /** A/B only (renderer-kind.ts): WebGPURenderer, its bloom pipeline, and whether its backend has finished init(). */
  private readonly gpuLib = gpuModule();
  readonly gpu = this.gpuLib !== null;
  private pipeline: RenderPipeline | null = null;
  private gpuReady = false;
  /** Resolves once the renderer can draw and transcode: at once for WebGL, after init() for WebGPU. */
  private ready: Promise<void> = Promise.resolve();

  constructor(private container: HTMLElement, private opts: BoardOptions, mapId = CRYPT_MAP.id) {
    this.map = getMap(mapId);
    // Keep a guide standing just south of the party behind the heroes in the opening view.
    const guide = this.map.def.mission?.guide;
    if (guide && this.map.def.heroSpawns.every(h => h.y < guide.y)) {
      this.yawIndex = 1;
      this.yaw = 3 * Math.PI / 4;
      this.pitch = 1.04;
    }
    this.env = this.map.def.environment;
    // outdoors the dungeon's wall crests and stonework have nothing to hang on: the terrain carries the scene
    this.art = this.env ? { pieces: [], dispose() {} } : chamberArt(this.map);
    this.architecture = this.env ? { update() {}, dispose() {} } : buildArchitecture(this.map, this.art.pieces, opts.graphics?.detailedTextures);
    if (this.env) { this.camera.far = 900; this.camera.updateProjectionMatrix(); this.wallH = 2.1; this.seenTint = new Float32Array(this.map.width * this.map.height).fill(1); }
    const q = opts.quality;
    this.propLightBudget = opts.graphics?.dynamicLighting === false ? 0 : q === 'low' ? 3 : q === 'medium' ? 6 : q === 'high' ? 10 : 16;
    const antialias = opts.graphics?.antialias ?? q !== 'low';
    if (this.gpuLib) {
      // shortcut: typed as WebGLRenderer for the A/B (the calls used here exist on both); give it a common type if WebGPU is adopted.
      const gpu = this.gpuLib.createRenderer(antialias, rendererKind() === 'webgpu-gl');
      this.renderer = gpu as unknown as THREE.WebGLRenderer;
      this.ready = gpu.init().then(() => { this.gpuReady = true; });
    } else this.renderer = new THREE.WebGLRenderer({ antialias, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, q === 'low' ? 1 : q === 'medium' ? 1.5 : 2) * (opts.graphics?.renderScale ?? 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.env ? this.env.grading.exposure : 1.2;
    this.renderer.shadowMap.enabled = opts.graphics?.shadows ?? q !== 'low';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.className = 'board-canvas';
    container.appendChild(this.renderer.domElement);
    // outdoor maps get the HD-2D chain unless quality is low: diorama focus, bloom, colour grade (saturation, contrast, lift/gain, vignette)
    const G = opts.graphics, dof = !!this.env && (G?.tiltShift ?? q !== 'low') && (this.env.post?.dof ?? 0) > 0;
    const grade = !!this.env && (G ? G.colorGrading || G.vignette || G.filmGrain || G.dither : q !== 'low');
    const bloom = G?.bloom ?? (!!this.env && q !== 'low' && (this.env.post?.bloom ?? 0) > 0);
    // shortcut: the WebGPU A/B ports only the dungeon bloom; the outdoor grade and diorama focus stay WebGL-only until adopted.
    if (this.gpuLib) { if (bloom) this.pipeline = this.gpuLib.bloomPipeline(this.renderer as unknown as WebGPURenderer, this.scene, this.camera); }
    else if (bloom || grade || dof) {
      this.renderer.info.autoReset=false;
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: q !== 'medium' && this.renderer.getPixelRatio() < 1.5 ? 4 : 2, ...(dof ? { depthTexture: new THREE.DepthTexture(1, 1) } : {}) });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.renderTarget1.samples = 0; // only the buffer the scene is drawn in (renderTarget2) needs its edges smoothed: the effects fill the screen
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      if (dof) this.composer.addPass(this.diorama = new DioramaPass());
      if (bloom) {
        const pass = new UnrealBloomPass(new THREE.Vector2(256, 256), this.env?.post?.bloom ?? 0.5, 0.4, 1.35), bright = pass.materialHighPassFilter as THREE.ShaderMaterial;
        // one facet of a jewel that returns a lamp straight to the eye is thousands of times brighter than the rest, and for a frame its bloom would drown the board
        bright.fragmentShader = bright.fragmentShader.replace('float v =', 'texel.rgb *= 16. / max( 16., max( texel.r, max( texel.g, texel.b ) ) ); float v =');
        this.composer.addPass(pass);
      }
      this.composer.addPass(new OutputPass());
      if (grade) {
        const g = new ShaderPass(GradeShader), post = this.env!.post;
        if (G?.colorGrading ?? true) {
          g.uniforms['saturation']!.value = post?.saturation ?? 1;
          g.uniforms['contrast']!.value = post?.contrast ?? 1;
          if (post?.lift) g.uniforms['lift']!.value.set(...post.lift);
          if (post?.gain) g.uniforms['gain']!.value.set(...post.gain);
        }
        g.uniforms['vignette']!.value = G?.vignette ?? true ? post?.vignette ?? 0 : 0;
        g.uniforms['grain']!.value = G?.filmGrain ?? true ? post?.grain ?? 0 : 0;
        g.uniforms['dither']!.value = G?.dither ?? true ? post?.dither ?? 0 : 0;
        this.composer.addPass(this.grade = g);
      }
    }
    const n = this.map.width * this.map.height;
    this.fog = new Uint8Array(n);
    this.rise = new Float32Array(n).fill(1);
    this.wallScale = new Float32Array(n).fill(1);
    this.wallTarget = new Float32Array(n).fill(1);
    this.fx = new Effects(this.scene, this.camera, this.gpuLib?.weave);
    Cloth.calm = opts.reducedMotion;
    Object.assign(this.fx, { vfx: opts.vfx ?? 1, still: opts.reducedMotion, lean: opts.graphics?.particles === false });
    this.buildEnvironment();
    this.buildBoard();
    void this.ready.then(() => { if (!this.disposed) { this.addSetPieces(); this.addKitWalls(); } }); // KTX2 needs the backend's formats
    this.buildOverlays();
    this.bindInput();
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    this.resize();
    this.updateCutaway(true);
    this.loop();
  }

  // ================================================================== construction
  private buildEnvironment() {
    heightFog.density.value = heightFog.under.value = 0; // shared by every board: the last one's must not linger
    if (this.env) return this.buildOutdoorLight(this.env);
    const s = this.scene;
    const env = this.map.def.underground;
    const mood = MOODS[this.visualId] ?? MOODS['crypt_of_ashes']!;
    s.background = new THREE.Color(mood.void);
    s.fog = new THREE.FogExp2(env?.fogColor ?? mood.void, 0.018 * (env?.fogDensity ?? 1));
    const lib = this.gpuLib;
    s.environmentIntensity = 0.22;
    if (lib) void this.ready.then(() => { if (!this.disposed) s.environment = lib.roomEnvironment(this.renderer as unknown as WebGPURenderer); });
    else studioReflections(this.renderer, s, 0.22);
    s.add(new THREE.HemisphereLight(mood.sky, mood.ground, mood.hemi * mood.amb * (env?.ambient ?? 1)));
    const moon = new THREE.DirectionalLight(mood.moon, mood.moonI * mood.amb);
    moon.position.set(-6, 14, -4);
    moon.target.position.set(this.map.width / 2, 0, this.map.height / 2);
    moon.castShadow = this.renderer.shadowMap.enabled;
    moon.shadow.autoUpdate = false; // redrawn from the loop only while something animates (see shadowRefresh)
    this.moon = moon;
    const sm = this.opts.quality === 'ultra' ? 4096 : this.opts.quality === 'high' ? 2048 : 1024;
    moon.shadow.mapSize.set(sm, sm);
    Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14, near: 1, far: 50 });
    moon.shadow.bias = -0.0008;
    moon.shadow.normalBias = 0.02;
    moon.shadow.radius = this.opts.quality === 'ultra' || this.opts.quality === 'high' ? 3 : 1;
    moon.position.add(moon.target.position);
    s.add(moon, moon.target);
    const warm = new THREE.DirectionalLight(mood.warm, mood.warmI * mood.amb);
    warm.position.set(this.map.width + 6, 8, this.map.height + 8);
    s.add(warm);
    // soft fill from the viewer so painted figures stay readable at any rotation
    this.fill = new THREE.DirectionalLight(0xffeddb, 1.2 * mood.amb);
    s.add(this.fill, this.fill.target);
    for (let i = 0; i < this.propLightBudget; i++) {
      const light = new THREE.PointLight(0xffa050, 0, 5, 2);
      // Ultra: the two slots handed to the nearest emitters cast soft shadows (slots fill nearest-first)
      if (i < 2 && this.opts.quality === 'ultra' && this.renderer.shadowMap.enabled) {
        light.castShadow = true;
        light.shadow.mapSize.set(512, 512);
        light.shadow.camera.near = 0.3;
        light.shadow.bias = -0.004;
        light.shadow.normalBias = 0.03;
        light.shadow.radius = 4;
        light.shadow.autoUpdate = false; // turn-based board: redrawn by updateLightPool only when something moves
      }
      s.add(light);
      this.lightPool.push({ light, src: null, fade: 0, last: 0 });
    }
    if (env?.theme && env.theme !== 'none') {
      if (env.visible !== false && (env.background ?? env.theme) !== 'none') s.add(undergroundDome(this.map, env));
      const detailed = this.opts.graphics?.detailedTextures ?? this.opts.quality !== 'low';
      this.contour = buildUndergroundContour(this.map, env, detailed, this.renderer, this.opts.quality === 'high' || this.opts.quality === 'ultra');
      s.add(this.contour.root);
      return;
    }
    // Outdoors and legacy maps keep the original tabletop.
    const table = new THREE.Mesh(new THREE.PlaneGeometry(90, 70).rotateX(-Math.PI / 2), getTableMaterial());
    table.position.set(this.map.width / 2, -0.42, this.map.height / 2);
    table.receiveShadow = true;
    s.add(table);
  }

  /** Sun, sky light and fog from MapDef.environment; the sky dome and valley are built with the terrain. */
  private buildOutdoorLight(env: EnvironmentDef) {
    const s = this.scene, m = this.map;
    s.background = new THREE.Color(env.sky.horizon);
    s.fog = new THREE.FogExp2(env.fog.color, env.fog.density);
    studioReflections(this.renderer, s, 0.18);
    const hemi = new THREE.HemisphereLight(env.ambient.sky, env.ambient.ground, env.ambient.intensity);
    s.add(hemi);
    const sun = new THREE.DirectionalLight(env.sun.color, env.sun.intensity);
    const centre = new THREE.Vector3(m.width / 2, 0, m.height / 2), r = Math.hypot(m.width, m.height) / 2 + 3;
    sun.target.position.copy(centre);
    sun.position.copy(centre).addScaledVector(sunDirection(env), 60);
    sun.castShadow = this.renderer.shadowMap.enabled;
    sun.shadow.autoUpdate = false;
    const sm = this.opts.quality === 'ultra' || this.opts.quality === 'high' ? 4096 : 2048;
    sun.shadow.mapSize.set(sm, sm);
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 20, far: 110 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.035;
    sun.shadow.radius = this.opts.quality === 'low' ? 1 : 2;
    this.moon = sun;
    s.add(sun, sun.target);
    // bounce from the sunlit ground, opposite the sun, so shaded faces keep some warmth
    const bounce = new THREE.DirectionalLight(env.ambient.ground, env.ambient.intensity * 0.5);
    bounce.position.copy(centre).addScaledVector(sunDirection(env).multiply(new THREE.Vector3(-1, 0.2, -1)), 40);
    bounce.target.position.copy(centre);
    s.add(bounce, bounce.target);
    this.fill = new THREE.DirectionalLight(0xffeddb, 0.35);
    s.add(this.fill, this.fill.target);
    this.daylight = [[sun, 0.16], [hemi, 0.85], [bounce, 0.2], [this.fill, 0.5]].map(([light, below]) => ({ light: light as THREE.Light, open: (light as THREE.Light).intensity, below: below as number, colour: (light as THREE.Light).color.clone() }));
    // the fires of the masonry looks are baked (masonry.ts): none of them needs a light of its own
    for (let i = 0; i < (env.look ? 0 : this.propLightBudget); i++) {
      const light = new THREE.PointLight(0xffa050, 0, 5, 2);
      s.add(light);
      this.lightPool.push({ light, src: null, fade: 0, last: 0 });
    }
    const hf = env.heightFog;
    heightFog.density.value = hf?.density ?? 0;
    heightFog.base.value = hf?.height ?? 0;
    heightFog.falloff.value = hf?.falloff ?? 1.2;
    heightFog.color.value.set(hf?.color ?? env.fog.color);
    Object.assign(heightFog.under, { value: 0 }); heightFog.ceiling.value = 0.68; heightFog.deep.value = -1e3; heightFog.spread.value = 0.9;
  }

  private get ownGrid() { return ['woodland', 'gorge', 'heartwood'].includes(this.env?.surroundings.terrain ?? ''); }

  /** Terrain, decks and vegetation on the board; the valley, forest and mountains around it; the sky. */
  private buildOutdoors(env: EnvironmentDef) {
    if (hasWoodland(this.map)) {
      this.terrain = this.woodland = buildWoodland(this.map, this.opts.quality, this.renderer);
      this.woodland.setGrid(this.opts.showGrid);
      void this.woodland.ready.then(() => { if (!this.disposed) { this.shaders = 'new'; this.unseen = 'cold'; } }); // its models arrive later: their shaders are asked for together too, or the page freezes under the film
      this.scene.add(this.woodland.group, this.sky = buildSky(env));
      return;
    }
    const kind = env.surroundings.terrain, land = kind === 'gorge' ? buildGorge : kind === 'heartwood' ? buildHeartwood : null;
    if (land) {
      this.gorge = this.terrain = land(this.map, env, this.opts.quality);
      this.gorge.setGrid(this.opts.showGrid);
      this.pitch = 0.7; this.dist = 11;
      this.scene.add(this.gorge.group);
      this.sky = buildSky(env);
      this.scene.add(this.sky);
      return;
    }
    const tower = this.map.def.id.startsWith('raven_tower_');
    const built = this.terrain = buildTerrain(this.map, this.opts.quality, tower ? -2.52 : env.backdrop || env.look === 'vault' ? -5 : undefined);
    this.sunk.clear(); // the new floors are whole until the state says otherwise
    if (env.look === 'vault') this.scene.add((this.vault = buildVault(this.map, this.terrain.shape)).group);
    else if (env.look) this.scene.add((this.ruins = buildVault(this.map, this.terrain.shape, true)).group);
    if (!env.look && (['raven_pass', 'raven_tower_2', 'raven_tower_3'].includes(this.map.def.id) || this.map.def.roofKit === 'masonry')) {
      this.fort = buildFort(this.map);
      this.scene.add(this.fort.group);
    }
    this.scene.add(this.terrain.group);
    if (this.map.def.upper) {
      this.fortress = buildFortress(this.map, built.shape, this.opts.quality);
      void this.fortress.load(this.renderer).then(() => this.warm(this.fortress!.group), (e) => console.warn('fortress kit', e));
      this.scene.add(this.fortress.group);
    }
    if (this.terrain.deck) this.terrain.deck.visible = this.map.def.storeyLevel != null ? this.floorView === 1 : this.floorView !== 0;
    if (this.vault) this.vault.decks.visible = this.terrain.deck?.visible ?? true;
    this.cave = buildCave(this.map, this.terrain.shape);
    if (this.cave) this.terrain.group.add(this.cave.group);
    let x0 = 99, z0 = 99, x1 = 0, z1 = 0;
    for (let y = 0; y < this.map.height; y++) for (let x = 0; x < this.map.width; x++) if (this.map.hasRoof(x, y)) { x0 = Math.min(x0, x); z0 = Math.min(z0, y); x1 = Math.max(x1, x + 1); z1 = Math.max(z1, y + 1); }
    heightFog.rooms.value.set(x0, z0, x1, z1);
    if (this.terrain.roof) this.roofMats = this.terrain.roof.material as THREE.Material[];
    this.siege = buildSiege(this.map, this.opts.quality, this.fortress?.withCut);
    this.scene.add(this.siege.group);
    void this.siege.load(this.renderer).then(() => this.warm(this.siege!.group), (e) => console.warn('siege kit', e));
    this.surroundings = this.vault ? vaultMist(this.map) : buildSurroundings(this.map, this.terrain.shape, env, this.opts.quality, this.renderer);
    this.scene.add(this.surroundings.group);
    this.terrain.group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial && !mat.transparent) withHeightFog(mat);
    });
    // painted backdrop (the land far below the pass, a painted sky) or the procedural sky over the 3D valley
    if (this.vault) return; // mist all round, no sky
    this.sky = env.backdrop ? buildBackdrop(this.map, env) : buildSky(env);
    this.scene.add(this.sky);
  }

  /** Height of the land at a point of the board. */
  private landAt = (x: number, z: number) => this.terrain?.shape.heightAt(Math.floor(x), Math.floor(z), x - Math.floor(x), z - Math.floor(z)) ?? 0;

  /** World height a figure, overlay or prop stands at on a cell's ground (z 0) or deck (z 1). */
  /** How much higher a mark lies where the floor has carpets and carved rounds let into it, so that none of them covers it. */
  private get proud() { return this.vault || this.ruins ? 0.045 : 0; }

  private cellY(x: number, y: number, z?: number) {
    return this.terrain ? this.terrain.shape.standY(x, y, z) : levelOf(this.map.terrainAt(x, y).kind);
  }

  /** Height of a tile marker: over the ravine it hangs level with the banks, where it can be read. */
  private markY(c: Cell) { const y = this.cellY(c.x, c.y, c.z); return this.gorge ? Math.max(y, 0.03) + 0.02 : y; }

  private aimY(x: number, y: number) {
    const m = this.map;
    if (m.surfaces(x, y).length > 1) { // whoever is on a bridge is looked at there, not at what runs under it
      const here = [...this.units.values()].filter((v) => v.mini.root.visible && Math.floor(v.mini.root.position.x) === x && Math.floor(v.mini.root.position.z) === y).sort((a, b) => b.mini.root.position.y - a.mini.root.position.y);
      const who = here.find((v) => v.unit.id === this.selectedId) ?? here[0];
      if (who) return who.mini.root.position.y;
    }
    if (this.fortress && this.viewLevel > 0) return this.cellY(x, y, m.surfaceOn(x, y, this.viewLevel) ?? 0);
    // Panning off a narrow span must not send the camera to the bottom of the gorge.
    if (m.def.storeyLevel != null && this.viewLevel === 1 && m.hasDeck(x, y)) return m.surfaceY(x, y, 1);
    if (m.terrainAt(x, y).kind === 'void' && !m.hasDeck(x, y)) return m.groundY(x, y);
    return this.cellY(x, y, this.viewLevel >= 0 && m.hasRoof(x, y) ? 1 : 0);
  }

  private buildBoard() {
    const m = this.map;
    const n = m.width * m.height;
    const detail = this.opts.graphics?.detailedTextures ?? this.opts.quality !== 'low';
    const family = stoneFamily(this.visualId);
    this.floorDry = new THREE.InstancedMesh(tileGeometry(n), flagstones(family, detail, this.gpu), n);
    // Dry maps share the floor atlas, avoiding an extra three textures.
    this.floorWet = new THREE.InstancedMesh(tileGeometry(n), flagstones(m.def.features?.water ? 'moss' : family, detail, this.gpu), n);
    const tint = (MOODS[this.visualId] ?? MOODS['crypt_of_ashes']!).floor;
    for (const f of [this.floorDry, this.floorWet]) (f.material as THREE.MeshStandardMaterial).color.setHex(tint);
    for(const p of this.art.pieces) this.scene.add(p.mesh);
    const wallGeo = new THREE.BoxGeometry(1, WALL_H, 1);
    wallGeo.translate(0, WALL_H / 2, 0);
    const wallMat = masonry(family, detail), cap = masonry(family, detail, true);
    this.walls = new THREE.InstancedMesh(wallGeo, wallMat, n);
    for (const im of [this.floorDry, this.floorWet, this.walls]) {
      im.count = 0;
      im.receiveShadow = true;
      im.castShadow = im === this.walls;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(im);
    }
    const coping = copingGeometry();
    this.cornice = new THREE.InstancedMesh(coping,cap,n);
    this.cornice.count=0;
    this.cornice.receiveShadow=true;
    this.scene.add(this.cornice);
    const white = new THREE.Color(1, 1, 1);
    for (let y = 0; y < m.height; y++) {
      for (let x = 0; x < m.width; x++) {
        const t = m.terrainAt(x, y);
        let entry: { mesh: 'dry' | 'wet' | 'wall'; i: number };
        if (t.kind === 'wall') entry = { mesh: 'wall', i: this.walls.count++ };
        else if (t.kind === 'water') entry = { mesh: 'wet', i: this.floorWet.count++ };
        else entry = { mesh: 'dry', i: this.floorDry.count++ };
        this.cellIndex.push(entry);
        this.tones.push(stoneTone(m,x,y,entry.mesh==='wall',entry.mesh==='wet',this.opts.graphics?.ambientOcclusion));
        if(entry.mesh!=='wall'){
          const {column,row}=stoneAt(x,y);
          this.meshOf(entry.mesh).geometry.getAttribute('slab').setXY(entry.i,column,3-row);
        } else this.cornice.count++;
        this.meshOf(entry.mesh).setColorAt(entry.i, white);
      }
    }
    this.scene.add(this.floodSheets);
    // water surface spanning the flooded area: visible only above lowered tiles
    const fx = m.def.features ?? {};
    const gal = m.def.areas.find((a) => a.id === fx.water);
    if (gal) {
      const w = gal.rect.x1 - gal.rect.x0 + 1, h = gal.rect.y1 - gal.rect.y0 + 1;
      this.water = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), getWaterMaterial());
      this.water.position.set(gal.rect.x0 + w / 2, -0.045, gal.rect.y0 + h / 2);
      this.water.receiveShadow = true;
      this.water.userData['area'] = gal.id;
      this.scene.add(this.water);
    }
    // large rune circles (key chamber, boss hall…) declared by the map
    // Sapphire belongs to movement highlights: ritual circles take the chapter's own metal (bronze, rust, spectral violet).
    getRuneMaterial().color.set(m.def.id === 'drowned_forges' ? 0x9a4a26 : m.def.id === 'hollow_sanctum' ? 0x7d5bb8 : 0xa3703a);
    getRuneMaterial().map = runeCircleTexture(m.def.id === 'drowned_forges' ? 'forge' : m.def.id === 'hollow_sanctum' ? 'shrine' : 'crypt');
    for (const { x: cx, y: cy, area } of fx.runeCircles ?? []) {
      const rc = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2), getRuneMaterial());
      rc.position.set(cx, 0.011, cy);
      rc.userData['area'] = area;
      rc.renderOrder = 1;
      this.runeCircles.push(rc);
      this.scene.add(rc);
    }
    this.grid = new THREE.LineSegments(new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0x221814, transparent: true, opacity: .63, depthWrite: false })); // or it cuts slits in the water over it
    this.grid.visible = this.opts.showGrid && !this.ownGrid; // their ground draws its own worn grid
    this.scene.add(this.grid);
    if (this.env) { this.buildOutdoors(this.env); const line = this.grid.material as THREE.LineBasicMaterial; line.opacity = this.env.look ? 0.07 : 0.26; if (this.env.look) { line.color.set(0x04181c); withHeightFog(line); } }
    this.gridInk = (this.grid.material as THREE.LineBasicMaterial).opacity;
    this.buildStaticProps();
    const altar = [...this.props].find(([k]) => k.endsWith('_rite_altar'))?.[1].root.position;
    if (altar && riteOf(m)) this.scene.add((this.font = new RiteFont(altar.clone().add(new THREE.Vector3(0, 1.72, 0.2)))).root);
    this.buildAtmosphere();
  }

  /** Blender set pieces arrive after the first frame and join the wall pieces (fog, facing and cutaway as usual). */
  private addSetPieces() {
    loadSetPieces(this.map.def.id, this.renderer, this.opts.quality === 'low').then((pieces) => {
      for (const p of pieces) {
        if (this.disposed) { p.mesh.geometry.dispose(); (p.mesh.material as THREE.Material).dispose(); continue; }
        const r = this.map.def.areas.find((a) => a.id === p.area)?.rect;
        p.mesh.userData['discovered'] = !!r && this.fog[r.y0 * this.map.width + r.x0]! > 0;
        this.art.pieces.push(p);
        this.scene.add(p.mesh);
      }
      this.shadowRefresh = true;
    }).catch((e) => console.error('[set-pieces]', e));
  }

  /** The family's Blender wall block, when it has one, replaces the painted box in the same InstancedMesh once it arrives. */
  private addKitWalls() {
    const detail = this.opts.graphics?.detailedTextures ?? this.opts.quality !== 'low';
    loadKitWall(stoneFamily(this.visualId), this.renderer, detail).then((kit) => {
      if (!kit) return;
      if (this.disposed) { kit.geometry.dispose(); kit.material.dispose(); return; }
      this.walls.geometry.dispose();
      (this.walls.material as THREE.Material).dispose();
      this.walls.geometry = kit.geometry;
      this.walls.material = kit.material;
      this.matricesDirty = this.shadowRefresh = true;
    }).catch((e) => console.error('[kit-walls]', e));
  }

  /** Hidden rooms must not leave a floor plan floating over the table. */
  private drawGrid() {
    const m=this.map, pts:number[]=[];
    for (let y=0;y<m.height;y++) for(let x=0;x<m.width;x++){
      const kind=m.terrainAt(x,y).kind;
      if(kind==='wall'||!this.fog[y*m.width+x]||(this.state&&hasSunk(this.state,x,y)))continue;
      if(this.terrain){
        // outdoors every cell draws its own square at its own height (cliffs split shared edges); decks draw theirs too
        for(const z of m.surfaces(x,y)){
          if(!z&&!m.terrainAt(x,y).walk)continue;
          const h=this.cellY(x,y,z)+(z?.01:.012);
          const slope = this.terrain.shape.ropeDeck.get(y*m.width+x);
          const dx = (slope?.dx ?? 0)/2, dz = (slope?.dz ?? 0)/2;
          pts.push(x,h-dx-dz,y,x+1,h+dx-dz,y,x,h-dx-dz,y,x,h-dx+dz,y+1,
            x+1,h+dx-dz,y,x+1,h+dx+dz,y+1,x,h-dx+dz,y+1,x+1,h+dx+dz,y+1);
        }
        continue;
      }
      const h=levelOf(kind)+.008;
      pts.push(x,h,y,x+1,h,y,x,h,y,x,h,y+1);
      if(!m.inBounds(x+1,y)||m.char(x+1,y)==='#')pts.push(x+1,h,y,x+1,h,y+1);
      if(!m.inBounds(x,y+1)||m.char(x,y+1)==='#')pts.push(x,h,y+1,x+1,h,y+1);
    }
    this.grid.geometry.dispose();
    this.grid.geometry=new THREE.BufferGeometry();
    this.grid.geometry.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  }

  private meshOf(k: 'dry' | 'wet' | 'wall') { return k === 'dry' ? this.floorDry : k === 'wet' ? this.floorWet : this.walls; }

  private wet(x: number, y: number) { const k = this.map.terrainAt(x, y).kind; return k === 'water' || k === 'deep'; }
  /** Lights on the water, flotsam and the bundles in a river float; the rest stands on the bed. */
  private restY(kind: PropKind, x: number, y: number, z?: number) {
    return kind === 'water_light' || kind === 'cache_sunken' || (kind === 'cache_bundle' && this.wet(x, y)) ? this.map.groundY(x, y) - 0.05 : this.cellY(x, y, z);
  }

  private addProp(kind: PropKind, x: number, y: number, rotation: 0 | 1 | 2 | 3 = 0, key?: string, offset?: THREE.Vector3, scale = 1): Prop {
    const z = key ? this.state?.objects[key]?.z : undefined;
    const barsOnly = kind === 'iron_gate' && (this.vault ? 'arch' : !!castlePlan(this.map)?.within(x, y));
    const p = this.woodland?.hangs(kind, x, y) ? this.woodland.door(x, y) : createProp(kind, { seed: x * 31 + y * 17 + 1, rotation, quality: this.opts.quality, family: stoneFamily(this.visualId), barsOnly, sealed: !!encounterOf(this.map)?.sealed, kit: this.woodland ? loadKits(this.renderer) : undefined, glow: this.map.def.roofKit === 'masonry' ? 0.3 : this.map.def.upper ? 0.65 : 1 });
    p.root.userData['bars'] = barsOnly;
    p.root.position.set(x + 0.5, this.restY(kind, x, y, z), y + 0.5);
    p.root.userData['afloat'] = kind === 'cache_bundle' && this.wet(x, y);
    if (this.woodland && (kind === 'chest' || kind === 'trapped_chest')) settle(p.root, this.landAt);
    if (offset) p.root.position.add(offset);
    p.root.scale.setScalar(scale);
    // prop lights are emitters only (hidden from the renderer); updateLightPool lends them real lights
    for (const l of p.lights) l.visible = false;
    // in daylight a flame's halo is all but invisible; left at dungeon strength, bloom and the diorama blur swell it into a disc
    if (this.env && this.env.sun.elevation > 12) p.root.traverse((o) => { if (o instanceof THREE.Sprite && o.material.blending === THREE.AdditiveBlending) o.material.opacity *= 0.3; });
    this.scene.add(p.root);
    this.propCell.set(p, { x, y });
    if (key) this.props.set(key, p);
    else this.props.set(`static_${x}_${y}_${kind}`, p);
    return p;
  }

  private buildStaticProps() {
    const m = this.map;
    const faceRot = { S: 0, E: 1, N: 2, W: 3 } as const;
    // braziers first so they get the light budget
    for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (m.char(x, y) === 'F' && !this.woodland?.taken(x, y)) this.addProp('brazier', x, y);
    for (const d of m.def.decor) if (d.kind === 'wall_torch') {
      // a torch on the rock facing into a cave hangs at the cave's height, not on the ground over it
      const [dx, dy] = ({ S: [0, 1], E: [1, 0], N: [0, -1], W: [-1, 0] } as const)[d.face];
      const lift = d.z ? new THREE.Vector3(0, m.surfaceY(d.x + dx, d.y + dy, d.z) - this.cellY(d.x, d.y), 0) : m.hasRoof(d.x + dx, d.y + dy) ? new THREE.Vector3(0, this.cellY(d.x + dx, d.y + dy) - this.cellY(d.x, d.y), 0) : undefined;
      this.addProp('wall_torch', d.x, d.y, faceRot[d.face], undefined, lift);
    }
    let throneDone = false;
    // stand-in for the Hollow Tree's trunk until the forest kit exists: one huge broken pillar over the whole 'T' block
    const trunk: Cell[] = m.def.id === 'hollow_tree' ? [...Array(m.width * m.height).keys()].map((i) => ({ x: i % m.width, y: Math.floor(i / m.width) })).filter((c) => m.char(c.x, c.y) === 'T') : [];
    if (trunk.length) {
      const xs = trunk.map((c) => c.x), ys = trunk.map((c) => c.y), x0 = Math.min(...xs), y0 = Math.min(...ys);
      const w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1;
      this.addProp('broken_pillar', x0, y0, 0, undefined, new THREE.Vector3((w - 1) / 2, 0, (h - 1) / 2), Math.min(w, h));
    }
    for (let y = 0; y < m.height; y++) {
      for (let x = 0; x < m.width; x++) {
        const ch = m.char(x, y);
        if (m.def.id.startsWith('raven_tower_') && (ch === 'T' || ch === 'K')) {
          const piece = towerPiece(m, x, y);
          if (piece) dressTowerProp(this.addProp(ch === 'K' ? 'throne' : 'statue', x, y, 0, `static_tower_${x}_${y}`), piece);
          continue;
        }
        switch (ch) {
          case 'P': if (this.vault?.sculpted) break; if (this.vault) { this.addProp('vault_support', x, y); break; } if (this.ruins || m.def.roofKit === 'masonry') { void this.addProp(this.ruins ? 'vault_support' : 'support', x, y).setState((x * 7 + y) % 3 === 0 ? 'fallen' : 'cracked', false); break; } if (!this.gorge) this.addProp((x * 7 + y) % 5 === 0 ? 'broken_pillar' : 'pillar', x, y); break;
          case 'T': if (!trunk.length && !m.def.decor.some((d) => stoodOn(d, x, y))) this.addProp('statue', x, y, 0); break;
          case ',': if (this.woodland?.houses(x, y)) break; if (this.vault || this.ruins) { this.addProp('vault_debris', x, y); break; } if (m.def.roofKit === 'masonry' && m.hasRoof(x, y)) { this.addProp('debris', x, y); break; } if (!this.gorge && (!this.terrain || !wildRubble(m, x, y))) this.addProp('rubble', x, y); break;
          case 's': if (!this.terrain) this.addProp('stairs', x, y, 0); break; // outdoors the terrain cuts the steps
          case '<': if (!this.terrain) this.addProp('spiral_stair', x, y, 0); break; // outdoors the terrain climbs to a tower door (descent.ts)
          // a fissure (INT-B) brings its own glowing rune, so its cell gets no plain one
          case 'R': if (!m.def.mission?.fissures?.some((f) => f.x === x && f.y === y)) this.addProp('rune_floor', x, y); break;
          case 'K': if (!throneDone) { throneDone = true; this.addProp('throne', x, y, 2, undefined, new THREE.Vector3(0.5, 0, 0.1), 1.35); } break;
        }
      }
    }
    for (const d of m.def.decor) if (!['wall_torch', 'spout', 'flume'].includes(d.kind) && !SIEGE_KIT[d.kind] && !(this.ruins && d.kind === 'portico')) {
      const x = Math.round(d.x), y = Math.round(d.y), kit = isKit(d.kind), p = this.addProp(d.kind as PropKind, x, y, kit ? faceRot[d.face] : 0, undefined, new THREE.Vector3(d.x - x, 0, d.y - y), kit ? d.scale : 1);
      if (kit && d.turn) p.root.rotation.y += THREE.MathUtils.degToRad(d.turn);
    }
    this.mergeStaticProps();
  }

  /** Static props never change state: their rigid parts become a few meshes per room instead of one draw call each. */
  private mergeStaticProps() {
    const m = this.map;
    // Cells with the same fog group reveal together (see syncFog): an area cell follows its area, any other cell its neighbouring areas.
    const fogGroup = (x: number, y: number) => m.areasOver(x, y).join('+') || '~' + [...new Set([-1, 0, 1].flatMap((dy) =>
      [-1, 0, 1].flatMap((dx) => m.areasOver(x + dx, y + dy))))].sort().join('+');
    const sig = (o: THREE.Object3D) => o.matrixWorld.elements.join() + o.visible;
    const buckets = new Map<string, { cell: number; meshes: THREE.Mesh[] }>();
    for (const [key, p] of this.props) {
      if (!key.startsWith('static_') || key.startsWith('static_tower_')) continue;
      const parts: THREE.Mesh[] = [];
      p.root.traverseVisible((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh || Array.isArray(mesh.material)) return;
        const mat = mesh.material as THREE.Material;
        if (!mat.transparent && !mat.vertexColors) parts.push(mesh);
      });
      // whatever update() moves or toggles (flames, swinging chains) stays on its prop
      p.root.updateMatrixWorld(true);
      const before = parts.map(sig);
      p.update(0.37, 1.3); p.update(0.41, 2.9);
      p.root.updateMatrixWorld(true);
      const c = this.propCell.get(p)!, group = fogGroup(c.x, c.y);
      parts.forEach((mesh, i) => {
        if (sig(mesh) !== before[i]) return;
        // 8x8-cell blocks keep frustum culling useful at close zoom
        const k = `${group}|${c.x >> 3},${c.y >> 3}|${(mesh.material as THREE.Material).uuid}|${mesh.castShadow}`;
        const b = buckets.get(k) ?? { cell: c.y * m.width + c.x, meshes: [] };
        b.meshes.push(mesh);
        buckets.set(k, b);
      });
    }
    for (const { cell, meshes } of buckets.values()) {
      if (meshes.length < 2) continue;
      const parts = meshes.map((mesh) => mergeable(mesh, mesh.matrixWorld));
      const geo = mergeGeometries(parts, false);
      parts.forEach((g) => g.dispose());
      if (!geo) continue;
      const out = new THREE.Mesh(geo, meshes[0]!.material);
      out.castShadow = meshes[0]!.castShadow;
      out.receiveShadow = true;
      out.userData['cell'] = cell;
      for (const mesh of meshes) { mesh.removeFromParent(); if (mesh.userData['baked']) mesh.geometry.dispose(); }
      this.staticKit.add(out);
    }
    this.scene.add(this.staticKit);
  }

  private buildAtmosphere() {
    const m = this.map;
    const b = { minX: 0.5, maxX: m.width - 0.5, minZ: 0.5, maxZ: m.height - 0.5 };
    const q = this.opts.quality;
    const ug = m.def.underground;
    const mult = (q === 'low' ? 0.3 : q === 'medium' ? 0.65 : 1) * (ug?.particles ?? 1);
    if (!mult || this.opts.reducedMotion || this.opts.graphics?.particles === false) return;
    const parts = this.env?.particles;
    if (!parts || parts.includes('dust')) this.ambient.push(createDust(b, Math.round(260 * mult)));
    if (ug?.theme && ug.theme !== 'none' && q !== 'low') {
      const mist = { crypt: 0x52667a, forge: 0x407072, mine: 0x48726b, sanctum: 0x746899 };
      this.ambient.push(createShaftMist(b, mist[ug.theme], ug.fogDensity ?? 1));
    }
    if (parts && this.terrain) {
      const sh = this.terrain.shape, ground = (x: number, z: number) => sh.heightAt(THREE.MathUtils.clamp(Math.floor(x), 0, m.width - 1), THREE.MathUtils.clamp(Math.floor(z), 0, m.height - 1));
      if (parts.includes('leaves')) this.ambient.push(createLeaves({ minX: -3, maxX: m.width + 3, minZ: -3, maxZ: m.height + 3 }, Math.round(150 * mult), ground));
      if (parts.includes('fireflies')) this.ambient.push(createFireflies(b, Math.round(70 * mult), ground, ...(this.env?.look ? [[0.2, 0.75, 0.8]] as [[number, number, number]] : [])));
      const env = this.env!, shafts = env.post?.shafts ?? 0;
      if (shafts > 0 && env.sun.elevation > 4 && q !== 'low') this.ambient.push(createSunShafts({ minX: 0, maxX: m.width, minZ: 0, maxZ: m.height }, env, shafts, q === 'medium' ? 9 : 14, ground, () => this.camera.position));
    }
    // embers rise from every brazier, one system per area so each appears with its room
    const braziers = new Map<string, THREE.Vector3[]>();
    for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) {
      if (m.char(x, y) !== 'F') continue;
      const area = m.areaAt(x, y) ?? '';
      (braziers.get(area) ?? braziers.set(area, []).get(area)!).push(new THREE.Vector3(x + 0.5, 0.95, y + 0.5));
    }
    for (const [area, pts] of braziers) { const e = createEmbers(pts, Math.round(10 * mult)); (e as { area?: string }).area = area; this.ambient.push(e); }
    const fx = m.def.features ?? {};
    const rectOf = (id?: string) => m.def.areas.find((a) => a.id === id)?.rect;
    const misty = rectOf(fx.mist);
    if (misty && (!parts || parts.includes('mist'))) {
      const bank = this.woodland ? (misty.x1 - misty.x0) / 2 - 1 : 0; // out of doors it keeps to the middle: rising ground cuts a sheet in a straight line
      const mist = createGroundMist({ minX: misty.x0 + 0.5 + bank, maxX: misty.x1 + 0.5 - bank, minZ: misty.y0 + 0.5, maxZ: misty.y1 + 0.5 }, Math.round((this.woodland ? Math.max(8, (misty.x1 - misty.x0 + 1) * (misty.y1 - misty.y0 + 1) / 7) : 8) * mult) + 2, undefined, this.woodland ? 1.5 : 1);
      if (!this.woodland) (mist as { area?: string }).area = fx.mist; // out of doors there is no room to give away
      this.ambient.push(mist);
    }
    // a thin, mood-tinted haze in every other room keeps the floor from reading as a flat render
    const tint = (MOODS[this.visualId] ?? MOODS['crypt_of_ashes']!).mist;
    for (const a of m.def.areas) {
      if (a.id === fx.mist || this.env) continue; // outdoors the fog and height fog do this job
      const r = a.rect, cells = (r.x1 - r.x0 + 1) * (r.y1 - r.y0 + 1);
      const haze = createGroundMist({ minX: r.x0 + 0.5, maxX: r.x1 + 0.5, minZ: r.y0 + 0.5, maxZ: r.y1 + 0.5 }, Math.max(2, Math.round((cells / 8) * mult)), tint, 3);
      haze.object.position.y = 0.1; // flagstone tops; the water-room mist sits lower on purpose
      (haze as { area?: string }).area = a.id;
      this.ambient.push(haze);
    }
    const key = rectOf(fx.motes);
    if (key) {
      const motes = createMagicMotes(new THREE.Vector3((key.x0 + key.x1 + 1) / 2, 0, (key.y0 + key.y1 + 1) / 2), 2.2, 0x7fb0ff, Math.round(40 * mult));
      (motes as { area?: string }).area = fx.motes;
      this.ambient.push(motes);
    }
    for (const a of this.ambient) this.scene.add(a.object);
  }

  private buildOverlays() {
    const n = this.map.width * this.map.height;
    const tex = makeTileTexture();
    const geo = new THREE.PlaneGeometry(0.94, 0.94).rotateX(-Math.PI / 2);
    if (this.gorge) this.overlayInk = 0.42; // night: at full strength the reach would drown the ground
    this.overlay = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: this.overlayInk, depthWrite: false, blending: THREE.AdditiveBlending }), n);
    this.overlay.setColorAt(0, new THREE.Color()); // with its colours from the start the shader is built while loading, not at the first turn
    this.overlay.count = 0;
    this.overlay.renderOrder = 5;
    this.overlay.frustumCulled = false;
    this.scene.add(this.overlay);
    this.hoverMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, color: this.palette.hover, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.hoverMesh.renderOrder = 6;
    this.hoverMesh.visible = false;
    this.scene.add(this.hoverMesh, this.active);
    this.pathDots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.07, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95, depthWrite: false }), 64);
    this.pathDots.count = 0;
    this.pathDots.renderOrder = 7;
    this.pathDots.frustumCulled = false;
    this.scene.add(this.pathDots);
  }

  // ================================================================== state sync
  /** Reconciles everything with a snapshot (no gameplay animation; used after event playback). */
  sync(s: GameState, instant = false) {
    const first = !this.state;
    this.state = s;
    this.syncSunk(s);
    if (this.lit !== 1 && s.phase !== 'victory' && s.phase !== 'defeat') { // a new game on the board of the last one
      this.light(1); this.vault?.raise?.(0);
      for (const id of [...this.props.keys()]) if (id.startsWith('static_ending_')) this.removeProp(id);
    }
    this.syncFog(s, instant || first);
    this.syncObjects(s, instant || first);
    this.syncUnits(s);
    this.syncTelegraphs(s.telegraphs, s.marks);
    this.syncRite(s, instant || first);
    this.syncZones(s);
    this.syncLava(s);
    this.syncPits(s);
    this.syncRubble(s);
    if (first) this.focusParty(true);
  }

  /** Heaps of stone where the ground is now rubble, none where a breach has cleared it (GameState.terrain); a broken wall leaves a low scatter to walk over. */
  private syncRubble(s: GameState) {
    for (const [at, ch] of Object.entries(s.terrain ?? {})) {
      const [x, y] = at.split(',').map(Number) as [number, number], id = `static_${x}_${y}_rubble`, p = this.props.get(id);
      const scatter = ch !== ',' && ch !== '#' && ch !== ' ' && this.map.terrainAt(x, y).kind === 'wall';
      if ((ch === ',' || scatter) && !p) { this.addProp('rubble', x, y, 0, undefined, scatter ? new THREE.Vector3(x % 2 ? -0.3 : 0.3, 0, y % 2 ? 0.3 : -0.3) : undefined, scatter ? 0.45 : 1); this.shadowHot = 0.5; }
      else if (ch !== ',' && !scatter && p) {
        this.scene.remove(p.root); p.dispose(); this.props.delete(id); this.propCell.delete(p);
        this.shadowHot = 0.5;
      }
    }
  }

  /** Cells whose floor is gone from view. */
  private sunk = new Set<number>();
  /** The floors that have fallen (sinking.ts), and whole again on the board of a new game. */
  private syncSunk(s: GameState) {
    const W = this.map.width, now = new Set(Object.keys(s.terrain ?? {}).map((k) => k.split(',').map(Number) as [number, number]).filter(([x, y]) => hasSunk(s, x, y)).map(([x, y]) => y * W + x));
    const changed = [...now].filter((c) => !this.sunk.has(c)).concat([...this.sunk].filter((c) => !now.has(c)));
    if (!changed.length) return;
    this.sunk = now;
    for (const c of changed) this.vault?.sink(c, now.has(c) ? 1 : 0);
    for (const [id, p] of this.props) { const c = this.propCell.get(p); if (c && id.startsWith('static_')) p.root.userData['hidden'] = now.has(c.y * W + c.x); }
    this.drawGrid(); this.shadowHot = 0.5;
  }

  /** A room comes down stone by stone, from its far end towards whoever is leaving it, with everyone on it. Resolves when it is gone; then sync the state. */
  private async sinkFloor(cells: Cell[], speed: number) {
    const at = cells.map((c) => this.cellWorld(c, 0.2)), W = this.map.width, by = [...this.units.values()].find((v) => v.unit.defId === sinkingOf(this.map)?.by)?.mini.root.position ?? at[0]!;
    const mid = at.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(at.length), far = Math.max(...at.map((v) => v.distanceTo(by)), 1), wide = Math.max(...at.map((v) => v.distanceTo(mid)));
    const LET = 1.5, RUN = Math.min(1.6, far * 0.09), late = at.map((v) => (1 - v.distanceTo(by) / far) * RUN), pit = this.map.minLevel / 2;
    const riders = [...this.units.values()].flatMap((v) => { const i = cells.findIndex((c) => c.x === v.unit.x && c.y === v.unit.y); return i < 0 || v.unit.dead || UNIT_DEFS[v.unit.defId]?.flying ? [] : [{ v, i, y: v.mini.root.position.y }]; });
    // whoever waits there and whatever can be opened go down with their own stone; the next sync takes them away
    const things = Object.values(this.state?.objects ?? {}).flatMap((o) => { const root = this.figures.get(o.id)?.root ?? this.props.get(o.id)?.root, i = cells.findIndex((c) => c.x === o.x && c.y === o.y); return root && i >= 0 ? [{ root, i, y: root.position.y }] : []; });
    await this.focusOn({ x: mid.x - 0.5, y: mid.z - 0.5 }, false, THREE.MathUtils.clamp(wide * 2.6, 15, 27));
    this.shadowHot = LET + RUN + 0.6; this.shake(0.8);
    for (const r of riders) { r.v.moving = true; void this.play(r.v.unit.id, 'stagger', speed); }
    const loose = new Set(cells.keys());
    await this.tween.run((LET + RUN) / speed, (k) => {
      const t = k * (LET + RUN), fall = (i: number) => Math.min(1, Math.max(0, (t - late[i]!) / LET));
      cells.forEach((c, i) => this.vault?.sink(c.y * W + c.x, fall(i)));
      for (const r of riders) r.v.mini.root.position.y = r.y - 13 * Math.min(1, Math.max(0, fall(r.i) * 1.9 - 0.45)) ** 2; // as the shader drops the stones (sculpted.ts)
      for (const o of things) o.root.position.y = o.y - 13 * Math.min(1, Math.max(0, fall(o.i) * 1.9 - 0.45)) ** 2;
      for (const i of loose) if (fall(i) > 0.32) { // where it breaks away, dust; and more where it lands
        loose.delete(i);
        if (i % 3 === 0) this.fx.burst(at[i]!, 'dust');
        if (i % 7 === 0) { this.fx.stones([at[i]!], pit, 9); this.fx.plume(at[i]!.clone().setY(pit + 0.5), 'dust', 2.2); this.shake(0.7); }
      }
    }, ease.linear);
    for (const r of riders) r.v.moving = false;
    this.shake(2);
  }

  /** Over the broken edge and down out of sight; where it lands is another turn's business. */
  async plungeUnit(id: string, speed = 1) {
    const v = this.units.get(id), s = this.state;
    if (!v || !s) return;
    const root = v.mini.root, from = root.position.clone(), holes = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => ({ x: v.unit.x + dx, y: v.unit.y + dy }))).filter((c) => hasSunk(s, c.x, c.y));
    const hole = holes.sort((a, b) => Math.hypot(a.x - v.unit.x, a.y - v.unit.y) - Math.hypot(b.x - v.unit.x, b.y - v.unit.y))[0], to = hole ? this.cellWorld(hole, 0) : from;
    if (hole) await this.faceToward(id, hole, speed * 1.5);
    v.moving = true;
    void this.play(id, 'knockback', speed);
    await this.tween.run(1.1 / speed, (k) => { const out = Math.min(1, k * 2.4), down = Math.max(0, k - 0.32) / 0.68; root.position.set(from.x + (to.x - from.x) * out, from.y + Math.sin(out * Math.PI) * 0.45 - 10 * down * down, from.z + (to.z - from.z) * out); }, ease.linear);
    v.moving = false;
  }

  /** Where the last engine's stone hit. */
  private struck: THREE.Vector3 | null = null;

  /** The board itself breaks: an engine's stone opens a wall, a storey comes down. Resolves when the dust is up; then sync the state. */
  async breakGround(cells: Cell[], effect: 'breach' | 'collapse' | 'rubble' | 'sink', speed = 1) {
    if (effect === 'sink') return this.sinkFloor(cells, speed);
    const at = cells.map((c) => this.cellWorld(c, 0.2)), mid = at.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(at.length);
    await this.focusOn({ x: mid.x - 0.5, y: mid.z - 0.5 });
    const engine = this.map.def.decor.find((d) => d.kind === 'catapult' || d.kind === 'ballista');
    // a gallery is brought down by an engine's stone, a tower's crown by its own weight, and what falls next to a breach falls with it
    if (effect === 'breach' || (effect === 'collapse' && engine && cells.every((c) => c.z === 1) && !(this.struck && this.struck.distanceTo(mid) < 5))) {
      this.struck = mid;
      const from = engine ? this.cellWorld({ x: Math.round(engine.x), y: Math.round(engine.y) }, 2) : new THREE.Vector3(-4, mid.y + 4, mid.z);
      if (!this.opts.reducedMotion) await this.fx.boulder(from, mid, 1.5 / speed);
    }
    const floor = Math.min(...cells.map((c) => this.cellY(c.x, c.y)));
    this.fx.stones(effect === 'breach' ? at.map((v) => v.clone().setY(v.y + 1.2)) : effect === 'collapse' ? at : at.map((v) => v.clone().setY(v.y + 5)), floor);
    for (const v of at) { this.fx.burst(v, 'debris'); this.fx.burst(v.clone().setY(floor + 0.2), 'debris'); }
    this.shake(effect === 'collapse' ? 2 : 1.4);
  }

  private syncRite(s: GameState, instant: boolean) {
    const r = riteOf(this.map);
    if (!this.font || !r) return;
    this.font.root.visible = s.revealedAreas.includes(r.area);
    this.font.root.userData['hidden'] = !this.font.root.visible;
    const hands = Object.values(s.units).filter((u) => u.defId === r.by); // not in the view until someone has seen her
    this.font.set(s.clock && (!hands.length || hands.some((u) => !u.dead)) ? s.clock.progress / s.clock.limit : 0, instant);
  }
  /** The rite shows how far it has gone as it goes; `surge`: something has just been poured in. */
  pour(share: number, surge = 0) { this.font?.set(share); this.font?.surge(surge); }
  /** Where the smoke rises, while it can be seen. */
  get cup() { return this.font?.root.visible ? this.font.at.clone() : undefined; }

  private areasLit(s: GameState): Set<string> {
    const lit = new Set<string>();
    for (const h of ROSTER) {
      const u = s.units[h];
      if (u && !u.dead) { const at = u.hidden ?? u, a = this.map.areaAt(at.x, at.y); if (a) for (const p of this.map.piecesOf(a)) lit.add(p); }
    }
    return lit;
  }

  private syncFog(s: GameState, instant: boolean) {
    const m = this.map;
    const revealed = new Set(s.revealedAreas);
    const lit = this.areasLit(s);
    // corridor/door cells between areas count as lit if a hero stands on them
    for (const h of ROSTER) { const h0 = s.units[h], u = h0?.hidden ?? h0; if (u && !m.areaAt(u.x, u.y)) for (const a of m.areasAround(u.x, u.y)) lit.add(a); }
    const newly: number[] = [];
    for (let y = 0; y < m.height; y++) {
      for (let x = 0; x < m.width; x++) {
        let v = 0;
        const own = m.areasOver(x, y), near = own.length ? own : [-1, 0, 1].flatMap((dy) => [-1, 0, 1].flatMap((dx) => m.areasOver(x + dx, y + dy))); // area cells only depend on their own areas
        for (const a of near) if (revealed.has(a)) v = Math.max(v, lit.has(a) ? 2 : 1);
        const i = y * m.width + x;
        if (this.seenTint) { this.seenTint[i] = v === 2 ? 1 : v === 1 ? 0.8 : 0.56; v = Math.max(v, 1); }
        if (this.fog[i] === 0 && v > 0 && !instant) { this.rise[i] = 0; newly.push(i); }
        this.fog[i] = v;
      }
    }
    if (instant || newly.length) {
      this.drawGrid();
      this.contour?.sync(this.fog);
    }
    // stagger the tile drop-in from the nearest hero
    if (newly.length) {
      const hero = Object.values(s.units).find((u) => u.side === 'hero' && !u.dead);
      newly.forEach((i) => {
        const x = i % m.width, y = Math.floor(i / m.width);
        const d = hero ? Math.hypot(x - hero.x, y - hero.y) : 0;
        this.rise[i] = -d * (this.opts.reducedMotion ? 0 : 0.07);
      });
    }
    // colors
    const c = new THREE.Color();
    for (let i = 0; i < this.cellIndex.length; i++) {
      const e = this.cellIndex[i]!;
      const f = this.fog[i]!;
      c.copy(this.tones[i]).multiplyScalar(f === 2 ? 1 : f === 1 ? (this.seenTint ? 0.78 * this.seenTint[i]! : 0.38) : 0);
      if(e.mesh==='wall')this.cornice.setColorAt(e.i,c);
      const fort = this.fort?.entries.get(i);
      if (fort) fort.mesh.setColorAt(fort.index, c);
      this.meshOf(e.mesh).setColorAt(e.i, c);
    }
    for (const im of [this.floorDry, this.floorWet, this.walls, this.cornice]) if (im.instanceColor) im.instanceColor.needsUpdate = true;
    this.tintTerrain();
    this.matricesDirty = true;
    for(const p of this.art.pieces) p.mesh.userData['discovered']=revealed.has(p.area);
    const areaVisible = (a: string) => revealed.has(a);
    if (this.water) this.water.visible = areaVisible(this.water.userData['area']);
    for (const r of this.runeCircles) r.visible = areaVisible(r.userData['area']);
    for (const a of this.ambient) if (a.area) a.object.visible = areaVisible(a.area);
    for (const [p, cell] of this.propCell) {
      const vis = this.fog[cell.y * m.width + cell.x]! > 0;
      for (const ch of p.root.children) if (!(ch instanceof THREE.Light)) ch.visible = vis;
      p.root.userData['hidden'] = !vis;
    }
    for (const k of this.staticKit.children) k.visible = this.fog[k.userData['cell'] as number]! > 0;
    this.updateCutaway(false);
  }

  private objectPropKind(o: MapObject): PropKind | null {
    switch (o.kind) {
      case 'door': return 'door';
      case 'gate': return this.greatDoor(o) ? 'sealed_door' : 'iron_gate';
      case 'chest': return 'chest';
      case 'trapped_chest': return 'trapped_chest';
      case 'barrel': return 'barrel';
      case 'shrine': return 'shrine';
      case 'lever': return 'lever';
      case 'seal': return 'seal';
      case 'sarcophagus': return this.vault ? 'vault_tomb' : 'sarcophagus';
      case 'loot': return 'loot_bag';
      case 'bramble': return this.vault ? 'vault_debris' : this.map.def.mission?.encounter ? 'debris' : 'rubble';
      case 'cache': return o.look === 'scout' || !o.look ? null : `cache_${o.look}`;
      case 'load': { const look = `cache_${cargoOf(this.map)?.look ?? 'core'}` as PropKind, own = `${look}_${/\d*$/.exec(o.id)![0]}`; return isKit(own) ? own : look; }
      case 'lift': return 'cache_lift';
      case 'support': return this.vault ? 'vault_support' : 'support';
      case 'ember': return 'brazier'; // stand-in for the Ember of INT-A
      case 'fissure': return 'rune_floor'; // stand-in for the fissures of INT-B: lit while open
      case 'oil': return 'barrel'; // II-3a stand-ins: a skin of oil, and the great lantern a lit brazier
      case 'lantern': return 'brazier';
      case 'charge': return o.state === 'empty' ? 'rune_floor' : 'barrel'; // II-1a stand-ins: powder keg loose or set, the rune lit while it waits for one
      default: return null;
    }
  }

  private parted = new Map<string, number>();
  /** A gate behind a fall: the curtain opens like a doorway while the gate is up and closes over it when it comes down. */
  private partWater(o: Pick<MapObject, 'id' | 'state'>, instant: boolean) {
    const from = this.parted.get(o.id) ?? 0, to = o.state === 'open' ? 1 : 0;
    this.parted.set(o.id, to);
    if (instant || this.opts.reducedMotion) { this.terrain?.partFalls?.(o.id, to); return; }
    if (from !== to) void this.tween.run(to ? 1.6 : 1.1, (k) => this.terrain?.partFalls?.(o.id, from + (to - from) * k), to ? ease.outCubic : ease.inOutCubic);
  }

  private greatDoor = (o: MapObject) => this.map.def.decor.some((d) => d.kind === 'great_door' && d.x === o.x && d.y === o.y);

  /** The state an object is drawn in: the great door shows how many seals are still whole. */
  private shownState(o: MapObject): string {
    if (o.kind === 'load') return loadState(o);
    if (o.kind !== 'gate' || o.state === 'open' || !this.greatDoor(o)) return propState(o);
    const whole = Object.values(this.state!.objects).filter((s) => s.look === 'seal' && s.state === 'closed').length;
    return String(Math.min(3, Math.max(1, whole)));
  }

  private freeSideRotation(x: number, y: number): 0 | 1 | 2 | 3 {
    const dirs: [number, number, 0 | 1 | 2 | 3][] = [[0, 1, 0], [1, 0, 1], [0, -1, 2], [-1, 0, 3]];
    for (const [dx, dy, r] of dirs) {
      const t = this.map.inBounds(x + dx, y + dy) ? this.map.terrainAt(x + dx, y + dy) : null;
      if (t && t.walk) return r;
    }
    return 0;
  }

  /** One of the hooded (tokens.ts of the rules): waiting or following, all alike, since nobody may tell who is who. */
  private hood = () => {
    const def = tokensOf(this.map)!;
    for (const w of Object.values(def.shown)) readHabit(this.renderer, w.figure); // on its way before any hood falls
    return arriving(loadHabit(this.renderer, def.figure).catch(() => still(staticFigure('acolyte'))));
  };

  private syncObjects(s: GameState, instant: boolean) {
    if (s.flood) this.flood(Object.keys(s.flood).map((k) => { const [x, y] = k.split(',').map(Number); return { x: x!, y: y! }; }), instant);
    const seen = new Set<string>();
    for (const o of Object.values(s.objects)) {
      seen.add(o.id);
      if (o.kind === 'trap') { this.syncTrap(o); continue; }
      if (o.kind === 'wounded' || o.kind === 'token' || o.look === 'scout') {
        if (!this.figures.has(o.id)) {
          const i = Number(/\d+$/.exec(o.id)?.[0] ?? 0), f = o.kind === 'token' ? this.hood() : arriving(loadWounded(this.renderer, i).catch(() => still(staticFigure('wounded_cleric'))));
          f.root.position.copy(this.cellWorld(o)); f.root.rotation.y = this.map.def.mission?.relief?.wounded[i]?.yaw ?? (o.x * 7 + o.y * 3) % 6;
          if (this.terrain) settle(f.root, this.landAt);
          this.scene.add(f.root); this.figures.set(o.id, f);
        }
        continue;
      }
      let p = this.props.get(o.id);
      const kind = this.objectPropKind(o);
      if (!kind) continue;
      if (p && o.kind === 'load') { this.moveLoad(o, carrierOf(s, o), instant); continue; }
      const at = p && this.propCell.get(p);
      if (p && (p.kind !== kind || at!.x !== o.x || at!.y !== o.y)) { this.removeProp(o.id); p = undefined; } // trapped chest revealed, or something the river took
      if (!p) this.placeObject(o);
      else if (p.root.userData['state'] !== this.shownState(o)) {
        p.root.userData['state'] = this.shownState(o);
        void p.setState(this.shownState(o), !instant);
        if (o.kind === 'gate') this.partWater(o, instant);
      }
    }
    for (const id of [...this.props.keys()]) if (!/^(static|fire)_/.test(id) && !seen.has(id)) this.removeProp(id);
    this.ignite(s.trails);
    this.syncGauges(s, instant);
    this.syncBlaze(s, instant);
    this.syncBulwark(s, instant);
    const out = Object.values(s.objects).filter((o) => o.kind === 'load' && o.state === 'out').length;
    for (const p of this.props.values()) if (p.machine) p.machine.held = out;
    for (const [id, f] of this.figures) if (!seen.has(id) && id !== this.tending) { f.root.removeFromParent(); f.dispose(); this.figures.delete(id); }
    for (const id of [...this.trapMeshes.keys()]) if (!seen.has(id)) { this.trapMeshes.get(id)!.removeFromParent(); this.trapMeshes.delete(id); }
  }

  private placeObject(o: MapObject) {
    const kind = this.objectPropKind(o);
    if (!kind) return;
    let rot: 0 | 1 | 2 | 3 = 0;
    if (kind === 'door' || kind === 'iron_gate' || kind === 'sealed_door') rot = (o.rotation ?? 0) as 0 | 1;
    else if (kind === 'vault_support') rot = ((o.x * 3 + o.y) % 4) as 0 | 1 | 2 | 3; // no two broken off the same way
    else if (kind === 'lever') rot = this.map.terrainAt(o.x - 1, o.y).walk ? 3 : 1;
    else if (kind === 'chest' || kind === 'trapped_chest' || kind === 'shrine' || o.kind === 'sarcophagus' || o.kind === 'cache') rot = this.freeSideRotation(o.x, o.y);
    let offset: THREE.Vector3 | undefined;
    if (o.kind === 'lift') { // it stands over all the cells it lifts from, its open front towards where it comes to
      const l = this.map.def.lifts!.find((x) => x.id === o.id)!, [a, b] = [l.low, l.high].map((cs) => ({ x: cs.reduce((n, c) => n + c.x, 0) / cs.length, y: cs.reduce((n, c) => n + c.y, 0) / cs.length })) as [Cell, Cell];
      offset = new THREE.Vector3(a.x - o.x, 0, a.y - o.y); rot = b.x > a.x ? 2 : b.x < a.x ? 0 : b.y > a.y ? 3 : 1;
    }
    const p = this.addProp(kind, o.x, o.y, rot, o.id, offset);
    if (o.kind === 'load') { void p.setState(this.shownState(o), false); this.moveLoad(o, this.state ? carrierOf(this.state, o) : undefined, true); }
    void p.setState(this.shownState(o), false);
    p.root.userData['state'] = this.shownState(o);
    if (o.kind === 'gate') this.partWater(o, true);
    const vis = this.fog[o.y * this.map.width + o.x]! > 0;
    for (const ch of p.root.children) if (!(ch instanceof THREE.Light)) ch.visible = vis;
  }

  /** Lends the pooled lights to the lit, visible emitters nearest the view centre; slots fade so nothing pops. */
  private updateLightPool(dt: number) {
    if (!this.lightPool.length) return;
    this.poolTick -= dt;
    if (this.poolTick <= 0) {
      this.poolTick = 0.25;
      const c = this.target, v = new THREE.Vector3(), cands: { l: THREE.PointLight; d: number }[] = [];
      for (const p of [...this.props.values(), ...(this.gorge?.torches ?? this.woodland?.torches ?? []), ...this.lanterns.values(), ...(this.font ? [this.font] : [])]) {
        if (p.root.userData['hidden'] || !p.root.parent) continue;
        for (const l of p.lights) {
          if (l.intensity <= 0.01) continue;
          l.getWorldPosition(v);
          cands.push({ l, d: Math.hypot(v.x - c.x, v.z - c.z) });
        }
      }
      cands.sort((a, b) => a.d - b.d);
      const keep = new Set(cands.slice(0, this.lightPool.length).map((x) => x.l));
      for (const s of this.lightPool) if (s.src && !keep.has(s.src)) s.src = null;
      const held = new Set(this.lightPool.map((s) => s.src));
      for (const l of keep) {
        if (held.has(l)) continue;
        const free = this.lightPool.find((s) => !s.src && s.fade === 0);
        if (!free) break;
        free.src = l;
        free.light.color.copy(l.color);
        free.light.distance = l.distance;
        free.light.decay = l.decay;
      }
    }
    for (const s of this.lightPool) {
      if (this.shadowRefresh && s.light.castShadow) s.light.shadow.needsUpdate = true;
      s.fade = Math.max(0, Math.min(1, s.fade + (s.src ? dt : -dt) * 4));
      if (s.src) { s.src.getWorldPosition(s.light.position); s.last = s.src.intensity; }
      s.light.intensity = s.last * s.fade;
    }
  }

  /** Where each load is going to or hanging from; it glides there, and then stays with it. */
  private readonly loads = new Map<string, { from: THREE.Vector3; k: number; to: () => THREE.Vector3; size: number }>();
  /** A load lies on its cell, hangs from the back of whoever carries it, or sits in the machine that works on it. */
  moveLoad(o: Pick<MapObject, 'id' | 'x' | 'y' | 'state' | 'stable' | 'scorched'>, by: string | undefined, instant: boolean, seat?: string) {
    const p = this.props.get(o.id);
    if (!p) return;
    const v = by ? this.units.get(by) : undefined, at = seat ? this.props.get(seat) : undefined, was = p.root.userData['state'] as string | undefined, gone = o.state === 'out' || o.state === 'lost';
    const state = loadState(o), key = `${seat ?? (v ? by : `${o.x},${o.y}`)}`;
    this.propCell.set(p, { x: o.x, y: o.y });
    if (p.root.userData['held'] !== key && !(gone && was)) {
      p.root.userData['held'] = key;
      const spot = at && isKit(at.kind) ? new THREE.Vector3(...(KIT[at.kind].machine?.seat ?? [0, 0, 0])) : null, back = new THREE.Vector3(), rest = this.cellWorld(o, 0);
      const to = spot ? () => at!.root.localToWorld(back.copy(spot))
        : v ? () => { const r = v.mini.root, a = r.rotation.y + 4.35; return back.set(Math.sin(a) * 0.36, v.mini.height * 0.42, Math.cos(a) * 0.36).add(r.position); } : () => rest;
      this.loads.set(o.id, { from: p.root.position.clone(), k: instant ? 1 : 0, to, size: seat ? 0.8 : v ? 0.72 : 1 });
    }
    if (was !== state && !seat) {
      p.root.userData['state'] = state;
      const done = p.setState(was?.startsWith('carried') && o.state === 'closed' ? state.replace('closed', 'dropped') : state, !instant);
      if (gone) void done.then(() => { p.root.visible = false; }); else p.root.visible = true;
    }
  }
  private hangLoads(dt: number) {
    for (const [id, l] of this.loads) {
      const p = this.props.get(id);
      if (!p) { this.loads.delete(id); continue; }
      l.k = Math.min(1, l.k + dt / 0.55);
      const k = ease.inOutCubic(l.k), to = l.to();
      p.root.position.lerpVectors(l.from, to, k); p.root.position.y += Math.sin(k * Math.PI) * 0.18;
      p.root.scale.setScalar(THREE.MathUtils.lerp(p.root.scale.x, l.size, l.k));
    }
  }

  /** What the keeper of a gauge is about: it holds that pose until the next. */
  setTemper(id: string, is: string) { this.units.get(id)?.mini.setTemper?.(is); }

  /** What follows a gauge of the encounter: the furnace of an alarm, the crucible of a pressure. */
  syncGauges(s: GameState, instant: boolean) {
    const g = gaugesOf(this.map)[0], over = s.phase === 'victory' || s.phase === 'defeat';
    const stage = over ? 'done' : g && s.gauges?.[g.id] ? String(gaugeStage(g, s.gauges[g.id]!.n)) : '0';
    for (const p of this.props.values()) if (isKit(p.kind) && KIT[p.kind].machine?.staged && p.root.userData['state'] !== stage) { p.root.userData['state'] = stage; void p.setState(stage, !instant); }
  }

  /** The gate as it stands (bulwark.ts): whole, splintered, hanging or down. */
  syncBulwark(s: GameState, instant: boolean) {
    const def = bulwarkOf(this.map), state = s.bulwark && (['fallen', 'hanging', 'cracked', 'whole'] as const)[bulwarkStage(s.bulwark)];
    if (!state) return;
    for (const id of def?.gates ?? []) { const p = this.props.get(id); if (!p || p.root.userData['stage'] === state) continue; p.root.userData['stage'] = state; this.shadowHot = 3; void p.setState(state, !instant && !this.opts.reducedMotion); }
  }

  /** `n` people run out of a house by its door and away, towards where the heroes came from. Returns the door. */
  evacuate(area: string, n: number): Cell | null {
    const s = this.state, r = this.map.def.areas.find((a) => a.id === area)?.rect;
    if (!s || !r) return null;
    const near = (c: Cell) => Math.hypot(Math.max(r.x0 - c.x, 0, c.x - r.x1), Math.max(r.y0 - c.y, 0, c.y - r.y1)), door = Object.values(s.objects).filter((o) => o.kind === 'door' && near(o) <= 1.5)[0];
    if (!door) return null;
    const inside = { x: Math.min(r.x1, Math.max(r.x0, door.x)), y: Math.min(r.y1, Math.max(r.y0, door.y)) }, home = this.map.def.areas.find((a) => a.id === this.map.def.startArea)!.rect;
    const reach = computeReach({ ...s, units: {}, objects: {} }, this.map, { id: 'villager', defId: 'townsfolk', side: 'npc', statuses: [], ...inside } as unknown as Unit, 999);
    const way = pathFromReach(this.map, reach, { x: (home.x0 + home.x1) >> 1, y: (home.y0 + home.y1) >> 1 })?.slice(1, 14);
    if (!way?.length) return door;
    for (let i = 0; i < n; i++) {
      const line = [inside, ...way].map((c, k) => this.cellWorld(c, 0).add(new THREE.Vector3(k ? (i % 2 ? 0.2 : -0.2) : 0, 0, k ? 0.1 * i : 0)));
      const who = arriving(loadVillager(this.renderer, this.fled++).catch(() => still(staticFigure('acolyte'))));
      this.scene.add(who.root); this.runaways.push(new Runaway(who, line, RUN_SPEED * 1.15, this.landAt, 0.7 * i));
    }
    return door;
  }
  private fled = 0;

  /** Whoever a village on fire may call (blaze.ts), at their post until they are. */
  private helper?: Actor; private spent = false;
  /** They turn to the building, hold its fire down with both hands and drop to their knees, where they stay. */
  async callHelper(at: Cell): Promise<void> {
    const who = this.helper; if (!who) return;
    const me = who.root, from = me.rotation.y, turn = Math.atan2(at.x + 0.5 - me.position.x, at.y + 0.5 - me.position.z) - from, all = Math.atan2(Math.sin(turn), Math.cos(turn));
    const by = Math.sign(all) * Math.max(0, Math.abs(all) - 0.5); // not quite all the way round, or their own arms would hide the face
    if (this.opts.reducedMotion) { me.rotation.y = from + by; return; } // syncBlaze puts them on their knees
    await this.tween.run(0.45, (k) => { me.rotation.y = from + by * k; }, ease.inOutCubic);
    void who.play('calm'); await this.tween.run(3.7, () => {}, ease.linear); // until their knees touch the ground
    this.spent = true;
  }

  /** Buckets on the bank while they wait there. */
  private readonly pails: THREE.Mesh[] = [];
  /** Houses on fire as they stand (blaze.ts), the buckets nobody has taken and those in somebody's hand. */
  syncBlaze(s: GameState, instant: boolean) {
    const def = blazeOf(this.map), st = s.blaze;
    if (!def || !st) return;
    const post = def.help?.stands;
    if (post && !this.helper) {
      const who = this.helper = arriving(loadHabit(this.renderer, post.figure).catch(() => still(staticFigure('acolyte')))); who.root.position.copy(this.cellWorld(post, 0)); who.root.position.y = this.landAt(who.root.position.x, who.root.position.z); this.scene.add(who.root); who.root.rotation.y = post.yaw;
    }
    if (post && !!st.helped !== this.spent) { // called before this board was drawn, or a new game on it
      this.spent = !!st.helped; void this.helper!.play(this.spent ? 'spent' : 'idle', { loop: true });
      if (!this.spent) this.helper!.root.rotation.y = post.yaw;
    }
    def.sites.forEach((b, i) => {
      const at = st.sites[b.id]!, r = this.map.def.areas.find((a) => a.id === b.area)!.rect, spared = !at.left && at.out;
      const [flame, smoke] = at.left ? (at.out ? [0.3, 1] : [0.8 + 0.35 * (at.ruin / b.limit), 1]) : spared ? [0, 0.4] : [0.45, 0.9];
      this.woodland?.burn(i, [r.x0, r.y0, r.x1 + 1, r.y1 + 1], flame!, smoke!, instant);
    });
    def.buckets.forEach((c, i) => {
      if (!this.pails[i]) { const p = this.pails[i] = pail(); p.position.copy(this.cellWorld(c, 0)).add(new THREE.Vector3(0.3, 0, 0.3)); p.rotation.y = i * 2.1; p.scale.setScalar(0.72); this.scene.add(p); }
      this.pails[i]!.visible = i < st.buckets;
    });
    for (const [id, v] of this.units) {
      const has = !!s.units[id]?.bucket, held = v.mini.root.getObjectByName('pail');
      if (has && !held) { const p = pail(); p.position.set(-0.32, v.mini.height * 0.22, 0.1); p.scale.setScalar(0.72); v.mini.root.add(p); }
      else if (!has && held) held.removeFromParent();
    }
  }

  /** Told each time a lift sets off. */
  onHoist?: () => void;
  /** Up or down on a lift: its platform comes to where they wait, they step on, and both go together. */
  private async ride(v: UnitView, from: Cell, to: Cell, speed: number) {
    const l = this.map.liftBetween(from, to)!, p = this.props.get(l.id), up = l.high.some((c) => c.x === to.x && c.y === to.y), side = l.low.find((c, i) => (up ? c : l.high[i]!).x === from.x && (up ? c : l.high[i]!).y === from.y)!;
    const low = this.cellWorld(side, 0), high = low.clone().setY(this.cellWorld(up ? to : from, 0).y), root = v.mini.root, platform = () => (p?.machine?.parts.get('platform')?.getWorldPosition(new THREE.Vector3()).y ?? 0);
    const go = async (state: 'low' | 'high') => { if (p && p.root.userData['state'] !== state) { p.root.userData['state'] = state; this.shadowHot = 3; this.onHoist?.(); void p.setState(state, !this.opts.reducedMotion); await this.tween.run(1.65, () => {}, ease.linear); } };
    const step = (a: THREE.Vector3) => { const s = root.position.clone(); v.mini.setLocomotion('walk'); return this.tween.run(Math.max(0.05, s.distanceTo(a) / (3 * speed)), (k) => root.position.lerpVectors(s, a, k), ease.linear).then(() => v.mini.setLocomotion('idle')); };
    await go(up ? 'low' : 'high');
    await this.faceToward(v.unit.id, side, speed); await step(up ? low : high);
    const foot = platform(), y0 = root.position.y, y1 = (up ? high : low).y;
    const moving = go(up ? 'high' : 'low');
    await this.tween.run(1.65, (k) => { root.position.y = p?.machine?.playing ? THREE.MathUtils.clamp(y0 + platform() - foot, Math.min(y0, y1), Math.max(y0, y1)) : y0 + (y1 - y0) * k; }, ease.linear);
    await moving;
    root.position.y = y1;
  }

  /** The lift goes up with whoever stands on it. False where the map has none modelled. */
  async hoist(ids: string[], seconds: number) {
    const raise = this.vault?.raise, up = ids.flatMap((id) => { const r = this.units.get(id)?.mini.root; return r ? [{ r, y: r.position.y }] : []; });
    if (!raise) return false;
    const eye = this.target.y;
    this.shadowHot = seconds + 0.5; this.onHoist?.();
    await this.tween.run(seconds, (k) => { const h = raise(k); this.target.y = eye + h; for (const o of up) o.r.position.y = o.y + h; }, (t) => t * t * (2 - t)); // it takes the weight, then runs
    return true;
  }

  /** Cells the encounter itself has set alight (encounter.ts: burn): flames on each, for as long as it burns. */
  ignite(trails: GameState['trails'] = []) {
    const lit = new Set(trails.filter((t) => t.by === FIRE).map((t) => `fire_${t.x}_${t.y}`));
    for (const id of [...this.props.keys()]) if (id.startsWith('fire_') && !lit.has(id)) this.removeProp(id);
    for (const id of lit) if (!this.props.has(id)) { const [, x, y] = id.split('_').map(Number); this.addProp('burning', x!, y!, 0, id); const r = this.props.get(id)!.root, k = (x! * 7 + y! * 13) % 11 / 11; r.position.x += (k - .5) * .34; r.position.z += ((k * 5) % 1 - .5) * .34; r.rotation.y += k * 6.3; r.scale.setScalar(.82 + (k * 3 % 1) * .4); /* a fire keeps to no squares */ }
  }
  private removeProp(id: string) {
    const p = this.props.get(id);
    if (!p) return;
    this.propCell.delete(p);
    p.dispose();
    p.root.removeFromParent();
    this.props.delete(id);
  }

  private syncTrap(o: MapObject) {
    let g = this.trapMeshes.get(o.id);
    if (!g) {
      g = new THREE.Group();
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.7), new THREE.MeshStandardMaterial({ color: 0x3a3634, metalness: 0.6, roughness: 0.5 }));
      plate.position.y = 0.015;
      plate.receiveShadow = true;
      g.add(plate);
      const spikeMat = new THREE.MeshStandardMaterial({ color: 0x8a8680, metalness: 0.8, roughness: 0.35 });
      for (let i = 0; i < 9; i++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 5), spikeMat);
        sp.position.set(((i % 3) - 1) * 0.2, 0.08, (Math.floor(i / 3) - 1) * 0.2);
        sp.castShadow = true;
        g.add(sp);
      }
      const warn = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.47, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: this.palette.hazard, transparent: true, opacity: 0.8, depthWrite: false }));
      warn.position.y = 0.035;
      g.add(warn);
      g.position.set(o.x + 0.5, this.cellY(o.x, o.y), o.y + 0.5);
      this.scene.add(g);
      this.trapMeshes.set(o.id, g);
    }
    g.children.slice(1, 10).forEach((c) => (c.position.y = o.state === 'armed' ? 0.08 : 0.0));
  }

  private kindOf(u: Unit): MiniatureKind {
    const kind = STAND_IN[u.defId] ?? u.defId;
    return (u.captain && beastOf(kind)?.captain ? `${kind}_captain` : kind) as MiniatureKind;
  }

  private syncUnits(s: GameState) {
    const seen = new Set<string>();
    for (const u of Object.values(s.units)) {
      if (u.dead && u.side === 'enemy') {
        const v = this.units.get(u.id);
        if (v && !v.mini.root.userData['deadSet']) { v.mini.root.userData['deadSet'] = true; v.mini.setDead(); v.bar.visible = false; v.aura.visible = false; }
        if (v) { v.unit = u; seen.add(u.id); }
        continue;
      }
      seen.add(u.id);
      let v = this.units.get(u.id);
      if (!v) v = this.createUnitView(u);
      if (!v.moving) {
        // a large monster (§15) stands in the middle of the cells it covers, on a plinth as big as they are
        const tx = (u.tail?.x ?? 0) / 2, ty = (u.tail?.y ?? 0) / 2;
        const at = u.hidden ?? u; // a vanished hero waits where its token lies
        v.mini.root.position.set(at.x + 0.5 + tx, this.cellY(at.x, at.y, at.z), at.y + 0.5 + ty);
        const plinth = v.mini.root.userData['plinth'] as THREE.Mesh | undefined;
        if (plinth) { plinth.position.set(u.x + 0.5 + tx, 0.012 + this.cellY(u.x, u.y, u.z), u.y + 0.5 + ty); plinth.scale.set(Math.abs(u.tail?.x ?? 0) + 0.86, 1, Math.abs(u.tail?.y ?? 0) + 0.86); plinth.visible = !u.dead; }
        v.mini.root.rotation.y = lying(v.mini.kind, u, v.mini.root.rotation.y);
      }
      v.mini.setDowned(u.downed);
      v.mini.setStatuses?.(u.statuses.map((x) => x.id));
      v.mini.setTemper?.(u.temper?.is ?? 'guard');
      if (u.side === 'hero') { v.mini.setLoadout?.(u); this.syncToken(v, u); }
      v.unit = u;
      this.updateBar(v);
      this.updateAura(v);
    }
    for (const [id, v] of this.units) if (!seen.has(id)) { this.lanterns.get(id)?.dispose(); this.lanterns.delete(id); v.mini.dispose(); v.bar.removeFromParent(); v.aura.removeFromParent(); v.token?.removeFromParent(); (v.mini.root.userData['plinth'] as THREE.Object3D | undefined)?.removeFromParent(); this.units.delete(id); }
    this.refreshRings();
    this.woodland?.raid(s.clock?.progress ?? 0);
    const looting = raidersInside(s);
    for (const v of this.units.values()) v.mini.setMood?.(looting.includes(v.unit) ? 'loot' : null);
    const carrier = Object.values(s.units).find((u) => u.inventory.includes('ward_token'));
    const lead = carrier && this.units.get(carrier.id)?.mini.root;
    if (lead && !this.escort) { this.escort = new Escort(arriving(loadAcolyte(this.renderer).catch(() => still(staticFigure('acolyte')))), { walk: WALK_SPEED, run: RUN_SPEED }, this.landAt); this.scene.add(this.escort.actor.root);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.235, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf2dfa6, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -1600 }));
      ring.position.y = 0.014; this.escort.actor.root.add(ring); // no cell of their own, but the eye has to find them
    }
    this.escort?.follow(lead ?? null);
    for (const u of Object.values(s.units)) {
      if (!u.tokens) continue;
      const with_ = u.tokens.length && !u.hidden ? this.units.get(u.id)?.mini.root ?? null : null;
      if (with_ && !this.hooded.has(u.id)) { const e = new Escort(this.hood(), HABIT_GAIT, this.landAt); this.hooded.set(u.id, e); this.scene.add(e.actor.root); }
      this.hooded.get(u.id)?.follow(with_);
    }
  }

  /** The counter a vanished hero leaves on its cell. */
  private syncToken(v: UnitView, u: Unit) {
    if (!u.hidden || u.falling) { v.token?.removeFromParent(); return; }
    if (!v.token) {
      const color = isHeroId(u.defId) ? LOOKS[u.defId].color : 0xc9a45c, metal = { color, metalness: 0.5, roughness: 0.4, emissive: 0x2a1d08 }, face = tokenFace(), rim = new THREE.MeshStandardMaterial(metal);
      v.token = new THREE.Mesh(TOKEN_GEO, [rim, new THREE.MeshStandardMaterial({ ...metal, map: face, bumpMap: face, bumpScale: 3 }), rim]);
      v.token.castShadow = true;
    }
    v.token.position.copy(this.cellWorld(u.hidden, 0.04));
    if (!v.token.parent) this.scene.add(v.token);
  }

  /** What a hero's own clip brings about: dust and sound under the feet, a ribbon behind the weapon. */
  private onFigure(v: UnitView, e: FigureEvent) {
    if (e.type === 'step') {
      this.opts.onFootfall?.(v.unit.id);
      if (e.heavy) this.fx.puff(v.mini.root.position.clone());
    } else if (!this.opts.reducedMotion) this.fx.trail(e.edge, e.seconds, 0xffe6c0);
  }

  private createUnitView(u: Unit): UnitView {
    const standIn = PROP_STAND_IN[u.defId];
    const mini = isPlant(u.defId) ? plantFigure(u.defId, { quality: this.opts.quality, seed: u.x * 7 + u.y }) : u.defId === 'ember_crow' ? crowFigure({ seed: u.x * 5 + u.y }) : standIn ? propFigure(u.defId, standIn.prop, { quality: this.opts.quality, height: standIn.height, rotation: standIn.rotation }) : createMiniature(this.kindOf(u), { quality: this.opts.quality, file: u.defId === 'ash_hound' ? 'ash_hound' : u.captain && u.defId === 'barghest' ? 'barghest-captain' : undefined });
    mini.root.position.set(u.x + 0.5 + (u.tail?.x ?? 0) / 2, this.cellY(u.x, u.y, u.z), u.y + 0.5 + (u.tail?.y ?? 0) / 2);
    if (u.tail) {
      // flat burgundy slab under all its cells; lives in the scene so the figure's own turning does not swing it
      const plinth = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x722634, transparent: true, opacity: 0.45, depthWrite: false }));
      mini.root.userData['plinth'] = plinth;
      this.scene.add(plinth);
    }
    mini.root.rotation.y = u.side === 'hero' ? 0.6 + (u.x % 3 - 1) * 0.28 : 0;
    mini.root.userData['unitId'] = u.id;
    mini.root.traverse((o) => (o.userData['unitId'] = u.id));
    if (u.side === 'enemy') {
      // Danger burgundy #722634 band just outside the plinth: dark figures on dark stone still read as foes from the map view.
      const r = baseRadius(mini.kind);
      // shared per radius and never disposed: a handful of tiny buffers for the whole session
      const geo = FOE_RINGS.get(r) ?? FOE_RINGS.set(r, new THREE.RingGeometry(r, r * 1.15, 40).rotateX(-Math.PI / 2)).get(r)!;
      const foe = new THREE.Mesh(geo, FOE_MAT);
      foe.position.y = 0.03;
      const ghost = new THREE.Mesh(geo, FOE_THROUGH); ghost.renderOrder = 1; foe.add(ghost);
      mini.root.userData['foe'] = foe;
      mini.root.add(foe);
      if (u.captain) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(r * 1.2, r * 1.3, 40).rotateX(-Math.PI / 2), CAPTAIN_MAT);
        ring.position.y = 0.016;
        const sparks = Array.from({ length: 7 }, (_, i) => { const a = i / 7 * Math.PI * 2; return [Math.cos(a) * r * 1.25, 0.05 + (i % 3) * 0.04, Math.sin(a) * r * 1.25]; }).flat();
        const embers = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sparks, 3)), EMBER_MAT);
        const mark = new THREE.Group().add(ring, embers);
        mini.root.userData['captain'] = mark;
        mini.root.add(mark);
      }
    }
    if (this.gorge || this.woodland) mini.root.traverse((o) => { // rings lie flat, the bridge is arched and the land uneven: they win over what is just under them
      const x = o as THREE.Mesh;
      if (x.geometry?.type === 'RingGeometry') Object.assign(x.material as THREE.Material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -1600 });
    });
    mini.root.userData['rim'] = u.side === 'enemy' ? 'foe' : 'hero';
    const last = () => mini.root.traverse((o) => { if (o instanceof THREE.Mesh && !o.renderOrder && !(o.material as THREE.Material).transparent) o.renderOrder = 2; });
    last(); void (mini.root.userData['characterReady'] as Promise<unknown> | undefined)?.then(last);
    this.scene.add(mini.root);
    const bar = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    bar.renderOrder = 15;
    bar.scale.set(0.8, 0.16, 1);
    this.scene.add(bar);
    // what holds or hurts them glows at their feet: over the body it would hide the figure
    const aura = new THREE.Mesh(skirt, new THREE.MeshBasicMaterial({ color: 0x9fc8ff, vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    aura.visible = false;
    this.scene.add(aura);
    const v: UnitView = { mini, bar, barKey: '', unit: u, moving: false, aura };
    mini.onEvent = (e) => this.onFigure(v, e);
    // Encounter reinforcements can render before the next full unit sync.
    this.updateBar(v);
    if (u.dead) { mini.root.userData['deadSet'] = true; mini.setDead(); bar.visible = false; }
    const env = this.env;
    if (env?.figureLight != null || env?.lanterns || u.defId === 'ash_hound' || (this.woodland && u.defId === 'barghest')) mini.onSettle = () => { // the real model has replaced its stand-in
      if (u.defId === 'ash_hound' && mini.creature) { asHound(mini.creature); mini.height = 1.05; }
      if (u.defId === 'barghest' && !u.captain && mini.creature) skylit(mini.creature); // the captain's pale mane needs no help
      if (u.defId === 'morvane' && u.tail && mini.creature) { mini.creature.root.scale.multiplyScalar(1.5); mini.height *= 1.5; } // the tree has grown through her
      if (!env) return;
      const k = env.figureLight, seen = new Set<THREE.Material>();
      if (k != null) mini.root.traverse((o) => { // painted bright for the crypt; at night the lanterns do that work
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (!m?.emissiveMap || m.emissiveMap !== m.map || seen.has(m)) return;
        seen.add(m); m.emissiveIntensity = k; m.color.multiplyScalar(0.62);
      });
      if (!env.lanterns || u.side !== 'hero' || this.disposed || this.units.get(u.id) !== v) return;
      const l = beltLantern(mini.root, this.lanterns.size * 2.3);
      if (l) { this.lanterns.get(u.id)?.dispose(); this.lanterns.set(u.id, l); this.scene.add(l.root); }
    };
    this.units.set(u.id, v);
    return v;
  }

  private updateBar(v: UnitView) {
    const u = v.unit;
    const key = `${u.hp}/${u.maxHp}/${u.statuses.map((s) => s.id).join(',')}/${u.downed}/${u.tokens}`;
    if (key === v.barKey) return;
    v.barKey = key;
    const c = document.createElement('canvas');
    c.width = 160; c.height = 32;
    const g = c.getContext('2d')!;
    g.fillStyle = 'rgba(10,8,8,0.78)';
    g.beginPath(); g.roundRect(2, 4, 156, 18, 5); g.fill();
    const pct = Math.max(0, u.hp / u.maxHp);
    g.fillStyle = u.side === 'hero' ? '#4f9a62' : u.side === 'npc' ? '#c9a23a' : '#a83232';
    if (u.side === 'hero' && pct < 0.35) g.fillStyle = '#c9893a';
    g.beginPath(); g.roundRect(5, 7, 150 * pct, 12, 3); g.fill();
    g.strokeStyle = '#c9a45c';
    g.lineWidth = 1.5;
    g.beginPath(); g.roundRect(2, 4, 156, 18, 5); g.stroke();
    g.font = '700 13px "Alegreya Sans", sans-serif';
    g.fillStyle = '#f2e8d4';
    g.textAlign = 'center';
    g.fillText(u.downed ? 'INCONSCIENTE' : `${u.hp}/${u.maxHp}`, 80, 18);
    const colors: Record<string, string> = { burning: '#ff7a2a', immobilized: '#9fdcff', poisoned: '#8fd060', stunned: '#e6d36a', shielded: '#9fc8ff', blessed: '#ffe2a0', weakened: '#9a7aa8', taunting: '#c9a45c' };
    u.statuses.forEach((s, i) => { g.fillStyle = colors[s.id] ?? '#fff'; g.beginPath(); g.arc(10 + i * 11, 28, 4, 0, Math.PI * 2); g.fill(); });
    const hoods = { red: '#d8604f', blue: '#6c9be0', green: '#6fce7a', white: '#fbf6ea' };
    u.tokens?.forEach((k, i) => { g.fillStyle = hoods[k]; g.beginPath(); g.arc(150 - i * 11, 27, 4, 0, Math.PI * 2); g.fill(); });
    const old = v.bar.material.map;
    v.bar.material.map = new THREE.CanvasTexture(c);
    v.bar.material.map.colorSpace = THREE.SRGBColorSpace;
    v.bar.material.needsUpdate = true;
    old?.dispose();
  }

  private updateAura(v: UnitView) {
    const st = v.unit.statuses.map((s) => s.id);
    // the Ember's carrier glows first, so everyone sees who holds it (MISIONES INT-A)
    const color = v.unit.inventory.includes('vault_ember') ? 0xffa040 : st.includes('shielded') ? 0x9fc8ff : st.includes('immobilized') ? 0xbfe6ff : st.includes('burning') ? 0xff7a2a : st.includes('blessed') ? 0xffe2a0 : st.includes('poisoned') ? 0x8fd060 : null;
    v.aura.visible = color !== null && !v.unit.dead;
    if (color !== null) (v.aura.material as THREE.MeshBasicMaterial).color.setHex(color);
    const g = v.mini.ring.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    const r = g.boundingSphere!.radius * v.mini.ring.scale.x * .96; v.aura.scale.set(r, 1, r);
  }

  private syncLava(s: GameState) {
    const m = this.map, cells: Cell[] = [], vault = m.def.environment?.look === 'vault';
    for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (kindAt(s, m, x, y) === 'lava' && !(this.vault?.sculpted && m.terrainAt(x, y).kind === 'lava')) cells.push({ x, y });
    if (!cells.length && !this.lavaMesh) return;
    if (!this.lavaMesh) {
      const tex = vault ? null : makeLavaTexture();
      const mat = tex ? new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.7 }) : lavaSheet(true);
      const side = vault ? 1.9 : 1; // under a vault it runs on to the walls, half a cell further; where sheets overlap they paint the same
      this.lavaMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(side, side).rotateX(-Math.PI / 2), mat, m.width * m.height);
      this.lavaMesh.frustumCulled = false;
      this.lavaMesh.renderOrder = 2;
      this.scene.add(this.lavaMesh);
    }
    const mtx = new THREE.Matrix4();
    cells.forEach((c, i) => this.lavaMesh!.setMatrixAt(i, mtx.makeTranslation(c.x + 0.5, m.groundY(c.x, c.y) + (vault ? 0.1 : 0.015), c.y + 0.5)));
    this.lavaMesh.count = cells.length;
    this.lavaMesh.instanceMatrix.needsUpdate = true;
  }

  /** Pits (§14, the Pit of Vows of II-2b): a dark hole over each cell. shortcut: flat stand-in, until the kit has a pit piece. */
  private syncPits(s: GameState) {
    const m = this.map, cells: Cell[] = [];
    for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (kindAt(s, m, x, y) === 'pit') cells.push({ x, y });
    const hearts = m.def.mission?.hearts;
    if (hearts) { const alive = Object.values(s.units).filter((u) => !u.dead); this.gorge?.sap?.(alive.filter((u) => u.defId === hearts.defId), alive.some((u) => u.defId === hearts.herald)); }
    if (this.gorge) { this.gorge.nests(Object.values(s.units).filter((u) => !u.dead && kindAt(s, m, u.x, u.y) === 'pit')); return; }
    if (!cells.length && !this.pitMesh) return;
    if (!this.pitMesh) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x040306 });
      this.pitMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2), mat, m.width * m.height);
      this.pitMesh.frustumCulled = false;
      this.scene.add(this.pitMesh);
    }
    const mtx = new THREE.Matrix4();
    const shown = cells.slice(0, this.pitMesh.instanceMatrix.count); // sized for the first map that had pits
    shown.forEach((c, i) => this.pitMesh!.setMatrixAt(i, mtx.makeTranslation(c.x + 0.5, 0.012, c.y + 0.5)));
    this.pitMesh.count = shown.length;
    this.pitMesh.instanceMatrix.needsUpdate = true;
  }

  private syncTelegraphs(telegraphs: Telegraph[], marks: Mark[] = []) {
    // a mark wears out square by square, so what is left of it is part of its name
    const ts = [...telegraphs.map((t) => ({ id: t.id, cells: t.cells, look: 'hazard' as OverlayKind, map: null as THREE.Texture | null, blood: false })), ...marks.map((m) => ({ id: `${m.id}:${m.cells.map((c) => `${c.x},${c.y}`).join(' ')}`, cells: m.cells, look: MARK_LOOK[m.kind], map: markTexture(MARK_LOOK[m.kind]), blood: m.kind === 'blood' }))];
    const ids = new Set(ts.map((t) => t.id));
    for (const [id, m] of this.telegraphMeshes) if (!ids.has(id)) { m.removeFromParent(); m.dispose(); this.telegraphMeshes.delete(id); }
    for (const t of ts) {
      if (this.telegraphMeshes.has(t.id)) continue;
      if (t.blood) { const im = bloodStains(t.cells, (c, m) => this.lay(c, m, 0.018 + this.proud)); this.scene.add(im); this.telegraphMeshes.set(t.id, im); continue; }
      const geo = new THREE.PlaneGeometry(0.96, 0.96).rotateX(-Math.PI / 2);
      const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: t.map ?? makeTileTexture(), color: this.palette[t.look], transparent: true, opacity: 0.9, depthWrite: false, blending: t.map ? THREE.NormalBlending : THREE.AdditiveBlending }), t.cells.length);
      im.userData['calm'] = t.look === 'target' || t.look === 'magic'; // only what strikes pulses
      const mtx = new THREE.Matrix4();
      t.cells.forEach((c, i) => im.setMatrixAt(i, mtx.makeTranslation(c.x + 0.5, this.cellY(c.x, c.y, c.z) + 0.02 + this.proud, c.y + 0.5)));
      im.renderOrder = 4;
      im.frustumCulled = false;
      this.scene.add(im);
      this.telegraphMeshes.set(t.id, im);
    }
  }

  /** Flat on its cell, or along the edges of the treads where the cell is a flight. */
  private lay(c: Cell, m: THREE.Matrix4, off: number) {
    const stair = this.vault && !c.z ? this.terrain?.shape.profile(c.x, c.y) : null, rise = stair ? (stair.hi - stair.lo) / 2 : 0;
    return m.makeShear((stair?.dx ?? 0) * rise, 0, 0, 0, 0, (stair?.dy ?? 0) * rise).setPosition(c.x + 0.5, stair ? (stair.lo + stair.hi) / 4 + 0.25 * rise + 0.06 : this.cellY(c.x, c.y, c.z) + off, c.y + 0.5);
  }

  /** What a spell leaves on the ground appears as it lands, and what it spends goes with it. */
  layZones(s: GameState) { this.syncZones(s); }

  /** Lasting marks of the specializations: the ground they cover in their colour, and the emblem of their card in the middle. */
  private syncZones(s: GameState) {
    const cells = new Map((s.zones ?? []).map((z) => [z, zoneCells(s, this.map, z)]));
    const key = (z: Zone) => `${z.id}/${cells.get(z)!.map((c) => `${c.x},${c.y},${c.z ?? 0}`).join(' ')}`; // the ones that walk are drawn again
    const wanted = new Set([...cells.keys()].map(key));
    for (const [id, g] of this.zoneMeshes) if (!wanted.has(id)) { disposeZone(g); this.zoneMeshes.delete(id); }
    for (const [z, area] of cells) {
      if (this.zoneMeshes.has(key(z)) || !area.length) continue;
      const g = new THREE.Group(), color = ZONES[z.kind].color, at = zoneAt(s, z), mtx = new THREE.Matrix4();
      const flat = (map: THREE.Texture, opacity: number, size: number) => new THREE.InstancedMesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, depthWrite: false }), size < .9 ? 1 : area.length);
      const ground = flat(makeTileTexture(), area.length > 9 ? .3 : area.length > 1 ? .42 : .8, .96), // so many frames together would be all there is to see
         mark = flat(emblemTexture(z.kind), .95, .78);
      area.forEach((c, i) => ground.setMatrixAt(i, mtx.makeTranslation(c.x + .5, this.cellY(c.x, c.y, c.z) + .024, c.y + .5)));
      mark.setMatrixAt(0, mtx.makeTranslation(at.x + .5, this.cellY(at.x, at.y, at.z) + .03, at.y + .5));
      for (const m of [ground, mark]) { m.renderOrder = 4; m.frustumCulled = false; g.add(m); }
      this.scene.add(g);
      this.zoneMeshes.set(key(z), g);
    }
  }

  // ================================================================== overlays & selection
  private overlaid: { cell: Cell; kind: OverlayKind }[] = [];
  private overlaidOn: FloorView = 'auto';
  private readonly apart = new THREE.Matrix4().makeScale(0.86, 1, 0.86);
  setOverlay(cells: { cell: Cell; kind: OverlayKind }[]) {
    const mtx = new THREE.Matrix4();
    const col = new THREE.Color();
    this.overlaid = cells;
    // a castle floor picked by hand leaves out what is marked on the floors taken off it
    if (this.fortress && this.floorView !== 'auto') cells = cells.filter(({ cell: c }) => !this.fortress!.hides(c.x, c.y, this.cellY(c.x, c.y, c.z) + 0.2));
    cells = cells.slice(0, this.map.width * this.map.height);
    cells.forEach((o, i) => {
      const l = this.markY(o.cell);
      const slope = this.terrain?.shape.ropeDeck.get(o.cell.y * this.map.width + o.cell.x);
      const stair = this.vault && !o.cell.z ? this.terrain?.shape.profile(o.cell.x, o.cell.y) : null, rise = stair ? (stair.hi - stair.lo) / 2 : 0; // on a flight it lies just over the edges of the treads, so that none breaks its lines
      mtx.makeShear(slope?.dx ?? (stair?.dx ?? 0) * rise, 0, 0, 0, 0, slope?.dz ?? (stair?.dy ?? 0) * rise);
      if (stair) mtx.multiply(this.apart); // on the slope two borders side by side would run into one bright band
      this.overlay.setMatrixAt(i, mtx.setPosition(o.cell.x + 0.5, stair ? (stair.lo + stair.hi) / 4 + 0.25 * rise + 0.06 : l + 0.014 + this.proud, o.cell.y + 0.5));
      this.overlay.setColorAt(i, col.setHex(this.palette[o.kind]).multiplyScalar(stair ? 0.75 : 1)); // the treads must still read under it
    });
    this.overlay.count = cells.length;
    this.woodland?.open(cells.map((o) => o.cell));
    this.overlay.instanceMatrix.needsUpdate = true;
    if (this.overlay.instanceColor) this.overlay.instanceColor.needsUpdate = true;
  }

  setPath(path: Cell[] | null) {
    const mtx = new THREE.Matrix4();
    let n = 0;
    if (path) {
      for (let i = 1; i < path.length && n < 60; i++) {
        const a = path[i - 1]!, b = path[i]!;
        for (const k of [0.5, 1]) {
          const x = a.x + (b.x - a.x) * k + 0.5, y = a.y + (b.y - a.y) * k + 0.5;
          const l = Math.max(this.cellY(a.x, a.y, a.z), this.cellY(b.x, b.y, b.z));
          this.pathDots.setMatrixAt(n++, mtx.makeScale(k === 1 ? 1.4 : 0.8, 1, k === 1 ? 1.4 : 0.8).setPosition(x, l + 0.02 + this.proud, y));
        }
      }
    }
    this.pathDots.count = n;
    this.pathDots.instanceMatrix.needsUpdate = true;
  }

  setSelected(id: string | null) { this.selectedId = id; this.refreshRings(); }

  /** The floor on view. */
  get shownFloor(): Floor { return this.viewLevel; }
  /** Shows a floor of the map, or 'auto': the selected figure's. A floor the map lacks shows the ground. `at`: the cell the camera
   *  goes to on the way, such as where a figure was just put. */
  setFloorView(f: FloorView, at?: { x: number; y: number; z?: number }) {
    this.floorView = f !== 'auto' && !this.map.floors().includes(f) ? 0 : f;
    this.floorFocus = at ? new THREE.Vector3(at.x + 0.5, this.cellY(at.x, at.y, at.z ?? 0), at.y + 0.5) : null;
    this.showFloor(this.wantedFloor(), true);
    this.floorFocus = null;
  }
  private floorFocus: THREE.Vector3 | null = null;
  /** Key V: the next floor down, round to the top. */
  cycleFloor() {
    const fl = this.map.floors();
    if (fl.length > 1) this.setFloorView(fl[(fl.indexOf(this.viewLevel) + 1) % fl.length]!);
  }
  private wantedFloor(): Floor {
    if (this.floorView !== 'auto') return this.floorView;
    const u = this.selectedId ? this.units.get(this.selectedId)?.unit : undefined;
    if (u && this.map.def.storeyLevel != null) {
      if (u.z) return 1;
      // Reveal the upper landing while it can be reached from this stair.
      if (this.map.char(u.x, u.y) === 's') {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const x = u.x + dx, y = u.y + dy;
          if (this.map.hasDeck(x, y) && this.map.canClimb(u.x, u.y, x, y, 0, 1)) return 1;
        }
      }
    }
    if (u && this.fortress) return this.map.floorOf(u.x, u.y, u.z);
    return u && this.map.underground(u.x, u.y, u.z) ? -1 : 0;
  }
  /** -1 cuts the rock over the lower floor away and tilts the camera to look in; 0 picked by hand hides the decks to show what lies
   *  under them; 1 picked by hand dims the ground so the decks stand out. */
  private showFloor(f: Floor, force = false) {
    if (f === this.viewLevel && !force) return;
    if (this.terrain?.deck) {
      this.terrain.deck.visible = this.map.def.storeyLevel != null ? f === 1 : this.floorView !== 0 && !(this.fortress && f < 0);
      if (this.vault) this.vault.decks.visible = this.terrain.deck.visible;
      this.matricesDirty = true;
    }
    const was = this.viewLevel;
    this.viewLevel = f;
    if (this.terrain?.roof) this.terrain.roof.material = f < 0 ? [this.cutRoof, this.cutRoof] : this.roofMats!;
    // the gorge's mist lies at the height of the castle's caves: it stays out of them
    // and so does the sky: an underground pool must not mirror it
    if (this.fortress) { heightFog.density.value = f < 0 ? 0 : this.env?.heightFog?.density ?? 0; this.scene.environmentIntensity = f < 0 ? 0.08 : 0.18; }
    const plants = this.env?.look ? this.terrain?.group.getObjectByName('vegetation') : undefined, shore = plants && this.terrain?.group.getObjectByName('water-dressing');
    if (shore) shore.visible = f >= 0;
    for (const a of this.ambient) if (a.object.name === 'sun-shafts') a.object.visible = f >= 0;
    if (plants) { plants.visible = f >= 0; this.surroundings?.group.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.visible = f >= 0; }); this.shadowHot = 0.2; } // the hill above the rooms is mist: nothing stands on it
    this.terrain?.fadeFalls(f < 0 ? (this.fortress ? 0.06 : 0.15) : 1); // the curtains hang over the lower floor too
    this.tintTerrain();
    if (f !== was) this.opts.onFloor?.(f);
    if (!this.cave || (f < 0) === (was < 0)) return;
    // going down the camera flies to the lower floor and sinks to it; coming back up it returns to where it looked from
    const from = this.pitch, to = f < 0 ? Math.max(from, 1.12) : this.pitchAbove ?? from;
    const t0 = this.target.clone(), t1 = this.floorFocus ?? (f < 0 ? this.lowerFloorCentre() : this.targetAbove);
    const d0 = this.dist, d1 = f < 0 ? Math.min(d0, this.map.def.roofKit === 'masonry' ? 14 : 10) : this.distAbove ?? d0; // close in: down at the floor, not hovering over the rock
    this.pitchAbove = f < 0 ? from : null;
    this.targetAbove = f < 0 && t1 ? t0 : null;
    this.distAbove = f < 0 ? d0 : null;
    // a vault under the hill keeps its own light: little of the day comes in, cold, and the torches carry the rooms
    const vault = this.map.def.roofKit === 'masonry', deep = this.env?.look === 'twilight', cold = new THREE.Color(deep ? 0x3f9fb4 : 0x7f9cc4);
    const dim = (k: number) => { if (deep) heightFog.under.value = f < 0 ? k : 1 - k; if (vault) for (const l of this.daylight) {
      const down = f < 0 ? k : 1 - k;
      l.light.intensity = l.open * (1 + (l.below * (deep ? 0.42 : 1) - 1) * down);
      l.light.color.copy(l.colour).lerp(cold, (deep ? 0.85 : 0.55) * down);
    } };
    const step = (k: number) => { dim(k); this.pitch = from + (to - from) * k; this.dist = d0 + (d1 - d0) * k; if (t1) this.target.lerpVectors(t0, t1, k); };
    if (this.opts.reducedMotion) step(1);
    else void this.tween.run(0.8, step, ease.inOutCubic);
  }
  /** Cells within two (six under a castle's crags) of the lower floor: the trees there fold away while it is on view. */
  private lowerSurrounds(): Uint8Array {
    if (this.nearLower) return this.nearLower;
    const m = this.map, near = new Uint8Array(m.width * m.height), r = this.fortress ? 6 : 2;
    for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) {
      if (!m.hasRoof(x, y)) continue;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (m.inBounds(x + dx, y + dy)) near[(y + dy) * m.width + x + dx] = 1;
    }
    return (this.nearLower = near);
  }
  /** Where the camera goes down to: the selected figure if it stands on the lower floor, else the middle of the lower floor nearest
   *  the view, at its floor; null when the view is already over it. */
  private lowerFloorCentre(): THREE.Vector3 | null {
    const m = this.map, W = m.width, at = (x: number, y: number) => y * W + x;
    const u = this.selectedId ? this.units.get(this.selectedId)?.unit : undefined;
    if (u && m.floorOf(u.x, u.y, u.z) < 0) return new THREE.Vector3(u.x + 0.5, this.cellY(u.x, u.y, 0), u.y + 0.5);
    const tx = Math.floor(this.target.x), ty = Math.floor(this.target.z);
    if (m.hasRoof(tx, ty)) return null;
    let seed = -1, best = Infinity;
    for (let y = 0; y < m.height; y++) for (let x = 0; x < W; x++) {
      const d = (x - tx) ** 2 + (y - ty) ** 2;
      if (m.hasRoof(x, y) && d < best) { best = d; seed = at(x, y); }
    }
    if (seed < 0) return null;
    const seen = new Set([seed]), queue = [seed];
    for (const i of queue) {
      const x = i % W, y = (i - x) / W;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const)
        if (m.hasRoof(nx, ny) && !seen.has(at(nx, ny))) { seen.add(at(nx, ny)); queue.push(at(nx, ny)); }
    }
    const cx = queue.reduce((a, i) => a + (i % W), 0) / queue.length, cy = queue.reduce((a, i) => a + Math.floor(i / W), 0) / queue.length;
    const near = queue.reduce((a, i) => ((i % W) - cx) ** 2 + (Math.floor(i / W) - cy) ** 2 < ((a % W) - cx) ** 2 + (Math.floor(a / W) - cy) ** 2 ? i : a);
    return new THREE.Vector3(cx + 0.5, this.cellY(near % W, Math.floor(near / W), 0), cy + 0.5);
  }
  /** Fog of war on the terrain; the floors not on view dim like layers laid over it. */
  private tintTerrain() {
    if (!this.terrain || !this.seenTint) return;
    const lower = this.viewLevel < 0, upper = this.fortress ? this.floorView !== 'auto' && this.viewLevel > 0 : this.viewLevel === 1 && (this.floorView === 1 || this.map.def.storeyLevel != null);
    this.vault?.setSeen(this.seenTint);
    const tint = (t: Float32Array) => (this.ruins ? this.ruins.setSeen(t) : this.terrain!.setTint(t)); // a ruin's board dims in the light itself, everything on it alike
    if (!lower && !upper) { tint(this.seenTint); return; }
    const W = this.map.width, t = (this.layerTint ??= new Float32Array(this.seenTint.length));
    for (let i = 0; i < t.length; i++) t[i] = this.seenTint[i]! * (upper ? 0.55 : this.map.hasRoof(i % W, Math.floor(i / W)) ? 1 : 0.45);
    tint(t);
  }
  private layerTint: Float32Array | null = null;
  /** A figure the floor on view leaves out: on the rock cut away over the lower floor, on a hidden deck, or under a deck on view. */
  private levelHidden(u: Unit): boolean {
    if (u.falling || (u.hidden && !u.downed)) return true; // one that lies unconscious off the board (undying.ts of the rules) is seen where it lies
    if (this.viewLevel < 0) return !!u.z && this.map.hasRoof(u.x, u.y);
    if (this.fortress) return this.floorView !== 'auto' && this.fortress.hides(u.x, u.y, this.cellY(u.x, u.y, u.z) + 0.2);
    if (this.floorView === 0 || this.terrain?.deck?.visible === false) return this.map.floorOf(u.x, u.y, u.z) === 1;
    if (this.floorView === 1 || (this.viewLevel === 1 && this.map.def.storeyLevel != null))
      return !u.z && (this.map.hasDeck(u.x, u.y) || this.map.storeySolid(u.x, u.y));
    return false;
  }

  private highlights = new Map<string, number>();
  setUnitHighlights(h: Map<string, number>) { this.highlights = h; this.refreshRings(); }

  private refreshRings() {
    for (const [id, v] of this.units) {
      v.mini.setSelected(id === this.selectedId, 0xffc860);
      v.mini.setHighlight(id === this.selectedId ? 0xffc860 : this.highlights.get(id) ?? null);
    }
  }

  setGridVisible(v: boolean) { this.grid.visible = v && !this.ownGrid; (this.woodland ?? this.gorge)?.setGrid(v); }
  setDressing(visible: boolean) {
    for (const p of this.props.values()) p.root.visible = visible && !p.root.userData['hidden'];
    this.staticKit.visible = visible;
    for (const piece of this.art.pieces) piece.mesh.visible = visible && piece.mesh.visible;
  }
  setCutaway(v: boolean) { this.opts.cutaway = v; this.updateCutaway(false); }

  // ================================================================== animation API (presenter)
  hasUnit(id: string) { return this.units.has(id); }
  /** Launch from the animated palm at the release frame. Stowed pieces return after the flight. */
  releaseItem(id: string, itemId: string) {
    const root = this.units.get(id)?.mini.root;
    const item = root?.getObjectByName('WeaponR')?.getObjectByName('gear:'+itemId) ?? root?.getObjectByName('gear:'+itemId); // of a pair, the one that is thrown
    const hand = root?.getObjectByName('HandR');
    const position = hand?.getWorldPosition(new THREE.Vector3()) ?? this.unitWorld(id,.62);
    const model = item?.clone();
    if (item) item.visible = false;
    return { position, model, restore: () => { if (item) item.visible = true; } };
  }
  miniature(id: string) { return this.units.get(id)?.mini; }
  /** The figure as it stands at this instant (or as it goes on moving, if `live`), for a spell to cut a shadow or a skin out of it. */
  shape(id: string, live = false): Shape | null {
    const v = this.units.get(id), parts: THREE.Mesh[] = [];
    if (!v) return null;
    const root = v.mini.root; root.updateMatrixWorld(true);
    root.traverse((o) => { const m = o as THREE.InstancedMesh; if (!m.isMesh || m.isInstancedMesh || !m.castShadow || m === v.mini.ring) return; for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) if (!p.visible) return; parts.push(imprint(m, live)); });
    return parts.length ? { parts, at: root.position.clone(), h: v.mini.height } : null;
  }
  unitWorld(id: string, yOffset = 0.6): THREE.Vector3 {
    const v = this.units.get(id);
    if (!v) return new THREE.Vector3();
    return v.mini.root.position.clone().add(new THREE.Vector3(0, v.mini.height * yOffset, 0));
  }
  /** Where a shot leaves; `tip` when it leaves the head of the weapon (spells) and not the hand (arrows, knives). */
  muzzleWorld(id: string, tip = false, source?: [bone: string, x?: number, y?: number, z?: number]): THREE.Vector3 {
    const v = this.units.get(id);
    if (!v) return new THREE.Vector3();
    v.mini.root.updateMatrixWorld(true);
    const bone = source && v.mini.root.getObjectByName(source[0]);
    if (bone) return bone.localToWorld(new THREE.Vector3(source[1] ?? 0, source[2] ?? 0, source[3] ?? 0));
    const root=v.mini.root;
    if (v.unit.side!=='hero') return v.mini.muzzle.getWorldPosition(new THREE.Vector3());
    const at=new THREE.Vector3();
    if (tip && v.mini.figure?.gear.edge(new THREE.Vector3(),at)) return at;
    const weapon=v.unit.equipment.weapon;
    const held=weapon ? root.getObjectByName('gear:'+weapon) : root.getObjectByName('WeaponR');
    return (held ?? v.mini.muzzle).getWorldPosition(new THREE.Vector3());
  }
  cellWorld(c: Cell, y = 0.05): THREE.Vector3 { return new THREE.Vector3(c.x + 0.5, this.cellY(c.x, c.y, c.z) + y, c.y + 0.5); }

  /** Creates the unit view if the snapshot shown so far did not contain it. */
  ensureUnit(u: Unit) { if (!this.units.has(u.id)) this.createUnitView(u); }

  faceToward(id: string, c: Cell, speed = 1): Promise<void> {
    const v = this.units.get(id);
    if (!v) return Promise.resolve();
    const p = v.mini.root.position;
    const dx = c.x + 0.5 - p.x, dz = c.y + 0.5 - p.z;
    if (Math.abs(dx) + Math.abs(dz) < 0.01) return Promise.resolve();
    const target = v.moving ? Math.atan2(dx, dz) : lying(v.mini.kind, v.unit, Math.atan2(dx, dz));
    const from = v.mini.root.rotation.y;
    let delta = ((target - from + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    if (Math.abs(delta) < 0.05) return Promise.resolve();
    return this.tween.run(0.18 / speed, (k) => (v.mini.root.rotation.y = from + delta * k), ease.outCubic);
  }

  async moveUnit(id: string, path: Cell[], mode: 'walk' | 'teleport' | 'leap' | 'knockback' | 'fall' | 'fly' | 'swept', speed = 1, onStep?: () => void): Promise<void> {
    const v = this.units.get(id);
    if (!v || path.length === 0) return;
    const lift = mode === 'walk' && this.map.def.lifts ? path.findIndex((c, i) => i > 0 && this.map.liftBetween(path[i - 1]!, c)) : -1;
    if (lift > 0) {
      if (lift > 1) await this.moveUnit(id, path.slice(0, lift), mode, speed, onStep);
      v.moving = true;
      await this.ride(v, path[lift - 1]!, path[lift]!, speed);
      return this.moveUnit(id, path.slice(lift), mode, speed, onStep);
    }
    v.moving = true;
    const root = v.mini.root;
    const end = path[path.length - 1]!;
    const middle = new THREE.Vector3((v.unit.tail?.x ?? 0) / 2, 0, (v.unit.tail?.y ?? 0) / 2), stand = (c: Cell) => this.cellWorld(c, 0).add(middle);
    if (mode === 'teleport') {
      this.fx.burst(root.position.clone().setY(0.5), 'magic');
      await this.tween.run(0.25 / speed, (k) => root.scale.setScalar(1 - k), ease.inOutCubic);
      root.position.copy(stand(end));
      this.fx.burst(root.position.clone().setY(0.5), 'magic');
      await this.tween.run(0.25 / speed, (k) => root.scale.setScalar(k), ease.outBack);
    } else if (mode === 'swept') { // round, under, and up again where the water lets go
      const from = root.position.clone(), to = this.cellWorld(end, 0), yaw = root.rotation.y, wet = (at: THREE.Vector3) => { this.fx.burst(at.clone().setY(at.y + 0.15), 'splash'); this.fx.ring(at.clone().setY(at.y + 0.1), 0.95, 0x8fc6cc, 0.8 / speed); };
      wet(from);
      await this.tween.run(1.1 / speed, (k) => {
        const a = k * k * Math.PI * 5, r = 0.34 * Math.sin(k * Math.PI);
        root.position.set(from.x + Math.cos(a) * r, from.y - k * k * v.mini.height * 1.05, from.z + Math.sin(a) * r);
        root.rotation.y = yaw + a;
      }, ease.linear);
      wet(from);
      await this.tween.run(0.55 / speed, (k) => { const x = from.x + (to.x - from.x) * k, z = from.z + (to.z - from.z) * k; root.position.set(x, to.y - v.mini.height * 1.05, z); if (!this.opts.reducedMotion) this.target.set(x, to.y, z); }, ease.inOutCubic);
      wet(to.clone().add(from.clone().sub(to).setY(0).normalize().multiplyScalar(1.4)).setY(from.y));
      // thrown out of the water, not up through whatever paving it lands on
      const back = from.clone().sub(to).setY(0).normalize().multiplyScalar(1.7);
      await this.tween.run(0.6 / speed, (k) => { root.position.set(to.x + back.x * (1 - k), to.y + (from.y - v.mini.height - to.y) * (1 - k) + Math.sin(k * Math.PI) * 1.1, to.z + back.z * (1 - k)); root.rotation.y = yaw + (1 - k) * 4; }, ease.linear);
      this.fx.burst(to.clone().setY(to.y + 0.1), 'splash');
    } else if (mode === 'knockback') {
      const from = root.position.clone(), to = stand(end);
      await this.tween.run(0.25 / speed, (k) => root.position.lerpVectors(from, to, k), ease.outCubic);
      this.fx.burst(to.clone().setY(0.1), 'dust');
    } else if (mode === 'fall') {
      // out over the edge, then down faster and faster; if the spot was taken it staggers to the next one
      const low = this.cellWorld(path[1] ?? end, 0), from = path[1] ? root.position.clone() : low.clone().add(new THREE.Vector3(0.5, 9, 0.3)), drop = Math.max(0, from.y - low.y);
      await this.tween.run((0.25 + Math.sqrt(drop) * 0.26) / speed, (k) => root.position.set(from.x + (low.x - from.x) * Math.min(1, k * 1.6), from.y - drop * k * k, from.z + (low.z - from.z) * Math.min(1, k * 1.6)), ease.linear);
      this.fx.burst(low.clone().setY(low.y + 0.1), 'dust');
      this.shake(Math.min(2, 0.5 + drop * 0.25));
      const to = this.cellWorld(end, 0);
      if (to.distanceTo(low) > 0.1) await this.tween.run(0.25 / speed, (k) => root.position.lerpVectors(low, to, k), ease.outCubic);
    } else if (mode === 'fly') {
      const from = root.position.clone(), to = this.cellWorld(end, 0), high = Math.max(2.5, from.distanceTo(to) * 0.18);
      await this.faceToward(id, end, speed * 2);
      await this.tween.run(Math.min(1.8, 0.7 + from.distanceTo(to) * 0.05) / speed, (k) => { root.position.lerpVectors(from, to, k); root.position.y += Math.sin(k * Math.PI) * high; }, ease.inOutCubic);
      this.fx.burst(to.clone().setY(to.y + 0.1), 'dust');
    } else {
      v.mini.setLocomotion(mode === 'leap' ? 'run' : 'walk');
      const stride = async (way: Cell[]) => {
        const walk = pathWalk([root.position.clone(), ...way.map(stand)]);
        if (walk.length > 0.01) {
          const yaw = (d: THREE.Vector3) => { const by = Math.atan2(d.x, d.z) - root.rotation.y; return Math.atan2(Math.sin(by), Math.cos(by)); };
          if (Math.abs(yaw(walk.at(0).way)) > 1.6) await this.faceToward(id, way.find((c) => stand(c).setY(0).distanceTo(root.position.clone().setY(0)) > 0.1)!, speed * 1.4); // about-turn first, any other turn is made on the move
          const pace = (mode === 'leap' ? 5.1 : 3.57) * speed, ramp = Math.min(0.42, walk.length / 2), seconds = (walk.length + 2 * ramp) / pace;
          let step = 0, last = 0;
          await this.tween.run(seconds, (k) => {
            const t = k * seconds, up = (2 * ramp) / pace, left = seconds - t; // speed rises over `ramp`, holds, and falls the same way
            const gone = t < up ? (pace * t * t) / (2 * up) : left < up ? walk.length - (pace * left * left) / (2 * up) : pace * t - ramp;
            const { point, way: to } = walk.at(gone);
            root.position.copy(point);
            root.rotation.y += yaw(to) * (1 - Math.exp(-(t - last) * 15 * speed));
            last = t;
            if (mode === 'leap') root.position.y += Math.abs(Math.sin(walk.progress(gone) * Math.PI)) * 0.4;
            for (; step < walk.stops.length && gone >= walk.stops[step]! - 0.01; step++) onStep?.();
          }, ease.linear);
          root.position.copy(stand(way[way.length - 1]!));
        }
      };
      // a castle's ladders and gaps are taken one by one, between stretches walked without a stop
      let leg: Cell[] = [], at = path[0]!;
      for (const c of path) {
        const link = linkBetween(this.map, at, c);
        at = c;
        if (!link) { leg.push(c); continue; }
        await stride(leg);
        leg = [];
        await this.faceToward(id, c, speed * 2);
        const from = root.position.clone(), to = stand(c), rise = Math.abs(to.y - from.y), climb = rise > 1.1 && link.kind !== 'jump', up = to.y > from.y;
        await this.tween.run((0.32 / speed) * (climb ? 1.5 + rise * 0.8 : 3), (k) => {
          // a ladder is climbed before stepping off it and a gap is cleared in an arc
          const over = up ? Math.max(0, k * 4 - 3) : Math.min(1, k * 4);
          if (climb) root.position.set(from.x + (to.x - from.x) * over, from.y + (to.y - from.y) * (up ? Math.min(1, k * 4 / 3) : Math.max(0, (k * 4 - 1) / 3)), from.z + (to.z - from.z) * over);
          else root.position.lerpVectors(from, to, k);
          if (link.kind === 'jump') root.position.y += Math.sin(k * Math.PI) * 0.8;
        }, ease.linear);
        onStep?.();
      }
      await stride(leg);
      v.mini.setLocomotion('idle');
    }
    v.moving = false;
  }

  /** Somewhere else through a spell that already shows how: gone at once, and standing at the other end a moment later. */
  async slip(id: string, end: Cell, speed = 1): Promise<void> {
    const v = this.units.get(id);
    if (!v) return;
    v.moving = true; this.held.add(id);
    await this.tween.run(PASSAGE / speed, () => {}, ease.linear);
    v.mini.root.position.copy(this.cellWorld(end, 0)); this.held.delete(id); v.moving = false;
  }

  /** What each figure is doing right now. */
  poses() { return Object.fromEntries([...this.units].map(([id, v]) => [id, v.mini.pose ?? (v.moving ? 'walk' : 'idle')])); }

  /** Heroes tell their own footfalls, so a sound per cell would double them. */
  hasFootfalls(id: string) { return this.units.get(id)?.unit.side === 'hero'; }

  /** A beat of stillness on both figures when a blow lands. */
  hitStop(ids: string[], seconds: number) {
    if (this.opts.reducedMotion || this.fx.intensity < 0.5) return;
    for (const id of ids) this.units.get(id)?.mini.freeze?.(seconds);
  }

  play(id: string, anim: OneShotAnim, speed = 1, deed?: Deed) {
    const v = this.units.get(id);
    if (!v) return { impact: Promise.resolve(), done: Promise.resolve() };
    const h = v.mini.play(anim, speed, deed);
    this.acting++;
    void h.done.finally(() => this.acting--);
    return h;
  }

  /** Applies an intermediate unit state during playback (HP bar, downed, statuses). */
  patchUnit(u: Unit) {
    const v = this.units.get(u.id);
    if (!v) return;
    v.unit = u;
    v.mini.setDowned(u.downed);
    v.mini.setStatuses?.(u.statuses.map((x) => x.id));
    if (u.side === 'hero') { v.mini.setLoadout?.(u); this.syncToken(v, u); }
    this.updateBar(v);
    this.updateAura(v);
  }

  killUnit(id: string) {
    const v = this.units.get(id);
    if (!v) return;
    v.bar.visible = false;
    v.aura.visible = false;
    if (!v.mini.root.userData['deadSet']) { v.mini.root.userData['deadSet'] = true; v.mini.setDead(); this.shadowHot = 1.5; }
  }

  removeUnitView(id: string) {
    const v = this.units.get(id);
    if (!v) return;
    v.mini.dispose(); v.bar.removeFromParent(); v.aura.removeFromParent();
    this.units.delete(id);
  }

  /** The caravan shows the raid's progress as each token falls, not only when the turn settles. */
  raid(n: number) { this.woodland?.raid(n); }

  /** A blow landed on this figure: whoever is being escorted close by shrinks from it. */
  /** One of those who go hooded with a hero lowers the hood. The game does not wait for them to leave. */
  async unhood(heroId: string, figure: string, acts: string[]) {
    const e = this.hooded.get(heroId);
    if (!e?.actor.root.visible) return;
    const who = await loadHabit(this.renderer, figure).catch(() => null);
    if (who) void e.reveal(who, acts, (s) => new Promise((done) => setTimeout(done, s * 1000)));
  }
  startle(id: string) { const v = this.units.get(id); if (v) for (const e of [this.escort, ...this.hooded.values()]) e?.startle(v.mini.root.position); }

  /** `again`: play it though the state has the same name (a pillar struck twice, a bundle the current moves). */
  setObjectState(objectId: string, state: string, again = false) {
    const f = this.figures.get(objectId);
    if (f && this.escort && !this.tending) {
      this.tending = objectId;
      return this.escort.tend(f, (s) => new Promise((done) => setTimeout(done, s * 1000))).then(() => {
        this.tending = undefined;
        const left: THREE.Object3D[] = []; f.root.traverse((o) => { if (o.userData['stays']) left.push(o); });
        left.forEach((o) => this.scene.attach(o)); f.dispose(); this.figures.delete(objectId); // the empty cot stays, and the log
      });
    }
    if (f && state === 'taken' && !this.tending) {
      this.tending = objectId;
      return joinUp(f, (s) => new Promise((done) => setTimeout(done, s * 1000))).then(() => { this.tending = undefined; f.root.removeFromParent(); f.dispose(); this.figures.delete(objectId); });
    }
    const p = this.props.get(objectId);
    if (!p || (p.root.userData['state'] === state && !again)) return Promise.resolve();
    p.root.userData['state'] = state;
    this.partWater({ id: objectId, state }, false);
    this.shadowHot = 3; // doors, chests and falling stones animate outside the board tween
    return p.setState(state, !this.opts.reducedMotion);
  }

  /** The river takes something along these cells, turning as it goes, and the view with it. */
  async drift(id: string, path: Cell[], follow: boolean, speed = 1) {
    const p = this.props.get(id), end = path[path.length - 1];
    if (!p || !end) return;
    const way = path.map((c) => new THREE.Vector3(c.x + 0.5, this.restY(p.kind as PropKind, c.x, c.y), c.y + 0.5));
    if (way.length > 1 && !this.opts.reducedMotion) {
      const curve = new THREE.CatmullRomCurve3(way, false, 'centripetal'), yaw = p.root.rotation.y, seconds = Math.min(4.2, 0.9 + curve.getLength() * 0.17) / speed;
      let wake = 0;
      await this.tween.run(seconds, (k) => {
        curve.getPointAt(k, p.root.position);
        p.root.rotation.y = yaw + Math.sin(k * 7) * 0.9 + k * 2;
        if (follow) this.target.set(p.root.position.x, p.root.position.y, p.root.position.z);
        if (k * seconds * speed - wake > 0.34) { wake += 0.34; this.fx.ring(p.root.position.clone().setY(p.root.position.y + 0.09), 0.62, 0x9fdce6, 0.9); }
      }, ease.inOutCubic);
    }
    p.root.position.copy(way[way.length - 1]!);
    this.propCell.set(p, { x: end.x, y: end.y });
  }

  /** Water rising over these cells (encounter.ts): a sheet on each, up from the floor. */
  flood(cells: Cell[], instant = false) {
    const fresh = cells.filter((c) => !this.flooded.has(`${c.x},${c.y}`));
    if (!fresh.length) return;
    const geo = mergeGeometries(fresh.map((c) => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(c.x + 0.5, this.cellY(c.x, c.y, 0), c.y + 0.5)))!;
    for (const c of fresh) this.flooded.add(`${c.x},${c.y}`);
    // the map's own water where it has one, clouded with what fell in
    const own = this.env?.water, n = geo.getAttribute('position').count;
    if (own) {
      const c = new THREE.Color(own.shallow);
      geo.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => i % 4 === 3 ? (this.env?.look ? 0.6 : 0.82) : [c.r, c.g, c.b][i % 4]!), 4));
      geo.setAttribute('flow', new THREE.BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => i % 2 ? 0.1 : 0.35), 2));
      geo.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => geo.getAttribute('position').getComponent(i >> 1, i % 2 ? 2 : 0) * 0.25), 2));
    }
    const sheet = new THREE.Mesh(geo, own ? riverMaterial(true, !!this.env?.look) : getWaterMaterial());
    sheet.receiveShadow = true;
    sheet.raycast = () => {};
    this.floodSheets.add(sheet);
    if (instant || this.opts.reducedMotion) sheet.position.y = 0.13;
    else void this.tween.run(1.4, (k) => { sheet.position.y = -0.02 + 0.15 * k; }, ease.outCubic);
  }

  /** Puts an object on the board ahead of the snapshot that brings it, as `state`, so that it can be seen to arrive. */
  ensureObject(o: MapObject, state: string) { if (!this.props.has(o.id)) this.placeObject({ ...o, state }); }

  /** A newcomer shows where it comes from: up out of the floor, out of a column of fire, or down from above. */
  async arrive(id: string, from: SpawnFrom, speed = 1) {
    const v = this.units.get(id);
    if (!v || this.opts.reducedMotion) return;
    const root = v.mini.root, at = root.position.clone(), h = v.mini.height;
    v.moving = true;
    if (from === 'flame') {
      root.scale.setScalar(0.001);
      this.fx.plume(at, 'fire', 1.25); this.fx.flash(at, 0xff6a1a, 12, 1.6 / speed);
      await this.tween.run(0.8 / speed, () => {});
      root.scale.setScalar(1);
      this.fx.burst(at.clone().setY(at.y + h * 0.5), 'fire'); this.fx.ring(at, 1.2, 0xff7a2a, 0.6 / speed);
    } else if (from === 'grave') {
      const clip = this.play(id, 'revive', speed);
      this.fx.plume(at, 'dust', 0.7);
      await this.tween.run(1 / speed, (k) => { root.position.y = at.y - h * 0.95 * (1 - k); }, ease.outCubic);
      this.fx.burst(at, 'dust');
      await clip.done;
    } else {
      const turn = Math.random() * Math.PI * 2, x = Math.cos(turn) * 0.7, z = Math.sin(turn) * 0.7;
      await this.tween.run(0.5 / speed, (k) => root.position.set(at.x + x * (1 - k), at.y + 3.6 * (1 - k * k), at.z + z * (1 - k)), ease.linear);
      this.fx.plume(at, 'dust', 0.5);
      await this.play(id, 'knockback', speed * 1.4).done;
    }
    root.position.copy(at);
    v.moving = false;
  }

  /** Turns to whoever is watching, for a moment that is played to them. */
  faceCamera(id: string) {
    const p = this.units.get(id)?.mini.root.position;
    return p ? this.faceToward(id, { x: p.x - 0.5 + Math.sin(this.yaw) * 4, y: p.z - 0.5 + Math.cos(this.yaw) * 4 }) : Promise.resolve();
  }

  /** The body burns away instead of lying there. */
  async consume(id: string) {
    const v = this.units.get(id);
    if (!v || this.opts.reducedMotion) return;
    const at = v.mini.root.position.clone();
    this.fx.plume(at, 'fire', 1.1); this.fx.flash(at, 0xff6a1a, 9, 1.4);
    await this.tween.run(0.9, (k) => v.mini.root.scale.setScalar(Math.max(0.001, 1 - k)), ease.inOutCubic);
  }

  /** A find held up for everyone to see: its model, or its own painting, climbs out of the hands, turns once in its own light and is gone.
   *  With neither (its card borrows another's painting) only the light goes up. */
  async holdUp(id: string, itemId: string, seconds = 2.2) {
    const { id: model, hue, tilt = 0 } = ITEMS[itemId]?.model ?? { id: '', hue: 0xffd9a0 };
    const v = this.units.get(id), parts = model ? await loadKit(model).catch(() => []) : [];
    const card = parts.length || ITEMS[itemId]?.art ? null : await new THREE.TextureLoader().loadAsync(`assets/illustrations/${illustrationOf(itemId)}.webp`).catch(() => null);
    if (!v || this.opts.reducedMotion) return;
    const thing = new THREE.Group(), turn = new THREE.Group(), glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softSprite(), color: hue, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    for (const p of parts) { const m = new THREE.Mesh(p.geometry, p.material); m.raycast = () => {}; turn.add(m); }
    if (card) {
      card.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), new THREE.MeshBasicMaterial({ map: card, toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); // the black behind the painting vanishes
      m.raycast = () => {}; turn.add(m);
    }
    turn.rotation.x = card ? -this.pitch : tilt;
    glow.scale.setScalar(1.9); glow.raycast = () => {};
    thing.add(turn, glow);
    this.scene.add(thing);
    const base = v.mini.root.position.clone();
    this.fx.flash(base.clone().setY(base.y + v.mini.height), hue, 3, seconds);
    await this.tween.run(seconds, (k) => {
      const up = Math.min(1, k * 2.6), out = Math.max(0, (k - 0.86) / 0.14);
      thing.position.set(base.x, base.y + v.mini.height * (0.6 + 0.72 * (1 - (1 - up) ** 3)), base.z);
      thing.rotation.y = this.yaw + Math.sin(k * Math.PI * 2) * 0.5;
      thing.scale.setScalar(Math.max(0.001, Math.min(1, k * 5) * (1 - out) * 0.95));
      glow.material.opacity = (turn.children.length ? 0.26 : 0.8) * up * (1 - out);
    }, ease.linear);
    thing.removeFromParent(); glow.material.dispose();
    if (card) { const m = turn.children[0] as THREE.Mesh<THREE.CircleGeometry, THREE.Material>; m.geometry.dispose(); m.material.dispose(); card.dispose(); }
  }

  /** Every light of the scene at once, 1 being its own measure; the next game starts at 1 again. */
  dim(to: number, seconds: number) {
    const from = this.lit;
    return this.tween.run(this.opts.reducedMotion ? 0 : seconds, (k) => this.light(from + (to - from) * k), ease.inOutCubic);
  }
  private lit = 1;
  private light(k: number) { this.lit = k; this.renderer.toneMappingExposure = (this.env ? this.env.grading.exposure : 1.2) * k; }

  revealFogNow(s: GameState) { this.syncFog(s, false); }

  shake(amount = 1) {
    if (!this.opts.cameraShake || this.opts.reducedMotion) return;
    this.shakeAmp = Math.max(this.shakeAmp, 0.12 * amount);
    this.shakeT = 0.45;
  }

  // ================================================================== arrival
  /** These heroes stay off the board until their entrance brings them in. */
  holdArrival(ids: string[]) { for (const id of ids) this.held.add(id); }

  /** Loads and warms up everything the party's entrance needs. Without it (WebGPU, failed load) the heroes simply stand there. */
  async prepareArrival(plan: ArrivalPlan, cue: ArrivalCue) {
    const turn = this.callOff, off = () => this.disposed || this.callOff !== turn;
    const ids = plan.entries.map((e) => e.hero), minis = ids.flatMap((id) => this.units.get(id)?.mini ?? []);
    const limit = performance.now() + 15000;
    await Promise.race([Promise.all(minis.map((m) => m.root.userData['characterReady'] as Promise<boolean>)), new Promise((r) => setTimeout(r, 15000))]);
    // the scenery too: the view is chosen by what stands in the way
    for (let calm = 0; calm < 2 && !off() && performance.now() < limit; calm = loading ? 0 : calm + 1) await new Promise((r) => setTimeout(r, 60));
    if (off() || this.gpu || !this.state) return;
    const seen = new Set<THREE.Texture>();
    for (const m of minis) m.root.traverse((o) => { for (const mat of [(o as THREE.Mesh).material ?? []].flat()) for (const v of Object.values(mat)) if (v instanceof THREE.Texture && !seen.has(v)) { seen.add(v); this.renderer.initTexture(v); } });
    const warm = async () => { // programs differ between the screen and the composer's buffer
      this.renderer.setRenderTarget(this.composer?.readBuffer ?? null);
      const ready = this.renderer.compileAsync(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      await ready;
    };
    // a driver only finishes a shader, and takes a mesh or its shadow, when it first draws them: once now, painted over before anyone sees it
    const rehearse = (show?: ArrivalShow) => {
      if (this.disposed) return;
      // the marks of the first turn too: with nothing to draw their shaders would wait until control comes back, and freeze the picture there
      const marks = [this.overlay, this.pathDots], n = marks.map((m) => m.count), hover = this.hoverMesh.visible;
      for (const on of [true, false]) { marks.forEach((m, i) => { m.count = on ? 1 : n[i]!; }); this.hoverMesh.visible = on || hover; for (const m of minis) { m.root.visible = on; m.setSelected(on); } show?.offstage(on); this.scene.traverse((o) => { if ((o as THREE.PointLight).isLight && o.castShadow) (o as THREE.PointLight).shadow.needsUpdate = true; }); this.draw(0); }
      this.refreshRings();
    };
    await warm();
    if (off()) return;
    rehearse();
    const mood = MOODS[this.visualId] ?? MOODS['crypt_of_ashes']!, env = this.env;
    const air = env ? new THREE.Color(env.fog.color).lerp(new THREE.Color(env.sun.color), .35).multiplyScalar(.42) : new THREE.Color(mood.mist).multiplyScalar(.34 * mood.amb * (this.map.def.underground?.ambient ?? 1));
    const show = new ArrivalShow({
      scene: this.scene, camera: this.camera, fx: this.fx, map: this.map, state: this.state, quality: this.opts.quality, calm: this.opts.reducedMotion, air,
      mini: (id) => this.units.get(id)?.mini,
      ground: (x, y, u, v, upper) => !this.terrain ? levelOf(this.map.terrainAt(x, y).kind) : upper || this.map.hasRoof(x, y) ? this.terrain.shape.standY(x, y, upper ? 1 : 0) : this.terrain.shape.heightAt(x, y, u, v),
      spot: (u) => this.cellWorld(u, 0),
      torches: () => this.lightPool.filter((s) => s.light.intensity > .05).sort((a, b) => a.light.position.distanceToSquared(this.target) - b.light.position.distanceToSquared(this.target)),
      reveal: (id) => this.held.delete(id),
      shake: (k) => this.shake(k),
      open: !!env,
      look: (at, back, dt) => {
        const a = this.arrival!, now = new THREE.Vector4(...this.target.toArray(), this.dist);
        if (back) { a.from ??= now; now.lerpVectors(a.from, new THREE.Vector4(...a.home.toArray(), a.far), back * back * (3 - 2 * back)); }
        else { // critically damped: it starts and stops without a jerk
          const W = 4, goal = new THREE.Vector4(...at.toArray(), a.near), off = now.clone().sub(goal), run = a.speed.clone().addScaledVector(off, W).multiplyScalar(dt), k = Math.exp(-W * dt);
          now.copy(goal).addScaledVector(off.add(run), k); a.speed.addScaledVector(run, -W).multiplyScalar(k);
        }
        this.target.set(now.x, now.y, now.z); this.dist = now.w;
      },
    }, plan, cue);
    show.dress();
    let end!: () => void;
    const over = new Promise<void>((r) => (end = r));
    const near = this.turnToSee(show.centre, show.extent);
    this.arrival = { show, playing: false, end, over, home: this.target.clone(), far: this.dist, near, speed: new THREE.Vector4(), from: null };
    (this.grid.material as THREE.LineBasicMaterial).opacity = 0; // on stairs its lines float over the steps, and over the fog
    if (this.composer) this.composer.insertPass(show.haze, this.diorama ? 2 : 1); // the focus pass reads the depth of the buffer it follows
    await warm();
    if (this.arrival?.show === show) rehearse(show);
  }
  /** Closest view, between two bounds, that holds every hero from the slab to where it appears, on a screen the table has cleared. */
  private arrivalDistance(centre: THREE.Vector3, points: THREE.Vector3[]) {
    const { dist } = this, target = this.target.clone(), p = new THREE.Vector3();
    this.target.copy(centre);
    for (this.dist = 8.5; this.dist < Math.max(dist, 17); this.dist += .5) {
      this.applyCamera(); this.camera.updateMatrixWorld();
      if (points.every((q) => { p.copy(q).project(this.camera); return Math.abs(p.x) < .75 && p.y > -.78 && p.y < .93; })) break;
    }
    const near = this.dist;
    this.dist = dist; this.target.copy(target); this.applyCamera();
    return near;
  }
  /** Plays the entrance from `elapsed` seconds on; resolves when everyone stands on their cell. */
  playArrival(elapsed: number, duration: number): Promise<void> {
    const a = this.arrival;
    if (!a) { this.held.clear(); return new Promise((r) => setTimeout(r, Math.max(0, duration - elapsed) * 1000)); }
    if (!a.playing) { a.playing = this.arriving = true; this.acting++; a.show.begin(elapsed); }
    return a.over;
  }
  /** Scenery between the eye and the party's way down (a tower's arches) is looked round by quarter turns; an open view stays as it opens. Returns the distance that frames them all. */
  private turnToSee(centre: THREE.Vector3, points: THREE.Vector3[]) {
    const W = 192, H = 108, px = new Uint8Array(W * H * 4), small = new THREE.WebGLRenderTarget(W, H), home = this.pose, near = new Map<number, number>();
    const marks = new THREE.InstancedMesh(new THREE.SphereGeometry(.24, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff00ff, fog: false, toneMapped: false }), points.length / 2 * 3), m = new THREE.Matrix4();
    marks.frustumCulled = false;
    for (let i = 0; i < marks.count; i++) marks.setMatrixAt(i, m.setPosition(points[(i / 3 | 0) * 2]!.clone().lerp(points[(i / 3 | 0) * 2 + 1]!, [.12, .45, .85][i % 3]!)));
    const count = (what: THREE.Object3D) => {
      this.renderer.setRenderTarget(small); this.renderer.clear(); this.renderer.render(what, this.camera);
      this.renderer.readRenderTargetPixels(small, 0, 0, W, H, px); this.renderer.setRenderTarget(null);
      let n = 0;
      for (let i = 0; i < px.length; i += 4) if (px[i]! > 190 && px[i + 1]! < 90 && px[i + 2]! > 190) n++;
      return n;
    };
    const seen = (turn: number) => {
      this.yaw = home.yaw + turn * Math.PI / 2; this.updateCutaway(true);
      this.dist = this.arrivalDistance(centre, points); near.set(turn, this.dist); this.target.copy(centre); this.applyCamera(); this.camera.updateMatrixWorld();
      if (this.gorge) this.seeThrough(); // what melts or folds out of the way does not count
      else if (this.terrain) { this.terrain.occlude(this.camera.position, points); this.terrain.update(1, this.clock.getElapsed()); }
      const all = count(marks);
      this.scene.add(marks); const n = count(this.scene); marks.removeFromParent();
      this.pose = home;
      return n / Math.max(1, all);
    };
    let best = 0, clear = seen(0);
    if (clear < .7) { const from = clear; for (const turn of [1, -1, 2]) { const k = seen(turn); if (k > clear && k > from + .2) { clear = k; best = turn; } } }
    this.updateCutaway(true);
    small.dispose(); marks.geometry.dispose(); (marks.material as THREE.Material).dispose(); marks.dispose();
    for (let i = 0; i < Math.abs(best); i++) this.rotate(best > 0 ? 1 : -1);
    return near.get(best)!;
  }
  private updateArrival(dt: number) {
    const a = this.arrival, ink = this.grid.material as THREE.LineBasicMaterial;
    if ((!a || a.playing && a.show.complete) && ink.opacity < this.gridInk) {
      ink.opacity = Math.min(this.gridInk, ink.opacity + dt * .5);
      (this.overlay.material as THREE.MeshBasicMaterial).opacity = this.overlayInk * ink.opacity / this.gridInk; // the cells in reach come up with the lines
    }
    ink.visible = !a?.playing || ink.opacity > 0; // even clear lines write depth, and the lens would sharpen what is behind them
    if (!a?.playing) return;
    const live = a.show.update();
    if (a.show.complete && this.arriving) { this.arriving = false; this.acting--; a.end(); }
    if (!live) this.dropArrival();
  }
  private dropArrival() { this.composer?.removePass(this.arrival!.show.haze); this.arrival!.show.dispose(); this.arrival = null; }
  /** Everyone to their cell at once: skipped, called off, or board gone. */
  endArrival() {
    this.callOff++;
    this.held.clear();
    const a = this.arrival;
    if (!a || a.show.complete) return; // after the last landing only fog is left: let it go on its own
    if (this.arriving) { this.arriving = false; this.acting--; this.target.copy(a.home); this.dist = a.far; }
    a.end();
    this.dropArrival();
  }
  /** While it runs the camera belongs to it. */
  private arriving = false;

  // ================================================================== camera
  saveCamera() {
    const target={x:this.target.x-.5,y:this.target.z-.5},distance=this.dist,yaw=this.yaw;
    return () => this.focusOn(target,false,distance,0,yaw);
  }
  /** Camera pose and floor on view, to carry over a rebuild of the board (the world editor's live preview). */
  get pose() { return { target: this.target.clone(), yawIndex: this.yawIndex, yaw: this.yaw, pitch: this.pitch, dist: this.dist, floor: this.floorView }; }
  set pose(p) { this.target.copy(p.target); this.yawIndex = p.yawIndex; this.yaw = p.yaw; this.pitch = p.pitch; this.dist = p.dist; this.setFloorView(p.floor); }

  /** Eases toward a figure (and stays with it) or a spot, `close` × the player's distance; `hold` seconds later goes back to the hero in play. */
  follow(at: string | Cell, close = 1, hold = Infinity) {
    if (this.handsOff > 0 || this.dragging) return;
    if (this.opts.reducedMotion) { const c = typeof at === 'string' ? this.units.get(at)?.unit : at; if (c) void this.focusOn(c, true); return; }
    this.lift = 0; this.aim = { at, close, hold };
  }

  private updateAim(dt: number) {
    if (this.handsOff > 0) this.handsOff -= dt;
    const a = this.aim;
    if (!a || this.inspection || this.arriving) return;
    const p = typeof a.at === 'string' ? this.units.get(a.at)?.mini.root.position : { x: a.at.x + 0.5, z: a.at.y + 0.5 };
    if (!p) { this.aim = null; return; }
    // critically damped: starts and stops softly and never overshoots, however often the aim changes
    const v = this.aimV, to = [p.x, p.z, this.homeDist * a.close], at = [this.target.x, this.target.z, this.dist], w = [4, 4, 2.6];
    for (let i = 0; i < 3; i++) {
      const s = v.getComponent(i) + ((to[i]! - at[i]!) * w[i]! ** 2 - 2 * w[i]! * v.getComponent(i)) * dt;
      v.setComponent(i, s); at[i]! += s * dt;
    }
    this.target.x = at[0]!; this.target.z = at[1]!; this.dist = at[2]!;
    if ((a.hold -= dt) <= 0) this.aim = { at: this.selectedId ?? a.at, close: 1, hold: Infinity };
  }

  private letGo(seconds = 0) { this.aim = null; this.lift = 0; this.aimV.set(0, 0, 0); this.handsOff = Math.max(this.handsOff, seconds); }

  /** The gateway of a ruin comes down for good. */
  blowGate() { if (this.ruins) this.ruins.blown = true; }

  /** `rise` aims that much over the floor, so what happens above a head is seen clear of the titles; `yaw` also swings round to look from there. */
  focusOn(c: Cell, instant = false, zoom?: number, rise = 0, yaw = this.yaw) {
    this.letGo(); this.lift = rise;
    if (instant && zoom) this.homeDist = zoom;
    const to = new THREE.Vector3(c.x + 0.5, (!this.terrain ? 0 : c.z ? this.cellY(c.x, c.y, c.z) : this.aimY(Math.floor(c.x), Math.floor(c.y))) + rise, c.y + 0.5);
    const from = this.target.clone(), d0 = this.dist, y0 = this.yaw, turn = Math.atan2(Math.sin(yaw - y0), Math.cos(yaw - y0));
    const at = (k: number) => { this.target.lerpVectors(from, to, k); if (zoom) this.dist = d0 + (zoom - d0) * k; if (turn) this.yaw = y0 + turn * k; };
    if (instant || this.opts.reducedMotion) { at(1); return Promise.resolve(); }
    return this.tween.run(turn ? 0.9 : 0.6, at, ease.inOutCubic).then(() => { if (turn) this.updateCutaway(false); });
  }

  focusParty(instant = false) {
    const hs = [...this.units.values()].filter((v) => v.unit.side === 'hero' && !v.unit.dead);
    if (!hs.length) return Promise.resolve();
    const cx = hs.reduce((a, v) => a + v.unit.x, 0) / hs.length, cy = hs.reduce((a, v) => a + v.unit.y, 0) / hs.length;
    // outdoors the start area is a whole stretch of country: frame the party itself, from a little further back
    if (instant && this.env) return this.focusOn({ x: cx, y: cy }, true, this.env.view ?? 18);
    if (instant) {
      const room = this.map.def.areas.find(a => a.id === this.map.def.startArea)?.rect;
      if (room) {
        const x = (room.x0+room.x1)/2, y = (room.y0+room.y1)/2;
        const theme = this.map.def.underground?.theme;
        // the board of a skirmish is a single area
        if (!theme || theme === 'none') return this.focusOn(Math.hypot(x-cx, y-cy) > 6 ? {x:cx, y:cy} : {x,y}, true);
        // A whole mine can be one room. Its midpoint can put the party entirely off screen.
        return this.focusOn(Math.hypot(x-cx, y-cy) > 3 ? {x:cx, y:cy} : {x,y}, true, 16.5);
      }
    }
    return this.focusOn({ x: cx, y: cy }, instant);
  }

  rotate(dir: 1 | -1) {
    if (this.arriving) return;
    this.yawIndex += dir;
    const from = this.yaw, to = Math.PI / 4 + (this.yawIndex * Math.PI) / 2;
    if (this.opts.reducedMotion) { this.yaw = to; this.updateCutaway(false); return; }
    void this.tween.run(0.45, (k) => { this.yaw = from + (to - from) * k; }, ease.inOutCubic).then(() => this.updateCutaway(false));
    setTimeout(() => this.updateCutaway(false), 220);
  }

  zoom(delta: number) {
    if (this.arriving) return;
    if (this.inspection) this.inspection.distance=THREE.MathUtils.clamp(this.inspection.distance*(1+delta),1.2,9);
    else { this.dist = this.homeDist = THREE.MathUtils.clamp(this.dist * (1 + delta), 5, 38); this.letGo(4); }
  }

  pan(dx: number, dz: number) {
    if (this.arriving) return;
    // screen-relative pan on the ground plane
    this.letGo(4);
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    this.target.addScaledVector(right, dx).addScaledVector(fwd, dz);
    this.target.x = THREE.MathUtils.clamp(this.target.x, 0, this.map.width);
    this.target.z = THREE.MathUtils.clamp(this.target.z, 0, this.map.height);
  }

  private applyCamera() {
    const orbit=this.inspection;
    const mini=orbit && this.units.get(orbit.id)?.mini;
    if (orbit && mini) {
      const center=mini.root.position.clone();
      center.y+=mini.height*.5;
      this.camera.position.setFromSphericalCoords(orbit.distance, Math.PI/2-orbit.pitch,orbit.yaw).add(center);
      this.camera.lookAt(center);
      this.fill.position.copy(this.camera.position);
      this.fill.target.position.copy(center);
      return;
    }
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.camera.position.set(
      this.target.x + Math.sin(this.yaw) * cp * this.dist,
      this.target.y + sp * this.dist,
      this.target.z + Math.cos(this.yaw) * cp * this.dist,
    );
    if (this.shakeT > 0) {
      const k = this.shakeT / 0.45;
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmp * k;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmp * k;
    }
    this.camera.lookAt(this.target.x, this.target.y + 0.3, this.target.z);
    this.fill.position.copy(this.camera.position);
    this.fill.target.position.copy(this.target);
  }

  /** Wall-mounted pieces show while their wall faces the camera. With cutaway on, they also hide once the view
   *  centre lies beyond their (lowered) wall: rose windows and furnaces would otherwise stand over the next room's cells. */
  private updatePieces() {
    const t = this.target;
    for (const { mesh, area } of this.art.pieces) {
      const side = mesh.userData['north'] ? 0 : mesh.userData['side'] as number | undefined;
      let show = !!mesh.userData['discovered'] && (side === undefined || Math.cos(this.yaw - side) > 0);
      const r = side !== undefined && this.opts.cutaway ? this.map.def.areas.find((a) => a.id === area)?.rect : undefined;
      if (show && r) {
        // inner face of the wall the piece hangs on, and the direction it faces (into its room)
        const nx = Math.round(Math.sin(side!)), nz = Math.round(Math.cos(side!));
        const px = nx > 0 ? r.x0 : nx < 0 ? r.x1 + 1 : 0, pz = nz > 0 ? r.y0 : nz < 0 ? r.y1 + 1 : 0;
        show = (t.x - px) * nx + (t.z - pz) * nz > -0.5;
        // zoomed out, every room matters: architecture over a lowered interior wall would hide the room behind it
        if (show && this.dist > 20) {
          const w = this.map.width, cells: number[] = [];
          if (nz) for (let x = r.x0; x <= r.x1; x++) cells.push((pz - (nz > 0 ? 1 : 0)) * w + x);
          else for (let y = r.y0; y <= r.y1; y++) cells.push(y * w + px - (nx > 0 ? 1 : 0));
          show = !cells.some((i) => i >= 0 && i < this.wallTarget.length && this.wallTarget[i]! < 1);
        }
      }
      mesh.visible = show;
    }
  }

  /** Walls between camera and floor are lowered so the board stays readable. */
  private updateCutaway(instant: boolean) {
    const m = this.map;
    this.updatePieces();
    const sx = Math.sign(Math.round(Math.sin(this.yaw) * 1000)), sz = Math.sign(Math.round(Math.cos(this.yaw) * 1000));
    this.terrain?.cutDrum(this.opts.cutaway ? sx : 0, this.opts.cutaway ? sz : 0);
    for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) {
      const i = y * m.width + x;
      if (m.terrainAt(x, y).kind !== 'wall') continue;
      let lower = false;
      if (this.opts.cutaway) {
        for (const [dx, dy] of [[-sx, 0], [0, -sz], [-sx, -sz]]) {
          const nx = x + dx!, ny = y + dy!;
          if (!m.inBounds(nx, ny) || !this.fog[ny * m.width + nx]) continue;
          const kind = m.terrainAt(nx, ny).kind;
          if (kind !== 'wall' && !(kind === 'void' && m.def.id.startsWith('raven_tower_'))) lower = true;
        }
        // outer rim walls facing the camera are always low
        if ((sz > 0 && y === m.height - 1) || (sz < 0 && y === 0) || (sx > 0 && x === m.width - 1) || (sx < 0 && x === 0)) lower = true;
      }
      const fort = this.fort?.entries.get(i);
      if (fort && this.opts.cutaway && m.def.id === 'raven_pass') lower = lowerFort(fort.part, sx, sz);
      if (this.vault) lower = this.opts.cutaway && hidesRoom(m, x, y, sx, sz);
      this.wallTarget[i] = lower ? CUT_H / WALL_H : 1;
      if (instant) this.wallScale[i] = this.wallTarget[i]!;
    }
    this.matricesDirty = true;
  }

  private writeMatrices(dt: number) {
    const m = this.map;
    const mtx = new THREE.Matrix4(), wallStretch = new THREE.Vector3();
    let animating = false;
    for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) {
      const i = y * m.width + x;
      const e = this.cellIndex[i]!;
      const f = this.fog[i]!;
      if (this.rise[i]! < 1) { this.rise[i] = Math.min(1, this.rise[i]! + dt * 2.4); animating = true; }
      const r = Math.max(0, this.rise[i]!);
      const drop = (1 - ease.outCubic(r)) * 1.4;
      if (e.mesh === 'wall') {
        const ws = this.wallScale[i]!, wt = this.wallTarget[i]!;
        if (Math.abs(ws - wt) > 0.001) { this.wallScale[i] = ws + (wt - ws) * Math.min(1, dt * 8); animating = true; }
        const s = f === 0 ? 0 : this.wallScale[i]!;
        // outdoors a wall stands on its own ground (towers on their rise) and is taller than a dungeon partition
        const gy = this.terrain ? this.terrain.shape.heightAt(x, y) : 0, hk = this.wallH / WALL_H;
        // each block turned by the cell hash: the kit block has four different faces, so long walls do not repeat
        mtx.makeRotationY(stoneAt(x, y).turn * Math.PI / 2).scale(wallStretch.set(1, Math.max(0.0001, s * hk), 1)).setPosition(x + 0.5, -0.2 + drop + gy, y + 0.5);
        this.vault?.update(i, (this.wallScale[i]! - CUT_H / WALL_H) / (1 - CUT_H / WALL_H));
        const replaced = !!this.vault || !!this.ruins || !!this.fortress || this.fort?.update(i, gy + drop, s);
        const covered = this.viewLevel === 1 && m.def.storeyLevel != null && m.def.deck?.[y]?.[x] !== ' ';
        if (f === 0 || replaced || covered || this.gorge || this.woodland) mtx.makeScale(0, 0, 0); // living land, not masonry
        this.walls.setMatrixAt(e.i, mtx);
        if(f && !replaced && !covered && !this.gorge && !this.woodland)mtx.makeTranslation(x+.5,-.2+drop+gy+WALL_H*s*hk,y+.5);
        this.cornice.setMatrixAt(e.i,mtx);
      } else {
        const l = levelOf(m.terrainAt(x, y).kind);
        if (f === 0 || this.terrain) mtx.makeScale(0, 0, 0); // outdoors the terrain mesh is the floor
        else mtx.makeRotationY(stoneAt(x,y).turn * Math.PI / 2).setPosition(x + 0.5, l - (m.char(x,y) === 's' ? .31 : .1) + drop, y + 0.5);
        this.meshOf(e.mesh).setMatrixAt(e.i, mtx);
      }
    }
    for (const im of [this.floorDry, this.floorWet, this.walls, this.cornice]) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); }
    (this.fort ?? this.vault)?.flush();
    this.matricesDirty = animating;
  }

  // ================================================================== input
  private bindInput() {
    const el = this.renderer.domElement;
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.sign(e.deltaY) * 0.1); }, { passive: false });
    el.addEventListener('pointerdown', (e) => {
      if (this.inspection || e.altKey || e.button === 1) { this.dragging = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); e.preventDefault(); return; }
      if (e.button === 0 && this.opts.canDragUnits?.()) {
        const id = this.unitUnder(e);
        if (id) { this.carrying = id; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; return; }
      }
      this.pointerDown = { x: e.clientX, y: e.clientY, button: e.button };
    });
    el.addEventListener('pointermove', (e) => {
      if (this.dragging) {
        const k = this.dist / 700;
        const dx=e.clientX-this.dragging.x, dy=e.clientY-this.dragging.y;
        if (this.inspection || e.altKey) {
          const pitch=THREE.MathUtils.clamp((this.inspection?.pitch ?? this.pitch)+dy*.007,.1,1.54);
          if (this.inspection) {this.inspection.pitch=pitch;this.inspection.yaw-=dx*.009;}
          else {
            this.pitch=pitch;this.yaw-=dx*.009;
            this.yawIndex=Math.round((this.yaw-Math.PI/4)/(Math.PI/2)); this.updateCutaway(true);
          }
        } else this.pan(-dx*k,dy*k*1.3);
        this.dragging = { x: e.clientX, y: e.clientY };
        return;
      }
      this.pickHover(e);
    });
    el.addEventListener('pointerup', (e) => {
      if (this.dragging) { this.dragging = null; return; }
      if (this.carrying) {
        const id = this.carrying, c = this.pick(e);
        this.carrying = null; el.style.cursor = '';
        if (c) this.opts.onDropUnit?.(id, c);
        return;
      }
      const d = this.pointerDown;
      this.pointerDown = null;
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;
      const c = this.pick(e);
      if (c) this.opts.onClick(c, e.button);
    });
    el.addEventListener('pointercancel',()=>{this.dragging=null;this.pointerDown=null;this.carrying=null;el.style.cursor='';});
    el.addEventListener('pointerleave', () => { this.hoverCell = null; this.hoverMesh.visible = false; this.opts.onHover(null); });
    this.keyDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      if (this.inspection) {
        if (k==='q' || k==='e') this.inspection.yaw+=k==='q'?-.35:.35;
        if (k==='+' || k==='=') this.zoom(-.1);
        if (k==='-') this.zoom(.1);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[role=dialog]')) return;
      if (k==='t') this.pitch=this.pitch>1.45 ? .82 : 1.55;
      if (k==='o') void this.focusOn({x:(this.map.width-1)/2,y:(this.map.height-1)/2},false,36);
      if (k==='[' || k===']') this.pitch=THREE.MathUtils.clamp(this.pitch+(k==='['?-.1:.1),.3,1.55);
      // with the board focused, arrows drive the cell cursor (GameComponent) instead of panning
      if (k.startsWith('arrow') && e.target === this.container) return;
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { this.keys.add(k); e.preventDefault(); }
      if (k === 'v') this.cycleFloor();
      if (k === 'q') this.rotate(-1);
      if (k === 'e') this.rotate(1);
      if (k === '+' || k === '=') this.zoom(-0.12);
      if (k === '-') this.zoom(0.12);
    };
    this.keyUp = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);
  }
  private keyDown!: (e: KeyboardEvent) => void;
  private keyUp!: (e: KeyboardEvent) => void;

  /** Aims the raycaster at the pointer and returns the figure under it, if any. */
  private unitUnder(e: PointerEvent): string | undefined {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const roots = [...this.units.values()].filter((v) => !v.unit.dead && v.mini.root.visible).map((v) => v.mini.root);
    for (const hit of this.raycaster.intersectObjects(roots, true)) {
      let node: THREE.Object3D | null = hit.object;
      while (node && !node.userData['unitId']) node = node.visible ? node.parent : null;
      const id = node?.userData['unitId'] as string | undefined;
      if (!id) continue;
      const u = this.units.get(id)?.unit;
      // Bows, cloaks and selection rings can span an entire neighbouring gallery tile.
      if (u?.z && (this.fortress || this.map.def.id.startsWith('raven_tower_')) &&
          Math.hypot(hit.point.x - u.x - .5, hit.point.z - u.y - .5) > .55) continue;
      return id;
    }
    return undefined;
  }

  pick(e: PointerEvent): Cell | null {
    // units first (clicking a figure's body selects its cell)
    const id = this.unitUnder(e), v = id && id !== this.carrying ? this.units.get(id) : undefined;
    if (v) return v.unit.z ? { x: v.unit.x, y: v.unit.y, z: v.unit.z } : { x: v.unit.x, y: v.unit.y };
    // Doors are taller than one tile. A click on the visible panel belongs to its hinge cell.
    for(const [id,prop] of this.props) {
      const o=this.state?.objects[id];
      if(!o || !['door','gate'].includes(o.kind) || o.state==='open' || !prop.root.visible || prop.root.userData['hidden']) continue;
      if(this.raycaster.intersectObject(prop.root,true).length) return o.z ? {x:o.x,y:o.y,z:o.z} : {x:o.x,y:o.y};
    }
    if (this.terrain) {
      const cell = this.pickTerrain();
      if (cell && this.viewLevel === 1 && this.map.storeySolid(cell.x, cell.y)) return null;
      return cell;
    }
    const p = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null;
    const c = { x: Math.floor(p.x), y: Math.floor(p.z) };
    if (!this.map.inBounds(c.x, c.y) || this.fog[c.y * this.map.width + c.x] === 0) return null;
    return c;
  }

  /** Outdoors: the ground or deck under the pointer. A hit on a cliff face belongs to the cell on top of it. */
  private pickTerrain(): Cell | null {
    const t = this.terrain!, m = this.map;
    // with the caves open the cave floor is picked instead of the rock over it
    const under = this.viewLevel < 0 && this.cave ? this.cave.floor : null;
    // and wins over the rock rim in front of it, so a cell half hidden behind the rim can still be clicked
    const fort = this.fortress, hits = (list: THREE.Object3D[]) => this.raycaster.intersectObjects(list, false)
      .find((h) => !fort?.hides(Math.floor(h.point.x), Math.floor(h.point.z), h.point.y)); // a floor cut open lets the pointer through
    const hit = (under && this.raycaster.intersectObject(under, false)[0]) || hits([t.ground, ...(t.deck?.visible ? [t.deck] : []), ...(t.roof && !under ? [t.roof] : []), ...(fort ? [fort.floors] : [])]);
    if (!hit) return null;
    if (hit.object === fort?.floors) {
      const x = Math.floor(hit.point.x), y = Math.floor(hit.point.z), z = m.surfaces(x, y).find((k) => k && Math.abs(m.surfaceY(x, y, k) - hit.point.y) < 0.1);
      return z ? { x, y, z } : null;
    }
    const p = hit.point, n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
    let c: Cell = { x: Math.floor(p.x), y: Math.floor(p.z) };
    // The ends of the transverse planks overhang the single walkable lane.
    if (hit.object === t.deck && !m.hasDeck(c.x, c.y)) {
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
        const x = c.x + dx, y = c.y + dy;
        if (m.inBounds(x, y) && t.shape.ropeDeck.get(y * m.width + x)?.alongX === !!dy) return { x, y, z: 1 };
      }
    }
    if (Math.abs(n.y) < 0.5) {
      const a = { x: Math.floor(p.x + n.x * 0.02), y: Math.floor(p.z + n.z * 0.02) }, b = { x: Math.floor(p.x - n.x * 0.02), y: Math.floor(p.z - n.z * 0.02) };
      const h = (q: Cell) => (m.inBounds(q.x, q.y) ? t.shape.heightAt(q.x, q.y) : -9);
      c = h(a) >= h(b) ? a : b;
    }
    if (!m.inBounds(c.x, c.y)) return null;
    if ((hit.object === t.deck || hit.object === t.roof) && m.hasDeck(c.x, c.y)) c.z = 1;
    return c;
  }

  private pickHover(e: PointerEvent) { this.setHover(this.pick(e)); }

  /**
   * Keyboard cursor: moves the hover cell one square. Directions follow the camera's quarter turn,
   * axis-aligned so every square is reachable. Starts on the selected hero.
   */
  moveCursor(dir: 'up' | 'down' | 'left' | 'right'): Cell {
    const sel = this.selectedId ? this.units.get(this.selectedId)?.unit : undefined;
    const from = this.hoverCell ? { ...this.hoverCell } : (sel ? { x: sel.x, y: sel.y, z: sel.z } : { x: Math.round(this.target.x), y: Math.round(this.target.z) });
    if (this.hoverCell || sel) {
      const [dx, dy] = cursorStep(this.yawIndex, dir), level = this.map.surfaceLevel(from.x, from.y, from.z);
      from.x = THREE.MathUtils.clamp(from.x + dx, 0, this.map.width - 1);
      from.y = THREE.MathUtils.clamp(from.y + dy, 0, this.map.height - 1);
      // stay on the floor: of the surfaces stacked there, the one nearest in height
      const near = [...this.map.surfaces(from.x, from.y)].sort((a, b) => Math.abs(this.map.surfaceLevel(from.x, from.y, a) - level) - Math.abs(this.map.surfaceLevel(from.x, from.y, b) - level))[0];
      from.z = near || undefined;
    }
    this.setHover(from, true);
    if (this.target.distanceTo(new THREE.Vector3(from.x + 0.5, 0, from.y + 0.5)) > 4) void this.focusOn(from);
    return from;
  }
  get cursor() { return this.hoverCell; }

  /** Points at a cell from a menu, as the pointer would. */
  hint(c: Cell | null) { this.setHover(c && { x: c.x, y: c.y }); }

  private setHover(c: Cell | null, force = false) {
    if (!force && c?.x === this.hoverCell?.x && c?.y === this.hoverCell?.y && (c?.z ?? 0) === (this.hoverCell?.z ?? 0)) return;
    this.hoverCell = c;
    if (c && (c.z || this.map.terrainAt(c.x, c.y).kind !== 'wall')) {
      this.hoverMesh.position.copy(this.cellWorld(c, 0.018)).setY(this.markY(c) + 0.018 + this.proud);
      const slope = this.terrain?.shape.ropeDeck.get(c.y * this.map.width + c.x);
      this.hoverMesh.rotation.set(-Math.atan(slope?.dz ?? 0), 0, Math.atan(slope?.dx ?? 0));
      this.hoverMesh.visible = true;
    } else this.hoverMesh.visible = false;
    this.opts.onHover(c);
  }

  // ================================================================== loop
  private resize() {
    const w = this.container.clientWidth || 800, h = this.container.clientHeight || 600;
    this.renderer.setSize(w, h, false);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.composer?.setSize(w, h);
    this.camera.aspect = w / h;
    // The card scroll covers the bottom third: aim point sits 10 % above centre so the focused party stays clear of it.
    this.camera.setViewOffset(w, h, 0, h * 0.1, w, h);
  }

  private rests = pacer();
  private loop = (now = performance.now()) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (this.rests(now)) return;
    if (this.shaders === 'asked') return; // the first pass has put everything in its place; the next ones wait for the shaders
    this.clock.update();
    const elapsed = this.clock.getDelta();
    const dt = Math.min(0.05, elapsed) * this.timeScale + this.nudge;
    this.nudge = 0;
    this.onFrame?.(elapsed);
    const t = this.clock.getElapsed();
    this.fpsAcc.t += elapsed; this.fpsAcc.n++;
    if (this.fpsAcc.t >= 0.5) { this.fps = Math.round(this.fpsAcc.n / this.fpsAcc.t); this.fpsAcc = { t: 0, n: 0 }; }
    // keyboard pan
    const sp = dt * this.dist * 0.9;
    if (this.keys.has('w') || this.keys.has('arrowup')) this.pan(0, sp);
    if (this.keys.has('s') || this.keys.has('arrowdown')) this.pan(0, -sp);
    if (this.keys.has('a') || this.keys.has('arrowleft')) this.pan(-sp, 0);
    if (this.keys.has('d') || this.keys.has('arrowright')) this.pan(sp, 0);
    this.tween.update(dt);
    this.updateAim(dt);
    if (this.shakeT > 0) this.shakeT -= dt;
    if (this.matricesDirty) this.writeMatrices(dt);
    this.escort?.update(dt);
    this.helper?.update(dt);
    if (this.runaways.length) this.runaways = this.runaways.filter((r) => { const on = r.update(dt); if (!on) r.actor.dispose(); return on; });
    for (const e of this.hooded.values()) e.update(dt);
    for (const f of this.figures.values()) f.update(dt);
    for (const v of this.units.values()) {
      v.mini.update(dt, t);
      v.mini.root.visible = !this.levelHidden(v.unit) && !this.held.has(v.unit.id);
      v.bar.position.copy(v.mini.root.position).add(new THREE.Vector3(0, v.mini.height + 0.22, 0));
      v.bar.visible = !v.unit.dead && v.mini.root.visible && v.mini.root.scale.x > 0.5 &&
        (v.unit.side === 'enemy' || v.unit.hp < v.unit.maxHp || !!v.unit.statuses.length);
      v.aura.position.copy(v.mini.root.position);
      const foe = v.mini.root.userData['foe'] as THREE.Object3D | undefined;
      if (foe) foe.visible = !v.unit.dead;
      const lead = v.mini.root.userData['captain'] as THREE.Object3D | undefined;
      if (lead) lead.visible = !v.unit.dead;
    }
    const acting = this.selectedId ? this.units.get(this.selectedId) : undefined;
    this.active.visible = !!acting && acting.mini.root.visible && !acting.unit.dead;
    if (acting) {
      const [gem, ...round] = this.active.children as [THREE.Object3D, ...THREE.Object3D[]], r = baseRadius(acting.mini.kind);
      this.active.position.copy(acting.mini.root.position);
      const beat = this.opts.reducedMotion ? 0 : t;
      gem.position.y = acting.mini.height + 0.5 + Math.sin(beat * 2.4) * 0.04; gem.rotation.y = beat * 1.2;
      this.glow += ((acting.mini.busy ? 0 : 1) - this.glow) * Math.min(1, dt * (acting.mini.busy ? 14 : 5)); // the blow is what there is to see: the light sinks into the ring meanwhile
      for (const o of round) { o.scale.setScalar(r); if (o.name === 'curtain') { o.scale.y *= this.glow; o.visible = this.glow > .02; } }
    }
    for (const p of this.props.values()) {
      p.update(dt, t);
      for (const f of p.machine?.puffs.splice(0) ?? []) if (p.root.visible && !p.root.userData['hidden']) this.fx.plume(p.root.localToWorld(f.at), f.kind, f.size);
      if (this.map.def.storeyLevel != null) {
        const c = this.propCell.get(p);
        const covered = c && this.viewLevel === 1 && this.map.def.deck?.[c.y]?.[c.x] !== ' ';
        p.root.visible = this.staticKit.visible && !covered && !p.root.userData['hidden'];
      }
      if (this.fortress) p.root.visible = this.staticKit.visible && !p.root.userData['cut'] && !p.root.userData['hidden'];
      if (!p.root.visible || p.root.userData['hidden']) for (const l of p.lights) l.intensity = 0;
    }
    this.hangLoads(dt);
    this.shadowTick -= dt; this.shadowHot -= Math.min(dt, 0.1); // at least one redraw after the last move, however slow the frames
    // while something moves, every other frame: a whole forest is drawn again for them, half of the frame's triangles
    this.shadowRefresh = this.shadowTick <= 0 || !this.shadowRefresh && (this.shadowHot > 0 || this.acting > 0 || this.tween.busy || [...this.units.values()].some((u) => u.moving));
    if (this.shadowTick <= 0) this.shadowTick = 0.25;
    if (this.shadowRefresh && this.moon) this.moon.shadow.needsUpdate = true;
    this.updateLightPool(dt);
    for (const a of this.ambient) a.update(dt, t);
    this.font?.update(dt, t);
    for (const m of this.telegraphMeshes.values()) if (m.userData['blood']) (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 1 + 0.45 * Math.sin(t * 2.6); else (m.material as THREE.MeshBasicMaterial).opacity = m.userData['calm'] ? 0.7 : 0.55 + 0.35 * Math.sin(t * 6);
    if (this.lavaMesh) (this.lavaMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.0 + 0.25 * Math.sin(t * 1.7);
    (this.hoverMesh.material as THREE.MeshBasicMaterial).opacity = 0.75 + 0.25 * Math.sin(t * 5);
    updateWater(t);
    const seals = this.state ? Object.values(this.state.objects).filter((o) => o.kind === 'seal' && o.state === 'active').length : 0;
    updateRunes(t, seals / 2);
    if (this.water) {
      // a lever drains the flooded area: the surface sinks below the tiles
      const target = this.state?.flags['drained'] ? -0.2 : -0.045;
      this.water.position.y += (target - this.water.position.y) * Math.min(1, dt * 0.8);
    }
    this.architecture.update(t, this.water?.position.y ?? 0);
    this.fx.update(dt);
    this.updateArrival(dt);
    if (this.terrain) {
      // the view centre rides the ground; trees in front of it fold down; the sky stays centred on the eye
      const m = this.map, gx = THREE.MathUtils.clamp(Math.floor(this.target.x), 0, m.width - 1), gz = THREE.MathUtils.clamp(Math.floor(this.target.z), 0, m.height - 1);
      if (!this.arriving && (!this.tween.busy || this.aim)) this.target.y += (this.aimY(gx, gz) + this.lift - this.target.y) * Math.min(1, dt * 3);
      this.terrain.update(dt, t);
      for (const p of this.gorge?.torches ?? []) p.update(dt, t);
      for (const [id, l] of this.lanterns) { const v = this.units.get(id)!; l.update(dt, t, !v.unit.dead && !v.unit.downed && v.mini.root.visible, id === this.selectedId); }
      heightFog.time.value = t;
      this.showFloor(this.wantedFloor());
      if (this.fortress) this.aimFortress(dt, t);
      this.siege?.update(t, this.viewLevel < 0);
      if (this.cave) this.cave.update(t, this.camera.position, this.viewLevel < 0);
      const watch = [this.target.clone().setY(this.target.y + 0.5)];
      if (this.woodland && this.escort) watch.push(this.escort.actor.root.position.clone().setY(this.escort.actor.root.position.y + 0.5));
      for (const v of this.units.values()) if (!v.unit.dead && (this.woodland || this.vault || v.unit.side === 'hero' || v.unit.id === this.selectedId)) watch.push(v.mini.root.position.clone().setY(v.mini.root.position.y + 0.6));
      if (this.hoverCell) watch.push(this.cellWorld(this.hoverCell, 0.4));
      if (this.woodland) { for (const v of this.units.values()) this.layRings(v.mini.root); if (this.escort) this.layRings(this.escort.actor.root); }
      (this.vault ?? this.ruins)?.animate(t, this.scene, this.camera.position, this.opts.cutaway ? watch.slice(1) : [], [...this.props.values()].filter((p) => p.kind === 'vault_support').map((p) => p.root)); // all but the view's own centre
      this.surroundings?.update(t, this.camera.position, this.opts.cutaway ? watch : undefined);
      const near = this.viewLevel < 0 ? this.lowerSurrounds() : null, W = this.map.width;
      if (this.gorge) this.seeThrough();
      else if (this.terrain.occlude(this.camera.position, watch, near ? (x, y) => near[y * W + x] === 1 : undefined)) this.shadowHot = 0.2;
      if (this.sky && !this.env?.backdrop) { this.sky.position.copy(this.camera.position); ((this.sky.material as THREE.ShaderMaterial).uniforms['time']!).value = t; }
    }
    this.applyCamera();
    if (this.diorama) { const c = this.renderer.domElement; this.diorama.aim(this.camera, this.target, this.env!.post!.dof!, c.width, c.height); const u = this.diorama.uniforms; u['heat']!.value = this.vault?.sculpted && !this.opts.reducedMotion ? 55 / this.dist * c.height / 1080 : 0; u['time']!.value = t; }
    if (this.grade && !this.opts.reducedMotion) this.grade.uniforms['time']!.value = t % 60;
    this.updatePieces(); // the view centre pans every frame
    const ready = this.shadersReady();
    if (!this.curtain) { if (ready) this.draw(dt); }
    else if (loading) this.unseen = 'cold';
    // the heroes' entrance warms the board up by itself (prepareArrival); without one, all at once when the scenery is in, or it freezes as the film ends
    else if (ready && !this.held.size && this.unseen !== 'warm') {
      if (this.unseen === 'cold') { this.unseen = 'asked'; this.shaders = 'new'; }
      else { this.unseen = 'warm'; this.draw(dt); }
    }
  };

  /** How much of the way to what is looked at is kept clear of rock and trees (SECTION.uLens). */
  private lens = 0.55;

  /** Opens the castle for whoever is looked at: the selected figure's building, and anything standing before a hero or the figure in the middle of the view. */
  private aimFortress(dt: number, t: number) {
    const f = this.fortress!, look = this.camera.getWorldDirection(new THREE.Vector3());
    SECTION.uLens.value.set(look.x, look.y, look.z, look.dot(this.camera.position) + this.dist * this.lens);
    if ((this.aimIn -= dt) <= 0) {
      this.aimIn = 0.12;
      const watched: { cell: Cell; main: boolean }[] = [];
      // a floor picked by hand opens only for its own figures: one under the bridge must not take the bridge away
      const shows = (c: Cell) => this.floorView === 'auto' || this.map.floorOf(c.x, c.y, c.z) === this.floorView;
      if (this.viewLevel >= 0 && this.opts.cutaway) {
        for (const { unit: u } of this.units.values()) if (!u.dead && !u.hidden && shows(u) && (u.side === 'hero' || u.id === this.selectedId || Math.hypot(u.x + 0.5 - this.target.x, u.y + 0.5 - this.target.z) < 1.2)) watched.push({ cell: u, main: u.id === this.selectedId });
        if (this.hoverCell && shows(this.hoverCell) && this.fog[this.hoverCell.y * this.map.width + this.hoverCell.x]) watched.push({ cell: this.hoverCell, main: false });
      }
      f.aim(this.viewLevel < 0 ? -1 : typeof this.floorView === 'number' && this.floorView !== Math.max(...this.map.floors()) ? this.floorView : null, watched, this.camera.position, this.state, this.opts.reducedMotion);
      for (const [p, c] of this.propCell) { const z = this.map.surfaces(c.x, c.y).some((k) => Math.abs(this.cellY(c.x, c.y, k) - p.root.position.y) < 0.2); if (z) p.root.userData['cut'] = f.hides(c.x, c.y, p.root.position.y + (p.root.userData['bars'] && p.root.userData['state'] === 'open' ? 2.3 : 0.2)) || this.camera.position.distanceTo(p.root.position) < this.dist / 2; } // raised bars go with the wall that holds them; so does what stands right before the lens
      const b = this.siege?.bell;
      if (b) for (const m of this.siege!.group.children) if (m.name === 'siege-great_bell') m.visible = !f.hides(Math.round(b.x), Math.round(b.y), this.cellY(Math.round(b.x), Math.round(b.y), b.z) + 0.2);
    }
    if (f.update(dt, t)) this.shadowHot = 0.2;
    if (this.floorView !== this.overlaidOn && this.aimIn === 0.12) { this.overlaidOn = this.floorView; this.setOverlay(this.overlaid); }
  }

  /** What arrives after the board is built stays out of sight until its shaders are: its first frame would freeze the page otherwise. */
  private warm(group: THREE.Object3D) {
    const show = () => { group.visible = true; this.shadowHot = 0.5; };
    if (this.disposed || this.gpu) return show();
    group.visible = false;
    this.renderer.setRenderTarget(this.composer?.renderTarget2 ?? null);
    void this.renderer.compileAsync(group, this.camera, this.scene).then(show, show);
    this.renderer.setRenderTarget(null);
  }

  /** On a bank a level ring sinks on one side: it leans with the land under the figure. */
  private layRings(root: THREE.Object3D) {
    const { x, z } = root.position, was = root.userData['laid'] as [number, number, number] | undefined, yaw = root.rotation.y;
    if (was && was[0] === x && was[1] === z && was[2] === yaw) return;
    root.userData['laid'] = [x, z, yaw];
    const d = 0.3, tilt = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(this.landAt(x - d, z) - this.landAt(x + d, z), 2 * d, this.landAt(x, z - d) - this.landAt(x, z + d)).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw));
    root.traverse((o) => { if ((o as THREE.Mesh).geometry?.type === 'RingGeometry') o.quaternion.copy(tilt); });
  }

  /** What stands before the view centre, the hero in play, the cursor and the figures nearest the centre melts (roots.ts, xray). */
  private seeThrough() {
    xray.eye.value.copy(this.camera.position);
    xray.board.value.set(this.opts.cutaway ? this.map.width : 0, this.map.height);
    const spots: [THREE.Vector3, number][] = [[this.target, 2.4]];
    const sel = this.selectedId ? this.units.get(this.selectedId) : undefined;
    if (sel) spots.push([sel.mini.root.position, 1.5]);
    if (this.hoverCell) spots.push([this.cellWorld(this.hoverCell, 0), 1.2]);
    const rest = [...this.units.values()].filter((v) => v !== sel && !v.unit.dead).sort((a, b) => a.mini.root.position.distanceToSquared(this.target) - b.mini.root.position.distanceToSquared(this.target));
    for (const v of rest) spots.push([v.mini.root.position, 1.3]);
    xray.spots.value.forEach((s, i) => { const p = spots[i]; if (p) s.set(p[0].x, p[0].y + 0.5, p[0].z, this.opts.cutaway ? p[1] : 0); else s.w = 0; });
  }

  private shaders: 'new' | 'asked' | 'ready' = 'new';
  /** Asks for every shader at once, so the driver builds them in parallel: met one by one in the first frame they freeze the page for many seconds. */
  private shadersReady() {
    if (this.shaders === 'new' && !this.gpu) {
      this.shaders = 'asked';
      const done = () => { this.shaders = 'ready'; };
      requestAnimationFrame(() => { // the figures are put on the board right after it is built
        if (this.disposed) return;
        this.renderer.setRenderTarget(this.composer?.renderTarget2 ?? null); // the shaders differ with what they draw into
        void this.renderer.compileAsync(this.scene, this.camera).then(done, done);
        this.renderer.setRenderTarget(null);
        setTimeout(done, 20_000);
      });
    }
    return this.gpu || this.shaders === 'ready';
  }

  /** One frame through whichever path this board uses (art/scripts/bench.mjs calls it too). */
  draw(dt = 1 / 60) {
    if (this.gpu && !this.gpuReady) return;
    if (this.pipeline) this.pipeline.render();
    else if (this.composer) { const c = this.composer; this.renderer.info.reset(); c.readBuffer = c.renderTarget2; c.writeBuffer = c.renderTarget1; c.render(dt); } // an odd number of effects would leave them swapped
    else this.renderer.render(this.scene, this.camera);
  }

  /** Renders a hero miniature to an image for HUD portraits (real model, not an illustration). */
  static renderPortraits(kinds: MiniatureKind[], size = 160): Record<string, string> {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(size, size, false);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    const out: Record<string, string> = {};
    for (const k of kinds) {
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffe8d0, 0x302020, 1.2));
      const key = new THREE.DirectionalLight(0xffd9a0, 2.6);
      key.position.set(1.5, 2.5, 2.5);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x8fb0ff, 1.6);
      rim.position.set(-2, 1.5, -2);
      scene.add(rim);
      const mini = createMiniature(k, { quality: 'high' });
      mini.update(0, 0.5);
      scene.add(mini.root);
      const h = mini.height;
      const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 20);
      cam.position.set(0.35 * h, h * 0.92, 1.25 * h);
      cam.lookAt(0, h * 0.74, 0);
      r.render(scene, cam);
      out[k] = r.domElement.toDataURL('image/png');
      mini.dispose();
    }
    r.dispose();
    r.forceContextLoss();
    return out;
  }

  dispose() {
    if (this.arrival) { this.arrival.end(); this.dropArrival(); }
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect();
    window.removeEventListener('keydown', this.keyDown);
    window.removeEventListener('keyup', this.keyUp);
    this.contour?.dispose();
    // Cached art outlives this board; its 'dispose' listeners point at this renderer and would keep the whole board alive.
    // Runs first: the unit and prop disposers below take their meshes out of the scene.
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const mat of [m.material].flat()) {
        if (!mat) continue;
        mat.dispose();
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
      }
    });
    for (const v of this.units.values()) v.mini.dispose();
    for (const p of this.props.values()) p.dispose();
    for (const a of this.ambient) a.dispose();
    this.grid.geometry.dispose();
    this.art.dispose();
    this.architecture.dispose();
    this.cave?.dispose();
    for (const m of this.floodSheets.children) (m as THREE.Mesh).geometry.dispose();
    this.cutRoof.dispose();
    this.escort?.dispose();
    this.helper?.dispose();
    this.runaways.forEach((r) => r.actor.dispose());
    for (const e of this.hooded.values()) e.dispose();
    this.hooded.clear();
    for (const f of this.figures.values()) f.dispose();
    this.terrain?.dispose();
    this.fortress?.dispose();
    this.fort?.dispose();
    this.vault?.dispose();
    this.ruins?.dispose();
    this.surroundings?.dispose();
    if (this.sky) { this.sky.geometry.dispose(); (this.sky.material as THREE.Material).dispose(); }
    for(const m of [this.floorDry,this.floorWet,this.cornice,this.walls]) {m.geometry.dispose();m.dispose();}
    for(const m of [this.floorDry,this.floorWet,this.walls,this.cornice]) (m.material as THREE.Material).dispose();
    for (const g of this.zoneMeshes.values()) disposeZone(g);
    this.fx.dispose();
    this.scene.environment?.dispose();
    this.composer?.dispose();
    this.pipeline?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
