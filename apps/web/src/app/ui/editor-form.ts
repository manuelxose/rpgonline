import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ActionDef, ConditionDef, RoleDef, TriggerOn } from '@aoth/game-core';

/** Where a choice comes from: the map being edited or the game's content. */
export type Source = 'fighters' | 'areas' | 'goals' | 'objectives' | 'props' | 'supports' | 'crackable' | 'pools' | 'contents' | 'points' | 'enemies' | 'items' | 'gates' | 'maps' | 'attributes' | 'statuses' | 'looks' | 'loads' | 'arrivals' | 'spawnPoints' | 'endings' | 'relics' | 'tones' | 'sides' | 'acts' | 'rules' | 'dice' | 'guards' | 'gauges' | 'gaugeSays' | 'cargoIs' | 'cargo' | 'colours';
type Union = 'action' | 'condition' | 'on' | 'role';
/** One property of an encounter object and how it is edited. `opt`: may be left out. */
export type Field = { k: string; label: string; opt?: true } & (
  | { t: 'id' } | { t: 'num' } | { t: 'bool' }
  /** Text id: edits the two languages behind it. */
  | { t: 'prose' }
  | { t: 'pick'; from: Source } | { t: 'many'; from: Source }
  | { t: 'cells' }
  | { t: 'list'; of: Union } | { t: 'one'; of: Union });

const pick = (k: string, label: string, from: Source, opt?: true): Field => ({ k, label, t: 'pick', from, ...(opt ? { opt } : {}) });
const num = (k: string, label: string, opt?: true): Field => ({ k, label, t: 'num', ...(opt ? { opt } : {}) });
const bool = (k: string, label: string): Field => ({ k, label, t: 'bool', opt: true });
const cells: Field = { k: 'cells', label: 'Casillas', t: 'cells' };
type Schema<T extends string> = Record<T, { label: string; fields: Field[]; make?: Record<string, unknown> }>;

