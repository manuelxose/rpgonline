"""The clips the game asks of an enemy (DUR in render/art/character.ts), on the pose language of clip_rig.py.

Hands, hips and feet are written in Kael's metres and fitted to each body: arm reach for the hands, leg length for hips and feet.
STYLE of a creature: stance, stoop (degrees), crouch, sway, wide, step (seconds of a walk cycle), robe, jaw (degrees when it roars), lie (hip height once fallen), dangle {bone: (spring, gain)}, over {clip: {key: overrides}}.
"""
import math
import numpy as np
import clip_rig as R
from clip_rig import V, unit

DUR = dict(door=(.78, .44), chest=(.9, .5), lever=(.72, .47), potion=(.94, .6), heavy=(1.12, .55), critical=(.96, .48), stagger=(.66, .13), knockback=(.8, .22), phase=(1.45, .53), entrance=(1.6, .6), melee=(.85, .42), ranged=(1, .62), cast=(1, .55), hit=(.45, .1),
           hand_over=(1.5, .5), afraid=(1.6, .3), help_start=(.7, .5), help_end=(.7, .5), unveil=(1.7, .5), calm=(4.2, .5),
           block=(.6, .25), dodge=(.55, .2), heal=(.9, .5), interact=(.8, .45), death=(1.2, .5), revive=(1, .8), victory=(1.4, .4), select=(.45, .2), roar=(1.5, .5))
KAEL = dict(shoulder=V(.153, .219, 0), arm=.329, leg=.527)
TAU = math.tau; sin, cos = math.sin, math.cos
add = lambda a, *b: tuple(x + y for x, y in zip(a, b))

N = dict(p=(0, 0, 0), pr=(0, 0, 0), s=(0, 0, 0), look=(0, 0), nod=0, r=(-.19, -.07, .07), l=(.19, -.07, .07), er=(-.7, -.5, -.6), el=(.7, -.5, -.6), w=(0, .5, .8), ws=(1, 0, 0), v=(0, 1, .2), vz=(0, 0, 1), g=0, go=0, k=0, fr=(-.11, -.05, 0, 0, -12), fl=(.11, .06, 0, 0, 12), draw=0, wind=0, jaw=0)
STANCE = {
    'shield': {**N, 'p': (0, -.035, 0), 'pr': (0, -22, 0), 's': (3, 4, 0), 'r': (-.17, -.02, .19), 'w': (.12, .9, .42), 'ws': (0, 0, 1), 'l': (.1, .08, .235), 'v': (0, 1, .05), 'vz': (.15, 0, 1), 'k': 1, 'fr': (-.16, -.12, 0, 0, -38), 'fl': (.11, .13, 0, 0, 4)},
    'maul': {**N, 'p': (0, -.05, 0), 'pr': (0, -18, 0), 's': (6, 6, 0), 'r': (-.09, .05, .23), 'w': (-.62, .72, .3), 'ws': (.3, 0, 1), 'g': 1, 'go': -.14, 'l': (.05, 0, .2), 'fr': (-.18, -.12, 0, 0, -34), 'fl': (.15, .13, 0, 0, 10)},
    'claws': {**N, 'p': (0, -.07, 0), 'pr': (4, -8, 0), 's': (10, 0, 0), 'r': (-.23, .0, .17), 'l': (.23, -.02, .15), 'er': (-1, -.1, -.5), 'el': (1, -.1, -.5), 'w': (.35, .3, .9), 'ws': (0, 0, 1), 'v': (-.35, .3, .9), 'fr': (-.17, -.1, 0, 0, -26), 'fl': (.17, .1, 0, 0, 22)},
    'caster': {**N, 'p': (0, -.012, 0), 'pr': (0, -7, 0), 's': (1, 0, 0), 'r': (-.18, .04, .17), 'w': (.1, .99, .1), 'ws': (0, 0, 1), 'l': (.14, .02, .19), 'v': (-.3, .5, .8), 'vz': (0, 1, 0), 'fr': (-.1, -.04, 0, 0, -16), 'fl': (.1, .06, 0, 0, 10)},
    'spear': {**N, 'p': (0, -.05, 0), 'pr': (0, -34, 0), 's': (6, 6, 0), 'r': (-.17, -.02, .1), 'w': (.22, .22, .95), 'ws': (0, 1, 0), 'g': 1, 'go': .2, 'l': (.08, .02, .26), 'fr': (-.18, -.16, 0, 0, -46), 'fl': (.11, .16, 0, 0, 4)},
    'bow': {**N, 'p': (0, -.03, 0), 'pr': (0, -40, 0), 's': (4, -10, 0), 'l': (.1, .06, .26), 'v': (.05, .98, .2), 'vz': (0, 0, 1), 'r': (-.15, -.02, .16), 'w': (0, .3, .95), 'fr': (-.16, -.13, 0, 0, -56), 'fl': (.1, .13, 0, 0, -6)},
}


