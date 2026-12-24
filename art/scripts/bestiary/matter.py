"""Materials of the bestiary. Each has relief (sculpted into the volume), micro (height read by the normal map, finer than a voxel) and paint.

paint(s) receives the texels: s.P position, s.N normal, s.cav and s.edge (0..1, hollows and ridges measured on the sculpt), s.ao, and returns
(sRGB colour, roughness, metalness[, glow]). Wear always follows the form: dirt sits in hollows and low down, metal shines where it rubs.
"""
import numpy as np
from sculpt import noise, fbm, cells, step, F

C = lambda *v: np.array(v, np.float32)
def mix(a, b, t): t = np.asarray(t)[:, None] if np.ndim(t) else t; return a * (1 - t) + b * t
def ramp(x, *stops):
    """stops: (position, colour)."""
    xs = [s[0] for s in stops]; return np.stack([np.interp(x, xs, [s[1][i] for s in stops]) for i in range(3)], 1).astype(np.float32)
def grime(s, rgb, amount=.6, tone=C(.09, .07, .055), low=.35):
    """Dirt in hollows, and more of it near the ground."""
    n = .5 + .5 * fbm(s.P, .12, 3, 5); g = np.clip(amount * (s.cav * .9 + (1 - s.ao) * .55 + low * step(.45, 0, s.P[:, 1]) * n), 0, .92); return mix(rgb, tone, g)


class Matter:
    def __init__(s, paint, relief=None, micro=None): s.paint, s.relief, s.micro = paint, relief, micro


def bone(tone=(.66, .57, .42), dark=(.20, .125, .07), cracks=1.):
    def relief(P):
        c = cells(P, (.05, .13, .05), 1)[1]; return .0016 * fbm(P, .05, 3) - .0022 * cracks * step(.07, 0, c) + .0009 * noise(P, (.012, .09, .012), 1)
    def paint(s):
        a = fbm(s.P, .11, 4, 2); f = noise(s.P, (.008, .07, .008), 1); c = cells(s.P, (.05, .13, .05), 1)[1]
        rgb = mix(C(*tone), C(.47, .35, .21), step(-.1, .9, a + .3 * f)); rgb = mix(rgb, C(.80, .73, .58), s.edge * .65)
        rgb = mix(rgb, C(*dark), np.clip(s.cav * .85 + .6 * cracks * step(.06, 0, c) + (1 - s.ao) * .55, 0, .93)); return grime(s, rgb, .3), .74 - .22 * s.edge + .1 * a, 0
    return Matter(paint, relief, lambda P: .0006 * noise(P, (.004, .03, .004), 1) + .0004 * noise(P, .006))


def iron(rust=.5, tone=(.36, .35, .36), dents=1.):
    def relief(P): return .0022 * dents * fbm(P, .06, 3, 4) - .0025 * dents * step(.3, .9, noise(P, .035, 7))
    def field(P): return fbm(P, .09, 5, 3) + .35 * noise(P, .012, 6)
    def paint(s):
        r = field(s.P) + 1.1 * s.cav + .8 * (1 - s.ao) - .75 * s.edge; k = step(.75 - rust * 1.25, 1.15 - rust * 1.1, r); n = .5 + .5 * noise(s.P, .01, 9)
        steel = mix(C(*tone), C(.62, .61, .60), s.edge * .85) * (.86 + .22 * n)[:, None]; oxide = ramp(fbm(s.P, .03, 3, 8) * .5 + .5, (0, (.17, .085, .05)), (.5, (.33, .155, .075)), (.85, (.47, .235, .10)), (1, (.53, .33, .17)))
        rgb = grime(s, mix(steel, oxide, k), .5, C(.07, .055, .05), .2); return rgb, .40 + .48 * k - .1 * s.edge + .08 * n, 1 - .9 * k
    return Matter(paint, relief, lambda P: .0008 * step(-.2, .6, field(P)) * noise(P, .005, 3) - .0006 * step(.55, .8, noise(P, (.05, .004, .05), 5)))


