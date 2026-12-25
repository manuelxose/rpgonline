"""Shared clip library of the sixteen heroes: one skeleton, clips by weapon and by gesture (clip_rig.py is the pose language).

    pnpm blender art/scripts/hero_clips.py                         # art/blender/heroes/hero_clips.blend, clips GLB and clips.ts
    pnpm blender art/scripts/hero_clips.py -- --sheet <hero> <clip,clip…|all> [--weapon <item>]   # contact sheets, no export

Rules: feet that carry weight do not slide, every strike has wind-up, contact, follow-through and recovery, and mages and healers
keep their feet under the robe (offsets within ~.12 m of the stance).
"""
import bpy, os, sys, json, subprocess, math, numpy as np, mathutils
sys.path.insert(0, os.path.dirname(__file__))
from clip_rig import *
from bpy_extras import anim_utils

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FPS = 30
N = dict(p=(0, 0, 0), pr=(0, 0, 0), s=(0, 0, 0), look=(0, 0), nod=0, r=(-.19, -.07, .07), l=(.19, -.07, .07), er=(-.7, -.5, -.6), el=(.7, -.5, -.6),
         w=(0, .5, .8), ws=(1, 0, 0), v=(0, 1, .2), vz=(0, 0, 1), g=0, go=0, k=0, fr=(-.11, -.05, 0, 0, -12), fl=(.11, .06, 0, 0, 12), draw=0, wind=0)
def P(base, **o): return {**base, **o}
# Stances, one per weapon family: the idle, the guard every action starts from and returns to.
S = {
    'guard': P(N, p=(0, -.035, 0), pr=(0, -22, 0), s=(3, 4, 0), look=(0, 0), r=(-.17, .0, .2), w=(.12, .9, .42), ws=(0, 0, 1), l=(.1, .1, .235), v=(0, 1, .05), vz=(.15, 0, 1), k=1, fr=(-.16, -.12, 0, 0, -38), fl=(.11, .13, 0, 0, 4)),
    'axe': P(N, p=(0, -.05, 0), pr=(0, -20, 0), s=(6, 6, 0), r=(-.09, .06, .22), w=(-.62, .72, .3), ws=(.3, 0, 1), g=1, go=-.13, l=(.05, 0, .2), fr=(-.18, -.12, 0, 0, -36), fl=(.15, .13, 0, 0, 8)),
    'dagger': P(N, p=(0, -.085, .01), pr=(4, -24, 0), s=(14, 6, 0), look=(4, 0), r=(-.15, .05, .2), w=(.25, .35, .9), ws=(0, 1, 0), l=(.13, .1, .21), v=(-.3, .5, .8), vz=(1, 0, 0), fr=(-.17, -.16, .012, 14, -34), fl=(.12, .15, 0, 0, 4)),
    'bow': P(N, p=(0, -.02, 0), pr=(0, -28, 0), s=(2, 8, 0), look=(0, 4), r=(-.17, -.05, .12), w=(0, .4, .9), l=(.18, -.03, .17), v=(-.25, .86, .44), vz=(.5, -.2, .8), fr=(-.13, -.11, 0, 0, -48), fl=(.09, .1, 0, 0, 2)),
    'staff': P(N, p=(0, -.012, 0), pr=(0, 10, 0), s=(0, -2, 0), r=(-.21, .04, .15), er=(-.9, -.4, -.2), w=(-.04, 1, .03), l=(.16, -.03, .13), fr=(-.1, .0, 0, 0, -14), fl=(.1, .03, 0, 0, 14)),
    'mace': P(N, p=(0, -.02, 0), pr=(0, -14, 0), s=(2, 2, 0), r=(-.18, -.01, .17), w=(.1, .85, .5), ws=(0, 0, 1), l=(.11, .06, .225), v=(0, 1, 0), vz=(.2, 0, 1), k=1, fr=(-.12, -.05, 0, 0, -26), fl=(.1, .08, 0, 0, 6)),
    'hammer': P(N, p=(0, -.03, 0), pr=(0, -12, 0), s=(4, 2, 0), r=(-.1, .03, .21), w=(-.5, .78, .36), ws=(.2, 0, 1), g=1, go=-.12, fr=(-.13, -.05, 0, 0, -28), fl=(.12, .08, 0, 0, 8)),
    'crook': P(N, p=(0, -.015, 0), pr=(0, -8, 0), s=(2, 0, 0), r=(-.17, .07, .18), w=(.14, .98, .12), ws=(0, 0, 1), l=(.16, -.05, .12), fr=(-.11, -.04, 0, 0, -20), fl=(.1, .06, 0, 0, 10)),
    'hatchet': P(N, p=(0, -.055, .01), pr=(2, -26, 0), s=(8, 8, 0), r=(-.18, .03, .18), w=(.15, .7, .68), ws=(0, -1, 1), l=(.12, .1, .2), v=(0, 1, 0), fr=(-.17, -.14, 0, 0, -38), fl=(.12, .14, 0, 0, 4)),
    # the market's weapons (item_gear.py): crossbow and firearm, sling and net, spear and halberd, whatever is thrown
    'aim': P(N, p=(0, -.03, 0), pr=(0, -30, 0), s=(4, 6, 0), look=(2, 0), r=(-.12, .01, .14), er=(-.9, -.5, -.3), w=(.42, -.24, .87), ws=(0, 1, 0), g=1, go=.17, fr=(-.13, -.11, 0, 0, -44), fl=(.1, .1, 0, 0, 2)),
    'sling': P(N, p=(0, -.045, .01), pr=(2, -22, 0), s=(6, 8, 0), r=(-.21, -.06, .11), w=(-.06, -1, .12), ws=(1, 0, 0), l=(.13, .08, .2), v=(0, 1, 0), fr=(-.16, -.13, 0, 0, -36), fl=(.12, .13, 0, 0, 4)),
    'spear': P(N, p=(0, -.045, 0), pr=(0, -30, 0), s=(7, 6, 0), r=(-.12, .0, .1), er=(-1, -.3, -.4), w=(.5, .27, .83), ws=(0, 0, 1), g=1, go=.2, fr=(-.17, -.15, 0, 0, -42), fl=(.11, .15, 0, 0, 4)),
    'dart': P(N, p=(0, -.045, .01), pr=(2, -26, 0), s=(6, 8, 0), r=(-.21, .04, .13), w=(.16, .6, .78), ws=(0, -1, 1), l=(.12, .1, .2), v=(0, 1, 0), fr=(-.17, -.14, 0, 0, -38), fl=(.12, .14, 0, 0, 4)),
}
ROBED = {'staff', 'mace', 'hammer', 'crook'}
CLIPS = {}


def keep(name, frames, loop=False, hits=(), steps=(), swing=None, move=None):
    assert name not in CLIPS, name
    CLIPS[name] = dict(frames=frames, loop=loop, dur=(len(frames) - 1) / FPS, hits=list(hits), steps=list(steps), swing=swing, move=move)
# Where the weapon points when it lands, in degrees from straight ahead: hips and chest add their turn to `w`, and the pose alone hides it.
LANDS = dict(loose=(0,), sling_shot=(0,), thrust=(0,), fling=(0,), slash=(-14,), backslash=(16,), hew=(-10,), sweep=(4,), crook=(-34,), mace=(-4,), chop=(2,), stab=(4,), smite=(4,), bolt=(0,), bolt_sweep=(0,), lash=(0,), twin_hex=(4, -4))
def face(ks, hit, want):
    i = min(range(len(ks)), key=lambda j: abs(ks[j][0] - hit)); q = ks[i][1]; GC = solve(q, None)[4]; w = GC @ unit(np.array(q['w'], float))
    new = tuple(GC.T @ rot((0, 1, 0), want - np.degrees(np.arctan2(w[0], w[2]))) @ w); old = q['w']
    for j in range(i, len(ks)):
        if ks[j][1]['w'] != old: break
        ks[j] = (ks[j][0], {**ks[j][1], 'w': new}, ks[j][2])
def act(name, base, dur, *keys, hits=(), swing=None, end=None, loop=False):
    """keys: (fraction, overrides of the stance, ease). Fractions in hits and swing."""
    b = S[base] if isinstance(base, str) else base
    ks = [(0, b, 'io')]
    for f, o, e in keys: ks.append((f, {**ks[-1][1], **o} if o is not None else dict(b), e))
    if ks[-1][0] < 1: ks.append((1, end or b, 'io'))
    for h, want in zip(hits, LANDS.get(name, ())): face(ks, h, want)
    keep(name, sample(ks, dur, FPS), loop, [round(h * dur, 3) for h in hits], swing=swing and [round(x * dur, 3) for x in swing])
def cycle(name, dur, fn, **k):
    n = round(dur * FPS); keep(name, [fn(i / n) for i in range(n + 1)], True, **k)
add = lambda a, *b: tuple(x + y for x, y in zip(a, b))


def gait(name, st, dur, dist, hold, lift, crouch, lean, arms, bob=.018, rise=0, move=None):
    """One stride of both feet. Feet travel back at ground speed while they carry (`hold` of the cycle), so the floor never slips."""
    b = S[st]; v = dist; half = v * hold / 2; narrow = .075
    def foot(f, k):
        f %= 1
        if f < hold: u = f / hold; z = half - 2 * half * u; return (k * narrow, z + lean * .002, 0 + rise * 0, 22 * max(0, (u - .72) / .28) ** 1.5 - 16 * max(0, 1 - u / .16), k * 6, max(0, (u - .72) / .28) ** 1.5 * .035)
        u = (f - hold) / (1 - hold); e = u*u*(3-2*u)
        return (k * narrow, -half + 2 * half * e + lean * .002, lift * math.sin(math.pi * u ** .85) + .035 * (1 - u) ** 3, 22 * (1 - u) ** 2 - 16 * u ** 4 + 20 * math.sin(math.pi * u) * (dist > 1.2), k * 6, 0)
    def fn(f):
        q = {**b, 'pr': (lean * .35, 0, 0), 's': (lean * .65 + b['s'][0] * .4, 0, 0), 'look': (lean * .15, 0), 'wind': min(20, dist * 11)}
        sw = math.cos(math.tau * f)  # right foot lands at 0
        for k, off, key in ((-1, 0, 'fr'), (1, .5, 'fl')):
            x, z, y, pitch, yaw, heel = foot(f + off, k); q[key] = (x, z, y + heel, pitch, yaw)
        q['p'] = (-.016 * math.sin(math.tau * f + .5), -crouch - bob * math.cos(2 * math.tau * f - .5), 0)
        yaw = 9 * sw * (1 + (dist > 1.2) * .4)
        q['pr'] = (lean * .35, yaw, 2.4 * math.sin(math.tau * f)); q['s'] = (q['s'][0], -yaw * 1.7, -2 * math.sin(math.tau * f))
        r, l = np.array(q['r'], float), np.array(q['l'], float)
        q['r'] = tuple(r + V(0, .02 * abs(sw), .5) * V(0, 1, -.1 * sw * arms)); q['l'] = tuple(l + V(0, .02 * abs(sw), .5) * V(0, 1, .13 * sw * arms))
        return q
    cycle(name, dur, fn, steps=[0, round(dur / 2, 3)], move=move or round(dist / dur, 2))


