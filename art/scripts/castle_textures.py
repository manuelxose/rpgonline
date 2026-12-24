"""Tileable PBR materials of the modelled castle (celestial_castle.py): coursed limestone, worn paving, plaster, cliff, slate, oak.

    python -B art/scripts/castle_textures.py [name ...] [--sheet]      the materials
    python -B art/scripts/castle_textures.py --light                 celestial-light.webp from the bake of celestial_castle.py

System Python with numpy and Pillow. Every stone is a height field of its own (outline, worn shoulders, tilt, chips) and takes its
grain from a patch of the photographed-looking rock of textures/ground/rock.webp, turned and shifted per stone, so no two repeat.
Occlusion of the joints is baked in the colour; the normals carry the shape. Writes textures/castle/<name>-{color,normal,roughness}.webp.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'apps/web/public/assets/textures/ground'
OUT = ROOT / 'apps/web/public/assets/textures/castle'


# ------------------------------------------------------------------ toolbox
def noise(n, px, py, seed):
    g = np.random.default_rng(seed).random((py, px)).astype(np.float32)
    def axis(p):
        t = np.arange(n, dtype=np.float32) * p / n
        i = np.floor(t).astype(int); f = t - i
        return i % p, (i + 1) % p, f * f * (3 - 2 * f)
    x0, x1, fx = axis(px); y0, y1, fy = axis(py)
    a, b, c, d = g[y0][:, x0], g[y0][:, x1], g[y1][:, x0], g[y1][:, x1]
    return (a * (1 - fx) + b * fx) * (1 - fy[:, None]) + (c * (1 - fx) + d * fx) * fy[:, None]


def fbm(n, base, octaves, seed, aspect=1):
    out, amp, tot = np.zeros((n, n), np.float32), 1., 0.
    for o in range(octaves):
        p = base * 2 ** o
        out += noise(n, max(1, int(p * aspect)), p, seed + o) * amp; tot += amp; amp *= .5
    return out / tot


def blur(a, r):
    """Tileable gaussian."""
    n0, n1 = a.shape[:2]
    fy, fx = np.fft.fftfreq(n0)[:, None], np.fft.rfftfreq(n1)[None]
    k = np.exp(-2 * (np.pi * r) ** 2 * (fx * fx + fy * fy)).astype(np.float32)
    if a.ndim == 3: return np.stack([blur(a[..., i], r) for i in range(a.shape[2])], -1)
    return np.fft.irfft2(np.fft.rfft2(a) * k, s=a.shape).astype(np.float32)


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def mix(a, b, k): return a + (b - a) * (k[..., None] if np.ndim(k) else k)


def photo(name, size):
    """A ground picture as light and colour detail around 1, with its broad patches taken out."""
    im = Image.open(SRC / f'{name}.webp').convert('RGB').resize((size, size), Image.LANCZOS)
    a = (np.asarray(im, np.float32) / 255) ** 2.2
    lum = a @ np.array([.3, .59, .11], np.float32)
    low = blur(lum, size / 26)
    return np.clip(lum / (low + .02), .25, 2.4), a


def cavity(h, radii=(3, 9, 26), gains=(1.1, 1., .8)):
    """How buried a point is, from its height against its surroundings: 1 open, towards 0 in a joint."""
    k = np.ones_like(h)
    for r, g in zip(radii, gains): k *= np.clip(1 - np.clip(blur(h, r) - h, 0, None) * g, .12, 1)
    return k


def normal(h, px):
    """h in the same unit as px (pixels): slopes are true."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * px
    dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * .5 * px  # rows run down the image, +y up the wall
    v = np.stack([-dx, -dy, np.ones_like(h)], -1)
    return v / np.linalg.norm(v, axis=-1, keepdims=True) * .5 + .5