const ACTIONS: Schema<ActionDef['type']> = {
  say: { label: 'Narrar', fields: [{ k: 'text', label: 'Texto', t: 'prose' }, pick('tone', 'Tono', 'tones', true)] },
  flag: { label: 'Marcar bandera', fields: [{ k: 'id', label: 'Bandera', t: 'id' }] },
  spawn: { label: 'Refuerzos', fields: [pick('defId', 'Enemigo', 'enemies'), pick('at', 'Punto', 'spawnPoints'), pick('enter', 'Cómo llegan', 'arrivals', true), num('n', 'Cuántos', true), num('perHero', 'Más por héroe desde el 3.º', true), num('hp', 'Vida', true), pick('relic', 'Lleva la reliquia', 'relics', true), { k: 'role', label: 'Conducta', t: 'one', of: 'role', opt: true }, bool('acts', 'Atacan nada más llegar')], make: { n: 1 } },
  survivors: { label: 'Llegan los supervivientes', fields: [pick('at', 'Punto', 'points'), pick('enter', 'Cómo llegan', 'arrivals', true)] },
  turn: { label: 'Un jefe cambia de actitud', fields: [pick('defId', 'Enemigo', 'enemies')] },
  reveal: { label: 'Descubrir área', fields: [{ k: 'area', label: 'Áreas', t: 'many', from: 'areas' }, bool('quiet', 'Sin contarlo en la crónica')], make: { area: [] } },
  wake: { label: 'Despertar', fields: [pick('defId', 'Enemigo', 'enemies')] },
  open: { label: 'Abrir', fields: [pick('object', 'Puerta, reja, palanca u objeto', 'gates')] },
  close: { label: 'Cerrar', fields: [pick('object', 'Puerta, reja, palanca u objeto', 'gates')] },
  objective: { label: 'Avanzar objetivo', fields: [pick('id', 'Objetivo', 'objectives'), num('n', 'Hasta', true), num('add', 'O sumarle', true)] },
  goal: { label: 'Avanzar objetivo secundario', fields: [pick('id', 'Objetivo', 'goals'), num('n', 'Cuánto', true)] },
  clock: { label: 'Mover el reloj', fields: [num('n', 'Pasos')], make: { n: 1 } },
  stain: { label: 'Manchar de sangre (con un rito)', fields: [num('n', 'Casillas')], make: { n: 1 } },
  end: { label: 'Terminar el encuentro', fields: [pick('by', 'Gana', 'sides'), { k: 'outcome', label: 'Desenlace', t: 'id' }], make: { by: 'heroes' } },
  crack: { label: 'Agrietar pilar', fields: [pick('support', 'Pilar', 'crackable'), num('n', 'Daño', true)], make: { support: 'weakest' } },
  block: { label: 'Derrumbar sobre', fields: [cells], make: { cells: [] } },
  clear: { label: 'Abrir paso en', fields: [cells], make: { cells: [] } },
  flood: { label: 'Inundar', fields: [cells], make: { cells: [] } },
  scorch: { label: 'Chamuscar las cargas de', fields: [pick('area', 'Área', 'areas')] },
  burn: { label: 'Prender casillas', fields: [cells, bool('out', 'Apagarlas')], make: { cells: [] } },
  hurt: { label: 'Herir', fields: [num('n', 'Daño'), bool('all', 'A todos')], make: { n: 1 } },
  tire: { label: 'Fatigar', fields: [num('n', 'Fatiga'), bool('all', 'A todos')], make: { n: 1 } },
  status: { label: 'Estado', fields: [pick('status', 'Estado', 'statuses'), num('rounds', 'Rondas'), bool('all', 'A todos')], make: { rounds: 1 } },
  give: { label: 'Dar objeto', fields: [pick('item', 'Objeto', 'items')] },
  ruleOut: { label: 'Descartar escondites', fields: [pick('pool', 'Grupo', 'pools'), num('n', 'Cuántos')], make: { n: 1 } },
  role: { label: 'Cambiar conducta', fields: [pick('defId', 'Enemigo', 'enemies'), { k: 'role', label: 'Conducta (ninguna: pelea)', t: 'one', of: 'role', opt: true }] },
  recall: { label: 'Llevar a un enemigo a', fields: [pick('defId', 'Enemigo', 'enemies'), pick('at', 'Punto', 'points'), bool('whole', 'Con toda su vida'), { k: 'heal', label: 'O se cura con estos dados', t: 'many', from: 'dice', opt: true }] },
  each: { label: 'Para cada héroe', fields: [bool('downed', 'Solo los caídos'), { k: 'do', label: 'Entonces', t: 'list', of: 'action' }], make: { do: [] } },
  test: { label: 'Prueba de quien lo activa', fields: [pick('attribute', 'Atributo', 'attributes'), { k: 'pass', label: 'Si la supera', t: 'list', of: 'action' }, { k: 'fail', label: 'Si falla', t: 'list', of: 'action' }], make: { attribute: 'strength', pass: [], fail: [] } },
  sweep: { label: 'Arrastrar a quien lo activa', fields: [pick('at', 'Punto', 'points')] },
  shuffle: { label: 'Volver a esconder', fields: [pick('pool', 'Grupo', 'pools')] },
  drift: { label: 'Llevar por el agua', fields: [pick('pool', 'Grupo', 'pools'), pick('at', 'Punto', 'points')] },
  gauge: { label: 'Mover un medidor', fields: [pick('id', 'Medidor', 'gauges'), num('n', 'Cuánto (negativo, baja)'), num('ease', 'Y frena la próxima subida en', true)], make: { n: -10 } },
  burst: { label: 'Estallar alrededor de quien lo activa', fields: [num('reach', 'Alcance'), num('harm', 'Daño a los enemigos'), num('heal', 'Vida a los héroes'), num('rest', 'Fatiga que quita')], make: { reach: 3, harm: 2, heal: 2, rest: 2 } },
  later: { label: 'Más tarde', fields: [num('rounds', 'Rondas'), { k: 'do', label: 'Entonces', t: 'list', of: 'action' }], make: { rounds: 1, do: [] } },
};
const CONDITIONS: Schema<ConditionDef['type']> = {
  flag: { label: 'Bandera', fields: [{ k: 'id', label: 'Bandera', t: 'id' }, bool('not', 'No está')] },
  round: { label: 'Ronda', fields: [num('from', 'Desde', true), num('to', 'Hasta', true), num('every', 'Cada', true)] },
  party: { label: 'Tamaño del grupo', fields: [num('min', 'Mínimo', true), num('max', 'Máximo', true)] },
  act: { label: 'Acto', fields: [pick('act', 'Acto', 'acts')], make: { act: 1 } },
  supports: { label: 'Pilares en pie', fields: [num('min', 'Mínimo', true), num('max', 'Máximo', true)] },
  clock: { label: 'Reloj', fields: [num('min', 'Mínimo', true), num('share', 'O parte del límite (0–1)', true)], make: { min: 1 } },
  entered: { label: 'Cómo acabó el encuentro anterior', fields: [{ k: 'by', label: 'Desenlaces (separados por comas)', t: 'id' }, bool('not', 'Ninguno de ellos')], make: { by: [] } },
  alive: { label: 'Enemigo en pie', fields: [pick('defId', 'Enemigo', 'enemies'), bool('not', 'Ya no')] },
  near: { label: 'Enemigo junto a', fields: [pick('defId', 'Enemigo', 'enemies'), pick('at', 'Punto', 'points'), bool('not', 'No lo está')] },
  gauge: { label: 'Medidor', fields: [pick('id', 'Medidor', 'gauges'), num('min', 'Mínimo', true), num('max', 'Máximo', true)] },
  cargo: { label: 'Cargas', fields: [pick('is', 'Las que', 'cargoIs'), num('min', 'Mínimo', true), num('max', 'Máximo', true)], make: { is: 'out' } },
  token: { label: 'Un héroe lleva la ficha', fields: [pick('colour', 'Color', 'colours'), bool('self', 'Justo quien lo activa')], make: { colour: 'white' } },
  opened: { label: 'Objeto ya usado', fields: [pick('prop', 'Objeto', 'props'), bool('not', 'Aún no, o vuelto a cerrar')] },
  holding: { label: 'Alguien lleva', fields: [pick('item', 'Objeto', 'items'), bool('self', 'Justo quien lo activa'), bool('not', 'Nadie')] },
};
const ONS: Schema<TriggerOn['type']> = {
  start: { label: 'Al empezar', fields: [] }, round: { label: 'Cada ronda', fields: [] }, hollow: { label: 'En el turno del Hueco', fields: [] },
  opened: { label: 'Al abrir', fields: [pick('prop', 'Objeto', 'props')] },
  killed: { label: 'Al caer', fields: [pick('defId', 'Enemigo', 'enemies')] },
  felled: { label: 'Cuando iba a caer (y no cae)', fields: [pick('defId', 'Enemigo', 'enemies')] },
  hurt: { label: 'Al bajar de vida', fields: [pick('defId', 'Enemigo', 'enemies'), num('below', 'Por debajo de (0–1)')], make: { below: 0.5 } },
  enters: { label: 'Al entrar en', fields: [{ k: 'area', label: 'Áreas', t: 'many', from: 'areas' }, bool('all', 'Todo el grupo')] },
  collapsed: { label: 'Al derrumbarse', fields: [pick('support', 'Pilar', 'supports', true)] },
  delivered: { label: 'Al entregar un objeto o una carga', fields: [pick('pool', 'Grupo', 'cargo'), bool('lost', 'Solo si se lo llevó el enemigo')] },
  gauge: { label: 'Un medidor llega a', fields: [pick('id', 'Medidor', 'gauges'), num('at', 'Este valor', true), pick('is', 'O a este aviso', 'gaugeSays', true)] },
  flag: { label: 'Al marcarse la bandera', fields: [{ k: 'id', label: 'Bandera', t: 'id' }] },
  clock: { label: 'Al agotarse el reloj', fields: [] },
};
const ROLES: Schema<RoleDef['kind']> = {
  guard: { label: 'Guarda un área', fields: [pick('area', 'Área', 'areas')] },
  bearer: { label: 'Se lleva objetos o cargas', fields: [pick('pool', 'Grupo', 'cargo'), pick('area', 'A', 'areas')] },
  wrecker: { label: 'Derriba pilares', fields: [] },
  hunter: { label: 'Persigue a quien lleva una carga', fields: [] },
  seeker: { label: 'Va hasta un punto y se queda', fields: [pick('at', 'Punto', 'points')] },
};
const UNIONS: Record<Union, { tag: 'type' | 'kind'; schema: Schema<string> }> = {
  action: { tag: 'type', schema: ACTIONS }, condition: { tag: 'type', schema: CONDITIONS }, on: { tag: 'type', schema: ONS }, role: { tag: 'kind', schema: ROLES },
};
export const onLabel = (on: TriggerOn) => ONS[on.type].label;

