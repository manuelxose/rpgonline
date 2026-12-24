"""Bronze gone green: Ulvane's bells and the Bell Golem are the same casting."""
from matter import *


def verdigris(tone, light, relief=None):
    base = metal(tone, light, (.05, .07, .045), .5)
    def paint(s): rgb, r, m = base.paint(s); g = np.clip(step(-.25, .55, fbm(s.P, .06, 5, 8) + .9 * s.cav - .9 * s.edge + .4 * noise(s.P, (.02, .12, .02), 4)), 0, 1); return mix(rgb, mix(C(.10, .30, .22), C(.34, .60, .46), np.clip(.4 + .6 * fbm(s.P, .025, 3, 5), 0, 1)), .85 * g), .45 + .4 * g, 1 - .9 * g
    return Matter(paint, lambda P: .0014 * fbm(P, .03, 3, 2) + (relief(P) if relief else 0))


def patina(tone, light, relief=None):
    """The same metal, handled for centuries: brown where it is touched, bright on the ridges, green only where the water stays and where it ran."""
    base = metal(tone, light, (.045, .040, .028), .40); dull = np.array(tone) * (.46, .44, .48)
    def paint(s):
        rgb, r, m = base.paint(s); f = fbm(s.P, .022, 4, 8); rgb = mix(rgb, C(*dull) * (1 + .35 * f)[:, None], .62 * np.clip(1 - 1.6 * s.edge, 0, 1)); run = step(.30, .80, noise(s.P, (.014, .16, .014), 4)) * step(-.3, .3, fbm(s.P, .10, 2, 6))
        g = np.clip(step(.18, .85, 1.25 * s.cav + .75 * (1 - s.ao) + .34 * run + .22 * f - 1.0 * s.edge), 0, 1); return mix(rgb, mix(C(.085, .185, .145), C(.33, .49, .40), np.clip(.45 + .8 * f, 0, 1)), .86 * g), np.clip(r + .10 + .34 * g, 0, 1), 1 - .9 * g
    return Matter(paint, lambda P: .0008 * fbm(P, .03, 3, 2) + (relief(P) if relief else 0))