def save(name, col, h, rough, px, q=88):
    OUT.mkdir(parents=True, exist_ok=True)
    def put(kind, a, mode='RGB', quality=q):
        Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), mode).save(OUT / f'{name}-{kind}.webp', quality=quality, method=6)
    put('color', np.clip(col, 0, 1) ** (1 / 2.2))
    put('normal', normal(h, px))
    put('roughness', np.repeat(rough[..., None], 3, -1), quality=70)
    print(name, 'mean sRGB', (np.clip(col, 0, 1) ** (1 / 2.2)).mean((0, 1)).round(3), flush=True)


class Stones:
    """Stones laid one by one on a tile: each writes its height, id and shoulder where it stands."""
    def __init__(self, n, seed):
        self.n, self.rng = n, np.random.default_rng(seed)
        self.h = np.full((n, n), -1., np.float32); self.s = np.zeros((n, n), np.float32); self.id = np.full((n, n), -1, np.int32)
        self.warp = (fbm(n, 24, 4, seed + 50) - .5) * 26 + (fbm(n, 150, 2, seed + 60) - .5) * 9
        self.count = 0

    def lay(self, x, y, w, h, joint=5., worn=12., round_=9., lift=.35, tilt=.25, pts=None):
        n, r = self.n, self.rng
        pad = 6
        xs, ys = np.arange(int(x) - pad, int(x + w) + pad), np.arange(int(y) - pad, int(y + h) + pad)
        X, Y = np.meshgrid(xs + .5, ys + .5); ix = np.ix_(ys % n, xs % n)
        cx, cy = x + w / 2, y + h / 2
        a = r.normal(0, .012); X2, Y2 = X - cx + (Y - cy) * a, Y - cy - (X - cx) * a
        rr = min(round_ * r.uniform(.6, 1.8), min(w, h) * .4)
        qx, qy = np.abs(X2) - (w - joint) / 2 + rr, np.abs(Y2) - (h - joint) / 2 + rr
        d = -(np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - rr)
        for sx in (-1, 1):  # knocked-off corners
            for sy in (-1, 1):
                if r.random() < .16: d = np.minimum(d, ((w / 2 - X2 * sx) + (h / 2 - Y2 * sy) * r.uniform(.6, 1.6)) * .7 - r.uniform(4, .1 * min(w, h) + 7))
        d = d + self.warp[ix] * .32
        s = np.clip(d / (worn * r.uniform(.7, 1.5)), 0, 1); s = np.sqrt(np.clip(1 - (1 - s) ** 2, 0, 1))
        face = lift * r.uniform(-1, 1) + X2 / w * r.normal(0, tilt) + Y2 / h * r.normal(0, tilt) + .16 * (1 - (2 * X2 / w) ** 2) * (1 - (2 * Y2 / h) ** 2)
        hh = -1 + s * (1.5 + face)
        take = (d > 0) & (hh > self.h[ix])
        self.h[ix] = np.where(take, hh, self.h[ix]); self.s[ix] = np.where(take, s, self.s[ix]); self.id[ix] = np.where(take, self.count, self.id[ix])
        self.count += 1

    def grain(self, detail, scale=1.):
        """The picture seen through each stone: its own turn and place."""
        n, r, m = self.n, self.rng, detail.shape[0]
        k = self.count + 1
        a, ox, oy = r.random(k) * 6.283, r.random(k) * m, r.random(k) * m
        i = self.id; Y, X = np.mgrid[0:n, 0:n].astype(np.float32)
        u = (X * np.cos(a)[i] - Y * np.sin(a)[i]) * scale + ox[i]; v = (X * np.sin(a)[i] + Y * np.cos(a)[i]) * scale + oy[i]
        u0, v0 = np.floor(u).astype(int), np.floor(v).astype(int); fu, fv = u - u0, v - v0
        g = lambda p, q: detail[q % m, p % m]
        return ((g(u0, v0) * (1 - fu) + g(u0 + 1, v0) * fu) * (1 - fv) + (g(u0, v0 + 1) * (1 - fu) + g(u0 + 1, v0 + 1) * fu) * fv).astype(np.float32)

    def per(self, f):
        """One random value per stone, spread over its pixels."""
        return f(self.rng, self.count + 1).astype(np.float32)[self.id]


