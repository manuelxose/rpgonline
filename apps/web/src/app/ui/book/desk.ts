import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { placeOf, sceneOf, shopAt, type BookAction, type BookProgress, type Scene } from '@aoth/game-core';
import { CampaignService } from '../../core/campaign';
import { AudioService } from '../../core/audio';
import { SettingsService } from '../../core/settings';
import { progress } from './geometry';
import { PLACES } from './town-plan';

/** A double page of the book. `past` marks a scene being read again from the chronicle (its position in the journal). */
export type Page =
  | { kind: 'flyleaf' }
  | { kind: 'map'; move?: { from: number; to: number } }
  | { kind: 'scene'; scene: string; past?: number }
  | { kind: 'camp' }
  | { kind: 'shop' }
  | { kind: 'chronicle'; at: number };
/** A page together with the campaign as it was when it was opened: the sheet being turned keeps showing the old one. */
export interface View { page: Page; p: BookProgress }

export const key = ({ page: g, p }: View) => [g.kind, 'scene' in g ? g.scene : '', 'past' in g ? g.past : '', 'at' in g ? g.at : '', g.kind === 'scene' && g.past === undefined ? p.journal.filter((j) => j.kind === 'scene').length : ''].join('|');

/** Pictures still to be painted (docs/CAMPANA.md). Pages fall back to the picture of their scene. */
const UNPAINTED = new Set(['bastian', 'noa', 'lope', 'tiso', 'jimena', 'candela', 'anselmo', 'varkhul', 'portero', 'elias', 'hueco'].map((id) => 'who-' + id));
export const painted = (id: string) => !UNPAINTED.has(id);

/** Pictures of the campaign library. */
export const art = (id: string) => `assets/campaign/${id}.webp`;
export const artSet = (id: string) => `assets/campaign/${id}.sm.webp 800w, assets/campaign/${id}.webp 1600w`;

/** Pages where a way is chosen: the ink runs from it and washes the page away, instead of turning the sheet (book-direction.md). */
const INKED = new Set(['c1_fork', 'c1_hub', 'c1_hub_late']);

/** Book pages currently open, page turning and history. Local to this reader: nothing here changes the campaign. */
@Injectable()
export class Desk {
  readonly campaign = inject(CampaignService);
  readonly audio = inject(AudioService);
  private settings = inject(SettingsService);

  readonly view = signal<View | null>(null);
  /** Page being left. With `ink`, it is washed away from that spot (% of the spread) instead of turned. */
  readonly flip = signal<{ from: View; back: boolean; ink?: { x: number; y: number } } | null>(null);
  /** The page is torn across: the board is under it. */
  readonly torn = signal(false);
  /** Openings already lit: the ember lights each of them once. */
  readonly dawned = new Set<string>();
  readonly opened = signal(false);
  /** Full-screen inspection of the map. */
  readonly inspecting = signal(false);
  /** Destination being considered on the map. */
  readonly picked = signal<string | null>(null);
  readonly pickedRoute = signal<string | null>(null);
  /** Same action as the main button of the page; set by the page itself. */
  readonly forward = signal<(() => void) | null>(null);
  /** Scene whose merchant this reader is looking at: leaving the scene leaves the stall. */
  private stall = '';
  /** Sound panel. */
  readonly sound = signal(false);
  /** When the page last changed: a second click meant for the old page must not act on the new one. */
  private fresh = 0;
  touched() { this.fresh = performance.now(); }
  /** Paragraphs already read on each page, so going to the map and back does not tell it again. */
  readonly read = new Map<string, number>();
  /** Last shot whose sounds were heard on each page. */
  readonly heard = new Map<string, number>();
  /** The page asks for silence. */
  readonly hush = signal(false);
  /** Goes down to the dungeon of this page. Given by the book, because it changes the screen. */
  play: () => void = () => {};
  readonly still = () => this.settings.s.reducedMotion;
  private timers: ReturnType<typeof setTimeout>[] = [];

  readonly past = computed(() => { const g = this.view()?.page; return (g?.kind === 'scene' && g.past !== undefined) || g?.kind === 'chronicle'; });

  constructor() {
    // another reader moved the campaign on (another tab today, another player online): follow them, so this page
    // never keeps telling, or narrating, a scene the group has already left. Someone leafing back stays where they are.
    effect(() => {
      const p = this.campaign.prog();
      if (this.flip()) return; // looked at again when the sheet lands
      untracked(() => {
        const v = this.view();
        if (p && v && this.opened() && !this.past() && v.page.kind !== 'flyleaf' && v.p.rev !== p.rev) this.home();
      });
    });
  }

  /** The page the campaign is on. */
  now(p: BookProgress): Page {
    if (p.scene) return this.stall === p.scene && shopAt(this.campaign.book(), p) ? { kind: 'shop' } : { kind: 'scene', scene: p.scene };
    return { kind: p.phase === 'camp' || p.phase === 'shop' ? p.phase : 'map' };
  }

  open() {
    if (!this.campaign.prog()) this.campaign.begin();
    const p = this.campaign.prog()!;
    this.audio.unlock();
    this.audio.play('cover');
    this.forward.set(null); // the last page read before closing is not on view any more
    this.view.set({ page: { kind: 'flyleaf' }, p });
    this.opened.set(true);
    // normally the cover says when it has landed; this is in case it never does (no animation, hidden tab)
    this.later(() => this.settle(), this.still() ? 50 : 4000);
  }
  /** The cover is down: turn the flyleaf to the page where the campaign is. */
  settle() { if (this.opened() && this.view()?.page.kind === 'flyleaf') this.show(this.now(this.campaign.prog()!)); }
  close() {
    this.stop();
    this.audio.hushFoley();
    this.stall = '';
    this.flip.set(null);
    this.inspecting.set(false);
    this.sound.set(false);
    this.forward.set(null);
    this.audio.play('cover');
    this.opened.set(false);
  }

