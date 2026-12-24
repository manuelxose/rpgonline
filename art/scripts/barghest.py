"""The barghest of the den, from sculpt to browser GLB. Only the retopology needs Blender.

    python -B art/scripts/barghest.py sculpt  <work>             # surface of the muscles → <work>/hi.npz
    pnpm blender art/scripts/beast_retopo.py -- <work>/hi.npz <work>/low.npz 12500 .07
    python -B art/scripts/barghest.py build   <work> [out.glb] [--size 2048] [--captain] [--still]
    pnpm blender art/scripts/beast_blend.py -- <glb> art/blender/caravana/barghest.blend   # editable copy

Design: a wolf's skeleton under a hyena's shoulders, matted black mane, mangy scarred flanks, small swept horns, ember-dull eyes.
"""
import os, sys, subprocess, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import barghest_body as B
from beast_sdf import V, unit, surface, euler
from beast_paint import raster, dilate, noise, fbm, strands, locks, surface_gradient, tangent_map, encode, write_glb

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
STRIP = .07
at = {b: i for i, b in enumerate(B.BONES)}
rgb = lambda h: (np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255)
mix = lambda a, b, t: a + (b - a) * np.asarray(t)[..., None]
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
to_head = lambda P: (P - B.H0) @ B.RH                     # x, up, forward in the frame of the skull
to_jaw = lambda P: (to_head(P) - B.JH) @ B.RJ + B.JH


# ---------------------------------------------------------------- the lie of the coat
FLOW = dict(Pelvis=(0, -.45, -1), Spine=(0, -.4, -1), Loin=(0, -.45, -1), Chest=(0, -.6, -.9), Neck=(0, -.62, -.9), Nape=(0, -.5, -1), Head=(0, -.05, -1), Jaw=(0, .0, -1), Tail0=(0, -.6, -.9), Tail1=(0, -1, -.6), Tail2=(0, -1, -.25), Tail3=(0, -1, -.2), Tail4=(0, -1, -.3),
            Scapula=(0, -.9, -.6), Arm=(0, -1, -.35), Forearm=(0, -1, -.12), Hand=(0, -1, .1), Paw=(0, -.5, 1), Thigh=(0, -1, -.5), Shin=(0, -.8, -.75), Foot=(0, -1, .1), Toes=(0, -.5, 1), Ear=(.5, .5, -1))
def flow(P, N, W):
    base = np.zeros((len(B.BONES), 3), np.float32)
    for b, i in at.items():
        f = FLOW.get(b, FLOW.get(b[:-1])); base[i] = 0 if f is None else unit(V(*f) * [(-1 if b.endswith('R') else 1), 1, 1])
    f = W @ base; f[:, 0] += .25 * N[:, 0] * W[:, [at['Neck'], at['Nape'], at['Head']]].sum(1)
    f = f - N * (f * N).sum(1, keepdims=True); return unit(f + 1e-5)


# ---------------------------------------------------------------- hard parts: tubes that share a patch of the strip
PATCH = dict(claw=(0, .11), tooth=(.12, .22), horn=(.23, .40), eye=(.41, .48), gum=(.49, .60), iron=(.61, .99))
def patch(name, u, v):
    a, b = PATCH[name]; m = .006; return np.stack([a + m + (b - a - 2 * m) * u, 1 - STRIP + .008 + (STRIP - .014) * v], -1)


def tube(name, bone, pts, rad, sides=6, tip=True, flat=1., side=None):
    """Swept skin along a path; v runs from root to tip."""
    pts, rad = np.array(pts, np.float32), np.array(rad, np.float32); n = len(pts); tan = unit(np.gradient(pts, axis=0)); e = unit(np.cross(tan[0], V(0, 1, .01) if side is None else side)); P, N, U = [], [], []
    for i in range(n):
        e = unit(e - tan[i] * (e @ tan[i])); g = np.cross(tan[i], e)
        for k in range(sides + 1):
            a = 2 * np.pi * k / sides; d = e * np.cos(a) * flat + g * np.sin(a); P.append(pts[i] + d * rad[i]); N.append(unit(e * np.cos(a) / flat + g * np.sin(a))); U.append(patch(name, k / sides, i / (n - 1)))
    T = [t for i in range(n - 1) for k in range(sides) for a, b in ((i * (sides + 1) + k, (i + 1) * (sides + 1) + k),) for t in ((a, a + 1, b), (a + 1, b + 1, b))]
    if not tip: c = len(P); P.append(pts[-1] + tan[-1] * rad[-1] * .2); N.append(tan[-1]); U.append(patch(name, .5, 1)); T += [(c, (n - 1) * (sides + 1) + k, (n - 1) * (sides + 1) + k + 1) for k in range(sides)]
    P, T = np.array(P), np.array(T); a = P[T]; f = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); keep = np.linalg.norm(f, axis=1) > 1e-10; T = T[keep]
    if (f[keep] * np.array(N)[T[:, 0]]).sum() < 0: T = T[:, ::-1]
    return dict(P=P, N=np.array(N), UV=np.array(U), T=T, bone=bone)