def leather(tone=(.24, .15, .095), worn=(.45, .31, .19)):
    def paint(s):
        a = fbm(s.P, .07, 4, 3); c = cells(s.P, .014, 2)[1]; rgb = mix(C(*tone), C(*tone) * .6, step(-.3, .8, a)); rgb = mix(rgb, C(*worn), np.clip(s.edge * .8 + .25 * step(.4, 1, a), 0, 1))
        return grime(s, mix(rgb, C(.05, .035, .025), .45 * step(.12, 0, c)), .55), .62 + .2 * a * .5 - .12 * s.edge, 0
    return Matter(paint, lambda P: .0014 * fbm(P, .05, 3, 3), lambda P: -.0009 * step(.16, 0, cells(P, .014, 2)[1]) + .0004 * noise(P, .004))


def cloth(tone, light=None, weave=.007, stain=.5, trim=None):
    """trim: P → 0..1 where embroidery or a border goes, painted in old gold."""
    tone = C(*tone); light = C(*light) if light else np.clip(tone * 1.55 + .03, 0, 1)
    def paint(s):
        a = fbm(s.P, .16, 4, 6); th = noise(s.P, (weave, weave * 3, weave), 2); rgb = mix(tone * .72, light, np.clip(.38 + .3 * a + .42 * s.edge + .1 * th, 0, 1)); r = np.full(len(s.P), .9, np.float32); m = np.zeros(len(s.P), np.float32)
        rgb = mix(rgb, tone * .28, np.clip(.75 * s.cav + .6 * (1 - s.ao), 0, .9)); rgb = grime(s, rgb, stain, C(.10, .08, .06), .7)
        if trim: t = trim(s.P); rgb = mix(rgb, mix(C(.62, .45, .19), C(.90, .74, .40), s.edge), t); r = r * (1 - t) + .36 * t; m = t * .85
        return rgb, r, m
    def micro(P): return .0006 * noise(P, (weave, weave * 3, weave), 2) + .0005 * noise(P, (weave * 3, weave, weave * 3), 5) + (.0022 * trim(P) if trim else 0)
    return Matter(paint, lambda P: .002 * fbm(P, .07, 3, 2), micro)


def mail(centre=(0, 0), pitch=.0155, radius=None):
    """Riveted rings laid around a vertical axis."""
    def rings(P):
        x, z = P[:, 0] - centre[0], P[:, 2] - centre[1]; R = radius or max(float(np.median(np.hypot(x, z))), .03); n = max(round(2 * np.pi * R / pitch), 6)
        u = np.arctan2(x, z) / (2 * np.pi) * n; v = P[:, 1] / (pitch * .74); h = np.zeros(len(P), np.float32)
        for o in (0, .5):
            q = np.round(v / 2 + o) * 2 - 2 * o; row = np.round((v - q) / 1) * 0; du = u + o - np.round(u + o); dv = (v - q) * .74; d = np.sqrt(du * du + dv * dv * .8) - .43; h = np.maximum(h, np.clip(1 - (d / .15) ** 2, 0, 1) * (1 - .25 * np.sign(o) * np.sign(dv)))
        return h
    def paint(s):
        h = rings(s.P); a = fbm(s.P, .1, 4, 4); k = step(.1, .9, a + .5 * (1 - s.ao)); rgb = mix(C(.40, .39, .40), C(.36, .19, .10), k * .8); rgb = mix(C(.035, .03, .03), rgb, .12 + .88 * h)
        return mix(rgb, C(.62, .61, .60), s.edge * h * .5), .42 + .35 * k, (1 - .7 * k) * h
    return Matter(paint, None, lambda P: .0034 * rings(P))


def flesh(tone=(.47, .37, .34), blood=(.40, .16, .14), pale=(.63, .54, .47), wrinkle=1.):
    def relief(P):
        c = cells(P + .02 * noise(P, .05)[:, None], (.045, .028, .045), 3)[1]; return .0022 * wrinkle * (step(0, .3, c) - 1) + .003 * fbm(P, .07, 3, 5) + .003 * step(.55, .9, noise(P, .04, 2))
    def paint(s):
        a = fbm(s.P, .2, 4, 4); b = fbm(s.P, .075, 3, 7); v = np.abs(noise(s.P + .02 * noise(s.P, .06)[:, None], (.055, .09, .055), 9))
        rgb = mix(C(*tone), C(*pale), np.clip(.35 + .5 * a + .45 * s.edge, 0, 1)); rgb = mix(rgb, C(*blood), np.clip(.38 * step(.1, 1.1, b + .4 * a) + .4 * s.cav, 0, .8)); rgb = mix(rgb, C(.22, .19, .25), .55 * step(.05, 0, v) * step(-.2, .5, a))
        rgb = mix(rgb, C(.16, .075, .07), np.clip(.6 * s.cav * (1 - s.ao) + .5 * (1 - s.ao), 0, .8)); return grime(s, rgb, .3), .66 + .1 * b - .1 * s.edge, 0
    return Matter(paint, relief, lambda P: -.0006 * step(.24, 0, cells(P, .012, 4)[1]) + .0002 * noise(P, .006, 3))


