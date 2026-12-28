import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import type { TokenColour, Unit } from '@aoth/game-core';
import { t, tc, unitName } from '../core/i18n';

export interface Trade { withId: string; give: number[]; take: number[] }

/** Two heroes side by side and who walks with each (tokens.ts of the rules): pick any on either side, and they change over. */
@Component({
  selector: 'aoth-token-trade', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <strong>{{ t(first() ? 'hoodsFirst' : 'hoodsTrade') }}</strong>
    @if (others().length > 1) {
      <nav [attr.aria-label]="t('hoodsWith')">@for (o of others(); track o.id) { <button type="button" [attr.aria-pressed]="o.id === other().id" [attr.data-testid]="'trade-with-' + o.id" (click)="withId.set(o.id)">{{ unitName(o) }}</button> }</nav>
    }
    <div class="hands">
      @for (side of sides(); track side.u.id) {
        <section [attr.data-testid]="'hand-' + side.u.id" [class.full]="side.after > most()">
          <h4>{{ unitName(side.u) }} <small>{{ side.after }}/{{ most() }}</small></h4>
          <div>@for (c of side.u.tokens; track $index) {
            <button type="button" class="hood hood-{{ c }}" [attr.aria-pressed]="side.picked.includes($index)" [attr.data-testid]="'hood-' + side.u.id + '-' + $index" (click)="toggle(side.mine, $index)">{{ who(c) }}</button>
          } @empty { <span class="none">{{ t('hoodsNone') }}</span> }</div>
        </section>
      }
    </div>
    <footer>
      <button type="button" (click)="closed.emit()" data-testid="trade-close">{{ t('close') }}</button>
      <button type="button" class="go" [disabled]="!ready()" (click)="traded.emit({ withId: other().id, give: give(), take: take() })" data-testid="trade-go">{{ t('hoodsGo') }}</button>
    </footer>`,
  styles: `
    :host { display: grid; gap: 8px; justify-items: center; width: 740px; max-width: 100%; color: #f3dfae; font: 600 15px var(--sans); }
    strong { font: 700 18px var(--serif); text-align: center; text-shadow: 0 1px 2px #000; }
    nav, footer { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
    .hands { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%; }
    section { padding: 8px 10px; border: 1px solid #c8984d66; border-radius: 6px; background: #1c0f09b0; }
    section.full { border-color: #ff7a5a; }
    h4 { margin: 0 0 6px; font: 700 16px var(--serif); } h4 small { opacity: .75; }
    section > div { display: flex; flex-wrap: wrap; gap: 6px; min-height: 34px; align-items: center; }
    .none { opacity: .7; font-style: italic; font-weight: 400; }
    button { padding: 6px 12px; min-height: 32px; font: 700 14px var(--sans); color: #fff3d4; border: 1px solid #8a5a30; border-radius: 5px; background: linear-gradient(#64331e, #32170e); cursor: pointer; }
    button:hover:enabled { filter: brightness(1.25); } button:disabled { opacity: .5; cursor: default; }
    button[aria-pressed=true] { outline: 3px solid #ffe29a; outline-offset: 1px; } .go { background: #236146; }
    .hood { border-width: 2px; background: #241711; }
    .hood::first-letter { text-transform: uppercase; }
    .hood-red { border-color: #d8604f; } .hood-blue { border-color: #6c9be0; } .hood-green { border-color: #6fce7a; } .hood-white { border-color: #fbf6ea; }
    @media (max-width: 640px) { .hands { grid-template-columns: 1fr; } }`,
})
export class TokenTrade {
  readonly hero = input.required<Unit>();
  readonly others = input.required<Unit[]>();
  readonly most = input.required<number>();
  readonly mapId = input.required<string>();
  /** Nobody has played yet: the party is saying who goes with whom. */
  readonly first = input(false);
  /** What each colour is called on this map (text id). */
  readonly names = input.required<Partial<Record<TokenColour, { text: string }>>>();
  readonly traded = output<Trade>();
  readonly closed = output<void>();
  readonly t = t;
  readonly unitName = unitName;

  readonly withId = linkedSignal<Unit[], string>({ source: this.others, computation: (o, was) => (was && o.some((u) => u.id === was.value) ? was.value : o[0]!.id) });
  readonly other = computed(() => this.others().find((o) => o.id === this.withId()) ?? this.others()[0]!);
  // what was picked no longer means anything once either hand has changed
  private readonly hands = computed(() => [this.hero(), this.other()].map((u) => `${u.id}:${u.tokens}`).join('|'));
  readonly give = linkedSignal<string, number[]>({ source: this.hands, computation: () => [] });
  readonly take = linkedSignal<string, number[]>({ source: this.hands, computation: () => [] });
  readonly sides = computed(() => {
    const [a, b, give, take] = [this.hero(), this.other(), this.give(), this.take()], n = (u: Unit) => u.tokens?.length ?? 0;
    return [{ u: a, mine: true, picked: give, after: n(a) - give.length + take.length }, { u: b, mine: false, picked: take, after: n(b) - take.length + give.length }];
  });
  readonly ready = computed(() => this.give().length + this.take().length > 0 && this.sides().every((x) => x.after <= this.most()));
  who(c: TokenColour) { const n = this.names()[c]; return n ? tc(`text:${this.mapId()}/${n.text}`) : c; }
  toggle(mine: boolean, i: number) { (mine ? this.give : this.take).update((l) => (l.includes(i) ? l.filter((x) => x !== i) : [...l, i])); }
}