def curve(a, b, c, n):  # quadratic
    t = np.linspace(0, 1, n)[:, None]; return (1 - t) ** 2 * V(*a) + 2 * t * (1 - t) * V(*b) + t * t * V(*c)


def hard(s, captain):
    out = []; h, j = B.head, B.jaw
    for bone, (p, d, big) in s.claws:
        for k in (1, -1):
            q, e = p * [k, 1, 1], d * [k, 1, 1]; a = q - e * .010; b = q + e * .024 * big + V(0, .014, 0) * big; c = q + e * .043 * big + V(0, -.0135, 0) * big
            out.append(tube('claw', bone if k > 0 else bone[:-1] + 'R', curve(a, b, c, 4), np.array([.0098, .0094, .0062, .0004]) * big, 5, flat=.72, side=V(0, 1, 0)))
    for k in (1, -1):
        # canines, incisors, and the row that shears
        out.append(tube('tooth', 'Head', curve(h(k * .0250, -.014, .222), h(k * .0285, -.050, .236), h(k * .0250, -.078, .222), 4), (.0082, .0070, .0044, .0003), 5))
        out.append(tube('tooth', 'Jaw', curve(j(k * .0190, -.062, .204), j(k * .0235, -.034, .216), j(k * .0225, -.008, .203), 4), (.0074, .0062, .0040, .0003), 5))
        for i in range(3): out.append(tube('tooth', 'Head', [h(k * (.0040 + i * .0064), -.022, .243 - i * i * .003), h(k * (.0040 + i * .0066), -.040 - i * .002, .247 - i * i * .003)], (.0036, .0008), 4))
        for i in range(2): out.append(tube('tooth', 'Jaw', [j(k * (.0036 + i * .0068), -.060, .221 - i * .003), j(k * (.0036 + i * .007), -.044, .224 - i * .003)], (.0033, .0007), 4))
        for i, (f, L) in enumerate(((.196, .011), (.174, .014), (.148, .019), (.120, .015), (.095, .011))):
            out.append(tube('tooth', 'Head', [h(k * (.0335 + i * .0028), -.036, f), h(k * (.0330 + i * .0028), -.038 - L, f)], (.0082, .001), 4, flat=.5, side=V(0, 0, 1)))
            out.append(tube('tooth', 'Jaw', [j(k * (.0215 + i * .0045), -.052, f - .008), j(k * (.0220 + i * .0045), -.047 + L * .8, f - .008)], (.0078, .001), 4, flat=.5, side=V(0, 0, 1)))
        # horns swept back over the ears
        root, mid, end, tip = h(k * .034, .068, .052), h(k * .052, .165, .055), h(k * .082, .172, -.070), True; r = np.array([.0185, .0172, .0145, .0105, .0058, .0007])
        if captain: r = r * 1.3; mid, end = h(k * .064, .200, .060), h(k * .112, .205, -.110)
        pts = curve(root, mid, end, 6)
        if captain and k < 0: pts, r, tip = pts[:4], r[:4] * [1, 1, 1, .9], False       # broken in some old fight
        out.append(tube('horn', 'Head', pts, r[:len(pts)], 7, tip))
        out += [eye(k), lid(k, True), lid(k, False)]
    if captain:  # an iron shackle nobody took off
        c, r = V(-.118, .135, .245), .045; ring = [c + V(np.cos(a) * r, .004 * np.sin(a), np.sin(a) * r) for a in np.linspace(0, 2 * np.pi, 13)]
        out.append(tube('iron', 'HandR', ring, [.010] * 13, 5, flat=1.5, side=V(0, 0, 1)))
        for i in range(3):
            o = c + V(-.052 - .002 * i, -.018 - .030 * i, .012 + .004 * i); e, g = (V(1, 0, .2), V(0, 1, 0)) if i % 2 else (V(0, 0, 1), V(0, 1, 0))
            out.append(tube('iron', 'HandR', [o + e * np.cos(a) * .011 + g * np.sin(a) * .019 for a in np.linspace(0, 2 * np.pi, 9)], [.0042] * 9, 4))
    return out


def eye(k, r=.0135):
    """A ball in the socket; the patch holds the iris in the middle, looking ahead and outward."""
    c = V(*B.head(k * .0465, .0285, .1085)); ax = B.RH @ unit(V(k * .52, .02, .85)); e = unit(np.cross(V(0, 1, 0), ax)); g = np.cross(ax, e); P, N, U = [], [], []
    for i in range(5):
        for m in range(9):
            t, a = i / 4 * 1.75, 2 * np.pi * m / 8; d = ax * np.cos(t) + (e * np.cos(a) + g * np.sin(a)) * np.sin(t); P.append(c + d * r); N.append(d); q = i / 4 / 2 * .96; U.append(patch('eye', .5 + q * np.cos(a), .5 + q * np.sin(a)))
    T = np.array([t for i in range(4) for m in range(8) for a in (i * 9 + m,) for t in ((a, a + 9, a + 1), (a + 1, a + 9, a + 10))]); P = np.array(P); a = P[T]; f = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); T = T[np.linalg.norm(f, axis=1) > 1e-10]; f = f[np.linalg.norm(f, axis=1) > 1e-10]
    if (f * np.array(N)[T[:, 0]]).sum() < 0: T = T[:, ::-1]
    return dict(P=P, N=np.array(N), UV=np.array(U), T=T, bone='Head')


