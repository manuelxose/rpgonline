import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import {
  ENEMIES, ELEVATION_RULES, GameMap, addStorey, readPath, removeStorey, writePath,
  type BoardEvent, type DefPath, type MapDef, type MapLink, type MapObject, type SpawnerDef,
} from '@aoth/game-core';
import { KIT } from '../render/art/siege';

/** What a click on the grid or on the 3D view does while one of these panels is open. */
export type SiegeTool =
  | { kind: 'none' }
  | { kind: 'storey'; k: number; ch: string }
  /** Clicks add cells to the list at `path`, or take them out. */
  | { kind: 'cellset'; path: DefPath; label: string; /** only a position: no floor */ flat?: boolean }
  | { kind: 'object'; object: string; rotation: 0 | 1 }
  | { kind: 'dress'; decor: string; face: 'N' | 'S' | 'E' | 'W'; turn: number; scale: number }
  | { kind: 'clear' };
export type SiegeMode = 'floors' | 'links' | 'things' | 'siege' | 'events';

const LINKS: Record<MapLink['kind'], string> = { ladder: 'Escala', stairs: 'Escalera', jump: 'Salto', drop: 'Descuelgue', tunnel: 'Túnel' };
const OBJECTS: Partial<Record<MapObject['kind'], string>> = { gate: 'Reja', door: 'Puerta', lever: 'Palanca', bell: 'Campana de alarma', chest: 'Cofre', trapped_chest: 'Cofre trampa', barrel: 'Barril', shrine: 'Santuario', seal: 'Sello', trap: 'Trampa oculta' };
const DECOR: Record<string, string> = {
  wall_torch: 'Antorcha de pared', smoke: 'Columna de humo', ram: 'Ariete', catapult: 'Catapulta', ballista: 'Balista', mantlet: 'Mantelete', stakes: 'Estacas', siege_ladder: 'Escala de asalto',
  wreck: 'Restos de carro', rack: 'Armero', stand: 'Maniquí de armadura', surgeon: 'Mesa de cirujano', cot: 'Catre', supplies: 'Suministros', windlass: 'Torno de la reja', standard: 'Estandarte', great_bell: 'Campana mayor',
  nest: 'Nido', cocoon: 'Capullo', web: 'Telaraña',
  spout: 'Boca de agua (muro o manantial)', flume: 'Canal de agua',
};
const RULES: { id: keyof typeof ELEVATION_RULES; label: string }[] = [
  { id: 'step', label: 'Niveles que se suben en un paso' }, { id: 'stairs', label: 'Niveles que sube una escalera o rampa' }, { id: 'climbCost', label: 'Coste extra por nivel subido' }, { id: 'meleeLevels', label: 'Alcance vertical cuerpo a cuerpo' },
  { id: 'highGroundLevels', label: 'Ventaja de altura desde (niveles)' }, { id: 'highGroundRange', label: 'Alcance extra con ventaja de altura' }, { id: 'coverShields', label: 'Escudos por cobertura parcial' }, { id: 'fallLevels', label: 'Niveles de caída por punto de daño' },
];

/**
 * World creator panels for vertical boards and sieges: storeys, ways between floors, objects and dressing on any floor, gates
 * and levers, breakthrough, winged leader, rescue, reinforcements and events. Every field is a path into the MapDef.
 */