def strikes(st, b):
    """Wind-up, contact and follow-through of the three blows of each stance."""
    a = lambda k, *o: add(b[k], *o); fl, fr = b['fl'], b['fr']; lunge = dict(fl=add(fl, .01, .15, 0, 0, 0))
    chop = [dict(p=(0, -.01, -.05), pr=(-6, -34, 0), s=(-14, -18, 0), look=(-4, 0), r=(-.13, .44, .02), er=(-1, .2, .2), w=(-.1, .45, -.9), ws=(0, .9, .45)), dict(**lunge, p=(0, -.12, .1), pr=(10, -10, 0), s=(26, 12, 0), look=(10, 0), r=(-.02, .04, .33), er=(-.7, -.4, -.4), w=(.05, -.12, 1), ws=(0, -1, -.1)), dict(p=(0, -.14, .1), pr=(12, -8, 0), s=(32, 16, 0), r=(.02, -.1, .29), w=(.1, -.6, .8))]
    if st == 'shield': return dict(
        melee=[dict(p=(-.02, -.05, -.05), pr=(-2, -42, 0), s=(-4, -26, -4), r=(-.24, .33, -.02), er=(-1, 0, -.4), w=(-.25, .75, -.62), ws=(.3, .5, .8)), dict(**lunge, p=(.01, -.08, .1), pr=(5, -6, 0), s=(12, 22, 6), r=(0, .12, .31), er=(-.7, -.5, -.6), w=(.3, .12, .95), ws=(.5, -.8, -.1)), dict(pr=(6, 4, 0), s=(16, 34, 6), r=(.13, -.05, .22), er=(-.7, -.2, -.3), w=(.85, -.45, .25))],
        heavy=chop, critical=[dict(p=(-.03, -.08, -.08), pr=(2, -50, 0), s=(8, -20, 0), r=(-.26, .06, -.06), er=(-.6, 0, -1), w=(.1, .1, 1), ws=(0, 1, 0), l=(.08, .16, .26)), dict(fl=add(fl, 0, .2, 0, 0, 0), p=(.02, -.12, .16), pr=(8, 2, 0), s=(14, 32, 0), r=(-.02, .16, .36), w=(-.1, .02, 1), l=(.2, .02, .05)), dict(p=(.02, -.12, .17), r=(-.01, .15, .37))])
    if st in ('maul', 'spear'):
        sweep = [dict(p=(-.02, -.07, -.04), pr=(0, -46, 0), s=(4, -40, 0), r=(-.2, .16, .06), w=(-.9, .35, -.3), ws=(0, 0, 1), go=-.12), dict(**lunge, p=(.01, -.1, .08), pr=(6, -4, 0), s=(14, 10, 0), r=(-.05, .06, .31), w=(.05, .02, 1), ws=(1, 0, 0)), dict(pr=(6, 16, 0), s=(16, 40, 0), r=(.12, .0, .25), w=(.9, -.1, .4), ws=(.3, 0, -1))]
        over = [dict(p=(0, 0, -.06), pr=(-8, -20, 0), s=(-20, -6, 0), look=(-6, 0), r=(-.05, .46, .06), er=(-1, .3, .2), el=(1, .2, .2), w=(0, .35, -.95), ws=(0, .95, .3), go=-.1), dict(**lunge, p=(0, -.15, .1), pr=(12, -8, 0), s=(34, 4, 0), look=(14, 0), r=(-.02, .02, .33), er=(-.7, -.4, -.4), el=(.7, -.4, -.4), w=(0, -.35, .95), ws=(0, -1, -.3)), dict(p=(0, -.17, .1), s=(37, 4, 0), r=(-.02, -.02, .32), w=(0, -.42, .9))]
        poke = [dict(p=(-.03, -.07, -.09), pr=(0, -52, 0), s=(6, -8, 0), r=(-.21, .02, .0), go=.22), dict(**lunge, p=(.02, -.12, .15), pr=(8, -16, 0), s=(14, 26, 0), r=(-.06, .08, .29), w=(.02, .06, 1), go=.12), dict(p=(.02, -.12, .16), r=(-.05, .08, .3))]
        return dict(melee=poke, heavy=sweep, critical=[{**poke[0], 'p': (-.03, -.12, -.12)}, {**poke[1], 'p': (.02, -.15, .2), 'fl': add(fl, 0, .22, 0, 0, 0)}, poke[2]]) if st == 'spear' else dict(melee=sweep, heavy=over, critical=[{**over[0], 'pr': (-10, -40, 6), 'r': (-.14, .42, .02)}, {**over[1], 'r': (.02, .0, .33), 's': (32, 18, 0)}, over[2]])
    if st == 'claws':
        rake = [dict(p=(-.03, -.08, -.05), pr=(0, -30, 0), s=(0, -36, -6), r=(-.32, .3, -.02), er=(-1, .1, -.3), w=(-.3, .8, .2), l=(.2, .02, .2)), dict(**lunge, p=(.01, -.12, .11), pr=(10, 0, 0), s=(20, 20, 6), r=(-.02, .08, .33), er=(-1, .2, 0), w=(.6, -.1, .8), l=(.24, -.02, .02)), dict(pr=(10, 10, 0), s=(24, 36, 6), r=(.14, -.06, .24), w=(.9, -.4, .2))]
        slam = [dict(p=(0, 0, -.07), pr=(-10, 0, 0), s=(-24, 0, 0), look=(-10, 0), r=(-.14, .5, .04), l=(.14, .5, .04), er=(-1, .3, .3), el=(1, .3, .3), w=(0, .9, -.4), v=(0, .9, -.4), jaw=.7), dict(**lunge, p=(0, -.2, .1), pr=(16, 0, 0), s=(42, 0, 0), look=(14, 0), r=(-.09, .0, .34), l=(.09, .0, .34), er=(-1, 0, -.2), el=(1, 0, -.2), w=(.2, -.3, .9), v=(-.2, -.3, .9), jaw=1), dict(p=(0, -.22, .1), s=(45, 0, 0), jaw=.5)]
        return dict(melee=rake, heavy=slam, critical=[dict(p=(0, -.12, -.09), pr=(4, 0, 0), s=(6, 0, 0), r=(-.34, .2, .02), l=(.34, .2, .02), er=(-1, 0, -.3), el=(1, 0, -.3), w=(-.5, .6, .5), v=(.5, .6, .5), jaw=.6), dict(fl=add(fl, 0, .2, 0, 0, 0), p=(0, -.12, .17), pr=(14, 0, 0), s=(24, 0, 0), look=(4, 0), r=(-.07, .12, .34), l=(.07, .12, .34), w=(.7, 0, .7), v=(-.7, 0, .7), jaw=1), dict(p=(0, -.13, .17), r=(.02, .02, .3), l=(-.02, .06, .32), jaw=.6)])
    if st == 'bow':
        return dict(melee=[dict(l=(.16, .2, .06), v=(.5, .8, -.2), s=(0, 20, 0)), dict(**lunge, l=(-.02, .12, .33), v=(-.6, .5, .6), s=(12, -24, 0), p=(0, -.07, .08)), dict(l=(-.08, .04, .28), s=(14, -34, 0))], heavy=chop, critical=chop)
    return dict(melee=[dict(p=(-.01, -.03, -.04), pr=(0, -24, 0), s=(-4, -20, 0), r=(-.23, .24, .02), w=(-.2, .9, -.35)), dict(p=(.01, -.05, .07), pr=(4, -4, 0), s=(12, 20, 0), r=(-.02, .16, .33), w=(.15, .3, .95), l=(.2, -.02, .06)), dict(s=(14, 28, 0), r=(.05, .08, .3), w=(.5, .1, .85))],
                heavy=[dict(p=(0, .0, -.04), pr=(-4, 0, 0), s=(-16, 0, 0), look=(-10, 0), r=(-.14, .46, .08), l=(.17, .44, .08), er=(-1, .2, 0), el=(1, .2, 0), w=(0, 1, -.1), v=(0, .9, .4)), dict(p=(0, -.09, .05), pr=(6, 0, 0), s=(24, 0, 0), look=(8, 0), r=(-.09, .06, .33), l=(.1, .06, .34), w=(0, .75, .65), v=(0, -.2, 1)), dict(p=(0, -.1, .05), s=(27, 0, 0), l=(.13, .0, .32))],
                critical=[dict(p=(0, -.02, -.05), s=(-8, 26, 0), r=(-.2, .1, .1), l=(.24, .34, .0), el=(1, .3, -.2), v=(0, 1, 0)), dict(p=(0, -.06, .07), s=(14, -26, 0), l=(.02, .16, .37), v=(-.2, .1, 1), r=(-.24, .04, .04)), dict(s=(16, -30, 0), l=(-.03, .13, .36))])


