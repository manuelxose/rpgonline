import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import {
  AUTO_GROUND, DRAFT_MAP_ID, ENEMIES, createGame, paintPath, paintRiver, OUTDOOR_PRESETS, GROUNDS, FLOOR_NAMES, MAPS, ROOF_CLEARANCE, dig, floorName, levelChar, paintStorey, readPath, toggleCell, edgeKey, outdoorBlank, outerEdges, paintLayer, registerMap, sculpt,
  validateEnvironment, validateMapDef, walkableFromStart,
  GameMap, type Cell, type EnvironmentDef, type MapDef, type MapObject, type SculptOp, type UndergroundEnvironment,
} from '@aoth/game-core';
import { SessionService } from '../core/session';
import { graphicsPreset } from '../core/settings';
import { BoardRenderer } from '../render/board';
import { EditorEnvironment, type ContourBrush } from './editor-environment';
import { EditorSiege, type SiegeMode, type SiegeTool } from './editor-siege';
import { KIT } from '../render/art/siege';

/**
 * Dev-only world creator (never in production builds: AppComponent imports it lazily behind DEV).
 * Paints the same ASCII layout the maps use, sculpts heights, paints ground and decks, edits the outdoor environment,
 * places spawns and enemies, edits areas, validates live with `validateMapDef` (the rules the map tests use), shows what a
 * hero can walk to, undoes and redoes, and plays the draft on the real board. Shipped scenarios load here as plain MapDefs.
 * Spanish only, like the debug panel.
 */
const KEY = 'aoth.editor.v1';
const LEGEND: { ch: string; label: string; color: string }[] = [
  { ch: '#', label: 'Muro', color: '#2a2328' }, { ch: '.', label: 'Suelo', color: '#6b6258' }, { ch: '~', label: 'Agua profunda', color: '#2d5a78' },
  { ch: '=', label: 'Pasarela', color: '#7d6a4e' }, { ch: 'R', label: 'Runa', color: '#5b4a8a' }, { ch: 's', label: 'Escalera', color: '#8a7d6a' },
  { ch: 'P', label: 'Columna', color: '#4a4248' }, { ch: 'T', label: 'Estatua', color: '#585058' }, { ch: ',', label: 'Escombros', color: '#55504a' },
  { ch: 'F', label: 'Brasero', color: '#a0522d' }, { ch: 'K', label: 'Trono', color: '#7a5a20' }, { ch: 'D', label: 'Puerta', color: '#8b5a2b' },
  { ch: 'G', label: 'Reja (1)', color: '#9a9aa8' }, { ch: 'O', label: 'Sello (2)', color: '#b04ad0' }, { ch: 'L', label: 'Palanca (en muro)', color: '#c0a040' },
  { ch: 'C', label: 'Cofre', color: '#c8962a' }, { ch: 'X', label: 'Cofre trampa', color: '#c86a2a' }, { ch: 'S', label: 'Sarcófago', color: '#8a8078' },
  { ch: 'B', label: 'Barril', color: '#7a4a2a' }, { ch: 'H', label: 'Santuario', color: '#3aa070' }, { ch: '^', label: 'Trampa oculta', color: '#8a3a3a' },
  { ch: 'Y', label: 'Árbol', color: '#2f5a2a' }, { ch: '&', label: 'Espesura', color: '#1f3a1c' }, { ch: 'o', label: 'Roca', color: '#6a6660' },
  { ch: 'w', label: 'Agua honda', color: '#1d3f5c' }, { ch: ':', label: 'Piedra de paso (salto con Instinto)', color: '#7d8488' }, { ch: '$', label: 'Agua honda con algo hundido', color: '#2b5470' }, { ch: '|', label: 'Cascada (donde cae)', color: '#cfe3ea' }, { ch: '/', label: 'Rampa', color: '#9a8a62' }, { ch: 'b', label: 'Obstáculo bajo', color: '#6a5030' },
  { ch: '_', label: 'Foso', color: '#151012' }, { ch: '%', label: 'Lava', color: '#c0401a' }, { ch: 'Z', label: 'Salida', color: '#3a8aa0' },
  { ch: '>', label: 'Bajada (cripta / nivel inferior)', color: '#3b3346' }, { ch: '<', label: 'Subida (torre / nivel superior)', color: '#c9b98a' }, { ch: ' ', label: 'Vacío (aire entre isletas)', color: '#0c0d12' },
];
const GROUND_COLOR: Record<string, string> = { g: '#5d7a3a', d: '#7a5f3e', m: '#4e3d2c', r: '#77736c', v: '#8b8474', s: '#9a8f7c', f: '#4a4a2a', w: '#3e5a5a' };
const GROUND_CH = Object.fromEntries(Object.entries(GROUNDS).map(([ch, id]) => [id, ch]));
const GROUND_LABEL: Record<string, string> = { grass: 'Hierba', dirt: 'Tierra', mud: 'Barro', rock: 'Roca', gravel: 'Grava', stone: 'Piedra', forest_floor: 'Hojarasca', wet: 'Orilla mojada' };
type Mode = 'paint' | 'height' | 'ground' | 'deck' | 'under' | 'env' | SiegeMode;
const SIEGE_MODES: SiegeMode[] = ['floors', 'links', 'things', 'siege', 'events'];
const LIBRARY = 'aoth.editor.library.v1';
const HISTORY = 100;
/** Lighter with each height level so relief reads at a glance. */
function shade(hex: string, level: number): string {
  const k = Math.max(0.2, Math.min(1.5, 0.55 + level * 0.11 - Math.max(0, level - 6) * 0.08)), n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.round(Math.min(255, v * k)).toString(16).padStart(2, '0');
  return `#${c(n >> 16)}${c((n >> 8) & 255)}${c(n & 255)}`;
}
const COLOR = Object.fromEntries(LEGEND.map((l) => [l.ch, l.color]));
type Tool = ContourBrush | SiegeTool | { kind: 'river' } | { kind: 'path' } | { kind: 'char'; ch: string } | { kind: 'hero'; i: number } | { kind: 'enemy'; defId: string } | { kind: 'reinf' } | { kind: 'erase' };

function blank(): MapDef {
  const w = 24, h = 18;
  return {
    id: 'nueva_mazmorra', name: 'Nueva mazmorra', intro: 'Descendéis a un lugar olvidado.',
    rows: Array.from({ length: h }, (_, y) => (y === 0 || y === h - 1 ? '#'.repeat(w) : `#${'.'.repeat(w - 2)}#`)),
    areas: [{ id: 'inicio', name: 'Entrada', rect: { x0: 1, y0: 1, x1: 22, y1: 16 } }],
    startArea: 'inicio', keyArea: 'inicio', bossArea: 'inicio',
    heroSpawns: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 }],
    enemies: [], reinforcementSpawns: [], loot: {}, decor: [],
    objectives: [{ id: 'explore', text: 'Encuentra la cámara clave', total: 1 }, { id: 'seals', text: 'Activa los dos sellos', total: 2 }, { id: 'boss', text: 'Derrota al guardián', total: 1 }],
  };
}