def lid(k, upper, r=.0153):
    """Heavy lids over the ball; the upper one slants down to the muzzle, which is where the scowl comes from."""
    c = V(*B.head(k * .0465, .0285, .1085)); ax = B.RH @ unit(V(k * .52, .02, .85)); n = B.RH @ V(-k * .55, 1, .1) if upper else B.RH @ V(k * .1, -1, 0); n = unit(n - ax * (n @ ax)); h = np.cross(n, ax); P, N, U = [], [], []
    for f in np.radians((14, 50, 100) if upper else (30, 62, 100)):
        for q in np.radians(np.linspace(-84, 84, 7)): d = (ax * np.cos(f) + n * np.sin(f)) * np.cos(q) + h * np.sin(q); P.append(c + d * r); N.append(d); U.append(patch('claw', .5, .06))
    P, N = np.array(P), np.array(N); T = np.array([t for i in range(2) for m in range(6) for a in (i * 7 + m,) for t in ((a, a + 7, a + 1), (a + 1, a + 7, a + 8))]); a = P[T]
    if (np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]) * N[T[:, 0]]).sum() < 0: T = T[:, ::-1]
    return dict(P=P, N=N, UV=np.array(U), T=T, bone='Head')


# ---------------------------------------------------------------- the mane: cards of matted locks
def cards(s, P, N, F, W, captain, budget=1000):
    """Strips of fur rooted on the surface. P, N, F, W: the high mesh (points, normals, lie of the coat, skin weights)."""
    rng = np.random.default_rng(7); b = lambda *n: W[:, [at[x] for x in n]].sum(1); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; q = to_head(P); up = N[:, 1]
    top = step(.05, .7, up); neck = b('Neck', 'Nape'); back = b('Chest', 'Loin', 'Spine', 'Pelvis') * step(.085, .02, x) * step(.55, .85, up)
    behind = step(.05, -.03, q[:, 2])                                                       # behind the cheeks
    zones = [  # density, length, width, lift, droop, dark row?
        (np.maximum(neck * top, b('Chest') * step(.12, .22, z) * step(.1, .5, up)) * step(.70, .75, y), .150, .050, .42, .30, 1, 250),
        (neck * (1 - top) * step(.60, .66, y), .125, .050, .24, .30, 1, 170),
        (step(.62, .56, y) * step(.24, .34, z) * step(-.1, .5, N[:, 2] - .3 * up) * b('Neck', 'Chest', 'Nape'), .115, .045, .20, .22, 0, 90),
        (back * step(.2, .1, z), .095, .040, .40, .35, 1, 110),
        (b('Head') * behind * step(.03, .055, x) * step(-.12, -.06, q[:, 1]) * step(.075, .05, q[:, 1]), .095, .038, .34, .2, 1, 70),
        (b('ArmL', 'ArmR', 'ForearmL', 'ForearmR') * step(-.2, -.7, N[:, 2]) * step(.27, .33, y) * step(.52, .46, y), .085, .034, .30, .3, 0, 56),
        (step(-.55, -.85, up) * b('Chest', 'Loin', 'Spine') * step(.25, .1, z), .075, .036, .22, .3, 0, 60),
        (b('Pelvis', 'ThighL', 'ThighR') * step(-.25, -.75, N[:, 2]) * step(.36, .42, y) * step(.03, .05, x), .095, .038, .26, .25, 0, 70),
        (b('Tail0', 'Tail1', 'Tail2', 'Tail3', 'Tail4'), .135, .040, .30, .12, 1, 150),
        (b('ShinL', 'ShinR', 'FootL', 'FootR') * step(-.3, -.8, N[:, 2]) * step(.15, .2, y) * step(.4, .3, y), .050, .024, .25, .3, 0, 24),
    ]
    out = dict(P=[], N=[], UV=[], T=[], root=[], tip=[])
    for dens, L, w, lift, droop, dark, count in zones:
        d = np.clip(dens, 0, 1) ** 1.5; count = int(count * budget / 1000); picks = []; near = (L * .22 if dark else L * .3)
        for i in rng.choice(len(P), min(len(P), 40000), p=d / d.sum()):
            if all(((P[i] - P[j]) ** 2).sum() > near ** 2 for j in picks): picks.append(i)
            if len(picks) >= count: break
        for i in picks:
            l, wd = L * rng.uniform(.75, 1.25) * (1.15 if captain and dark else 1), w * rng.uniform(.8, 1.2); n, f = N[i], unit(F[i] + rng.normal(0, .13, 3)); f = unit(f - n * (f @ n)); d = unit(f * np.cos(lift) + n * np.sin(lift) * rng.uniform(.6, 1.25)); p = P[i] - n * .010; row = [p]; cur = rng.normal(0, .22)
            for k in range(3):
                d = unit(d + V(0, -droop, 0) * (k + .5) / 3 * .7 + np.cross(n, f) * cur + f * .12); p = p + d * l / 3; row.append(p)
            row = np.array(row); gap = s(row); row[1:] += n * np.maximum(np.array([.006, .010, .014]) - gap[1:], 0)[:, None]
            side = unit(np.cross(d, n)) * wd / 2; v0 = len(out['P']); cell = rng.integers(4); flip = rng.random() < .5
            for k in range(4):
                g = 1.0 if k < 3 else .8
                for m in (-1, 1): out['P'].append(row[k] + side * m * g); out['N'].append(unit(n + V(0, .25, 0) + side / wd * m * .5)); u = (m * (-1 if flip else 1) + 1) / 2; out['UV'].append(((cell + .02 + .96 * u) / 4, (0 if dark else .5) + .5 * (.985 - .97 * k / 3))); out['root'].append(i); out['tip'].append(k / 3)
            tri = [(v0 + 2 * k, v0 + 2 * k + 1, v0 + 2 * k + 2) for k in range(3)] + [(v0 + 2 * k + 1, v0 + 2 * k + 3, v0 + 2 * k + 2) for k in range(3)]; a = np.array(out['P'][v0:v0 + 3])
            if np.cross(a[1] - a[0], a[2] - a[0]) @ (n * np.cos(lift) - f * np.sin(lift) + V(0, .001, 0)) < 0: tri = [t[::-1] for t in tri]
            out['T'] += tri
    return {k: np.array(v) for k, v in out.items()}


