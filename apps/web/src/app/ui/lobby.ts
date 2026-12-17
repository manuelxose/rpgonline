import { ChangeDetectionStrategy, Component, computed, effect, inject, output, signal } from '@angular/core';
import { HEROES, HERO_IDS } from '@aoth/game-core';
import { CAMPAIGN_KEY, SessionService } from '../core/session';
import { AudioService } from '../core/audio';
import { PortraitService } from '../core/portraits';
import { t, tc } from '../core/i18n';
import { ABILITY_ICON, IconComponent } from './icon';

@Component({
  selector: 'aoth-lobby',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
  @if (lobby(); as l) {
  <div class="lobby-screen">
    <header class="lobby-head">
      <div>
        <h1>{{ t('lobbyTitle') }}</h1>
        <p class="tag">{{ l.mode === 'campaign' ? t('campaignThree') : t('subtitle') }} · {{ t('playersCount', { n: l.players.length }) }}</p>
        <div class="mode-pick" role="radiogroup" [attr.aria-label]="t('gameMode')">
          <button class="btn small" [class.ghost]="l.mode !== 'dungeon'" role="radio" [attr.aria-checked]="l.mode === 'dungeon'" [disabled]="!isHost()" data-testid="mode-dungeon" (click)="act({ action: 'mode', mode: 'dungeon' })">{{ t('singleDungeon') }}</button>
          <button class="btn small" [class.ghost]="l.mode !== 'campaign'" role="radio" [attr.aria-checked]="l.mode === 'campaign'" [disabled]="!isHost()" data-testid="mode-campaign" (click)="act({ action: 'mode', mode: 'campaign' })">{{ t('campaign') }}</button>
        </div>
        @if (isHost() && l.mode === 'campaign') {
          <form class="resume" (submit)="$event.preventDefault(); resume(code.value)">
            <label for="resume-code">{{ t('resumeSaved') }}</label>
            <input #code id="resume-code" data-testid="resume-code" maxlength="8" autocomplete="off" spellcheck="false" [value]="savedCampaign" [placeholder]="t('campaignCode')" />
            <button class="btn small" data-testid="resume" [disabled]="!allReady()">{{ t('continue') }}</button>
          </form>
        }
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
      </section>

      <section class="hero-pick">
        <h2>{{ t('heroes') }}</h2>
        <div class="hero-cards">
          @for (h of heroes; track h.id) {
            <article class="hero-card" [class.mine]="l.claims[h.id] === me()" [class.taken]="l.claims[h.id] && l.claims[h.id] !== me()" [attr.data-testid]="'hero-' + h.id">
              <div class="portrait">@if (portraits.images()[h.id]; as src) { <img [src]="src" [alt]="tc('unit:' + h.id)" /> }</div>
              <div class="info">
                <h3>{{ tc('unit:' + h.id) }} <small>{{ tc('unit.title:' + h.id) }}</small></h3>
                <p class="role">{{ tc('unit.role:' + h.id) }}</p>
                <dl class="stats"><dt>{{ t('hp') }}</dt><dd>{{ h.maxHp }}</dd><dt>{{ t('mv') }}</dt><dd>{{ h.movement }}</dd><dt>{{ t('def') }}</dt><dd>{{ h.defenseLabel ? tc('unit.defense:' + h.id) : h.defense }}</dd></dl>
                <div class="abil">@for (a of h.abilities; track a) { <span class="chip" [title]="abilityName(a)"><aoth-icon [name]="icon(a)" [size]="16" /></span> }</div>
                <div class="claim">
                  @if (l.claims[h.id]; as owner) {
                    <span class="owner">{{ t('controlledBy') }}: {{ nickOf(owner) }}</span>
                    @if (owner === me() || isHost()) { <button class="btn small ghost" (click)="act({ action: 'release', heroId: h.id })">{{ t('release') }}</button> }
                  } @else {
                    <button class="btn small" [attr.data-testid]="'claim-' + h.id" (click)="act({ action: 'claim', heroId: h.id })">{{ t('claim') }}</button>
                  }
                  @if (isHost() && l.players.length > 1) {
                    <select class="assign" [attr.aria-label]="t('assignTo')" (change)="assign(h.id, $any($event.target).value)">
                      <option value="">{{ t('assignTo') }}…</option>
                      @for (p of l.players; track p.id) { <option [value]="p.id">{{ p.nickname }}</option> }
                    </select>
                  }
                </div>
              </div>
            </article>
          }
        </div>
        <p class="hint">{{ t('hostControls') }}</p>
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
  readonly heroes = HERO_IDS.map((h) => HEROES[h]!);
  readonly lobby = this.session.lobby;
  readonly me = this.session.you;
  readonly isHost = this.session.isHost;
  readonly copied = signal(false);
  readonly go = output<'game' | 'menu'>();
  readonly meReady = computed(() => !!this.lobby()?.players.find((p) => p.id === this.me())?.ready);
  readonly allReady = computed(() => { const l = this.lobby(); return !!l && l.players.every((p) => p.id === l.hostId || !p.connected || p.ready); });

  constructor() {
    this.portraits.ensure();
    effect(() => { if (this.lobby()?.status === 'playing') this.go.emit('game'); });
    effect(() => { if (this.session.mode() !== 'online') this.go.emit('menu'); });
  }

  icon(a: string) { return ABILITY_ICON[a] ?? 'arcane'; }
  abilityName(a: string) { return tc('ability:' + a); }
  nickOf(id: string) { return this.lobby()?.players.find((p) => p.id === id)?.nickname ?? '—'; }
  act(a: Parameters<SessionService['lobbyAction']>[0]) { this.audio.play('click'); this.session.lobbyAction(a); }
  assign(heroId: string, playerId: string) { if (playerId) this.act({ action: 'assign', heroId, playerId }); }
  start() { this.audio.play('turn'); this.session.lobbyAction({ action: 'start' }); }
  readonly savedCampaign = localStorage.getItem(CAMPAIGN_KEY) ?? '';
  resume(code: string) { if (code.trim()) { this.audio.play('turn'); this.session.lobbyAction({ action: 'start', campaignId: code.trim() }); } }
  async leave() { await this.session.leave(); this.go.emit('menu'); }
  async copy() {
    try { await navigator.clipboard.writeText(this.session.inviteLink()); this.copied.set(true); setTimeout(() => this.copied.set(false), 1500); }
    catch { this.session.toast(this.session.inviteLink()); }
  }
}
