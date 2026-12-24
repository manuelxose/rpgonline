"""Hair and beards of the people of Saradyn: locks (cards) that grow from the skin, bend with their own weight and lie on the head."""
import numpy as np
from folk_mesh import Piece, IX, BONES, unit, smooth, nearest

HAIR = dict(acolyte=((.02, .012, .008), (.125, .072, .04)), a=((.19, .165, .138), (.62, .55, .46)), b=((.1, .04, .018), (.36, .17, .075)), c=((.012, .01, .009), (.09, .08, .075)))  # shadow and light of each head


def crown(head):  # centre of the skull, from which a hair knows its azimuth
    c = head.co; top = c[:, 2].max(); up = c[c[:, 2] > top - .1]; return np.array([0, (up[:, 1].min() + up[:, 1].max()) / 2, top - .105]), top


def roots(head, density, line, seed, beard=False):
    """Points on the skin, spread like darts, where `line(azimuth 0..180 from the front, metres below the crown)` lets hair grow."""
    rng = np.random.default_rng(seed); c0, top = crown(head); T = np.array([t for f in head.F for t in ([(f[0], f[1], f[2]), (f[0], f[2], f[3])] if len(f) == 4 else [f])]); A, B, C = head.co[T[:, 0]], head.co[T[:, 1]], head.co[T[:, 2]]
    n = np.cross(B - A, C - A); ar = np.linalg.norm(n, axis=1) / 2; m = (A + B + C) / 3; az = np.degrees(np.arctan2(np.abs(m[:, 0]), -(m[:, 1] - c0[1]))); ok = np.array([line(a, top - z, x, y) for a, z, x, y in zip(az, m[:, 2], m[:, 0], m[:, 1])], float); out = (n * (m - c0)).sum(1) > 0; w = ar * ok * out; N = head.normals
    pick = rng.choice(len(T), density * 14, p=w / w.sum()); u, v = rng.random((2, len(pick))); fl = u + v > 1; u[fl], v[fl] = 1 - u[fl], 1 - v[fl]; P = A[pick] + (B[pick] - A[pick]) * u[:, None] + (C[pick] - A[pick]) * v[:, None]; V = N[T[pick, 0]] * (1 - u - v)[:, None] + N[T[pick, 1]] * u[:, None] + N[T[pick, 2]] * v[:, None]
    r = .85 * np.sqrt(w.sum() / density); keep = []
    for i in range(len(P)):
        if not keep or ((P[keep] - P[i]) ** 2).sum(1).min() > r * r: keep.append(i)
    keep = keep[:density]; return P[keep], V[keep] / np.linalg.norm(V[keep], axis=1, keepdims=True), c0


