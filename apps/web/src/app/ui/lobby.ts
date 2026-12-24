import { ChangeDetectionStrategy, Component, computed, effect, inject, output, signal } from '@angular/core';
import { MAPS, ROSTER } from '@aoth/game-core';
import { SessionService } from '../core/session';
import { AudioService } from '../core/audio';
import { PortraitService } from '../core/portraits';
import { t, tc } from '../core/i18n';
import { IconComponent } from './icon';
import { shelves } from './menu';
import { RosterComponent } from './roster';

@Component({
  selector: 'aoth-lobby',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, RosterComponent],
  template: `
  @if (lobby(); as l) {
  <div class="lobby-screen">
    <header class="lobby-head">
      <div>
        <h1>{{ t('lobbyTitle') }}</h1>
        <p class="tag">{{ t('subtitle') }} · {{ t('playersCount', { n: l.players.length }) }}</p>
      </div>
      <div class="code-box">
        <span class="label">{{ t('roomCode') }}</span>
        <strong data-testid="lobby-code">{{ l.roomCode }}</strong>
        <button class="btn ghost" (click)="copy()"><aoth-icon name="link" /> {{ copied() ? t('copied') : t('copyLink') }}</button>
      </div>
    </header>

    <div class="lobby-body">
      <section class="players">
        <h2>{{ t('players') }}</h2>
        <ul>
          @for (p of l.players; track p.id) {
            <li [class.me]="p.id === me()" [class.off]="!p.connected" data-testid="lobby-player">
              <span class="dot" [class.ready]="p.ready || p.id === l.hostId"></span>
              <span class="nick">{{ p.nickname }}</span>
              @if (p.id === l.hostId) { <span class="badge gold">{{ t('host') }}</span> }
              @if (p.id === me()) { <span class="badge">{{ t('you') }}</span> }
              @if (!p.connected) { <span class="badge red">{{ t('disconnected') }}</span> }
              <span class="state">{{ p.id === l.hostId ? '' : p.ready ? t('ready') : t('notReady') }}</span>
            </li>
          }
        </ul>
        <p class="hint">{{ t('shareHint') }}</p>
        <h2>{{ t('mission') }}</h2>
        @if (isHost()) {
          <select class="assign" data-testid="lobby-mission" [attr.aria-label]="t('mission')" (change)="act({ action: 'mission', mapId: $any($event.target).value })">
            @for (book of shelves; track book.id) { <optgroup [label]="book.title">
              @for (id of book.ids; track id) { <option [value]="id" [selected]="id === mission()">{{ tc('map:' + id) }}</option> }
            </optgroup> }
          </select>
        } @else { <p data-testid="lobby-mission">{{ tc('map:' + mission()) }}</p> }
      </section>

      <section class="hero-pick">
        <h2>{{ t('heroes') }}</h2>
        <aoth-roster [taken]="owners()" [mine]="myClaims()" [free]="isHost()" (take)="act({ action: 'claim', heroId: $event })" (drop)="act({ action: 'release', heroId: $event })" />
        @if (isHost() && l.players.length > 1 && claimed().length) {
          <div class="assigns">
            @for (h of claimed(); track h) {
              <label>{{ tc('unit:' + h) }} <select class="assign" [attr.aria-label]="t('assignTo') + ' ' + tc('unit:' + h)" (change)="assign(h, $any($event.target).value)">
                @for (p of l.players; track p.id) { <option [value]="p.id" [selected]="p.id === l.claims[h]">{{ p.nickname }}</option> }
              </select></label>
            }
          </div>
        }
        <p class="hint">{{ t('companyHint') }} {{ t('hostFills') }}</p>
      </section>
    </div>

    <footer class="lobby-foot">
      <button class="btn ghost" (click)="leave()">{{ t('leave') }}</button>
      <span class="grow"></span>
      @if (isHost()) {
        <button class="btn primary" data-testid="start" [disabled]="!allReady()" (click)="start()">{{ t('start') }}</button>
      } @else {
        <button class="btn" [class.primary]="!meReady()" data-testid="ready" (click)="act({ action: 'ready', ready: !meReady() })">{{ meReady() ? t('notReady') : t('ready') }}</button>
        <span class="waiting">{{ t('waitingHost') }}</span>
      }
    </footer>
  </div>
  }`,
})
export class LobbyComponent {
  private session = inject(SessionService);
  private audio = inject(AudioService);
  readonly portraits = inject(PortraitService);
  readonly t = t;
  readonly tc = tc;
  readonly lobby = this.session.lobby;
  readonly me = this.session.you;
  readonly isHost = this.session.isHost;
  readonly claimed = computed(() => ROSTER.filter((h) => this.lobby()?.claims[h]));
  readonly owners = computed(() => Object.fromEntries(this.claimed().map((h) => [h, this.nickOf(this.lobby()!.claims[h]!)])));
  readonly myClaims = computed(() => this.claimed().filter((h) => this.lobby()!.claims[h] === this.me()));
  readonly shelves = shelves().map((b) => ({ id: b.id, title: b.title, ids: b.acts.flatMap((a) => a.places.flatMap((p) => p.sections)) }));
  readonly mission = computed(() => this.lobby()?.mapId ?? 'crypt_of_ashes');
  readonly copied = signal(false);
  readonly go = output<'game' | 'menu'>();
  readonly meReady = computed(() => !!this.lobby()?.players.find((p) => p.id === this.me())?.ready);
  readonly allReady = computed(() => { const l = this.lobby(); return !!l && l.players.every((p) => p.id === l.hostId || !p.connected || p.ready); });

  constructor() {
    this.portraits.ensure();
    this.audio.setMusic('title');
    effect(() => { if (this.lobby()?.status === 'playing') this.go.emit('game'); });
    effect(() => { if (this.session.mode() !== 'online') this.go.emit('menu'); });
  }

  nickOf(id: string) { return this.lobby()?.players.find((p) => p.id === id)?.nickname ?? '—'; }
  act(a: Parameters<SessionService['lobbyAction']>[0]) { this.audio.play('click'); this.session.lobbyAction(a); }
  assign(heroId: string, playerId: string) { if (playerId) this.act({ action: 'assign', heroId, playerId }); }
  start() { this.audio.play('turn'); this.session.lobbyAction({ action: 'start' }); }
  async leave() { await this.session.leave(); this.go.emit('menu'); }
  async copy() {
    try { await navigator.clipboard.writeText(this.session.inviteLink()); this.copied.set(true); setTimeout(() => this.copied.set(false), 1500); }
    catch { this.session.toast(this.session.inviteLink()); }
  }
}