function parseDraft(text: string, imported = false): MapDef {
  const d = JSON.parse(text) as MapDef;
  if (!Array.isArray(d.rows) || !Array.isArray(d.areas)) throw new Error('Faltan rows o areas.');
  d.underground ??= structuredClone(MAPS[d.id]?.underground);
  // Saved drafts may still have orphaned contour modules after painting terrain.
  if (imported) {
    const errors = validateEnvironment(d.underground, d.rows);
    if (errors.length) throw new Error(errors.join(' '));
  }
  return d;
}

function load(): MapDef {
  try { const raw = localStorage.getItem(KEY); if (raw) return parseDraft(raw); } catch { /* corrupt draft: start from the crypt */ }
  return structuredClone(MAPS['crypt_of_ashes']!);
}

@Component({
  selector: 'aoth-editor',
  imports: [EditorEnvironment, EditorSiege],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:pointerup)': 'painting = false', '(document:keydown)': 'keys($event)' },
  template: `
  <div class="editor" data-testid="editor">
    <header class="ed-top">
      <h1>Creador de mundos <small>solo desarrollo</small></h1>
      <label>Cargar <select data-testid="ed-load" (change)="loadFrom($any($event.target).value); $any($event.target).value = ''">
        <option value="">—</option><option value="__blank">Mazmorra vacía 24×18</option><option value="__outdoor">Exterior vacío 32×24</option>
        @for (m of shipped; track m.id) { <option [value]="m.id">{{ m.name }}</option> }
        @for (m of library(); track m.id) { <option [value]="'__own:' + m.id">★ {{ m.name }}</option> }
      </select></label>
      <label>Id <input [value]="def().id" (change)="patch({ id: $any($event.target).value.trim() })" /></label>
      <label>Nombre <input [value]="def().name" (change)="patch({ name: $any($event.target).value })" /></label>
      <span class="grow"></span>
      <button class="btn small ghost" data-testid="ed-undo" title="Deshacer (Ctrl+Z)" [disabled]="!undoStack().length" (click)="undo()">↶</button>
      <button class="btn small ghost" data-testid="ed-redo" title="Rehacer (Ctrl+Y)" [disabled]="!redoStack().length" (click)="redo()">↷</button>
      <button class="btn small ghost" data-testid="ed-view3d" [class.on]="view3d()" (click)="view3d.set(!view3d())">Vista 3D</button>
      <button class="btn small" data-testid="ed-play" [disabled]="problems().length > 0" (click)="play()">Probar en el tablero</button>
      <button class="btn small ghost" data-testid="ed-save" title="Guardar en la biblioteca de este navegador" (click)="save()">{{ saved() ? 'Guardado' : 'Guardar' }}</button>
      <button class="btn small ghost" data-testid="ed-duplicate" title="Seguir en una copia con otro id" (click)="duplicate()">Duplicar</button>
      <button class="btn small ghost" (click)="copy()">{{ copied() ? 'Copiado' : 'Copiar JSON' }}</button>
      <button class="btn small ghost" (click)="download()">Descargar .json</button>
      <label class="btn small ghost">Importar .json<input type="file" accept=".json,application/json" hidden (change)="upload($event)" /></label>
      <button class="btn small ghost" (click)="go()('menu')">Menú</button>
    </header>
    <div class="ed-body">
      <aside class="ed-tools">
        <div class="ed-modes">
          @for (m of modes; track m.id) { <button [class.on]="mode() === m.id" [attr.data-testid]="'ed-mode-' + m.id" (click)="setMode(m.id)">{{ m.label }}</button> }
        </div>
        @if (mode() !== 'env' && (!panel() || mode() === 'floors')) {
          <div class="ed-brush">
            <label>Pincel {{ radius() * 2 + 1 }}×{{ radius() * 2 + 1 }} <input type="range" min="0" max="4" data-testid="ed-radius" [value]="radius()" (input)="radius.set(+$any($event.target).value)" /></label>
            @if (mode() === 'height') { <label>Fuerza {{ strength() }} <input type="range" min="1" max="3" [value]="strength()" (input)="strength.set(+$any($event.target).value)" /></label> }
          </div>
        }
        @if (panel(); as p) { <aoth-editor-siege [def]="def()" [mode]="p" [tool]="siegeTool()" (toolChange)="tool.set($event)" (edit)="edit($event)" /> }
        @switch (mode()) {
          @case ('paint') {
            <h3>Pinceles de terreno</h3>
            <div class="ed-legend">
              <button [class.on]="tool().kind === 'river'" data-testid="ed-tool-river" (click)="tool.set({ kind: 'river' })"><i [style.background]="color('~')">≈</i>Río (orillas solas)</button>
              <button [class.on]="tool().kind === 'path'" data-testid="ed-tool-path" (click)="tool.set({ kind: 'path' })"><i [style.background]="groundColor.d">╱</i>Camino (despeja el paso)</button>
            </div>
            <p class="ed-hint">Arrastra para trazarlos; el pincel marca el ancho. El suelo de alrededor se deduce solo.</p>
            <h3>Terreno y objetos</h3>
            <div class="ed-legend">
              @for (l of legend; track l.ch) {
                <button [class.on]="isTool('char', l.ch)" [attr.data-testid]="'ed-tool-' + l.ch" (click)="tool.set({ kind: 'char', ch: l.ch })">
                  <i [style.background]="l.color">{{ l.ch }}</i>{{ l.label }}</button>
              }
            </div>
            <h3>Unidades</h3>
            <div class="ed-legend">
              @for (i of [0, 1, 2, 3]; track i) { <button [class.on]="isTool('hero', i)" (click)="tool.set({ kind: 'hero', i })"><i class="hero">{{ i + 1 }}</i>Salida héroe {{ i + 1 }}</button> }
              <button [class.on]="tool().kind === 'enemy'" [attr.data-testid]="'ed-tool-enemy'" (click)="tool.set({ kind: 'enemy', defId: enemyDef() })"><i class="foe">E</i>Enemigo:</button>
              <select (change)="enemyDef.set($any($event.target).value); tool.set({ kind: 'enemy', defId: enemyDef() })">
                @for (e of enemyDefs; track e.id) { <option [value]="e.id" [selected]="e.id === enemyDef()">{{ e.name }}{{ e.boss ? ' (jefe)' : '' }}</option> }
              </select>
              <button [class.on]="tool().kind === 'reinf'" (click)="tool.set({ kind: 'reinf' })"><i class="foe">r</i>Refuerzo del jefe</button>
              <button data-testid="ed-tool-erase" [class.on]="tool().kind === 'erase'" (click)="tool.set({ kind: 'erase' })"><i>✕</i>Quitar unidad</button>
            </div>
          }
          @case ('height') {
            <h3>Alturas (0–35, {{ levelHeight }} m por nivel)</h3>
            <div class="ed-legend">
              @for (o of sculpts; track o.id) { <button [class.on]="sculptOp() === o.id" [attr.data-testid]="'ed-sculpt-' + o.id" (click)="sculptOp.set(o.id)"><i>{{ o.icon }}</i>{{ o.label }}</button> }
            </div>
            <p class="ed-hint">Un paso sube 1 nivel; escaleras (s) y rampas (/) suben 2; más es un acantilado. Allanar iguala a la altura donde empieza el trazo.</p>
          }
          @case ('ground') {
            <h3>Suelo (solo aspecto)</h3>
            <p class="ed-hint">Automático: orilla junto al agua, hojarasca bajo los árboles, grava junto a la roca. Lo demás lo fuerza.</p>
            <div class="ed-legend">
              @for (g of grounds; track g.ch) { <button [class.on]="groundCh() === g.ch" [attr.data-testid]="'ed-ground-' + g.ch" (click)="groundCh.set(g.ch)"><i [style.background]="g.color">{{ g.ch }}</i>{{ g.label }}</button> }
            </div>
          }
          @case ('deck') {
            <h3>Nivel 1 (tableros: puentes, atalayas)</h3>
            <div class="ed-legend">
              @for (l of deckLevels; track l) { <button [class.on]="deckCh() === l" [attr.data-testid]="'ed-deck-' + l" (click)="deckCh.set(l)"><i>{{ l }}</i>Tablero a nivel {{ l }}</button> }
              <label class="ed-row">Otro nivel (3–35) <input type="number" min="3" max="35" data-testid="ed-deck-level" (change)="deckCh.set(levelChar(+$any($event.target).value))" /></label>
              <button [class.on]="deckCh() === '.'" (click)="deckCh.set('.')"><i>✕</i>Quitar tablero</button>
            </div>
            <p class="ed-hint">Una segunda superficie transitable sobre el suelo. Tiene que pasar 3 niveles por encima del suelo transitable. Se sube a ella desde una casilla de su misma altura o con escalera o rampa.</p>
          }
          @case ('under') {
            <h3>Nivel −1 (subsuelo)</h3>
            <div class="ed-legend">
              @for (l of underDepths; track l) { <button [class.on]="underCh() === l" [attr.data-testid]="'ed-under-' + l" (click)="underCh.set(l)"><i>−{{ l }}</i>Excavar {{ l }} niveles bajo el suelo</button> }
              <button [class.on]="underCh() === '.'" data-testid="ed-under-fill" (click)="underCh.set('.')"><i>✕</i>Rellenar</button>
            </div>
            <p class="ed-hint">Excava el nivel −1 bajo el suelo, sin subir el terreno: el suelo queda como roca transitable encima y la casilla baja por debajo de él, bajo 0 si hace falta (a = −1 … i = −9 en las alturas). Mínimo {{ roofClearance }} niveles, para que quepa una figura de pie; nunca bajo un tablero. Se entra por una escalera desde el aire libre.</p>
          }
          @case ('env') {
            <h3>Entorno exterior</h3>
            @if (env(); as e) {
              <label class="ed-row">Preajuste <select data-testid="ed-preset" (change)="applyPreset($any($event.target).value); $any($event.target).value = ''">
                <option value="">—</option>@for (p of presets; track p.id) { <option [value]="p.id">{{ p.name }}</option> }
              </select></label>
              <h3>Sol o luna</h3>
              <label class="ed-row">Acimut {{ e.sun.azimuth }}° <input type="range" min="0" max="360" [value]="e.sun.azimuth" (change)="setEnv('sun', 'azimuth', +$any($event.target).value)" /></label>
              <label class="ed-row">Elevación {{ e.sun.elevation }}° <input type="range" min="3" max="85" [value]="e.sun.elevation" (change)="setEnv('sun', 'elevation', +$any($event.target).value)" /></label>
              <label class="ed-row">Intensidad {{ e.sun.intensity }} <input type="range" min="0" max="6" step="0.1" [value]="e.sun.intensity" (change)="setEnv('sun', 'intensity', +$any($event.target).value)" /></label>
              <label class="ed-row">Color <input type="color" [value]="e.sun.color" (change)="setEnv('sun', 'color', $any($event.target).value)" /></label>
              <h3>Cielo, ambiente y niebla</h3>
              <label class="ed-row">Cénit <input type="color" [value]="e.sky.zenith" (change)="setEnv('sky', 'zenith', $any($event.target).value)" /> Horizonte <input type="color" [value]="e.sky.horizon" (change)="setEnv('sky', 'horizon', $any($event.target).value)" /></label>
              <label class="ed-row">Ambiente {{ e.ambient.intensity }} <input type="range" min="0" max="2" step="0.05" [value]="e.ambient.intensity" (change)="setEnv('ambient', 'intensity', +$any($event.target).value)" /></label>
              <label class="ed-row">Niebla <input type="color" [value]="e.fog.color" (change)="setEnv('fog', 'color', $any($event.target).value)" /> {{ e.fog.density }} <input type="range" min="0" max="0.03" step="0.0005" [value]="e.fog.density" (change)="setEnv('fog', 'density', +$any($event.target).value)" /></label>
              <label class="ed-row">Niebla baja {{ e.heightFog?.density ?? 0 }} <input type="range" min="0" max="1" step="0.02" [value]="e.heightFog?.density ?? 0" (change)="setEnv('heightFog', 'density', +$any($event.target).value)" /></label>
              <h3>Alrededores</h3>
              <label class="ed-check"><input type="checkbox" data-testid="ed-backdrop" [checked]="!!e.backdrop" (change)="toggleBackdrop($any($event.target).checked)" /> Fondo pintado (el mundo visto desde arriba)</label>
              @if (e.backdrop; as bd) {
                <label class="ed-row">Pintura de abajo <input [value]="bd.below" (change)="setEnv('backdrop', 'below', $any($event.target).value.trim())" /></label>
                <label class="ed-row">Cielo <input [value]="bd.sky" (change)="setEnv('backdrop', 'sky', $any($event.target).value.trim())" /></label>
                <label class="ed-row">Giro {{ bd.rotation ?? 0 }}° <input type="range" min="-180" max="180" [value]="bd.rotation ?? 0" (change)="setEnv('backdrop', 'rotation', +$any($event.target).value)" /></label>
                <label class="ed-row">Escala {{ bd.scale ?? 1 }} <input type="range" min="0.5" max="2" step="0.05" [value]="bd.scale ?? 1" (change)="setEnv('backdrop', 'scale', +$any($event.target).value)" /></label>
                <p class="ed-hint">Con fondo pintado el tablero flota como un diorama sobre la pintura del valle (con paralaje al mover la cámara); no se dibujan el valle 3D, las montañas ni las ruinas.</p>
              }
              <label class="ed-row">Paisaje <select data-testid="ed-terrain" (change)="setEnv('surroundings', 'terrain', $any($event.target).value)">@for (t of landscapes; track t[0]) { <option [value]="t[0]" [selected]="t[0] === e.surroundings.terrain">{{ t[1] }}</option> }</select></label>
              <label class="ed-row">Árboles {{ e.surroundings.trees }} <input type="range" min="0" max="1" step="0.05" [value]="e.surroundings.trees" (change)="setEnv('surroundings', 'trees', +$any($event.target).value)" /></label>
              <label class="ed-check"><input type="checkbox" [checked]="e.surroundings.mountains" (change)="setEnv('surroundings', 'mountains', $any($event.target).checked)" /> Montañas</label>
              <label class="ed-check"><input type="checkbox" [checked]="e.surroundings.ruins" (change)="setEnv('surroundings', 'ruins', $any($event.target).checked)" /> Ruinas lejanas</label>
              <h3>Partículas</h3>
              @for (p of particleKinds; track p.id) { <label class="ed-check"><input type="checkbox" [checked]="e.particles.includes(p.id)" (change)="toggleParticle(p.id, $any($event.target).checked)" /> {{ p.label }}</label> }
              <h3>Imagen</h3>
              <label class="ed-row">Exposición {{ e.grading.exposure }} <input type="range" min="0.4" max="2" step="0.05" [value]="e.grading.exposure" (change)="setEnv('grading', 'exposure', +$any($event.target).value)" /></label>
              @for (k of postKeys; track k.id) {
                <label class="ed-row">{{ k.label }} {{ e.post?.[k.id] ?? k.def }} <input type="range" [min]="k.min" [max]="k.max" step="0.01" [value]="e.post?.[k.id] ?? k.def" (change)="setEnv('post', k.id, +$any($event.target).value)" /></label>
              }
              <button class="btn small ghost" (click)="patch({ environment: undefined })">Quitar entorno (mazmorra)</button>
            } @else {
              <p class="ed-hint">Este mapa es una mazmorra. Con entorno se dibuja al aire libre: terreno, cielo, valle alrededor, niebla y etalonaje.</p>
              <button class="btn small" data-testid="ed-add-env" (click)="applyPreset('forest_day')">Añadir entorno de bosque</button>
            }
          }
        }
        @if (mode() === 'paint' || panel()) {
          <label class="ed-row">Planta donde se coloca <select data-testid="ed-floor" (change)="floor.set(+$any($event.target).value)">@for (z of storeys(); track z.z) { <option [value]="z.z" [selected]="z.z === floor()">{{ z.name }}</option> }</select></label>
          @if (picking(); as l) { <p class="ed-hint" data-testid="ed-picking">Pinchando casillas para «{{ l }}»: en la rejilla o en la vista 3D.</p> }
        }
        <h3>Vista</h3>
        <p class="ed-hint" data-testid="ed-floors">Plantas: {{ floorsLabel() }}. Borde discontinuo dorado: nivel 1 (tablero). Borde violeta rayado: nivel −1 (subsuelo bajo roca).</p>
        <label class="ed-check"><input type="checkbox" data-testid="ed-show-reach" [checked]="showReach()" (change)="showReach.set($any($event.target).checked)" /> Marcar lo que queda sin acceso</label>
        @if (showReach()) { <p class="ed-hint">Rojo: suelo transitable al que no se llega desde la salida 1. Naranja: tablero sin acceso.</p> }
      </aside>

      <div class="ed-stage" [class.split]="view3d()">
      <section class="ed-grid" [style.--w]="width()" [style.--h]="def().rows.length" (pointerleave)="painting = false">
        @for (c of cells(); track c.k) {
          <div class="ed-cell" [class.deck]="c.deck" [class.under]="c.under" [class.faded]="c.faded" [style.background]="c.bg" [style.box-shadow]="c.shadow" [title]="c.title"
            [attr.data-testid]="'ed-cell-' + c.x + '-' + c.y" (pointerdown)="start(c.x, c.y); $event.preventDefault()" (pointerenter)="painting && drag(c.x, c.y)">
            <span>{{ c.label }}</span></div>
        }
        @if (panel() && wires().length) {
          <svg class="ed-wires" [attr.viewBox]="'0 0 ' + width() + ' ' + def().rows.length" preserveAspectRatio="none" aria-hidden="true">
            @for (w of wires(); track $index) { <line [attr.x1]="w.x1" [attr.y1]="w.y1" [attr.x2]="w.x2" [attr.y2]="w.y2" [attr.stroke]="w.color" [attr.stroke-dasharray]="w.dash" /> }
          </svg>
        }
      </section>
      @if (view3d()) {
        <div class="ed-view3d" data-testid="ed-view3d-pane">
          <div #view3dHost class="ed-view3d-host"></div>
          <p class="ed-view3d-note">{{ previewError() ? 'Este mapa aún no se puede montar en 3D: revisa los problemas.' : 'Arrastra con el botón derecho para girar, rueda para acercar, WASD para moverte.' }}</p>
        </div>
      }
      </div>

      <aside class="ed-side">
        @if (storageError()) { <p role="alert">No se pudo guardar el borrador local. Descarga el JSON antes de salir.</p> }
        <h3>Problemas ({{ problems().length }})</h3>
        <ul class="ed-problems" data-testid="ed-problems">
          @for (p of problems(); track $index) { <li>{{ p }}</li> } @empty { <li class="ok">Mazmorra válida.</li> }
        </ul>
        @if (!env()) { <aoth-editor-environment [env]="underground()" [painting]="tool().kind === 'contour'"
          (brush)="tool.set($event)" (changed)="patch({ underground: $event })" /> }
        <h3>Áreas</h3>
        @for (a of def().areas; track $index; let i = $index) {
          <div class="ed-area" [style.border-color]="areaColor(i)">
            <input class="id" [value]="a.id" (change)="setArea(i, { id: $any($event.target).value.trim() })" />
            <input class="nm" [value]="a.name" (change)="setArea(i, { name: $any($event.target).value })" />
            @for (k of rectKeys; track k) { <label>{{ k }}<input type="number" [value]="a.rect[k]" (change)="setRect(i, k, +$any($event.target).value)" /></label> }
            <button class="icon-btn" title="Quitar área" (click)="removeArea(i)">✕</button>
          </div>
        }
        <button class="btn small ghost" (click)="addArea()">Añadir área</button>
        <div class="ed-roles">
          @for (r of roles; track r.key) {
            <label>{{ r.label }} <select (change)="patch(role(r.key, $any($event.target).value))">
              @for (a of def().areas; track a.id) { <option [value]="a.id" [selected]="a.id === def()[r.key]">{{ a.id }}</option> }
            </select></label>
          }
        </div>
        <h3>JSON completo <small>(botín, decoración, objetivos, textos)</small></h3>
        <textarea #js class="ed-json" spellcheck="false" [value]="json()"></textarea>
        <button class="btn small ghost" (click)="applyJson(js.value)">Aplicar JSON</button>
        @if (jsonError(); as e) { <p class="warn">{{ e }}</p> }
      </aside>
    </div>
  </div>`,
})
export class EditorComponent {
  private session = inject(SessionService);
  readonly go = input.required<(screen: 'menu' | 'game') => void>();
  readonly legend = LEGEND;
  readonly shipped = Object.values(MAPS).filter((m) => m.id !== DRAFT_MAP_ID);
  readonly enemyDefs = Object.values(ENEMIES);
  readonly rectKeys = ['x0', 'y0', 'x1', 'y1'] as const;
  readonly roles = [{ key: 'startArea', label: 'Inicio' }, { key: 'keyArea', label: 'Clave' }, { key: 'bossArea', label: 'Jefe' }] as const;
  readonly modes: { id: Mode; label: string }[] = [{ id: 'paint', label: 'Pintar' }, { id: 'height', label: 'Alturas' }, { id: 'ground', label: 'Suelo' }, { id: 'deck', label: 'Nivel 1' }, { id: 'under', label: 'Nivel −1' }, { id: 'floors', label: 'Plantas' }, { id: 'links', label: 'Conexiones' }, { id: 'things', label: 'Objetos' }, { id: 'siege', label: 'Asedio' }, { id: 'events', label: 'Sucesos' }, { id: 'env', label: 'Entorno' }];
  readonly sculpts: { id: SculptOp; label: string; icon: string }[] = [{ id: 'raise', label: 'Subir', icon: '▲' }, { id: 'lower', label: 'Bajar', icon: '▼' }, { id: 'smooth', label: 'Suavizar', icon: '≈' }, { id: 'flatten', label: 'Allanar', icon: '▬' }];
  readonly grounds = [{ ch: AUTO_GROUND, label: 'Automático', color: '#3d4a3a' }, ...Object.entries(GROUNDS).map(([ch, id]) => ({ ch, label: GROUND_LABEL[id] ?? id, color: GROUND_COLOR[ch] ?? '#555' }))];
  readonly groundColor = GROUND_COLOR;
  readonly deckLevels = ['3', '4', '5', '6', '7', '8', '9'];
  readonly underDepths = ['4', '5', '6'];
  readonly roofClearance = ROOF_CLEARANCE;
  readonly presets = Object.entries(OUTDOOR_PRESETS).map(([id, p]) => ({ id, name: p.name }));
  readonly particleKinds: { id: EnvironmentDef['particles'][number]; label: string }[] = [{ id: 'leaves', label: 'Hojas que caen' }, { id: 'fireflies', label: 'Luciérnagas' }, { id: 'mist', label: 'Bruma' }, { id: 'dust', label: 'Polvo' }];
  readonly postKeys = [{ id: 'bloom', label: 'Resplandor', min: 0, max: 1.5, def: 0.35 }, { id: 'saturation', label: 'Saturación', min: 0.3, max: 1.6, def: 1 }, { id: 'contrast', label: 'Contraste', min: 0.7, max: 1.5, def: 1 }, { id: 'vignette', label: 'Viñeta', min: 0, max: 1, def: 0 }, { id: 'dof', label: 'Diorama (desenfoque de profundidad)', min: 0, max: 1, def: 0 }, { id: 'shafts', label: 'Rayos de sol', min: 0, max: 1, def: 0 }] as const;
  readonly levelHeight = 0.5;
  readonly def = signal<MapDef>(load());
  readonly storageError = signal(false);
  readonly underground = computed<UndergroundEnvironment>(() => this.def().underground ?? {});
  readonly edges = computed(() => new Set(outerEdges(this.def().rows).map(edgeKey)));
  readonly tool = signal<Tool>({ kind: 'char', ch: '#' });
  readonly mode = signal<Mode>('paint');
  readonly radius = signal(0);
  readonly strength = signal(1);
  readonly sculptOp = signal<SculptOp>('raise');
  readonly groundCh = signal('d');
  readonly deckCh = signal('3');
  readonly underCh = signal('4');
  /** Surface things are placed on: 0 the ground, 1 the deck or the rock over a cave, 2 and up MapDef.upper. */
  readonly floor = signal(0);
  readonly storeys = computed(() => [{ z: 0, name: 'Suelo' }, { z: 1, name: 'Tablero o roca sobre el subsuelo' }, ...(this.def().upper ?? []).map((_, k) => ({ z: k + 2, name: floorName(k + 2, this.def()) }))]);
  readonly panel = computed(() => { const m = this.mode(); return SIEGE_MODES.find((s) => s === m) ?? null; });
  readonly siegeTool = computed<SiegeTool>(() => { const t = this.tool(); return ['storey', 'cells', 'object', 'decor', 'unplace'].includes(t.kind) ? t as SiegeTool : { kind: 'none' }; });
  readonly picking = computed(() => { const t = this.tool(); return t.kind === 'cells' ? t.label : null; });
  readonly landscapes = [['valley', 'Valle abierto'], ['mountain', 'Montaña: riscos cerrados'], ['none', 'Ninguno']] as const;
  readonly levelChar = levelChar;
  /** Maps kept in this browser besides the draft. */
  readonly library = signal<MapDef[]>((() => { try { return JSON.parse(localStorage.getItem(LIBRARY) ?? '[]') as MapDef[]; } catch { return []; } })());
  readonly saved = signal(false);
  readonly showReach = signal(false);
  readonly undoStack = signal<MapDef[]>([]);
  readonly redoStack = signal<MapDef[]>([]);
  readonly env = computed(() => this.def().environment ?? null);
  /** Live 3D preview: the game's own board, rebuilt a moment after the last edit. */
  readonly view3d = signal(false);
  private view3dHost = viewChild<ElementRef<HTMLDivElement>>('view3dHost');
  private preview: BoardRenderer | null = null;
  private previewTimer = 0;
  readonly previewError = signal(false);
  private flatLevel = 0;
  readonly enemyDef = signal(this.enemyDefs[0]!.id);
  readonly copied = signal(false);
  readonly jsonError = signal('');
  painting = false;