def palette(st, tones, weights, spread=.13):
    pick = st.rng.choice(len(tones), st.count + 1, p=np.array(weights) / sum(weights))
    c = np.array(tones, np.float32)[pick] ** 2.2 * np.clip(st.rng.normal(1, spread, st.count + 1), .6, 1.5)[:, None].astype(np.float32)
    return c[st.id]


def splits(rng, total, lo, hi):
    out = []
    while sum(out) < total: out.append(rng.uniform(lo, hi))
    k = total / sum(out); return [v * k for v in out]


# ------------------------------------------------------------------ materials
def ashlar(n=2048):
    """Coursed limestone, 4 x 4 cells a tile: courses of 13 to 24 cm of a cell, warm, few accents, lime mortar gone grey."""
    st = Stones(n, 7); r = st.rng; y = 0.
    for ch in splits(r, n, 66, 120):
        x = r.uniform(0, n); first = x
        for w in splits(r, n, ch * .85, ch * 2.7):
            if ch > 96 and w > ch * 1.3 and r.random() < .16:
                k = r.uniform(.42, .58); st.lay(x, y, w, ch * k); st.lay(x, y + ch * k, w, ch * (1 - k))
            else: st.lay(x, y, w, ch)
            x += w
        y += ch
    d, _ = photo('rock', 1024)
    g = st.grain(d, .62); fine = fbm(n, 200, 2, 91); big = fbm(n, 3, 4, 77)
    lo = st.id < 0
    sand = (fbm(n, 90, 3, 12) - .5)
    h = np.where(lo, -.62 + sand * .5 + (fbm(n, 9, 3, 33) - .5) * .7, st.h + (np.minimum(g, 1.25) - 1) * .42 * st.s)
    col = palette(st, [(.60, .53, .43), (.55, .50, .42), (.66, .58, .46), (.50, .47, .42), (.62, .51, .39)], [5, 4, 3, 2, 1.4])
    col = col * np.clip(g, .4, 1.5)[..., None] ** np.array([.52, .55, .6], np.float32) * (.88 + .24 * fine)[..., None]
    col = mix(col, np.array([.36, .32, .27], np.float32) ** 2.2 * (.7 + sand * 1.3)[..., None], lo * 1.)
    col *= (cavity(h * 1.) ** 1.15)[..., None]
    col *= (1 + np.clip(h - blur(h, 5), 0, .5) * .5)[..., None]                       # worn arrises
    streak = smooth(.52, .8, fbm(n, 3, 4, 41, aspect=7)); col *= (1 - .3 * streak)[..., None]
    col = mix(col, col * np.array([.72, .78, .66], np.float32), smooth(.55, .8, big) * .5)
    save('ashlar', col, h, np.clip(.9 - .1 * smooth(.9, 1.3, g) + .05 * lo, 0, 1), 7.5)