def vines(P, size=.05, seed=2):
    """Filigree: thin winding lines, 0..1."""
    return step(.2, .09, np.abs(noise(P, size, seed))) * step(-.35, .05, noise(P, size * 2.3, seed + 5))


def skin(tone=(.74, .66, .63), flush=(.62, .42, .42), shade=(.36, .27, .33), marks=None, ink=(.03, .015, .03)):
    """Living or bloodless human skin. marks: P → 0..1, painted in ink."""
    def paint(s):
        a = fbm(s.P, .06, 3, 4); rgb = mix(C(*tone), C(*flush), np.clip(.14 + .16 * a + .28 * s.cav, 0, 1)); rgb = mix(rgb, C(*shade), np.clip(.62 * (1 - s.ao) + .35 * s.cav, 0, .8)); v = np.abs(noise(s.P + .015 * noise(s.P, .05)[:, None], (.05, .08, .05), 9)); rgb = mix(rgb, C(*shade), .3 * step(.05, 0, v))
        if marks: rgb = mix(rgb, C(*ink), marks(s.P))
        return rgb, .47 + .08 * a, 0
    return Matter(paint, None, lambda P: -.00025 * step(.25, 0, cells(P, .0065, 4)[1]))


def horn(base=(.20, .15, .11), tip=(.72, .62, .45), along=None):
    """along: P → 0 at the root, 1 at the tip."""
    def paint(s):
        t = along(s.P) if along else .5 + .4 * fbm(s.P, .08, 2, 3); rgb = mix(mix(C(*base), C(*tip), step(0, .8, t)), C(*tip) * 1.12, s.edge * .4); return grime(s, rgb, .55), .46, 0
    return Matter(paint, lambda P: .0012 * noise(P, (.05, .012, .05), 3), lambda P: .0006 * noise(P, (.02, .005, .02), 2))


def hair(tone=(.07, .06, .075), light=(.24, .21, .24), strand=.0055, crown=None, axis=(0, 1, -.25)):
    """crown: middle of the head. The strands then run from the whorl on `axis` and fall, instead of all being upright."""
    if crown is None:
        def paint(s):
            f = noise(s.P, (strand, strand * 14, strand), 1); rgb = mix(C(*tone), C(*light), np.clip(.3 + .35 * f + .4 * s.edge, 0, 1)); return mix(rgb, C(*tone) * .3, np.clip(.7 * s.cav + .6 * (1 - s.ao), 0, .9)), .52 + .1 * f, 0
        return Matter(paint, lambda P: .003 * noise(P, (.016, .15, .016), 3), lambda P: .0013 * noise(P, (strand, strand * 14, strand), 1))
    c, n = np.asarray(crown, F), np.asarray(axis, F) / F(np.linalg.norm(axis)); u = np.cross(n, (0, 0, 1)).astype(F); u /= np.linalg.norm(u); w = np.cross(u, n).astype(F)
    def flow(P): q = P - c; h = q @ n; a, b = q @ u, q @ w; r = np.hypot(a, b); return np.stack([np.arctan2(a, b) * F(.085) + F(.004) * noise(P, .05, 5), r - h, r * 0], 1)
    def lock(f, wide, seed): return 1 - 2 * np.abs(noise(f, (wide, .16, 1.), seed))  # rounded locks with a sharp parting between them
    def fine(f): return noise(f, (strand * .55, strand * 16, 1.), 1)
    def paint(s):
        f = flow(s.P); g, l = fine(f), .6 * lock(f, .0075, 3) + .4 * lock(f, .017, 5); v = noise(f, (.03, .3, 1.), 9); rgb = mix(C(*tone), C(*light), np.clip(.36 + .50 * g + .20 * l + .16 * v + .22 * s.edge, 0, 1)); return mix(rgb, C(*tone) * .22, np.clip(.55 * step(-.05, -.8, l) + .4 * s.cav + .6 * (1 - s.ao), 0, .92)), .62 + .12 * g, 0
    return Matter(paint, lambda P: (lambda f: .0022 * lock(f, .0075, 3) + .0020 * lock(f, .017, 5))(flow(P)), lambda P: .0011 * fine(flow(P)))