  readonly width = computed(() => this.def().rows[0]?.length ?? 0);
  readonly problems = computed(() => validateMapDef(this.def()));
  /** The map's floors, top first (GameMap.floors), named as the game names them. */
  readonly floorsLabel = computed(() => { try { return new GameMap(this.def()).floors().map((f) => floorName(f, this.def())).join(' · '); } catch { return FLOOR_NAMES[0]; } });
  /** Walkable surfaces reached from hero spawn 1; only computed while the overlay is on. */
  readonly reach = computed(() => (this.showReach() ? walkableFromStart(structuredClone(this.def())) : null));
  /** One view model per cell: colour by the active mode, relief shading, label, deck and area marks. */
  readonly cells = computed(() => {
    const d = this.def(), mode = this.mode(), marks = this.marks(), reach = this.reach();
    let m: GameMap | null = null;
    try { m = new GameMap(d); } catch { /* mid-edit rows of different length: draw without heights */ }
    const t = this.tool(), storey = mode === 'floors' && t.kind === 'storey' ? d.upper?.[t.k]?.rows : undefined;
    const out: { k: number; x: number; y: number; bg: string; shadow: string; label: string; title: string; deck: boolean; under: boolean; faded: boolean }[] = [];
    d.rows.forEach((row, y) => [...row].forEach((ch, x) => {
      const lv = m ? m.levelAt(x, y) : 0, under = !!m?.hasRoof(x, y), deck = !!m?.hasDeck(x, y) && !under, g = d.ground?.[y]?.[x] === AUTO_GROUND ? GROUND_CH[m?.groundAt(x, y) ?? 'grass'] : d.ground?.[y]?.[x];
      const base = mode === 'ground' && g ? GROUND_COLOR[g] ?? '#555' : mode === 'height' ? '#6b6258' : (ch === '.' && g ? GROUND_COLOR[g] : COLOR[ch]) ?? '#000';
      const shadows = [this.areaShadow(x, y)];
      if (reach && m) {
        if (m.terrainAt(x, y).walk && !'DGCXBHOS'.includes(ch) && !reach.has(`${x},${y},0`)) shadows.push('inset 0 0 0 40px rgba(220,40,40,0.45)');
        if (deck && !reach.has(`${x},${y},1`)) shadows.push('inset 0 0 0 4px rgba(255,140,0,0.9)');
      }
      const label = marks.get(`${x},${y}`) ?? (mode === 'height' ? String(under ? m!.surfaceLevel(x, y, 1) : lv) : mode === 'deck' && deck ? String(m!.surfaceLevel(x, y, 1)) : mode === 'under' && under ? String(lv) : storey ? (storey[y]?.[x] ?? '.').replace('.', '') : ch === '.' ? '' : ch);
      // each mode on a floor: the cells off it fade (planta alta: no deck; subsuelo: nothing dug)
      const faded = (mode === 'deck' && !deck) || (mode === 'under' && !under) || (!!storey && (storey[y]?.[x] ?? '.') === '.');
      out.push({ k: y * row.length + x, x, y, deck, under, faded, bg: d.elevation ? shade(base, under ? m!.surfaceLevel(x, y, 1) : lv) : base, shadow: shadows.filter((v) => v !== 'none').join(',') || 'none', label,
        title: `${x},${y} · ${under ? `subsuelo a nivel ${lv} bajo roca a ${m!.surfaceLevel(x, y, 1)}` : `nivel ${lv}`}${deck ? ` · tablero ${m!.surfaceLevel(x, y, 1)}` : ''}${g ? ` · ${GROUNDS[g]}` : ''} ${this.areaAt(x, y) ?? ''}` });
    }));
    return out;
  });
  readonly json = computed(() => JSON.stringify(this.def(), null, 2));
  /** Labels drawn over cells: hero spawns 1–4, enemies (★ boss), reinforcements. */
  readonly marks = computed(() => {
    const d = this.def(), m = new Map<string, string>();
    d.reinforcementSpawns.forEach((c) => m.set(`${c.x},${c.y}`, 'r'));
    d.enemies.forEach((e) => m.set(`${e.x},${e.y}`, (ENEMIES[e.defId]?.boss ? '★' : (ENEMIES[e.defId]?.name ?? e.defId).slice(0, 2)) + (e.z ? '↑' : '')));
    d.heroSpawns.forEach((c, i) => m.set(`${c.x},${c.y}`, String(i + 1)));
    if (!this.panel()) return m;
    if (this.mode() === 'things') d.decor.forEach((c) => m.set(`${Math.round(c.x)},${Math.round(c.y)}`, '❖'));
    d.objects?.forEach((o) => m.set(`${o.x},${o.y}`, o.kind === 'lever' ? '⌥' : '◈'));
    const t = this.tool();
    if (t.kind === 'cells') ((readPath(d, t.path) as Cell[] | undefined) ?? []).forEach((c, i) => m.set(`${c.x},${c.y}`, `${i + 1}${c.z ? '↑' : ''}`));
    return m;
  });
  /** Lines over the grid: what each way joins, and which gate each lever works. */
  readonly wires = computed(() => {
    const d = this.def(), out: { x1: number; y1: number; x2: number; y2: number; color: string; dash: string | null }[] = [];
    const join = (a: Cell, b: Cell, color: string, dash: string | null = null) => out.push({ x1: a.x + 0.5, y1: a.y + 0.5, x2: b.x + 0.5, y2: b.y + 0.5, color, dash });
    if (this.mode() === 'links') for (const l of d.links ?? []) for (const c of l.cells.slice(1)) join(l.cells[0]!, c, { ladder: '#e0b060', stairs: '#e0b060', jump: '#8fe8a0', drop: '#ff8a5a', tunnel: '#b79bf0' }[l.kind], l.oneWay ? '0.3 0.2' : null);
    const g = d.mission?.siege?.gates;
    if (this.mode() === 'siege' && g) try {
      const at = new Map(new GameMap(d).initialObjects().map((o) => [o.id, o]));
      g.levers.forEach((id, i) => g.groups[i]?.objects.forEach((o) => { const a = at.get(id), b = at.get(o); if (a && b) join(a, b, g.hidden ? '#ff8a5a' : '#8fe8a0', g.hidden ? '0.4 0.3' : null); }));
    } catch { /* rows mid-edit */ }
    return out;
  });