export type Path = (string | number)[];
/** What a form needs from the editor: choices, texts, a way to write a value at a path, and to mark cells on the map. */
export interface FormHost {
  options(from: Source): { id: string; name: string }[];
  text(id: string): { es: string; en: string };
  setText(id: string, lang: 'es' | 'en', v: string): void;
  /** `undefined` removes the property (or the list item). */
  set(path: Path, v: unknown): void;
  newText(): string;
  markCells(path: Path): void;
  marking(path: Path): boolean;
}

/** Edits any object of the encounter from the description of its fields; lists of actions and conditions nest the same form. */
@Component({
  selector: 'aoth-editor-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; }
    label, .cells { display: flex; align-items: center; gap: 6px; justify-content: space-between; margin-block: 3px; font-size: 12px; }
    label > input:not([type=checkbox]), label > select { width: 58%; min-width: 0; }
    .prose { display: grid; gap: 3px; margin-block: 3px; font-size: 12px; }
    textarea { width: 100%; min-height: 34px; font: inherit; background: #1c1619; color: inherit; border: 1px solid var(--line); border-radius: 4px; padding: 3px 6px; resize: vertical; }
    .item { border-left: 2px solid var(--line); padding: 2px 0 4px 8px; margin: 4px 0; }
    .head { display: flex; gap: 4px; align-items: center; } .head select { flex: 1; min-width: 0; }
    .many { display: flex; flex-wrap: wrap; gap: 2px 8px; } .many label { justify-content: flex-start; }
    .on { border-color: var(--gold-hi); color: var(--gold-hi); }
  `,
  template: `
  @for (f of fields(); track f.k) {
    @switch (f.t) {
      @case ('prose') {
        <div class="prose"><span>{{ f.label }}</span>
          <textarea [attr.aria-label]="f.label + ' (español)'" [value]="host().text(at(f.k)).es" (change)="prose(f.k, 'es', $any($event.target).value)"></textarea>
          <textarea [attr.aria-label]="f.label + ' (inglés)'" lang="en" [value]="host().text(at(f.k)).en" (change)="prose(f.k, 'en', $any($event.target).value)"></textarea></div>
      }
      @case ('bool') { <label>{{ f.label }}<input type="checkbox" [checked]="!!at(f.k)" (change)="set(f.k, $any($event.target).checked || undefined)" /></label> }
      @case ('num') { <label>{{ f.label }}<input type="number" step="any" [value]="at(f.k) ?? ''" (change)="number(f, $any($event.target).value)" /></label> }
      @case ('id') { <label>{{ f.label }}<input [value]="at(f.k) ?? ''" (change)="word(f, $any($event.target).value)" /></label> }
      @case ('pick') {
        <label>{{ f.label }}<select (change)="set(f.k, choice(f.k, $any($event.target).value))">
          @if (f.opt || at(f.k) === undefined) { <option value="" [selected]="at(f.k) === undefined">—</option> }
          @for (o of host().options($any(f).from); track o.id) { <option [value]="o.id" [selected]="o.id === '' + (at(f.k)?.mapId ?? at(f.k))">{{ o.name }}</option> }
        </select></label>
      }
      @case ('many') {
        <div class="prose"><span>{{ f.label }}</span><div class="many">
          @for (o of host().options($any(f).from); track o.id) { <label><input type="checkbox" [checked]="has(f.k, o.id)" (change)="toggle(f.k, o.id, $any($event.target).checked)" />{{ o.name }}</label> }
        </div></div>
      }
      @case ('cells') {
        <div class="cells">{{ f.label }} ({{ at(f.k)?.length ?? 0 }})
          <button type="button" class="btn small ghost" [class.on]="host().marking(sub(f.k))" (click)="host().markCells(sub(f.k))">{{ host().marking(sub(f.k)) ? 'Marcando…' : 'Marcar en el mapa' }}</button></div>
      }
      @case ('one') {
        <label>{{ f.label }}<select (change)="set(f.k, make($any(f).of, $any($event.target).value))">
          @if (f.opt || !at(f.k)) { <option value="" [selected]="!at(f.k)">—</option> }
          @for (o of kinds($any(f).of); track o.id) { <option [value]="o.id" [selected]="o.id === tag($any(f).of, at(f.k))">{{ o.name }}</option> }
        </select></label>
        @if (at(f.k)) { <div class="item"><aoth-editor-form [fields]="fieldsOf($any(f).of, at(f.k))" [value]="at(f.k)" [path]="sub(f.k)" [host]="host()" /></div> }
      }
      @case ('list') {
        <div class="prose"><span>{{ f.label }}</span></div>
        @for (item of at(f.k) ?? []; track $index; let i = $index) {
          <div class="item">
            <div class="head">
              <select [attr.aria-label]="f.label" (change)="host().set(sub(f.k, i), make($any(f).of, $any($event.target).value))">
                @for (o of kinds($any(f).of); track o.id) { <option [value]="o.id" [selected]="o.id === tag($any(f).of, item)">{{ o.name }}</option> }
              </select>
              <button type="button" class="icon-btn" title="Subir" [disabled]="!i" (click)="swap(f.k, i)">↑</button>
              <button type="button" class="icon-btn" title="Quitar" (click)="host().set(sub(f.k, i), undefined)">✕</button>
            </div>
            <aoth-editor-form [fields]="fieldsOf($any(f).of, item)" [value]="item" [path]="sub(f.k, i)" [host]="host()" />
          </div>
        }
        <select [attr.aria-label]="'Añadir: ' + f.label" (change)="add(f.k, $any(f).of, $any($event.target))">
          <option value="">Añadir…</option>@for (o of kinds($any(f).of); track o.id) { <option [value]="o.id">{{ o.name }}</option> }
        </select>
      }
    }
  }`,
})
export class EditorForm {
  readonly fields = input.required<Field[]>();
  readonly value = input.required<unknown>();
  readonly path = input.required<Path>();
  readonly host = input.required<FormHost>();
  private obj = computed(() => this.value() as Record<string, unknown>);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the shape is given by the schema, not by a type
  at(k: string): any { return this.obj()[k]; }
  sub(...k: Path): Path { return [...this.path(), ...k]; }
  set(k: string, v: unknown) { this.host().set(this.sub(k), v); }
  number(f: Field, v: string) { this.set(f.k, v.trim() === '' || !Number.isFinite(+v) ? (f.opt ? undefined : 0) : +v); }
  /** The condition on the last outcome takes several: they are typed with commas. */
  word(f: Field, v: string) { this.set(f.k, Array.isArray(this.at(f.k)) ? v.split(',').map((s) => s.trim()).filter(Boolean) : v.trim() || (f.opt ? undefined : '')); }
  choice(k: string, v: string) { return v === '' ? undefined : k === 'act' ? +v : k === 'next' ? { mapId: v } : v; }
  has(k: string, id: string) { return [this.at(k) ?? []].flat().includes(id); }
  toggle(k: string, id: string, on: boolean) { const now = ([this.at(k) ?? []].flat() as string[]).filter((x) => x !== id); this.set(k, on ? [...now, id] : now); }
  prose(k: string, lang: 'es' | 'en', v: string) { let id = this.at(k) as string | undefined; if (!id) this.set(k, id = this.host().newText()); this.host().setText(id, lang, v); }
  kinds(of: Union) { return Object.entries(UNIONS[of].schema).map(([id, s]) => ({ id, name: s.label })); }
  tag(of: Union, v: unknown) { return (v as Record<string, string> | undefined)?.[UNIONS[of].tag]; }
  fieldsOf(of: Union, v: unknown) { return UNIONS[of].schema[this.tag(of, v)!]?.fields ?? []; }
  make(of: Union, kind: string) { return kind ? { [UNIONS[of].tag]: kind, ...structuredClone(UNIONS[of].schema[kind]!.make ?? {}) } : undefined; }
  add(k: string, of: Union, el: HTMLSelectElement) { if (el.value) this.set(k, [...(this.at(k) ?? []), this.make(of, el.value)]); el.value = ''; }
  swap(k: string, i: number) { const l = [...this.at(k)]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; this.set(k, l); }
}