def fur_atlas(captain, size=512):
    """Four locks of dark mane over four of paler underfur, each a bundle of pointed tufts; alpha cut out."""
    S = size * 2; c = np.zeros((S, S, 3), np.float32); A = np.zeros((S, S), np.float32); rng = np.random.default_rng(3); w, h = S // 4, S // 2
    for r in range(2):
        for k in range(4):
            v, u = np.mgrid[0:h, 0:w]; v = 1 - v / h; u = u / w * 2 - 1; C = np.zeros((h, w, 3), np.float32); al = np.zeros((h, w), np.float32); m = 7; order = rng.permutation(m)   # v: 0 root, 1 tip
            for o in order:
                c0 = (o + .5) / m * 1.5 - .75; L = rng.uniform(.68, .98) * (1 - .22 * abs(c0)); sway = rng.normal(0, .34) - c0 * .45; hw = rng.uniform(.21, .32); t = v / L; x = (u - (c0 + sway * t * t + .07 * np.sin(t * 5 + o))) / np.maximum(hw * np.clip(1 - t, 0, 1) ** .95, 1e-3); on = (np.abs(x) < 1) & (t < 1)
                q = np.stack([x * 5.5 + o * 7, t * 2.2, np.full_like(t, o + 10 * k + 50 * r)], -1).reshape(-1, 3); hair = (.6 * noise(q) + .4 * noise(q * [2.3, 1.4, 1], 5)).reshape(h, w); tone = rng.uniform(.75, 1.2)
                lit = (.30 + .75 * hair) * tone * (1 - .55 * np.abs(x) ** 3) * (.55 + .6 * np.clip(t, 0, 1))
                lo, hi = (('#080607', '#40383a') if r == 0 else ('#14100f', '#665747')) if not captain else (('#2a2624', '#a3988a') if r == 0 else ('#241e1b', '#8f806e'))
                col = mix(rgb(lo), rgb(hi), np.clip(lit, 0, 1) ** 1.25); C[on] = col[on]; al[on] = 1
            y0 = S - (r + 1) * h; y0 = (h if r == 1 else 0); c[y0:y0 + h, k * w:(k + 1) * w] = C; A[y0:y0 + h, k * w:(k + 1) * w] = al
    c = dilate(c, A > 0, 10); d = lambda a: a.reshape(size, 2, size, 2, -1).mean((1, 3)); return d(c), d(A)[..., 0]


# ---------------------------------------------------------------- the hide
SCARS = [  # across the ribs, the shoulder, the haunch, the muzzle and one eye
    [(.150, .66, .10), (.150, .58, .02), (.13, .49, -.02)], [(.150, .665, .06), (.150, .59, -.025), (.13, .51, -.06)], [(.150, .65, .02), (.146, .60, -.06), (.13, .53, -.10)],
    [(-.165, .64, .30), (-.18, .56, .27), (-.18, .47, .26)], [(-.16, .60, -.30), (-.165, .52, -.36), (-.15, .45, -.38)], [(.16, .57, -.28), (.165, .50, -.30)],
]
CAPTAIN = [[(-.150, .70, .08), (-.155, .60, .12), (-.14, .48, .14)], [(-.150, .69, .03), (-.155, .59, .06), (-.14, .47, .08)], [(-.145, .68, -.02), (-.15, .58, .0), (-.13, .48, .02)], [(.17, .66, .30), (.185, .55, .33), (.18, .44, .24)], [(.14, .67, -.25), (.165, .56, -.40)]]
HEAD_SCARS = [[(.030, .070, .125), (.056, .030, .125), (.056, -.02, .10)], [(-.010, .045, .15), (-.036, .015, .185), (-.044, -.02, .20)]]


def near_path(P, pts):
    """Distance to a polyline and share along it."""
    pts = np.array(pts, np.float32); d = np.full(len(P), 9, np.float32); s = np.zeros(len(P), np.float32); n = len(pts) - 1
    for i in range(n):
        a, e = pts[i], pts[i + 1] - pts[i]; t = np.clip((P - a) @ e / (e @ e), 0, 1); q = np.linalg.norm(P - a - t[:, None] * e, axis=1); m = q < d; d[m] = q[m]; s[m] = (i + t[m]) / n
    return d, s


