import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { reliefStatus, type GameState } from '@aoth/game-core';
import { t, tc } from '../core/i18n';
import { IconComponent } from './icon';

/** The state of an escort-and-rescue mission (MissionDef.relief) under the top bar: raid, escort, wounded, beasts, reinforcements, gold. */
@Component({
  selector: 'aoth-relief-bar', imports: [IconComponent], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (st(); as r) {
      <div class="relief" role="status" data-testid="relief-bar">
        <span class="raid" [class.held]="r.raid.held" [class.near]="r.raid.limit - r.raid.progress <= 2" [title]="t(r.raid.held ? 'reliefRaidHeld' : 'clockRaid')" data-testid="relief-raid">
          <b>{{ t('reliefRaid') }}</b>
          <i class="pips" aria-hidden="true">@for (on of pips(); track $index) { <u [class.on]="on"></u> }</i>
          <em>{{ r.raid.progress }}/{{ r.raid.limit }}</em>
        </span>
        <span [title]="t('reliefEscortHint')" data-testid="relief-escort"><aoth-icon name="kindle" [size]="15" />
          @if (escort(); as name) { {{ name }} <em class="cost">{{ t('reliefSlow', { n: r.movePenalty }) }}</em> } @else { <em class="cost">{{ t('reliefNobody') }}</em> }
        </span>
        <span [title]="t('reliefWoundedHint', { n: r.pending.length })" data-testid="relief-wounded"><aoth-icon name="heart" [size]="15" />
          <i class="hearts" aria-hidden="true">@for (on of hearts(); track $index) { <u [class.on]="on"></u> }</i>
          <em>{{ r.rescued.length }}/{{ r.rescued.length + r.pending.length }}</em>
        </span>
        <span [title]="t('reliefBeasts')" data-testid="relief-beasts"><aoth-icon name="skull" [size]="15" /><em>{{ r.beasts.left }}/{{ r.beasts.total }}</em></span>
        @if (r.reinforcements) { <span class="warn" [title]="t('reliefComing', { n: r.reinforcements })" data-testid="relief-coming"><aoth-icon name="bow" [size]="15" /><em>+{{ r.reinforcements }}</em></span> }
        <span class="gold" [title]="t('reliefGold', { won: r.gold.won, lost: r.gold.lost, most: r.gold.most })" data-testid="relief-gold"><aoth-icon name="bag" [size]="15" /><em>{{ r.gold.won }}</em></span>
      </div>
    }`,
})
export class ReliefBar {
  readonly state = input.required<GameState | null | undefined>();
  readonly t = t;
  readonly st = computed(() => { const s = this.state(); return s ? reliefStatus(s) : undefined; });
  readonly escort = computed(() => { const id = this.st()?.escortId; return id ? tc('unit:' + this.state()!.units[id]!.defId).split(' ')[0] : ''; });
  readonly pips = computed(() => { const r = this.st()!.raid; return Array.from({ length: r.limit }, (_, i) => i < r.progress); });
  readonly hearts = computed(() => { const r = this.st()!; return [...r.rescued.map(() => true), ...r.pending.map(() => false)]; });
}
