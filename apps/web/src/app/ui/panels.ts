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
      <label class="row check"><input type="checkbox" [checked]="s.value().showGrid" (change)="s.patch({ showGrid: $any($event.target).checked })" /> <span>{{ t('showGrid') }}</span></label>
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
  get channels() { return (['music', 'effects', 'ambience'] as const).map((key) => ({ key, label: t(key) })); }
  readonly graphics=['shadows','antialias','ambientOcclusion','bloom','detailedTextures','particles','dynamicLighting','smoothAnimation','cinematicCamera'] as const;
  toggle(option:typeof this.graphics[number]) {this.s.patch({[option]:!this.s.s[option]});}
  get qualities(): { v: Quality; l: string }[] { return [{ v: 'low', l: t('qLow') }, { v: 'medium', l: t('qMedium') }, { v: 'high', l: t('qHigh') }, {v:'ultra',l:'Ultra'}]; }
  get speeds(): { v: DiceSpeed; l: string }[] { return [{ v: 'normal', l: t('diceNormal') }, { v: 'fast', l: t('diceFast') }, { v: 'skip', l: t('diceSkip') }]; }
  pct(v: number) { return `${Math.round(v * 100)}%`; }
  setVol(k: 'music' | 'effects' | 'ambience', e: Event) {
    this.s.patch({ [k]: Number((e.target as HTMLInputElement).value) });
    if (k === 'effects') this.audio.play('click');
  }
  click() { this.audio.play('click'); }
}

const SYMBOL_KEYS: Record<DieSymbol, I18nKey> = { damage: 'symDamage', crit: 'symCrit', shield: 'symShield', accuracy: 'symAccuracy', magic: 'symMagic', heal: 'symHeal', miss: 'symMiss' };
export const DIE_KEYS: Record<DieType, I18nKey> = { crimson: 'dieCrimson', amber: 'dieAmber', azure: 'dieAzure', steel: 'dieSteel', ivory: 'dieIvory' };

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
        <p>Each dungeon has its own objectives and a guardian. In the Crypt of Ashes: explore, find the Ritual Chamber, activate both seals to open the Throne gate and defeat Varkhul, Lord of Ashes. If all four heroes fall unconscious, the expedition fails. A campaign chains three dungeons; between them each hero levels up in camp.</p>
        <h3>Rounds</h3>
        <ol>
          <li><b>Heroes phase.</b> Activate the heroes in any order, one at a time. Each hero has <b>2 AP</b>. Moving costs 1 AP and grants the hero's full movement, which can be split before and after another action.</li>
          <li><b>Enemy phase.</b> Each awake enemy acts by its own intelligence: it looks for the best target and position.</li>
          <li><b>Environment phase.</b> Burns and poisons tick, durations and recharges count down.</li>
        </ol>
        <h3>Movement</h3>
        <p>Diagonal steps cost 1, the same as straight ones, but you cannot cut wall corners. Deep water costs 2 (until a lever drains it). You cannot pass through enemies.</p>
        <h3>Combat</h3>
        <p>The attacker rolls their dice; the defender rolls <b>steel</b> dice. Damage = attack − (shields − precision). Criticals count 2. A ranged attack on a target behind an obstacle gives it cover (+1 steel die). The server decides every roll; the physical dice only show the result.</p>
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
        <p>Cada mazmorra tiene sus objetivos y su guardián. En la Cripta de las Cenizas: explora, encuentra la Cámara Ritual, activa sus dos sellos para abrir la reja del Trono y derrota a Varkhul, Señor de las Cenizas. Si los cuatro héroes caen inconscientes, la expedición fracasa. Una campaña encadena tres mazmorras; entre ellas cada héroe sube de nivel en el campamento.</p>
        <h3>Rondas</h3>
        <ol>
          <li><b>Fase de héroes.</b> Activad a los héroes en el orden que queráis, de uno en uno. Cada héroe tiene <b>2 PA</b>. Moverse cuesta 1 PA y concede su movimiento completo, que puede gastarse antes y después de otra acción.</li>
          <li><b>Fase enemiga.</b> Cada enemigo despierto actúa según su inteligencia: busca el mejor objetivo y posición.</li>
          <li><b>Fase de entorno.</b> Quemaduras y venenos hacen efecto, se reducen duraciones y recargas.</li>
        </ol>
        <h3>Movimiento</h3>
        <p>Mover en diagonal cuesta 1, igual que en recto, pero no se pueden cortar esquinas de muros. El agua profunda cuesta 2 (hasta que una palanca la drena). No se puede atravesar a enemigos.</p>
        <h3>Combate</h3>
        <p>El atacante tira sus dados; el defensor tira dados de <b>acero</b>. Daño = ataque − (escudos − precisión). Los críticos valen 2. Atacar a distancia a un objetivo tras un obstáculo le da cobertura (+1 dado de acero). El servidor decide todas las tiradas; los dados físicos solo muestran el resultado.</p>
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
        const parts = Object.entries(f.symbols).map(([k, n]) => `${n && n > 1 ? n + '× ' : ''}${t(SYMBOL_KEYS[k as DieSymbol])}`);
        return parts.length ? parts.join(' + ') : t('blankFace');
      });
      const e = expectedSymbols(type);
      const parts = (Object.keys(e) as DieSymbol[]).filter((k) => k !== 'miss' && e[k] > 0).map((k) => `${e[k].toFixed(2)} ${t(SYMBOL_KEYS[k]).toLowerCase()}`);
      return { type, name: t(DIE_KEYS[type]), color: DIE_STYLE[type].body, faces: faces.join(' · '), expected: parts.join(', ') };
    });
  }
}