def paint(s, low, size, captain):
    P0, T, UV = low['P'], low['T'], low['UV']; P0 = s.settle(P0); N0 = s.normal(P0, .004); W0 = s.weights(P0, B.BONES); F0 = flow(P0, N0, W0)
    tri, bar = raster(UV, size); on = tri >= 0; t, b = tri[on], bar[on]; lerp = lambda a: np.einsum('nk,nkj->nj', b, a[T[t]]); print('texels', len(t), flush=True)
    P, low_n = lerp(P0), unit(lerp(N0)); W = lerp(W0); g = lambda *n: W[:, [at[x] for x in n]].sum(1)
    # shape under the coat, at half resolution
    hs = size // 2; ht, hb = raster(UV, hs); ho = ht >= 0; hp = np.einsum('nk,nkj->nj', hb[ho], P0[T[ht[ho]]]).astype(np.float32); hp = s.settle(hp, steps=2); hn = s.normal(hp, .002); hao = s.occlusion(hp, hn); m = np.zeros((hs, hs, 4), np.float32); m[ho] = np.column_stack([hn, hao]); m = dilate(m, ho, 3)
    up = np.repeat(np.repeat(m, 2, 0), 2, 1); up = (up + np.roll(up, 1, 0) + np.roll(up, 1, 1) + np.roll(up, (1, 1), (0, 1))) / 4; N, ao = unit(up[on][:, :3]), up[on][:, 3]; print('shape', flush=True)
    F = unit(lerp(F0)); F = unit(F - N * (F * N).sum(1, keepdims=True)); q, jq = to_head(P), to_jaw(P); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; headish = g('Head', 'Jaw') > .5; isjaw = W[:, at['Jaw']] > W[:, at['Head']]
    legs = g('ForearmL', 'ForearmR', 'HandL', 'HandR', 'PawL', 'PawR', 'ShinL', 'ShinR', 'FootL', 'FootR', 'ToesL', 'ToesR'); feet = g('PawL', 'PawR', 'ToesL', 'ToesR'); ears = g('EarL', 'EarR')
    # scars and mange lay the skin bare
    warp = (np.stack([noise(P * 28, i) for i in (1, 2, 3)], 1) - .5) * .014; bare = np.zeros(len(P), np.float32); groove = np.zeros_like(bare)
    paths = [(np.array(c, np.float32), .0052) for c in SCARS + (CAPTAIN if captain else [])] + [(np.array([B.head(*v) for v in c]), .0036) for c in HEAD_SCARS]
    for c, wd in paths:
        d, sh = near_path(P + warp, c); wd = wd * (1.35 if captain else 1) * (.35 + .65 * np.sin(np.pi * np.clip(sh, .02, .98)) ** .7); bare = np.maximum(bare, step(wd * 3.0, wd * 1.2, d)); groove = np.maximum(groove, step(wd * 1.3, wd * .3, d))
    mange = sum(step(r, r * .55, np.linalg.norm((P - V(*c)) * [1, 1, .8], axis=1) + (fbm(P * 40, 2, 9) - .5) * .05) for c, r in (((.13, .53, -.36), .055), ((-.13, .60, -.05), .060), ((.125, .42, .17), .040), ((-.125, .42, .17), .036), ((-.12, .24, -.47), .035)))
    bare = np.clip(np.maximum(bare, mange * .85), 0, 1); muzzle = np.where(isjaw, step(.03, .12, jq[:, 2]), step(.09, .17, q[:, 2])) * (g('Head', 'Jaw')); 
    # the coat: seeds spread by texel area, short on face and feet, long on trunk
    rng = np.random.default_rng(11); pick = rng.choice(len(P), min(len(P), 160000), replace=False); L = np.full(len(P), .080, np.float32); L = L + (.042 - L) * np.clip(legs * 1.2, 0, 1); L = L + (.034 - L) * np.clip(g('Head', 'Jaw') * 1.1, 0, 1); L = L + (.014 - L) * step(.2, .9, muzzle); L = L + (.018 - L) * np.clip(feet + ears, 0, 1); L = L + (.11 - L) * np.clip(g('Neck', 'Nape'), 0, 1) * .7
    cell = np.floor(P[pick] / (L[pick] * .35)[:, None]).astype(np.int64); lev = np.round(np.log2(L[pick]) * 2).astype(np.int64); _, first = np.unique(np.column_stack([cell, lev]), axis=0, return_index=True); sd = pick[first]; print('locks', len(sd), flush=True)
    fs = unit(F[sd] + rng.normal(0, .16, (len(sd), 3))); fs = unit(fs - N[sd] * (fs * N[sd]).sum(1, keepdims=True)); H, tone, across, along = locks(P, N, P[sd], N[sd], fs, L[sd] * rng.uniform(.8, 1.25, len(sd)), L[sd] * rng.uniform(.13, .20, len(sd)), 5); print('coat', flush=True)
    hair = strands(P, F, .030, 330., 1) * .55 + strands(P, F, .018, 620., 2) * .45; fine = strands(P, F, .008, 700., 4)
    fur = np.clip(1 - bare, 0, 1) * (1 - step(.75, 1, muzzle) * .3); patchy = fbm(P * 9, 3, 21); skin = fbm(P * 130, 3, 8)
    # colour
    dors = step(.0, .75, N[:, 1]) * (1 - legs) + g('Neck', 'Nape') * .55; belly = step(-.25, -.8, N[:, 1]) * (1 - legs); root = mix(rgb('#0f0c0d'), rgb('#1d1816'), patchy); tips = mix(mix(rgb('#4e443d'), rgb('#2f2a2a'), np.clip(dors, 0, 1)), rgb('#6c5c4e'), np.clip(belly * .8 + step(.5, .2, y) * step(.2, .32, z) * .5, 0, 1)); tips = mix(tips, rgb('#352d2a'), np.clip(legs, 0, 1) * .75); tips = mix(tips, rgb('#2c2627'), feet * .7)
    if captain: tips = mix(tips, rgb('#a89c8a'), np.clip(g('Neck', 'Nape') * 1.1 + step(.5, .9, N[:, 1]) * .5 * (1 - legs), 0, 1) * .85); root = mix(root, rgb('#2b2523'), .5)
    lit = np.clip((.18 + .95 * hair) * (.45 + .75 * H) * (.68 + .55 * tone) * (.80 + .4 * patchy), 0, 1); col = mix(root, tips, lit)
    face = np.clip(g('Head', 'Jaw') * 1.2, 0, 1); short = mix(mix(rgb('#161213'), rgb('#5a4c42'), np.clip(fine * .9 + .15 * H - .1, 0, 1)), rgb('#1d1819'), np.clip(step(.022, .05, q[:, 1]) * .55 * (1 - isjaw) + step(.03, .012, x) * step(.10, .2, q[:, 2]) * .35 * (1 - isjaw), 0, 1)); col = mix(col, short, face * step(-.02, .10, q[:, 2]) * .85)
    hide = mix(rgb('#3a2c2a'), rgb('#6e5049'), skin * .7 + .3 * patchy); col = mix(col, hide, bare); col = mix(col, mix(rgb('#8f5d50'), rgb('#5b2a26'), groove), np.clip(groove * 1.6, 0, 1) * step(.2, .6, bare + groove))
    col = mix(col, mix(rgb('#2a1f1e'), rgb('#5b4340'), skin), step(.55, .95, ears) * step(.0, .5, N[:, 2] * 1.0) * .8)
    # nose, lips, gums, tongue, eye rims
    rough = .86 - .10 * hair; wet = np.zeros(len(P), np.float32); nose = headish & ~isjaw & (np.linalg.norm((q - V(0, .0165, .268)) / [.0255, .0195, .0225], axis=1) < 1); col[nose] = mix(rgb('#0c0a0b'), rgb('#2b2425'), noise(P * 900) * .8)[nose]; wet[nose] = .7
    un, jn = (N @ B.RH)[:, 1], (N @ B.RH @ B.RJ)[:, 1]
    palate = headish & ~isjaw & (q[:, 2] > .035) & (un < -.3) & (q[:, 1] < -.004) & (x < np.interp(q[:, 2], [.05, .16, .24], [.043, .031, .016])); floor = isjaw & (jq[:, 2] > .02) & (jn > .35) & (jq[:, 1] > -.072) & (x < np.interp(jq[:, 2], [.03, .2], [.046, .0175])); inner = headish & ((q[:, 2] < .085) & (q[:, 2] > .0) & (q[:, 1] < -.02) & (x < .046) & (q[:, 1] > -.09) & (np.abs(N[:, 0]) < .8) & (N @ B.RH)[:, 2].__gt__(.1))
    mouth = palate | floor | inner; tongue = floor & (x < .0185); col[mouth] = mix(rgb('#3a1413'), rgb('#7a3230'), .35 + .5 * noise(P * 160))[mouth]; col[tongue] = mix(rgb('#6b2b2b'), rgb('#9a4a46'), noise(P * [500, 500, 160]))[tongue]; ridges = palate & (np.sin(q[:, 2] * 700) > .2); col[ridges] *= .72; wet[mouth] = .9
    lip = headish & ~mouth & ~nose & np.where(isjaw, (jq[:, 1] > -.066) & (jq[:, 2] > .03), (q[:, 1] < np.interp(q[:, 2], [.08, .16, .25], [-.034, -.030, -.014])) & (q[:, 2] > .07)); col[lip] = mix(rgb('#0f0c0d'), rgb('#2a2021'), skin)[lip]; wet[lip] = .55
    drool = headish * step(.17, .23, np.where(isjaw, jq[:, 2] + .02, q[:, 2])) * step(.02, -.03, q[:, 1]) * .55; wet = np.maximum(wet, drool * (.5 + .5 * noise(P * 90)))
    rim = np.linalg.norm(np.column_stack([x, q[:, 1], q[:, 2]]) - V(.0480, .0285, .112), axis=1); near = headish & (rim < .027); col[near] = mix(rgb('#0b0808'), col[near], step(.0165, .027, rim[near]))
    pads = (feet > .5) & (N[:, 1] < -.55); col[pads] = mix(rgb('#1a1516'), rgb('#3a302f'), skin)[pads]
    mud = step(.16, .0, y) * step(.35, .7, fbm(P * 22, 3, 31)); col = mix(col, rgb('#3c3024'), mud * .5)
    height = H * fur * L * .115 * (1 - .75 * face * step(-.02, .10, q[:, 2])) + (hair - .5) * .0011 * fur * (1 - .5 * face) + (fine - .5) * .0007 * face + bare * (skin - .5) * .0016 - groove * .0022 + step(.2, .7, bare) * (1 - groove) * .0006; height[mouth | nose] = (noise(P * 700) * .0006)[mouth | nose]; height[ridges] += .0012
    cave = np.clip(.42 + .58 * (.25 + .75 * H) * (.7 + .6 * hair), 0, 1); occ = ao ** 1.2 * np.where(fur > .5, cave * .55 + .45, 1); col = np.clip(col * (.45 + .55 * ao[:, None] ** 1.1), 0, 1); rough = np.clip(np.where(bare > .4, .66, rough) * (1 - wet) + .22 * wet + .04 * mud, .08, 1)
    hm = np.zeros((size, size), np.float32); hm[on] = height; G, pu, pv = surface_gradient(hm, tri, UV, P0[T]); G = G[on]; k = np.linalg.norm(G, axis=1, keepdims=True); G *= np.minimum(1, 1.5 / np.maximum(k, 1e-6)); Nd = unit(N - (G - N * (G * N).sum(1, keepdims=True)))
    C, M, X = np.zeros((size, size, 3), np.float32), np.zeros((size, size, 3), np.float32), np.zeros((size, size, 3), np.float32); C[on] = col; M[on] = np.column_stack([occ, rough, np.zeros(len(P))]); X[on] = tangent_map(Nd, low_n, pu, pv, t)
    C, M, X = dilate(C, on), dilate(M, on), dilate(X, on); return C, M, X, P0, N0, W0