  constructor() {
    effect(() => {
      try { localStorage.setItem(KEY, JSON.stringify(this.def())); this.storageError.set(false); }
      catch { this.storageError.set(true); }
    });
    effect(() => {
      const host = this.view3dHost()?.nativeElement, def = this.def();
      clearTimeout(this.previewTimer);
      if (!host) { this.preview?.dispose(); this.preview = null; return; }
      // shortcut: the whole board is rebuilt per edit, rebuild only the terrain if big maps make this slow
      // a big map takes seconds to build: never in the middle of a brush stroke
      const run = () => { if (this.painting) this.previewTimer = window.setTimeout(run, 150); else this.rebuildPreview(host, def); };
      this.previewTimer = window.setTimeout(run, this.preview ? 350 : 0);
    });
    inject(DestroyRef).onDestroy(() => { clearTimeout(this.previewTimer); this.preview?.dispose(); });
  }

  private rebuildPreview(host: HTMLElement, def: MapDef) {
    const pose = this.preview?.pose;
    this.preview?.dispose();
    this.preview = null;
    host.replaceChildren();
    // an unfinished map (no boss, no seals yet) still shows; only one the board cannot build at all does not
    try { this.buildPreview(host, def, pose); this.previewError.set(false); } catch { this.previewError.set(true); }
  }

