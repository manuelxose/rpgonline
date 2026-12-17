import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { HEROES } from '@aoth/game-core';
import { SessionService } from '../core/session';
import { SettingsService } from '../core/settings';
import { AudioService } from '../core/audio';
import { PortraitService } from '../core/portraits';
import { t } from '../core/i18n';
import { DEV } from '../core/env';
import { IconComponent } from './icon';
import { HowToComponent, OptionsComponent } from './panels';

type Sub = 'none' | 'create' | 'join' | 'options' | 'howto';

@Component({
  selector: 'aoth-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, OptionsComponent, HowToComponent],
  template: `
  <div class="menu-screen">
    <div class="menu-art" aria-hidden="true">
      @for (h of heroes; track h.id; let i = $index) {
        @if (portraits.images()[h.id]; as src) { <img [src]="src" [style.--i]="i" alt="" /> }
      }
    </div>
    <div class="menu-col">
      <div class="brand">
        <div class="brand-mark"><aoth-icon name="flag" [size]="28" /></div>
        <h1>Ashes of the Hollow</h1>
        <p class="tag">{{ t('subtitle') }}</p>
      </div>
      <nav class="menu-list" [attr.aria-label]="t('mainMenu')">
        <button class="menu-btn primary" data-testid="new-game" (click)="newGame()">{{ t('newGame') }}<small>{{ t('newGameHint') }}</small></button>
        <button class="menu-btn" data-testid="new-campaign" (click)="newGame(true)">{{ t('newCampaign') }}<small>{{ t('newCampaignHint') }}</small></button>
        <button class="menu-btn" data-testid="create-room" (click)="open('create')">{{ t('createRoom') }}<small>{{ t('createRoomHint') }}</small></button>
        <button class="menu-btn" data-testid="join-room" (click)="open('join')">{{ t('joinRoom') }}<small>{{ t('joinRoomHint') }}</small></button>
        <button class="menu-btn" data-testid="continue" [disabled]="!canContinue()" (click)="continueGame()">{{ t('continueGame') }}<small>{{ continueHint() }}</small></button>
        <button class="menu-btn" (click)="open('options')">{{ t('options') }}</button>
        <button class="menu-btn" (click)="open('howto')">{{ t('howToPlay') }}</button>
        @if (dev) { <button class="menu-btn dev" data-testid="open-editor" (click)="go.emit('editor')">Editor de mazmorras<small>Solo en desarrollo</small></button> }
      </nav>
      <p class="foot">{{ t('menuFoot') }}</p>
    </div>

    @if (sub() === 'create' || sub() === 'join') {
      <div class="scrim" (click)="open('none')"></div>
      <form class="panel join" (submit)="$event.preventDefault(); submit()">
        <header><h2>{{ sub() === 'create' ? t('createRoom') : t('joinRoom') }}</h2>
          <button type="button" class="icon-btn" (click)="open('none')" [attr.aria-label]="t('close')"><aoth-icon name="close" /></button></header>
        <label class="field"><span>{{ t('nickname') }}</span>
          <input data-testid="nickname" maxlength="20" [value]="nick()" (input)="nick.set($any($event.target).value)" [placeholder]="t('nicknamePh')" autocomplete="nickname" /></label>
        @if (sub() === 'join') {
          <label class="field"><span>{{ t('roomCode') }}</span>
            <input data-testid="room-code" class="code" maxlength="5" [value]="code()" (input)="code.set($any($event.target).value.toUpperCase())" placeholder="ABCDE" autocomplete="off" /></label>
        }
        <button class="btn primary" data-testid="submit-room" type="submit" [disabled]="busy() || !nick().trim() || (sub() === 'join' && code().trim().length < 4)">
          {{ busy() ? t('connecting') : sub() === 'create' ? t('create') : t('join') }}</button>
      </form>
    }
    @if (sub() === 'options') { <div class="scrim" (click)="open('none')"></div><aoth-options (closed)="open('none')" /> }
    @if (sub() === 'howto') { <div class="scrim" (click)="open('none')"></div><aoth-howto (closed)="open('none')" /> }
  </div>`,
})
export class MenuComponent {
  private session = inject(SessionService);
  private settings = inject(SettingsService);
  private audio = inject(AudioService);
  readonly portraits = inject(PortraitService);
  readonly t = t;
  readonly heroes = Object.values(HEROES);
  readonly sub = signal<Sub>('none');
  readonly nick = signal(this.settings.s.nickname);
  readonly code = signal('');
  readonly busy = signal(false);
  readonly inviteCode = input<string | null>(null);
  readonly go = output<'game' | 'lobby' | 'editor'>();
  readonly dev = DEV;

  constructor() {
    this.portraits.ensure();
    queueMicrotask(() => { const c = this.inviteCode(); if (c) { this.code.set(c); this.sub.set('join'); } });
  }

  canContinue() { return this.session.hasLocalSave() || this.session.hasReconnect(); }
  continueHint() { return this.session.hasReconnect() ? t('continueOnline') : this.session.hasLocalSave() ? t('continueLocal') : t('noSave'); }

  open(s: Sub) { this.audio.unlock(); this.audio.play('click'); this.sub.set(s); }

  newGame(campaign = false) {
    this.audio.unlock();
    this.audio.play('click');
    this.session.startLocal(campaign);
    this.go.emit('game');
  }

  async continueGame() {
    this.audio.unlock();
    if (this.session.hasReconnect() && (await this.session.reconnect())) {
      this.go.emit(this.session.lobby()?.status === 'playing' ? 'game' : 'lobby');
      return;
    }
    if (this.session.continueLocal()) this.go.emit('game');
    else this.session.toast(t('nothingToContinue'));
  }

  async submit() {
    const nick = this.nick().trim().slice(0, 20);
    this.settings.patch({ nickname: nick });
    this.busy.set(true);
    const ok = this.sub() === 'create' ? await this.session.createRoom(nick) : await this.session.joinRoom(this.code(), nick);
    this.busy.set(false);
    if (ok) { this.audio.play('turn'); this.go.emit('lobby'); }
    else this.audio.play('error');
  }
}