for st, b in S.items():
    robe = st in ROBED
    def idle(f, b=b, st=st):
        br, sw = math.sin(math.tau * f * 2), math.sin(math.tau * f)
        q = dict(b); q['p'] = add(b['p'], .012 * sw, -.004 - .004 * br, 0); q['pr'] = add(b['pr'], 0, 1.5 * sw, 1.2 * sw); q['s'] = add(b['s'], 1.3 * br, -1.2 * sw, -1.2 * sw)
        q['look'] = add(b['look'], 1 * br, 5 * math.sin(math.tau * f + 1)); q['r'] = add(b['r'], 0, .006 * br, .004 * sw); q['l'] = add(b['l'], 0, .007 * br, 0); q['wind'] = 2 + 2 * sw
        return q
    cycle(f'idle_{st}', 4, idle)
    gait(f'walk_{st}', st, .9, .72 if robe else .86, .6, .06, .022 if robe else .035, 4, .6 if b['g'] or b['k'] else 1)
    gait(f'run_{st}', st, .5, 1.3 if robe else 1.62, .36 if robe else .34, .13 if robe else .19, .045 if robe else .06, 14, .7 if b['g'] or b['k'] else 1.7, bob=.024)
    def stairs(name, up, st=st, robe=robe):
        gait(name, st, .7, .56, .58, .17, .05, 13 if up else -3, .7, bob=.03, move=.8)
    stairs(f'climb_{st}', True); stairs(f'descend_{st}', False)
    fr, fl = b['fr'], b['fl']
    act(f'turn_{st}', st, .5, (.25, dict(fr=(fr[0], fr[1] + .03, .06, 12, fr[4]), p=add(b['p'], .02, -.01, 0)), 'io'), (.5, dict(fr=fr, p=b['p']), 'io'),
        (.75, dict(fl=(fl[0], fl[1] - .03, .06, 12, fl[4]), p=add(b['p'], -.02, -.01, 0)), 'io'), (1, None, 'io'), loop=True)
    # reactions
    back = .07 if robe else .13
    act(f'hit_{st}', st, .5, (.14, dict(p=add(b['p'], .01, -.02, -.05), pr=add(b['pr'], -7, 14, 3), s=add(b['s'], -15, 16, 6), look=(-14, 16), r=add(b['r'], -.03, .05, -.05), l=add(b['l'], .03, .05, -.06)), 'dec'),
        (.45, dict(p=add(b['p'], 0, -.03, -.03), pr=add(b['pr'], 0, 5, 0), s=add(b['s'], 8, 5, 0), look=(8, 4), r=add(b['r'], 0, -.02, 0), l=add(b['l'], 0, -.02, 0)), 'io'), hits=[.12])
    act(f'stagger_{st}', st, .8, (.13, dict(p=add(b['p'], .02, -.03, -back * .7), pr=add(b['pr'], -10, 24, 6), s=add(b['s'], -22, 22, 9), look=(-20, 30), r=add(b['r'], -.09, .08, -.07), l=add(b['l'], .1, .1, -.1), g=0), 'dec'),
        (.32, dict(p=add(b['p'], .02, -.07, -back * 1.25), fr=(fr[0] - .02, fr[1] - back, 0, 0, fr[4]), pr=add(b['pr'], 6, 8, 3), s=add(b['s'], 18, 6, 2), look=(12, 8), r=add(b['r'], -.02, -.05, .02), l=add(b['l'], .02, -.05, .02)), 'io'),
        (.6, dict(p=add(b['p'], 0, -.05, -back * .7), pr=b['pr'], s=add(b['s'], 10, 0, 0), look=(4, 0), r=b['r'], l=b['l'], g=b['g']), 'io'),
        (.8, dict(fr=(fr[0], fr[1] - back * .4, .04, 8, fr[4]), p=add(b['p'], 0, -.02, -back * .2)), 'io'), hits=[.12])
    act(f'knockback_{st}', st, .75, (.12, dict(p=add(b['p'], 0, -.05, -.02), pr=add(b['pr'], -16, 6, 0), s=add(b['s'], -20, 6, 0), look=(10, 0), r=add(b['r'], -.05, .1, .04), l=add(b['l'], .06, .12, .02), g=0), 'dec'),
        (.4, dict(p=add(b['p'], 0, -.11, -.05), pr=add(b['pr'], 10, 0, 0), s=add(b['s'], 26, 0, 0), fr=(fr[0] - .03, fr[1] - back * .8, 0, 0, fr[4]), fl=(fl[0] + .02, fl[1] + .03, 0, 0, fl[4]), r=b['r'], l=add(b['l'], .06, -.06, 0)), 'io'),
        (.65, dict(g=b['g'], l=b['l'], s=add(b['s'], 12, 0, 0)), 'io'), hits=[.1])
    act(f'dodge_{st}', st, .6, (.15, dict(p=add(b['p'], .02, -.05, 0), s=add(b['s'], 6, 0, 0)), 'dec'),
        (.38, dict(p=add(b['p'], -back * .9, -.08, -.04), pr=add(b['pr'], -4, 22, 10), s=add(b['s'], 4, 16, 16), look=(4, -6), fr=(fr[0] - back * .9, fr[1] - .02, 0, 0, fr[4]), r=add(b['r'], -.04, .03, -.05)), 'dec'),
        (.6, dict(p=add(b['p'], -back * .7, -.06, -.02), s=add(b['s'], 8, 6, 5), pr=add(b['pr'], 0, 8, 3)), 'io'), (.82, dict(fr=(fr[0] - back * .3, fr[1], .04, 6, fr[4]), p=add(b['p'], -back * .2, -.02, 0)), 'io'), hits=[.3])
    if b['k']: up = dict(l=(.0, .24, .27), vz=(0, .1, 1), v=(0, 1, -.1), r=add(b['r'], -.03, -.02, -.12), s=add(b['s'], 8, -8, 0))
    elif b['g']: up = dict(r=(-.13, .24, .25), w=(1, .12, .1), go=.24, ws=(0, 1, 0), s=add(b['s'], 6, 0, 0))
    elif st == 'dagger': up = dict(r=(.02, .22, .27), w=(.75, .65, .15), l=(-.0, .17, .25), v=(-.75, .65, .15), s=add(b['s'], 4, 0, 0))
    elif st in ('staff', 'crook'): up = dict(r=(-.1, .22, .25), w=(.75, .66, .1), l=(.12, .14, .25), s=add(b['s'], 5, 0, 0))
    elif st == 'bow': up = dict(l=(.05, .2, .27), v=(-.8, .6, .1), vz=(0, 0, 1), r=(-.1, .1, .2), s=add(b['s'], 5, 0, 0))
    else: up = dict(r=(-.04, .22, .27), w=(.8, .6, .1), l=(.1, .16, .24), s=add(b['s'], 4, 0, 0))
    act(f'block_{st}', st, .7, (.2, dict(**up, p=add(b['p'], 0, -.05, .02), look=(4, 0)), 'dec'), (.3, dict(p=add(b['p'], 0, -.075, -.045), s=add(up['s'], -7, 4, 0)), 'dec'), (.6, dict(p=add(b['p'], 0, -.05, -.01), s=up['s']), 'io'), hits=[.24])
    # states held over the idle
    def stunned(f, b=b):
        a = math.tau * f; q = dict(b); q['p'] = add(b['p'], .03 * math.cos(a), -.035, .025 * math.sin(a)); q['pr'] = add(b['pr'], 4 * math.sin(a), 0, -4 * math.cos(a)); q['s'] = (20 + 5 * math.sin(a), b['s'][1], 6 * math.cos(a))
        q['look'] = (26 + 6 * math.cos(a), 14 * math.sin(a)); q['nod'] = 10 * math.sin(a); q['g'] = 0; q['r'] = (-.19, -.07 + .01 * math.sin(a), .1); q['l'] = (.19, -.07, .1 + .02 * math.cos(a)); q['w'] = (.1, -.35, .9); q['v'] = (.1, .4, .9) if not b['k'] else b['v']; return q
    cycle(f'stunned_{st}', 2.4, stunned)
    def held(f, b=b):
        a = math.tau * f; pull = max(0, math.sin(a)) ** 2; q = dict(b); q['p'] = add(b['p'], .03 * math.sin(a), -.045, .02 * pull); q['s'] = add(b['s'], 8 + 10 * pull, 14 * math.sin(a), 6 * math.sin(a)); q['pr'] = add(b['pr'], 0, 6 * math.sin(a), 0); q['look'] = (24, 10 * math.sin(a)); return q
    cycle(f'held_{st}', 1.8, held)
    def sick(f, b=b):
        a = math.tau * f; c = max(0, math.sin(2 * a)) ** 6; q = dict(b); q['p'] = add(b['p'], 0, -.035 - .012 * c, 0); q['s'] = add(b['s'], 17 + 9 * c + 2 * math.sin(a), 0, 3); q['look'] = (16 + 8 * c, 6 * math.sin(a))
        if not b['g'] and not b['k'] and st not in ('bow', 'dagger'): q['l'] = (.03, .02, .15)
        return q
    cycle(f'sick_{st}', 2.8, sick)

# ---------------------------------------------------------------- arrival (render/arrival): out of the rift, down, landing, up into the stance
AIR = .65  # seconds from the opening to the feet on the slab: the clip's hit. The game lowers the figure; here the pelvis only gives
def arrive(st, dur, air, near, touch, low, sink, rise, wide=0, toes=0, wind=22):
    """Six poses over the stance. The feet land where the stance has them; `wide` sets the back one further out and walks it in with a real step."""
    b = S[st]; fr, fl = b['fr'], b['fl']; out = (fr[0] - wide * .5, fr[1] - wide, 0, 0, fr[4])
    def feet(k, a, c): return dict(fr=(fr[0] * .7 - .01, fr[1] * .5 - .05 * k, .085 * k, a, fr[4] * .5), fl=(fl[0] * .75, fl[1] * .4 + .04 * k, .12 * k, c, fl[4] * .5))
    ks = [(0, {**b, **feet(1.1, 38, 24), **air, 'wind': wind}, 'io'), (.4, {**b, **feet(1, 34, 28), **near, 'wind': wind}, 'io'),
          (AIR - .07, {**b, 'fr': (*out[:2], .06, 24, out[4]), 'fl': (fl[0], fl[1], .05, 18, fl[4]), **touch, 'wind': wind}, 'io'), (AIR, {**b, 'fr': (*out[:3], toes, out[4]), 'fl': (*fl[:3], toes * .6, fl[4]), **touch, 'wind': wind * .6}, 'lin'),
          (AIR + .17, {**b, 'fr': out, **low, 'wind': 0}, 'dec'), (AIR + .36, {**b, 'fr': out, **low, **sink, 'p': add(sink['p'], 0, .025, 0), 'wind': 0}, 'io')]  # the knees give, then push back
    if wide: ks += [(AIR + .62, {**b, 'fr': ((out[0] + fr[0]) / 2, (out[1] + fr[1]) / 2, .04, 9, fr[4]), **rise, 'wind': 0}, 'io'), (AIR + .78, {**b, **rise, 'p': add(b['p'], 0, -.035, 0), 'wind': 0}, 'io')]
    else: ks.append((AIR + .74, {**b, **rise, 'wind': 0}, 'io'))
    ks.append((dur, {**b, 'wind': 0}, 'io'))
    keep(f'arrive_{st}', sample([(x / dur, q, e) for x, q, e in ks], dur, FPS), hits=[AIR])
# heavy: arms thrown wide in the air, the whole weight goes into the knees, the iron arrives a moment later
arrive('guard', 2.0, air=dict(p=(0, .02, -.02), pr=(-8, -10, 0), s=(-12, 4, 0), look=(14, 0), r=(-.3, .2, .02), er=(-1, -.1, -.4), w=(-.5, .8, -.2), l=(.27, .16, .12), vz=(.7, 0, .7)),
    near=dict(p=(0, .02, 0), pr=(2, -14, 0), s=(2, 0, 0), look=(26, 0), r=(-.27, .27, .02), er=(-1, .1, -.4), w=(-.35, .85, -.4), l=(.24, .2, .15), vz=(.6, 0, .8)),
    touch=dict(p=(0, .0, .01), pr=(6, -18, 0), s=(12, 0, 0), look=(20, 0), r=(-.25, .22, .06), er=(-1, -.2, -.4), w=(-.3, .9, -.1), l=(.18, .16, .2), vz=(.3, 0, 1)),
    low=dict(p=(0, -.27, -.01), pr=(12, -20, 0), s=(30, 4, 0), look=(2, 0), r=(-.27, -.02, .1), w=(-.2, .55, .7), l=(.09, .07, .25)),
    sink=dict(p=(0, -.255, 0), s=(27, 5, 0), look=(-2, 0), r=(-.27, -.08, .12), w=(-.1, .2, .95), l=(.08, .1, .26)),
    rise=dict(p=(0, -.1, .01), pr=(4, -20, 0), s=(9, 4, 0), look=(0, 0), r=(-.2, .0, .19), w=(.0, .8, .55), l=(.09, .13, .25)), wide=.08)
arrive('axe', 2.05, air=dict(p=(0, .02, -.03), pr=(-10, -14, 0), s=(-14, -8, 0), look=(14, 0), r=(-.17, .3, .1), er=(-1, 0, -.2), w=(-.6, .75, -.35), go=-.12),
    near=dict(p=(0, .02, -.01), pr=(0, -18, 0), s=(-4, -10, 0), look=(26, 0), r=(-.15, .36, .1), er=(-1, .1, -.1), w=(-.45, .75, -.55), go=-.11),
    touch=dict(p=(0, .0, .01), pr=(6, -18, 0), s=(12, -4, 0), look=(20, 0), r=(-.12, .26, .18), er=(-1, 0, -.3), w=(-.5, .85, .0)),
    low=dict(p=(0, -.29, -.01), pr=(14, -18, 0), s=(34, 0, 0), look=(4, 0), r=(-.1, -.02, .25), w=(-.75, .315, .51)),
    sink=dict(p=(0, -.275, 0), s=(31, 0, 0), look=(-3, 0), r=(-.1, -.05, .24), w=(-.8, .27, .51)),
    rise=dict(p=(0, -.12, .01), pr=(5, -20, 0), s=(12, 4, 0), look=(0, 0), r=(-.1, .02, .23), w=(-.68, .6, .4)), wide=.09)