def rampart(n=2048):
    """The castle's weather side, 5 x 5 cells: great uneven stones of a cold grey, small ones wedged between them, black where the water runs, green where it stays."""
    st = Stones(n, 23); r = st.rng; y = 0.
    for ch in splits(r, n, 92, 205):
        x = r.uniform(0, n)
        for w in splits(r, n, ch * .8, ch * 2.1):
            j = lambda: r.uniform(-7, 7)
            if ch > 125 and r.random() < .34:
                k = r.uniform(.35, .65); st.lay(x, y + j(), w, ch * k, 6, 13, 7, .5, .45); st.lay(x + j(), y + ch * k, w, ch * (1 - k), 6, 13, 7, .5, .45)
            elif w > ch * 1.5 and r.random() < .3:
                k = r.uniform(.6, .75); st.lay(x, y, w * k, ch, 6, 14, 8, .5, .45); st.lay(x + w * k, y, w * (1 - k), ch * .5, 6, 11, 6, .45, .4); st.lay(x + w * k, y + ch * .5, w * (1 - k), ch * .5, 6, 11, 6, .45, .4)
            else: st.lay(x + j(), y + j(), w, ch, 6, 15, 8, .55, .45)
            x += w
        y += ch
    for _ in range(420): s = r.uniform(16, 38); st.lay(r.uniform(0, n), r.uniform(0, n), s * r.uniform(1, 1.8), s, 4, 8, 6, .1, .3)   # they show in the joints only
    d, _ = photo('rock', 1024); g = .5 * st.grain(d, .42) + .5 * blur(st.grain(d, .42), 3); fine = fbm(n, 190, 2, 81); big = fbm(n, 3, 5, 67); lo = st.id < 0; sand = fbm(n, 90, 3, 52) - .5
    chip = smooth(.62, .8, fbm(n, 34, 4, 72)) * st.s
    h = np.where(lo, -.95 + sand * .6 + (fbm(n, 12, 3, 73) - .5) * .8, st.h + (np.minimum(g, 1.3) - 1) * .75 * st.s - chip * .35)
    col = palette(st, [(.46, .465, .47), (.42, .43, .445), (.50, .495, .48), (.44, .44, .43), (.38, .395, .415), (.48, .455, .42)], [5, 4, 3, 3, 2, 1.4], .13)
    col = col * np.clip(g, .35, 1.6)[..., None] ** np.array([.75, .73, .70], np.float32) * (.88 + .24 * fine)[..., None]
    col = mix(col, np.array([.30, .295, .28], np.float32) ** 2.2 * (.8 + sand * 1.2)[..., None], lo * 1.)
    col *= (cavity(h) ** 1.05)[..., None]; col *= (1 + np.clip(h - blur(h, 6), 0, .6) * .7)[..., None]
    run = smooth(.5, .78, fbm(n, 5, 5, 31, aspect=8)); lime = smooth(.7, .86, fbm(n, 9, 4, 35, aspect=9)); col *= (1 - .5 * run * (.6 + .8 * big))[..., None]; col = mix(col, np.array([.62, .63, .60], np.float32) ** 2.2, lime * .16)
    damp = smooth(.38, .66, big + .35 * (fbm(n, 24, 4, 57) - .5)); low = smooth(.15, -.75, h - blur(h, 26)); up = np.clip(np.roll(h, 5, 0) - h, -1, 1)
    moss = np.clip(damp * (.4 + .9 * low + .8 * np.clip(-up, 0, 1)), 0, 1) * smooth(.3, .62, fbm(n, 70, 3, 58)); col = mix(col, np.array([.23, .29, .14], np.float32) ** 2.2 * (.7 + .7 * fine)[..., None], moss * .9); h = h + moss * .18
    save('rampart', col, h, np.clip(.88 - .16 * run + .08 * moss, 0, 1), 9.5)


def paving(n=2048):
    """Flagged floor, 4 x 4 cells: slabs of a third to most of a cell, trodden smooth in the middle, tight joints full of dirt."""
    st = Stones(n, 19); r = st.rng; y = 0.
    for ch in splits(r, n, 150, 270):
        x = r.uniform(0, n)
        for w in splits(r, n, ch * .75, ch * 1.7):
            if w > ch * 1.35 and r.random() < .35:
                k = r.uniform(.4, .6); st.lay(x, y, w * k, ch, 5, 9, 7, .16, .1); st.lay(x + w * k, y, w * (1 - k), ch * .5, 5, 9, 7, .16, .1); st.lay(x + w * k, y + ch * .5, w * (1 - k), ch * .5, 5, 9, 7, .16, .1)
            else: st.lay(x, y, w, ch, 5, 9, 7, .16, .1)
            x += w
        y += ch
    d, _ = photo('rock', 1024)
    g = st.grain(d, .5); lo = st.id < 0; dust = fbm(n, 5, 5, 23); sand = fbm(n, 110, 3, 14) - .5
    h = np.where(lo, -.5 + sand * .5, st.h + (np.minimum(g, 1.15) - 1) * .3 * st.s)
    col = palette(st, [(.56, .48, .37), (.60, .52, .41), (.50, .44, .36), (.46, .42, .37), (.63, .53, .39)], [5, 4, 3, 2, 2], .11)
    col = col * np.clip(g, .4, 1.5)[..., None] ** .5
    col = mix(col, np.array([.27, .23, .18], np.float32) ** 2.2 * (.8 + sand)[..., None], lo * 1.)
    col *= (cavity(h, gains=(.9, .7, .35)) ** 1.1)[..., None]
    col = mix(col, np.array([.47, .40, .30], np.float32) ** 2.2 * (.85 + .4 * sand)[..., None], smooth(.5, .78, dust) * .45)
    save('paving', col, h, np.clip(.78 + .12 * lo - .12 * (1 - smooth(.45, .7, dust)) * st.s, 0, 1), 5.)


