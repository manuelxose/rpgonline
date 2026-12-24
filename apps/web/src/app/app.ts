import { ChangeDetectionStrategy, Component, effect, inject, signal, type Type } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { SessionService } from './core/session';
import { AudioService } from './core/audio';
import { SettingsService } from './core/settings';
import { MenuComponent } from './ui/menu';
import { LobbyComponent } from './ui/lobby';
import { GameComponent } from './ui/game';
import { BookComponent } from './ui/book/book';
import { CampaignService } from './core/campaign';
import { IntroComponent, introSeen } from './ui/intro/intro';

declare const AOTH_DEV: boolean;

type Screen = 'menu' | 'lobby' | 'game' | 'editor' | 'studio' | 'book';

@Component({
  selector: 'aoth-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IntroComponent, MenuComponent, LobbyComponent, GameComponent, BookComponent, NgComponentOutlet],
  host: { '(document:pointerdown)': 'audio.unlock()', '(document:keydown)': 'audio.unlock()' },
  template: `
    @switch (screen()) {
      @case ('studio') { @if (studio(); as c) { <ng-container *ngComponentOutlet="c; inputs: studioInputs()" /> } }
      @case ('menu') { @if (intro() !== 'loading') { <div class="title" [class.arriving]="intro() !== 'done' && !settings.s.reducedMotion" [class.go]="intro() === 'opening'" [inert]="intro() !== 'done'"><aoth-menu [inviteCode]="invite" (go)="open($event)" /></div> } }
      @case ('editor') { @if (editor(); as c) { <ng-container *ngComponentOutlet="c; inputs: { go: goFn }" /> } }
      @case ('lobby') { <aoth-lobby (go)="screen.set($event)" /> }
      @case ('game') { <aoth-game (go)="screen.set($event)" /> }
      @case ('book') { @defer (on immediate) { <aoth-book (go)="screen.set($event)" /> } @error { <p class="toast" role="alert">No se ha podido abrir el libro. Recarga la página.</p> } }
    }
    @if (intro() !== 'done') { <aoth-intro (loaded)="intro.set('waiting')" (opening)="intro.set('opening')" (done)="intro.set('done')" /> }
    @if (toast(); as n) { <div class="toast" role="status" data-testid="toast">{{ n.text }}</div> }
  `,
})
export class AppComponent {
  readonly session = inject(SessionService);
  readonly audio = inject(AudioService);
  /** Created with the app: it collects finished dungeons even when the book is closed. */
  private campaign = inject(CampaignService);
  protected settings = inject(SettingsService); // sets the UI language before the first screen renders
  readonly screen = signal<Screen>('menu');
  /** The loading screen covers the title until its book has opened. */
  readonly intro = signal<'loading' | 'waiting' | 'opening' | 'done'>(introSeen() || location.pathname !== '/' ? 'done' : 'loading');
  readonly toast = signal<{ text: string; id: number } | null>(null);
  /** Invite links look like ?sala=ABCDE */
  readonly invite = new URLSearchParams(location.search).get('sala');

  /** Dev-only dungeon editor, loaded on demand: the DEV-guarded import keeps it out of production bundles. */
  readonly editor = signal<Type<unknown> | null>(null);
  readonly studio = signal<Type<unknown> | null>(null);
  readonly studioInputs = signal<Record<string, unknown>>({});
  readonly goFn = (s: Screen) => this.screen.set(s);
  open(s: Screen) {
    // AOTH_DEV (not DEV): the build constant must sit right here for esbuild to drop the import, and the chunk with it
    if (s === 'editor' && AOTH_DEV && !this.editor()) void import('./ui/editor').then((m) => this.editor.set(m.EditorComponent));
    if (s === 'book' || s === 'editor') this.audio.setMusic('none'); // the title theme stays with the menu and the lobby
    this.screen.set(s);
  }

  constructor() {
    const link = new URLSearchParams(location.search); // ?demo[&seed=n] opens the demonstration, whatever was left on the title
    if (link.has('demo')) {
      this.intro.set('done');
      this.session.startDemo(link.has('seed') ? Number(link.get('seed')) | 0 : undefined);
      this.screen.set('game');
    }
    if (AOTH_DEV && location.pathname === '/dev/animation-lab') {
      this.screen.set('studio');
      void import('./ui/lab').then(m=>this.studio.set(m.AnimationLab));
    }
    if (AOTH_DEV && location.pathname === '/dev/dice-lab') {
      this.screen.set('studio');
      this.studioInputs.set({ go: this.goFn }); // it can open a game with the dice under test
      void import('./ui/dice-lab').then(m=>this.studio.set(m.DiceLab));
    }
    if (AOTH_DEV && location.pathname === '/dev/art-studio') {
      this.screen.set('studio');
      void import('./ui/studio').then(m=>this.studio.set(m.ArtStudio));
    }
    effect(() => {
      const n = this.session.notice();
      if (!n) return;
      this.toast.set(n);
      setTimeout(() => { if (this.toast()?.id === n.id) this.toast.set(null); }, 3200);
    });
  }
}