# agile: gathered in the air, toes first, a low spring that gives the weight back at once
arrive('dagger', 1.8, air=dict(p=(0, .03, 0), pr=(6, 24, 0), s=(20, 10, 0), look=(10, 0), r=(-.12, .12, .22), w=(.6, .5, .5), l=(.1, .14, .22), v=(-.6, .5, .5)),
    near=dict(p=(0, .03, 0), pr=(6, 0, 0), s=(22, 4, 0), look=(24, 0), r=(-.26, .12, .04), w=(-.3, .1, .9), l=(.26, .14, .06), v=(.3, .1, .9)),
    touch=dict(p=(0, .0, 0), pr=(8, -14, 0), s=(20, 4, 0), look=(16, 0), r=(-.28, .12, .0), er=(-.8, 0, -.8), w=(-.4, .2, .8), l=(.27, .12, .04), v=(.4, .2, .8)),
    low=dict(p=(0, -.3, .0), pr=(16, -26, 0), s=(40, 8, 0), look=(0, 0), r=(-.27, .0, -.03), er=(-.6, .3, -1), w=(-.3, .1, -.9), l=(.12, -.02, .27), v=(-.7, .1, .7)),
    sink=dict(p=(0, -.285, .01), s=(37, 10, 0), look=(-6, 0), r=(-.27, .03, -.02), l=(.12, .0, .27)),
    rise=dict(p=(0, -.12, .02), pr=(5, -25, 0), s=(17, 7, 0), look=(2, 0), r=(-.18, .04, .17), w=(.1, .35, .9), l=(.13, .08, .22)), toes=20, wind=18)
arrive('hatchet', 1.85, air=dict(p=(0, .02, 0), pr=(2, 14, 0), s=(8, 10, 0), look=(12, 0), r=(-.25, .2, .08), er=(-1, 0, -.3), w=(-.3, .9, .1), l=(.25, .14, .12), v=(.4, .8, .3)),
    near=dict(p=(0, .02, 0), pr=(4, -6, 0), s=(12, 0, 0), look=(26, 0), r=(-.26, .26, .04), er=(-1, .1, -.3), w=(-.3, .85, -.3), l=(.27, .16, .08)),
    touch=dict(p=(0, .0, 0), pr=(7, -20, 0), s=(16, 2, 0), look=(18, 0), r=(-.26, .2, .05), er=(-1, 0, -.4), w=(-.3, .9, .0), l=(.26, .1, .06)),
    low=dict(p=(0, -.26, .0), pr=(14, -26, 0), s=(34, 8, 0), look=(0, 0), r=(-.25, .0, .08), w=(-.2, .2, .9), l=(.18, -.04, .22)),
    sink=dict(p=(0, -.245, .01), s=(31, 9, 0), look=(-5, 0), r=(-.25, -.03, .1), l=(.17, .0, .22)),
    rise=dict(p=(0, -.1, .02), pr=(4, -26, 0), s=(12, 8, 0), look=(0, 0), r=(-.19, .02, .18), w=(.05, .65, .7), l=(.14, .08, .2)), toes=16, wind=18)
arrive('bow', 1.8, air=dict(p=(0, .03, 0), pr=(-2, 10, 0), s=(2, 14, 0), look=(12, 0), r=(-.24, .2, .06), er=(-1, 0, -.5), l=(.29, .14, .1), v=(.1, .95, .2), vz=(.9, 0, .4)),
    near=dict(p=(0, .03, 0), pr=(0, -6, 0), s=(6, 10, 0), look=(26, 0), r=(-.27, .24, .0), er=(-1, 0, -.6), l=(.31, .2, .08), v=(.15, .95, .1), vz=(.9, 0, .4)),
    touch=dict(p=(0, .0, 0), pr=(4, -22, 0), s=(10, 8, 0), look=(18, 0), r=(-.27, .16, .0), er=(-.8, -.2, -.8), l=(.29, .14, .1), v=(.1, .95, .1), vz=(.8, 0, .6)),
    low=dict(p=(0, -.24, .0), pr=(10, -30, 0), s=(27, 10, 0), look=(0, 0), r=(-.25, -.02, .05), er=(-.7, -.2, -.8), l=(.25, .02, .18), v=(-.35, .75, .55), vz=(.7, -.2, .7)),
    sink=dict(p=(0, -.225, .005), s=(24, 11, 0), look=(-5, 0), r=(-.24, -.05, .07), l=(.24, .04, .18)),
    rise=dict(p=(0, -.07, .01), pr=(2, -29, 0), s=(7, 9, 0), look=(0, 4), r=(-.19, -.03, .11), l=(.2, .02, .17), v=(-.28, .84, .48)), toes=22, wind=18)
# arcane: let down more than fallen, arms open over the rift's breath; toes, heels, and the staff's foot closes the landing
arrive('staff', 2.1, air=dict(p=(0, .03, -.01), pr=(-8, 10, 0), s=(-12, -2, 0), look=(-8, 0), r=(-.3, .2, .1), er=(-1, 0, -.2), w=(-.2, 1, .0), l=(.3, .18, .1), el=(1, 0, -.3)),
    near=dict(p=(0, .03, 0), pr=(-5, 10, 0), s=(-8, -2, 0), look=(10, 0), r=(-.29, .24, .12), er=(-1, 0, -.2), w=(-.14, 1, .0), l=(.32, .1, .12), el=(1, -.1, -.3)),
    touch=dict(p=(0, .02, 0), pr=(-2, 10, 0), s=(-3, -2, 0), look=(18, 0), r=(-.27, .22, .14), er=(-1, -.1, -.2), w=(-.1, 1, .02), l=(.29, .02, .14)),
    low=dict(p=(0, -.09, .0), pr=(3, 10, 0), s=(12, -2, 0), look=(20, 0), r=(-.24, .12, .16), w=(-.07, 1, .03), l=(.24, -.1, .16)),
    sink=dict(p=(0, -.1, .0), s=(14, -2, 0), look=(22, 0), r=(-.22, .02, .16), l=(.22, -.12, .17)),
    rise=dict(p=(0, -.03, 0), pr=(0, 10, 0), s=(1, -2, 0), look=(-2, 0), r=(-.21, .05, .15), l=(.2, -.02, .16)), toes=26, wind=26)
arrive('crook', 2.05, air=dict(p=(0, .03, 0), pr=(-4, 4, 0), s=(-6, 4, 0), look=(4, 0), r=(-.24, .22, .16), er=(-1, 0, -.2), w=(-.1, 1, .05), l=(.28, .1, .12), el=(1, 0, -.4)),
    near=dict(p=(0, .03, 0), pr=(-2, -2, 0), s=(0, 2, 0), look=(20, 0), r=(-.23, .25, .16), er=(-1, 0, -.2), w=(-.05, 1, .05), l=(.29, .04, .12)),
    touch=dict(p=(0, .01, 0), pr=(2, -6, 0), s=(5, 0, 0), look=(20, 0), r=(-.21, .22, .18), er=(-1, -.1, -.2), w=(.0, 1, .1), l=(.26, .0, .12)),
    low=dict(p=(0, -.14, .0), pr=(6, -10, 0), s=(22, 2, 0), look=(14, 0), r=(-.18, .1, .23), w=(.08, .97, .24), l=(.2, -.1, .16)),
    sink=dict(p=(0, -.145, .005), s=(23, 2, 0), look=(12, 0), r=(-.17, .05, .23), l=(.16, .0, .2)),
    rise=dict(p=(0, -.05, .005), pr=(2, -9, 0), s=(7, 1, 0), look=(0, 0), r=(-.17, .07, .19), l=(.14, .02, .17)), toes=20, wind=22)
# the market's weapons: the same spring, with the weapon carried across and brought to its guard on the way up
def carried(st, **hold):
    fall = dict(p=(0, .02, 0), pr=(0, 4, 0), s=(4, 8, 0), look=(12, 0), **hold); arrive(st, 1.85, air=fall, near={**fall, 'pr': (2, -8, 0), 's': (8, 2, 0), 'look': (26, 0)}, touch={**fall, 'p': (0, 0, 0), 'pr': (6, -20, 0), 's': (14, 4, 0), 'look': (18, 0)},
        low={**hold, 'p': (0, -.25, 0), 'pr': (12, -26, 0), 's': (30, 6, 0), 'look': (0, 0)}, sink=dict(p=(0, -.235, .01), s=(27, 7, 0), look=(-5, 0)), rise={**S[st], 'p': (0, -.08, .01), 's': (11, 8, 0)}, toes=16, wind=18)
carried('aim', r=(-.13, .06, .19), w=(.8, .5, .35)); carried('spear', r=(-.13, .06, .19), w=(.62, .7, .35), go=.16); carried('dart', r=(-.25, .16, .08), er=(-1, 0, -.4), w=(-.1, .85, .5), l=(.25, .14, .1)); carried('sling', r=(-.27, .1, .06), er=(-1, 0, -.5), w=(-.25, -.95, .1), l=(.26, .14, .1))
# solemn: upright, the relic before the chest; a bow of the head before the eyes come up
arrive('mace', 2.1, air=dict(p=(0, .02, -.01), pr=(-6, -6, 0), s=(-10, 2, 0), look=(-10, 0), r=(-.23, .24, .12), er=(-1, 0, -.2), w=(-.1, 1, .1), l=(.24, .12, .16), vz=(.5, 0, .9)),
    near=dict(p=(0, .02, 0), pr=(-3, -10, 0), s=(-4, 2, 0), look=(12, 0), r=(-.21, .27, .14), er=(-1, 0, -.2), w=(-.05, 1, .1), l=(.2, .14, .19), vz=(.4, 0, .9)),
    touch=dict(p=(0, .01, 0), pr=(3, -13, 0), s=(5, 2, 0), look=(20, 0), r=(-.2, .22, .16), er=(-1, -.1, -.3), w=(.0, 1, .15), l=(.15, .1, .22)),
    low=dict(p=(0, -.19, -.005), pr=(8, -14, 0), s=(24, 2, 0), look=(26, 0), r=(-.16, .02, .22), w=(.05, .85, .5), l=(.08, .03, .24)),
    sink=dict(p=(0, -.185, 0), s=(24, 2, 0), look=(30, 0), r=(-.14, .05, .23), w=(.08, .92, .35), l=(.07, .06, .245)),
    rise=dict(p=(0, -.05, 0), pr=(2, -14, 0), s=(3, 2, 0), look=(-6, 0), r=(-.16, .1, .2), w=(.05, .97, .25), l=(.1, .09, .23)), wide=.05, wind=22)
arrive('hammer', 2.1, air=dict(p=(0, .02, -.02), pr=(-8, -6, 0), s=(-12, -4, 0), look=(-4, 0), r=(-.13, .28, .16), er=(-1, 0, -.2), w=(-.45, .85, -.15), go=-.12),
    near=dict(p=(0, .02, 0), pr=(-2, -10, 0), s=(-4, -4, 0), look=(20, 0), r=(-.12, .32, .17), er=(-1, .1, -.2), w=(-.35, .85, -.35), go=-.12),
    touch=dict(p=(0, .0, 0), pr=(4, -11, 0), s=(9, 0, 0), look=(20, 0), r=(-.1, .24, .21), er=(-1, 0, -.3), w=(-.42, .88, .1)),
    low=dict(p=(0, -.22, -.005), pr=(11, -12, 0), s=(29, 2, 0), look=(12, 0), r=(-.09, .0, .25), w=(-.65, .4, .6)),
    sink=dict(p=(0, -.21, 0), s=(28, 2, 0), look=(8, 0), r=(-.09, -.03, .24), w=(-.68, .25, .65)),
    rise=dict(p=(0, -.08, .005), pr=(4, -12, 0), s=(9, 2, 0), look=(0, 0), r=(-.1, .02, .22), w=(-.55, .7, .42)), wide=.06, wind=22)

