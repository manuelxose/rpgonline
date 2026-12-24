"""Clips of the barghest, with the names and moments of contact the board expects (DUR in miniatures.ts). Pose language: beast_motion.py.

    python -B art/scripts/barghest_motion.py        # lengths, contacts, gait speeds and the worst miss of a planted paw
"""
import math, numpy as np
import barghest_body as B
from beast_motion import Beast, REST, act, finish, merged, LEGS
from beast_sdf import euler

FPS = 30; TAU = math.tau
# length and share of the contact, as in miniatures.ts
DUR = dict(door=(.78, .44), chest=(.9, .5), lever=(.72, .47), potion=(.94, .6), heavy=(1.12, .55), critical=(.96, .48), stagger=(.66, .13), knockback=(.8, .22), phase=(1.45, .53), entrance=(1.6, .6), melee=(.85, .42), ranged=(1.0, .62), cast=(1.0, .55),
           hit=(.45, .1), block=(.6, .25), dodge=(.55, .2), heal=(.9, .5), interact=(.8, .45), death=(1.2, .5), revive=(1.0, .8), victory=(1.4, .4), select=(.45, .2), roar=(1.5, .5))
GAITS = {}   # name → (seconds, units per second at which the paws hold the ground)

# head carried below the withers, weight on the forehand, one paw ahead of the other
S = merged(REST, p=(0, -.030, .012), pr=(1, 0, 0), b=3, n=22, h=5, jaw=6, ear=16, t=(10, 2), FL=(.012, 0, .040, 0), FR=(-.012, 0, -.035, 0), HL=(.010, 0, -.055, 0), HR=(-.010, 0, .045, 0))
ADD = lambda a, *b: tuple(np.array(a, float) + b)


def idle():
    n = 108; out = []
    for i in range(n + 1):
        f = i / n; br = math.sin(TAU * f * 2); sw = math.sin(TAU * f); flick = math.exp(-((f - .36) / .018) ** 2) - .6 * math.exp(-((f - .41) / .02) ** 2)
        out.append(merged(S, p=ADD(S['p'], .010 * sw, -.005 * br, .004 * math.sin(TAU * f + 1)), pr=(1 + .4 * br, 0, .9 * sw), b=3 + 1.5 * br, by=1.5 * math.sin(TAU * f + .5), n=22 + 2.2 * br + 2.5 * math.sin(TAU * f + 2), h=5 + 1.5 * math.sin(TAU * f * 2 - .8), hy=13 * math.sin(TAU * f + .4) + 2.5 * math.sin(TAU * f * 3), hr=3 * math.sin(TAU * f + 1.4),
                          jaw=8 + 3.5 * br, ear=16 - 5 * math.sin(TAU * f + .2), earL=26 * flick, ts=13 * math.sin(TAU * f + 1) + 7 * math.sin(TAU * f * 2), t=(10 + 3 * br, 2 + 5 * math.sin(TAU * f * 2 + 1)), mane=3 * br))
    return out


def gait(name, dur, stride, contact, duty, lift, fold, body, mid=(0, 0), narrow=.02, push=34):
    """contact: when each paw lands (fraction of the cycle). While it carries, a paw goes back at ground speed: it cannot slide."""
    n = round(dur * FPS * (2 if dur < .7 else 1)); fps = n / dur; half = stride * duty / 2; frames = []; GAITS[name] = (round(dur, 3), round(stride / dur, 2))
    for i in range(n + 1):
        f = i / n; q = merged(S, **body(f)); fo = []
        for k in LEGS:
            u = (f - contact[k]) % 1; x = -narrow if k[1] == 'L' else narrow; c = mid[0 if k[0] == 'F' else 1]; m = -stride * (1 - duty) * .55
            if u < duty: t = u / duty; r = max(0, (t - .68) / .32); q[k] = (x, 0, c + half - 2 * half * t, push * r * r); fo.append(0)
            else:
                t = (u - duty) / (1 - duty); z = (2 * t ** 3 - 3 * t ** 2 + 1) * -half + (t ** 3 - 2 * t ** 2 + t) * m + (-2 * t ** 3 + 3 * t ** 2) * half + (t ** 3 - t ** 2) * m
                q[k] = (x, lift * math.sin(math.pi * t ** .82) ** 1.1, c + z, push * max(0, 1 - t * 2.2) ** 1.5 - 14 * math.sin(math.pi * t) * t); fo.append(fold[0 if k[0] == 'F' else 1] * math.sin(math.pi * min(1, t * 1.05)) ** 1.2)
        q['fold'] = tuple(fo); frames.append(q)
    return frames, fps