@Component({
  selector: 'aoth-editor-siege',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  @switch (mode()) {
    @case ('floors') {
      <h3>Plantas sobre el tablero</h3>
      @for (u of def().upper ?? []; track $index; let k = $index) {
        <div class="ed-card" [class.on]="storey() === k">
          <label class="ed-row">Nombre <input [value]="u.name ?? ''" [placeholder]="'Planta ' + (k + 2)" (change)="set(['upper', k, 'name'], text($event))" /></label>
          <label class="ed-row">Nivel del suelo ({{ u.level * 0.5 }} m) <input type="number" min="3" max="35" [value]="u.level" (change)="set(['upper', k, 'level'], num($event))" /></label>
          <div class="ed-btns">
            <button [attr.data-testid]="'ed-storey-floor-' + k" [class.on]="brush(k, '+')" (click)="tool.set({ kind: 'storey', k, ch: '+' })">+ Suelo</button>
            <button [class.on]="brush(k, '#')" (click)="tool.set({ kind: 'storey', k, ch: '#' })"># Muro</button>
            <button [class.on]="brush(k, '.')" (click)="tool.set({ kind: 'storey', k, ch: '.' })">✕ Vaciar</button>
          </div>
          <label class="ed-row">Peldaño a otro nivel (0–9, A–Z) <input maxlength="1" [value]="step" (change)="step = text($event) ?? '1'; tool.set({ kind: 'storey', k, ch: step })" /></label>
          <button class="btn small ghost" (click)="edit.emit(drop(k)); tool.set({ kind: 'none' })">Quitar esta planta</button>
        </div>
      }
      <button class="btn small" data-testid="ed-add-storey" (click)="newStorey()">Añadir planta</button>
      <p class="ed-hint">Cada planta es otra superficie transitable sobre la misma casilla. Deja al menos 3 niveles entre dos suelos. Un tramo de escalera se pinta con peldaños de nivel en nivel.</p>
      <h3>Reglas de altura</h3>
      @for (r of rules; track r.id) {
        <label class="ed-row">{{ r.label }} <input type="number" min="0" max="12" [attr.data-testid]="'ed-rule-' + r.id" [value]="rule(r.id)" (change)="set(['rules', r.id], num($event))" /></label>
      }
      <label class="ed-check"><input type="checkbox" [checked]="rule('falls')" (change)="set(['rules', 'falls'], on($event))" /> Un empujón por el borde es una caída</label>
      <label class="ed-check"><input type="checkbox" [checked]="rule('verticalRange')" (change)="set(['rules', 'verticalRange'], on($event))" /> La altura cuenta como distancia</label>
      <label class="ed-check"><input type="checkbox" [checked]="rule('flyers') === 'all'" (change)="set(['rules', 'flyers'], on($event) ? 'all' : 'ground')" /> Los voladores se posan en cualquier planta</label>
    }
    @case ('links') {
      <h3>Conexiones entre superficies</h3>
      @for (l of def().links ?? []; track $index; let i = $index) {
        <div class="ed-card" [class.on]="picking(['links', i, 'cells'])">
          <div class="ed-btns">
            <select (change)="set(['links', i, 'kind'], text($event))">@for (k of linkKinds; track k[0]) { <option [value]="k[0]" [selected]="k[0] === l.kind">{{ k[1] }}</option> }</select>
            <button [attr.data-testid]="'ed-link-cells-' + i" [class.on]="picking(['links', i, 'cells'])" (click)="pick(['links', i, 'cells'], 'conexión ' + (i + 1))">{{ l.cells.length }} casillas</button>
            <button title="Quitar" (click)="remove(['links'], i)">✕</button>
          </div>
          <label class="ed-row">Coste de movimiento <input type="number" min="1" max="9" [value]="l.cost ?? 2" (change)="set(['links', i, 'cost'], num($event))" /></label>
          <label class="ed-check"><input type="checkbox" [checked]="!!l.oneWay" (change)="set(['links', i, 'oneWay'], on($event) || undefined)" /> Solo de la primera a las demás</label>
          @if (l.kind === 'drop') { <label class="ed-row" title="Solo para los héroes: pruebas de Fuerza e Instinto al caer">Salto de héroes: ♥ por prueba fallada <input type="number" min="0" max="9" [value]="l.fall ?? 0" (change)="set(['links', i, 'fall'], num($event) || undefined)" /></label> }
          @if (l.kind === 'jump') { <label class="ed-check"><input type="checkbox" [checked]="!!l.test" (change)="set(['links', i, 'test'], on($event) || undefined)" /> Prueba de Instinto (fallar es caer)</label> }
          <label class="ed-row">La cierra <select (change)="set(['links', i, 'gate'], text($event))"><option value="">nada</option>@for (o of gates(); track o) { <option [value]="o" [selected]="o === l.gate">{{ o }}</option> }</select></label>
        </div>
      }
      <button class="btn small" data-testid="ed-add-link" (click)="newLink()">Añadir conexión</button>
      <p class="ed-hint">Pulsa «casillas» y pincha las que une, en la rejilla (con la planta elegida abajo) o directamente en la vista 3D. Otro clic las quita.</p>
    }
    @case ('things') {
      <h3>Objetos en cualquier planta</h3>
      <div class="ed-legend">
        @for (o of objectKinds; track o[0]) { <button [attr.data-testid]="'ed-object-' + o[0]" [class.on]="isObject(o[0])" (click)="tool.set({ kind: 'object', object: o[0], rotation })"><i>◈</i>{{ o[1] }}</button> }
      </div>
      <label class="ed-check"><input type="checkbox" [checked]="rotation === 1" (change)="turnObjects(on($event))" /> Girado (paso de norte a sur)</label>
      <h3>Decorado</h3>
      <div class="ed-legend">
        @for (d of decorKinds; track d[0]) { <button [attr.data-testid]="'ed-decor-' + d[0]" [class.on]="isDecor(d[0])" (click)="decor = d[0]; dress()"><i>❖</i>{{ d[1] }}</button> }
      </div>
      <label class="ed-row">Mira al <select (change)="face = $any(text($event)); dress()">@for (f of faces; track f[0]) { <option [value]="f[0]" [selected]="f[0] === face">{{ f[1] }}</option> }</select></label>
      <label class="ed-row">Giro {{ turn }}° <input type="range" min="-90" max="90" step="2" [value]="turn" (change)="turn = num($event) ?? 0; dress()" /></label>
      <label class="ed-row">Tamaño {{ scale }} <input type="range" min="0.5" max="2" step="0.05" [value]="scale" (change)="scale = num($event) ?? 1; dress()" /></label>
      <button class="btn small ghost" data-testid="ed-unplace" [class.on]="tool().kind === 'clear'" (click)="tool.set({ kind: 'clear' })">Quitar lo que pinche</button>
      @if ((def().objects ?? []).length) {
        <h3>Nombres de los objetos</h3>
        @for (o of def().objects ?? []; track $index; let i = $index) { <label class="ed-row">{{ o.kind }} ({{ o.x }},{{ o.y }}{{ o.z ? ' · planta ' + o.z : '' }}) <input [value]="o.id ?? ''" [placeholder]="o.kind + '_' + o.x + '_' + o.y" (change)="set(['objects', i, 'id'], text($event))" /></label> }
      }
    }
    @case ('siege') {
      <h3>Asedio</h3>
      <label class="ed-check"><input type="checkbox" data-testid="ed-siege-on" [checked]="!!siege()" (change)="toggleSiege(on($event))" /> Esta misión es la defensa de una fortaleza</label>
      @if (siege(); as s) {
        <label class="ed-row">Rondas que hay que aguantar <input type="number" min="1" max="30" data-testid="ed-siege-clock" [value]="def().clock?.limit ?? 9" (change)="set(['clock'], { rule: 'round', limit: num($event) ?? 9 })" /></label>
        <label class="ed-check"><input type="checkbox" [checked]="!!def().mission?.open" (change)="set(['mission', 'open'], on($event) || undefined)" /> Tablero a la vista desde el principio</label>
        <h3>Puertas y palancas</h3>
        @for (g of s.gates?.groups ?? []; track $index; let i = $index) {
          <div class="ed-card">
            <label class="ed-row">Puerta <input [value]="g.name" (change)="set(['mission', 'siege', 'gates', 'groups', i, 'name'], text($event) ?? '')" /></label>
            <label class="ed-row">Rejas que la forman <select multiple size="4" (change)="set(['mission', 'siege', 'gates', 'groups', i, 'objects'], many($event))">@for (o of gates(); track o) { <option [value]="o" [selected]="g.objects.includes(o)">{{ o }}</option> }</select></label>
            <label class="ed-row">Palanca <select (change)="set(['mission', 'siege', 'gates', 'levers', i], text($event))">@for (o of levers(); track o) { <option [value]="o" [selected]="s.gates!.levers[i] === o">{{ o }}</option> }</select></label>
            <button class="btn small ghost" (click)="dropGate(i)">Quitar puerta</button>
          </div>
        }
        <button class="btn small ghost" data-testid="ed-add-gate" [disabled]="!gates().length || !levers().length" (click)="newGate()">Añadir puerta</button>
        @if (!gates().length || !levers().length) { <p class="ed-hint">Coloca antes al menos una reja y una palanca (Objetos).</p> }
        @if (s.gates) {
          <label class="ed-check"><input type="checkbox" [checked]="!!s.gates.hidden" (change)="set(['mission', 'siege', 'gates', 'hidden'], on($event))" /> Nadie sabe qué palanca mueve cada puerta</label>
          <label class="ed-check"><input type="checkbox" [checked]="!!s.gates.exclusive" (change)="set(['mission', 'siege', 'gates', 'exclusive'], on($event))" /> Solo una puerta cerrada a la vez</label>
          <label class="ed-check"><input type="checkbox" [checked]="!!s.gates.crush" (change)="set(['mission', 'siege', 'gates', 'crush'], on($event))" /> Al caer, destruye a un enemigo grande</label>
        }
        <h3>Brecha</h3>
        <label class="ed-check"><input type="checkbox" [checked]="!!s.breach" (change)="set(['mission', 'siege', 'breach'], on($event) ? { limit: 8, common: 1, captain: 2, leaders: {} } : undefined)" /> Los que salgan por Z dan puntos al Vacío</label>
        @if (s.breach; as b) {
          <label class="ed-row">Derrota al llegar a <input type="number" min="1" max="30" data-testid="ed-breach-limit" [value]="b.limit" (change)="set(['mission', 'siege', 'breach', 'limit'], num($event))" /></label>
          <label class="ed-row">Puntos por tropa <input type="number" min="0" max="9" [value]="b.common" (change)="set(['mission', 'siege', 'breach', 'common'], num($event))" /></label>
          <label class="ed-row">Puntos por capitán <input type="number" min="0" max="9" [value]="b.captain" (change)="set(['mission', 'siege', 'breach', 'captain'], num($event))" /></label>
          @for (d of bosses(); track d) { <label class="ed-row">Puntos por {{ unit(d) }} <input type="number" min="0" max="9" [value]="b.leaders[d] ?? b.captain" (change)="set(['mission', 'siege', 'breach', 'leaders', d], num($event))" /></label> }
          <label class="ed-row">Quiénes corren a la salida (ninguno = todos) <select multiple size="5" (change)="set(['mission', 'siege', 'breach', 'runners'], some($event))">@for (e of enemies; track e.id) { <option [value]="e.id" [selected]="b.runners?.includes(e.id)">{{ e.name }}</option> }</select></label>
        }
        <h3>Comandante alado</h3>
        <label class="ed-row">Quién <select (change)="setWings(text($event))"><option value="">nadie</option>@for (e of enemies; track e.id) { @if (e.boss) { <option [value]="e.id" [selected]="s.wings?.defId === e.id">{{ e.name }}</option> } }</select></label>
        @if (s.wings) { <button class="btn small ghost" [class.on]="picking(['mission', 'siege', 'wings', 'landings'])" (click)="pick(['mission', 'siege', 'wings', 'landings'], 'aterrizajes')">Aterrizajes: {{ s.wings.landings.length }}</button> }
        <h3>Rescates</h3>
        <button class="btn small ghost" data-testid="ed-rescue" [class.on]="picking(['mission', 'siege', 'rescue'])" (click)="pick(['mission', 'siege', 'rescue'], 'rescates')">Personas a salvo: {{ s.rescue?.length ?? 0 }}</button>
      }
    }
    @case ('events') {
      <h3>Refuerzos</h3>
      @for (p of def().mission?.spawners ?? []; track $index; let i = $index) {
        <div class="ed-card">
          <div class="ed-btns"><input [value]="p.id" (change)="set(['mission', 'spawners', i, 'id'], text($event) ?? 'refuerzo')" /><button title="Quitar" (click)="remove(['mission', 'spawners'], i)">✕</button></div>
          <label class="ed-row">Quiénes <select multiple size="4" (change)="set(['mission', 'spawners', i, 'kinds'], many($event))">@for (e of enemies; track e.id) { <option [value]="e.id" [selected]="p.kinds.includes(e.id)">{{ e.name }}</option> }</select></label>
          <label class="ed-row">Cuántos (0 = uno por héroe) <input type="number" min="0" max="8" [value]="p.count === 'heroes' ? 0 : p.count" (change)="set(['mission', 'spawners', i, 'count'], num($event) || 'heroes')" /></label>
          <label class="ed-row">Entran al <select (change)="set(['mission', 'spawners', i, 'at'], text($event))"><option value="start" [selected]="p.at === 'start'">empezar el turno del Vacío</option><option value="end" [selected]="p.at === 'end'">acabar el turno del Vacío</option></select></label>
          <label class="ed-row">Una sola vez, cuando el reloj marque (vacío = cada ronda) <input type="number" min="1" [value]="p.atClock ?? ''" (change)="set(['mission', 'spawners', i, 'atClock'], num($event))" /></label>
          @if (!p.atClock) {
            <label class="ed-row">Desde la ronda <input type="number" min="1" [value]="p.from ?? 1" (change)="set(['mission', 'spawners', i, 'from'], num($event))" /></label>
            <label class="ed-row">Cada cuántas rondas <input type="number" min="1" [value]="p.every ?? 1" (change)="set(['mission', 'spawners', i, 'every'], num($event))" /></label>
          }
          <button class="btn small ghost" [attr.data-testid]="'ed-spawn-points-' + i" [class.on]="picking(['mission', 'spawners', i, 'points'])" (click)="pick(['mission', 'spawners', i, 'points'], p.id)">Puntos de entrada: {{ p.points.length }}</button>
        </div>
      }
      <button class="btn small" data-testid="ed-add-spawner" (click)="newSpawner()">Añadir refuerzo</button>
      <h3>Sucesos del tablero</h3>
      @for (e of def().mission?.events ?? []; track $index; let i = $index) {
        <div class="ed-card">
          <div class="ed-btns"><input [value]="e.id" (change)="set(['mission', 'events', i, 'id'], text($event) ?? 'suceso')" /><button title="Quitar" (click)="remove(['mission', 'events'], i)">✕</button></div>
          <label class="ed-row">Cuando <select (change)="setWhen(i, text($event))">
            <option value="clock" [selected]="e.when.clock !== undefined">el reloj marque</option><option value="round" [selected]="e.when.round !== undefined">empiece la ronda</option>
            <option value="felled" [selected]="e.when.felled !== undefined">caiga un enemigo</option><option value="object" [selected]="!!e.when.object">un objeto cambie de estado</option></select></label>
          @if (e.when.clock !== undefined) { <label class="ed-row">Marca <input type="number" min="1" [value]="e.when.clock" (change)="set(['mission', 'events', i, 'when', 'clock'], num($event) ?? 1)" /></label> }
          @if (e.when.round !== undefined) { <label class="ed-row">Ronda <input type="number" min="1" [value]="e.when.round" (change)="set(['mission', 'events', i, 'when', 'round'], num($event) ?? 1)" /></label> }
          @if (e.when.felled !== undefined) { <label class="ed-row">Quién <select (change)="set(['mission', 'events', i, 'when', 'felled'], text($event))">@for (u of enemies; track u.id) { <option [value]="u.id" [selected]="u.id === e.when.felled">{{ u.name }}</option> }</select></label> }
          @if (e.when.object; as w) {
            <label class="ed-row">Objeto <select (change)="set(['mission', 'events', i, 'when', 'object', 'id'], text($event))">@for (o of objectIds(); track o) { <option [value]="o" [selected]="o === w.id">{{ o }}</option> }</select></label>
            <label class="ed-row" title="open: abierto · pulled: palanca bajada · rung: campana tocada">Estado <input [value]="w.state" (change)="set(['mission', 'events', i, 'when', 'object', 'state'], text($event) ?? 'open')" /></label>
          }
          <label class="ed-row">Texto de la crónica <textarea rows="2" [value]="e.text ?? ''" (change)="set(['mission', 'events', i, 'text'], text($event))"></textarea></label>
          @for (f of e.effects; track $index; let j = $index) {
            <div class="ed-card">
              <div class="ed-btns"><b>{{ effectName(f.type) }}</b><button title="Quitar" (click)="remove(['mission', 'events', i, 'effects'], j)">✕</button></div>
              @if (f.type === 'collapse' || f.type === 'terrain') {
                <button class="btn small ghost" [attr.data-testid]="'ed-effect-cells-' + i + '-' + j" [class.on]="picking(['mission', 'events', i, 'effects', j, 'cells'])" (click)="pick(['mission', 'events', i, 'effects', j, 'cells'], e.id, f.type === 'terrain')">Casillas: {{ f.cells.length }}</button>
              }
              @if (f.type === 'terrain') { <label class="ed-row">Queda como <select (change)="set(['mission', 'events', i, 'effects', j, 'char'], text($event))">@for (c of grounds; track c[0]) { <option [value]="c[0]" [selected]="c[0] === f.char">{{ c[1] }}</option> }</select></label> }
              @if (f.type === 'object') {
                <label class="ed-row">Objeto <select (change)="set(['mission', 'events', i, 'effects', j, 'id'], text($event))">@for (o of objectIds(); track o) { <option [value]="o" [selected]="o === f.id">{{ o }}</option> }</select></label>
                <label class="ed-row">Estado <input [value]="f.state" (change)="set(['mission', 'events', i, 'effects', j, 'state'], text($event) ?? 'open')" /></label>
              }
              @if (f.type === 'spawn') {
                <label class="ed-row">Quiénes <select multiple size="4" (change)="set(['mission', 'events', i, 'effects', j, 'kinds'], many($event))">@for (u of enemies; track u.id) { <option [value]="u.id" [selected]="f.kinds.includes(u.id)">{{ u.name }}</option> }</select></label>
                <label class="ed-row">Cuántos <input type="number" min="1" max="8" [value]="f.count" (change)="set(['mission', 'events', i, 'effects', j, 'count'], num($event) ?? 1)" /></label>
                <button class="btn small ghost" [class.on]="picking(['mission', 'events', i, 'effects', j, 'points'])" (click)="pick(['mission', 'events', i, 'effects', j, 'points'], e.id)">Puntos de entrada: {{ f.points.length }}</button>
              }
              @if (f.type === 'stun') { <label class="ed-row">Quiénes <select multiple size="4" (change)="set(['mission', 'events', i, 'effects', j, 'kinds'], many($event))">@for (u of enemies; track u.id) { <option [value]="u.id" [selected]="f.kinds.includes(u.id)">{{ u.name }}</option> }</select></label> }
              @if (f.type === 'hold') { <label class="ed-row">Cuáles <select multiple size="4" (change)="set(['mission', 'events', i, 'effects', j, 'spawners'], many($event))">@for (p of def().mission?.spawners ?? []; track $index) { <option [value]="p.id" [selected]="f.spawners.includes(p.id)">{{ p.id }}</option> }</select></label> }
              @if (f.type === 'flag') { <label class="ed-row">Marca de campaña <input [value]="f.id" (change)="set(['mission', 'events', i, 'effects', j, 'id'], text($event) ?? 'marca')" /></label> }
            </div>
          }
          <label class="ed-row">Añadir efecto <select [attr.data-testid]="'ed-add-effect-' + i" (change)="newEffect(i, text($event)); $any($event.target).value = ''"><option value="">—</option>@for (k of effectKinds; track k[0]) { <option [value]="k[0]">{{ k[1] }}</option> }</select></label>
        </div>
      }
      <button class="btn small" data-testid="ed-add-event" (click)="newEvent()">Añadir suceso</button>
    }
  }`,
})
export class EditorSiege {
  readonly def = input.required<MapDef>();
  readonly mode = input.required<SiegeMode>();
  readonly tool = model.required<SiegeTool>();
  /** A change to the definition, as one step of the history. */
  readonly edit = output<(d: MapDef) => void>();

  readonly rules = RULES;
  readonly enemies = Object.values(ENEMIES);
  readonly linkKinds = Object.entries(LINKS);
  readonly objectKinds = Object.entries(OBJECTS) as [string, string][];
  readonly decorKinds = Object.entries(DECOR).filter(([k]) => k === 'wall_torch' || KIT[k]);
  readonly faces = [['S', 'sur'], ['E', 'este'], ['N', 'norte'], ['W', 'oeste']] as const;
  readonly grounds = [['.', 'suelo despejado'], [',', 'escombros'], ['#', 'muro'], ['~', 'agua'], ['%', 'lava'], ['_', 'foso']] as const;
  readonly effectKinds = [['terrain', 'Cambia el suelo (brecha, escombros)'], ['collapse', 'Se hunde una planta'], ['object', 'Un objeto cambia'], ['spawn', 'Entran enemigos'], ['hold', 'Los próximos refuerzos no llegan'], ['stun', 'Aturde a los enemigos de un tipo'], ['flag', 'Marca de campaña']] as const;
  rotation: 0 | 1 = 0;
  decor = 'wall_torch';
  face: 'N' | 'S' | 'E' | 'W' = 'S';
  turn = 0;
  scale = 1;
  step = '1';

  readonly siege = computed(() => this.def().mission?.siege ?? null);
  readonly storey = computed(() => { const t = this.tool(); return t.kind === 'storey' ? t.k : -1; });
  private readonly objects = computed<MapObject[]>(() => { try { return new GameMap(this.def()).initialObjects(); } catch { return []; } });
  readonly objectIds = computed(() => this.objects().map((o) => o.id));
  readonly gates = computed(() => this.objects().filter((o) => o.kind === 'gate' || o.kind === 'door').map((o) => o.id));
  readonly levers = computed(() => this.objects().filter((o) => o.kind === 'lever').map((o) => o.id));
  readonly bosses = computed(() => [...new Set(this.def().enemies.map((e) => e.defId))].filter((id) => ENEMIES[id]?.boss));

  // ---- fields
  text(e: Event) { return (e.target as HTMLInputElement).value.trim() || undefined; }
  num(e: Event) { const v = (e.target as HTMLInputElement).value; return v === '' || !Number.isFinite(+v) ? undefined : +v; }
  on(e: Event) { return (e.target as HTMLInputElement).checked; }
  many(e: Event) { return [...(e.target as HTMLSelectElement).selectedOptions].map((o) => o.value); }
  some(e: Event) { const v = this.many(e); return v.length ? v : undefined; }
  unit(id: string) { return ENEMIES[id]?.name ?? id; }
  rule(id: keyof typeof ELEVATION_RULES) { return this.def().rules?.[id] ?? ELEVATION_RULES[id]; }
  effectName(k: string) { return this.effectKinds.find((e) => e[0] === k)?.[1] ?? k; }
  set(path: DefPath, v: unknown) { this.edit.emit((d) => writePath(d, path, v)); }
  remove(path: DefPath, i: number) {
    this.edit.emit((d) => { const l = readPath(d, path) as unknown[]; writePath(d, path, l.length > 1 ? l.filter((_, n) => n !== i) : path[0] === 'links' || path.length === 2 ? undefined : []); });
    this.tool.set({ kind: 'none' }); // the list it drew on has moved
  }
  private push(path: DefPath, v: unknown) { this.edit.emit((d) => writePath(d, path, [...((readPath(d, path) as unknown[] | undefined) ?? []), v])); }

  // ---- what the next click does
  picking(path: DefPath) { const t = this.tool(); return t.kind === 'cellset' && t.path.join() === path.join(); }
  pick(path: DefPath, label: string, flat = false) { this.tool.set(this.picking(path) ? { kind: 'none' } : { kind: 'cellset', path, label, flat }); }
  brush(k: number, ch: string) { const t = this.tool(); return t.kind === 'storey' && t.k === k && t.ch === ch; }
  isObject(k: string) { const t = this.tool(); return t.kind === 'object' && t.object === k; }
  isDecor(k: string) { const t = this.tool(); return t.kind === 'dress' && t.decor === k; }
  turnObjects(on: boolean) { this.rotation = on ? 1 : 0; const t = this.tool(); if (t.kind === 'object') this.tool.set({ ...t, rotation: this.rotation }); }
  dress() { this.tool.set({ kind: 'dress', decor: this.decor, face: this.face, turn: this.turn, scale: this.scale }); }

  // ---- new pieces
  newStorey() {
    const k = this.def().upper?.length ?? 0, below = this.def().upper?.at(-1)?.level ?? 4;
    this.edit.emit((d) => addStorey(d, Math.min(35, below + 5)));
    this.tool.set({ kind: 'storey', k, ch: '+' });
  }
  drop(k: number) { return (d: MapDef) => removeStorey(d, k); }
  newLink() {
    const i = this.def().links?.length ?? 0;
    this.push(['links'], { kind: 'ladder', cells: [], cost: 2 } satisfies MapLink);
    this.tool.set({ kind: 'cellset', path: ['links', i, 'cells'], label: `conexión ${i + 1}` });
  }
  toggleSiege(on: boolean) {
    this.edit.emit((d) => {
      if (!on) { delete d.mission?.siege; return; }
      d.mission = { ...d.mission, survive: true, open: true, siege: {} };
      d.clock ??= { rule: 'round', limit: 9 };
      d.objectives = [{ id: 'hold', text: 'Aguantad hasta el final', total: 1 }];
    });
  }
  newGate() {
    this.edit.emit((d) => {
      const g = (d.mission!.siege!.gates ??= { levers: [], groups: [], exclusive: true, crush: true, hidden: true });
      g.groups.push({ name: `puerta ${g.groups.length + 1}`, objects: [this.gates().find((o) => !g.groups.some((k) => k.objects.includes(o))) ?? this.gates()[0]!] });
      g.levers.push(this.levers().find((o) => !g.levers.includes(o)) ?? this.levers()[0]!);
    });
  }
  dropGate(i: number) { this.edit.emit((d) => { const s = d.mission!.siege!, g = s.gates!; g.groups.splice(i, 1); g.levers.splice(i, 1); if (!g.groups.length) delete s.gates; }); }
  setWings(id?: string) { this.set(['mission', 'siege', 'wings'], id ? { defId: id, landings: this.siege()?.wings?.landings ?? [] } : undefined); }
  newSpawner() {
    const i = this.def().mission?.spawners?.length ?? 0;
    this.push(['mission', 'spawners'], { id: `refuerzo_${i + 1}`, kinds: ['hollow_guard'], count: 'heroes', points: [], at: 'start', from: 2 } satisfies SpawnerDef);
    this.tool.set({ kind: 'cellset', path: ['mission', 'spawners', i, 'points'], label: `refuerzo ${i + 1}` });
  }
  newEvent() { this.push(['mission', 'events'], { id: `suceso_${(this.def().mission?.events?.length ?? 0) + 1}`, when: { clock: 3 }, effects: [] } satisfies BoardEvent); }
  setWhen(i: number, k?: string) {
    const when: BoardEvent['when'] = k === 'round' ? { round: 2 } : k === 'felled' ? { felled: this.bosses()[0] ?? 'hollow_guard' } : k === 'object' ? { object: { id: this.objectIds()[0] ?? '', state: 'open' } } : { clock: 3 };
    this.set(['mission', 'events', i, 'when'], when);
  }
  newEffect(i: number, k?: string) {
    const made: Record<string, BoardEvent['effects'][number]> = {
      terrain: { type: 'terrain', cells: [], char: '.' }, collapse: { type: 'collapse', cells: [] }, object: { type: 'object', id: this.objectIds()[0] ?? '', state: 'open' },
      spawn: { type: 'spawn', kinds: ['hollow_guard'], count: 2, points: [] }, hold: { type: 'hold', spawners: (this.def().mission?.spawners ?? []).map((p) => p.id) }, stun: { type: 'stun', kinds: ['hollow_guard'] }, flag: { type: 'flag', id: 'marca' },
    };
    if (!k || !made[k]) return;
    const path: DefPath = ['mission', 'events', i, 'effects'], j = this.def().mission!.events![i]!.effects.length;
    this.push(path, made[k]);
    if (k === 'terrain' || k === 'collapse') this.tool.set({ kind: 'cellset', path: [...path, j, 'cells'], label: `suceso ${i + 1}`, flat: k === 'terrain' });
  }
}