def cliff(n=2048):
    """Broken dark rock, 5 x 5 cells: beds and joints at three sizes, each face with its own piece of the photographed rock."""
    Y, X = np.mgrid[0:n, 0:n].astype(np.float32) / n
    h = np.zeros((n, n), np.float32); crack = np.ones_like(h); ids = None
    for lv, (c, amp, ax) in enumerate([(5, 1., 1.7), (12, .5, 2.1), (30, .22, 1.6)]):
        r = np.random.default_rng(31 + lv)
        p = (np.stack(np.meshgrid(np.arange(c), np.arange(c)), -1).reshape(-1, 2) + r.random((c * c, 2)) * .9 + .05) / c
        tilt, lift = r.normal(0, 1, (len(p), 2)).astype(np.float32), r.random(len(p)).astype(np.float32)
        wx, wy = X + (fbm(n, 6, 5, 3 + lv) - .5) * .13 / (lv + 1), Y + (fbm(n, 6, 5, 13 + lv) - .5) * .09 / (lv + 1)
        best = np.full((n, n), 9., np.float32); second = best.copy(); f = np.zeros_like(h); who = np.zeros((n, n), np.int32)
        cell_y, cell_x = np.floor((wy % 1) * c).astype(int), np.floor((wx % 1) * c).astype(int)
        for oy in (-1, 0, 1):                     # only the neighbouring seeds can win: nine looks a pixel at any count
            for ox in (-1, 0, 1):
                k = ((cell_y + oy) % c) * c + (cell_x + ox) % c
                dx, dy = wx - p[k, 0], wy - p[k, 1]; dx -= np.round(dx); dy -= np.round(dy)
                dd = dx * dx + dy * dy * ax
                near = dd < best
                second = np.where(near, best, np.minimum(second, dd)); f = np.where(near, lift[k] * .6 + (dx * tilt[k, 0] + dy * (tilt[k, 1] + .9)) * c * .42, f)
                who = np.where(near, k, who); best = np.where(near, dd, best)
        edge = (np.sqrt(second) - np.sqrt(best)) * c
        h += f * amp; crack *= 1 - (1 - smooth(0, .11, edge)) * [.95, .75, .4][lv]
        if lv == 1: ids = who
    st = Stones(8, 5); st.n = n; st.id = ids; st.count = 200
    d, a = photo('rock', 1024); g = st.grain(d, .7)
    h = h * 1.5 - (1 - crack) * .55 + (np.minimum(g, 1.3) - 1) * .32
    tone = st.per(lambda r, k: np.clip(r.normal(1, .13, k), .65, 1.4)); wash = fbm(n, 3, 5, 64)
    col = mix(np.array([.37, .38, .38], np.float32) ** 2.2, np.array([.45, .42, .37], np.float32) ** 2.2, smooth(.3, .7, wash)) * (tone * np.clip(g, .3, 1.7) ** .95)[..., None]
    col *= (cavity(h, (4, 14, 44), (.7, .55, .4)))[..., None] * (1 + np.clip(h - blur(h, 6), 0, .6) * .8)[..., None]
    moss = smooth(.52, .72, fbm(n, 5, 6, 87) + .1 * (1 - crack)) * smooth(.3, 1.1, g) * .5
    col = mix(col, np.array([.25, .29, .15], np.float32) ** 2.2 * (.5 + .9 * fbm(n, 180, 2, 88))[..., None], moss)
    save('cliff', col, h, np.clip(.86 + .08 * moss, 0, 1), 8.)


