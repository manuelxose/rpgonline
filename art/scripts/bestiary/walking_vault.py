"""Bóveda ambulante (ASHES-MON-012, 2×2): the family wanted a tomb no one could rob. The mason took them at their word."""
import matter as M
from quad import *
from golem import disc

q = Quad(.86, .96, .33, neck=[(.80, .40)], head=(.84, .30), nr=(.1, .1), jaw=(.115, -.78), bite=(.0, .40), fore=dict(hip=(.330, .82, 0), knee=(.450, .56, .02), foot=(.440, .20, .04)), hind=dict(hip=(.330, .82, 0), knee=(.450, .56, -.02), foot=(.440, .20, -.04)))
BONES, LEGS, NECK, TAIL, JP = q.BONES, q.LEGS, q.NECK, q.TAIL, q.JP; PLAN = 'beast'; STYLE = dict(step=1.7, lunge=.34, rear=15, sway=.45, jaw=-17, neck=0, lie=.44, roll=22, hop=False, lift=.09); FACE = (None, 1.1); TURN = 32; POSTER = ('roar', .55, -36, 6)
rock = M.stone((.105, .108, .118), (.33, .335, .35)); seam = lambda P: np.abs(noise(P + .05 * noise(P, .16, 3)[:, None], .30, 8))
def basalt(s): a = rock.paint(s); v = step(.022, .010, seam(s.P)); return M.mix(a[0], M.mix(M.C(.36, .37, .39), M.C(.70, .71, .72), np.clip(s.edge + .3, 0, 1)), v), a[1] * (1 - v) + .34 * v, .85 * v  # cracks run with lead
def script(P):
    """The mason's own marks: a band of strokes, no known alphabet."""
    u = (P[:, 0] + 1.7 * P[:, 2]) / .052; c = np.floor(u); x = u - c - .5; v = (P[:, 1] - .80) / .036; g = np.sin(c * 12.9898) * 43758.5; r = g - np.floor(g); g2 = np.sin(c * 78.233) * 12543.7; r2 = g2 - np.floor(g2); bar = np.maximum(step(.12, .07, np.abs(x + .2)) * (v < r), np.maximum(step(.10, .05, np.abs(v - r2 * 1.2 + .5)) * (np.abs(x) < .3), step(.13, .07, np.abs(np.hypot(x - .1, (v + .3) * .8) - .22)) * (r2 > .55))); return bar * (np.abs(v) < .95)
MATS = dict(rock=M.Matter(basalt, lambda P: rock.relief(P) - .004 * step(.03, .0, seam(P)), rock.micro), carved=M.Matter(basalt, lambda P: .5 * rock.relief(P) - .0065 * script(P), rock.micro), pale=M.stone((.25, .245, .24), (.55, .54, .52)), lead=M.metal((.30, .31, .33), (.62, .63, .64), (.09, .09, .10), .46), dark=M.flat((.012, .012, .014), .9), bone=M.bone((.52, .44, .32), (.14, .09, .06), .5), wrap=M.cloth((.26, .22, .16), (.50, .43, .32), .010, .9), glow=M.glow((.42, .58, .74), .7))