# ---------------------------------------------------------------- sword and shield
G = S['guard']
act('slash', 'guard', .9, (.24, dict(p=(-.02, -.05, -.05), pr=(-2, -42, 0), s=(-4, -26, -4), look=(0, 0), r=(-.24, .33, -.02), er=(-1, 0, -.4), w=(-.25, .75, -.62), ws=(.3, .5, .8)), 'io'),
    (.36, dict(fl=(.12, .24, .05, -8, 4), p=(0, -.06, .03), r=(-.17, .34, .16), w=(-.2, .95, .25)), 'acc'),
    (.43, dict(fl=(.12, .28, 0, 0, 4), p=(.01, -.08, .1), pr=(5, -6, 0), s=(12, 22, 6), r=(.0, .12, .31), w=(.3, .12, .95), ws=(.5, -.8, -.1)), 'lin'),
    (.54, dict(pr=(6, 4, 0), s=(16, 34, 6), r=(.13, -.05, .22), er=(-.7, -.2, -.3), w=(.85, -.45, .25)), 'dec'), (.72, dict(p=(0, -.06, .06), s=(8, 18, 2), pr=(2, -10, 0), r=(-.02, -.02, .26), w=(.35, .6, .7), ws=(0, 0, 1)), 'io'),
    (.86, dict(fl=(.11, .2, .035, 6, 4), p=(0, -.04, .02)), 'io'), hits=[.43], swing=(.28, .56))
act('backslash', 'guard', .9, (.24, dict(p=(.02, -.05, -.03), pr=(0, -4, 0), s=(2, 30, 4), look=(0, 0), r=(.12, .22, .2), er=(-.6, -.6, .2), w=(.75, .5, -.4), ws=(-.6, 0, -.8), l=(.17, .02, .12)), 'io'),
    (.43, dict(fl=(.12, .26, 0, 0, 4), p=(-.01, -.07, .09), pr=(3, -26, 0), s=(8, -12, -4), r=(-.13, .13, .29), w=(-.25, .1, .95), ws=(-1, 0, 0)), 'acc'),
    (.54, dict(s=(8, -28, -6), r=(-.27, .1, .12), er=(-.8, -.6, 0), w=(-.95, .1, .1)), 'dec'), (.74, dict(s=(5, -6, 0), r=(-.19, .02, .19), w=(-.2, .8, .5), l=G['l'], p=(0, -.05, .04), ws=(0, 0, 1)), 'io'), hits=[.43], swing=(.3, .56))
act('sweep', 'guard', 1.05, (.28, dict(p=(-.02, -.09, -.03), pr=(0, -52, 0), s=(8, -34, 0), look=(0, 0), r=(-.27, .1, -.02), er=(-.8, -.5, .2), w=(-.7, .15, -.7), ws=(.7, 0, -.7), l=(.17, .12, .14)), 'io'),
    (.44, dict(p=(0, -.1, .05), pr=(4, -10, 0), s=(10, 10, 0), r=(-.05, .07, .31), w=(.0, .05, 1), ws=(1, 0, 0)), 'acc'), (.54, dict(pr=(4, 14, 0), s=(10, 38, 0), r=(.2, .06, .2), w=(.95, .1, .2), ws=(.2, 0, -1)), 'lin'),
    (.66, dict(s=(8, 44, 0), r=(.19, .08, .14), w=(.85, .3, -.4)), 'dec'), hits=[.44], swing=(.3, .62))
act('bash', 'guard', .8, (.27, dict(p=(-.02, -.09, -.07), pr=(0, -2, 0), s=(10, 26, 0), look=(4, 0), l=(.16, .12, .1), r=(-.2, .02, .06)), 'io'),
    (.42, dict(fl=(.1, .3, 0, 0, 4), p=(.02, -.08, .14), pr=(6, -34, 0), s=(12, -22, 0), l=(.06, .2, .31), vz=(0, .1, 1)), 'acc'), (.55, dict(p=(.02, -.08, .15), l=(.05, .21, .31)), 'dec'), (.8, dict(fl=(.11, .2, .035, 5, 4), p=(0, -.05, .05), l=G['l'], s=(5, 0, 0)), 'io'), hits=[.42])
act('brace', 'guard', 1.0, (.3, dict(p=(0, -.02, 0), l=(.08, .27, .24), s=(-4, -6, 0), r=(-.2, .1, .1)), 'io'), (.45, dict(p=(0, -.15, .02), l=(.02, .13, .28), v=(0, 1, -.12), vz=(0, .12, 1), s=(12, -10, 0), look=(2, 0), r=(-.2, .03, .06), w=(-.1, .8, .6), fl=(.13, .19, 0, 0, 2), fr=(-.18, -.17, 0, 0, -44)), 'acc'), (.75, dict(p=(0, -.14, .02)), 'io'), hits=[.45])
act('taunt', 'guard', 1.2, (.2, dict(r=(-.05, .1, .3), w=(.5, .8, .2), l=(.1, .1, .22), s=(-4, 0, 0)), 'io'), (.28, dict(r=(.02, .1, .27), w=(.75, .6, .1)), 'acc'), (.38, dict(r=(-.05, .1, .3), w=(.5, .8, .2)), 'io'), (.46, dict(r=(.02, .1, .27), w=(.75, .6, .1)), 'acc'),
    (.62, dict(r=(-.33, .26, .1), er=(-.6, -.6, -.5), w=(-.5, .8, .3), l=(.31, .16, .1), vz=(.6, 0, 1), s=(-14, 0, 0), look=(-10, 0), p=(0, -.02, .03)), 'dec'), (.8, dict(s=(-12, 0, 0)), 'io'), hits=[.28, .46])
act('last_stand', 'guard', 1.4, (.25, dict(p=(0, -.22, -.02), s=(26, 0, 0), look=(24, 0), r=(-.12, .02, .2), w=(.1, -.6, .8), l=(.1, .05, .22)), 'io'), (.45, dict(p=(0, .0, .02), pr=(-4, -8, 0), s=(-16, 0, 0), look=(-18, 0), r=(-.17, .5, .08), er=(-1, 0, 0), w=(0, 1, .1), l=(.18, .3, .16), v=(0, 1, 0)), 'acc'),
    (.62, dict(s=(-13, 0, 0)), 'io'), (.7, dict(p=(0, -.13, .05), pr=(4, -20, 0), s=(24, 6, 0), look=(4, 0), r=(-.05, .02, .28), w=(.1, -.5, .85), l=(.08, .12, .25)), 'acc'), (.85, dict(p=(0, -.1, .03)), 'io'), hits=[.7], swing=(.6, .72))

# ---------------------------------------------------------------- two-handed axe
A = S['axe']
act('cleave', 'axe', 1.05, (.3, dict(p=(-.02, -.03, -.06), pr=(-4, -34, 0), s=(-12, -18, -4), look=(0, 0), r=(-.09, .43, .0), er=(-1, .2, .1), w=(-.05, .45, -.9), ws=(0, .9, .45), go=-.1), 'io'),
    (.4, dict(fl=(.15, .26, .05, -8, 8), p=(0, -.03, .04), r=(-.05, .45, .16), w=(0, 1, .1), ws=(0, 0, 1)), 'acc'), (.48, dict(fl=(.15, .31, 0, 0, 8), p=(0, -.15, .12), pr=(10, -10, 0), s=(26, 4, 0), look=(8, 0), r=(-.02, .08, .31), er=(-.8, -.2, -.3), w=(.04, -.02, 1), ws=(0, -1, 0)), 'lin'),
    (.58, dict(p=(0, -.18, .12), s=(34, 4, 0), r=(-.02, -.03, .27), w=(.05, -.5, .85)), 'dec'), (.7, dict(p=(0, -.17, .1)), 'io'), (.87, dict(fl=(.15, .2, .035, 6, 8), p=(0, -.07, .04), s=(12, 4, 0), r=(-.06, .04, .24), w=(-.3, .6, .7), ws=(.3, 0, 1)), 'io'), hits=[.48], swing=(.32, .56))
act('hew', 'axe', 1.0, (.3, dict(p=(-.03, -.07, -.03), pr=(0, -48, 0), s=(4, -34, 0), look=(0, 0), r=(-.23, .22, .05), er=(-1, -.2, 0), w=(-.75, .35, -.6), ws=(.6, 0, -.8), go=-.1), 'io'),
    (.46, dict(fl=(.15, .24, 0, 0, 8), p=(.0, -.11, .08), pr=(6, -6, 0), s=(14, 14, 0), r=(-.01, .08, .31), w=(.05, -.05, 1), ws=(1, -.2, 0)), 'acc'), (.57, dict(pr=(6, 10, 0), s=(16, 38, 0), r=(.13, .03, .25), w=(.9, -.1, .3), ws=(.3, 0, -1)), 'dec'), (.78, dict(s=(8, 12, 0), pr=(0, -10, 0), r=(-.05, .05, .24), w=(-.1, .8, .5), ws=(.3, 0, 1), p=(0, -.07, .04)), 'io'), hits=[.46], swing=(.32, .6))
def whirl(f):
    a = np.clip((f - .2) / .55, 0, 1); a = a * a * (3 - 2 * a); on = min(1, f / .2) * min(1, (1 - f) / .2); on = on * on * (3 - 2 * on); yaw = -40 * min(1, f / .2) * (1 - a) + 360 * a
    low = P(A, p=(0, -.12, 0), s=(12, 10, 0), r=(.02, .1, .31), er=(-.8, -.3, 0), w=(-.25, .02, 1), ws=(1, 0, .2), go=-.1); q = blend(A, low, on)
    q['pr'] = (4 * on, A['pr'][1] * (1 - on) + yaw * (1 if f < .9 else 1), 0) if f < 1 else (0, 360 + A['pr'][1], 0)
    q['pr'] = (4 * on, yaw + A['pr'][1] * min(1, max(0, (f - .7) / .3) + max(0, 1 - f / .2)), 0); q['look'] = (6, yaw)
    turnf = math.radians(yaw if a > 0 else 0)
    for key, k in (('fr', -1), ('fl', 1)):
        x, z, _, _, y = A[key]; c, s_ = math.cos(turnf), math.sin(turnf); hop = abs(math.sin(2 * math.pi * a + (0 if k > 0 else math.pi / 2))) * .05 * (0 < a < 1)
        q[key] = (x * c + z * s_, z * c - x * s_, hop, 0, y + math.degrees(turnf))
    return q
n = round(1.2 * FPS); keep('whirl', [whirl(i / n) for i in range(n + 1)], hits=[.54], swing=[.24, .92])
act('execute', 'axe', 1.35, (.25, dict(p=(0, -.12, 0), s=(20, 0, 0), look=(14, 0), r=(-.1, -.02, .2), w=(-.3, -.5, .8)), 'io'), (.42, dict(p=(0, .0, -.04), pr=(-6, -18, 0), s=(-16, -6, 0), look=(0, 0), r=(-.06, .5, -.02), er=(-1, .3, .2), w=(0, .3, -.95), ws=(0, .9, .3), go=-.1), 'io'), (.5, dict(r=(-.06, .5, -.03)), 'lin'),
    (.6, dict(fl=(.15, .32, 0, 0, 8), p=(0, -.2, .13), pr=(12, -10, 0), s=(36, 2, 0), look=(12, 0), r=(-.02, .02, .3), er=(-.8, -.2, -.3), w=(.02, -.35, .95), ws=(0, -1, 0)), 'acc'), (.76, dict(p=(0, -.21, .13)), 'dec'), (.9, dict(fl=(.15, .2, .03, 5, 8), p=(0, -.08, .04), s=(12, 4, 0), r=(-.07, .04, .23), w=(-.4, .6, .6), ws=(.3, 0, 1)), 'io'), hits=[.6], swing=(.5, .64))
act('taunt_axe', 'axe', 1.2, (.25, dict(g=0, r=(-.29, .1, .12), w=(-.3, .8, .4), l=(.02, .13, .18), s=(-6, 0, 0)), 'io'), (.32, dict(l=(.0, .13, .14)), 'acc'), (.4, dict(l=(.03, .13, .2)), 'io'), (.47, dict(l=(.0, .13, .14)), 'acc'), (.62, dict(r=(-.33, .28, .1), l=(.32, .2, .12), w=(-.5, .8, .2), s=(-15, 0, 0), look=(-12, 0), p=(0, -.05, .03)), 'dec'), (.82, dict(s=(-12, 0, 0)), 'io'), hits=[.32, .47])

# ---------------------------------------------------------------- charge
act('ram', 'guard', .95, (.2, dict(p=(0, -.12, -.08), pr=(10, -30, 0), s=(22, -10, 0), look=(4, 0), l=(.08, .12, .22), r=(-.2, .0, .0)), 'io'), (.36, dict(fr=(-.13, .16, .08, 10, -20), p=(0, -.11, .08), pr=(14, -50, 0)), 'acc'), (.46, dict(fr=(-.13, .24, 0, 0, -20), fl=(.12, .3, 0, 0, 2), p=(.02, -.12, .24), pr=(14, -58, 0), s=(20, -16, 0), l=(.1, .16, .28)), 'lin'),
    (.6, dict(p=(.02, -.11, .22)), 'dec'), (.8, dict(fr=(-.15, .04, .04, 8, -30), fl=(.12, .2, 0, 0, 2), p=(0, -.06, .1), pr=(4, -28, 0), s=(8, 0, 0)), 'io'), hits=[.46])
