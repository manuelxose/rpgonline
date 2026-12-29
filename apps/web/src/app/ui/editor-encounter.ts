import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input } from '@angular/core';
import type { MapDef, RiteDef, TriggerDef } from '@aoth/game-core';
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
  /** Objects inside each item, with a form of their own; one with `make` may be there or not. */
  parts?: { at: Path; title: string; fields: Field[]; make?: unknown }[];
  /** Only once the encounter has this. */
  needs?: 'cargo' | 'gauges' | 'rite' | 'blaze';
}
const n = (k: string, label: string): Field => ({ k, label, t: 'num' });
const STAINS = [n('minor', 'Casillas de la ofrenda'), n('major', 'Casillas de la invocación'), n('perHero', 'Más por héroe desde el 3.º'), n('most', 'Máximo a la vez')];
const SECTIONS: Section[] = [
  { key: 'mild', title: 'Rito: sangre más floja', hint: 'Cambia la sangre de quien celebra. Vale la primera de la lista que cumpla sus condiciones.', needs: 'rite', path: [...ENC, 'rite', 'blood', 'mild'], make: { when: [{ type: 'party', max: 2 }], minor: 0 },
    fields: [{ k: 'when', label: 'Solo si', t: 'list', of: 'condition' }, ...STAINS.map((f): Field => ({ ...f, opt: true })), { k: 'spare', label: 'Nunca en', t: 'many', from: 'areas', opt: true }] },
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
    { k: 'pool', label: 'O se reparte de', t: 'pick', from: 'pools', opt: true }, { k: 'solid', label: 'Cierra el paso', t: 'bool', opt: true }, { k: 'mark', label: 'Solo está ahí: nadie lo usa', t: 'bool', opt: true }, { k: 'repeat', label: 'Se puede repetir', t: 'bool', opt: true }, { k: 'rests', label: 'Y descansa (rondas)', t: 'num', opt: true }, { k: 'fail', label: 'Si falla la prueba', t: 'list', of: 'action' }] },
  { key: 'gifts', title: 'Dones de un enemigo', hint: 'Lo que hace aquí además de su ficha. Los dados son de defensa: cada escudo es una casilla.', path: [...ENC, 'gifts'],
    fields: [{ k: 'defId', label: 'Enemigo', t: 'pick', from: 'enemies' }, { k: 'when', label: 'Solo si', t: 'list', of: 'condition' }, { k: 'cover', label: 'Defensa por cada enemigo a su lado', t: 'num', opt: true },
      { k: 'dodge', label: 'Se desvanece al atacarla', t: 'many', from: 'guards', opt: true }, { k: 'blink', label: 'Se desvanece tras su turno', t: 'many', from: 'guards', opt: true }, { k: 'text', label: 'La primera vez se cuenta', t: 'prose', opt: true }], make: { defId: 'morvane', cover: 1 } },
  { key: 'contents', title: 'Contenidos', path: [...ENC, 'contents'], byId: true, fields: [{ k: 'text', label: 'Al encontrarlo', t: 'prose' }, doList], make: {} },
  { key: 'pools', title: 'Grupos de escondites', hint: 'El primer contenido marcado sale siempre; los demás, al azar.', path: [...ENC, 'pools'], byId: true, value: { t: 'many', from: 'contents' } as never, make: [] },
  { key: 'supports', title: 'Pilares', path: [...ENC, 'supports'], fields: [id, ...xy, { k: 'integrity', label: 'Integridad', t: 'num' }, { k: 'fall', label: 'Al caer', t: 'list', of: 'action' }] },
  { key: 'gauges', title: 'Medidores', hint: 'Una alarma, una presión: suben al cerrar cada ronda. Un horno o un crisol del decorado sigue al primero.', path: [...ENC, 'gauges'], make: { id: 'medidor', name: '', max: 100, perRound: 10 },
    fields: [id, { k: 'name', label: 'Nombre', t: 'prose' }, { k: 'max', label: 'Hasta', t: 'num' }, { k: 'start', label: 'Empieza en', t: 'num', opt: true }, { k: 'perRound', label: 'Sube cada ronda', t: 'num', opt: true }, { k: 'perHero', label: 'Más por héroe desde el 3.º', t: 'num', opt: true }, { k: 'grace', label: 'Rondas al máximo antes de reventar', t: 'num', opt: true }],
    parts: [
      { at: ['warn'], title: 'Aviso', make: { at: 70, below: 45 }, fields: [{ k: 'at', label: 'Salta en', t: 'num' }, { k: 'below', label: 'Se quita por debajo de', t: 'num' }] },
      { at: ['keeper'], title: 'Quien lo alimenta', make: { by: 'vhar', gain: 8, breaks: [4, 6, 8] }, fields: [{ k: 'by', label: 'Enemigo', t: 'pick', from: 'enemies' }, { k: 'gain', label: 'Suma si canaliza', t: 'num' }] },
      { at: ['keeper', 'breaks'], title: 'Daño que corta la canalización', fields: [{ k: '0', label: 'Con 2 héroes', t: 'num' }, { k: '1', label: 'Con 3 héroes', t: 'num' }, { k: '2', label: 'Con 4 héroes', t: 'num' }] },
    ] },
  { key: 'entered', title: 'Primer medidor: según el desenlace anterior', needs: 'gauges', path: [...ENC, 'gauges', 0, 'entered'], byId: true, value: { t: 'num' } as never, make: 0 },
  { key: 'cargo', title: 'Dónde puede estar cada carga', needs: 'cargo', path: [...ENC, 'cargo', 'at'], value: { t: 'cells' } as never, make: [] },
  { key: 'sites', title: 'Edificios en llamas', hint: 'Cada uno guarda a una persona por ficha de fuego. Al llegar la ruina al límite se pierde a una.', needs: 'blaze', path: [...ENC, 'blaze', 'sites'],
    fields: [id, { k: 'name', label: 'Nombre', t: 'prose' }, { k: 'area', label: 'Área', t: 'pick', from: 'areas' }, n('tokens', 'Fichas de fuego'), n('limit', 'Ruina que pierde a una')], make: { id: 'edificio', tokens: 2, limit: 7 } },
  { key: 'lifts', title: 'Montacargas', hint: 'Casillas de abajo y de arriba, por parejas y en el mismo orden.', path: ['lifts'], fields: [id, { k: 'low', label: 'Abajo', t: 'cells' }, { k: 'high', label: 'Arriba', t: 'cells' }], make: { id: 'lift', low: [], high: [] } },
  { key: 'points', title: 'Puntos de entrada y refuerzo', path: [...ENC, 'points'], byId: true, value: { t: 'cells' }, make: [] },
  { key: 'triggers', title: 'Eventos', path: [...ENC, 'triggers'], fields: [id, { k: 'on', label: 'Cuándo', t: 'one', of: 'on' }, { k: 'when', label: 'Solo si', t: 'list', of: 'condition' }, { k: 'repeat', label: 'Cada vez, no solo la primera', t: 'bool', opt: true }, doList], make: { id: 'evento', on: { type: 'start' }, do: [] } },
  { key: 'entries', title: 'Llegada según el desenlace anterior', hint: 'El desenlace del encuentro anterior decide desde qué punto se empieza.', path: [...ENC, 'entries'], byId: true, value: { t: 'pick', from: 'points' } as never, make: '' },
];

