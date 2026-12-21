import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { ABILITIES, HEROES, ROSTER, attackDiceOf, startingLoadout, validParty, type Archetype, type HeroId, type Unit } from '@aoth/game-core';
import { PortraitService } from '../core/portraits';
import { SettingsService } from '../core/settings';
import { t, tc, tm } from '../core/i18n';
import { DIE_STYLE } from '../render/dice-tray';
import { HeroStage, type Gesture } from '../render/hero-stage';
import { ATTRIBUTES, HeroSheetComponent } from './hero-sheet';
import { ITEM_ICON, IconComponent } from './icon';

const GUARD: Record<string, number> = { ash: 1, steel: 2, obsidian: 3 };
/** What a sheet can be good or bad at, read from its own numbers. */
const TRAITS: { name: () => string; of: (h: HeroId) => number }[] = [
  { name: () => t('sheetHealth'), of: (h) => HEROES[h]!.maxHp }, { name: () => t('sheetMove'), of: (h) => HEROES[h]!.movement },
  { name: () => t('sheetStamina'), of: (h) => HEROES[h]!.stamina ?? 0 }, { name: () => t('sheetDefense'), of: (h) => HEROES[h]!.defense.reduce((n, d) => n + GUARD[d]!, 0) },
  ...ATTRIBUTES.map((a) => ({ name: () => tm({ key: `attr_${a.id}` }), of: (h: HeroId) => HEROES[h]!.attributes![a.id] })),
];
/** Traits clearly above (or below) the average hero. */
function standout(h: HeroId, sign: 1 | -1): string[] {
  return TRAITS.map(({ name, of }) => {
    const all = ROSTER.map(of), mean = all.reduce((a, b) => a + b) / all.length, dev = Math.sqrt(all.reduce((a, b) => a + (b - mean) ** 2, 0) / all.length) || 1;
    return { name: name(), z: sign * (of(h) - mean) / dev };
  }).filter((x) => x.z > .9).sort((a, b) => b.z - a.z).slice(0, 3).map((x) => x.name);
}

