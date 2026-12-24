import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ABILITIES, UNIT_DEFS, classesOf, gearOf, illustrationOf, ITEMS, type AbilityDef, type HeroId } from '@aoth/game-core';
import { PortraitService } from '../core/portraits';
import { DIE_STYLE } from '../render/dice-tray';
import { t, tc, tm, type I18nKey } from '../core/i18n';
import { ABILITY_ICON, IconComponent } from './icon';

export const ATTRIBUTES = [
  { id: 'strength', icon: 'hand' }, { id: 'knowledge', icon: 'book' }, { id: 'will', icon: 'sun' }, { id: 'instinct', icon: 'eye' },
] as const;

/** How a card is paid for in a dungeon: an action or none, and its fatigue. Never the XP that buys it. */
export const costOf = (a: AbilityDef): string => [a.kind === 'passive' ? t('kindPassive') : a.kind === 'reaction' ? t('kindReaction') : !a.cost ? t('kindQuick') : t(a.cost > 1 ? 'kindActions' : 'kindAction', { n: a.cost }),
  a.fatigue ? t('costFatigue', { n: a.fatigue }) : ''].filter(Boolean).join(' · ');

/**
 * Hero sheet as the pieces of a board game (REGLAMENTO §2): a die-cut cardboard sheet with the framed portrait,
 * the attribute plate, a column of stat medallions and parchment boxes for the capacity and the heroic feat;
 * under it, the hero's ability cards as a hand. Projected content (claim buttons, etc.) sits in the sheet's footer.
 */