act('ram_axe', 'axe', .95, (.2, dict(p=(0, -.12, -.08), pr=(10, -40, 0), s=(22, -10, 0), look=(4, 0), r=(-.13, .1, .18)), 'io'), (.36, dict(fr=(-.13, .16, .08, 10, -20), p=(0, -.11, .08), pr=(14, -56, 0)), 'acc'), (.46, dict(fr=(-.13, .24, 0, 0, -20), fl=(.12, .3, 0, 0, 2), p=(.02, -.12, .24), pr=(14, -66, 0), s=(18, -16, 0)), 'lin'),
    (.6, dict(p=(.02, -.11, .22)), 'dec'), (.8, dict(fr=(-.17, .02, .04, 8, -30), fl=(.14, .2, 0, 0, 2), p=(0, -.06, .1), pr=(4, -28, 0), s=(8, 0, 0)), 'io'), hits=[.46])

# ---------------------------------------------------------------- daggers and hatchet
D = S['dagger']
act('flurry', 'dagger', 1.0, (.14, dict(pr=(4, -42, 0), s=(12, -16, 0), look=(4, 0), r=(-.22, .14, .03)), 'io'), (.24, dict(fl=(.12, .24, 0, 0, 4), p=(0, -.1, .08), pr=(6, -6, 0), s=(18, 20, 0), r=(.0, .15, .32), w=(.1, .1, 1), l=(.18, .1, .1)), 'acc'),
    (.38, dict(pr=(6, -34, 0), s=(18, -20, 0), r=(-.18, .06, .12), l=(.0, .13, .32), v=(-.1, .05, 1)), 'acc'), (.5, dict(pr=(4, -4, 0), s=(12, 26, 0), r=(-.21, .25, .1), er=(-1, 0, 0), w=(.1, .9, .4), l=(.17, .08, .1)), 'io'), (.6, dict(p=(0, -.12, .1), s=(24, 28, 0), r=(.07, .02, .28), w=(.7, -.4, .5)), 'acc'), (.72, dict(s=(18, 24, 0)), 'dec'), (.88, dict(fl=(.12, .19, .03, 5, 4), p=(0, -.09, .04)), 'io'), hits=[.24, .38, .6], swing=(.16, .64))
act('stab', 'dagger', .85, (.26, dict(p=(0, -.12, -.04), pr=(6, -48, 0), s=(18, -14, 0), look=(4, 0), r=(-.24, .0, -.02), w=(.1, .1, 1), l=(.06, .16, .26)), 'io'), (.42, dict(fl=(.12, .32, 0, 0, 4), p=(0, -.13, .16), pr=(8, -8, 0), s=(20, 22, 0), r=(.0, .1, .32), w=(.05, .15, 1), l=(.19, .06, .06)), 'acc'), (.52, dict(w=(.5, .1, .85)), 'dec'), (.62, dict(p=(0, -.12, .12), r=(-.06, .05, .22)), 'io'), (.84, dict(fl=(.12, .2, .035, 6, 4), p=(0, -.09, .05), s=(14, 8, 0)), 'io'), hits=[.42], swing=(.3, .5))
act('shadow_stab', 'dagger', 1.05, (.25, dict(p=(0, -.2, -.03), pr=(8, -20, 0), s=(30, 0, 0), look=(8, 0), r=(-.12, .02, .16), l=(.12, .02, .16)), 'io'), (.4, dict(p=(0, -.0, .06), fl=(.12, .27, .07, -8, 4), pr=(-2, -16, 0), s=(-8, 0, 0), r=(-.13, .42, .06), er=(-1, .2, 0), w=(0, -.3, .95), l=(.13, .42, .06), el=(1, .2, 0), v=(0, -.3, .95)), 'io'), (.52, dict(p=(0, -.17, .14), fl=(.12, .3, 0, 0, 4), pr=(10, -10, 0), s=(34, 0, 0), look=(10, 0), r=(-.05, .1, .3), w=(.05, -.8, .6), l=(.05, .1, .3), v=(-.05, -.8, .6)), 'acc'),
    (.66, dict(p=(0, -.18, .14)), 'dec'), (.85, dict(fl=(.12, .2, .035, 6, 4), p=(0, -.1, .05), s=(16, 4, 0), r=D['r'], l=D['l'], w=D['w'], v=D['v'], er=N['er'], el=N['el']), 'io'), hits=[.52], swing=(.42, .56))
for nm, st in (('throw', 'dagger'), ('throw_hatchet', 'hatchet'), ('throw_sword', 'guard')):
    b = S[st]
    act(nm, st, .85, (.3, dict(p=add(b['p'], -.02, -.01, -.05), pr=(-2, -50, 0), s=(-4, -26, -6), look=(0, 0), r=(-.23, .36, -.05), er=(-1, 0, -.2), w=(-.1, .8, -.6), l=(.1, .18, .27)), 'io'), (.45, dict(fl=(b['fl'][0], .26, 0, 0, 4), p=add(b['p'], 0, -.03, .09), pr=(6, -6, 0), s=(16, 24, 6), r=(-.02, .22, .31), w=(.1, .3, .95), l=(.19, .02, .06)), 'acc'), (.58, dict(s=(22, 34, 4), r=(.1, .0, .24), w=(.3, -.4, .85)), 'dec'), (.82, dict(fl=(b['fl'][0], .19, .035, 6, 4), p=b['p'], s=add(b['s'], 4, 6, 0)), 'io'), hits=[.45])
H = S['hatchet']
act('chop', 'hatchet', .8, (.26, dict(p=(-.01, -.04, -.04), pr=(-2, -44, 0), s=(-4, -20, -6), look=(0, 0), r=(-.22, .36, .02), er=(-1, 0, -.2), w=(-.15, .75, -.65), ws=(0, .6, .8), l=(.08, .16, .26)), 'io'), (.42, dict(fl=(.12, .27, 0, 0, 4), p=(0, -.1, .1), pr=(6, -6, 0), s=(20, 20, 4), r=(-.02, .08, .31), w=(.1, .05, 1), ws=(0, -1, .1), l=(.19, .04, .08)), 'acc'), (.52, dict(s=(26, 28, 4), r=(.06, -.04, .26), w=(.3, -.6, .75)), 'dec'), (.66, dict(p=(0, -.09, .08)), 'io'), (.84, dict(fl=(.12, .19, .035, 6, 4), p=(0, -.06, .04), s=(10, 10, 0)), 'io'), hits=[.42], swing=(.28, .52))
act('hook_chop', 'hatchet', .85, (.26, dict(p=(.02, -.07, -.02), pr=(0, -4, 0), s=(8, 28, 0), look=(0, 0), r=(.08, .18, .24), er=(-.7, -.5, .3), w=(.6, .6, -.5), ws=(-.7, 0, -.7), l=(.2, .04, .06)), 'io'), (.43, dict(fl=(.12, .25, 0, 0, 4), p=(0, -.09, .08), pr=(4, -28, 0), s=(12, -10, 0), r=(-.12, .12, .3), w=(-.3, .1, .95), ws=(-1, 0, 0)), 'acc'), (.54, dict(s=(10, -26, 0), r=(-.27, .06, .12), w=(-.95, 0, .2)), 'dec'), (.8, dict(fl=(.12, .19, .035, 6, 4), p=(0, -.06, .03), s=(8, 0, 0), r=H['r'], w=H['w'], ws=H['ws'], er=N['er']), 'io'), hits=[.43], swing=(.3, .56))

# ---------------------------------------------------------------- bow
B = S['bow']
AIM = dict(pr=(0, -62, 0), s=(0, -14, 0), look=(0, 0), l=(.25, .24, .22), el=(.6, -.7, 0), v=(0, 1, 0), vz=(.76, 0, .65))
# aiming the figure stands side-on: the chest looks to its right, so forward is (+x, +z) of the chest frame
a_ = math.radians(76); FWD = (math.sin(a_), 0, math.cos(a_))
def aim(up=0, **o):
    c, s_ = math.cos(math.radians(up)), math.sin(math.radians(up)); f = (FWD[0] * c, s_, FWD[2] * c)
    hold = (.153 + f[0] * .3, .215 + f[1] * .3, f[2] * .3 + .02)
    return dict(pr=(0, -62, 0), s=(0, -14, -up * .35), look=(-up * .8, 0), l=hold, el=(.3, -.9, -.2), v=(-FWD[0] * s_, c, -FWD[2] * s_), vz=f, **o)
def pull(up=0, d=1, **o):
    q = aim(up, **o); f = np.array(q['vz']); h = np.array(q['l']); q['r'] = tuple(h - f * (.09 + .27 * d)); q['er'] = (-1, .1, -.5); q['w'] = tuple(f); q['draw'] = 1; return q
WIDE = dict(fr=(-.09, -.17, 0, 0, -72), fl=(.05, .15, 0, 0, -18))
def shots(name, up, dur, times, low=0, rest_back=True):
    ks = [(.16, dict(p=(0, -.02 - low, 0), **{k: tuple(np.array(B[k]) * .5 + np.array(WIDE[k]) * .5 + V(0, 0, .03, 0, 0)) for k in ('fr',)}, s=(4, 0, 0), r=(-.2, .2, -.04), er=(-1, .2, 0)), 'io')]
    prev = .16
    for i, t in enumerate(times):
        ks += [(prev + (t - prev) * .32, {**pull(up, .05), 'p': (0, -.03 - low, 0), **WIDE}, 'io'), (prev + (t - prev) * .8, {**pull(up, 1), 'p': (0, -.03 - low, -.01)}, 'io'), (t, pull(up, 1.03), 'lin'),
               (t + .02, dict(draw=0, r=tuple(np.array(pull(up, 1.25)['r']) + V(0, .02, 0))), 'acc'), (t + .09, dict(), 'io')]
        prev = t + .09
    act(name, 'bow', dur, *ks, hits=times)
shots('shoot', 3, 1.15, [.6]); shots('shoot_twice', 3, 1.5, [.42, .74]); shots('shoot_low', -14, 1.2, [.62], low=.07); shots('shoot_far', 5, 1.4, [.68]); shots('shoot_sky', 52, 1.5, [.62])