def strip(C, M, X, size, captain):
    """The shared patches: claws, teeth, horns, eyes, irons."""
    y0 = int((1 - STRIP) * size) + 1; v, u = np.mgrid[y0:size, 0:size]; U, Vv = u / size, (v / size - (1 - STRIP) - .008) / (STRIP - .014); out = np.zeros((*U.shape, 3), np.float32); mr = np.zeros_like(out); mr[..., 0] = 1; mr[..., 1] = .5; nm = np.zeros_like(out) + [.5, .5, 1]
    nz = lambda a, b, sd=0: noise(np.stack([U * a, Vv * b, U * 0 + sd], -1).reshape(-1, 3), sd).reshape(U.shape)
    for name, (a, b) in PATCH.items():
        m = (U >= a - .004) & (U <= b + .004); t = np.clip(Vv, 0, 1); f = np.clip((U - a) / (b - a), 0, 1)
        if name == 'claw': c = mix(mix(rgb('#1a1413'), rgb('#4a3b33'), t), rgb('#8d7a66'), step(.75, 1, t) * .6) * (.7 + .5 * nz(900, 3))[..., None]; r = .42
        if name == 'tooth': c = mix(mix(rgb('#5a3b22'), rgb('#b49a6c'), step(0, .35, t)), rgb('#d9cca8'), step(.3, .9, t)) * (.8 + .3 * nz(500, 4))[..., None]; r = .28
        if name == 'horn': ring = .5 + .5 * np.sin(t * 60 + 3 * nz(60, 6)); c = mix(rgb('#191413'), rgb('#5d4c3f'), .25 * ring + .5 * nz(500, 5) + .25 * t) * (.65 + .35 * ring)[..., None]; r = .55; nm[m] = unit(np.stack([(nz(700, 4, 3) - .5) * .5, -np.cos(t * 60) * .55, np.ones_like(t)], -1))[m] * .5 + .5
        if name == 'eye':
            q = np.hypot(f - .5, t - .5) * 2; c = np.zeros((*U.shape, 3), np.float32) + rgb('#1b0d08'); iris = q < .56; c[iris] = mix(rgb('#4e1f0a'), rgb('#1a0804'), step(.16, .56, q) * .9 + .25 * nz(1400, 90))[iris]; c[np.hypot((f - .5) * 2.6, t - .5) * 2 < .24] = rgb('#050303'); r = .09
        if name == 'gum': c = np.zeros((*U.shape, 3), np.float32) + rgb('#5a2020'); r = .3
        if name == 'iron': c = mix(rgb('#2b2624'), rgb('#6b3f22'), step(.4, .75, nz(160, 14))) * (.7 + .5 * nz(500, 40))[..., None]; r = .6; mr[m, 2] = .7
        out[m] = c[m]; mr[m, 1] = r
    C[y0:], M[y0:], X[y0:] = out, mr, nm


