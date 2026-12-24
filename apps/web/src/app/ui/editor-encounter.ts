import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input } from '@angular/core';
import type { MapDef, TriggerDef } from '@aoth/game-core';
import { EditorForm, onLabel, type Field, type FormHost, type Path } from './editor-form';

const ENC: Path = ['mission', 'encounter'];
const id: Field = { k: 'id', label: 'Id', t: 'id' };
const xy: Field[] = [{ k: 'x', label: 'X', t: 'num' }, { k: 'y', label: 'Y', t: 'num' }];
const doList: Field = { k: 'do', label: 'Hace', t: 'list', of: 'action' };

interface Section {
  key: string; title: string; hint?: string; path: Path;
  /** Items with these fields, in an array or by id. */
  fields?: Field[];
  /** By id, each one a single value edited with this field. */
  value?: Omit<Extract<Field, { k: string }>, 'k' | 'label'>;
  /** What a new one starts as; by id, the person types the id. */
  make?: unknown; byId?: true;
}
const SECTIONS: Section[] = [
  { key: 'objectives', title: 'Objetivos principales', path: ['objectives'], fields: [id, { k: 'text', label: 'Texto', t: 'id' }, { k: 'total', label: 'Total', t: 'num' }], make: { id: 'objetivo', text: 'Nuevo objetivo', total: 1 } },
  { key: 'goals', title: 'Objetivos secundarios', path: [...ENC, 'goals'], fields: [id, { k: 'text', label: 'Texto', t: 'prose' }, { k: 'total', label: 'Total', t: 'num', opt: true }], make: { id: 'secundario' } },
  { key: 'outcomes', title: 'Finales', hint: 'Un final por desenlace de «Terminar el encuentro». «hollow» es la caída de todo el grupo.', path: [...ENC, 'outcomes'], byId: true,
    fields: [{ k: 'title', label: 'Título', t: 'prose' }, { k: 'text', label: 'Lo que se cuenta', t: 'prose' }, { k: 'scene', label: 'Escena', t: 'pick', from: 'endings', opt: true }, { k: 'item', label: 'Objeto que se alza', t: 'pick', from: 'items', opt: true }, { k: 'at', label: 'Puerta por la que se sale', t: 'pick', from: 'gates', opt: true }], make: {} },
  { key: 'prizes', title: 'Reliquias al terminar', hint: 'Gane quien gane: para los héroes si alguno lleva el objeto; si no, para la Hueca.', path: [...ENC, 'prizes'],
    fields: [{ k: 'relic', label: 'Reliquia', t: 'pick', from: 'relics' }, { k: 'item', label: 'Objeto que hay que llevar', t: 'pick', from: 'items', opt: true }], make: { relic: 'rellegar_lantern' } },
  { key: 'enemies', title: 'Enemigos', hint: 'Se colocan en Pintar. Aquí, cuántos héroes hacen falta para que aparezcan y qué hacen además de pelear.', path: ['enemies'],
    fields: [{ k: 'defId', label: 'Tipo', t: 'pick', from: 'enemies' }, ...xy, { k: 'party', label: 'Desde n.º de héroes', t: 'num', opt: true }, { k: 'role', label: 'Conducta', t: 'one', of: 'role', opt: true }] },
  { key: 'props', title: 'Objetos', path: [...ENC, 'props'], fields: [id, { k: 'look', label: 'Aspecto', t: 'pick', from: 'looks' }, ...xy, { k: 'name', label: 'Nombre', t: 'prose' },
    { k: 'test', label: 'Prueba', t: 'pick', from: 'attributes', opt: true }, { k: 'needs', label: 'Necesita', t: 'pick', from: 'items', opt: true }, { k: 'holds', label: 'Contiene', t: 'pick', from: 'contents', opt: true },
    { k: 'pool', label: 'O se reparte de', t: 'pick', from: 'pools', opt: true }, { k: 'solid', label: 'Cierra el paso', t: 'bool', opt: true }, { k: 'repeat', label: 'Se puede repetir', t: 'bool', opt: true }, { k: 'fail', label: 'Si falla la prueba', t: 'list', of: 'action' }] },
  { key: 'contents', title: 'Contenidos', path: [...ENC, 'contents'], byId: true, fields: [{ k: 'text', label: 'Al encontrarlo', t: 'prose' }, doList], make: {} },
  { key: 'pools', title: 'Grupos de escondites', hint: 'El primer contenido marcado sale siempre; los demás, al azar.', path: [...ENC, 'pools'], byId: true, value: { t: 'many', from: 'contents' } as never, make: [] },
  { key: 'supports', title: 'Pilares', path: [...ENC, 'supports'], fields: [id, ...xy, { k: 'integrity', label: 'Integridad', t: 'num' }, { k: 'fall', label: 'Al caer', t: 'list', of: 'action' }] },
  { key: 'points', title: 'Puntos de entrada y refuerzo', path: [...ENC, 'points'], byId: true, value: { t: 'cells' }, make: [] },
  { key: 'triggers', title: 'Eventos', path: [...ENC, 'triggers'], fields: [id, { k: 'on', label: 'Cuándo', t: 'one', of: 'on' }, { k: 'when', label: 'Solo si', t: 'list', of: 'condition' }, { k: 'repeat', label: 'Cada vez, no solo la primera', t: 'bool', opt: true }, doList], make: { id: 'evento', on: { type: 'start' }, do: [] } },
  { key: 'entries', title: 'Llegada según el desenlace anterior', hint: 'El desenlace del encuentro anterior decide desde qué punto se empieza.', path: [...ENC, 'entries'], byId: true, value: { t: 'pick', from: 'points' } as never, make: '' },
];