# ---------------------------------------------------------------- staff
T = S['staff']
act('bolt', 'staff', 1.0, (.3, dict(p=(-.01, -.03, -.03), pr=(-2, -22, 0), s=(-4, -14, 0), look=(0, 0), r=(-.2, .2, .08), er=(-1, -.2, 0), w=(-.15, .9, -.35), l=(.06, .15, .24)), 'io'), (.47, dict(fr=(-.1, .09, 0, 0, -8), p=(0, -.05, .06), pr=(6, 14, 0), s=(10, 18, 0), r=(-.05, .2, .31), w=(.05, .35, .95), l=(.2, .06, .02)), 'acc'), (.62, dict(p=(0, -.05, .06), r=(-.05, .21, .31)), 'dec'), (.84, dict(fr=(-.1, .05, .03, 5, -10), p=(0, -.02, .02), s=(2, 4, 0), w=(-.02, .95, .3)), 'io'), hits=[.47], swing=(.36, .5))
act('bolt_sweep', 'staff', 1.0, (.3, dict(p=(.01, -.04, -.02), pr=(0, 24, 0), s=(2, 24, 0), look=(0, 0), r=(.05, .14, .26), w=(.75, .6, 0), l=(.18, .1, .16)), 'io'), (.48, dict(p=(-.01, -.05, .05), pr=(4, -8, 0), s=(8, -8, 0), r=(-.12, .19, .3), w=(-.05, .4, .9)), 'acc'), (.6, dict(s=(8, -18, 0), r=(-.22, .2, .23), w=(-.55, .5, .65), l=(.24, .2, .14)), 'dec'), hits=[.48], swing=(.34, .56))
act('hurl', 'staff', 1.2, (.28, dict(p=(0, -.08, -.03), s=(14, -8, 0), look=(6, 0), l=(.12, .0, .22), r=(-.2, .1, .12)), 'io'), (.46, dict(p=(0, .0, -.03), pr=(-4, -16, 0), s=(-12, -12, 0), look=(-14, 0), l=(.2, .5, .02), el=(1, .2, -.2), r=(-.24, .24, .1), w=(-.2, .95, -.1)), 'io'), (.58, dict(fl=(.1, .13, 0, 0, 10), p=(0, -.07, .07), pr=(6, 14, 0), s=(18, -14, 0), look=(4, 0), l=(.08, .2, .32), el=(.7, -.4, -.2), r=(-.24, .12, .1)), 'acc'), (.72, dict(l=(.05, .1, .3)), 'dec'), hits=[.58])
act('nova', 'staff', 1.15, (.3, dict(p=(0, .0, 0), s=(-8, 0, 0), look=(-10, 0), r=(-.14, .4, .15), er=(-1, 0, 0), l=(.14, .4, .15), el=(1, 0, 0), w=(0, 1, 0)), 'io'), (.48, dict(p=(0, -.12, .01), s=(20, 0, 0), look=(10, 0), r=(-.17, .06, .23), w=(0, 1, 0), l=(.3, .02, .12), el=(.6, .3, -.5)), 'acc'), (.68, dict(p=(0, -.11, .01), l=(.32, .04, .08)), 'dec'), hits=[.48])
act('cataclysm', 'staff', 1.7, (.2, dict(p=(0, -.08, 0), s=(20, 0, 0), look=(18, 0), r=(-.12, .06, .22), l=(.1, .06, .22)), 'io'), (.45, dict(p=(0, .01, 0), pr=(-3, 4, 0), s=(-18, 0, 0), look=(-26, 0), r=(-.2, .5, .06), er=(-1, 0, 0), l=(.22, .5, .06), el=(1, 0, 0), w=(-.08, 1, -.05), wind=16), 'io'), (.58, dict(s=(-20, 0, 0)), 'io'), (.66, dict(p=(0, -.1, .05), s=(24, 0, 0), look=(6, 0), r=(-.1, .16, .31), l=(.12, .18, .31), w=(.05, .7, .7), wind=0), 'acc'), (.82, dict(p=(0, -.09, .04)), 'dec'), hits=[.66])
act('conjure', 'staff', 1.2, (.3, dict(l=(.05, .1, .26), look=(8, 6), s=(6, 0, 0), r=(-.22, .08, .14)), 'io'), (.5, dict(l=(.16, .34, .22), el=(1, 0, 0), look=(-6, 6), s=(-6, 0, 0), r=(-.22, .16, .16), w=(-.1, .98, .1)), 'io'), (.62, dict(l=(.06, .2, .32), el=(.7, -.4, -.3), s=(8, -8, 0), look=(0, 0), p=(0, -.05, .04)), 'acc'), (.8, dict(l=(.06, .19, .31)), 'dec'), hits=[.62])
act('blink', 'staff', .7, (.35, dict(p=(0, -.13, 0), s=(26, 0, 0), look=(22, 0), r=(-.1, .12, .2), l=(.08, .12, .2)), 'io'), (.5, dict(p=(0, -.14, 0)), 'lin'), (.75, dict(p=(0, .0, 0), s=(-8, 0, 0), look=(-6, 0), r=(-.24, .14, .12), l=(.26, .14, .08), wind=10), 'dec'), hits=[.4])
act('read', 'staff', 1.5, (.2, dict(l=(.05, .08, .24), look=(18, 6), s=(6, 0, 0)), 'io'), (.45, dict(l=(.07, .1, .25), look=(20, 10), r=(-.23, .1, .14)), 'io'), (.6, dict(l=(.26, .32, .16), el=(1, 0, 0), look=(-8, 0), s=(-14, 0, 0), p=(0, .0, 0), r=(-.27, .3, .12), wind=16), 'dec'), (.72, dict(s=(16, 0, 0), look=(6, 0), l=(.22, .06, .26), r=(-.18, .06, .24), p=(0, -.08, .02), wind=0), 'acc'), (.85, dict(p=(0, -.07, .02)), 'io'), hits=[.72])
act('lash', 'staff', 1.0, (.3, dict(p=(0, .0, -.02), pr=(-2, -14, 0), s=(-12, -8, 0), look=(-12, 0), r=(-.17, .5, .04), er=(-1, 0, 0), w=(-.05, .97, -.25), l=(.18, -.02, .1), wind=10), 'io'), (.46, dict(fr=(-.1, .09, 0, 0, -8), p=(0, -.07, .06), pr=(6, 16, 0), s=(18, 18, 0), look=(4, 0), r=(-.03, .14, .31), w=(.05, -.05, 1), l=(.26, .18, -.02), wind=0), 'acc'), (.6, dict(r=(.02, .06, .29), w=(.2, -.3, .95)), 'dec'), (.84, dict(fr=(-.1, .05, .03, 5, -10), p=(0, -.02, .02), s=(4, 4, 0), r=(-.18, .06, .2), w=(0, .9, .4), er=T['er']), 'io'), hits=[.46], swing=(.34, .56))
act('storm_eye', 'staff', 1.4, (.35, dict(r=(-.16, .5, .06), er=(-1, 0, 0), w=(0, 1, 0), look=(-24, 0), s=(-10, 0, 0), l=(.26, .12, .1), wind=14), 'io'), (.6, dict(l=(.3, .3, .06), el=(1, 0, 0), s=(-12, 0, 0)), 'io'), (.72, dict(p=(0, -.06, 0), r=(-.18, .12, .2), l=(.06, .12, .22), look=(6, 0), s=(10, 0, 0), wind=0), 'acc'), hits=[.55])
act('twin_hex', 'staff', 1.35, (.22, dict(l=(.04, .12, .26), look=(10, 0), s=(8, 0, 0), r=(-.18, .12, .18)), 'io'), (.4, dict(pr=(2, 26, 0), s=(6, 14, 0), look=(0, 24), r=(-.04, .2, .3), w=(.15, .12, .98), l=(.2, .06, .06)), 'acc'), (.52, dict(), 'io'), (.66, dict(pr=(2, -14, 0), s=(6, -12, 0), look=(0, -24), r=(-.12, .16, .28), w=(-.1, .12, .98), l=(.05, .2, .32)), 'acc'), (.8, dict(), 'io'), hits=[.4, .66], swing=(.28, .42))

# ---------------------------------------------------------------- mace, relic, hammer, crook
M = S['mace']
act('mace', 'mace', .9, (.27, dict(p=(-.01, -.03, -.04), pr=(-2, -36, 0), s=(-6, -20, -4), look=(0, 0), r=(-.22, .36, .0), er=(-1, 0, -.2), w=(-.2, .7, -.7), l=(.08, .12, .25)), 'io'), (.44, dict(fl=(.1, .16, 0, 0, 6), p=(0, -.08, .07), pr=(6, 0, 0), s=(18, 20, 4), r=(-.02, .12, .31), w=(.1, .1, 1), ws=(0, -1, 0), l=(.17, .04, .12)), 'acc'), (.56, dict(s=(24, 28, 4), r=(.06, -.02, .26), w=(.35, -.5, .8)), 'dec'), (.8, dict(fl=(.1, .11, .03, 5, 6), p=(0, -.04, .03), s=(8, 8, 0), r=M['r'], w=M['w'], er=N['er'], ws=M['ws']), 'io'), hits=[.44], swing=(.3, .54))
act('smite', 'mace', 1.1, (.35, dict(p=(0, .0, -.03), pr=(-3, -20, 0), s=(-12, -10, 0), look=(-14, 0), r=(-.16, .5, .04), er=(-1, 0, 0), w=(0, 1, -.1), l=(.14, .16, .22)), 'io'), (.44, dict(r=(-.16, .51, .03)), 'lin'), (.54, dict(fl=(.1, .17, 0, 0, 6), p=(0, -.12, .08), pr=(8, -4, 0), s=(28, 10, 0), look=(8, 0), r=(-.04, .06, .31), w=(.05, -.1, 1), ws=(0, -1, 0)), 'acc'), (.68, dict(p=(0, -.12, .08)), 'dec'), (.85, dict(fl=(.1, .11, .03, 5, 6), p=(0, -.04, .03), s=(8, 4, 0), r=M['r'], w=M['w'], er=N['er'], ws=M['ws']), 'io'), hits=[.54], swing=(.44, .58))
act('heal', 'mace', 1.1, (.3, dict(s=(6, 0, 0), look=(12, 0), l=(.04, .08, .22), r=(-.17, .0, .15)), 'io'), (.52, dict(p=(0, -.01, .03), pr=(0, -6, 0), s=(-6, -6, 0), look=(-6, 0), l=(.06, .32, .28), vz=(0, .25, 1), v=(0, 1, -.25)), 'io'), (.72, dict(l=(.06, .31, .28)), 'io'), hits=[.5])
act('ward', 'mace', 1.15, (.3, dict(l=(.0, .12, .22), r=(-.06, .1, .22), w=(.3, .95, 0), s=(8, 0, 0), look=(14, 0)), 'io'), (.52, dict(l=(.24, .26, .2), vz=(.5, .1, 1), r=(-.27, .28, .16), w=(-.35, .93, .1), s=(-8, 0, 0), look=(-4, 0), p=(0, -.01, .02)), 'dec'), (.75, dict(s=(-7, 0, 0)), 'io'), hits=[.46])
act('cleanse', 'mace', 1.25, (.3, dict(p=(0, -.1, 0), s=(22, 0, 0), look=(22, 0), l=(.06, .04, .2), r=(-.1, .04, .2), w=(.1, .6, .8)), 'io'), (.56, dict(p=(0, .0, 0), s=(-12, 0, 0), look=(-20, 0), l=(.2, .46, .1), el=(1, 0, 0), vz=(.2, .7, .6), r=(-.24, .36, .1), er=(-1, 0, 0), w=(-.2, .97, 0)), 'io'), (.76, dict(), 'io'), hits=[.54])
act('dawn', 'mace', 1.8, (.22, dict(p=(0, -.14, 0), s=(28, 0, 0), look=(26, 0), l=(.05, .04, .2), r=(-.08, .04, .2)), 'io'), (.5, dict(p=(0, .01, 0), pr=(-3, 0, 0), s=(-18, 0, 0), look=(-30, 0), l=(.13, .53, .08), el=(1, 0, 0), vz=(0, .5, .85), r=(-.26, .4, .08), er=(-1, 0, 0), w=(-.3, .95, 0), wind=14), 'io'), (.78, dict(s=(-16, 0, 0), wind=8), 'io'), hits=[.5])
act('bless', 'mace', 1.0, (.3, dict(r=(-.1, .1, .22), w=(.1, .95, .2), look=(12, 0), s=(6, 0, 0)), 'io'), (.55, dict(r=(-.12, .32, .28), er=(-.9, -.3, -.2), w=(0, .85, .5), look=(-2, 0), s=(-3, 4, 0), p=(0, -.02, .02)), 'io'), (.75, dict(), 'io'), hits=[.52])
def toll(f):
    on = min(1, f / .15) * min(1, (1 - f) / .18); on = on*on*(3-2*on); a = math.sin(math.tau * 3 * np.clip((f - .15) / .67, 0, 1))
    q = blend(M, P(M, r=(-.05, .47, .16), er=(-1, 0, 0), w=(0, 1, .1), l=(.1, .12, .2), s=(-8, 0, 0), look=(-12, 0)), on); q['w'] = np.array(q['w']) + V(.75 * a * on, 0, .15 * a * on); q['r'] = np.array(q['r']) + V(-.03 * a * on, 0, 0); q['s'] = np.array(q['s']) + V(0, 0, 4 * a * on); return q