def metal(tone=(.72, .52, .22), light=(.98, .84, .50), dark=(.16, .09, .04), rough=.3):
    """Clean noble metal, dirty only in its hollows."""
    def paint(s): a = fbm(s.P, .05, 3, 4); return mix(mix(C(*tone), C(*light), s.edge * .8 + .12 * a), C(*dark), np.clip(.9 * s.cav + .5 * (1 - s.ao), 0, .92)), rough + .1 * a + .2 * s.cav, 1.
    return Matter(paint, None, lambda P: .0004 * noise(P, .008))


def crystal(tone=(.34, .08, .52), light=(.86, .56, 1.), glow=(.42, .08, .80), power=1.):
    def paint(s): a = noise(s.P, .03, 4); b = np.clip(.12 + .28 * a + .85 * s.edge + .25 * step(.2, 1, s.N[:, 1]), 0, 1); return mix(C(*tone), C(*light), b), .1, 0., (C(*glow) * power)[None] * (.18 + .8 * b)[:, None]
    return Matter(paint, None, None)
def glow(tone, power=1.): return Matter(lambda s: (np.tile(C(*tone), (len(s.P), 1)), .5, 0., np.tile(C(*tone) * power, (len(s.P), 1))))
def eye(balls, iris=(.62, .45, .08), white=(.62, .55, .42), look=(0, 0, 1), size=.5, pupil=.42, glow=0.):
    """balls: [(centre, radius)]. The iris is painted where each ball faces `look`."""
    def paint(s):
        d = np.stack([np.linalg.norm(s.P - C(*c), axis=1) for c, _ in balls]); i = d.argmin(0); q = s.P - np.array([c for c, _ in balls], np.float32)[i]; q /= np.linalg.norm(q, axis=1, keepdims=True) + 1e-9; f = np.asarray(look, np.float32) / np.linalg.norm(look); a = np.sqrt(np.clip(1 - np.clip((q * f).sum(1), 0, 1) ** 2, 0, 1)); a[(q * f).sum(1) < 0] = 1
        rgb = mix(np.tile(C(*white), (len(q), 1)), C(.38, .10, .06), step(.45, 1, a) * .8); on = step(size + .06, size - .04, a); rgb = mix(rgb, mix(C(*iris) * .55, C(*iris) * 1.25, step(size, size * pupil, a)), on); rgb = mix(rgb, C(.012, .01, .01), step(size * pupil + .03, size * pupil - .05, a))
        return mix(rgb, C(.05, .025, .02), .7 * (1 - s.ao)), .12, 0., rgb * (glow * on)[:, None]
    return Matter(paint)
def flat(tone, rough=.5, metalness=0.): return Matter(lambda s: (mix(np.tile(C(*tone), (len(s.P), 1)), C(*tone) * .35, .8 * (1 - s.ao)), rough, metalness))


def stone(tone=(.42, .40, .37), light=(.62, .59, .53)):
    def relief(P): a, b = cells(P, .16, 5); return .005 * fbm(P, .09, 4, 2) - .006 * step(.06, 0, b) * step(-.2, .4, noise(P, .2, 3)) - .003 * step(.4, .8, noise(P, .03, 8))
    def paint(s):
        a = fbm(s.P, .13, 5, 6); rgb = mix(mix(C(*tone) * .75, C(*tone), step(-.6, .5, a)), C(*light), np.clip(.75 * s.edge + .15 * a, 0, 1)); return grime(s, rgb, .75, C(.10, .095, .08), .4), .9, 0
    return Matter(paint, relief, lambda P: .0011 * noise(P, .007, 3) + .0007 * noise(P, .0035, 2))


