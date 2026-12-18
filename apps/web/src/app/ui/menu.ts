import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { SessionService } from '../core/session';
import { SettingsService } from '../core/settings';
import { AudioService } from '../core/audio';
import { t, tc } from '../core/i18n';
import { CAMPAIGN_MAPS, MAPS, RAVEN_PASS_MAP, RAVEN_TOWER_1_MAP, type EpicLevel } from '@aoth/game-core';
import { DEV } from '../core/env';
import { IconComponent } from './icon';
import { MenuSceneComponent } from './menu-scene';
import { HowToComponent, OptionsComponent } from './panels';

type Sub = 'none' | 'create' | 'join' | 'options' | 'howto' | 'atlas';

@Component({
  selector: 'aoth-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, OptionsComponent, HowToComponent, MenuSceneComponent],
  template: `
  <div class="menu-screen">
    @if (!settings.value().reducedMotion) { <aoth-menu-scene /> }
    <div class="menu-col">
      <div class="brand">
        <div class="brand-mark"><aoth-icon name="flag" [size]="28" /></div>
        <h1>Ashes of the Hollow</h1>
        <p class="tag">{{ t('subtitle') }}</p>
      </div>
      <nav class="menu-list" [attr.aria-label]="t('mainMenu')">
        <button class="menu-btn primary" data-testid="new-game" (click)="newGame()">{{ t('newGame') }}<small>{{ t('newGameHint') }}</small></button>
        <button class="menu-btn" data-testid="pick-map" (click)="open('atlas')">{{ t('pickMap') }}</button>
        <button class="menu-btn" data-testid="campaign-book" (click)="go.emit('book')">{{ t('campaignBook') }}<small>{{ t('campaignBookHint') }}</small></button>
        <button class="menu-btn" data-testid="new-campaign"  (click)="newGame(true)">{{ t('newCampaign') }}<small>{{ t('newCampaignHint') }}</small></button>
        <button class="menu-btn" data-testid="create-room" (click)="open('create')">{{ t('createRoom') }}<small>{{ t('createRoomHint') }}</small></button>
        <button class="menu-btn" data-testid="join-room" (click)="open('join')">{{ t('joinRoom') }}<small>{{ t('joinRoomHint') }}</small></button>
        <button class="menu-btn" data-testid="continue" [disabled]="!canContinue()" (click)="continueGame()">{{ t('continueGame') }}<small>{{ continueHint() }}</small></button>
        <button class="menu-btn" (click)="open('options')">{{ t('options') }}</button>
        <button class="menu-btn" (click)="open('howto')">{{ t('howToPlay') }}</button>
        @if (dev) { <button class="menu-btn dev" data-testid="open-editor" (click)="go.emit('editor')">Creador de mundos<small>Solo en desarrollo</small></button> }
      </nav>
      <p class="foot">{{ t('menuFoot') }}</p>
    </div>
    @if (audio.blocked() && settings.value().music > 0) { <button class="btn sound-hint" data-testid="sound-hint" (click)="audio.unlock()">♪ {{ t('soundHint') }}</button> }

    @if (sub() === 'atlas') {
      <div class="scrim" (click)="open('none')"></div>
      <section class="panel chapter-select" role="dialog" [attr.aria-label]="t('pickMap')">
        <header><h2>{{ t('pickMap') }}</h2>
          <button class="icon-btn" (click)="open('none')" [attr.aria-label]="t('close')"><aoth-icon name="close"/></button>
        </header>
        <div class="chapter-choices">
          @for(id of maps; track id; let i = $index) {
            <button type="button" class="chapter" [attr.data-testid]="'chapter-'+i" (click)="newGame(false,id,epic())">
              <img [src]="'art/chapter-'+i+'.webp'" alt=""/>
              <span class="chapter-caption"><b>{{ tc('map:'+id) }}</b><small>{{ tc('intro:'+id) }}</small></span>
            </button>
          }
        </div>
        @if (dev) {
          <!-- every other playable map (the book's dungeons, each section on its own), to review them without playing the book up to them -->
          <div class="dev-maps" data-testid="dev-maps"><span>En desarrollo</span>
            @for (id of devMaps; track id) { <button type="button" class="btn" [attr.data-testid]="'dev-map-' + id" (click)="newGame(false,id,epic())">{{ tc('map:'+id) }}</button> }
          </div>
        }
        <div class="epic" role="radiogroup" [attr.aria-label]="t('epicLevel')"><span>{{ t('epicLevel') }}</span>
          @for (l of levels; track l) { <button type="button" class="btn" role="radio" [attr.aria-checked]="epic() === l" [class.on]="epic() === l" [attr.data-testid]="'epic-' + l" (click)="epic.set(l)">{{ t($any('epic_' + l)) }}</button> }
        </div>
        <p>@if (epic() === 'basic') { {{t('soloMap')}} } @else { {{ t($any('epicHint_' + epic())) }} } @if(session.hasLocalSave()){ {{t('saveNotice')}} }</p>
      </section>
    }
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
  readonly session = inject(SessionService);
  /** The campaign's three dungeons, then the outdoor scenarios. */
  readonly maps = [...CAMPAIGN_MAPS, RAVEN_PASS_MAP.id, RAVEN_TOWER_1_MAP.id]; // the tower also plays on its own
  readonly devMaps = Object.keys(MAPS).filter((id) => !this.maps.includes(id));
  readonly tc = tc;
  readonly settings = inject(SettingsService);
  readonly audio = inject(AudioService);
  readonly t = t;
  readonly sub = signal<Sub>('none');
  readonly nick = signal(this.settings.s.nickname);
  readonly code = signal('');
  readonly busy = signal(false);
  readonly inviteCode = input<string | null>(null);
  readonly go = output<'game' | 'lobby' | 'editor' | 'book'>();
  readonly dev = DEV;

  constructor() {
    this.audio.setMusic('title');
    this.audio.unlock();
    queueMicrotask(() => { const c = this.inviteCode(); if (c) { this.code.set(c); this.sub.set('join'); } });
  }

  canContinue() { return this.session.hasLocalSave() || this.session.hasReconnect(); }
  continueHint() { return this.session.hasReconnect() ? t('continueOnline') : this.session.hasLocalSave() ? t('continueLocal') : t('noSave'); }

  open(s: Sub) { this.audio.unlock(); this.audio.play('click'); this.sub.set(s); }

  readonly levels: EpicLevel[] = ['basic', 'advanced', 'expert'];
  readonly epic = signal<EpicLevel>('basic');

  newGame(campaign = false, mapId?:string, epic: EpicLevel = 'basic') {
    this.audio.unlock();
    this.audio.play('click');
    this.session.startLocal(campaign,undefined,mapId,epic);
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
