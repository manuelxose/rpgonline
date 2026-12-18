import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import {
  ENVIRONMENT_PRESETS, ENVIRONMENT_RANGES, MAPS, MAX_LAYER_BYTES, UNDERGROUND_THEMES, isLayerImage,
  type ContourEdge, type UndergroundEnvironment, type UndergroundTheme,
} from '@aoth/game-core';

export type ContourBrush = { kind: 'contour'; face: ContourEdge['face']; module: UndergroundTheme | 'auto' };
const LABELS = {
  depth: 'Profundidad', parallax: 'Paralaje', ambient: 'Luz ambiental', fogDensity: 'Densidad de niebla',
  particles: 'Partículas', scale: 'Escala', offsetX: 'Posición X', offsetY: 'Posición Y',
  rotation: 'Giro (°)', wallHeight: 'Altura de muros', abyss: 'Profundidad del abismo',
};

@Component({
  selector: 'aoth-editor-environment',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    details { margin: 12px 0; border-block: 1px solid var(--line); padding-block: 8px; }
    summary { cursor: pointer; color: var(--gold-hi); font-weight: bold; }
    label { display: flex; align-items: center; gap: 6px; justify-content: space-between; margin-block: 6px; }
    input, select { min-width: 0; max-width: 64%; accent-color: var(--gold-hi); }
    input[type=range] { width: 120px; }
    input[type=file] { max-width: 100%; font-size: 11px; }
    output { width: 3em; text-align: right; font-variant-numeric: tabular-nums; }
    img { display: block; width: 100%; height: 80px; object-fit: contain; margin: 5px 0; background: #100e10; }
    span { flex: 1; }
    .brush { display: flex; gap: 4px; flex-wrap: wrap; }
    .brush select { flex: 1; }
  `,
  template: `
  <details data-testid="ed-environment">
    <summary>Entorno subterráneo</summary>
    <label>Preajuste
      <select data-testid="ed-ug-preset" (change)="preset($any($event.target).value); $any($event.target).value = ''">
        <option value="">{{ currentPreset() }}</option>
        @for (p of presets; track p.id) { <option [value]="p.id">{{ p.name }}</option> }
      </select>
    </label>
    <button class="btn small ghost" (click)="copied.set(env())">Copiar estilo</button>
    <button class="btn small ghost" [disabled]="!copied()" (click)="applyStyle(copied()!)">Pegar estilo</button>
    @for (layer of layers; track layer.key) {
      <label>{{ layer.label }}
        <select [attr.data-testid]="'ed-' + layer.key" (change)="changeLayer(layer.key, $any($event.target).value)">
          @if (layer.key !== 'theme') { <option value="" [selected]="!env()[layer.key]">{{ layer.key === 'foreground' ? 'Según fondo' : 'Según tema' }}</option> }
          @for (key of themes; track key) {
            <option [value]="key" [selected]="(env()[layer.key] ?? (layer.key === 'theme' ? 'none' : '')) === key">{{ names[key] }}</option>
          }
          @if (image(env()[layer.key])) { <option selected disabled>Imagen propia</option> }
        </select>
      </label>
      @if (layer.key === 'background' || layer.key === 'foreground') {
        @if (preview(layer.key); as src) { <img loading="lazy" [src]="src" [alt]="layer.label"> }
        <input type="file" accept="image/png,image/jpeg,image/webp" [attr.aria-label]="'Importar ' + layer.label"
          (change)="importImage(layer.key, $any($event.target))">
      }
    }
    @if (imageError()) { <p role="alert">{{ imageError() }}</p> }
    <label>Fondo visible <input type="checkbox" [checked]="env().visible !== false" (change)="patch({ visible: $any($event.target).checked })"></label>
    <label>Color de niebla <input type="color" [value]="env().fogColor ?? '#0c0908'" (change)="patch({ fogColor: $any($event.target).value })"></label>
    @for (k of controls; track k) {
      <label><span>{{ labels[k] }}</span>
        <input type="range" [attr.data-testid]="'ed-' + k" [min]="ranges[k][0]" [max]="ranges[k][1]" [step]="k === 'rotation' ? 1 : .05"
          [value]="value(k)" (change)="adjust(k, +$any($event.target).value)">
        <output>{{ value(k) }}</output>
      </label>
    }
    <h3>Módulos del contorno · {{ env().overrides?.length ?? 0 }}</h3>
    <div class="brush">
      <select aria-label="Cara exterior" #face (change)="painting() && paint(face.value, kit.value)">
        <option value="N">Norte</option><option value="E">Este</option><option value="S">Sur</option><option value="W">Oeste</option>
      </select>
      <select aria-label="Módulo" #kit (change)="painting() && paint(face.value, kit.value)">
        <option value="auto">Automático</option>
        @for (key of themes; track key) { <option [value]="key" [selected]="key === 'crypt'">{{ names[key] }}</option> }
      </select>
      <button class="btn small" [attr.aria-pressed]="painting()" data-testid="ed-brush" (click)="paint(face.value, kit.value)">Pintar</button>
    </div>
    @if (painting()) {
      <p>Pulsa las celdas doradas. «Ninguno» oculta el módulo y «Automático» recupera la propuesta. Selecciona otra herramienta para terminar.</p>
    }
    <button class="btn small ghost" [disabled]="!env().overrides?.length" (click)="patch({ overrides: [] })">Restaurar contorno automático</button>
    <p>Usa «Probar en el tablero» para ver el entorno en el juego.</p>
  </details>`,
})
export class EditorEnvironment {
  readonly env = input.required<UndergroundEnvironment>();
  readonly painting = input.required<boolean>();
  readonly changed = output<UndergroundEnvironment>();
  readonly brush = output<ContourBrush>();
  readonly presets = Object.keys(ENVIRONMENT_PRESETS).map(id => MAPS[id]);
  readonly currentPreset = computed(() => this.presets.find(p => p.id === this.env().preset)?.name ?? 'Personalizado');
  readonly themes = UNDERGROUND_THEMES;
  readonly names = { crypt: 'Cripta', forge: 'Forja', sanctum: 'Santuario', mine: 'Mina', none: 'Ninguno' };
  readonly layers = [
    { key: 'theme', label: 'Tema' }, { key: 'background', label: 'Fondo' }, { key: 'foreground', label: 'Primer plano' },
    { key: 'midground', label: 'Plano medio' }, { key: 'contour', label: 'Contorno' },
  ] as const;
  readonly labels = LABELS;
  readonly ranges = ENVIRONMENT_RANGES;
  readonly controls = Object.keys(LABELS) as (keyof typeof LABELS)[];
  readonly copied = signal<UndergroundEnvironment | null>(null);
  readonly imageError = signal('');

  value(k: keyof typeof LABELS) { return this.env()[k] ?? (this.ranges[k][0] < 0 ? 0 : 1); }
  adjust(k: keyof typeof LABELS, value: number) { this.patch({ [k]: value }); }
  patch(change: UndergroundEnvironment) { this.changed.emit({ ...this.env(), ...change }); }
  changeLayer(key: string, value: string) { this.patch({ [key]: value || undefined }); }
  preset(id: string) { if (id) this.applyStyle({ preset: id, ...ENVIRONMENT_PRESETS[id] }); }
  applyStyle(style: UndergroundEnvironment) { this.changed.emit({ ...style, overrides: this.env().overrides }); }
  paint(face: string, module: string) { this.brush.emit({ kind: 'contour', face, module } as ContourBrush); }

  image(value?: string) { return isLayerImage(value) ? value : null; }
  preview(key: 'background' | 'foreground') {
    const value = this.env()[key] ?? this.env().background ?? this.env().theme;
    if (!value || value === 'none') return null;
    return this.image(value) ?? '/assets/underground/' + value + '.webp';
  }
  async importImage(key: 'background' | 'foreground', input: HTMLInputElement) {
    const file = input.files?.[0], original = this.env();
    input.value = '';
    if (!file) return;
    this.imageError.set('');
    try {
      if (file.size > MAX_LAYER_BYTES || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error();
      const bitmap = await createImageBitmap(file);
      bitmap.close();
      const reader = new FileReader();
      reader.onload = () => {
        if (this.env() === original && isLayerImage(reader.result)) this.patch({ [key]: reader.result });
      };
      reader.onerror = () => this.imageError.set('No se pudo leer la imagen.');
      reader.readAsDataURL(file);
    } catch { this.imageError.set('Usa una imagen PNG, JPEG o WebP válida de hasta 1,2 MB.'); }
  }
}