def lift(c, k=1.7):
    """The coat as the board needs it: painted by its natural value, a black beast vanished on the shaded floor of its den. Flesh keeps its depth."""
    c = np.clip(c, 0, 1); hi = c.max(-1, keepdims=True); grey = 1 - step(.42, .62, (hi - c.min(-1, keepdims=True)) / np.maximum(hi, 1e-3)); return c + (c * k / (1 + (k - 1) * c) - c) * grey


def main(cmd, work, *rest):
    captain = '--captain' in rest; tag = '-captain' if captain else ''; size = int(rest[rest.index('--size') + 1]) if '--size' in rest else 2048; s = B.sculpt(captain)
    if cmd == 'sculpt':
        P, Q = surface(s, B.LO, B.HI, .005); W = np.maximum(np.clip((P[:, 2] - .50) / .12, 0, 1) * .75, np.clip((.09 - P[:, 1]) / .03, 0, 1) * .45); np.savez(f'{work}/hi.npz', P=P, Q=Q, W=W, zoom=np.array([.56, 1.35])); print(len(P)); return
    low, hi = np.load(f'{work}/low.npz'), np.load(f'{work}/hi.npz'); keep = f'{work}/paint{tag}.npz'
    if '--keep' in rest and os.path.exists(keep): d = np.load(keep); C, M, X, P0, N0, W0 = (d[k].astype(np.float32) for k in 'CMXPNW')
    else: C, M, X, P0, N0, W0 = paint(s, low, size, captain); np.savez(keep, C=C.astype(np.float16), M=M.astype(np.float16), X=X.astype(np.float16), P=P0, N=N0, W=W0)
    C = lift(C, 1.35 if captain else 1.7); strip(C, M, X, size, captain)
    # body vertices split where islands part
    T, UV = low['T'], low['UV']; key = np.column_stack([T.ravel(), np.round(UV.reshape(-1, 2) * 8192).astype(int)]); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); src = T.ravel()[first]
    parts = [dict(P=P0[src], N=N0[src], UV=UV.reshape(-1, 2)[first], W=W0[src], T=inv.reshape(-1, 3))]
    for h in hard(s, captain): w = np.zeros((len(h['P']), len(B.BONES)), np.float32); w[:, at[h['bone']]] = 1; parts.append(dict(P=h['P'], N=h['N'], UV=h['UV'], W=w, T=h['T']))
    HP = hi['P'].astype(np.float32); HP = HP[np.random.default_rng(1).permutation(len(HP))[:60000]]; HN = s.normal(HP, .004); HW = s.weights(HP, B.BONES); c = cards(s, HP, HN, flow(HP, HN, HW), HW, captain)
    cw = HW[c['root']]; ne = cw[:, [at['Neck'], at['Nape'], at['Head']]].sum(1) * c['tip'] ** 1.5 * .55; ch = cw[:, [at['Chest']]].sum(1) * c['tip'] ** 1.5 * .5 * step(.6, .7, HP[c['root']][:, 1]); cw = cw * (1 - ne - ch)[:, None]; cw[:, at['Mane']] += ne; cw[:, at['Hackle']] += ch
    fur = dict(P=c['P'], N=c['N'], UV=c['UV'], W=cw, T=c['T'], material=1); body = dict(material=0, **{k: np.concatenate([p[k] for p in parts]) for k in ('P', 'N', 'UV', 'W')}); n = np.cumsum([0] + [len(p['P']) for p in parts]); body['T'] = np.concatenate([p['T'] + o for p, o in zip(parts, n)])
    for p in (body, fur):
        J = np.argsort(-p['W'], 1)[:, :4]; w = np.take_along_axis(p['W'], J, 1); w[w < .02] = 0; p['J'], p['W'] = J, w / w.sum(1, keepdims=True)
    print('TRIS body', len(body['T']), 'fur', len(fur['T']), 'verts', len(body['P']) + len(fur['P']))
    half = lambda a, k=2: a.reshape(a.shape[0] // k, k, a.shape[1] // k, k, 3).mean((1, 3)); fc, fa = fur_atlas(captain); fc = lift(fc, 1 if captain else 1.7)   # its old grey mane is pale enough
    images = [encode(C, 80)[0], encode(half(X), 84)[0], encode(half(M), 70)[0], encode(fc, 84, fa)[0]]; print('IMAGES', [len(i) for i in images])
    mats = [dict(name='BarghestHide', pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicRoughnessTexture=dict(index=2), roughnessFactor=1, metallicFactor=1), normalTexture=dict(index=1), occlusionTexture=dict(index=2)),
            dict(name='BarghestFur', alphaMode='MASK', alphaCutoff=.5, doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=3), roughnessFactor=.8, metallicFactor=0))]
    clips = []
    if '--still' not in rest: import barghest_motion; clips = barghest_motion.clips((body['P'], body['J'], body['W']), log=lambda *a: print(*a, flush=True))
    out = next((r for r in rest if r.endswith('.glb')), os.path.join(ROOT, f'apps/web/public/assets/models/characters/barghest{tag}.glb')); write_glb(out, B.JOINTS, [body, fur], images, mats, clips, {n: g[1] for n, g in barghest_motion.GAITS.items()} if clips else {}, 1.15 if captain else 1.)
    if '--raw' not in rest: subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), out], check=True, shell=os.name == 'nt')
    print(out, os.path.getsize(out))


if __name__ == '__main__': main(*sys.argv[1:])