def walk(f, low=0, k=1):
    c, s = math.cos, math.sin; a = TAU * f
    return dict(p=(.010 * s(a - .3) * k, -.022 - low - .007 * c(2 * a - .4), 0), pr=(1, 3.5 * c(a + .2) * k, 2.6 * s(a - .2) * k), b=3 + 1.5 * c(2 * a), by=-6 * c(a + .1) * k, br=-3.6 * s(a - 1.4) * k, n=20 + 3 * c(2 * a - 1.3), h=5 + 2 * c(2 * a - .2), hy=2.5 * c(a), jaw=9 + 2 * s(2 * a), ear=18, t=(13, 3 + 3 * s(2 * a)), ts=12 * c(a - .6), mane=2 * s(2 * a))
def stalk(f):
    q = walk(f, .075, .8); a = TAU * f; q.update(n=38 + 2 * math.cos(2 * a - 1.3), h=9 + 1.5 * math.cos(2 * a), b=6, ear=32, jaw=5, t=(4, 6), ts=6 * math.cos(a - .6), mane=12, hy=1.5 * math.cos(a)); return q
def run(f):
    c, s = math.cos, math.sin; a = TAU * f; arch = 5 + 21 * c(a - TAU * .93)
    return dict(p=(0, -.035 + .024 * c(2 * a - TAU * 2 * .91), .02 * s(a)), pr=(-arch * .58 - 5 * c(a - TAU * .15), 2 * s(a), 1.5 * s(a)), b=arch, by=2 * s(a), n=12 - 9 * c(a - TAU * .62), h=3 + 3 * c(a - TAU * .7), jaw=17 + 4 * s(a), ear=38, t=(44 - 8 * c(a), -5 + 5 * s(a)), ts=5 * s(a), mane=12)


