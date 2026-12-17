import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { ABILITIES, UNIT_DEFS, attackDiceOf, type Unit } from '@aoth/game-core';
import { PortraitService } from '../core/portraits';
import { DIE_STYLE } from '../render/dice-tray';
import { t, tc } from '../core/i18n';
import { ABILITY_ICON, IconComponent } from './icon';

/**
 * Hero sheet laid out like a printed board-game hero card: framed portrait with name plate,
 * a column of stat medallions, and parchment boxes for the ability list and the heroic feat.
 * Projected content (claim buttons, etc.) sits in the card's footer.
 */
@Component({
  selector: 'aoth-hero-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
  @let h = hero();
  <article class="sheet" [style.--accent]="h.color">
    <div class="art">
      @if (portraits.images()[h.id]; as src) { <img [src]="src" [alt]="tc('unit:' + h.id)" /> }
      <header class="plate"><h3>{{ tc('unit:' + h.id) }}</h3><small>{{ tc('unit.title:' + h.id) }}</small></header>
      <p class="role">{{ tc('unit.role:' + h.id) }}</p>
    </div>
    <ul class="stats">
      <li [title]="t('sheetMove')"><span class="ico"><aoth-icon name="move" [size]="15" /></span><b>{{ h.movement }}</b><i>{{ t('sheetMove') }}</i></li>
      <li [title]="t('sheetHealth')" class="hp"><span class="ico"><aoth-icon name="heart" [size]="15" /></span><b>{{ hp() ?? h.maxHp }}</b><i>{{ t('sheetHealth') }}</i></li>
      <li [title]="t('sheetActions')"><span class="ico"><aoth-icon name="hourglass" [size]="15" /></span><b>{{ current()?.ap ?? h.ap }}</b><i>{{ t('sheetActions') }}</i></li>
      <li [title]="t('sheetDefense')" class="def"><span class="ico"><aoth-icon name="shield" [size]="15" /></span>
        <span class="dice">@for (d of defDice(); track $index) { <span class="die" [style.background]="steel"></span> }</span><i>{{ t('sheetDefense') }}</i></li>
    </ul>
    <div class="text">
      <section class="box">
        <h4>{{ t('sheetAbilities') }}</h4>
        @if (current(); as unit) {
          <div class="deck">
            @for (a of skills(); track a.id) {
              <button type="button" class="skill" [disabled]="!playable() || !!unit.cooldowns[a.id] || unit.ap<a.cost"
                      [title]="tc('ability.desc:'+a.id)" (click)="play.emit(a.id)">
                <img [src]="'assets/illustrations/'+a.id+'.webp'" alt=""/>
                <b>{{tc('ability:'+a.id)}}</b>
                <span class="dd">@for (d of dice(unit,a.id); track $index) { <span class="die" [style.background]="dieColor(d)"></span> }</span>
                @if (rank(unit,a.id); as n) {<i>+{{n}}</i>}
              </button>
            }
          </div>
        } @else {
        <ul class="abil">
          @for (a of skills(); track a.id) {
            <li [title]="tc('ability.desc:' + a.id)">
              <aoth-icon [name]="icon(a.id)" [size]="16" />
              <span class="nm">{{ tc('ability:' + a.id) }}</span>
              <span class="dd">@for (d of a.dice ?? []; track $index) { <span class="die" [style.background]="dieColor(d)"></span> }</span>
              <span class="cost" [attr.aria-label]="t('cost') + ' ' + a.cost">@for (c of pips(a.cost); track $index) { <span></span> }</span>
            </li>
          }
        </ul>
        }
      </section>
      @if (feat(); as f) {
        <section class="box feat">
          <h4><aoth-icon [name]="icon(f.id)" [size]="14" /> {{ t('sheetFeat') }} · {{ current()?.heroicUsed ? '0' : '1' }}/1</h4>
          <img class="feat-art" [src]="'assets/illustrations/'+f.id+'.webp'" alt=""/>
          <p><b>{{ tc('ability:' + f.id) }}.</b> {{ featText(f.id) }}</p>
          <small>{{current()?.heroicUsed ? t('usedThisRound') : t('heroic')}}</small>
        </section>
      }
      <p class="lore">{{ tc('unit.lore:' + h.id) }}</p>
    </div>
    <footer><ng-content /></footer>
  </article>`,
  styles: [`
  :host { display: block; container-type: inline-size; }
  .sheet {
    --accent: #c9a45c;
    position: relative; display: grid; grid-template-columns: 38% 58px 1fr; grid-template-rows: 1fr auto;
    min-height: 300px; padding: 9px; gap: 0 8px; border-radius: 12px; color: #2a1d14;
    background:
      radial-gradient(circle at 9px 9px, var(--accent) 3px, #2a1a12 4px, transparent 5px),
      radial-gradient(circle at calc(100% - 9px) 9px, var(--accent) 3px, #2a1a12 4px, transparent 5px),
      radial-gradient(circle at 9px calc(100% - 9px), var(--accent) 3px, #2a1a12 4px, transparent 5px),
      radial-gradient(circle at calc(100% - 9px) calc(100% - 9px), var(--accent) 3px, #2a1a12 4px, transparent 5px),
      linear-gradient(135deg, #6a3d22, #3a2014 45%, #5a311b);
    box-shadow: inset 0 0 0 2px #b68a4c, inset 0 0 0 4px #2a170e, 0 8px 22px rgba(0,0,0,.55);
  }
  .art { position: relative; grid-row: 1 / 3; border-radius: 6px; overflow: hidden; min-height: 260px;
    box-shadow: 0 0 0 2px #d4a95e, 0 0 0 4px #2a170e; background: radial-gradient(circle at 50% 35%, #3a2d2f, #120f12); }
  .art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 20%; }
  .art::after { content: ''; position: absolute; inset: 0; pointer-events: none;
    background: linear-gradient(transparent 55%, rgba(10,6,4,.85)); box-shadow: inset 0 0 26px rgba(0,0,0,.6); }
  .plate { position: absolute; left: 8px; right: 8px; top: 8px; z-index: 1; padding: 4px 10px 5px; text-align: center; border-radius: 4px;
    background: linear-gradient(#f2e6c8, #d9c59a); box-shadow: 0 0 0 1px #6a4524, 0 0 0 3px #c99d55, 0 3px 8px rgba(0,0,0,.5); }
  .plate h3 { font: 700 17px/1.1 var(--serif); letter-spacing: .08em; text-transform: uppercase; color: #3a1a10; }
  .plate small { display: block; font: italic 12px var(--sans); color: #6a4a30; }
  .role { position: absolute; left: 0; right: 0; bottom: 6px; z-index: 1; margin: 0; padding: 0 10px; text-align: center;
    font: 500 12px var(--serif); letter-spacing: .06em; color: #f3dfae; text-shadow: 0 1px 3px #000; }
  .stats { list-style: none; margin: 0; padding: 4px 0; display: flex; flex-direction: column; justify-content: space-around; gap: 6px;
    background: linear-gradient(90deg, transparent 22px, #2a170e 22px, #8a5f32 24px, #2a170e 27px, transparent 27px); }
  .stats li { position: relative; display: grid; place-items: center; width: 52px; height: 52px; border-radius: 50%; margin-left: 2px;
    background: radial-gradient(circle at 40% 32%, #3c4a3e, #15201a 70%);
    box-shadow: inset 0 0 0 2px #d4a95e, inset 0 0 0 4px #2a170e, inset 0 0 10px rgba(0,0,0,.8), 0 2px 5px rgba(0,0,0,.6); }
  .stats li.hp { background: radial-gradient(circle at 40% 32%, #5a2430, #22090f 70%); }
  .stats li.def { background: radial-gradient(circle at 40% 32%, #3a3c44, #141518 70%); }
  .stats b { font: 700 24px/1 var(--serif); color: #fff4dc; text-shadow: 0 2px 2px #000; }
  .stats .ico { position: absolute; left: -6px; top: -4px; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%;
    color: #3a1a10; background: radial-gradient(circle at 40% 35%, #fff1c8, #c9a45c); box-shadow: 0 0 0 1px #2a170e; }
  .stats i { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .stats .dice { display: flex; flex-wrap: wrap; justify-content: center; gap: 3px; width: 34px; }
  .die { display: inline-block; width: 11px; height: 11px; border-radius: 2px; box-shadow: inset 0 0 0 1px rgba(0,0,0,.45), 0 1px 1px rgba(0,0,0,.5); }
  .stats .die { width: 13px; height: 13px; }
  .text { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
  .box { position: relative; padding: 16px 10px 8px; border-radius: 4px;
    background: radial-gradient(120% 90% at 30% 20%, #f4e9cf, #e2cfa4 70%, #cdb383);
    box-shadow: inset 0 0 0 1px #8a6236, inset 0 0 14px rgba(120,80,30,.35), 0 0 0 2px #2a170e; }
  .box h4 { position: absolute; top: -9px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 4px; white-space: nowrap;
    margin: 0; padding: 2px 14px; font: 700 12px var(--serif); letter-spacing: .1em; text-transform: uppercase; color: #f6e3b4;
    background: linear-gradient(#8a2a36, #5a1822); clip-path: polygon(8px 0, calc(100% - 8px) 0, 100% 50%, calc(100% - 8px) 100%, 8px 100%, 0 50%);
    filter: drop-shadow(0 1px 1px #000); }
  .abil { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
  .abil li { display: grid; grid-template-columns: 16px 1fr auto auto; align-items: center; gap: 6px; font: 600 13px/1.2 var(--sans); color: #3a2416; }
  .abil li aoth-icon { color: #6e1f2a; }
  .nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dd { display: flex; gap: 2px; }
  .cost { display: flex; gap: 2px; }
  .cost span { width: 7px; height: 7px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #ffe6a8, #c9a45c 60%, #7a5a2a); box-shadow: 0 0 0 1px #4a2a14; }
  .deck {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;padding:3px 0}
  .skill {display:flex;flex-direction:column;align-items:center;gap:4px;position:relative;padding:3px 3px 6px;background:linear-gradient(#70421c,#2e180c);color:#ffeac4;border:1px solid #efc274;border-radius:6px;box-shadow:1px 3px 4px #280c0688;font:13px/1.1 var(--sans)}
  .skill:nth-child(odd) {rotate:-2deg}
  .skill:nth-child(even) {rotate:2deg}
  .skill:hover:enabled,.skill:focus-visible {translate:0 -5px;box-shadow:0 6px 6px #280c0688;z-index:2}
  .skill:disabled {opacity:.85}
  .skill img {width:100%;height:78px;object-fit:cover;border-radius:3px}
  .skill b {overflow-wrap:anywhere;max-width:100%}
  .skill i {position:absolute;top:-3px;left:-3px;padding:4px;background:#224e47;border:1px solid #dfa346;border-radius:50%}
  .skill .dd {margin-top:auto;flex-wrap:wrap}
  .feat {display:flow-root;margin-top:8px;background: radial-gradient(120% 90% at 30% 20%, #f7ecd2, #e8d3a0 70%, #d2b16f); }
  .feat-art {float:left;width:56px;height:68px;object-fit:cover;rotate:-4deg;margin:1px 9px 5px 0;border:3px double #6f3519;box-shadow:1px 2px 4px #31110399}
  .feat small {font-weight:bold;color:#6e1f2a}
  @container (max-width: 700px) { .deck {grid-template-columns:1fr 1fr}.skill img{height:56px} }
  .feat p { margin: 0; font: 13px/1.3 var(--sans); color: #3a2416; }
  .feat b { font-family: var(--serif); color: #6e1f2a; }
  .lore { margin: auto 2px 0; font: italic 12px/1.3 var(--sans); color: #e8d6b0; opacity: .85; }
  footer { grid-column: 2 / 4; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding-top: 8px; color: var(--text); }
  footer:empty { display: none; }
  @container (max-width: 420px) {
    .sheet { grid-template-columns: 40% 58px 1fr; }
    .lore { display: none; }
  }`],
})
export class HeroSheetComponent {
  readonly portraits = inject(PortraitService);
  readonly heroId = input.required<string>();
  readonly current = input<Unit | null>(null);
  readonly playable = input(false);
  readonly play = output<string>();
  dice(u:Unit,id:string) {return attackDiceOf(u,ABILITIES[id]!);}
  rank(u:Unit,id:string) {return u.upgrades?.filter(x=>x===id).length ?? 0;}
  /** Live values to print instead of the printed maximums (inventory view). */
  readonly hp = input<number | null>(null);
  readonly def = input<number | null>(null);
  readonly t = t;
  readonly tc = tc;
  readonly steel = DIE_STYLE.steel.body;
  readonly hero = computed(() => UNIT_DEFS[this.heroId()]!);
  readonly skills = computed(() => this.hero().abilities.map((a) => ABILITIES[a]!).filter((a) => !a.heroic));
  readonly feat = computed(() => this.hero().abilities.map((a) => ABILITIES[a]!).find((a) => a.heroic) ?? null);
  readonly defDice = computed(() => Array.from({ length: this.def() ?? this.hero().defense }));

  icon(a: string) { return ABILITY_ICON[a] ?? 'arcane'; }
  pips(n: number) { return Array.from({ length: n }); }
  dieColor(d: string) { return DIE_STYLE[d as keyof typeof DIE_STYLE]?.body ?? '#888'; }
  /** The heroic feat's description without its "HEROICA." / "HEROIC." lead-in, which the ribbon already says. */
  featText(id: string) { return tc('ability.desc:' + id).replace(/^\s*(?:HEROIC[A]?|FINAL|FINISHER)\.\s*/i, ''); }
}