  private buildPreview(host: HTMLElement, def: MapDef, pose?: BoardRenderer['pose']) {
    registerMap({ ...structuredClone(def), id: DRAFT_MAP_ID });
    this.preview = new BoardRenderer(host, {
      graphics: graphicsPreset('medium'), quality: 'medium', reducedMotion: false, cameraShake: false, showGrid: true, colorblind: false, cutaway: true,
      onClick: (c) => { if (this.panel() || this.mode() === 'paint') { this.start(c.x, c.y, c.z ?? 0); this.painting = false; } }, onHover: () => {},
    }, DRAFT_MAP_ID);
    const state = createGame({ seed: 1, mapId: DRAFT_MAP_ID, owners: {} });
    state.revealedAreas = def.areas.map((a) => a.id);
    this.preview.sync(state, true);
    if (pose) this.preview.pose = pose; else { void this.preview.focusParty(true); this.preview.pose = { ...this.preview.pose, dist: 30 }; }
  }

  color(ch: string) { return COLOR[ch] ?? '#000'; }
  isTool(kind: Tool['kind'], v: string | number) { const t = this.tool(); return t.kind === kind && ((t.kind === 'char' && t.ch === v) || (t.kind === 'hero' && t.i === v)); }
  areaColor(i: number) { return `hsl(${(i * 67) % 360} 70% 60%)`; }
  areaAt(x: number, y: number) { return this.def().areas.find((a) => x >= a.rect.x0 && x <= a.rect.x1 && y >= a.rect.y0 && y <= a.rect.y1)?.id ?? null; }
  areaShadow(x: number, y: number) {
    const tool = this.tool();
    if (tool.kind === 'contour') {
      const key = edgeKey({ x, y, face: tool.face });
      if (this.edges().has(key)) {
        const placed = this.underground().overrides?.find(o => edgeKey(o) === key);
        const color = !placed ? 'var(--gold-hi)' : placed.module === 'none' ? '#fa9172' : '#8fe8a0';
        const side = { N: '0 4px', S: '0 -4px', E: '-4px 0', W: '4px 0' }[tool.face];
        return 'inset ' + side + ' ' + color;
      }
      return 'none';
    }
    const i = this.def().areas.findIndex((a) => a.id === this.areaAt(x, y));
    return i < 0 ? 'none' : `inset 0 0 0 1px ${this.areaColor(i)}`;
  }