def blows():
    F, C = {}, lambda n: DUR[n][0] * DUR[n][1]
    foot = lambda k, z, r=0, x=0: (S[k][0] + x, 0, S[k][2] + z, r)
    # the bite: sinks back on its haunches, snaps, and tears sideways
    h = C('melee')
    F['melee'] = act(S, .85, [(.16, dict(p=(0, -.095, -.095), pr=(-2, 0, 0), b=12, n=42, h=-8, jaw=6, ear=40, mane=14, t=(4, 8))), (h - .075, dict(p=(0, -.025, .10), pr=(-3, 0, 0), b=-3, n=20, h=-12, jaw=40, HL=foot('HL', 0, 20), HR=foot('HR', 0, 12))),
        (h, dict(p=(0, -.045, .205), pr=(3, 0, 0), b=-5, n=33, h=10, hr=10, jaw=9, HL=foot('HL', 0, 38), HR=foot('HR', 0, 28), t=(24, 0))), (h + .08, dict(p=(0, -.055, .185), n=42, h=22, hr=-24, hy=-17, jaw=3, by=-6)), (h + .17, dict(p=(0, -.055, .14), hr=20, hy=15, by=6, n=38, h=16, HL=foot('HL', 0, 18), HR=foot('HR', 0, 12))),
        (h + .27, dict(p=(0, -.05, .07), hr=-4, hy=-3, by=0, n=30, h=8, b=3, HL=S['HL'], HR=S['HR'], jaw=10))], [('FL', .18, h - .01, (.02, .235), .12, .7), ('FR', .21, h + .015, (-.02, .150), .10, .7), ('FR', .55, .70, (-.012, -.035), .05), ('FL', .64, .80, (.012, .040), .05)])
    h = C('critical')   # the same jaws, from lower and farther, and three shakes
    F['critical'] = act(S, .96, [(.19, dict(p=(0, -.135, -.12), pr=(-3, 0, 0), b=16, n=48, h=-10, jaw=8, ear=44, mane=20, t=(2, 10))), (h - .08, dict(p=(0, -.0, .13), pr=(-7, 0, 0), b=-6, n=10, h=-20, jaw=46, HL=foot('HL', 0, 26), HR=foot('HR', 0, 18))),
        (h, dict(p=(0, -.035, .265), pr=(4, 0, 0), b=-7, n=32, h=14, hr=16, jaw=10, HL=foot('HL', 0, 44), HR=foot('HR', 0, 34), t=(30, 0))), (h + .07, dict(p=(0, -.06, .25), n=46, h=28, hr=-34, hy=-24, by=-10, jaw=2)), (h + .15, dict(hr=30, hy=22, by=10, p=(0, -.06, .21))), (h + .23, dict(hr=-22, hy=-16, by=-6, p=(0, -.06, .15), HL=foot('HL', 0, 20), HR=foot('HR', 0, 14))),
        (h + .33, dict(hr=0, hy=0, by=0, n=30, h=6, b=3, p=(0, -.05, .06), HL=S['HL'], HR=S['HR'], jaw=14))], [('FL', .21, h - .01, (.03, .29), .16, .65), ('FR', .24, h + .01, (-.03, .21), .14, .65), ('FR', .66, .80, (-.012, -.035), .05), ('FL', .75, .91, (.012, .040), .05)])
    h = C('heavy')      # the pounce: gathers, springs, lands on both forepaws and pins
    F['heavy'] = act(S, 1.12, [(.27, dict(p=(0, -.165, -.13), pr=(-4, 0, 0), b=20, n=46, h=-14, jaw=8, ear=44, mane=22, t=(10, 12))), (.36, dict(p=(0, -.12, -.06), pr=(-15, 0, 0), b=8, n=24, h=-14)), (.46, dict(p=(0, .07, .14), pr=(-24, 0, 0), b=-10, n=2, h=-8, jaw=34, t=(34, -6), HL=foot('HL', 0, 46), HR=foot('HR', 0, 40))),
        (.545, dict(p=(0, .115, .30), pr=(-9, 0, 0), b=0, n=10, h=2, jaw=46)), (h, dict(p=(0, -.01, .375), pr=(9, 0, 0), b=6, n=26, h=12, jaw=40, t=(46, -8))), (h + .075, dict(p=(0, -.10, .37), pr=(9, 0, 0), b=10, n=50, h=30, jaw=5, hr=8)), (h + .16, dict(p=(0, -.09, .33), hr=-16, hy=-12)), (h + .25, dict(p=(0, -.07, .22), hr=8, hy=6, pr=(4, 0, 0), n=36, h=14, b=6)), (h + .36, dict(p=(0, -.05, .08), hr=0, hy=0, n=26, h=6, pr=(1, 0, 0), b=4, jaw=12))],
        [('FL', .33, h, (.035, .43), .30, .5), ('FR', .34, h + .01, (-.035, .40), .29, .5), ('HL', .455, .655, (.02, .30), .13), ('HR', .44, .64, (-.02, .36), .13), ('HL', .80, .93, (.010, -.055), .06), ('HR', .88, 1.0, (-.010, .045), .06), ('FL', .84, .99, (.012, .040), .07), ('FR', .93, 1.08, (-.012, -.035), .07)])
    h = C('cast')       # the howl
    F['cast'] = act(S, 1.0, [(.2, dict(p=(0, -.055, .02), n=36, h=16, jaw=4, ear=24, b=8)), (.42, dict(p=(0, -.055, -.030), pr=(-4, 0, 0), b=-7, n=-30, h=-46, jaw=22, ear=44, mane=16, t=(-2, -4))), (h, dict(n=-36, h=-55, jaw=30)), (h + .13, dict(n=-34, h=-52, jaw=27, hy=5)), (h + .22, dict(n=-30, h=-46, jaw=22, hy=-3)), (.93, dict(n=12, h=0, jaw=10, hy=0, p=(0, -.03, 0), b=2, pr=(0, 0, 0)))])
    sh = lambda t: dict(hr=7 * math.sin(t * 38), hy=4 * math.sin(t * 31 + 1))
    F['roar'] = act(S, 1.5, [(.28, dict(p=(0, -.01, -.075), pr=(-3, 0, 0), b=6, n=-8, h=-10, jaw=8, ear=20)), (.52, dict(p=(0, -.075, .055), pr=(4, 0, 0), b=10, n=30, h=-12, jaw=44, ear=46, mane=26, t=(24, 4), ts=-14)), (.64, sh(.64)), (.75, {**sh(.75), 'jaw': 50, 'h': -14}), (.87, sh(.87)), (.98, sh(.98)), (1.08, {**sh(1.08), 'jaw': 42}), (1.24, dict(hr=0, hy=0, jaw=16, n=28, h=2, p=(0, -.05, .03), mane=10, ts=8))], [('FL', .30, .50, (.055, .085), .07), ('FR', .36, .55, (-.055, .02), .06), ('FR', 1.12, 1.27, (-.012, -.035), .03), ('FL', 1.25, 1.42, (.012, .040), .03)])
    F['hit'] = act(S, .45, [(.055, dict(p=(.018, -.045, -.05), pr=(-2, 3, 4), b=10, by=-9, n=10, h=-14, hy=-26, hr=16, jaw=26, ear=44, mane=18, t=(-6, 12))), (.16, dict(p=(.020, -.07, -.045), n=34, h=10, hy=-12, hr=4, jaw=14, by=-5)), (.30, dict(p=(.006, -.045, -.01), hy=4, hr=-2, by=1, n=28, h=8))])
    F['stagger'] = act(S, .66, [(.085, dict(p=(.045, -.065, -.075), pr=(-3, 6, 9), b=13, by=-14, br=6, n=6, h=-18, hy=-38, hr=24, jaw=34, ear=48, mane=24, t=(-10, 16))), (.22, dict(p=(.055, -.125, -.085), pr=(2, 4, 6), n=44, h=20, hy=-16, hr=6, jaw=12, by=-8)), (.40, dict(p=(.02, -.085, -.04), pr=(1, 0, -2), hy=14, hr=-8, n=36, h=12, by=4, br=0))], [('FL', .06, .20, (.10, -.02), .08), ('HL', .12, .26, (.085, -.10), .06), ('FL', .42, .55, (.012, .040), .04), ('HL', .48, .62, (.010, -.055), .04)])
    F['knockback'] = act(S, .8, [(.10, dict(p=(0, -.05, -.10), pr=(-9, 0, 3), b=14, n=-6, h=-20, jaw=36, ear=48, mane=24, t=(-14, 18), hr=10)), (DUR['knockback'][0] * .22, dict(p=(0, -.12, -.17), pr=(-7, 0, 1), b=20, n=20, h=0)), (.36, dict(p=(0, -.16, -.16), pr=(-2, 0, -2), b=16, n=46, h=18, jaw=10, hr=-5)), (.56, dict(p=(0, -.10, -.08), pr=(1, 0, 0), b=8, n=34, h=8, hr=0))], [('HL', .03, .16, (.05, -.17), .06), ('HR', .06, .19, (-.05, -.09), .06), ('FL', .07, .21, (.04, -.10), .08), ('FR', .10, .24, (-.04, -.17), .08), ('HR', .46, .58, (-.010, .045), .04), ('FR', .52, .66, (-.012, -.035), .04), ('HL', .60, .72, (.010, -.055), .04), ('FL', .64, .77, (.012, .040), .04)])
    F['block'] = act(S, .6, [(.15, dict(p=(-.02, -.12, -.03), pr=(2, -5, -5), b=10, by=10, br=-7, n=50, h=34, hy=22, hr=-12, jaw=5, ear=50, mane=28)), (.24, dict(p=(-.025, -.135, -.06))), (.38, dict(p=(-.01, -.09, -.02), n=40, h=18, hy=10, hr=-4, by=4, br=-2))])
    F['dodge'] = act(S, .55, [(.07, dict(p=(.01, -.09, 0), n=30, b=8)), (.15, dict(p=(-.13, -.01, -.03), pr=(0, 7, -9), by=8, n=20, h=2, hy=-8, ear=44, t=(20, 0), ts=24, mane=16)), (.25, dict(p=(-.17, -.10, -.03), pr=(1, 5, -3), n=34, h=8)), (.38, dict(p=(-.08, -.05, -.01), pr=(1, 1, 3), by=0))], [('FR', .03, .15, (-.19, -.04), .09), ('HR', .05, .17, (-.19, .04), .08), ('FL', .06, .19, (-.15, .03), .09), ('HL', .08, .21, (-.15, -.06), .08), ('FL', .27, .40, (.012, .040), .06), ('HL', .30, .43, (.010, -.055), .06), ('FR', .34, .48, (-.012, -.035), .06), ('HR', .37, .51, (-.010, .045), .06)])
    lick = lambda t: dict(h=30 + 9 * math.sin(t * 26), jaw=15 + 7 * math.sin(t * 26 + 1))
    F['heal'] = act(S, .9, [(.26, dict(p=(-.03, -.03, 0), pr=(0, -4, 0), by=16, n=20, hy=66, hr=-24, h=30, jaw=12, ear=10)), (.36, lick(.36)), (.45, lick(.45)), (.54, lick(.54)), (.64, lick(.64))])
    F['interact'] = act(S, .8, [(.2, dict(p=(0, -.07, .03), b=8, n=52, h=34, jaw=5, ear=4)), (.36, dict(n=56, h=38, hy=9)), (.52, dict(hy=-9, n=54)), (.66, dict(hy=0, n=36, h=14))], [('FR', .22, .36, (-.02, .13), .09), ('FR', .37, .50, (-.012, -.06), .015), ('FR', .54, .68, (-.012, -.035), .06)])
    F['select'] = act(S, .45, [(.10, dict(n=6, h=-3, hy=10, ear=-8, p=(0, -.012, .012), jaw=3, ts=16)), (.24, dict(n=9, h=0, hy=12, ts=-10))])
    # out of the den on its belly, a shake from nose to tail, and the growl
    D = merged(S, p=(0, -.215, -.50), pr=(3, 0, 0), b=10, n=52, h=20, jaw=4, ear=46, t=(-4, 12), FL=(0, 0, -.42, 0), FR=(0, 0, -.56, 0), HL=(0, 0, -.58, 0), HR=(0, 0, -.44, 0))
    sk = lambda t, k: dict(pr=(1, 0, 9 * k * math.sin(t * 52)), br=17 * k * math.sin(t * 52 - 1.1), hr=30 * k * math.sin(t * 52 - 2.3), ts=34 * k * math.sin(t * 52 + 1.4), mane=8 + 14 * k * math.sin(t * 52))
    F['entrance'] = act(D, 1.6, [(.22, dict(p=(.01, -.20, -.36), by=5, hy=8, n=50, h=14)), (.44, dict(p=(-.01, -.185, -.19), by=-5, hy=-8, n=46, h=10)), (.66, dict(p=(0, -.09, -.02), by=0, hy=0, n=30, h=6, b=5, pr=(1, 0, 0))), (.74, sk(.74, .5))] + [(t, sk(t, 1)) for t in np.arange(.77, 1.02, 1 / 30)] + [(1.06, sk(1.06, .4)), (1.16, dict(pr=(2, 0, 0), br=0, hr=0, ts=8, mane=20, p=(0, -.065, .03), n=34, h=-8, jaw=30, ear=44)), (1.36, dict(jaw=26, h=-6, hr=2)), (1.6, dict(S))],
        [('FR', .02, .20, (-.012, -.26), .08), ('HL', .10, .28, (.010, -.28), .05), ('FL', .20, .38, (.012, -.10), .08), ('HR', .28, .46, (-.010, -.10), .05), ('FR', .38, .56, (-.012, -.035), .07), ('HL', .46, .62, (.010, -.055), .05), ('FL', .54, .70, (.012, .040), .06), ('HR', .58, .72, (-.010, .045), .05)], end=S)
    down = merged(S, p=(-.27, -.475, -.02), pr=(0, 6, 88), b=9, by=-3, br=2, n=22, h=16, hy=-15, hr=4, jaw=19, ear=22, t=(6, 6), ts=-8, FL=(-.05, .15, .06, 26), FR=(.01, .10, -.05, 20), HL=(-.07, .09, .03, 24), HR=(.01, .05, -.09, 16), fold=(.22, .3, .2, .1), lie=1)
    F['death'] = act(S, 1.2, [(.09, dict(p=(.01, -.035, -.05), b=8, n=-4, h=-22, jaw=36, ear=46, hy=-14, hr=10, mane=16)), (.28, dict(p=(-.02, -.19, -.04), pr=(5, 2, 12), n=26, h=6, jaw=22, hy=6, fold=(.1, .25, .1, .2), b=10)), (.44, dict(p=(-.12, -.33, -.03), pr=(6, 5, 42), n=16, h=0, hy=12, lie=.45, FL=(.0, .10, .10, 20), FR=(0, .08, .0, 14), HL=(0, .07, .06, 16), HR=(0, .05, -.06, 10), fold=(.25, .35, .2, .2))),
        (.60, {**{k: down[k] for k in down}, 'pr': (2, 6, 86), 'n': 6, 'h': -4, 'hy': 10, 'jaw': 30, 'FL': (-.02, .20, .16, 20), 'HL': (-.03, .15, .10, 20)}), (.70, dict(down, hy=-15, jaw=24)), (.80, dict(hy=-9, jaw=21, HL=(-.05, .11, .05, 24))), (.92, dict(down)), (1.2, dict(down))], end=down)
    F['revive'] = act(down, 1.0, [(.18, dict(hy=8, n=6, h=-6, jaw=12)), (.42, dict(p=(-.13, -.31, -.02), pr=(5, 4, 38), lie=.4, n=20, h=4, hy=6, FL=(.03, .02, .06, 8), FR=(-.02, .02, .0, 6), HL=(.02, .02, -.02, 8), HR=(-.02, .02, .05, 6), fold=(.2, .3, .1, .2))), (.62, dict(p=(-.02, -.17, -.01), pr=(3, 0, 8), lie=0, FL=S['FL'], FR=S['FR'], HL=S['HL'], HR=S['HR'], fold=(0, 0, 0, 0), n=34, h=10, hy=0)), (.8, dict(S, n=6, h=-8, jaw=22, p=(0, -.01, 0)))], end=S)
    return F


