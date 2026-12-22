import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { SessionService } from '../core/session';
import { SettingsService } from '../core/settings';
import { AudioService } from '../core/audio';
import { t, tc } from '../core/i18n';
import { RosterComponent } from './roster';
import { MAPS, ROSTER, validParty, type EpicLevel, type HeroId, type Place } from '@aoth/game-core';
import { BOOKS } from '../core/campaign';
import { DEV } from '../core/env';
import { IconComponent } from './icon';
import { MenuSceneComponent } from './menu-scene';
import { HowToComponent, OptionsComponent } from './panels';

type Sub = 'none' | 'create' | 'join' | 'options' | 'howto' | 'atlas' | 'company';

@Component({
  selector: 'aoth-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, OptionsComponent, HowToComponent, MenuSceneComponent, RosterComponent],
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
        <button class="menu-btn" data-testid="company" (click)="open('company')">{{ t('company') }}<small>{{ companyNames() }}</small></button>
        <button class="menu-btn" data-testid="pick-map" (click)="open('atlas')">{{ t('pickMap') }}</button>
        <button class="menu-btn" data-testid="campaign-book" (click)="go.emit('book')">{{ t('campaignBook') }}<small>{{ t('campaignBookHint') }}</small></button>
        <button class="menu-btn" data-testid="create-room" (click)="open('create')">{{ t('createRoom') }}<small>{{ t('createRoomHint') }}</small></button>
        <button class="menu-btn" data-testid="join-room" (click)="open('join')">{{ t('joinRoom') }}<small>{{ t('joinRoomHint') }}</small></button>
        <button class="menu-btn" data-testid="continue" [disabled]="!canContinue()" (click)="continueGame()">{{ t('continueGame') }}<small>{{ continueHint() }}</small></button>
        <button class="menu-btn" data-testid="demo" (click)="demo()">{{ t('demo') }}<small>{{ t('demoHint') }}</small></button>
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
        <!-- every playable dungeon, shelved by book and act, each later section on its own -->
        <div class="shelves">
          @for (book of shelves; track book.id) {
            <section class="shelf" [attr.data-testid]="'shelf-' + book.id">
              <h3>{{ book.title }}</h3>
              @for (act of book.acts; track act.label) {
                @if (book.acts.length > 1) { <h4>{{ act.label }}</h4> }
                <div class="chapter-choices">
                  @for (p of act.places; track p.id) {
                    <div class="chapter">
                      <button type="button" class="chapter-pick" [attr.data-testid]="'chapter-' + p.id" [title]="tc('intro:' + p.sections[0])" (click)="newGame(p.sections[0], epic())">
                        <img [src]="'assets/campaign/' + p.art + '.sm.webp'" alt="" loading="lazy"/>
                        <span class="chapter-caption"><b>{{ p.title }}</b>@if (p.title !== tc('map:' + p.sections[0])) { <small>{{ tc('map:' + p.sections[0]) }}</small> }</span>
                      </button>
                      @if (p.sections.length > 1) {
                        <div class="sections">
                          @for (id of p.sections; track id; let i = $index) {
                            <button type="button" class="btn" [attr.data-testid]="'section-' + p.id + '-' + (i + 1)" [title]="tc('map:' + id)" (click)="newGame(id, epic())">{{ t('section', { n: i + 1 }) }}</button>
                          }
                        </div>
                      }
                    </div>
                  }
                </div>
              }
            </section>
          }
          @if (loose.length) {
            <section class="shelf" data-testid="shelf-loose"><h3>{{ t('looseMaps') }}</h3>
              <div class="sections">@for (id of loose; track id) { <button type="button" class="btn" [attr.data-testid]="'loose-' + id" (click)="newGame(id, epic())">{{ tc('map:' + id) }}</button> }</div>
            </section>
          }
        </div>
        <div class="epic" role="radiogroup" [attr.aria-label]="t('epicLevel')"><span>{{ t('epicLevel') }}</span>
          @for (l of levels; track l) { <button type="button" class="btn" role="radio" [attr.aria-checked]="epic() === l" [class.on]="epic() === l" [attr.data-testid]="'epic-' + l" (click)="epic.set(l)">{{ t($any('epic_' + l)) }}</button> }
        </div>
        <p>@if (epic() === 'basic') { {{t('soloMap')}} } @else { {{ t($any('epicHint_' + epic())) }} } @if(session.hasLocalSave()){ {{t('saveNotice')}} }</p>
      </section>
    }
    @if (sub() === 'company') {
      <div class="scrim" (click)="open('none')"></div>
      <section class="panel company" role="dialog" [attr.aria-label]="t('company')" data-testid="company-panel">
        <header><h2>{{ t('company') }}</h2><p>{{ t('companyHint') }}</p>
          <button class="icon-btn" (click)="open('none')" [attr.aria-label]="t('close')"><aoth-icon name="close"/></button></header>
        <aoth-roster [taken]="company()" [mine]="settings.value().party" (take)="enlist($event)" (drop)="dismiss($event)" />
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
  readonly shelves = shelves();
  /** Playable maps no book reaches, such as editor exports. */
  readonly loose = Object.keys(MAPS).filter((id) => !this.shelves.some((b) => b.acts.some((a) => a.places.some((p) => p.sections.includes(id)))));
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

  readonly company = computed(() => Object.fromEntries(this.settings.value().party.map((h) => [h, t('inParty')])));
  readonly companyNames = computed(() => this.settings.value().party.map((h) => tc('unit:' + h)).join(', '));
  enlist(h: HeroId) { const party = ROSTER.filter((x) => x === h || this.settings.s.party.includes(x)); if (validParty(party)) this.settings.patch({ party }); }
  dismiss(h: HeroId) { const party = this.settings.s.party.filter((x) => x !== h); if (party.length) this.settings.patch({ party }); }

  readonly levels: EpicLevel[] = ['basic', 'advanced', 'expert'];
  readonly epic = signal<EpicLevel>('basic');

  newGame(mapId?: string, epic: EpicLevel = 'basic') {
    this.audio.unlock();
    this.audio.play('click');
    this.session.startLocal(undefined, mapId, epic, this.settings.s.party);
    this.go.emit('game');
  }

  demo() {
    this.audio.unlock();
    this.audio.play('click');
    this.session.startDemo();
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

/** A dungeon's sections in play order: the first map, then each `mission.next`. */
function sectionsOf(mapId: string): string[] {
  const out = [mapId];
  for (let n = MAPS[mapId]?.mission?.next?.mapId; n && MAPS[n] && !out.includes(n); n = MAPS[n]!.mission?.next?.mapId) out.push(n);
  return out;
}

function actLabel(p: Place): string {
  if (p.interlude) return t('actInterlude');
  if (p.act === 0) return t('actPrologue');
  if (p.act === 3) return t('actFinale');
  return t('actN', { n: p.act === 2 ? 'II' : 'I' });
}

/** Every book's missions grouped by act, in the book's own order. */
export function shelves() {
  return BOOKS.map((book) => {
    const acts: { label: string; places: { id: string; title: string; art: string; sections: string[] }[] }[] = [];
    for (const p of book.places) {
      if (!p.mapId || !MAPS[p.mapId]) continue;
      const label = actLabel(p);
      let act = acts.find((a) => a.label === label);
      if (!act) acts.push((act = { label, places: [] }));
      act.places.push({ id: `${book.id}-${p.id}`, title: p.name, art: p.art, sections: sectionsOf(p.mapId) });
    }
    return { id: book.id, title: book.title, acts };
  });
}