n = round(1.6 * FPS); keep('toll', [toll(i / n) for i in range(n + 1)], hits=[.42, .78, 1.13])
K = S['hammer']
act('smash', 'hammer', 1.05, (.32, dict(p=(-.01, -.02, -.04), pr=(-4, -24, 0), s=(-12, -12, 0), look=(0, 0), r=(-.08, .45, .02), er=(-1, .2, 0), w=(-.05, .5, -.85), ws=(0, .9, .4), go=-.1), 'io'), (.42, dict(r=(-.05, .46, .14), w=(0, 1, .05), p=(0, -.02, .02)), 'acc'), (.5, dict(fl=(.12, .17, 0, 0, 8), p=(0, -.13, .08), pr=(8, -6, 0), s=(28, 2, 0), look=(8, 0), r=(-.02, .07, .31), er=(-.8, -.2, -.3), w=(.02, -.05, 1), ws=(0, -1, 0)), 'lin'), (.6, dict(p=(0, -.15, .08), s=(34, 2, 0), r=(-.02, -.02, .27), w=(.02, -.45, .9)), 'dec'), (.72, dict(), 'io'), (.88, dict(fl=(.12, .11, .03, 5, 8), p=(0, -.05, .03), s=(12, 2, 0), r=(-.08, .03, .22), w=(-.3, .65, .65), ws=(.2, 0, 1)), 'io'), hits=[.5], swing=(.34, .56))
act('judge', 'hammer', 1.3, (.25, dict(p=(-.02, -.08, -.03), pr=(0, -40, 0), s=(10, -26, 0), look=(0, 0), r=(-.22, .02, .1), w=(-.6, -.3, -.6), ws=(.7, 0, -.7), go=-.1), 'io'), (.42, dict(p=(0, -.05, .05), pr=(2, 2, 0), s=(-6, 18, 0), r=(.04, .3, .26), er=(-.9, 0, 0), w=(.4, .9, .1)), 'acc'), (.5, dict(p=(0, -.01, .0), pr=(-3, -14, 0), s=(-14, -4, 0), r=(-.07, .47, .04), w=(0, .7, -.7), ws=(0, .8, .5)), 'io'), (.63, dict(fl=(.12, .17, 0, 0, 8), p=(0, -.14, .08), pr=(9, -4, 0), s=(31, 2, 0), look=(8, 0), r=(-.02, .04, .3), er=(-.8, -.2, -.3), w=(.02, -.25, .97), ws=(0, -1, 0)), 'acc'), (.78, dict(), 'dec'), (.9, dict(fl=(.12, .11, .03, 5, 8), p=(0, -.05, .03), s=(12, 2, 0), r=(-.08, .03, .22), w=(-.3, .65, .65), ws=(.2, 0, 1)), 'io'), hits=[.4, .63], swing=(.3, .66))
act('invoke', 'hammer', 1.1, (.3, dict(g=0, r=(-.2, .02, .16), w=(-.2, .8, .5), l=(.05, .14, .24), look=(8, 0), s=(6, 0, 0)), 'io'), (.52, dict(l=(.1, .33, .28), el=(1, -.2, 0), look=(-4, 0), s=(-6, -6, 0), p=(0, -.02, .03)), 'io'), (.72, dict(), 'io'), hits=[.5])
C_ = S['crook']
act('crook', 'crook', 1.0, (.28, dict(p=(-.01, -.06, -.02), pr=(0, -34, 0), s=(6, -22, 0), look=(0, 0), r=(-.2, .14, .1), w=(-.55, .75, -.4), ws=(.7, 0, -.7), g=1, go=-.14), 'io'), (.45, dict(p=(0, -.09, .05), pr=(4, 0, 0), s=(14, 12, 0), r=(-.02, .12, .3), w=(.1, .25, .97), ws=(1, 0, 0)), 'acc'), (.56, dict(pr=(4, 8, 0), s=(14, 32, 0), r=(.12, .1, .25), w=(.85, .15, .45), ws=(.4, 0, -.9)), 'dec'), (.8, dict(g=0, s=(4, 8, 0), r=(-.1, .08, .22), w=(.3, .9, .3), ws=(0, 0, 1), l=(.14, .0, .16)), 'io'), hits=[.45], swing=(.3, .58))
act('whistle', 'crook', 1.4, (.22, dict(l=(.05, .27, .16), el=(1, -.4, 0), look=(-6, 0), s=(-4, 0, 0)), 'io'), (.42, dict(l=(.05, .28, .15), look=(-16, 0), s=(-8, 0, 0)), 'io'), (.58, dict(l=(.3, .32, .2), el=(1, 0, -.4), look=(0, 0), s=(-2, -14, 0), r=(-.2, .16, .18), p=(0, -.03, .03), wind=12), 'dec'), (.78, dict(wind=0), 'io'), hits=[.58])
act('soothe', 'crook', 1.1, (.3, dict(l=(.04, .06, .22), look=(12, 0), s=(8, 0, 0)), 'io'), (.55, dict(l=(.08, .26, .31), el=(.9, -.4, 0), look=(0, 0), s=(2, -8, 0), p=(0, -.03, .03)), 'io'), (.75, dict(), 'io'), hits=[.5])

# ---------------------------------------------------------------- crossbow and firearm, sling, spear, throw
A_ = S['aim']
act('loose', 'aim', 1.15, (.26, dict(p=(0, -.035, .01), pr=(0, -36, 0), s=(3, 2, 0), look=(3, 0), r=(-.1, .18, .12), er=(-1, -.1, -.1), w=(.55, .0, .83), go=.16), 'io'), (.42, dict(s=(4, 2, 0)), 'io'), (.47, dict(), 'lin'),
    (.53, dict(p=(0, -.045, -.03), s=(-7, -2, 0), look=(-2, 0), r=(-.12, .2, .08), w=(.55, .2, .81)), 'dec'), (.7, dict(p=(0, -.035, .0), s=(4, 2, 0), look=(2, 0), r=(-.1, .15, .13), w=(.53, -.04, .85)), 'io'), hits=[.46])
act('sling_shot', 'sling', 1.35, (.15, dict(p=(0, -.03, -.02), pr=(0, -34, 0), s=(-4, -6, 0), look=(0, 0), r=(-.2, .38, .02), er=(-1, 0, 0), w=(-.2, .1, -1)), 'io'),
    *[(.15 + .065*(i + 1), dict(r=(-.19 + .02*x, .43, .03 + .02*z), w=(x, .12, z)), 'lin') for i, (x, z) in enumerate(((-1, .1), (0, 1), (1, 0), (0, -1), (-1, 0)))],
    (.55, dict(fl=(.12, .22, 0, 0, 4), p=(0, -.07, .07), pr=(4, -8, 0), s=(14, 14, 0), r=(-.05, .3, .3), er=(-.9, -.2, 0), w=(.05, .5, .87)), 'acc'),
    (.66, dict(p=(0, -.08, .08), s=(20, 24, 0), r=(.05, .02, .27), w=(.45, -.75, .5)), 'dec'), (.84, dict(fl=(.12, .16, .03, 6, 4), p=(0, -.05, .03), s=(8, 10, 0), r=(-.18, -.04, .15), w=(0, -1, .1)), 'io'), hits=[.55], swing=(.2, .58))
act('thrust', 'spear', .95, (.3, dict(p=(0, -.06, -.05), pr=(0, -42, 0), s=(3, -8, 0), look=(0, 0), r=(-.17, .03, .0), w=(.68, .05, .73), go=.24), 'io'),
    (.44, dict(fl=(.11, .29, 0, 0, 4), p=(0, -.1, .11), pr=(7, -14, 0), s=(15, 10, 0), r=(-.04, .08, .26), w=(.08, .36, .93), go=.05), 'acc'), (.55, dict(p=(0, -.1, .12), r=(-.03, .08, .27)), 'dec'),
    (.78, dict(fl=(.11, .2, .035, 6, 4), p=(0, -.05, .03), pr=(2, -26, 0), s=(8, 6, 0), r=(-.12, .01, .11), w=(.45, .2, .87), go=.19), 'io'), hits=[.44], swing=(.3, .5))
act('fling', 'dart', 1.0, (.32, dict(p=(-.01, -.05, -.05), pr=(-2, -44, 0), s=(-10, -14, 0), look=(0, 0), r=(-.25, .34, -.06), er=(-1, 0, -.1), w=(.7, .12, .7), l=(.12, .2, .26)), 'io'),
    (.46, dict(fl=(.12, .26, 0, 0, 4), p=(0, -.07, .09), pr=(6, -6, 0), s=(16, 16, 0), r=(-.04, .27, .31), er=(-.9, -.1, 0), w=(.05, .42, .9), l=(.17, .02, .08)), 'acc'),
    (.58, dict(p=(0, -.09, .09), s=(24, 26, 0), r=(.08, -.04, .23), w=(.5, -.6, .6)), 'dec'), (.82, dict(fl=(.12, .18, .035, 6, 4), p=(0, -.05, .03), s=(8, 10, 0), r=(-.19, .02, .15), w=(.16, .55, .82), l=(.12, .1, .2)), 'io'), hits=[.46], swing=(.34, .56))

# ---------------------------------------------------------------- gestures with any weapon in hand
U = P(N, p=(0, -.02, 0), pr=(0, -10, 0), w=(.1, .5, .85), v=(0, .8, .6))
E = lambda name, dur, *k, **o: act(name, U, dur, *k, **o)
E('point', 1.0, (.25, dict(l=(.1, .16, .16), s=(-4, 8, 0)), 'io'), (.45, dict(l=(.1, .24, .33), el=(.8, -.5, 0), s=(8, -14, 0), p=(0, -.05, .05), look=(-2, 0)), 'dec'), (.75, dict(), 'io'), hits=[.42])
E('push', .8, (.25, dict(l=(.1, .1, .16), r=(-.12, .06, .14), s=(4, 0, 0)), 'io'), (.45, dict(l=(.08, .16, .32), s=(16, -14, 0), p=(0, -.07, .07), pr=(6, -10, 0), look=(0, 0)), 'acc'), (.65, dict(p=(0, -.07, .08)), 'dec'), hits=[.44])
E('search', 1.0, (.3, dict(p=(0, -.24, .02), pr=(10, -10, 0), s=(34, 0, 0), look=(30, 0), l=(.1, .06, .28), fl=(.12, .13, 0, 0, 10), fr=(-.12, -.12, .03, 28, -14)), 'io'), (.5, dict(l=(.04, .02, .31), s=(38, -8, 0)), 'io'), (.7, dict(l=(.13, .1, .24)), 'io'), hits=[.5])
E('lever', .85, (.3, dict(l=(.1, .32, .28), look=(-6, 0), s=(-4, 0, 0)), 'io'), (.52, dict(l=(.1, .02, .27), s=(24, 0, 0), p=(0, -.12, .03), look=(12, 0)), 'acc'), (.68, dict(), 'dec'), hits=[.48])
E('drink', 1.1, (.28, dict(l=(.1, .02, .2), look=(10, 6)), 'io'), (.5, dict(l=(.05, .24, .17), el=(1, -.2, 0), v=(-.4, .8, -.3), look=(-18, 0), s=(-8, 0, 0)), 'io'), (.72, dict(look=(-26, 0), s=(-10, 0, 0)), 'io'), hits=[.55])
E('toss', .9, (.3, dict(l=(.2, -.02, -.02), s=(6, 16, 0), pr=(0, 4, 0), look=(0, 0), p=(0, -.06, -.02)), 'io'), (.48, dict(l=(.1, .24, .31), s=(4, -14, 0), pr=(0, -18, 0), p=(0, -.03, .05)), 'acc'), (.62, dict(l=(.08, .32, .27)), 'dec'), hits=[.46])
E('mend', 1.4, (.22, dict(p=(0, -.27, .03), pr=(12, 0, 0), s=(34, 0, 0), look=(34, 0), l=(.09, .04, .3), r=(-.09, .02, .27), w=(-.6, .5, .3), fl=(.13, .14, 0, 0, 10), fr=(-.12, -.14, .035, 32, -10)), 'io'), (.4, dict(l=(.05, .0, .31)), 'io'), (.55, dict(l=(.1, .07, .29), s=(30, 0, 0)), 'io'), (.68, dict(l=(.05, .0, .31), s=(35, 0, 0)), 'io'), (.8, dict(s=(28, 0, 0)), 'io'), hits=[.62])
E('listen', 1.3, (.25, dict(p=(0, -.22, 0), pr=(8, 0, 0), s=(28, 0, 0), look=(34, 0), l=(.13, -.02, .27), fl=(.12, .13, 0, 0, 10), fr=(-.12, -.12, .03, 28, -14)), 'io'), (.5, dict(look=(18, 30), l=(.13, -.05, .27)), 'io'), (.75, dict(look=(18, -28)), 'io'), hits=[.5])
E('slip', .6, (.35, dict(p=(0, -.17, -.02), pr=(8, 10, 0), s=(28, 14, 0), look=(10, 0), l=(.06, .1, .2), r=(-.08, .08, .18), wind=8), 'io'), (.7, dict(p=(0, -.08, .02), s=(12, 0, 0), l=(.2, .04, .0), r=(-.2, .04, .0)), 'dec'), hits=[.35])
E('smoke', 1.0, (.3, dict(l=(.18, .4, .1), el=(1, 0, 0), s=(-6, 0, 0), look=(-4, 0)), 'io'), (.45, dict(l=(.1, -.03, .28), s=(26, 0, 0), look=(20, 0), p=(0, -.17, .02), pr=(6, -10, 0)), 'acc'), (1, dict(p=(0, -.26, 0), s=(36, 0, 0), look=(30, 0), l=(.06, .12, .2), r=(-.06, .12, .2)), 'io'), hits=[.45])
E('dash', .8, (.25, dict(p=(0, -.12, -.03), s=(20, 0, 0), l=(.18, .0, -.06), r=(-.17, .06, .18), look=(2, 0)), 'io'), (.5, dict(p=(0, -.1, .1), pr=(14, -10, 0), s=(22, 0, 0), l=(.12, .14, .22), r=(-.2, .0, -.02), fl=(.1, .22, 0, 0, 4), wind=12), 'acc'), (.75, dict(p=(0, -.06, .05), wind=0), 'io'), hits=[.4])
E('select', .7, (.3, dict(s=(-7, 0, 0), look=(-8, 0), p=(0, .0, .01)), 'io'), (.6, dict(s=(5, 0, 0), look=(10, 0)), 'io'), hits=[.3])
# victories, one per temper
E('cheer', 1.8, (.18, dict(p=(0, -.09, 0), s=(14, 0, 0)), 'io'), (.34, dict(p=(0, .0, 0), r=(-.18, .5, .06), er=(-1, 0, 0), w=(0, 1, 0), l=(.25, .2, .12), s=(-14, 0, 0), look=(-22, 0)), 'dec'), (.5, dict(r=(-.17, .44, .08)), 'io'), (.62, dict(r=(-.18, .5, .06)), 'dec'), (.8, dict(), 'io'), hits=[.34])
E('thanks', 2.0, (.3, dict(l=(.02, .11, .16), s=(8, 0, 0), look=(20, 0), r=(-.2, .04, .14), w=(0, .9, .4)), 'io'), (.55, dict(s=(14, 0, 0), look=(28, 0), p=(0, -.03, 0)), 'io'), (.75, dict(s=(-4, 0, 0), look=(-14, 0)), 'io'), hits=[.4])
E('flourish', 1.6, (.2, dict(l=(.05, .3, .2), r=(-.2, .1, .1), s=(-4, 0, 0)), 'io'), (.45, dict(l=(.33, .1, .08), el=(.6, 0, -1), r=(-.02, .06, .22), p=(0, -.07, -.02), s=(34, 0, 0), look=(24, 0), fr=(-.14, -.16, 0, 0, -30)), 'io'), (.7, dict(), 'io'), hits=[.4])
E('omen', 2.0, (.3, dict(l=(.22, .34, .16), el=(1, 0, 0), r=(-.23, .2, .14), w=(-.1, 1, 0), look=(-20, 0), s=(-10, 0, 0), wind=14), 'io'), (.7, dict(l=(.24, .38, .12), wind=16), 'io'), hits=[.3])
E('show', 2.2, (.25, dict(r=(-.06, .14, .27), er=(-.9, -.3, 0), w=(.5, .85, .1), l=(.12, .1, .2), look=(12, -8), s=(2, 8, 0)), 'io'), (.45, dict(w=(.1, .95, .3), look=(8, -10)), 'io'), (.65, dict(r=(-.08, .18, .28), w=(-.45, .85, .25), look=(4, -14)), 'io'), (.8, dict(), 'io'), hits=[.45])
# down, on the floor, up again
FALL = P(U, p=(0, -.53, -.05), pr=(-86, 0, 4), s=(-2, 0, 0), look=(-84, 22), r=(-.29, .1, .03), er=(-1, -.3, 0), l=(.26, .06, -.04), el=(1, -.3, 0), w=(-.75, .6, .1), v=(.7, .7, 0), fr=(-.15, .5, -.075, -70, -20), fl=(.14, .44, -.03, -50, 16))
_G = solve(FALL, None)[4]; FALL['w'] = tuple(_G.T @ unit(V(-.55, .09, -.8)))  # the haft lies along the floor, head a little higher than the butt
act('down', U, 1.15, (.12, dict(p=(0, -.05, -.04), s=(-16, 8, 0), look=(-18, 10), r=(-.24, .14, .06), l=(.24, .16, .06)), 'dec'), (.4, dict(p=(0, -.33, -.03), pr=(-8, 0, 0), s=(22, 0, 0), look=(26, 0), l=(.1, .0, .22), r=(-.2, -.02, .16), fl=(.13, .16, 0, 0, 10), fr=(-.13, .06, 0, 0, -10)), 'io'), (.72, FALL, 'acc'), (.8, dict(p=(0, -.52, -.05), s=(4, 0, 0)), 'dec'), (1, FALL, 'io'), hits=[.72])
def lying(f):
    q = dict(FALL); b = math.sin(math.tau * f); q['s'] = (-2 - 2 * b, 0, 0); q['l'] = add(FALL['l'], 0, 0, .008 * b); return q