  show(page: Page, back = false) {
    this.stop();
    const p = this.campaign.prog();
    if (!p) return;
    const from = this.view(), to = { page, p };
    this.view.set(to);
    this.preload(p);
    if (!from || key(from) === key(to)) return;
    this.audio.hushFoley();
    this.picked.set(null);
    this.pickedRoute.set(null);
    this.forward.set(null);
    this.touched();
    this.audio.play('parchment');
    if (!this.still()) this.flip.set({ from, back, ink: back || page.kind !== 'scene' ? undefined : this.ink(from, p) });
  }
  private ink({ page: g }: View, p: BookProgress) {
    if (g.kind !== 'scene' || g.past !== undefined || !INKED.has(g.scene)) return undefined;
    const id = p.journal.flatMap((j) => (j.kind === 'decision' && j.scene === g.scene ? [j.choice] : [])).at(-1) ?? '';
    const zone = sceneOf(this.campaign.book(), g.scene).zones?.[id], place = PLACES[id]; // where the picture and the plan lie on the spread
    return zone ? { x: zone.x, y: zone.y * .63 } : place ? { x: 2 + place.x * .41, y: 1.5 + place.y * .6 } : { x: 50, y: 40 };
  }

  /** One step of the campaign, and the pages it turns. Walking shows the party moving on the map first. */
  act(a: BookAction) {
    const v = this.view(), before = this.campaign.prog();
    if (performance.now() - this.fresh < 350) return;
    if (!v || !before || !this.campaign.act(a, v.p.rev)) return this.home();
    const p = this.campaign.prog()!, from = a.type === 'go' ? 0 : progress(before), to = progress(p);
    const walked = (a.type === 'go' || before.phase === 'travel') && to > from && p.route && (p.phase === 'travel' || p.phase === 'mission');
    if (!walked || this.still()) return this.home();
    this.show({ kind: 'map', move: { from, to } });
    this.later(() => this.home(), 3100);
  }
  /** Goes to the merchant of this scene, and back to the scene. */
  browse(on: boolean) { const p = this.campaign.prog(); this.stall = on && p?.scene ? p.scene : ''; if (p) this.show(this.now(p), !on); }
  /** Back to the page the campaign is on. */
  home() { const p = this.campaign.prog(); if (p) this.show(this.now(p), this.past()); }

  // ------------------------------------------------------------------ leafing through
  private told() { return (this.campaign.prog()?.journal ?? []).flatMap((j, i) => (j.kind === 'scene' ? [{ i, scene: j.scene }] : [])); }
  /** Position in the story of the page on view. */
  private at(): number {
    const g = this.view()?.page, told = this.told();
    if (g?.kind === 'scene') return g.past === undefined ? told.length - 1 : told.findIndex((x) => x.i === g.past);
    return told.length;
  }
  canBack = () => { const g = this.view()?.page; return g?.kind === 'chronicle' ? g.at > 0 : this.at() > 0; };
  canAhead = () => { const g = this.view()?.page; return (g?.kind === 'scene' && g.past !== undefined) || !!this.forward(); };
  back() {
    const g = this.view()?.page;
    if (g?.kind === 'chronicle') return g.at > 0 ? this.show({ kind: 'chronicle', at: g.at - 1 }, true) : undefined;
    if (g?.kind === 'shop' && this.campaign.prog()?.scene) return this.browse(false);
    const t = this.told()[this.at() - 1];
    if (t) this.reread(t.i, true);
  }
  ahead() {
    const g = this.view()?.page;
    if (g?.kind === 'scene' && g.past !== undefined) {
      const t = this.told()[this.at() + 1], p = this.campaign.prog()!;
      return t && !(p.scene && t.i === this.told().at(-1)!.i) ? this.reread(t.i, false) : this.show(this.now(p));
    }
    this.forward()?.();
  }
  reread(i: number, back = true) {
    const j = this.campaign.prog()?.journal[i];
    if (j?.kind === 'scene') this.show({ kind: 'scene', scene: j.scene, past: i }, back);
  }

  // ------------------------------------------------------------------ resources
  /** Fetches the pictures of the pages that can come next, so they are ready when the sheet turns. */
  private preload(p: BookProgress) {
    const ids = new Set<string>(), scene = (id?: string) => { if (id) ids.add(sceneArt(sceneOf(this.campaign.book(), id))); };
    if (p.scene) { const s = sceneOf(this.campaign.book(), p.scene); s.next?.forEach((n) => scene(n.to)); s.choices?.forEach((c) => scene(c.next)); }
    if (p.target) scene(placeOf(this.campaign.book(), p.target).scene);
    p.stops.slice(p.stop + 1, p.stop + 2).forEach((s) => scene('scene' in s ? s.scene : `incident:${p.drawn[p.stop + 1]}:${s.icon}`));
    if (p.phase === 'epilogue') ids.add('camp').add('market');
    for (const id of ids) new Image().src = art(id);
  }
  private later(f: () => void, ms: number) { this.timers.push(setTimeout(f, ms)); }
  private stop() { this.timers.forEach(clearTimeout); this.timers = []; }
  destroy() { this.stop(); this.audio.hushFoley(); this.audio.setScene(null); this.audio.theme('none'); }
}

const sceneArt = (s: Scene) => s.art;