  private update(fn: (d: MapDef) => void) { const d = structuredClone(this.def()); fn(d); this.def.set(d); }
  /** Snapshot before a change so it can be undone; a whole brush stroke is one step. */
  private remember() {
    this.undoStack.update((u) => [...u.slice(1 - HISTORY), this.def()]);
    this.redoStack.set([]);
  }
  undo() { const u = this.undoStack(); if (!u.length) return; this.redoStack.update((r) => [...r, this.def()]); this.def.set(u.at(-1)!); this.undoStack.set(u.slice(0, -1)); }
  redo() { const r = this.redoStack(); if (!r.length) return; this.undoStack.update((u) => [...u, this.def()]); this.def.set(r.at(-1)!); this.redoStack.set(r.slice(0, -1)); }
  keys(e: KeyboardEvent) {
    const t = e.target as HTMLElement | null, typing = t?.tagName === 'TEXTAREA' || (t instanceof HTMLInputElement && ['text', 'number', 'search'].includes(t.type));
    if (!(e.ctrlKey || e.metaKey) || typing) return; // text fields keep their own undo
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { this.undo(); e.preventDefault(); }
    else if (k === 'y' || (k === 'z' && e.shiftKey)) { this.redo(); e.preventDefault(); }
  }
  setMode(m: Mode) {
    this.mode.set(m);
    if (this.panel()) this.tool.set({ kind: 'none' }); else if (this.siegeTool().kind !== 'none' || this.tool().kind === 'none') this.tool.set({ kind: 'char', ch: '#' });
  }
  edit(fn: (d: MapDef) => void) { this.remember(); this.update(fn); }
  /** `z`: the surface under a click on the 3D view; the grid takes the floor chosen in the panel. */
  start(x: number, y: number, z = this.floor()) {
    if (this.panel() && this.tool().kind === 'none') return;
    this.remember();
    this.painting = true;
    try { this.flatLevel = new GameMap(this.def()).levelAt(x, y); } catch { this.flatLevel = 0; }
    this.paint(x, y, z);
    this.last = { x, y };
  }
  private last = { x: 0, y: 0 };
  /** A stroke carried to another cell: every cell on the way is painted, so a quick drag leaves no gaps in a river or a path. */
  drag(x: number, y: number) {
    if (this.panel() && this.tool().kind !== 'storey') return; // these are placed one by one
    const { x: x0, y: y0 } = this.last, n = Math.max(Math.abs(x - x0), Math.abs(y - y0), 1);
    for (let i = 1; i <= n; i++) this.paint(Math.round(x0 + (x - x0) * i / n), Math.round(y0 + (y - y0) * i / n));
    this.last = { x, y };
  }
  role(k: 'startArea' | 'keyArea' | 'bossArea', v: string): Partial<MapDef> { return { [k]: v }; }
  patch(p: Partial<MapDef>) { this.remember(); this.update((d) => { Object.assign(d, p); if (!d.environment) delete d.environment; if (!d.underground) delete d.underground; }); }
  applyPreset(id: string) { if (OUTDOOR_PRESETS[id]) this.patch({ environment: structuredClone(OUTDOOR_PRESETS[id].env) }); }
  toggleBackdrop(on: boolean) {
    this.remember();
    this.update((d) => { if (on) d.environment!.backdrop = { below: 'assets/outdoor/raven-below.webp', sky: 'assets/outdoor/raven-sky.webp' }; else delete d.environment!.backdrop; });
  }
  setEnv(group: 'sun' | 'sky' | 'ambient' | 'fog' | 'heightFog' | 'surroundings' | 'grading' | 'post' | 'backdrop', key: string, v: number | string | boolean) {
    this.remember();
    this.update((d) => {
      const e = d.environment!;
      const g = (e[group] ??= (group === 'heightFog' ? { color: e.fog.color, height: 0, density: 0, falloff: 1.8 } : {}) as never) as Record<string, unknown>;
      g[key] = v;
    });
  }
  toggleParticle(p: EnvironmentDef['particles'][number], on: boolean) {
    this.remember();
    this.update((d) => { const e = d.environment!; e.particles = on ? [...new Set([...e.particles, p])] : e.particles.filter((q) => q !== p); });
  }

