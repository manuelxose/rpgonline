import { placeOf, type BookProgress, type CampaignBook, type Route } from '@aoth/game-core';

/** World map frame: every coordinate of the book (0–1) is drawn on these units. */
export const W = 1500, H = 1000;
export interface Pt { x: number; y: number }

/** The painted road as a smooth line (Catmull–Rom through its waypoints), in map units. */
export function road(book: CampaignBook, r: Route): Pt[] {
  const hub = placeOf(book, book.hub), to = placeOf(book, r.to);
  const raw = [[hub.x, hub.y], ...r.path, [to.x, to.y]].map(([x, y]) => ({ x: x * W, y: y * H }));
  const out: Pt[] = [raw[0]], steps = 12;
  for (let i = 0; i < raw.length - 1; i++) {
    const [a, b, c, d] = [raw[i - 1] ?? raw[i], raw[i], raw[i + 1], raw[i + 2] ?? raw[i + 1]];
    for (let s = 1; s <= steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      const at = (k: 'x' | 'y') => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3);
      out.push({ x: at('x'), y: at('y') });
    }
  }
  return out;
}

const lengths = (pts: Pt[]) => pts.reduce<number[]>((l, p, i) => [...l, i ? l[i - 1] + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0], []);
export const length = (pts: Pt[]) => lengths(pts).at(-1)!;

/** Point at a fraction of the road, measured along it. */
export function along(pts: Pt[], t: number): Pt {
  const l = lengths(pts), want = Math.min(1, Math.max(0, t)) * l.at(-1)!;
  const i = l.findIndex((x) => x >= want);
  if (i <= 0) return pts[0];
  const k = (want - l[i - 1]) / (l[i] - l[i - 1] || 1);
  return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k };
}

/** Part of the road already walked, as an SVG path. */
export function path(pts: Pt[], upTo = 1): string {
  const end = length(pts) * upTo, l = lengths(pts);
  const part = upTo >= 1 ? pts : [...pts.filter((_, i) => l[i] < end), along(pts, upTo)];
  return part.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
}

/** How far along its road the party is: 0 at the hub, 1 at the entrance of the mission. */
export const progress = (p: BookProgress): number =>
  p.phase === 'travel' ? (p.stop + 1) / (p.stops.length + 1) : p.phase === 'mission' ? 1 : 0;

/** Days on foot, from the length of the road: a rough figure for the route card. */
export const days = (pts: Pt[]) => Math.max(1, Math.round(length(pts) / 330));