def slate(n=1024):
    """Small roof slates, 2 x 2 cells: sixteen courses, each slate split and chipped, blue going to brown."""
    st = Stones(n, 23); r = st.rng; rows = 14; ch = n / rows; h = np.zeros((n, n), np.float32); sid = np.zeros((n, n), np.int32); k = 0; lip = np.zeros_like(h)
    wob = fbm(n, 40, 3, 5) - .5
    for c in range(rows):
        x = r.uniform(0, n)
        for w in splits(r, n, 38, 70):
            drop, th, tl = r.uniform(-5, 7), r.uniform(.6, 1.2), r.normal(0, .25)
            xs, ys = np.arange(int(x), int(x + w)), np.arange(int(c * ch - 8), int((c + 1) * ch + 14))
            Xl, Yl = np.meshgrid(xs - x, ys - c * ch); ix = np.ix_(ys % n, xs % n)
            d = np.minimum(np.minimum(Xl, w - 1 - Xl), ch + drop - Yl) + wob[ix] * 9
            t = Yl / ch; hh = th * (.35 + t) + (Xl / w - .5) * tl
            take = (d > 1.2) & ((Yl >= -6)) & (hh + 1 > 0)
            top = take & (Yl > 0)
            h[ix] = np.where(top | (take & (h[ix] < hh)), hh, h[ix]); sid[ix] = np.where(top, k, sid[ix]); lip[ix] = np.where(top, smooth(0, 5, d), lip[ix])
            k += 1; x += w
    st.id, st.count, st.n = sid, k, n
    d, _ = photo('rock', 1024); g = st.grain(d, .9)
    col = palette(st, [(.27, .30, .36), (.31, .33, .37), (.23, .26, .32), (.35, .33, .33), (.38, .33, .28)], [5, 4, 3, 2, 1], .16) * np.clip(g, .5, 1.5)[..., None] ** .7
    h = h * .9 + (np.minimum(g, 1.2) - 1) * .2
    col *= (cavity(h, (2, 6, 14), (1.3, .9, .5)) * (.55 + .45 * lip))[..., None]
    save('slate', col, h, np.clip(.62 + .2 * fbm(n, 8, 3, 9), 0, 1), 6.)