def wood(tone=(.29, .20, .125), light=(.52, .39, .25)):
    g = lambda P: noise(P + .01 * noise(P, .08)[:, None], (.012, .22, .012), 3)
    def paint(s): a = g(s.P); return grime(s, mix(mix(C(*tone), C(*light), np.clip(.35 + .45 * a + .5 * s.edge, 0, 1)), C(.07, .045, .03), .8 * step(-.45, -.8, a)), .6), .82, 0
    return Matter(paint, lambda P: .002 * g(P), lambda P: .0012 * g(P))


def chitin(tone=(.105, .068, .05), light=(.44, .31, .19), mottle=.5, rough=.5):
    """Hard insect shell: dark, waxy, mottled, pale where it is worn or thin."""
    def paint(s):
        a = fbm(s.P, .07, 4, 4); c = cells(s.P, .02, 3)[1]; rgb = mix(C(*tone), C(*light), np.clip(mottle * step(.05, .75, a) + .55 * s.edge, 0, 1)); rgb = mix(rgb, C(*tone) * .3, np.clip(.8 * s.cav + .6 * (1 - s.ao) + .25 * step(.1, 0, c), 0, .92)); return grime(s, rgb, .25), rough + .14 * a + .2 * s.cav, 0
    return Matter(paint, lambda P: .0016 * fbm(P, .05, 3, 6), lambda P: -.0006 * step(.2, 0, cells(P, .02, 3)[1]) + .0005 * noise(P, .006, 2))


def fur(tone=(.15, .12, .10), light=(.40, .33, .26), lay=(.006, .006, .05), deep=.3):
    """Coarse wet coat; lay is the size of a lock along each axis."""
    lay = np.array(lay); fine = lay * .42
    def paint(s):
        f = noise(s.P, lay, 1); g = noise(s.P, fine, 2); a = fbm(s.P, .09, 3, 5); rgb = mix(C(*tone), C(*light), np.clip(.24 + .15 * f + .09 * g + .24 * a + .4 * s.edge, 0, 1)); return grime(s, mix(rgb, C(*tone) * deep, np.clip((.7 * s.cav + .6 * (1 - s.ao)) * min(1, 1.35 - deep), 0, .9)), .35 if deep < .5 else .12), .68 - .12 * f, 0
    return Matter(paint, lambda P: .0026 * noise(P, lay * 1.6, 3) + .0014 * noise(P, lay, 1), lambda P: .0013 * noise(P, fine, 2) + .0008 * noise(P, fine * .6, 1))


def scales(tone=(.10, .10, .12), light=(.42, .40, .42), size=.035, belly=None, depth=.004):
    """Overlapping plates; belly: P → 0..1 where they turn pale and broad."""
    q = lambda P: cells(P + .006 * noise(P, .08)[:, None], (size, size * .8, size * 1.25), 3)
    def paint(s):
        a, b = q(s.P); f = fbm(s.P, .2, 4, 5); rgb = mix(C(*tone), C(*light), np.clip(.12 + .22 * f + .3 * step(.5, .1, a) + .5 * s.edge, 0, 1))
        if belly: rgb = mix(rgb, C(.46, .38, .31) * (1 + .15 * f)[:, None], .75 * belly(s.P))
        rgb = mix(rgb, C(*tone) * .22, np.clip(.8 * step(.13, .02, b) + .5 * s.cav + .6 * (1 - s.ao), 0, .93)); return grime(s, rgb, .3), .44 + .1 * f + .25 * step(.12, 0, b), 0
    def relief(P): a, b = q(P); return depth * (step(0, .22, b) - 1) + depth * .35 * step(.6, .1, a)
    return Matter(paint, relief, lambda P: .0004 * noise(P, .006, 2) - .0008 * step(.1, 0, q(P)[1]))


def slime(tone=(.16, .17, .13), light=(.42, .42, .32), weed=(.13, .19, .07), wart=1.):
    """Old wet hide: warts, silt in the folds, algae on what looks up."""
    def relief(P): a, _ = cells(P, .05, 3); return .0045 * wart * step(.36, .12, a) + .004 * fbm(P, .11, 4, 2) - .003 * step(.1, 0, np.abs(noise(P, (.05, .16, .05), 6)))
    def paint(s):
        f = fbm(s.P, .22, 5, 4); w = step(.36, .12, cells(s.P, .05, 3)[0]); rgb = mix(C(*tone), C(*light), np.clip(.3 + .4 * f + .3 * w + .3 * s.edge, 0, 1)); g = step(.1, .8, s.N[:, 1] + .5 * fbm(s.P, .1, 4, 8)) * .75; rgb = mix(rgb, C(*weed) * (1 + .5 * noise(s.P, .012, 3))[:, None], g)
        return grime(s, mix(rgb, C(.045, .04, .03), np.clip(.7 * s.cav + .7 * (1 - s.ao), 0, .93)), .5), np.clip(.40 + .28 * g + .20 * f + .12 * noise(s.P, .018, 11), .22, .9), 0
    return Matter(paint, relief, lambda P: .0008 * noise(P, .01, 3) + .0005 * noise(P, .005, 2))


