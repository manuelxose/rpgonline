import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ABILITIES, UNIT_DEFS, attackDiceOf, defenseDiceOf, diceOf, maxHpOf, tierOf, type DiceProfileId, type Unit } from '@aoth/game-core';
import { PortraitService } from '../core/portraits';
import { DIE_STYLE } from '../render/dice-tray';
import { t, tc, unitName, type I18nKey } from '../core/i18n';
import { IconComponent } from './icon';

/**
 * Monster card (REGLAMENTO §15): the two faces of a monster in the current act, common and captain, side by side,
 * with what each ✦ buys and its capacities, and the rules text below. Values come from the rules, never from the card.
 */
@Component({
  selector: 'aoth-monster-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
  @let d = def();
  <article class="mc" [style.--accent]="d.color" data-testid="monster-card">
    <div class="art">
      @if (portraits.images()[d.id]; as src) { <img [src]="src" [alt]="unitName(unit())" /> }
      <span class="act" [title]="t('cardAct', { n: act() })">{{ act() === 2 ? 'II' : 'I' }}</span>
      <header class="plate"><h3>{{ unitName(unit()) }}</h3>@if (!unit().name) { <small>{{ tc('unit.title:' + d.id) }}</small> }</header>
    </div>
    <div class="faces">
      @for (f of faces(); track f.captain) {
        <section class="face" [class.cap]="f.captain" [class.absent]="!f.count">
          <h4>{{ f.captain ? t('captain') : t('cardCommon') }} <small>×{{ f.count }}</small></h4>
          <ul class="vals">
            <li [title]="t('sheetMove')"><aoth-icon name="move" [size]="14" /><b>{{ d.movement }}</b></li>
            <li class="hp" [title]="t('sheetHealth')"><aoth-icon name="heart" [size]="14" /><b>{{ f.hp }}</b></li>
            <li [title]="t('sheetDefense')"><aoth-icon name="shield" [size]="14" />@for (x of f.defense; track $index) { <span class="die" [style.background]="dieColor(x)"></span> }</li>
          </ul>
          <p class="atk"><span>{{ tc('ability:' + d.basic) }}</span>@for (x of f.attack; track $index) { <span class="die" [style.background]="dieColor(x)"></span> }</p>
          <ul class="lines">
            @for (l of f.lines; track l) { <li>{{ l }}</li> }
          </ul>
        </section>
      }
    </div>
    <div class="rules">
      @for (r of rules(); track r.name) { <p><b>{{ r.name }}.</b> {{ r.text }}</p> }
      @if (!unit().name) { <p class="lore">{{ tc('unit.lore:' + d.id) }}</p> }
    </div>
    @if (d.group; as g) {
      <footer [title]="t('cardGroup')">
        @for (n of sizes; track n) { <span><i>{{ n }}</i> {{ g[n][0] }} + <b>{{ g[n][1] }}</b></span> }
      </footer>
    }
  </article>`,
  styles: [`
  :host { display: block; }
  .mc { --accent: #8a3a2a; display: grid; grid-template-columns: 132px 1fr; gap: 8px; padding: 9px; border-radius: 10px; color: #2a1d14;
    background: linear-gradient(135deg, #3b2a2c, #1c1418 50%, #33222a);
    box-shadow: inset 0 0 0 2px #8f7a5a, inset 0 0 0 4px #17101a, 0 8px 22px rgba(0,0,0,.6); }
  .art { position: relative; grid-row: 1 / 3; min-height: 200px; border-radius: 6px; overflow: hidden;
    background: radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--accent) 55%, #2a2024), #0e0b0e); box-shadow: 0 0 0 2px #a88a5a, 0 0 0 4px #17101a; }
  .art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 12%; }
  .art::after { content: ''; position: absolute; inset: 0; background: linear-gradient(transparent 55%, rgba(8,5,6,.9)); pointer-events: none; }
  .plate { position: absolute; left: 6px; right: 6px; bottom: 6px; z-index: 1; text-align: center; }
  .plate h3 { margin: 0; font: 700 15px/1.1 var(--serif); letter-spacing: .07em; text-transform: uppercase; color: #f6e3b4; text-shadow: 0 1px 3px #000; }
  .plate small { font: italic 11px var(--sans); color: #cdb88e; }
  .act { position: absolute; top: 6px; left: 6px; z-index: 1; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%;
    font: 700 14px var(--serif); color: #2a170e; background: radial-gradient(circle at 40% 35%, #fff1c8, #c9a45c); box-shadow: 0 0 0 2px #17101a, 0 2px 5px #000a; }
  .faces { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .face { padding: 6px 8px 7px; border-radius: 4px; background: radial-gradient(120% 90% at 30% 20%, #efe4c9, #d9c79f 70%, #c2aa7c);
    box-shadow: inset 0 0 0 1px #7d5b36, 0 0 0 2px #17101a; }
  .face.cap { background: radial-gradient(120% 90% at 30% 20%, #f3d9c2, #e0b08f 70%, #c98c68); box-shadow: inset 0 0 0 1px #8a2a22, 0 0 0 2px #17101a; }
  .face.absent { opacity: .62; }
  .face h4 { display: flex; justify-content: space-between; margin: 0 0 4px; font: 700 11px var(--serif); letter-spacing: .1em; text-transform: uppercase; color: #5a1822; }
  .face h4 small { font: 600 11px var(--sans); letter-spacing: 0; color: #4a3423; }
  .vals { list-style: none; display: flex; gap: 8px; margin: 0 0 5px; padding: 0 0 5px; border-bottom: 1px solid #7d5b3666; }
  .vals li { display: flex; align-items: center; gap: 3px; color: #3a2416; }
  .vals .hp { color: #7a1c26; }
  .vals b { font: 700 17px/1 var(--serif); }
  .die { display: inline-block; width: 12px; height: 12px; border-radius: 2px; box-shadow: inset 0 0 0 1px rgba(0,0,0,.45), 0 1px 1px rgba(0,0,0,.5); }
  .atk { display: flex; align-items: center; gap: 3px; margin: 0 0 3px; font: 600 12px var(--sans); color: #3a2416; }
  .atk span:first-child { margin-right: auto; }
  .lines { list-style: none; margin: 0; padding: 0; font: 12px/1.35 var(--sans); color: #3a2416; }
  .rules { padding: 7px 9px; border-radius: 4px; background: #15101699; box-shadow: inset 0 0 0 1px #8f7a5a55; }
  .rules p { margin: 0 0 4px; font: 12px/1.35 var(--sans); color: #e6d9bd; }
  .rules b { font-family: var(--serif); color: #f0c987; }
  .rules .lore { margin: 6px 0 0; font-style: italic; color: #b9a887; }
  footer { grid-column: 1 / 3; display: flex; justify-content: center; gap: 16px; padding-top: 2px; font: 12px var(--sans); color: #d8c8a6; }
  footer i { display: inline-grid; place-items: center; width: 17px; height: 17px; margin-right: 3px; border-radius: 50%; font: 700 11px var(--serif); color: #2a170e; background: #c9a45c; }
  footer b { color: #f09a7c; }`],
})
export class MonsterCardComponent {
  readonly portraits = inject(PortraitService);
  /** Any figure of the monster on the board: it carries the act and whatever the mission adds. */
  readonly unit = input.required<Unit>();
  /** How many of each rank stand on the board: [commons, captains]. */
  readonly counts = input<[number, number]>([0, 0]);
  /** Dice rules of the game it stands in. */
  readonly dice = input<DiceProfileId>();
  readonly t = t;
  readonly tc = tc;
  readonly unitName = unitName;
  readonly sizes = [2, 3, 4] as const;
  readonly def = computed(() => UNIT_DEFS[this.unit().defId]!);
  readonly act = computed(() => this.unit().act ?? 1);

  readonly faces = computed(() => [false, true].map((captain) => {
    const u = { ...this.unit(), captain }, basic = ABILITIES[this.def().basic]!, tier = tierOf(u);
    const em: { damage?: number; range?: number; pierce?: number } = tier ? tier.ember ?? {} : basic.ember ?? {};
    const lines = (['damage', 'range', 'pierce'] as const).filter((k) => em[k]).map((k) => t(('cardEmber_' + k) as I18nKey, { n: em[k]! }));
    return {
      captain, count: this.counts()[captain ? 1 : 0], hp: maxHpOf(u), defense: diceOf({ dice: this.dice() }, defenseDiceOf(u)), attack: diceOf({ dice: this.dice() }, attackDiceOf(u, basic)),
      lines: [...lines, ...this.extras(u).map((x) => x.name)],
    };
  }));

  /** Rules text of every capacity either face has, once each. */
  readonly rules = computed(() => {
    const all = [false, true].flatMap((captain) => this.extras({ ...this.unit(), captain }));
    const basic = this.def().basic;
    return [{ name: tc('ability:' + basic), text: tc('ability.desc:' + basic) }, ...all.filter((x, i) => all.findIndex((y) => y.name === x.name) === i)];
  });

  /** Capacities beyond the basic attack: the other cards of the monster and the traits of this face. */
  private extras(u: Unit) {
    const d = UNIT_DEFS[u.defId]!;
    return [
      ...d.abilities.filter((a) => a !== d.basic).map((a) => ({ name: tc('ability:' + a), text: tc('ability.desc:' + a) })),
      ...(tierOf(u)?.traits ?? []).map((x) => ({ name: t(('trait_' + x) as I18nKey), text: t(('traitDesc_' + x) as I18nKey) })),
    ];
  }

  dieColor(x: string) { return DIE_STYLE[x as keyof typeof DIE_STYLE]?.body ?? '#888'; }
}