  paint(x: number, y: number, z = this.floor()) {
    const t = this.tool(), at = (c: Cell) => c.x === x && c.y === y && (c.z ?? 0) === z, up = z ? { z } : {}, mode = this.mode(), r = this.radius();
    if (t.kind === 'contour') { // any mode: the brush is picked in the underground panel
      const edge = { x, y, face: t.face }, key = edgeKey(edge);
      if (!this.edges().has(key)) return;
      const overrides = (this.underground().overrides ?? []).filter(o => edgeKey(o) !== key);
      if (t.module !== 'auto') overrides.push({ ...edge, module: t.module });
      this.update((d) => { d.underground = { ...this.underground(), overrides }; }); // start() already remembered
      return;
    }
    if (mode === 'env') return;
    if (this.panel()) return this.update((d) => {
      if (t.kind === 'storey') paintStorey(d, t.k, x, y, r, t.ch);
      else if (t.kind === 'cells') toggleCell(d, t.path, t.flat ? { x, y } : { x, y, ...up });
      else if (t.kind === 'object') (d.objects ??= []).push({ kind: t.object as MapObject['kind'], x, y, ...up, ...(t.object === 'gate' || t.object === 'door' ? { rotation: t.rotation } : {}) });
      else if (t.kind === 'decor') d.decor.push({ kind: t.decor, x, y, face: t.face, ...up, ...(t.turn && KIT[t.decor] ? { turn: t.turn } : {}), ...(t.scale !== 1 ? { scale: t.scale } : {}) });
      else if (t.kind === 'unplace') {
        const near = (c: Cell) => Math.round(c.x) === x && Math.round(c.y) === y && (c.z ?? 0) === z;
        d.objects = d.objects?.filter((o) => !near(o));
        if (!d.objects?.length) delete d.objects;
        d.decor = d.decor.filter((o) => !near(o));
      }
    });
    this.update((d) => {
      if (mode === 'height') return sculpt(d, x, y, this.sculptOp(), { radius: r, strength: this.strength() }, this.flatLevel);
      if (mode === 'ground') return paintLayer(d, 'ground', x, y, r, this.groundCh());
      if (mode === 'deck') return paintLayer(d, 'deck', x, y, r, this.deckCh());
      if (mode === 'under') return dig(d, x, y, r, this.underCh() === '.' ? null : +this.underCh());
      if (t.kind === 'river') return paintRiver(d, x, y, r);
      if (t.kind === 'path') return paintPath(d, x, y, r, this.groundCh() === AUTO_GROUND ? 'd' : this.groundCh());
      if (t.kind === 'char') return paintLayer(d, 'rows', x, y, r, t.ch);
      d.enemies = d.enemies.filter((e) => !at(e));
      d.reinforcementSpawns = d.reinforcementSpawns.filter((c) => !at(c));
      if (t.kind === 'hero') { d.heroSpawns[t.i] = { x, y, ...up }; }
      else if (t.kind === 'enemy') d.enemies.push({ defId: t.defId, x, y, ...up });
      else if (t.kind === 'reinf') d.reinforcementSpawns.push({ x, y, ...up });
    });
  }