@Component({
  selector: 'aoth-hero-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
  @let h = hero();
  <article class="sheet" [style.--accent]="h.color">
    <div class="board">
      <div class="art">
        @if (portraits.images()[h.id]; as src) { <img [src]="src" [alt]="tc('unit:' + h.id)" /> }
        <header class="plate"><h3>{{ tc('unit:' + h.id) }}</h3><small>{{ tc('unit.title:' + h.id) }}</small></header>
        <p class="role">{{ tc('unit.role:' + h.id) }}</p>
        @if (h.attributes; as at) {
          <ul class="attrs" data-testid="sheet-attrs">
            @for (a of attributes; track a.id) {
              <li [title]="attrName(a.id)"><span class="ico"><aoth-icon [name]="a.icon" [size]="12" /></span><b>{{ at[a.id] }}</b><i>{{ attrName(a.id) }}</i></li>
            }
          </ul>
        }
      </div>
      <ul class="stats">
        <li [title]="t('sheetMove')"><span class="ico"><aoth-icon name="move" [size]="15" /></span><b>{{ h.movement }}</b><i>{{ t('sheetMove') }}</i></li>
        <li [title]="t('sheetHealth')" class="hp"><span class="ico"><aoth-icon name="heart" [size]="15" /></span><b>{{ h.maxHp }}</b><i>{{ t('sheetHealth') }}</i></li>
        <li [title]="t('sheetStamina')" class="sta"><span class="ico"><aoth-icon name="hourglass" [size]="15" /></span><b>{{ h.stamina }}</b><i>{{ t('sheetStamina') }}</i></li>
        <li [title]="t('sheetDefense')" class="def"><span class="ico"><aoth-icon name="shield" [size]="15" /></span>
          <span class="dice">@for (d of h.defense; track $index) { <span class="die" [style.background]="dieColor(d)"></span> }</span><i>{{ t('sheetDefense') }}</i></li>
      </ul>
      <div class="text">
        @if (h.capacity; as c) {
          <section class="box" data-testid="sheet-capacity">
            <h4>{{ t('sheetCapacity') }}</h4>
            <p><b>{{ cap(c) }}.</b> {{ cap(c, 'Desc', h.id) }}</p>
          </section>
        }
        @if (feat(); as f) {
          <section class="box feat">
            <h4><aoth-icon [name]="icon(f.id)" [size]="14" /> {{ t(f.perSection ? 'sheetFeatSection' : 'sheetFeat') }}</h4>
            <img class="feat-art" [src]="art(f.id)" alt=""/>
            <p><b>{{ tc('ability:' + f.id) }}.</b> {{ featText(f.id) }}</p>
            <small>{{ t(f.perSection ? 'oncePerSection' : 'heroic') }}</small>
          </section>
        } @else { <p class="lore">{{ t('noFeat') }}</p> }
        <p class="lore">{{ tc('unit.lore:' + h.id) }}</p>
        <footer><ng-content /></footer>
      </div>
    </div>
    <ul class="hand" [attr.aria-label]="t('sheetAbilities')">
      @for (a of skills(); track a.id) {
        <li class="card" [title]="tc('ability.desc:' + a.id)">
          <img [src]="art(a.id)" alt="" />
          <span class="cost" [attr.aria-label]="t('cost') + ' ' + a.cost">@for (c of pips(a.cost); track $index) { <span></span> }</span>
          <span class="nm">{{ tc('ability:' + a.id) }}</span>
          <span class="dd">@for (d of a.dice ?? []; track $index) { <span class="die" [style.background]="dieColor(d)"></span> }</span>
        </li>
      }
    </ul>
    <section class="spec" data-testid="sheet-spec">
      <h4>{{ t('specTitle') }} · {{ tc('class:' + spec().id) }}</h4>
      <p class="idea">{{ tc('class.idea:' + spec().id) }}</p>
      <h5>{{ t('specStarts') }}</h5>
      <ul>
        @for (a of starts(); track a.id) { <li [attr.data-testid]="'spec-' + a.id"><aoth-icon [name]="icon(a.id)" [size]="20" /><div><b>{{ tc('ability:' + a.id) }}</b> <small>{{ costOf(a) }}</small><p>{{ tc('ability.desc:' + a.id) }}</p></div><span class="xp own">{{ t('tagStarting') }}</span></li> }
      </ul>
      <h5>{{ t('specLearns') }}</h5>
      <ul>
        @for (d of spec().deck; track d.ability) { @let a = abilities[d.ability]; <li [attr.data-testid]="'spec-' + a.id"><aoth-icon [name]="icon(a.id)" [size]="20" /><div><b>{{ tc('ability:' + a.id) }}</b> <small>{{ costOf(a) }}</small><p>{{ tc('ability.desc:' + a.id) }}</p></div><span class="xp">{{ t('tagXp', { n: d.xp }) }}</span></li> }
      </ul>
      @if (others().length) { <p class="idea">{{ t('specOthers') }}: {{ others().join(', ') }}.</p> }
    </section>
  </article>`,
  styles: [`
  :host { display: block; container-type: inline-size; }
  .sheet { --accent: #c9a45c; color: #2a1d14; padding-bottom: 6px; }
  /* cardboard: a cream cut edge around the printed face, and a stack of hard shadows for its thickness */
  .board {
    position: relative; display: grid; grid-template-columns: 40% 58px 1fr; gap: 0 8px; min-height: 318px; padding: 9px;
    border: 3px solid #e6d9b8; border-radius: 15px;
    background: linear-gradient(135deg, #5d3620, #2f1b11 45%, #4d2b1a);
    box-shadow: inset 0 0 0 2px #23130b, inset 0 0 0 3px #b68a4c, inset 0 0 22px rgba(0,0,0,.55),
      0 1px 0 #cfc09a, 0 2px 0 #b3a27a, 0 4px 0 #7b6a48, 0 5px 0 #4a3d28, 0 14px 22px rgba(0,0,0,.6);
  }
  .board::before, .box::before, .card::before { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
    background: var(--grain); mix-blend-mode: multiply; opacity: .5; }
  .board > * { position: relative; }
  .art { border-radius: 6px; overflow: hidden; min-height: 280px;
    box-shadow: 0 0 0 2px #d4a95e, 0 0 0 4px #2a170e; background: radial-gradient(circle at 50% 35%, #3a2d2f, #120f12); }
  .art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 20%; }
  .art::after { content: ''; position: absolute; inset: 0; pointer-events: none;
    background: linear-gradient(transparent 48%, rgba(10,6,4,.9) 82%); box-shadow: inset 0 0 26px rgba(0,0,0,.6); }
  .plate { position: absolute; left: 8px; right: 8px; top: 8px; z-index: 1; padding: 4px 10px 5px; text-align: center; border-radius: 4px;
    background: linear-gradient(#f2e6c8, #d9c59a); box-shadow: 0 0 0 1px #6a4524, 0 0 0 3px #c99d55, 0 3px 8px rgba(0,0,0,.5); }
  .plate h3 { font: 700 17px/1.1 var(--serif); letter-spacing: .08em; text-transform: uppercase; color: #3a1a10; }
  .plate small { display: block; font: italic 12px var(--sans); color: #6a4a30; }
  .role { position: absolute; left: 0; right: 0; bottom: 54px; z-index: 1; margin: 0; padding: 0 10px; text-align: center;
    font: 500 12px var(--serif); letter-spacing: .06em; color: #f3dfae; text-shadow: 0 1px 3px #000; }
  /* attribute plate: four small medallions riveted on a brass strip */
  .attrs { position: absolute; left: 6px; right: 6px; bottom: 6px; z-index: 1; display: flex; justify-content: space-around; list-style: none; margin: 0; padding: 8px 2px 4px;
    border-radius: 20px; background: linear-gradient(#7a5a2c, #4a3317); box-shadow: inset 0 0 0 1px #e0bb72, inset 0 0 0 2px #2a170e, 0 2px 6px rgba(0,0,0,.6); }
  .attrs li { position: relative; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%;
    background: radial-gradient(circle at 40% 32%, #4a3a2c, #17100b 72%); box-shadow: inset 0 0 0 1.5px #d4a95e, inset 0 0 6px rgba(0,0,0,.8); }
  .attrs b { font: 700 16px/1 var(--serif); color: #fff4dc; text-shadow: 0 1px 2px #000; }
  .attrs .ico { position: absolute; top: -9px; left: 50%; translate: -50%; display: grid; place-items: center; width: 16px; height: 16px; border-radius: 50%;
    color: #3a1a10; background: radial-gradient(circle at 40% 35%, #fff1c8, #c9a45c); box-shadow: 0 0 0 1px #2a170e; }
  .attrs i, .stats i { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .stats { list-style: none; margin: 0; padding: 4px 0; display: flex; flex-direction: column; justify-content: space-around; gap: 6px;
    background: linear-gradient(90deg, transparent 22px, #2a170e 22px, #8a5f32 24px, #2a170e 27px, transparent 27px); }
  .stats li { position: relative; display: grid; place-items: center; width: 52px; height: 52px; border-radius: 50%; margin-left: 2px;
    background: radial-gradient(circle at 40% 32%, #3c4a3e, #15201a 70%);
    box-shadow: inset 0 0 0 2px #d4a95e, inset 0 0 0 4px #2a170e, inset 0 0 10px rgba(0,0,0,.8), 0 2px 5px rgba(0,0,0,.6); }
  .stats li.hp { background: radial-gradient(circle at 40% 32%, #5a2430, #22090f 70%); }
  .stats li.sta { background: radial-gradient(circle at 40% 32%, #5a4520, #20170a 70%); }
  .stats li.def { background: radial-gradient(circle at 40% 32%, #3a3c44, #141518 70%); }
  .stats b { font: 700 24px/1 var(--serif); color: #fff4dc; text-shadow: 0 2px 2px #000; }
  .stats .ico { position: absolute; left: -6px; top: -4px; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%;
    color: #3a1a10; background: radial-gradient(circle at 40% 35%, #fff1c8, #c9a45c); box-shadow: 0 0 0 1px #2a170e; }
  .stats .dice { display: flex; flex-wrap: wrap; justify-content: center; gap: 3px; width: 34px; }
  .die { display: inline-block; width: 11px; height: 11px; border-radius: 2px; box-shadow: inset 0 0 0 1px rgba(0,0,0,.45), 0 1px 1px rgba(0,0,0,.5); }
  .stats .die { width: 13px; height: 13px; }
  .text { display: flex; flex-direction: column; justify-content: center; gap: 16px; min-width: 0; padding-top: 9px; }
  .box { position: relative; padding: 15px 10px 8px; border-radius: 4px;
    background: radial-gradient(120% 90% at 30% 20%, #f4e9cf, #e2cfa4 70%, #cdb383);
    box-shadow: inset 0 0 0 1px #8a6236, inset 0 0 14px rgba(120,80,30,.35), 0 0 0 2px #2a170e; }
  .box > * { position: relative; }
  .box h4 { position: absolute; top: -10px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 4px; white-space: nowrap;
    margin: 0; padding: 2px 14px; font: 700 12px var(--serif); letter-spacing: .1em; text-transform: uppercase; color: #f6e3b4;
    background: linear-gradient(#8a2a36, #5a1822); clip-path: polygon(8px 0, calc(100% - 8px) 0, 100% 50%, calc(100% - 8px) 100%, 8px 100%, 0 50%);
    filter: drop-shadow(0 1px 1px #000); }
  .box p { margin: 0; font: 13px/1.3 var(--sans); color: #3a2416; }
  .box b { font-family: var(--serif); color: #6e1f2a; }
  .feat { display: flow-root; background: radial-gradient(120% 90% at 30% 20%, #f7ecd2, #e8d3a0 70%, #d2b16f); }
  .feat-art { float: left; width: 56px; height: 68px; object-fit: cover; rotate: -4deg; margin: 1px 9px 5px 0; border: 3px double #6f3519; box-shadow: 1px 2px 4px #31110399; }
  .feat small { font-weight: bold; color: #6e1f2a; }
  .lore { margin: -6px 2px 0; font: italic 12px/1.3 var(--sans); color: #e8d6b0; opacity: .85; }
  footer { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 4px; color: var(--text); }
  footer:empty { display: none; }
  /* ability cards: a hand laid over the sheet's lower edge */
  .hand { position: relative; display: flex; justify-content: center; gap: 6px; list-style: none; margin: -12px 0 0; padding: 0 10px; }
  .card { position: relative; flex: 1 1 0; max-width: 116px; min-width: 0; display: grid; grid-template-rows: auto 1fr auto; padding: 3px 3px 5px; border-radius: 7px; overflow: hidden;
    background: #efe5c9; box-shadow: inset 0 0 0 1px #b9a574, 0 1px 0 #a8976c, 0 2px 0 #6f5d3e, 0 6px 10px rgba(0,0,0,.55); transition: translate .15s, rotate .15s; }
  .card:nth-child(4n+1) { rotate: -3deg; translate: 0 3px; } .card:nth-child(4n+2) { rotate: -1deg; }
  .card:nth-child(4n+3) { rotate: 1.5deg; } .card:nth-child(4n+4) { rotate: 3deg; translate: 0 3px; }
  .card:hover { rotate: 0deg; translate: 0 -6px; z-index: 1; }
  .card img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 4px; box-shadow: 0 0 0 1px #3a2416; }
  .nm { align-self: center; padding: 4px 2px 3px; text-align: center; font: 700 10.5px/1.15 var(--serif); color: #3a1a10; overflow-wrap: break-word; }
  .dd { display: flex; justify-content: center; gap: 2px; min-height: 11px; }
  .cost { position: absolute; top: 6px; right: 6px; display: flex; gap: 2px; padding: 2px 3px; border-radius: 6px; background: #2a170ecc; }
  .cost span { width: 7px; height: 7px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #ffe6a8, #c9a45c 60%, #7a5a2a); box-shadow: 0 0 0 1px #4a2a14; }
  /* the specialization: a parchment under the hand, one line per card, with what it costs to play apart from what it costs to learn */
  .spec { margin: 14px 2px 0; padding: 12px 12px 10px; border-radius: 6px; background: radial-gradient(120% 90% at 30% 10%, #f4e9cf, #e2cfa4 75%, #cdb383); box-shadow: inset 0 0 0 1px #8a6236, 0 0 0 2px #2a170e; }
  .spec h4 { margin: 0; font: 700 16px/1.2 var(--serif); color: #6e1f2a; }
  .spec h5 { margin: 10px 0 2px; font: 700 12.5px var(--serif); color: #6a4524; border-bottom: 1px solid #a47a48; }
  .spec p { margin: 1px 0 0; font: 13px/1.32 var(--sans); color: #3a2416; }
  .spec .idea { font-style: italic; }
  .spec ul { list-style: none; margin: 0; padding: 0; }
  .spec li { display: grid; grid-template-columns: 22px 1fr auto; gap: 9px; align-items: start; padding: 6px 0; border-bottom: 1px solid #a47a4855; color: #6e1f2a; }
  .spec b { font: 700 14px var(--serif); color: #3a1a10; } .spec small { margin-left: 7px; font: 600 12px var(--sans); color: #6a4524; }
  .xp { padding: 3px 8px; border-radius: 10px; font: 700 12px var(--sans); white-space: nowrap; color: #fff1cf; background: #6e1f2a; }
  .xp.own { color: #3a1a10; background: #cdaa6a; }
  @container (max-width: 420px) {
    .lore { display: none; }
    .nm { font-size: 9px; }
  }
  @media (prefers-reduced-motion: reduce) { .card { transition: none; } }`],
})
export class HeroSheetComponent {
  readonly portraits = inject(PortraitService);
  readonly heroId = input.required<string>();
  readonly t = t;
  readonly tc = tc;
  readonly attributes = ATTRIBUTES;
  readonly hero = computed(() => UNIT_DEFS[this.heroId()]!);
  readonly skills = computed(() => this.hero().abilities.map((a) => ABILITIES[a]!).filter((a) => !a.heroic));
  readonly abilities = ABILITIES;
  readonly costOf = costOf;
  readonly spec = computed(() => classesOf(this.heroId())[0]!);
  readonly others = computed(() => classesOf(this.heroId()).slice(1).map((k) => tc('class:' + k.id)));
  /** The free card and the one each piece of its gear brings. */
  readonly starts = computed(() => [...new Set([this.spec().basic, ...gearOf(this.heroId() as HeroId, this.spec().id).map((i) => ITEMS[i]?.classSkill)])].filter((x): x is string => !!x).map((id) => ABILITIES[id]!));
  readonly feat = computed(() => this.hero().abilities.map((a) => ABILITIES[a]!).find((a) => a.heroic) ?? null);

  icon(a: string) { return ABILITY_ICON[a] ?? 'arcane'; }
  art(id: string) { return `assets/illustrations/${illustrationOf(id)}.webp`; }
  pips(n: number) { return Array.from({ length: n }); }
  dieColor(d: string) { return DIE_STYLE[d as keyof typeof DIE_STYLE]?.body ?? '#888'; }
  attrName(id: (typeof ATTRIBUTES)[number]['id']) { return tm({ key: `attr_${id}` }); }
  cap(id: string, part: '' | 'Desc' = '', hero = '') { return t(`capacity${part}_${id}` as I18nKey, { n: hero && tc('unit:' + hero) }); }
  /** The heroic feat's description without its "HEROICA." / "HEROIC." lead-in, which the ribbon already says. */
  featText(id: string) { return tc('ability.desc:' + id).replace(/^\s*(?:HEROIC[A]?|FINAL|FINISHER|PROEZA|FEAT)\.\s*/i, ''); }
}
