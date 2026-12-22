import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { DICE, expectedSymbols, type DieSymbol, type DieType } from '@aoth/game-core';
import { SettingsService, type DiceSpeed } from '../core/settings';
import { AudioService } from '../core/audio';
import { lang, t, type I18nKey } from '../core/i18n';
import type { Quality } from '../render/art/contracts';
import { DIE_STYLE } from '../render/dice-tray';
import { IconComponent } from './icon';

@Component({
  selector: 'aoth-options',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
  <div class="panel options" role="dialog" [attr.aria-label]="t('options')">
    <header><h2>{{ t('options') }}</h2><button class="icon-btn" (click)="closed.emit()" [attr.aria-label]="t('close')"><aoth-icon name="close" /></button></header>
    <section>
      @for (ch of channels; track ch.key) {
        <label class="row"><span>{{ ch.label }}</span>
          <input type="range" min="0" max="1" step="0.05" [value]="s.value()[ch.key]" (input)="setVol(ch.key, $event)" />
          <output>{{ pct(s.value()[ch.key]) }}</output></label>
      }
    </section>
    <section>
      <div class="row"><span id="lang-lbl">{{ t('language') }}</span>
        <div class="seg" role="radiogroup" aria-labelledby="lang-lbl">
          @for (l of langs; track l.v) { <button role="radio" [attr.aria-checked]="s.value().lang === l.v" [attr.lang]="l.v" [class.on]="s.value().lang === l.v" [attr.data-testid]="'lang-' + l.v" (click)="s.patch({ lang: l.v }); click()">{{ l.l }}</button> }
        </div></div>
      <div class="row"><span>{{ t('quality') }}</span>
        <div class="seg">
          @for (q of qualities; track q.v) { <button [class.on]="s.value().quality === q.v" (click)="s.patch({ quality: q.v }); click()">{{ q.l }}</button> }
        </div></div>
      <div class="row"><span>{{ t('diceSpeed') }}</span>
        <div class="seg">
          @for (d of speeds; track d.v) { <button [class.on]="s.value().diceSpeed === d.v" (click)="s.patch({ diceSpeed: d.v }); click()">{{ d.l }}</button> }
        </div></div>
      <label class="row check"><input type="checkbox" data-testid="colorblind" [checked]="s.value().colorblind" (change)="s.patch({ colorblind: $any($event.target).checked })" /> <span>{{ t('colorblind') }}</span></label>
      <label class="row check"><input type="checkbox" [checked]="s.value().reducedMotion" (change)="s.patch({ reducedMotion: $any($event.target).checked })" /> <span>{{ t('reducedMotion') }}</span></label>
      <label class="row check"><input type="checkbox" [checked]="s.value().cameraShake" (change)="s.patch({ cameraShake: $any($event.target).checked })" /> <span>{{ t('cameraShake') }}</span></label>
      <label class="row">{{t('vfx')}} · {{pct(s.value().vfx)}}
        <input type="range" min="0" max="1" step="0.1" data-testid="opt-vfx" [value]="s.value().vfx" (change)="s.patch({vfx:+$any($event.target).value})"/>
      </label>
      <label class="row check"><input type="checkbox" [checked]="s.value().showGrid" (change)="s.patch({ showGrid: $any($event.target).checked })" /> <span>{{ t('showGrid') }}</span></label>
      <label class="row check"><input type="checkbox" [checked]="s.value().demoResume" (change)="s.patch({ demoResume: $any($event.target).checked })" />
        <span>{{ t('demoResume') }}</span></label>
      <label class="row check"><input type="checkbox" [checked]="s.value().cutawayWalls" (change)="s.patch({ cutawayWalls: $any($event.target).checked })" /> <span>{{ t('cutawayWalls') }}</span></label>
    </section>
    <details>
      <summary>{{t('advanced')}}</summary>
      <label class="row">{{t('renderScale')}} · {{pct(s.value().renderScale)}}
        <input type="range" min="0.6" max="1.25" step="0.05" [value]="s.value().renderScale" (change)="s.patch({renderScale:+$any($event.target).value})"/>
      </label>
      @for(option of graphics; track option) {
        <label class="row check"><input type="checkbox" [checked]="s.value()[option]" (change)="toggle(option)"/>{{t(option)}}</label>
      }
    </details>
    <p class="hint">{{ t('qualityHint') }}</p>
  </div>`,
})
export class OptionsComponent {
  readonly s = inject(SettingsService);
  private audio = inject(AudioService);
  readonly closed = output<void>();
  readonly t = t;
  readonly langs = [{ v: 'es' as const, l: 'Español' }, { v: 'en' as const, l: 'English' }];
  get channels() { return (['music', 'effects', 'ambience', 'voice'] as const).map((key) => ({ key, label: t(key) })); }
  readonly graphics=['shadows','antialias','ambientOcclusion','bloom','detailedTextures','particles','dynamicLighting','smoothAnimation','colorGrading','tiltShift','vignette','filmGrain','dither','cinematicCamera'] as const;
  toggle(option:typeof this.graphics[number]) {this.s.patch({[option]:!this.s.s[option]});}
  get qualities(): { v: Quality; l: string }[] { return [{ v: 'low', l: t('qLow') }, { v: 'medium', l: t('qMedium') }, { v: 'high', l: t('qHigh') }, {v:'ultra',l:'Ultra'}]; }
  get speeds(): { v: DiceSpeed; l: string }[] { return [{ v: 'normal', l: t('diceNormal') }, { v: 'fast', l: t('diceFast') }, { v: 'skip', l: t('diceSkip') }]; }
  pct(v: number) { return `${Math.round(v * 100)}%`; }
  setVol(k: 'music' | 'effects' | 'ambience' | 'voice', e: Event) {
    this.s.patch({ [k]: Number((e.target as HTMLInputElement).value) });
    if (k === 'effects') this.audio.play('click');
  }
  click() { this.audio.play('click'); }
}

const SYMBOL_KEYS: Record<DieSymbol, I18nKey> = { damage: 'symDamage', ember: 'symEmber', range: 'symRange', shield: 'symShield', miss: 'symMiss' };
export const DIE_KEYS: Record<DieType, I18nKey> = { ivory: 'dieIvory', crimson: 'dieCrimson', amber: 'dieAmber', ash: 'dieAsh', steel: 'dieSteel', obsidian: 'dieObsidian' };

@Component({
  selector: 'aoth-howto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
  <div class="panel howto" role="dialog" [attr.aria-label]="t('howToPlay')">
    <header><h2>{{ t('howToPlay') }}</h2><button class="icon-btn" (click)="closed.emit()" [attr.aria-label]="t('close')"><aoth-icon name="close" /></button></header>
    <div class="howto-body">
      @if (lang() === 'en') {
      <section>
        <h3>Goal</h3>
        <p>Each dungeon has its own objectives and a guardian. In the Crypt of Ashes: explore, find the Ritual Chamber, activate both seals to open the Throne gate and defeat Varkhul, Lord of Ashes. The Hollow plays to win too: if its clock, at the top next to the objective, reaches the limit, or if all four heroes are still down when a round ends, the expedition fails. A campaign chains three dungeons; between them each hero levels up in camp.</p>
        <h3>Rounds</h3>
        <ol>
          <li><b>Heroes phase.</b> Heroes take turns in any order, one at a time. Each turn has <b>2 actions</b>: move, attack, use a card, rest, search, open a door… Moving grants the hero's full speed, which can be split before and after another action.</li>
          <li><b>The Hollow's turn.</b> It draws an Omen and activates its monsters group by group: each takes 2 actions with a single attack. Captains wear a ring of embers. Poison and burns bite monsters at the start of their activation. Omens are secret cards the Hollow plays at the moment each one names: reinforcements, traps dodged with a test, and hexes.</li>
        </ol>
        <h3>Fatigue and Breath</h3>
        <p>Cards cost <b>fatigue</b>, never more than the hero's <b>Breath</b>. Extra movement can be bought with fatigue too. <b>Rest</b> (1 action) clears all fatigue at the end of the turn, and one ✦ per attack recovers 1.</p>
        <h3>Movement</h3>
        <p>Diagonal steps always cost 1, even past wall corners. Water costs 2 and puts out burns; a pit hurts 2 and stops you; lava burns 1 and kills whoever ends a turn on it. Pillars, statues, rubble and braziers block movement and sight. You cannot pass through enemies.</p>
        <h3>Combat</h3>
        <p>Every attack rolls the <b>ivory</b> die plus the weapon's power dice (crimson, amber); the defender rolls their defense (ash, steel, obsidian). Any ✕ misses, and a ranged attack also misses if the rolled range is short of the distance counted from an adjacent square. Embers ✦ pay for the card's effects. Each shield cancels 1 damage; Pierce ignores shields. You see a target if a line from any corner of your square reaches any corner of its square without crossing walls, obstacles or figures. The server decides every roll; the physical dice only show the result.</p>
        <h3>Conditions and tests</h3>
        <p>Poison, burns, immobilization and weakness end with attribute tests (Strength, Knowledge, Will, Instinct) on the hero's own turn: roll steel + obsidian and pass with no more shields than the attribute. A knocked-down hero spends the turn <b>standing up</b>: 2 crimson give back health (♥) and shed fatigue (✦). Monsters fail every test.</p>
        <h3>Controls</h3>
        <ul class="keys">
          <li><kbd>Left click</kbd> select / move / attack / interact</li>
          <li><kbd>Right click</kbd> or <kbd>Esc</kbd> cancel</li>
          <li><kbd>1</kbd>–<kbd>6</kbd> abilities · <kbd>M</kbd> move · <kbd>I</kbd> inventory</li>
          <li><kbd>Space</kbd> end activation · <kbd>N</kbd> next hero</li>
          <li><kbd>WASD</kbd> pan · <kbd>Q</kbd>/<kbd>E</kbd> rotate 90° · wheel zoom · <kbd>middle button</kbd> drag · <kbd>F</kbd> center</li>
          <li>Keyboard only: focus the board (<kbd>Tab</kbd>), <kbd>arrows</kbd> move the cursor, <kbd>Enter</kbd> acts on that square, <kbd>Esc</kbd> cancels.</li>
        </ul>
      </section>
      } @else {
      <section>
        <h3>Objetivo</h3>
        <p>Cada mazmorra tiene sus objetivos y su guardián. En la Cripta de las Cenizas: explora, encuentra la Cámara Ritual, activa sus dos sellos para abrir la reja del Trono y derrota a Varkhul, Señor de las Cenizas. El Hueco también juega para ganar: si su reloj, arriba junto al objetivo, llega al límite, o si los cuatro héroes siguen derribados al acabar una ronda, la expedición fracasa. Una campaña encadena tres mazmorras; entre ellas cada héroe sube de nivel en el campamento.</p>
        <h3>Rondas</h3>
        <ol>
          <li><b>Fase de héroes.</b> Los héroes juegan su turno en el orden que queráis, de uno en uno. Cada turno tiene <b>2 acciones</b>: mover, atacar, usar una carta, descansar, buscar, abrir una puerta… Mover concede la Velocidad completa, que puede gastarse antes y después de otra acción.</li>
          <li><b>Turno del Hueco.</b> Roba un Presagio y activa a sus monstruos por grupos: cada uno hace 2 acciones con un solo ataque. Los capitanes llevan un aro de brasas. Venenos y quemaduras muerden a los monstruos al empezar su activación. Los Presagios son cartas secretas que el Hueco juega en el momento que dice cada una: refuerzos, trampas que se evitan con una prueba y maleficios.</li>
        </ol>
        <h3>Fatiga y Aliento</h3>
        <p>Las cartas cuestan <b>fatiga</b>, nunca por encima del <b>Aliento</b> del héroe. También se puede comprar movimiento extra con fatiga. <b>Descansar</b> (1 acción) la borra entera al terminar el turno, y una ✦ por ataque recupera 1.</p>
        <h3>Movimiento</h3>
        <p>Mover en diagonal cuesta siempre 1, también junto a esquinas de muro. El agua cuesta 2 y apaga las quemaduras; el foso hace 2 de daño y te detiene; la lava quema 1 y mata a quien termina su turno en ella. Pilares, estatuas, escombros y braseros bloquean el paso y la visión. No se puede atravesar a enemigos.</p>
        <h3>Combate</h3>
        <p>Todo ataque tira el dado <b>marfil</b> más los dados de potencia del arma (carmesí, ámbar); el defensor tira su defensa (ceniza, acero, obsidiana). Cualquier ✕ falla, y un ataque a distancia también falla si el alcance de la tirada no llega a la distancia contada desde una casilla adyacente. Las brasas ✦ pagan los efectos de la carta. Cada escudo anula 1 de daño; Perforante ignora escudos. Ves un objetivo si una recta desde cualquier esquina de tu casilla llega a una esquina de la suya sin cruzar muros, obstáculos ni figuras. El servidor decide todas las tiradas; los dados físicos solo muestran el resultado.</p>
        <h3>Estados y pruebas</h3>
        <p>Veneno, quemaduras, inmovilización y debilidad se quitan con pruebas de atributo (Fuerza, Saber, Voluntad, Instinto) en el propio turno: se tiran acero + obsidiana y se supera con tantos escudos o menos que el atributo. Un héroe derribado gasta su turno en <b>levantarse</b>: 2 carmesí devuelven vida (♥) y quitan fatiga (✦). Los monstruos fallan todas las pruebas.</p>
        <h3>Controles</h3>
        <ul class="keys">
          <li><kbd>Clic izq.</kbd> seleccionar / mover / atacar / interactuar</li>
          <li><kbd>Clic der.</kbd> o <kbd>Esc</kbd> cancelar</li>
          <li><kbd>1</kbd>–<kbd>6</kbd> habilidades · <kbd>M</kbd> mover · <kbd>I</kbd> inventario</li>
          <li><kbd>Espacio</kbd> terminar activación · <kbd>N</kbd> siguiente héroe</li>
          <li><kbd>WASD</kbd> desplazar · <kbd>Q</kbd>/<kbd>E</kbd> girar 90° · rueda zoom · <kbd>botón central</kbd> arrastrar · <kbd>F</kbd> centrar</li>
          <li>Solo teclado: enfoca el tablero (<kbd>Tab</kbd>), las <kbd>flechas</kbd> mueven el cursor, <kbd>Intro</kbd> actúa en esa casilla, <kbd>Esc</kbd> cancela.</li>
        </ul>
      </section>
      }
      <section>
        <h3>{{ t('diceHeader') }}</h3>
        <table class="dice-table">
          <thead><tr><th>{{ t('diceHeader') }}</th><th>{{ t('facesHeader') }}</th><th>{{ t('averageHeader') }}</th></tr></thead>
          <tbody>
            @for (d of dice; track d.type) {
              <tr>
                <td><span class="die-swatch" [style.background]="d.color"></span>{{ d.name }}</td>
                <td class="faces">{{ d.faces }}</td>
                <td>{{ d.expected }}</td>
              </tr>
            }
          </tbody>
        </table>
        <p class="hint">{{ t('diceTableHint') }}</p>
      </section>
    </div>
  </div>`,
})
export class HowToComponent {
  readonly closed = output<void>();
  readonly t = t;
  readonly lang = lang;
  get dice() {
    return (Object.keys(DICE) as DieType[]).map((type) => {
      const faces = DICE[type].faces.map((f) => {
        const parts = Object.entries(f.symbols).map(([k, n]) => k === 'range' ? `${t('symRange')} ${n}` : `${n && n > 1 ? n + '× ' : ''}${t(SYMBOL_KEYS[k as DieSymbol])}`);
        return parts.length ? parts.join(' + ') : t('blankFace');
      });
      const e = expectedSymbols(type);
      const parts = (Object.keys(e) as DieSymbol[]).filter((k) => e[k] > 0).map((k) => `${e[k].toFixed(2)} ${t(SYMBOL_KEYS[k]).toLowerCase()}`);
      return { type, name: t(DIE_KEYS[type]), color: DIE_STYLE[type].body, faces: faces.join(' · '), expected: parts.join(', ') };
    });
  }
}