/** The company: every hero on a shelf, the chosen one on a turntable, its sheet beside it. The parent decides what taking one means. */
@Component({
  selector: 'aoth-roster',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HeroSheetComponent, IconComponent],
  template: `
  <div class="shelf">
    @for (g of groups; track g.id) {
      <h3>{{ t($any('arch_' + g.id)) }}</h3>
      <ul>
        @for (h of g.heroes; track h) {
          <li [attr.data-testid]="'hero-' + h" [class.on]="shown() === h" [class.mine]="taken()[h] && mine().includes(h)" [class.taken]="taken()[h] && !mine().includes(h)" [style.--accent]="heroes[h].color">
            <button class="face" [attr.aria-pressed]="shown() === h" [attr.data-testid]="'view-' + h" (click)="shown.set(h)">
              <img [src]="portraits.images()[h]" alt="" loading="lazy" /><b>{{ tc('unit:' + h) }}</b>
              @if (taken()[h]; as who) { <small>{{ who }}</small> }
            </button>
            @if (!taken()[h]) {
              <button class="take" [disabled]="!fits(h)" [title]="fits(h) ? t('claim') : t('partyFull')" [attr.aria-label]="t('claim') + ' ' + tc('unit:' + h)" [attr.data-testid]="'claim-' + h" (click)="take.emit(h); shown.set(h)">+</button>
            } @else if (mine().includes(h) || free()) {
              <button class="take" [attr.aria-label]="t('release') + ' ' + tc('unit:' + h)" [attr.data-testid]="'release-' + h" (click)="drop.emit(h)">−</button>
            }
          </li>
        }
      </ul>
    }
  </div>
  <div class="stage">
    <canvas #view data-testid="hero-stage" [attr.aria-label]="tc('unit:' + shown())" role="img"></canvas>
    <div class="turn">
      <button class="icon-btn" (click)="stage?.turn(-.5)" [attr.aria-label]="t('turnLeft')"><aoth-icon name="rotl" /></button>
      <button class="icon-btn" (click)="stage?.turn(.5)" [attr.aria-label]="t('turnRight')"><aoth-icon name="rotr" /></button>
    </div>
    <div class="moves" role="group" [attr.aria-label]="t('preview')">
      @for (g of gestures; track g) { <button class="btn small" [attr.data-testid]="'gesture-' + g" (click)="stage?.play(g)">{{ t($any('gesture_' + g)) }}</button> }
    </div>
  </div>
  <div class="info" data-testid="hero-info">
    <aoth-hero-sheet [heroId]="shown()"><ng-content /></aoth-hero-sheet>
    <dl>
      <dt>{{ t('strongAt') }}</dt><dd>{{ strong() }}</dd>
      <dt>{{ t('weakAt') }}</dt><dd>{{ weak() }}</dd>
      <dt>{{ t('gear') }}</dt>
      <dd class="gear">@for (i of gear(); track i) { <span><aoth-icon [name]="itemIcon(i)" [size]="15" /> {{ tc('item:' + i) }}</span> }</dd>
      <dt>{{ t('basicAttack') }}</dt>
      <dd class="gear"><span>{{ tc('ability:' + heroes[shown()].basic) }}</span>@for (d of dice(); track $index) { <i class="die" [style.background]="dieColor(d)" [title]="d"></i> }</dd>
    </dl>
  </div>`,
  styles: [`
  :host { display: grid; grid-template-columns: minmax(250px, 1.1fr) minmax(240px, 1fr) minmax(420px, 1.6fr); gap: 20px; min-height: 0; }
  .shelf, .info { overflow: auto; min-height: 0; padding: 3px; }
  h3 { margin: 10px 0 6px; font: 600 14px var(--serif); color: var(--gold); }
  h3:first-child { margin-top: 0; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 8px; }
  li { position: relative; }
  .face { position: relative; display: block; width: 100%; aspect-ratio: 4/5; padding: 0; overflow: hidden; border: 1px solid var(--line); border-radius: 5px; background: #15100f; }
  .face img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 20%; }
  .face b, .face small { position: absolute; left: 0; right: 0; bottom: 0; padding: 14px 4px 3px; font: 600 13px var(--serif); color: #f3e6c8; background: linear-gradient(transparent, #0d0809e6 60%); }
  .face small { bottom: auto; top: 0; padding: 2px 26px 2px 5px; text-align: left; font: 600 11px var(--sans); color: var(--gold-hi); background: #0d0809cc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  li.on .face { border-color: var(--gold-hi); }
  li.mine .face { box-shadow: 0 0 0 2px var(--accent); }
  li.taken .face img { filter: saturate(.4) brightness(.65); }
  .take { position: absolute; top: 3px; right: 3px; width: 24px; height: 24px; padding: 0; border: 1px solid var(--line-strong); border-radius: 4px; font: 700 16px/1 var(--sans); color: var(--gold-hi); background: #1b1213e6; }
  .take:disabled { opacity: .35; }
  .stage { position: relative; display: grid; grid-template-rows: 1fr auto; min-height: 320px; }
  canvas { width: 100%; height: 100%; min-height: 280px; touch-action: none; cursor: grab; border-radius: 6px; background: radial-gradient(70% 60% at 50% 45%, #4a3a30, #17110f 80%); }
  .turn { position: absolute; top: 8px; right: 8px; display: flex; gap: 4px; }
  .moves { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; padding-top: 10px; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 6px 14px; margin: 14px 4px; font: 14px/1.4 var(--sans); }
  dt { color: var(--gold); } dd { margin: 0; }
  .gear { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: center; }
  .gear span { display: inline-flex; gap: 5px; align-items: center; }
  .die { width: 13px; height: 13px; border-radius: 2px; box-shadow: inset 0 0 0 1px #0008; }
  /* by the room the screen around it leaves (.hero-pick, .company), not by the window */
  @container (max-width: 1000px) { :host { grid-template-columns: 1fr 1fr; grid-template-rows: minmax(400px, 1fr) auto; overflow: auto; } .info { grid-column: 1 / -1; overflow: visible; } }
  @container (max-width: 560px) { :host { grid-template-columns: 1fr; grid-template-rows: auto 400px auto; } }`],
})
export class RosterComponent {
  /** Heroes already in the party, with the name of whoever plays them. */
  readonly taken = input.required<Record<string, string>>();
  readonly mine = input<readonly string[]>([]);
  /** The viewer may release anyone's hero (the host). */
  readonly free = input(false);
  readonly take = output<HeroId>();
  readonly drop = output<HeroId>();
  readonly shown = signal<HeroId>('kael');
  readonly portraits = inject(PortraitService);
  private settings = inject(SettingsService);
  readonly t = t;
  readonly tc = tc;
  readonly heroes = HEROES;
  readonly groups = (['warrior', 'scout', 'mage', 'healer'] as Archetype[]).map((id) => ({ id, heroes: ROSTER.filter((h) => HEROES[h]!.archetype === id) }));
  readonly gestures: Gesture[] = ['idle', 'weapon', 'attack', 'special', 'move', 'guard'];
  readonly strong = computed(() => standout(this.shown(), 1).join(', ') || t('balanced'));
  readonly weak = computed(() => standout(this.shown(), -1).join(', ') || t('balanced'));
  private loadout = computed(() => startingLoadout(this.shown()));
  readonly gear = computed(() => [...Object.values(this.loadout().equipment), ...this.loadout().inventory].filter((x): x is string => !!x));
  readonly dice = computed(() => attackDiceOf({ defId: this.shown(), statuses: [], ...this.loadout() } as unknown as Unit, ABILITIES[HEROES[this.shown()]!.basic]!));
  private view = viewChild.required<ElementRef<HTMLCanvasElement>>('view');
  stage?: HeroStage;

  constructor() {
    this.shown.set(this.settings.s.party[0] ?? 'kael');
    afterNextRender(() => {
      try { this.stage = new HeroStage(this.view().nativeElement, this.settings.s.reducedMotion); this.stage.show(this.shown()); }
      catch (e) { console.warn('hero preview unavailable', e); } // no WebGL: the sheet still tells everything
    });
    effect(() => { const h = this.shown(); this.stage?.show(h); });
    inject(DestroyRef).onDestroy(() => this.stage?.dispose());
  }

  fits(h: HeroId) { return validParty(ROSTER.filter((x) => x === h || this.taken()[x])); }
  itemIcon(id: string) { return ITEM_ICON[id] ?? 'bag'; }
  dieColor(d: string) { return DIE_STYLE[d as keyof typeof DIE_STYLE]?.body ?? '#888'; }
}
