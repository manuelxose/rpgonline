// Tiny frame-driven tween runner (advanced by the owner's update(dt)); no rAF dependency.
export type Ease = (t: number) => number;
export const ease = {
  linear: (t: number) => t,
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outBounce: (t: number) => {
    const n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
};

interface Tween { t: number; dur: number; fn: (k: number) => void; ease: Ease; done: () => void }

export class Tweener {
  private list: Tween[] = [];
  private over = false;
  run(dur: number, fn: (k: number) => void, e: Ease = ease.inOutCubic): Promise<void> {
    return new Promise((done) => {
      if (dur <= 0 || this.over) { fn(1); done(); return; }
      this.list.push({ t: 0, dur, fn, ease: e, done });
    });
  }
  update(dt: number): void {
    for (const tw of [...this.list]) {
      tw.t = Math.min(tw.dur, tw.t + dt);
      tw.fn(tw.ease(tw.t / tw.dur));
      if (tw.t >= tw.dur) { this.list.splice(this.list.indexOf(tw), 1); tw.done(); }
    }
  }
  /** Its owner is taken off the board: all of it ends now, and so does whatever is asked for later. Nobody is left waiting for frames that will not come. */
  finish(): void { this.over = true; this.update(Infinity); }
  get busy() { return this.list.length > 0; }
}