cycle('downed', 3, lying)
act('rise', FALL, 1.25, (.32, dict(P(U, p=(0, -.33, -.04), pr=(-22, 0, 0), s=(40, 0, 0), look=(10, 0), l=(.22, -.05, .02), r=(-.22, -.04, .04), fl=(.13, .17, 0, 0, 10), fr=(-.13, .1, 0, 0, -10))), 'io'), (.62, dict(p=(0, -.22, .02), pr=(8, 0, 0), s=(26, 0, 0), look=(16, 0), l=(.1, -.03, .24), r=(-.18, .0, .16), fr=(-.13, -.1, .03, 26, -10)), 'io'), (1, U, 'io'), end=U, hits=[.7])


# ================================================================ Blender
def conv(m):  # glTF rotation matrix → Blender axes
    Q = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float); return Q @ m @ Q.T

def rig(name):
    live = os.path.join(ROOT, f'apps/web/public/assets/models/characters/{name}.glb')
    tmp = os.path.join(ROOT, f'test-results/.{name}.glb'); os.makedirs(os.path.dirname(tmp), exist_ok=True)
    subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), '--decode', live, tmp], check=True, shell=os.name == 'nt')
    bpy.ops.import_scene.gltf(filepath=tmp); os.remove(tmp)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE'); h = lambda b: arm.data.bones[b].head_local
    arm['leg'] = (h('Pelvis').z - h('FootR').z) / (OFF['Pelvis'][1] - ANKLE); return arm  # poses are lengths of the reference rig

def action(arm, name):
    c = CLIPS[name]; baked = bake(c['frames'], c['loop'], FPS); n = len(baked)
    a = bpy.data.actions.new(name); a.use_fake_user = True; slot = a.slots.new('OBJECT', arm.name); bag = anim_utils.action_ensure_channelbag_for_slot(a, slot)
    def curve(path, i, vals):
        fc = bag.fcurves.new(path, index=i); fc.keyframe_points.add(n); co = np.empty(n * 2); co[0::2] = np.arange(n); co[1::2] = vals; fc.keyframe_points.foreach_set('co', co); fc.keyframe_points.foreach_set('interpolation', [1] * n); fc.update()
    miss = 0
    for bone in baked[0][0]:
        if bone not in arm.pose.bones: continue
        R = np.array(arm.data.bones[bone].matrix_local.to_3x3()); qs = []
        for L, *_ in baked:
            q = quat(R.T @ conv(L[bone]) @ R); q = np.array([q[3], q[0], q[1], q[2]]); qs.append(q if not qs or q @ qs[-1] > 0 else -q)
        qs = np.array(qs); arm.pose.bones[bone].rotation_mode = 'QUATERNION'
        for i in range(4): curve(f'pose.bones["{bone}"].rotation_quaternion', i, qs[:, i])
    def moved(bone, deltas):
        R = np.array(arm.data.bones[bone].matrix_local.to_3x3()); d = np.array([R.T @ V(x, -z, y) for x, y, z in deltas])
        for i in range(3): curve(f'pose.bones["{bone}"].location', i, d[:, i])
    moved('Pelvis', [(b[1] - OFF['Pelvis']) * arm.get('leg', 1) for b in baked])
    if 'Nock' in arm.pose.bones:
        moved('Nock', [b[2] - V(0, 0, -.12) * f['draw'] if b[2] is not None else V(0, 0, 0) for b, f in zip(baked, c['frames'])])  # from its rest behind the grip
        for i in range(3): curve('pose.bones["Arrow"].scale', i, [1 if b[2] is not None else .001 for b in baked])
    c['miss'] = {k: round(max(b[3][k] for b in baked), 3) for k in ('R', 'L', 'fR', 'fL')}
    return a, slot

def play(arm, a, slot):
    arm.animation_data_create(); arm.animation_data.action = a; arm.animation_data.action_slot = slot

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.fps = FPS
if argv[:1] == ['--sheet']:
    hero, names = argv[1], argv[2]; names = list(CLIPS) if names == 'all' else [c for n in names.split(',') for c in ([n] if n in CLIPS else [k for k in CLIPS if k.startswith(n)])]
    arm = rig(hero); out = os.path.join(ROOT, 'test-results/sheets'); os.makedirs(out, exist_ok=True)
    if '--weapon' in argv:
        import class_gear; class_gear.equip(arm, argv[argv.index('--weapon') + 1])
    sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'TEXTURE'; sh.show_shadows = False; sh.show_cavity = True
    big = 3 if "--big" in argv else 1; sc.render.resolution_x, sc.render.resolution_y = 230 * big, 250 * big; sc.render.film_transparent = False; sc.render.image_settings.file_format = 'JPEG'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.95; sc.collection.objects.link(cam); sc.camera = cam
    bpy.ops.mesh.primitive_plane_add(size=1); plane = bpy.context.object  # one board cell under the figure
    d = mathutils.Vector((-.85, -1, .32)).normalized(); cam.location = mathutils.Vector((0, 0, .68)) + d * 6; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    COLS = 8
    for nm in names:
        a, slot = action(arm, nm); play(arm, a, slot); n = len(CLIPS[nm]['frames']) - 1; hit = [h * FPS for h in CLIPS[nm]['hits'][:1]]
        fr = sorted({round(x) for x in np.linspace(0, n * (7/8 if CLIPS[nm]['loop'] else 1), COLS - len(hit))} | {round(h) for h in hit})[:COLS]
        for i, f in enumerate(fr):
            sc.frame_set(f); sc.render.filepath = os.path.join(out, f'.{hero}-{nm}-{i}.jpg'); bpy.ops.render.render(write_still=True)
        print('SHEET', nm, len(fr), CLIPS[nm]['miss'])
else:
    # the library keeps its own skeleton (the rig with the bowstring): taken from a hero, every clip would shift whenever that figure is rebuilt
    with bpy.data.libraries.load(os.path.join(ROOT, 'art/blender/heroes/hero_clips.blend')) as (_, got): got.objects = ['HeroRig']
    arm = got.objects[0]; sc.collection.objects.link(arm); arm.animation_data_clear()
    for x in list(bpy.data.actions): bpy.data.actions.remove(x)
    for x in list(bpy.data.libraries): bpy.data.libraries.remove(x)  # or Blender refuses to save over the file it read
    arm.name = arm.data.name = 'HeroRig'
    slots = {nm: action(arm, nm) for nm in CLIPS}
    play(arm, *slots['idle_guard'])
    for nm in CLIPS:
        for t in [('hit', h) for h in CLIPS[nm]['hits']] + [('step', h) for h in CLIPS[nm]['steps']]:
            m = slots[nm][0].pose_markers.new(t[0]); m.frame = round(t[1] * FPS)
    os.makedirs(os.path.join(ROOT, 'art/blender/heroes'), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'art/blender/heroes/hero_clips.blend'), compress=True)
    glb = os.path.join(ROOT, 'apps/web/public/assets/models/characters/hero-clips.glb')
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_step=1, export_yup=True, export_optimize_animation_size=False)
    subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), glb], check=True, shell=os.name == 'nt')
    rows = []
    for nm, c in CLIPS.items():
        x = {k: c[k] for k in ('hits', 'steps', 'swing', 'move') if c[k]}; x['dur'] = round(c['dur'], 3)
        if c['loop']: x['loop'] = True
        rows.append(f"  {nm}: {json.dumps(x)},")
        worst = c['miss']
        if max(worst['fR'], worst['fL']) > .03: print('FOOT OUT OF REACH', nm, worst)
    ts = ("// Generated by art/scripts/hero_clips.py: do not edit. Times in seconds at normal speed.\n"
          "export interface ClipInfo {\n  dur: number;\n  /** Moments of contact, release or effect; the first one is the impact the board waits for. */\n  hits?: number[];\n  /** Footfalls of a gait. */\n  steps?: number[];\n"
          "  /** Weapon trail, from and to. */\n  swing?: number[];\n  /** Metres per second the feet of a gait cover. */\n  move?: number;\n  loop?: boolean;\n}\nexport const CLIPS: Record<string, ClipInfo> = {\n" + '\n'.join(rows) + '\n};\n')
    open(os.path.join(ROOT, 'apps/web/src/app/render/art/clips.ts'), 'w', encoding='utf8', newline='\n').write(ts)
    print('CLIPS', len(CLIPS))