def pieces():
    rng = np.random.default_rng(12); body = Piece('body', .0092, (-.62, -.02, -.80), (.62, .98, .80), 21000, blend=.012); body.bones = []; X_ = X
    coffer = box((0, .70, 0), (.385, .195, .66), None, .020); body.add(less(coffer, box((0, .84, 0), (.315, .24, .585), None, .02)), 'carved', 'Pelvis').add(box((0, .515, 0), (.43, .050, .705), None, .016), 'rock', 'Pelvis', .006).add(less(box((0, .885, 0), (.415, .026, .690), None, .010), box((0, .885, 0), (.315, .1, .585), None, .02)), 'rock', 'Pelvis', .004)
    for z in (-.56, -.19, .19, .56): body.pair(both(limb((.375, .56, z), (.375, .87, z), .046), half((-1, 0, 0), (.36, 0, 0))), 'pale', 'Pelvis', .004).pair(box((.395, .575, z), (.040, .022, .060), None, .008), 'pale', 'Pelvis', .003).pair(box((.395, .855, z), (.040, .018, .060), None, .008), 'pale', 'Pelvis', .003)
    for z in (-.375, 0, .375): body.cuts(less(box((.40, .715, z), (.030, .110, .115), None, .012), box((.375, .715, z), (.012, .085, .088), None, .02)), .004)
    for e in (1, -1):  # niches at both ends: a guard with folded hands
        c = X(0, .70, .665 * e); body.cut(both(ball(c + X(0, .01, 0), (.125, .185, .050)), half((0, 0, -e), c - X(0, 0, .06 * e))), .004); body.add(ball(c + X(0, .085, -.028 * e), (.040, .050, .034)), 'pale', 'Pelvis').add(ball(c + X(0, -.045, -.034 * e), (.078, .105, .036)), 'pale', 'Pelvis', .014); [body.add(path([c + X(.074 * s, .005, -.03 * e), c + X(.066 * s, -.060, -.012 * e), c + X(.006 * s, -.040, .002 * e)], [.018, .016, .013]), 'pale', 'Pelvis', .006) for s in (1, -1)]
    body.cut(limb((-.5, .52, .40), (-.30, .98, .30), .012, .004), .004); body.add(box((-.408, .74, .37), (.012, .135, .020), euler(-12), .004), 'lead', 'Pelvis', .003); [body.add(box((-.41, .64 + .085 * i, .395 - .02 * i), (.014, .013, .062), euler(-12), .004), 'lead', 'Pelvis', .003) for i in range(3)]
    for i in range(2):  # legs of drum and block, held by lead
        h, n, f = (JP[f'{k}{i}L'] for k in ('Hip', 'Knee', 'Foot')); hb, nb, fb = f'Hip{i}L', f'Knee{i}L', f'Foot{i}L'; e = 1 if i == 0 else -1
        body.pair(gem(h + X(.045, -.02, .02 * e), X(1, -.15, .2 * e), .150, .115, .10, 8, .5, 20), 'rock', hb, .006).pair(box((h + n) / 2 + X(.03, .0, .012 * e), (.092, .125, .105), euler(0, 12 * e, 26), .022), 'rock', hb, .008).pair(ring((h + n) / 2 + X(.035, .035, .012 * e), unit(n - h), .125, .014, 1.4), 'lead', hb, .004)
        body.pair(limb(n + X(-.09, .01, 0), n + X(.10, -.01, 0), .098), 'pale', nb).pair(disc(n + X(.09, -.01, 0), n + X(.206, -.02, 0), .060), 'lead', nb).pair(path([n + X(.01, -.03, 0), f + X(0, .02, 0)], [.098, .108], 4), 'rock', nb, .010)
        for t in (.38, .78): p = n * (1 - t) + f * t; body.pair(ring(p, unit(f - n), .106, .012, 1.3), 'lead' if t > .5 else 'pale', nb, .004)
        body.pair(ball(f, .104), 'pale', fb).pair(both(path([X(f[0], .170, f[2]), X(f[0], .02, f[2] + .02 * e)], [.112, .155]), half((0, -1, 0), (0, .004, 0))), 'rock', fb, .008).cuts(box((f[0], .03, f[2] + .16 * e), (.010, .05, .08), None, .004), .004).cuts(box((f[0] + .14, .03, f[2]), (.08, .05, .010), None, .004), .004)
        for k_ in range(3): a = (k_ - 1) * .8 + (0 if e > 0 else np.pi); p = X(f[0] + np.sin(a) * .135, .045, f[2] + .02 * e + np.cos(a) * .135); body.pair(gem(p, X(np.sin(a), .1, np.cos(a)), .050, .045, .05, 5, .5, k_ * 30), 'rock', fb, .006)
    # what the crack lets out
    for i, (x, z) in enumerate(((-.17, .30), (.12, .10), (.02, -.28))): body.add(ball((x, .60, z), (.12, .06, .16)), 'wrap', 'Pelvis', .02)
    body.add(box((0, .575, 0), (.31, .035, .58)), 'dark', 'Pelvis'); body.cut(half((0, 1, 0), (0, 0, 0)))
    lid = Piece('lid', .0068, (-.52, .66, -.78), (.52, 1.22, .80), 15000, 'Jaw', blend=.012); y = .935; lid.add(box((0, y, 0), (.430, .038, .710), None, .014), 'rock').add(box((0, y + .050, 0), (.365, .030, .640), None, .016), 'carved', None, .004)
    # effigy: a lady asleep in stone, her face worn away by hands
    c = y + .085; lid.add(ball((0, c + .030, .43), (.080, .072, .098)), 'pale', None, .02).add(box((0, c + .004, .47), (.15, .032, .11), euler(4), .024), 'pale', None, .01).add(ball((0, c + .012, .16), (.150, .090, .200)), 'pale', None, .03).add(path([(0, c + .015, .10), (0, c + .02, -.18), (0, c + .01, -.52)], [.128, .118, .100], 6, ((0, 1, 0), .55)), 'pale', None, .03)
    for s in (1, -1): lid.add(path([(.140 * s, c + .04, .27), (.165 * s, c + .045, .10), (.050 * s, c + .098, .06)], [.045, .040, .030]), 'pale', None, .015).add(ball((.022 * s, c + .110, .075), (.030, .018, .052), euler(-6, 12 * s)), 'pale', None, .01).add(ball((.045 * s, c + .045, -.545), (.038, .065, .040)), 'pale', None, .015)
    for i in range(7): x = (i - 3) * .035; lid.cut(path([(x, c + .098 - abs(x) * .5, -.08), (x * 1.25, c + .092 - abs(x) * .5, -.30), (x * 1.5, c + .084 - abs(x) * .5, -.50)], [.003, .0065, .006], 6), .006)
    lid.add(ring((0, c + .058, .42), (0, .5, 1), .078, .009, 1.6), 'lead').cuts(ball((.026, c + .096, .452), (.013, .010, .010)), .006); a, b = (lid.fall((0, 1.21, z), (0, -1, 0), .5) + X(0, .006, 0) for z in (.10, -.28)); lid.add(limb(a, b, .010), 'lead').add(limb(a * .8 + b * .2 - X(.06, 0, 0), a * .8 + b * .2 + X(.06, 0, 0), .010), 'lead')  # the sword lies on the effigy, whatever its height
    lid.cut(union(limb((.50, .80, .56), (.10, 1.2, .74), .055), limb((-.46, .86, -.50), (-.30, 1.1, -.74), .045)), .008); lid.cut(path([(-.44, y + .05, .26), (-.20, y + .10, .22), (.02, y + .14, .30), (.20, y + .10, .20), (.44, y + .05, .28)], [.008, .007, .006, .007, .008], 6), .003, 'lead')
    for x in (-.34, .34): lid.add(ring((x, y + .01, .705), (1, 0, .0), .050, .011), 'lead').add(ball((x, y + .045, .70), (.020, .020, .024)), 'lead')
    # hands on the rim, from inside
    arms = Piece('manos', .0044, (-.40, .55, .10), (.40, 1.0, .82), 6500, 'Pelvis', blend=.01)
    for s, w in ((1, 1.), (-1, .8)):
        b = X(.21 * s, .885, .60); arms.add(path([(.13 * s, .60, .34), (.17 * s, .76, .46), b + X(0, .010, -.05)], [.026, .021, .018]), 'wrap').add(ball(b + X(0, .022, -.02), (.034, .014, .036)), 'bone', None, .01)
        for j in range(4): x = (j - 1.5) * .017; arms.add(path([b + X(x, .024, .0), b + X(x * 1.15, .034, .045), b + X(x * 1.2, .010, .098), b + X(x * 1.2, -.035, .104)], [.0085, .0078, .0072, .0042]), 'bone', None, .003)
    return [body, lid, arms]