def wood(n=1024):
    """Dark oak boards along x, 2 x 2 cells: nine boards of unlike width with nailed ends, grey where they are trodden."""
    r = np.random.default_rng(4); h = np.zeros((n, n), np.float32); col = np.zeros((n, n, 3), np.float32); X = np.arange(n)
    grain_l, grain_f = fbm(n, 60, 4, 8, .06), fbm(n, 170, 2, 18, .05); y = 0; Y0 = np.arange(n)
    widths = [int(v) for v in splits(r, n, 88, 140)]; widths[-1] += n - sum(widths)
    for w in widths:
        cut = r.integers(0, n); sh = r.integers(0, n)
        for part in range(2):
            a, L = (cut, n * 9 // 16) if part == 0 else (cut + n * 9 // 16, n - n * 9 // 16)
            xs, ys = np.arange(a, a + L) % n, np.arange(y, y + w)
            ix = np.ix_(ys, xs); gx = np.ix_((ys + sh * (part + 1)) % n, (xs + sh) % n)
            lx, ly = np.arange(L)[None], np.arange(w)[:, None]
            ring = np.sin((ly / w - .5 + (grain_l[gx] - .5) * .5) * r.uniform(9, 24)) * .5 + .5
            g = grain_l[gx] * .55 + grain_f[gx] * .45
            d = np.minimum(np.minimum(lx, L - 1 - lx) + .0, np.minimum(ly, w - 1 - ly)) + (grain_f[gx] - .5) * 5
            s = smooth(1, 8, d)
            c = mix(np.array([.30, .20, .125], np.float32) ** 2.2, np.array([.47, .345, .225], np.float32) ** 2.2, np.clip(g * 1.7 - .42 + (ring - .5) * .28, 0, 1)) * r.uniform(.72, 1.22)
            c = mix(c, np.array([.36, .33, .29], np.float32) ** 2.2, np.full(g.shape, r.uniform(0, .4), np.float32) * smooth(.4, .7, g))
            hh = -1 + s * (1 + r.uniform(-.15, .15) + (g - .5) * .9 + (ly / w - .5) * r.normal(0, .2))
            for ex in (14, L - 14):
                for ey in (w * .25, w * .75):
                    q = np.hypot(lx - ex, ly - ey); c = mix(c, np.array([.02, .018, .017], np.float32), smooth(7, 4, q)); hh = hh - .25 * smooth(8, 4, q)
            h[ix] = hh; col[ix] = c * (.18 + .82 * s)[..., None]
        y += w
    col *= cavity(h, (2, 7), (.9, .5))[..., None]
    save('oak', col, h, np.clip(.78 - .12 * fbm(n, 9, 3, 2), 0, 1), 4.)


def plaster(n=1024):
    """Lime plaster gone ochre, 3 x 3 cells: trowel waves, stains, patches fallen to the rubble."""
    big, mid, fine = fbm(n, 3, 6, 3), fbm(n, 11, 5, 5), fbm(n, 130, 3, 7)
    h = mid * 1.6 + (fine - .5) * .3
    col = mix(np.array([.70, .59, .43], np.float32) ** 2.2, np.array([.56, .45, .32], np.float32) ** 2.2, smooth(.3, .72, big)) * (.82 + .36 * fine)[..., None]
    r = np.random.default_rng(9); crack = np.zeros((n, n), np.float32)
    for _ in range(4):
        x, y, a = r.uniform(0, n), r.uniform(0, n), r.uniform(0, 6.28)
        for i in range(int(r.integers(40, 130))):
            a += r.normal(0, .22); x += np.cos(a) * 1.4; y += np.sin(a) * 1.4; crack[int(y) % n, int(x) % n] = 1
    crack = np.clip(blur(crack, 1.1) * 3.4, 0, 1); h -= crack * .8; col *= (1 - .6 * crack)[..., None]
    off = smooth(.63, .66, big * .55 + mid * .45); d, _ = photo('rock', n)
    col = mix(col, np.array([.44, .38, .30], np.float32) ** 2.2 * np.clip(d, .4, 1.5)[..., None], off); h = h - off * 1.3 + off * (d - 1) * .5
    col *= cavity(h, (3, 10), (.8, .6))[..., None]
    save('plaster', col, h, np.full((n, n), .93, np.float32), 4.)


def dressed(n=1024):
    """Bare worked stone for modelled blocks (quoins, arches, merlons), 2 x 2 cells: no joints, those are geometry."""
    d, _ = photo('rock', n); fine, big, pit = fbm(n, 170, 2, 3), fbm(n, 4, 5, 5), fbm(n, 60, 2, 8)
    h = (np.minimum(d, 1.2) - 1) * .5 + (big - .5) * 1.4 - smooth(.7, .85, pit) * .4
    col = mix(np.array([.60, .53, .43], np.float32) ** 2.2, np.array([.49, .45, .39], np.float32) ** 2.2, smooth(.35, .7, big)) * (np.clip(d, .4, 1.5) ** .5 * (.85 + .3 * fine))[..., None]
    col *= cavity(h, (3, 9), (.6, .5))[..., None]
    save('dressed', col, h, np.full((n, n), .88, np.float32), 5.)


def timber(n=512):
    """Hewn oak for beams and furniture, 1 x 1 cell: grain along x, checks and adze marks."""
    g, f, b = fbm(n, 34, 4, 8, .07), fbm(n, 120, 2, 18, .06), fbm(n, 5, 3, 9)
    split = smooth(.68, .8, fbm(n, 26, 3, 28, .05)); h = g * 1.3 + f * .4 + b * .8 - split * 1.1
    col = mix(np.array([.255, .175, .115], np.float32) ** 2.2, np.array([.45, .335, .225], np.float32) ** 2.2, np.clip(g * 1.5 - .3 + (f - .5) * .6, 0, 1)) * (.8 + .4 * b)[..., None] * (1 - .7 * split)[..., None]
    save('timber', col, h, np.clip(.74 + .1 * f, 0, 1), 4.)


def cloth(n=512):
    """Undyed weave, near white: every cloth takes its dye from the vertex colour. 1 x 1 cell."""
    Y, X = np.mgrid[0:n, 0:n].astype(np.float32); k = 2 * np.pi * 64 / n
    over = (np.sin(X * k) * np.sin(Y * k) > 0); h = np.where(over, np.abs(np.sin(X * k)), np.abs(np.sin(Y * k))) * .5 + fbm(n, 6, 4, 3) * 1.5
    col = np.ones((n, n, 3), np.float32) * (.62 + .22 * np.where(over, np.abs(np.sin(X * k)), np.abs(np.sin(Y * k))) + .3 * (fbm(n, 5, 5, 4) - .5))[..., None]
    save('cloth', col, h, np.full((n, n), .95, np.float32), 2.)


MAKE = {'ashlar': ashlar, 'rampart': rampart, 'paving': paving, 'cliff': cliff, 'slate': slate, 'oak': wood, 'plaster': plaster, 'dressed': dressed, 'timber': timber, 'cloth': cloth}


def light():
    """The baked light as the picture the game reads: sRGB steps under one ceiling, the grain taken off with what lies beside it."""
    ceiling = json.loads((ROOT / 'apps/web/src/app/render/art/celestial-castle.json').read_text(encoding='utf-8'))['light']
    a = np.load(ROOT / 'test-results/castle/light.npy'); lum = np.log(a.mean(2) + .02); num = a.copy(); den = np.ones(a.shape[:2], np.float32)
    for dy in (-1, 0, 1):                            # joined only to texels nearly as bright: never across the edge of a chart
        for dx in (-1, 0, 1):
            if dx or dy: b = np.roll(a, (dy, dx), (0, 1)); w = np.exp(-((np.roll(lum, (dy, dx), (0, 1)) - lum) / .28) ** 2) * .7; num += b * w[..., None]; den += w
    a = num / den[..., None] / ceiling; v = np.clip(a, 0, 1); v = np.where(v < .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055)
    Image.fromarray((v * 255 + .5).astype(np.uint8)).save(OUT / 'celestial-light.webp', quality=93, method=6); print('LIGHT', (OUT / 'celestial-light.webp').stat().st_size, flush=True)


if __name__ == '__main__':
    if '--light' in sys.argv: light(); sys.exit()
    names = [a for a in sys.argv[1:] if not a.startswith('-')] or list(MAKE)
    for k in names: MAKE[k]()
    if '--sheet' in sys.argv:
        W = Image.new('RGB', (3 * 700, 3 * 700))
        for i, k in enumerate(MAKE):
            if (OUT / f'{k}-color.webp').exists(): W.paste(Image.open(OUT / f'{k}-color.webp').resize((696, 696), Image.LANCZOS), ((i % 3) * 700, i // 3 * 700))
        (ROOT / 'test-results/castle').mkdir(parents=True, exist_ok=True); W.save(ROOT / 'test-results/castle/textures.jpg', quality=90)
