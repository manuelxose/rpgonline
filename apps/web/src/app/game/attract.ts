import { signal } from '@angular/core';
import { DEMO_STYLES, DemoMemory, demoPlan, demoStyle, enemies, heroes, type DemoGoal, type DemoStyle, type GameCommand, type GameState } from '@aoth/game-core';

const IDLE = 15_000, RESTART = 15_000, STALL = 6_000, FROZEN = 40_000;

export interface AttractTable {
  /** Newest state of the game, and what the screen has shown of it so far. */
  latest(): GameState | null;
  shown(): unknown;
  busy(): boolean;
  /** Something is open that the player has not finished with. */
  engaged(): boolean;
  send(c: GameCommand): void;
  restart(): void;
  /** The playback has stopped moving: draw the table again from the game. */
  recover(): void;
  mayResume(): boolean;
  now(): number;
}

/**
 * The demonstration that plays by itself. It gives one order, waits until the table has played it out and thinks again. The
 * first touch hands the game over exactly as it stands; after a quiet while the party goes on alone. `tick` drives it all.
 */
export class AttractMode {
  readonly state = signal<'auto' | 'manual' | 'over'>('auto');
  readonly goal = signal<DemoGoal | null>(null);
  /** Seconds until the party goes on alone, or until the next game. */
  readonly left = signal<number | null>(null);
  style: DemoStyle;
  /** For the development report. */
  progressAt: number; reconsidered = 0; recovered = 0; orders = 0;
  private memory = new DemoMemory();
  private touchedAt = 0;
  private overAt = 0;
  private thinkUntil = 0;
  private beat = -Infinity;
  private shown: unknown = null;
  private shownAt: number;
  private best = -Infinity; private bestRound = 0; private map = '';

  constructor(private table: AttractTable, seed: number) {
    this.style = demoStyle(seed);
    this.progressAt = this.shownAt = table.now();
    this.thinkUntil = table.now() + 1800; // a look at the scene before anyone moves
  }

  /** The player has touched something. True when it is the touch that takes over, which must do nothing else. */
  touch(): boolean {
    const took = this.state() === 'auto';
    if (took) this.state.set('manual');
    this.touchedAt = this.table.now();
    this.left.set(null);
    return took;
  }

  resume() { if (this.state() === 'manual') { this.state.set('auto'); this.left.set(null); this.progressAt = this.table.now(); this.thinkUntil = this.table.now() + 500; } }

  tick() {
    const now = this.table.now(), s = this.table.latest(), shown = this.table.shown();
    if (now - this.beat > 2000) this.progressAt = this.shownAt = now; // the page was asleep or loading, not the party
    this.beat = now;
    if (!s) return;
    if (shown !== this.shown) { this.shown = shown; this.shownAt = now; }
    if (this.table.busy()) { // an order under way always plays out
      this.progressAt = now;
      if (now - this.shownAt > FROZEN) { this.recovered++; this.shownAt = now; this.table.recover(); }
      return;
    }
    if (s.phase === 'victory' || s.phase === 'defeat') {
      if (this.state() !== 'over') { this.state.set('over'); this.overAt = now; this.goal.set(null); }
      this.left.set(Math.max(0, Math.ceil((this.overAt + RESTART - now) / 1000)));
      if (now - this.overAt >= RESTART) { this.overAt = now; this.table.restart(); }
      return;
    }
    if (this.state() === 'manual') {
      if (!this.table.mayResume() || this.table.engaged()) { this.touchedAt = Math.max(this.touchedAt, this.table.engaged() ? now : 0); this.left.set(null); return; }
      const left = this.touchedAt + IDLE - now;
      this.left.set(left < 10_000 ? Math.max(0, Math.ceil(left / 1000)) : null);
      if (left <= 0) this.resume();
      return;
    }
    if (this.table.engaged()) return;
    if (now - this.progressAt > STALL) { // awake and going nowhere: whatever it meant to do, do something else
      this.reconsidered++;
      this.progressAt = now;
      const stuck = demoPlan(s, this.style, this.memory);
      if (stuck) this.memory.refuse(s, stuck.command);
      this.thinkUntil = 0;
    }
    if (now < this.thinkUntil) return;
    this.takeStock(s);
    const plan = demoPlan(s, this.style, this.memory);
    if (!plan) return;
    const changed = plan.goal !== this.goal();
    this.goal.set(plan.goal);
    this.table.send(plan.command);
    this.orders++;
    if (this.table.latest()?.revision === s.revision) this.memory.refuse(s, plan.command); // the rules said no: never insist
    else { this.memory.took(s, plan.command); this.progressAt = now; }
    this.thinkUntil = now + (changed ? 750 : 420);
  }

  /** Three rounds without gaining ground or hurting anyone is a plan that does not work: press on. */
  private takeStock(s: GameState) {
    if (s.mapId !== this.map) { this.map = s.mapId; this.best = -Infinity; this.bestRound = s.round; }
    const worth = heroes(s).reduce((n, h) => n + h.x, 0) - enemies(s).reduce((n, e) => n + (e.dead ? 0 : e.hp), 0) * 2;
    if (worth > this.best) { this.best = worth; this.bestRound = s.round; }
    else if (s.round - this.bestRound >= 3) { this.style = DEMO_STYLES.find((x) => x.id === 'spearhead')!; this.bestRound = s.round; }
  }
}