def slag(crust=(.085, .072, .068), ash=(.36, .33, .31), hot=(1., .34, .05), size=.11, power=1., heat=None):
    """Cooled crust over a fire: it glows through the cracks. heat: P → 0..1, where the crust is thin."""
    crack = lambda P: cells(P + .02 * noise(P, .09)[:, None], size, 5)[1]
    def relief(P): return .007 * fbm(P, .09, 4, 2) - .009 * step(.13, 0, crack(P))
    def paint(s):
        h = np.clip((heat(s.P) if heat else .55) + .3 * fbm(s.P, .18, 3, 7), 0, 1); k = step(.10 + .07 * h, .0, crack(s.P)) * step(.12, .5, h); a = fbm(s.P, .1, 4, 3); rgb = mix(mix(C(*crust), C(*crust) * .5, step(-.2, .8, a)), C(*ash), np.clip(.55 * s.edge + .35 * step(.2, .9, s.N[:, 1] + .4 * a), 0, .85))
        g = mix(C(*hot) * C(.75, .25, .1), C(*hot), k)[:] * (k * power)[:, None]; halo = (.16 * step(.3, .05, crack(s.P)) * h * power)[:, None] * C(*hot) * C(1, .5, .3); return mix(rgb, C(*hot), .7 * k), .86 - .3 * k, 0., np.clip(g + halo, 0, 1)
    return Matter(paint, relief, lambda P: .0012 * noise(P, .008, 3) + .0008 * noise(P, .004, 2))


def bark(tone=(.20, .205, .215), light=(.47, .45, .41), sap=(.95, .56, .14), power=.8, bleed=.35, grain=(.032, .19, .032)):
    """Ridged bark with sap burning in the deepest cracks. bleed: how much of it runs."""
    g = np.array(grain); ridge = lambda P: np.abs(noise(P + .025 * noise(P, .16)[:, None], g, 3)); wet = lambda P: step(1.0 - bleed * 1.6, 1.25 - bleed * 1.6, .55 + .5 * fbm(P, .24, 3, 6))
    def relief(P): return .0075 * step(0, .55, ridge(P)) - .0075 + .003 * fbm(P, .06, 3, 2)
    def paint(s):
        r = ridge(s.P); a = fbm(s.P, .14, 4, 4); rgb = mix(C(*tone) * .45, C(*tone), step(.02, .3, r)); rgb = mix(rgb, C(*light), np.clip(.5 * step(.35, .9, r + .25 * a) + .4 * s.edge, 0, 1)); rgb = mix(rgb, C(.20, .23, .13), .4 * step(.3, .9, a) * step(.0, .7, s.N[:, 1] + .5))
        k = step(.11, .01, r) * wet(s.P); return mix(grime(s, rgb, .4), C(*sap), .85 * k), .86 - .6 * k, 0., (C(*sap) * power)[None] * (k + .15 * step(.3, .02, r) * wet(s.P))[:, None]
    return Matter(paint, relief, lambda P: .0011 * noise(P, g * .3, 1) + .0006 * noise(P, .006, 2))


def straw(tone=(.40, .29, .13), light=(.78, .62, .32)):
    def paint(s): f = noise(s.P, (.006, .09, .006), 1); return grime(s, mix(mix(C(*tone), C(*light), np.clip(.4 + .4 * f + .4 * s.edge, 0, 1)), C(.12, .075, .035), np.clip(.8 * s.cav + .6 * (1 - s.ao), 0, .9)), .4), .8, 0
    return Matter(paint, lambda P: .003 * noise(P, (.012, .16, .012), 3), lambda P: .0012 * noise(P, (.005, .08, .005), 1))