/** Panel of the world creator for everything declarative in an encounter (encounter.ts), section by section. */
@Component({
  selector: 'aoth-editor-encounter',
  imports: [EditorForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    details { border-bottom: 1px solid var(--line); padding: 4px 0; }
    details details { border: 0; margin-left: 6px; }
    summary { cursor: pointer; } details:not(details details) > summary { color: var(--gold-hi); font-weight: 600; }
    .row { display: flex; gap: 6px; align-items: center; margin: 4px 0; } .row input { flex: 1; min-width: 0; }
  `,
  template: `
    <h3>Encuentro</h3>
    <aoth-editor-form [fields]="link" [value]="def().mission ?? {}" [path]="['mission']" [host]="host()" />
    <aoth-editor-form [fields]="clock" [value]="def().clock ?? {}" [path]="['clock']" [host]="host()" />
    @if (def().clock) { <button type="button" class="btn small ghost" (click)="host().set(['clock'], undefined)">Quitar reloj</button> }
    @for (s of view(); track s.key) {
      <details [attr.data-testid]="'ed-sec-' + s.key" [open]="s.items.some(isFocus)">
        <summary>{{ s.title }} ({{ s.items.length }})</summary>
        @if (s.hint) { <p class="ed-hint">{{ s.hint }}</p> }
        @for (it of s.items; track it.key) {
          <details [open]="isFocus(it)" [attr.data-focus]="isFocus(it) || null" [attr.data-testid]="'ed-item-' + s.key + '-' + it.name">
            <summary>{{ it.label }}</summary>
            <aoth-editor-form [fields]="it.fields" [value]="it.value" [path]="it.path" [host]="host()" />
            <button type="button" class="btn small ghost" (click)="host().set(it.whole, undefined)">Quitar</button>
          </details>
        }
        @if (s.make !== undefined) {
          <div class="row">
            @if (s.byId) { <input #nm [attr.aria-label]="'Id nuevo en ' + s.title" placeholder="id" /> <button type="button" class="btn small ghost" (click)="addById(s, nm)">Añadir</button> }
            @else { <button type="button" class="btn small ghost" (click)="add(s)">Añadir</button> }
          </div>
        }
      </details>
    }`,
})
export class EditorEncounter {
  readonly def = input.required<MapDef>();
  readonly host = input.required<FormHost>();
  /** Id of the thing picked on the map: its form opens. */
  readonly focus = input<string | null>(null);
  readonly link: Field[] = [{ k: 'next', label: 'Encuentro siguiente', t: 'pick', from: 'maps', opt: true }];
  readonly clock: Field[] = [{ k: 'rule', label: 'El reloj avanza', t: 'pick', from: 'rules', opt: true }, { k: 'limit', label: 'Límite', t: 'num' }];

  readonly view = computed(() => SECTIONS.map((s) => {
    const at = s.path.reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], this.def()) ?? (s.byId ? {} : []);
    const items = Object.entries(at as Record<string, Record<string, unknown>>).map(([k, value]) => {
      const key = s.byId ? k : +k, name = String(value?.['id'] ?? (s.byId ? k : (value?.['defId'] ?? k)));
      const label = s.key === 'triggers' ? `${name} · ${onLabel((value as unknown as TriggerDef).on)}` : s.key === 'enemies' ? `${this.host().options('enemies').find((e) => e.id === name)?.name ?? name} (${value['x']}, ${value['y']})` : name;
      const whole = [...s.path, key];
      return s.value
        ? { key, name, label, value: at, path: s.path, whole, fields: [{ ...s.value, k, label: s.title } as Field] }
        : { key, name, label, value, path: whole, whole, fields: s.fields! };
    });
    return { ...s, items };
  }));

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    effect(() => { if (this.focus()) setTimeout(() => el.querySelector('[data-focus]')?.scrollIntoView({ block: 'nearest' })); });
  }
  isFocus = (it: { name: string }) => it.name === this.focus();
  add(s: Section) {
    const now = this.view().find((x) => x.key === s.key)!.items, made = structuredClone(s.make) as { id?: string };
    if (made.id) made.id = `${made.id}_${now.length + 1}`;
    this.host().set([...s.path, now.length], made);
  }
  addById(s: Section, el: HTMLInputElement) {
    const k = el.value.trim();
    if (k && !this.view().find((x) => x.key === s.key)!.items.some((i) => i.name === k)) this.host().set([...s.path, k], structuredClone(s.make));
    el.value = '';
  }
}
