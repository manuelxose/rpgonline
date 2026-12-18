import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import {
  DRAFT_MAP_ID, ENEMIES, MAPS, edgeKey, outerEdges, registerMap, validateEnvironment, validateMapDef,
  type Cell, type MapDef, type UndergroundEnvironment,
} from '@aoth/game-core';
import { SessionService } from '../core/session';
import { EditorEnvironment, type ContourBrush } from './editor-environment';

/**
 * Dev-only dungeon editor (never in production builds: AppComponent imports it lazily behind DEV).
 * Paints the same ASCII layout the maps use, places spawns and enemies, edits areas, validates live with
 * `validateMapDef` (the rules the map tests use) and plays the draft on the real board.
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
];
const COLOR = Object.fromEntries(LEGEND.map((l) => [l.ch, l.color]));
type Tool = ContourBrush | { kind: 'char'; ch: string } | { kind: 'hero'; i: number } | { kind: 'enemy'; defId: string } | { kind: 'reinf' } | { kind: 'erase' };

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
  d.environment ??= structuredClone(MAPS[d.id]?.environment);
  // Saved drafts may still have orphaned contour modules after painting terrain.
  if (imported) {
    const errors = validateEnvironment(d.environment, d.rows);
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
  imports: [EditorEnvironment],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:pointerup)': 'painting = false' },
  template: `
  <div class="editor" data-testid="editor">
    <header class="ed-top">
      <h1>Editor de mazmorras <small>solo desarrollo</small></h1>
      <label>Cargar <select data-testid="ed-load" (change)="loadFrom($any($event.target).value); $any($event.target).value = ''">
        <option value="">—</option><option value="__blank">Vacía 24×18</option>
        @for (m of shipped; track m.id) { <option [value]="m.id">{{ m.name }}</option> }
      </select></label>
      <label>Id <input [value]="def().id" (change)="patch({ id: $any($event.target).value.trim() })" /></label>
      <label>Nombre <input [value]="def().name" (change)="patch({ name: $any($event.target).value })" /></label>
      <span class="grow"></span>
      <button class="btn small" data-testid="ed-play" [disabled]="problems().length > 0" (click)="play()">Probar en el tablero</button>
      <button class="btn small ghost" (click)="copy()">{{ copied() ? 'Copiado' : 'Copiar JSON' }}</button>
      <button class="btn small ghost" (click)="download()">Descargar .json</button>
      <button class="btn small ghost" (click)="go()('menu')">Menú</button>
    </header>
    <div class="ed-body">
      <aside class="ed-tools">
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
      </aside>

      <section class="ed-grid" [style.--w]="width()" (pointerleave)="painting = false">
        @for (row of def().rows; track y; let y = $index) {
          @for (ch of chars(row); track x; let x = $index) {
            <div class="ed-cell" [style.background]="color(ch)" [style.box-shadow]="areaShadow(x, y)" [title]="x + ',' + y + ' ' + (areaAt(x, y) ?? '')"
              [attr.data-testid]="'ed-cell-' + x + '-' + y" (pointerdown)="painting = true; paint(x, y); $event.preventDefault()" (pointerenter)="painting && paint(x, y)">
              <span>{{ marks().get(x + ',' + y) ?? (ch === '.' ? '' : ch) }}</span></div>
          }
        }
      </section>

      <aside class="ed-side">
        @if (storageError()) { <p role="alert">No se pudo guardar el borrador local. Descarga el JSON antes de salir.</p> }
        <h3>Problemas ({{ problems().length }})</h3>
        <ul class="ed-problems" data-testid="ed-problems">
          @for (p of problems(); track $index) { <li>{{ p }}</li> } @empty { <li class="ok">Mazmorra válida.</li> }
        </ul>
        <aoth-editor-environment [env]="environment()" [painting]="tool().kind === 'contour'"
          (brush)="tool.set($event)" (changed)="patch({ environment: $event })" />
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
  readonly def = signal<MapDef>(load());
  readonly storageError = signal(false);
  readonly environment = computed<UndergroundEnvironment>(() => this.def().environment ?? {});
  readonly edges = computed(() => new Set(outerEdges(this.def().rows).map(edgeKey)));
  readonly tool = signal<Tool>({ kind: 'char', ch: '#' });
  readonly enemyDef = signal(this.enemyDefs[0]!.id);
  readonly copied = signal(false);
  readonly jsonError = signal('');
  painting = false;

  readonly width = computed(() => this.def().rows[0]?.length ?? 0);
  readonly problems = computed(() => validateMapDef(this.def()));
  readonly json = computed(() => JSON.stringify(this.def(), null, 2));
  /** Labels drawn over cells: hero spawns 1–4, enemies (★ boss), reinforcements. */
  readonly marks = computed(() => {
    const d = this.def(), m = new Map<string, string>();
    d.reinforcementSpawns.forEach((c) => m.set(`${c.x},${c.y}`, 'r'));
    d.enemies.forEach((e) => m.set(`${e.x},${e.y}`, ENEMIES[e.defId]?.boss ? '★' : (ENEMIES[e.defId]?.name ?? e.defId).slice(0, 2)));
    d.heroSpawns.forEach((c, i) => m.set(`${c.x},${c.y}`, String(i + 1)));
    return m;
  });

  constructor() {
    effect(() => {
      try { localStorage.setItem(KEY, JSON.stringify(this.def())); this.storageError.set(false); }
      catch { this.storageError.set(true); }
    });
  }

  chars(row: string) { return row.split(''); }
  color(ch: string) { return COLOR[ch] ?? '#000'; }
  isTool(kind: Tool['kind'], v: string | number) { const t = this.tool(); return t.kind === kind && ((t.kind === 'char' && t.ch === v) || (t.kind === 'hero' && t.i === v)); }
  areaColor(i: number) { return `hsl(${(i * 67) % 360} 70% 60%)`; }
  areaAt(x: number, y: number) { return this.def().areas.find((a) => x >= a.rect.x0 && x <= a.rect.x1 && y >= a.rect.y0 && y <= a.rect.y1)?.id ?? null; }
  areaShadow(x: number, y: number) {
    const tool = this.tool();
    if (tool.kind === 'contour') {
      const key = edgeKey({ x, y, face: tool.face });
      if (this.edges().has(key)) {
        const placed = this.environment().overrides?.find(o => edgeKey(o) === key);
        const color = !placed ? 'var(--gold-hi)' : placed.module === 'none' ? '#fa9172' : '#8fe8a0';
        const side = { N: '0 4px', S: '0 -4px', E: '-4px 0', W: '4px 0' }[tool.face];
        return 'inset ' + side + ' ' + color;
      }
      return 'none';
    }
    const i = this.def().areas.findIndex((a) => a.id === this.areaAt(x, y));
    return i < 0 ? 'none' : `inset 0 0 0 2px ${this.areaColor(i)}`;
  }

  private update(fn: (d: MapDef) => void) { const d = structuredClone(this.def()); fn(d); this.def.set(d); }
  role(k: 'startArea' | 'keyArea' | 'bossArea', v: string): Partial<MapDef> { return { [k]: v }; }
  patch(p: Partial<MapDef>) { this.update((d) => Object.assign(d, p)); }

  paint(x: number, y: number) {
    const t = this.tool(), at = (c: Cell) => c.x === x && c.y === y;
    if (t.kind === 'contour') {
      const edge = { x, y, face: t.face }, key = edgeKey(edge);
      if (!this.edges().has(key)) return;
      const overrides = (this.environment().overrides ?? []).filter(o => edgeKey(o) !== key);
      if (t.module !== 'auto') overrides.push({ ...edge, module: t.module });
      this.patch({ environment: { ...this.environment(), overrides } });
      return;
    }
    this.update((d) => {
      if (t.kind === 'char') { const r = d.rows[y]!; d.rows[y] = r.slice(0, x) + t.ch + r.slice(x + 1); return; }
      d.enemies = d.enemies.filter((e) => !at(e));
      d.reinforcementSpawns = d.reinforcementSpawns.filter((c) => !at(c));
      if (t.kind === 'hero') { d.heroSpawns[t.i] = { x, y }; }
      else if (t.kind === 'enemy') d.enemies.push({ defId: t.defId, x, y });
      else if (t.kind === 'reinf') d.reinforcementSpawns.push({ x, y });
    });
  }

  setArea(i: number, p: { id?: string; name?: string }) {
    this.update((d) => {
      const old = d.areas[i]!.id;
      Object.assign(d.areas[i]!, p);
      if (p.id) for (const k of ['startArea', 'keyArea', 'bossArea'] as const) if (d[k] === old) d[k] = p.id;
    });
  }
  setRect(i: number, k: 'x0' | 'y0' | 'x1' | 'y1', v: number) { this.update((d) => { d.areas[i]!.rect[k] = v; }); }
  addArea() { this.update((d) => d.areas.push({ id: `area${d.areas.length + 1}`, name: 'Nueva área', rect: { x0: 1, y0: 1, x1: 2, y1: 2 } })); }
  removeArea(i: number) { this.update((d) => d.areas.splice(i, 1)); }

  loadFrom(id: string) {
    if (!id) return;
    this.def.set(id === '__blank' ? blank() : structuredClone(MAPS[id]!));
  }

  applyJson(text: string) {
    try {
      this.def.set(parseDraft(text, true));
      this.jsonError.set('');
    } catch (e) { this.jsonError.set(`JSON no válido: ${(e as Error).message}`); }
  }

  play() {
    registerMap({ ...structuredClone(this.def()), id: DRAFT_MAP_ID });
    this.session.startLocal(false, undefined, DRAFT_MAP_ID);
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