def human(cr, fps):
    y = {**dict(stance='claws', stoop=0, crouch=0, sway=1, wide=1, step=.84, robe=False, jaw=0, lie=.1, stiff=0, dangle={}, over={}), **cr.STYLE}; J = {k: np.array(v, float) for k, v in cr.J.items()}
    for b, p in R.PARENT.items():
        if b in J: R.OFF[b] = J[b] - (J[p] if p else 0)
    R.GRIP = True; R.ANKLE = J['FootL'][1]; st = y['stance']; b = {**STANCE[st], **y.get('pose', {})}
    far = lambda *n: sum(np.linalg.norm(R.OFF[i]) for i in n); arm, leg = far('ForearmL', 'HandL') / KAEL['arm'], far('ShinL', 'FootL') / KAEL['leg']; S = J['ArmL'] - J['Chest']
    fallen = (y['lie'] - J['Pelvis'][1]) / leg; out = {}

    def fit(q):
        q = {**q}; q['p'] = np.array(q['p'], float) * leg - (0, y['crouch'], 0); q['s'] = np.array(q['s'], float) + (y['stoop'] * (1 - q.get('flat', 0)), 0, 0); q['look'] = np.array(q['look'], float) + (y['stoop'] * .35 * (1 - q.get('flat', 0)), 0)
        for h, k in (('r', -1), ('l', 1)): m = V(k, 1, 1); q[h] = S * m + (np.array(q[h], float) - KAEL['shoulder'] * m) * arm
        for h in ('fr', 'fl'): f = np.array(q[h], float); f[:3] *= leg; f[0] *= y['wide']; q[h] = f
        q['go'] = q['go'] * arm; return q
    def keep(name, poses, loop):
        solved = R.bake([fit(q) for q in poses], loop, fps); frames = []
        for at, (q, (L, pel, _, _)) in enumerate(zip(poses, solved)):
            G = L['Pelvis'] @ L['Spine'] @ L['Chest']; lean = max(0, min(50, math.degrees(math.atan2(G[2, 1], G[1, 1])))) * (1 - q.get('flat', 0)); L['Cape'] = R.euler((-lean * .22, 0, 0)) @ L['Cape']; L['Hem'] = R.euler((-lean * .45, 0, 0)) @ L['Hem']  # cloth hangs plumb
            L['Jaw'] = R.euler((q['jaw'] * y['jaw'], 0, 0))
            for n, (src, gain) in y['dangle'].items(): m = L[src]; L[n] = R.rot(V(m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1]) + 1e-9, gain * math.degrees(math.acos(np.clip((np.trace(m) - 1) / 2, -1, 1))))
            u = at / max(len(poses) - 1, 1); wide_ = dict(run=.75, roar=1.1, phase=1.15, entrance=1, victory=1.05, heavy=.8, critical=.9, melee=.45, ranged=.7, cast=.9, dodge=.7, knockback=.8, stagger=.6, hit=.4, block=.0, select=.5).get(name, .2); o = wide_ if loop else .2 + (wide_ - .2) * sin(math.pi * min(u * 1.12, 1)) ** .6; o = .2 + .45 * min(u * 1.4, 1) if name == 'death' else .65 - .45 * u if name == 'revive' else o
            for ch in getattr(cr, 'WINGS', []):  # wings of those who also walk: half folded, spread for the great moments
                s = 1 if ch[0].endswith('L') else -1; flap = 5 * sin(TAU * u * 2) if name == 'idle' else 20 * sin(TAU * u * 2) if name == 'run' else 4 * sin(TAU * u) if loop else 22 * sin(TAU * u * 2) * o * (name not in ('death', 'revive'))
                for i, n in enumerate(ch): L[n] = R.euler((0, s * ((1 - o) * y.get('fold', 60) * (1., -1.75, 1.35, .3)[i] + 34 * o * (i == 0)),  # open, they still sweep behind the elbows
                                                                              s * (flap * (1, .5, .4, .3)[i] + (1 - o) * (26, -14, 0, 0)[i])))
            frames.append({**{n: R.quat(L[n]) for n in cr.BONES if n in L}, '@Pelvis': pel - R.OFF['Pelvis']})
        out[name] = frames
    def act(name, *keys, end=None, start=None):
        """keys: (fraction, overrides, ease); None goes back to the stance."""
        ks = [(0, start or b, 'io')]
        for i, (f, o, e) in enumerate(keys): ks.append((f, dict(b) if o is None else {**ks[-1][1], **o, **(y['over'].get(name, {}).get(i, {}) if name not in hits else {})}, e))
        if ks[-1][0] < 1: ks.append((1, end or b, 'io'))
        keep(name, R.sample(ks, DUR[name][0], fps), False)
    def cycle(name, dur, fn): n = round(dur * fps); keep(name, [fn(i / n) for i in range(n + 1)], True)

    w = y['sway']
    def idle(f):
        br, sw = sin(TAU * f * 2), sin(TAU * f); return {**b, 'p': add(b['p'], .012 * sw * w, -.004 - .005 * br, .004 * cos(TAU * f)), 'pr': add(b['pr'], 0, 1.6 * sw * w, 1.2 * sw * w), 's': add(b['s'], 1.6 * br, -1.6 * sw * w, -1.3 * sw * w), 'look': add(b['look'], 1.2 * br, 7 * sin(TAU * f + 1) * w), 'nod': 2.5 * sin(TAU * f + 2) * w, 'r': add(b['r'], 0, .008 * br, .005 * sw), 'l': add(b['l'], 0, .008 * br, 0), 'wind': 2 + 2 * sw, 'jaw': .12 + .08 * br}
    cycle('idle', 4, idle)

    def temper(name, dur, q, breath, shake):
        """A stance a keeper holds instead of idling (gauge.ts): breath in degrees of chest, shake in metres of hand."""
        def fn(f):
            br = sin(TAU * f); sh = shake * (sin(TAU * f * 7) + .6 * sin(TAU * f * 11 + 1)); z = {**b, **q}
            return {**z, 'p': add(z['p'], 0, -.006 * br * breath / 3, 0), 's': add(z['s'], breath * br, .5 * sh * 100, 0), 'look': add(z['look'], -breath * .5 * br, 0), 'r': add(z['r'], sh, .012 * br, 0), 'l': add(z['l'], sh, .012 * br, 0)}
        cycle(name, dur, fn)
    if getattr(cr, 'TEMPERS', False):
        temper('channel', 2.4, dict(p=(0, -.03, .02), pr=(-4, -8, 0), s=(-12, 0, 0), look=(-16, 0), r=(-.05, .30, .27), er=(-1, -.2, -.3), el=(1, -.3, -.3), w=(-.10, .97, .22), ws=(0, 0, 1), go=-.24, jaw=.5), 2.2, .0045)
        temper('overheat', 1.2, dict(p=add(b['p'], 0, -.07, .02), pr=add(b['pr'], 8, 0, 0), s=add(b['s'], 16, 0, 0), look=(-12, 0), jaw=1), 5., .003)
        temper('exposed', 3., dict(p=(0, -.36, .02), pr=(6, -10, 0), s=(30, 4, 6), look=(30, 12), r=(-.13, .14, .26), er=(-1, -.3, -.2), w=(-.06, 1, -.04), ws=(0, 0, 1), g=0, l=(.17, -.16, .13), el=(1, -.2, -.6), v=(0, -.6, .8), fr=(-.13, -.30, -.01, 50, -14), fl=(.15, .22, 0, 0, 14), jaw=.7), 3.4, .0008)

    def gait(name, dur, speed, hold, lift, crouch, lean, bob):
        dist = speed * dur / leg; half = dist * hold / 2; robe = y['robe']; lift *= .55 if robe else 1; swing = .55 if b['g'] or b['k'] else 1.
        def foot(f, k):
            f %= 1; x = k * .085; heel = lambda u: max(0, (u - .72) / .28) ** 1.5
            if f < hold: u = f / hold; return (x, half - 2 * half * u, heel(u) * .035, 22 * heel(u) - 14 * max(0, 1 - u / .16), k * 8)
            u = (f - hold) / (1 - hold); e = u * u * (3 - 2 * u); return (x, -half + 2 * half * e, lift * sin(math.pi * u ** .85) + .035 * (1 - u) ** 3, 22 * (1 - u) ** 2 - 14 * u ** 4 + 18 * sin(math.pi * u) * (name == 'run'), k * 8)
        def fn(f):
            c, s = cos(TAU * f), sin(TAU * f); yaw = 9 * c * (1.4 if name == 'run' else 1); q = {**b, 'fr': foot(f, -1), 'fl': foot(f + .5, 1), 'wind': 14 if name == 'run' else 8, 'jaw': .3 if name == 'run' else .12}
            q['p'] = (-.018 * sin(TAU * f + .5) * w, -crouch - bob * cos(2 * TAU * f - .5), 0); q['pr'] = (lean * .35, yaw, 2.6 * s * w); q['s'] = (lean * .65 + b['s'][0] * .5, -yaw * 1.7, -2.4 * s * w); q['look'] = (lean * .15, 0); q['nod'] = 2 * s * w
            q['r'] = add(b['r'], 0, .02 * abs(c), -.075 * c * swing); q['l'] = add(b['l'], 0, .02 * abs(c), .085 * c * swing); return q
        cycle(name, dur, fn)
    t = y['step']; gait('walk', t, 1.1, .6, .065, .03, 4, .018); gait('run', t * .69, 2.1, .4, .15, .055, 14, .024)

    hits = {n: [{**q, **y['over'].get(n, {}).get(i, {})} for i, q in enumerate(blow)] for n, blow in strikes(st, b).items()}
    def aimed(q, o):
        """From contact on the weapon is aimed in the world, not in the chest: hips and chest have turned."""
        q = {**q, **o}; s = np.array(q['s'], float) + (y['stoop'], 0, 0); turn = R.euler(q['pr']) @ R.euler(s * .4) @ R.euler(s * .6); return {**o, **{k: tuple(turn.T @ V(*o[k])) for k in ('w', 'ws', 'v', 'vz') if k in o}}
    for name in ('melee', 'heavy', 'critical'):
        hit = DUR[name][1]; wind, blow, after = hits[name]; blow, after = aimed({**b, **wind}, blow), aimed({**b, **wind, **blow}, after)
        act(name, (hit * .52, wind, 'dec'), (hit * .74, {}, 'lin'), (hit, blow, 'acc'), (hit + .045, {}, 'lin'), (hit + .17, after, 'dec'), (hit + .28, {}, 'lin'), (1, None, 'io'))
    if st == 'bow':
        aim = dict(pr=(0, -62, 0), s=(0, -20, 0), look=(0, 0), l=(.2, .24, .3), v=(0, 1, 0), vz=(0, 0, 1)); act('ranged', (.2, {**aim, 'r': (.02, .2, .3)}, 'io'), (.5, {**aim, 'r': (-.13, .24, .05), 'er': (-1, .3, -.4), 'draw': 1}, 'dec'), (.61, {'draw': 1}, 'lin'), (.64, {'draw': 0, 'r': (-.2, .24, -.02)}, 'acc'), (.8, {}, 'lin'), (1, None, 'io'))
    else: act('ranged', (.34, dict(p=(-.02, -.05, -.06), pr=(-4, -36, 0), s=(-10, -26, 0), r=(-.25, .36, -.06), er=(-1, 0, -.3), w=(-.1, .7, -.7), l=(.14, .16, .28), g=0, jaw=.4), 'dec'), (.48, {}, 'lin'), (.62, dict(fl=add(b['fl'], 0, .12, 0, 0, 0), p=(.01, -.08, .1), pr=(6, 0, 0), s=(16, 26, 0), r=(-.02, .22, .37), w=(.1, .2, 1), l=(.22, 0, .02), jaw=.8), 'acc'), (.76, dict(r=(.04, .06, .33), s=(20, 32, 0)), 'dec'), (1, None, 'io'))
    act('cast', (.34, dict(p=(0, -.02, -.03), pr=(-2, 0, 0), s=(-12, 0, 0), look=(-12, 0), r=(-.24, .34, .1), l=(.24, .34, .1), er=(-1, 0, -.3), el=(1, 0, -.3), w=(-.15, 1, .1), v=(.1, .9, .4), g=0, jaw=.6), 'dec'), (.46, {}, 'lin'), (.55, dict(p=(0, -.07, .06), pr=(4, 0, 0), s=(14, 0, 0), look=(2, 0), r=(-.1, .2, .34), l=(.1, .2, .36), w=(-.05, .8, .6), v=(0, .1, 1), jaw=1), 'acc'), (.76, {}, 'lin'), (1, None, 'io'))
    act('hit', (.1, dict(p=add(b['p'], .01, -.02, -.05), pr=add(b['pr'], -7, 14, 3), s=add(b['s'], -15, 16, 6), look=(-14, 16), r=add(b['r'], -.03, .05, -.05), l=add(b['l'], .03, .05, -.06), jaw=.7), 'dec'), (.45, dict(s=add(b['s'], 7, 4, 0), look=(8, 4), jaw=.2), 'io'))
    back = .08 if y['robe'] else .13; fr, fl = b['fr'], b['fl']
    act('stagger', (.13, dict(p=add(b['p'], .02, -.03, -back * .7), pr=add(b['pr'], -10, 24, 6), s=add(b['s'], -22, 22, 9), look=(-20, 30), r=add(b['r'], -.09, .08, -.07), l=add(b['l'], .1, .1, -.1), g=0, jaw=1), 'dec'), (.36, dict(p=add(b['p'], .02, -.08, -back * 1.25), fr=add(fr, -.02, -back, 0, 0, 0), s=add(b['s'], 18, 6, 2), look=(14, 8), r=add(b['r'], -.02, -.05, .02), l=add(b['l'], .02, -.05, .02)), 'io'), (.8, dict(fr=add(fr, 0, -back * .4, .04, 8, 0), p=add(b['p'], 0, -.03, -back * .2), g=b['g']), 'io'))
    act('knockback', (.22, dict(p=add(b['p'], 0, -.05, -.09), pr=add(b['pr'], -22, 6, 0), s=add(b['s'], -26, 6, 0), look=(12, 0), r=add(b['r'], -.09, .14, .06), l=add(b['l'], .1, .16, .04), g=0, fl=add(fl, 0, .06, .07, -24, 0), jaw=1), 'dec'), (.5, dict(p=add(b['p'], 0, -.15, -.05), pr=add(b['pr'], 12, 0, 0), s=add(b['s'], 32, 0, 0), look=(20, 0), fr=add(fr, -.03, -back, 0, 0, 0), fl=add(fl, .02, .02, 0, 0, 0), r=add(b['r'], -.03, -.04, .04), l=add(b['l'], .06, -.06, 0)), 'io'), (.72, dict(s=add(b['s'], 14, 0, 0), g=b['g'], l=b['l']), 'io'))
    guard = dict(l=(0, .24, .27), vz=(0, .1, 1), v=(0, 1, -.1), r=add(b['r'], -.03, -.02, -.12)) if b['k'] else dict(r=(-.13, .24, .26), w=(1, .12, .1), go=.24, ws=(0, 1, 0)) if b['g'] else dict(r=(-.03, .24, .28), l=(.05, .2, .3), er=(-1, -.5, 0), el=(1, -.5, 0), w=(.7, .7, .1), v=(-.7, .7, .1))
    act('block', (.25, dict(**guard, p=add(b['p'], 0, -.06, .02), s=add(b['s'], 8, -4, 0), look=(4, 0)), 'dec'), (.36, dict(p=add(b['p'], 0, -.08, -.05), s=add(b['s'], 0, 0, 0)), 'dec'), (.62, dict(p=add(b['p'], 0, -.05, 0)), 'io'))
    act('dodge', (.2, dict(p=add(b['p'], -back * .75, -.09, -.04), pr=add(b['pr'], -4, 22, 10), s=add(b['s'], 4, 16, 16), look=(4, -6), fr=add(fr, -back * .9, -.02, 0, 0, 0)), 'dec'), (.55, dict(p=add(b['p'], -back * .7, -.06, -.02), s=add(b['s'], 8, 6, 5), pr=add(b['pr'], 0, 8, 3)), 'io'), (.8, dict(fr=add(fr, -back * .3, 0, .04, 6, 0), p=add(b['p'], -back * .2, -.02, 0)), 'io'))
    act('heal', (.3, dict(p=add(b['p'], 0, -.05, 0), s=(20, 0, 0), look=(26, 0), r=(-.05, .1, .17), l=(.05, .12, .16), g=0, w=(.3, .9, .2), v=(-.3, .9, .2)), 'io'), (.5, dict(p=(0, 0, 0), s=(-10, 0, 0), look=(-16, 0), r=(-.27, .12, .16), l=(.27, .12, .16), jaw=.6), 'dec'), (.74, {}, 'lin'))
    reach = lambda y0, z, bend: dict(p=add(b['p'], 0, -.03 - bend * .004, .05), s=(6 + bend, -18, 0), look=(8 + bend * .6, 0), l=(.06, y0, z), v=(0, .4, .9), g=0)
    act('interact', (.45, reach(.12, .33, 8), 'io'), (.62, {}, 'lin')); act('door', (.3, reach(.14, .24, 4), 'io'), (.44, dict(**{**reach(.15, .35, 10), 'p': (0, -.07, .13)}, r=(-.08, .13, .3), fl=add(fl, 0, .1, 0, 0, 0)), 'acc'), (.62, {}, 'lin'))
    act('chest', (.4, dict(**{**reach(.02, .33, 34), 'p': (0, -.24, .06)}, r=(-.1, .02, .32), fl=add(fl, 0, .06, 0, 0, 0)), 'io'), (.62, dict(l=(.08, .14, .3), r=(-.08, .14, .3), s=(26, 0, 0)), 'dec')); act('lever', (.3, reach(.26, .3, 0), 'io'), (.47, dict(l=(.06, .0, .3), s=(26, -10, 0), p=(0, -.1, .06)), 'acc'), (.62, {}, 'lin'))
    act('potion', (.4, dict(l=(.03, .2, .2), v=(0, .8, .6), look=(-6, 0), g=0), 'io'), (.6, dict(l=(.02, .3, .15), v=(0, -.3, 1), s=(-8, 0, 0), look=(-22, 0), jaw=.8), 'io'), (.76, {}, 'lin'))
    wide = dict(r=(-.36, .2, .04), l=(.36, .2, .04), er=(-1, -.2, -.4), el=(1, -.2, -.4), w=(-.6, .7, .3), v=(.6, .7, .3), g=0); gather = dict(p=add(b['p'], 0, -.13, 0), pr=(6, 0, 0), s=(34, 0, 0), look=(34, 0), r=(-.08, .02, .2), l=(.08, .02, .2), w=(.3, .8, .4), v=(-.3, .8, .4), jaw=0)
    act('phase', (.34, gather, 'io'), (.44, dict(s=(37, 0, 0)), 'lin'), (.53, dict(**{**wide, 'r': (-.36, .32, .06), 'l': (.36, .32, .06)}, p=(0, -.02, .02), pr=(-6, 0, 0), s=(-18, 0, 0), look=(-22, 0), jaw=1), 'acc'), (.8, dict(s=(-14, 0, 0)), 'lin'))
    act('roar', (.28, dict(p=add(b['p'], 0, -.04, -.04), pr=(-2, 0, 0), s=(-12, 0, 0), look=(10, 0), r=(-.24, .06, .1), l=(.24, .06, .1), g=0, jaw=.1), 'io'), (.5, dict(**wide, p=add(b['p'], 0, -.05, .05), pr=(8, 0, 0), s=(16, 0, 0), look=(-10, 0), nod=6, jaw=1), 'acc'), (.62, dict(nod=-6, s=(18, 4, 0)), 'io'), (.76, dict(nod=4, s=(16, -4, 0)), 'io'))
    act('entrance', (.3, dict(p=add(b['p'], 0, -.17, 0), s=(38, 0, 0), look=(42, 0)), 'lin'), (.6, dict(p=(0, 0, 0), pr=b['pr'], s=(-8, 0, 0), look=(-8, 0), **({} if b['g'] else dict(r=(-.24, .3, .12), w=(-.1, 1, .1))), jaw=.8), 'io'), (.76, dict(jaw=.4), 'lin'), start={**b, 'p': add(b['p'], 0, -.2, 0), 's': (44, 0, 0), 'look': (48, 0)})
    act('victory', (.22, dict(p=add(b['p'], 0, -.06, 0), s=(10, 0, 0)), 'io'), (.4, dict(p=(0, .0, 0), pr=(-2, 0, 0), s=(-12, -8, 0), look=(-14, 0), r=(-.18, .5, .06), er=(-1, 0, 0), w=(-.1, 1, .1), l=(.24, .06, .14), g=0, jaw=.9), 'dec'), (.72, dict(r=(-.17, .47, .08), jaw=.6), 'io'))
    act('select', (.2, dict(p=add(b['p'], 0, .02, 0), s=add(b['s'], -7, 0, 0), look=(-6, 0), jaw=.4), 'dec'))
    rest = dict(p=(0, fallen, .1), pr=(84, 0, 0), s=(0, 8, 0), look=(82, 46), r=(-.26, .36, .05), l=(.2, .3, .06), er=(-1, 0, 0), el=(1, 0, 0), w=(-.45, .9, .0), ws=(1, 0, 0), v=(.6, .8, 0), vz=(0, 0, -1), g=0, k=0, fr=(-.13, -.42, -.03, 72, -14), fl=(.12, -.40, -.03, 72, 16), jaw=.5, flat=1); b['flat'] = 0
    if y['robe']: rest.update(fr=(-.1, -.4, -.03, 72, -8), fl=(.09, -.4, -.03, 72, 8))
    knees = dict(p=(0, fallen * .56, .02), pr=(8, 0, 0), s=(26, 6, 0), look=(34, 10), r=add(b['r'], -.03, -.08, -.02), l=add(b['l'], .04, -.1, -.02), g=0, fr=(-.13, -.3, -.01, 52, -14), fl=(.12, -.28, -.01, 52, 14), jaw=.8)
    fall = [(.14, dict(p=add(b['p'], 0, -.03, -.07), pr=(-10, 10, 0), s=(-22, 12, 0), look=(-24, 14), g=0, jaw=1), 'dec'), (.5, knees, 'io'), (.6, dict(s=(30, 6, 0)), 'lin'), (.8, {**rest, 'p': (0, fallen * .985, .1)}, 'acc'), (.87, dict(p=(0, fallen * .97, .1), pr=(81, 0, 0)), 'dec'), (1, rest, 'io')]
    if getattr(cr, 'FOLK', False):  # those the heroes lead by the hand (render/escort.ts)
        bow = .4 if getattr(cr, 'BARE', False) else 1  # whoever shows a face keeps it in sight
        kneel = dict(p=(0, -.27, .05), pr=(10, -8, 0), s=(30, 0, 0), look=(26, 0), r=(-.07, -.16, .30), l=(.09, -.18, .30), er=(-1, -.2, -.3), el=(1, -.2, -.3), w=(0, .3, 1), v=(0, .3, 1), fr=(-.10, -.26, -.01, 46, -10), fl=(.11, .12, 0, 0, 10)); brow = dict(er=(-1, .1, -.2), el=(1, .1, -.2), w=(.35, .9, -.1), v=(-.35, .9, -.1))
        act('hand_over', (.32, dict(s=(24, 0, 0), look=(30, 0), p=add(b['p'], 0, -.03, .01)), 'io'), (.5, {}, 'lin'), (.78, dict(s=(2, 0, 0), look=(-4, 0), p=b['p']), 'io'))
        act('afraid', (.14, dict(**brow, p=(0, -.12, -.03), pr=(6, 14, 0), s=(30, 10, 0), look=(34 * bow, 14), r=(-.09, .22 + .08 * bow, .17), l=(.08, .23 + .08 * bow, .16)), 'dec'), (.34, dict(s=(33, 12, 2)), 'io'), (.48, dict(s=(29, 9, -2)), 'io'), (.70, dict(s=(20, -4, 0), look=(4, -20), p=(0, -.07, 0)), 'io'))
        act('help_start', end={**b, **kneel}); act('help_end', start={**b, **kneel})
        cycle('help', 2.4, lambda f: {**b, **kneel, 'r': add(kneel['r'], 0, .014 * sin(TAU * f), .012 * cos(TAU * f)), 'l': add(kneel['l'], 0, -.014 * sin(TAU * f), .010 * sin(TAU * f)), 's': (30 + 2 * sin(TAU * f), 3 * sin(TAU * f), 0)})
        act('unveil', (.30, dict(**{**brow, 'w': (.85, .5, -.05), 'v': (-.85, .5, -.05)}, s=(2, 0, 0), look=(16, 0), r=(-.105, .30, .10), l=(.105, .30, .10)), 'io'), (.42, dict(look=(8, 0)), 'lin'), (.62, dict(s=(-3, 0, 0), look=(-8, 0), r=(-.15, .22, .02), l=(.15, .22, .02)), 'io'), (1, dict(look=(-3, 0), s=(0, 0, 0), **{n: b[n] for n in ('r', 'l', 'er', 'el', 'w', 'v')}), 'io'), end={**b, 'look': (-3, 0), 's': (0, 0, 0)})
    if getattr(cr, 'QUELL', False):  # he holds a fire down with his bare hands, and it takes all he has
        up = dict(p=(0, -.02, -.02), pr=(-3, 0, 0), s=(-10, 0, 0), look=(-14, 0), r=(-.31, .40, .19), l=(.31, .40, .19), er=(-1, -.2, -.2), el=(1, -.2, -.2), w=(-.15, .85, .5), v=(.15, .85, .5), g=0, jaw=.3)
        down = dict(p=(0, -.36, -.03), pr=(4, 0, 0), s=(27, 3, 2), look=(24, 5), r=(-.10, -.13, .25), l=(.11, -.14, .24), er=(-1, -.1, -.5), el=(1, -.1, -.5), w=(.25, -.35, .9), v=(-.25, -.35, .9), g=0, jaw=.6, fr=(-.10, -.29, .02, 62, -8), fl=(.10, -.27, .02, 62, 8))
        act('calm', (.13, dict(p=(0, -.05, .01), s=(14, 0, 0), look=(12, 0), r=(-.15, .06, .24), l=(.15, .06, .24)), 'io'), (.30, up, 'dec'), (.36, dict(r=(-.315, .415, .18), l=(.315, .405, .185), s=(-12, 1, 0)), 'io'), (.42, dict(r=(-.305, .395, .195), l=(.305, .41, .19), s=(-9, -1, 0)), 'io'), (.48, dict(r=(-.315, .41, .18), l=(.315, .395, .19), s=(-12, 1, 0)), 'io'),
            (.55, dict(r=(-.29, .27, .30), l=(.29, .27, .30), s=(0, 0, 0), look=(-4, 0)), 'io'), (.62, dict(p=(0, -.07, .04), pr=(5, 0, 0), s=(12, 0, 0), look=(4, 0), r=(-.17, .10, .33), l=(.17, .10, .33), w=(-.05, .7, .7), v=(.05, .7, .7), jaw=.8), 'io'), (.70, dict(s=(16, 3, 2), look=(14, 6), r=(-.17, -.02, .20), l=(.18, -.03, .20)), 'io'), (.86, down, 'acc'), (.92, dict(s=(33, 4, 2), look=(32, 5)), 'dec'), (1, down, 'io'), end={**b, **down})
        def spent(f): br = sin(TAU * f); return {**b, **down, 'p': add(down['p'], 0, -.004 * br, 0), 's': add(down['s'], 3.4 * br, 0, 0), 'look': add(down['look'], -2 * br, 2 * sin(TAU * f + 1)), 'r': add(down['r'], 0, .010 * br, 0), 'l': add(down['l'], 0, .010 * br, 0)}
        cycle('spent', 2.8, spent)
    if 'faint' in y: fall.insert(3, (.72, y['faint'], 'acc'))  # half way down with the legs straight: a straight line from standing to lying folds the knees through a long skirt
    act('death', *fall); act('revive', (.38, knees, 'io'), (.8, dict(p=add(b['p'], 0, -.04, 0), pr=b['pr'], s=(-6, 0, 0), look=(-10, 0), fr=fr, fl=fl, flat=0), 'io'), start={**b, **rest})
    return {n: c for n, c in out.items() if n in getattr(cr, 'CLIPS', out)}


def clips(cr, fps):
    if getattr(cr, 'PLAN', 'biped') == 'biped': return human(cr, fps)
    import beasts; return beasts.clips(cr, fps)