/** The rite (rite.ts), one form for each of its parts. Lists of numbers are edited by position. */
const RITE: { at: Path; title?: string; fields: Field[] }[] = [
  { at: [], fields: [{ k: 'by', label: 'Quien lo celebra', t: 'pick', from: 'enemies' }, { k: 'area', label: 'Dónde', t: 'pick', from: 'areas' }, n('keeps', 'Vida que nunca paga')] },
  { at: ['limit'], title: 'Límite', fields: [n('0', 'Con 2 héroes'), n('1', 'Con 3 héroes'), n('2', 'Con 4 héroes')] },
  { at: ['minor'], title: 'Ofrenda', fields: [n('cost', 'Vida que cuesta'), n('gain', 'Cuánto avanza')] },
  { at: ['major'], title: 'Gran invocación', fields: [{ k: 'test', label: 'Prueba', t: 'pick', from: 'attributes' }, { k: 'dice', label: 'Dados', t: 'many', from: 'dice' }, n('gain', 'Avance seguro')] },
  { at: ['blood'], title: 'Sangre en el suelo', fields: [...STAINS, n('tire', 'Fatiga al pisarla'), { k: 'rises', label: 'Qué se levanta', t: 'pick', from: 'enemies' }, { k: 'stays', label: 'La que sobra se queda', t: 'bool' }, { k: 'spare', label: 'Nunca en', t: 'many', from: 'areas' }] },
  { at: ['blood', 'near'], title: 'Distancia a los héroes', fields: [n('0', 'Desde'), n('1', 'Hasta')] },
  { at: ['shield'], title: 'Golpe compartido', fields: [{ k: 'by', label: 'Guardián', t: 'pick', from: 'enemies' }, n('most', 'Daño máximo')] },
];
/** Loads carried by hand (cargo.ts). */
const CARGO: Field[] = [id, { k: 'name', label: 'Cómo se llama cada una', t: 'prose' }, { k: 'stations', label: 'Se estabiliza en', t: 'many', from: 'props' }, { k: 'terminal', label: 'Se entrega en', t: 'pick', from: 'props' }, { k: 'exits', label: 'Y también en', t: 'many', from: 'props', opt: true }, { k: 'look', label: 'Aspecto', t: 'pick', from: 'loads', opt: true }];
/** Buildings on fire (blaze.ts). */
const BLAZE: Field[] = [{ k: 'by', label: 'Quién aviva el fuego', t: 'pick', from: 'enemies' }, { k: 'from', label: 'Y desde lejos, en', t: 'pick', from: 'areas' }, { k: 'buckets', label: 'Cubos en la orilla', t: 'cells' }];
const HELP: Field[] = [{ k: 'name', label: 'Quién acude si se le llama', t: 'prose' }, n('less', 'Ruina que quita')];
/** A gate held against the Hollow (bulwark.ts): the parts with `make` may be there or not. */
const area = (k: string, label: string): Field => ({ k, label, t: 'pick', from: 'areas' });
const BULWARK: { at: Path; title?: string; fields: Field[]; make?: unknown }[] = [
  { at: [], fields: [{ k: 'name', label: 'Cómo se llama', t: 'prose' }, { k: 'gates', label: 'Hojas', t: 'many', from: 'gates' }, n('hp', 'Vida'), n('perHero', 'Más por héroe'), n('shields', 'Escudos fijos'), { k: 'behind', label: 'Ningún enemigo pisa, mientras aguante', t: 'many', from: 'areas' }] },
  { at: ['goal'], title: 'Por dónde gana la Hueca', fields: [area('area', 'Salida del lugarteniente'), { k: 'outcome', label: 'Desenlace', t: 'id' }] },
  { at: ['flank'], title: 'Salida lateral que la desgasta', make: { area: '', harm: 3 }, fields: [area('area', 'Área de salida'), n('harm', 'Vida que quita cada uno')] },
  { at: ['perch'], title: 'Posición elevada para disparar', make: { x: 0, y: 0, from: '' }, fields: [...xy, area('from', 'La usa quien está en')] },
  { at: ['reserves'], title: 'Refuerzos por marcas del reloj', make: { marks: [3, 7, 10], groups: [], at: ['', ''], leaders: [], leaderAt: '' }, fields: [{ k: 'groups', label: 'Un grupo en cada marca', t: 'many', from: 'enemies' }, { k: 'leaders', label: 'Un lugarteniente de', t: 'many', from: 'enemies' }, { k: 'leaderAt', label: 'Que llega a', t: 'pick', from: 'points' }] },
  { at: ['reserves', 'marks'], title: 'Marcas del reloj', fields: [n('0', '1.ª'), n('1', '2.ª'), n('2', '3.ª')] },
  { at: ['reserves', 'at'], title: 'Cada grupo se reparte entre', fields: [{ k: '0', label: 'Un punto', t: 'pick', from: 'points' }, { k: '1', label: 'Y otro', t: 'pick', from: 'points' }] },
];
/** Those who fight under the players' orders (levy.ts). */
const LEVY: Field[] = [{ k: 'defId', label: 'Quiénes', t: 'pick', from: 'fighters' }, { k: 'at', label: 'Dónde esperan', t: 'pick', from: 'points' }, { k: 'from', label: 'Tantos como salvados en', t: 'pick', from: 'maps', opt: true }, n('otherwise', 'Si no se jugó, cuántos')];
const NEW_RITE = (area: string): RiteDef => ({ by: 'chalice_priestess', area, limit: [30, 28, 24], minor: { cost: 1, gain: 1 }, major: { test: 'will', dice: ['crimson'], gain: 1 }, keeps: 4,
  blood: { minor: 1, major: 1, perHero: 1, most: 8, near: [1, 3], tire: 1, spare: [], rises: 'risen_penitent', stays: true }, shield: { by: 'chalice_warden', most: 3 } });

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
    <details data-testid="ed-sec-rite">
      <summary>Rito ({{ rite().length ? 1 : 0 }})</summary>
      <p class="ed-hint">Un enemigo avanza el reloj con sus propias cartas de ofrenda e invocación, y lo paga con vida.</p>
      @for (r of rite(); track r.title) {
        @if (r.title) { <h4>{{ r.title }}</h4> }
        <aoth-editor-form [fields]="r.fields" [value]="r.value" [path]="r.path" [host]="host()" />
      }
      @if (rite().length) { <button type="button" class="btn small ghost" (click)="endRite()">Quitar rito</button> }
      @else { <button type="button" class="btn small ghost" data-testid="ed-add-rite" (click)="addRite()">Añadir rito</button> }
    </details>
    <details data-testid="ed-sec-load">
      <summary>Cargas que se llevan a mano ({{ cargo() ? 1 : 0 }})</summary>
      @if (cargo(); as c) {
        <aoth-editor-form [fields]="loads" [value]="c" [path]="cargoAt" [host]="host()" />
        <button type="button" class="btn small ghost" (click)="host().set(cargoAt, undefined)">Quitar cargas</button>
      } @else { <button type="button" class="btn small ghost" data-testid="ed-add-load" (click)="host().set(cargoAt, { id: 'carga', name: host().newText(), at: [], stations: [], terminal: '' })">Añadir cargas</button> }
    </details>
    <details data-testid="ed-sec-blaze">
      <summary>Incendio ({{ blaze() ? 1 : 0 }})</summary>
      @if (blaze(); as b) {
        <aoth-editor-form [fields]="fire" [value]="b" [path]="blazeAt" [host]="host()" />
        @if (b.help; as h) { <aoth-editor-form [fields]="help" [value]="h" [path]="helpAt" [host]="host()" /> <button type="button" class="btn small ghost" (click)="host().set(helpAt, undefined)">Quitar ayuda</button> }
        @else { <button type="button" class="btn small ghost" (click)="host().set(helpAt, { name: host().newText(), less: 3 })">Añadir ayuda</button> }
        <button type="button" class="btn small ghost" (click)="host().set(blazeAt, undefined)">Quitar incendio</button>
      } @else { <button type="button" class="btn small ghost" data-testid="ed-add-blaze" (click)="host().set(blazeAt, { sites: [], by: 'goblin_archer', from: def().startArea, buckets: [] })">Añadir incendio</button> }
    </details>
    <details data-testid="ed-sec-bulwark">
      <summary>Barricada ({{ bulwark().length ? 1 : 0 }})</summary>
      <p class="ed-hint">Una puerta con vida: los héroes la cruzan sin abrirla y los enemigos la golpean hasta echarla abajo.</p>
      @for (p of bulwark(); track p.title) {
        @if (p.title) { <label><h4>{{ p.title }}</h4>@if (p.make) { <input type="checkbox" [checked]="!!p.value" (change)="host().set(p.path, p.value ? undefined : p.make)" /> }</label> }
        @if (p.value) { <aoth-editor-form [fields]="p.fields" [value]="p.value" [path]="p.path" [host]="host()" /> }
      }
      @if (bulwark().length) { <button type="button" class="btn small ghost" (click)="host().set(bulwarkAt, undefined)">Quitar barricada</button> }
      @else { <button type="button" class="btn small ghost" data-testid="ed-add-bulwark" (click)="host().set(bulwarkAt, { name: host().newText(), gates: [], hp: 10, perHero: 3, shields: 3, behind: [], goal: { area: '', outcome: '' } })">Añadir barricada</button> }
      <aoth-editor-form [fields]="parapets" [value]="def()" [path]="[]" [host]="host()" />
    </details>
    <details data-testid="ed-sec-levy">
      <summary>Guardias a las órdenes de los héroes ({{ levy() ? 1 : 0 }})</summary>
      @if (levy(); as l) {
        <aoth-editor-form [fields]="post" [value]="l" [path]="levyAt" [host]="host()" />
        <button type="button" class="btn small ghost" (click)="host().set(levyAt, undefined)">Quitar guardias</button>
      } @else { <button type="button" class="btn small ghost" data-testid="ed-add-levy" (click)="host().set(levyAt, { defId: 'caladen_guard', at: '', otherwise: 2 })">Añadir guardias</button> }
    </details>
    @for (s of view(); track s.key) {
      <details [attr.data-testid]="'ed-sec-' + s.key" [open]="s.items.some(isFocus)">
        <summary>{{ s.title }} ({{ s.items.length }})</summary>
        @if (s.hint) { <p class="ed-hint">{{ s.hint }}</p> }
        @for (it of s.items; track it.key) {
          <details [open]="isFocus(it)" [attr.data-focus]="isFocus(it) || null" [attr.data-testid]="'ed-item-' + s.key + '-' + it.name">
            <summary>{{ it.label }}</summary>
            <aoth-editor-form [fields]="it.fields" [value]="it.value" [path]="it.path" [host]="host()" />
            @for (p of it.parts; track p.title) {
              <label><h4>{{ p.title }}</h4>@if (p.make) { <input type="checkbox" [checked]="!!p.value" (change)="host().set(p.path, p.value ? undefined : p.make)" /> }</label>
              @if (p.value) { <aoth-editor-form [fields]="p.fields" [value]="p.value" [path]="p.path" [host]="host()" /> }
            }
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

  readonly cargoAt = [...ENC, 'cargo'];
  readonly fire = BLAZE; readonly help = HELP; readonly blazeAt = [...ENC, 'blaze']; readonly helpAt = [...ENC, 'blaze', 'help'];
  readonly blaze = computed(() => this.def().mission?.encounter?.blaze);
  readonly bulwarkAt = [...ENC, 'bulwark']; readonly levyAt = [...ENC, 'levy']; readonly post = LEVY;
  readonly parapets: Field[] = [{ k: 'parapets', label: 'Áreas con pretil: nadie cae al ser empujado', t: 'many', from: 'areas', opt: true }];
  readonly levy = computed(() => this.def().mission?.encounter?.levy);
  readonly bulwark = computed(() => {
    const b = this.def().mission?.encounter?.bulwark as unknown as Record<string, unknown> | undefined;
    return b ? BULWARK.map((p) => ({ ...p, make: structuredClone(p.make), path: [...this.bulwarkAt, ...p.at], value: p.at.reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], b) as Record<string, unknown> | undefined })).filter((p) => p.make || p.value) : [];
  });
  readonly loads = CARGO;
  readonly cargo = computed(() => this.def().mission?.encounter?.cargo);

  readonly view = computed(() => SECTIONS.filter((s) => !s.needs || [this.def().mission?.encounter?.[s.needs] ?? []].flat().length).map((s) => {
    const at = s.path.reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], this.def()) ?? (s.byId ? {} : []);
    const items = Object.entries(at as Record<string, Record<string, unknown>>).map(([k, value]) => {
      const key = s.byId ? k : +k, name = String(value?.['id'] ?? (s.byId ? k : (value?.['defId'] ?? k)));
      const label = s.key === 'triggers' ? `${name} · ${onLabel((value as unknown as TriggerDef).on)}` : s.key === 'enemies' ? `${this.host().options('enemies').find((e) => e.id === name)?.name ?? name} (${value['x']}, ${value['y']})` : name;
      const whole = [...s.path, key], under = (at: Path) => at.reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], value);
      const parts = (s.parts ?? []).map((p) => ({ ...p, make: structuredClone(p.make), path: [...whole, ...p.at], value: under(p.at) })).filter((p) => p.make || p.value);
      return s.value
        ? { key, name, label, value: at, path: s.path, whole, parts, fields: [{ ...s.value, k, label: s.title } as Field] }
        : { key, name, label, value, path: whole, whole, parts, fields: s.fields! };
    });
    return { ...s, items };
  }));

  readonly rite = computed(() => {
    const rite = this.def().mission?.encounter?.rite as unknown as Record<string, never> | undefined;
    return rite ? RITE.map((r) => ({ ...r, path: [...ENC, 'rite', ...r.at], value: r.at.reduce<Record<string, never> | undefined>((o, k) => o?.[k], rite) })).filter((r) => r.value) : [];
  });
  addRite() { this.host().set([...ENC, 'rite'], NEW_RITE(this.def().bossArea)); this.host().set(['clock'], { rule: 'rite', limit: 24 }); }
  endRite() { this.host().set([...ENC, 'rite'], undefined); this.host().set(['clock'], undefined); }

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