  setArea(i: number, p: { id?: string; name?: string }) {
    this.remember();
    this.update((d) => {
      const old = d.areas[i]!.id;
      Object.assign(d.areas[i]!, p);
      if (p.id) for (const k of ['startArea', 'keyArea', 'bossArea'] as const) if (d[k] === old) d[k] = p.id;
    });
  }
  setRect(i: number, k: 'x0' | 'y0' | 'x1' | 'y1', v: number) { this.remember(); this.update((d) => { d.areas[i]!.rect[k] = v; }); }
  addArea() { this.remember(); this.update((d) => d.areas.push({ id: `area${d.areas.length + 1}`, name: 'Nueva área', rect: { x0: 1, y0: 1, x1: 2, y1: 2 } })); }
  removeArea(i: number) { this.remember(); this.update((d) => d.areas.splice(i, 1)); }

  loadFrom(id: string) {
    if (!id) return;
    this.remember();
    const own = this.library().find((m) => `__own:${m.id}` === id);
    this.def.set(own ? structuredClone(own) : id === '__blank' ? blank() : id === '__outdoor' ? outdoorBlank() : structuredClone(MAPS[id]!));
  }

  save() {
    const d = this.def(), all = [...this.library().filter((m) => m.id !== d.id), structuredClone(d)];
    try { localStorage.setItem(LIBRARY, JSON.stringify(all)); } catch { this.storageError.set(true); return; }
    this.library.set(all);
    this.saved.set(true);
    setTimeout(() => this.saved.set(false), 1500);
  }
  duplicate() {
    const taken = new Set([...Object.keys(MAPS), ...this.library().map((m) => m.id)]), base = this.def().id.replace(/_copia\d*$/, '');
    let id = `${base}_copia`;
    for (let n = 2; taken.has(id); n++) id = `${base}_copia${n}`;
    this.patch({ id, name: `${this.def().name} (copia)` });
    this.save();
  }

  applyJson(text: string) {
    try {
      const d = parseDraft(text, true);
      this.remember();
      this.def.set(d);
      this.jsonError.set('');
    } catch (e) { this.jsonError.set(`JSON no válido: ${(e as Error).message}`); }
  }

  async upload(e: Event) {
    const input = e.target as HTMLInputElement, f = input.files?.[0];
    if (f) this.applyJson(await f.text());
    input.value = '';
  }

  play() {
    registerMap({ ...structuredClone(this.def()), id: DRAFT_MAP_ID });
    this.session.startLocal(undefined, DRAFT_MAP_ID);
    this.go()('game');
  }

  async copy() {
    await navigator.clipboard.writeText(this.json());
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 1500);
  }

  download() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([this.json()], { type: 'application/json' }));
    a.download = `${this.def().id || 'mazmorra'}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
}