def clips(skin=None, log=print):
    """[(name, times, rotations, positions)] ready for write_glb. skin: (P, J, W) of the hide, to rest a fallen body on the floor."""
    beast = Beast(B.JOINTS); beast.open = B.JAW; out = []; made = {}
    def add(name, frames, loop=False, fps=FPS):
        t, rot, pos, worst = finish(beast, frames, loop, fps)
        if skin is not None: pos = settle(beast, frames, rot, pos, skin, name, log)
        made[name] = (t, rot, pos); out.append((name, t, rot, {'Pelvis': pos})); log(f'{name:10} {t[-1]:.2f} s  {"contact %.0f%%" % (DUR[name][1] * 100) if name in DUR else "loop"}  paw miss {worst * 1000:.1f} mm')
    add('idle', idle(), True)
    lat = dict(HL=0, FL=.23, HR=.5, FR=.73)
    for name, (fr, fps) in dict(walk=gait('walk', .9, .84, lat, .63, .075, (.75, .5), walk, (-.02, .01)), stalk=gait('stalk', 1.5, .60, lat, .72, .085, (.85, .6), stalk, (.0, .02)), run=gait('run', .5, 1.9, dict(HL=0, HR=.09, FR=.47, FL=.58), .27, .13, (1, .75), run, (.03, .05), .035, 46)).items(): add(name, fr, True, fps)
    for name, fr in blows().items(): add(name, fr, fps=(len(fr) - 1) / DUR[name][0])
    for name, src in dict(ranged='cast', victory='cast', phase='roar', potion='heal', door='interact', chest='interact', lever='interact').items():  # gestures a beast does not own: the nearest one, at the board's length
        t, rot, pos = made[src]; d, (c0, c1) = DUR[name][0], (DUR[src][1], DUR[name][1]); u = t / t[-1]; u = np.where(u < c0, u * c1 / c0, c1 + (u - c0) * (1 - c1) / (1 - c0)); out.append((name, u * d, rot, {'Pelvis': pos}))
    log('gaits', GAITS); return out


def settle(beast, frames, rot, pos, skin, name, log):
    P, J, W = skin; names = beast.names; low = []; pos = pos.copy(); bind = np.array([beast.J[n] for n in names])
    for i, f in enumerate(frames):
        L = {n: np.eye(3) for n in names}
        for b, q in rot.items(): x, y, z, w = q[i]; L[b] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
        G, X = beast.world(L, pos[i]); R = np.array([G[n] for n in names]); T = np.array([X[n] for n in names]) - np.einsum('nij,nj->ni', R, bind); y = sum(W[:, k] * (np.einsum('nj,nj->n', R[J[:, k], 1], P) + T[J[:, k], 1]) for k in range(4)); m = y.min(); low.append(m)
        if f['lie'] > 0: pos[i, 1] -= m * min(1, f['lie'] * 1.6) + .004 * f['lie']
        elif m < -.012: low[-1] = m
    if min(low) < -.02 and name not in ('death', 'revive'): log(f'  {name}: skin {min(low) * 100:.1f} cm under the floor')
    return pos


if __name__ == '__main__': clips()