def locks(name, head, P, N, flow, length, width, segs=4, gravity=.5, lift=.35, curl=.0, wild=.25, off=.004, seed=2, strips=6, wide=None, down=(0, 0, -1), aim=None):
    """One card per root. flow(p, n) → the way it is combed; length and width in metres, numbers or f(p). aim: where combed hair is gathered."""
    rng = np.random.default_rng(seed); co, F, uv, nor, order = [], [], [], [], np.argsort(P[:, 2]); H, HN = head.co, head.normals; L = np.array([length(p) if callable(length) else length for p in P]) * rng.uniform(.8, 1.2, len(P)); Wd = np.array([width(p) if callable(width) else width for p in P]) * rng.uniform(.85, 1.2, len(P)); c0 = crown(head)[0]
    X = P + N * .001; d = np.array([unit(unit(flow(p, n)) * (1 - lift) + n * lift) for p, n in zip(P, N)]); d += rng.normal(0, wild, d.shape); d /= np.linalg.norm(d, axis=1, keepdims=True); rows = [X]; ups = [N]; ph = rng.uniform(0, 6.28, len(P)); side0 = np.cross(d, N)
    for s in range(segs):
        d = d + (np.array(down, float) if aim is None else (aim - X) / np.linalg.norm(aim - X, axis=1, keepdims=True)) * gravity * (.35 + s / segs) * (1 / segs) * 2.2 + side0 * (np.sin(ph + s * 1.9) * curl)[:, None]; d /= np.linalg.norm(d, axis=1, keepdims=True); Y = X + d * (L / segs)[:, None]
        i = nearest(Y, H); near = ((Y - H[i]) * HN[i]).sum(1); push = np.where((near < off * (1 + s * .5)) & (np.linalg.norm(Y - H[i], axis=1) < .05), off * (1 + s * .5) - near, 0); Y = Y + HN[i] * push[:, None]; d = Y - X; d /= np.linalg.norm(d, axis=1, keepdims=True); X = Y; rows.append(X); ups.append(HN[i])
    R = np.stack(rows, 1); U = np.stack(ups, 1); taper = np.interp(np.linspace(0, 1, segs + 1), [0, .3, .75, 1], [.8, 1., .85, .5]) if wide is None else wide
    for k in order:
        b = len(co); T = np.gradient(R[k], axis=0); S = np.cross(T, U[k]); S /= np.linalg.norm(S, axis=1, keepdims=True).clip(1e-9); q = rng.integers(strips); fl = rng.random() < .5; tw = rng.normal(0, .25)
        for s in range(segs + 1):
            ax = S[s] * np.cos(tw * s / segs) + U[k][s] * np.sin(tw * s / segs)
            for e in (-1, 1): co.append(R[k][s] + ax * e * Wd[k] * taper[s] / 2); n = unit(U[k][s] * .55 + unit(R[k][s] - c0) * .45 + S[s] * e * .35); nor.append(n)
        for s in range(segs):
            a = b + s * 2; x0, x1 = ((q + (.04, .96)[fl]) / strips, (q + (.96, .04)[fl]) / strips); v0, v1 = 1 - s / segs, 1 - (s + 1) / segs; q_, u_ = (a, a + 1, a + 3, a + 2), [(x0, v0), (x1, v0), (x1, v1), (x0, v1)]; turned = np.cross(co[a + 1] - co[a], co[a + 2] - co[a]) @ nor[a] < 0; F.append(q_[::-1] if turned else q_); uv += u_[::-1] if turned else u_
    p = Piece(name, co, F, uv, mat='strands', nor=np.array(nor)); p.W[:, IX['Head']] = 1; return p


def strands(path, w=768, h=256, strips=6, seed=5):
    """The painted locks every card shows: grey strands with their own light, alpha beside them. Roots at the top."""
    from PIL import Image, ImageDraw
    rng = np.random.default_rng(seed); S = 3; col = Image.new('L', (w * S, h * S), 110); al = Image.new('L', (w * S, h * S), 0); dc, da = ImageDraw.Draw(col), ImageDraw.Draw(al); cw = w * S / strips
    for q in range(strips):
        for k in range(120):
            t0 = rng.uniform(-1, 1); x0 = (q + .5 + t0 * .36) * cw; end = rng.uniform(.66, .97) * (1 - .2 * abs(t0)); x1 = (q + .5 + t0 * rng.uniform(.05, .36) + rng.normal(0, .02)) * cw; bend = rng.normal(0, .05) * cw; n = 26; pts = [(x0 + (x1 - x0) * t ** 1.3 + bend * np.sin(t * 3.1), t * end * h * S) for t in np.linspace(0, 1, n)]; g = int(np.clip(rng.normal(128, 38), 45, 235))
            for i in range(n - 1): f = i / n; lw = max(1, int(round((5.6 - 2.7 * f) * S / 2))); c = int(g * (.62 + .38 * min(1, f * 2.5))); dc.line([pts[i], pts[i + 1]], fill=c, width=lw); da.line([pts[i], pts[i + 1]], fill=255, width=lw)
    col, al = col.resize((w, h), Image.LANCZOS), al.resize((w, h), Image.LANCZOS); Image.merge('LA', (col, al)).save(path)
