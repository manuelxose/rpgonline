"""Choreography of the shared clip library: what every hero does with every weapon. Pure NumPy (poses in clip_rig.py, motion in clip_motion.py);
hero_clips.py turns it into the GLB, and `python art/scripts/hero_moves.py --json out.json [name…]` hands it to a viewer without Blender.

How a blow is written: gather (the weight goes to the back foot, the weapon away from the target), step in, contact with everything behind
it, follow-through until the weapon stops by itself, and the way back. Mages and healers keep their feet under the robe.
"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from clip_rig import OFF, PARENT, V, euler, quat, rot, unit
import clip_motion, clip_rig
from clip_motion import elbows, perform, report, settle, smooth, solve, stand

FPS, FAST = 30, 60  # loops and gestures; blows
N = dict(p=(0, 0, 0), pr=(0, 0, 0), s=(0, 0, 0), look=(0, 0), nod=0, r=(-.19, -.07, .07), l=(.19, -.07, .07), er=(-.7, -.5, -.6), el=(.7, -.5, -.6),
         w=(0, .5, .8), ws=(1, 0, 0), v=(0, 1, .2), vz=(0, 0, 1), g=0, go=0, k=0, fr=(-.11, -.05, 0, 0, -12), fl=(.11, .06, 0, 0, 12), draw=0, wind=0)
def P(base, **o): return {**base, **o}
# Stances, one per weapon family: the idle, the guard every action starts from and returns to.
S = {
    'guard': P(N, p=(0, -.045, -.005), pr=(1, -26, 0), s=(5, 4, 0), look=(1, 0), r=(-.19, .0, .19), w=(.16, .86, .5), ws=(0, 0, 1), l=(.1, .1, .235), v=(0, 1, .05), vz=(.15, 0, 1), k=1, fr=(-.17, -.15, 0, 0, -42), fl=(.11, .15, 0, 0, 4)),
    'axe': P(N, p=(0, -.06, 0), pr=(1, -22, 0), s=(8, 6, 0), look=(1, 0), r=(-.09, .05, .23), w=(-.62, .72, .3), ws=(.3, 0, 1), g=1, go=-.16, l=(.05, 0, .2), fr=(-.19, -.13, 0, 0, -38), fl=(.15, .14, 0, 0, 8)),
    'dagger': P(N, p=(0, -.1, .01), pr=(4, -24, 0), s=(16, 6, 0), look=(3, 0), r=(-.15, .05, .2), w=(.25, .35, .9), ws=(0, 1, 0), l=(.13, .1, .21), v=(-.3, .5, .8), vz=(1, 0, 0), fr=(-.17, -.17, 0, 16, -36), fl=(.12, .16, 0, 0, 4)),
    'bow': P(N, p=(0, -.025, 0), pr=(0, -28, 0), s=(2, 8, 0), look=(0, 4), r=(-.17, -.05, .12), w=(0, .4, .9), l=(.18, -.03, .17), v=(-.25, .86, .44), vz=(.5, -.2, .8), fr=(-.13, -.11, 0, 0, -48), fl=(.09, .1, 0, 0, 2)),
    'staff': P(N, p=(0, -.012, 0), pr=(0, 10, 0), s=(0, -2, 0), r=(-.21, .04, .15), er=(-.9, -.4, -.2), w=(-.04, 1, .03), l=(.16, -.03, .13), fr=(-.1, .0, 0, 0, -14), fl=(.1, .03, 0, 0, 14)),
    'mace': P(N, p=(0, -.025, 0), pr=(0, -14, 0), s=(3, 2, 0), r=(-.18, -.01, .17), w=(.1, .85, .5), ws=(0, 0, 1), l=(.11, .06, .225), v=(0, 1, 0), vz=(.2, 0, 1), k=1, fr=(-.12, -.06, 0, 0, -26), fl=(.1, .08, 0, 0, 6)),
    'hammer': P(N, p=(0, -.03, 0), pr=(0, -12, 0), s=(4, 2, 0), r=(-.1, .03, .21), w=(-.5, .78, .36), ws=(.2, 0, 1), g=1, go=-.14, fr=(-.13, -.06, 0, 0, -28), fl=(.12, .08, 0, 0, 8)),
    'crook': P(N, p=(0, -.015, 0), pr=(0, -8, 0), s=(2, 0, 0), r=(-.17, .07, .18), w=(.14, .98, .12), ws=(0, 0, 1), l=(.16, -.05, .12), fr=(-.11, -.04, 0, 0, -20), fl=(.1, .06, 0, 0, 10)),
    'hatchet': P(N, p=(0, -.065, .01), pr=(2, -28, 0), s=(10, 8, 0), r=(-.18, .03, .18), w=(.15, .7, .68), ws=(0, -1, 1), l=(.12, .1, .2), v=(0, 1, 0), fr=(-.17, -.15, 0, 0, -40), fl=(.12, .15, 0, 0, 4)),
    # the market's weapons (item_gear.py): crossbow and firearm, sling and net, spear and halberd, whatever is thrown
    'aim': P(N, p=(0, -.035, 0), pr=(0, -30, 0), s=(4, 6, 0), look=(2, 0), r=(-.12, .01, .14), er=(-.9, -.5, -.3), w=(.42, -.24, .87), ws=(0, 1, 0), g=1, go=.17, fr=(-.13, -.11, 0, 0, -44), fl=(.1, .1, 0, 0, 2)),
    'sling': P(N, p=(0, -.05, .01), pr=(2, -22, 0), s=(6, 8, 0), r=(-.21, -.06, .11), w=(-.06, -1, .12), ws=(1, 0, 0), l=(.13, .08, .2), v=(0, 1, 0), fr=(-.16, -.13, 0, 0, -36), fl=(.12, .13, 0, 0, 4)),
    'spear': P(N, p=(0, -.055, 0), pr=(0, -30, 0), s=(8, 6, 0), r=(-.12, .0, .1), er=(-1, -.3, -.4), w=(.5, .27, .83), ws=(0, 0, 1), g=1, go=.2, fr=(-.17, -.16, 0, 0, -42), fl=(.11, .16, 0, 0, 4)),
    'dart': P(N, p=(0, -.05, .01), pr=(2, -26, 0), s=(6, 8, 0), r=(-.21, .04, .13), w=(.16, .6, .78), ws=(0, -1, 1), l=(.12, .1, .2), v=(0, 1, 0), fr=(-.17, -.14, 0, 0, -38), fl=(.12, .14, 0, 0, 4)),
}
ROBED = {'staff', 'mace', 'hammer', 'crook'}
S = {st: elbows([stand(b)], FPS)[0] for st, b in S.items()}
CLIPS = {}
add = lambda a, *b: tuple(x + y for x, y in zip(a, b))
BUTT = dict(axe=.34, staff=.62, hammer=.36, crook=.62, spear=.62, dart=.5)
LONG = dict(guard=.74, axe=.58, dagger=.31, hatchet=.34, staff=.72, mace=.48, hammer=.56, crook=.55, spear=.76, dart=.7)  # what sticks out of the fist, for the trail and the report


def keep(name, make, dur, loop=False, hits=(), steps=(), swing=None, move=None, fps=FPS, held=None):
    """`make` returns the frames; it runs when somebody asks for the clip (`frames`)."""
    assert name not in CLIPS, name
    CLIPS[name] = dict(make=make, loop=loop, dur=round(dur * fps) / fps, fps=fps, hits=[round(h, 3) for h in hits], steps=list(steps), swing=swing, move=move, held=held)

def move(name, st, dur, *keys, home=None, hits=None, swing=None, end=None, fps=FAST, blade=True, jolt=1, **o):
    b = S[st] if isinstance(st, str) else st; hits = hits if hits is not None else [t for t, k in keys if k.get('tag') == 'hit']
    edge = (min(hits) - .2, max(hits) + .2) if blade and hits else None
    bare = o.pop('bare', st in ('staff', 'crook', 'hammer', 'hatchet', 'sling', 'dart') or isinstance(st, dict))
    keep(name, lambda: perform(b, dur, list(keys), fps, hits, home, end, jolt=jolt, edge=edge, bare=bare, **o), dur, hits=hits, swing=swing, fps=fps, held=st if isinstance(st, str) else None)

def frames(name):
    c = CLIPS[name]
    if 'frames' not in c: c['frames'] = c['make']()
    return c['frames']
def baked(name):
    """Local rotation of every bone, hips and string of every frame."""
    c = CLIPS[name]; return clip_rig.bake(frames(name), c['loop'], c['fps'], solve=solve)
def trail(name):
    """When the weapon cuts the air, from and to for each blow: the frames round a hit in which its tip goes fast."""
    c = CLIPS[name]; long = LONG.get(c['held'])
    if c['swing'] or not c['hits'] or not c['fps'] == FAST or not long or name.startswith('throw'): return c['swing']
    if name not in SWUNG: return None
    tip = []
    for q in frames(name): *_, tips, G = solve(q); o, _ = tips['chest']; H, W = tips['fist'][SWUNG[name]]; tip.append(o + G @ (H + W[:, 1] * long))
    v = np.linalg.norm(np.diff(np.array(tip), axis=0), axis=1) * FAST; out = []
    for h in sorted(c['hits']):
        n = min(len(v) - 1, round(h * FAST) - 1); lo = max(0, n - 10); i = lo + int(v[lo:n + 4].argmax()); lim = v[i] * .4; a = b = i  # a thrust is fastest just before it arrives
        while a > 0 and v[a - 1] > lim and i - a < 20: a -= 1
        while b < len(v) - 1 and v[b + 1] > lim and b - i < 12: b += 1
        a, b = a / FAST, (b + 1) / FAST
        if out and a <= out[-1] + .02: out[-1] = round(b, 3)
        elif b - a > .06: out += [round(a, 3), round(b, 3)]
    return out or None
def reach(name):
    """How far ahead of the body's own place the tip is at the impact."""
    c = CLIPS[name]
    if name not in SWUNG and name != 'crook_butt' or not LONG.get(c['held']): return None
    *_, tips, G = solve(frames(name)[round(c['hits'][0] * c['fps'])]); o, _ = tips['chest']; H, W = tips['fist'][SWUNG.get(name, 'R')]; return round(float((o + G @ (H + W[:, 1] * (LONG[c['held']] if name in SWUNG else -BUTT[c['held']])))[2]), 2)
# the hand that swings: a clip that is not here leaves no trail
SWUNG = {**dict.fromkeys('slash backslash lunge sunder sweep cleave hew whirl execute stab shadow_stab chop hook_chop bolt bolt_sweep lash twin_hex mace mace_back smite smash hammer_sweep judge crook thrust spear_sweep fling last_stand'.split(), 'R'), 'flurry': 'R'}


# ---------------------------------------------------------------- standing, walking, running
def cycle(name, dur, fn, **k):
    n = round(dur * FPS)
    def make():
        fr = [fn(i / n) for i in range(n + 1)]; out = {c: np.array([np.array(q[c], float)[:5] for q in fr]) for c in ('p', 'pr', 'fr', 'fl')}; clip_motion.grounded(out, FPS, True)
        for q, p in zip(fr, out['p']): q['p'] = p
        return settle(fr, FPS, True)
    keep(name, make, dur, True, **k)
wave = lambda f, at=0: math.cos(math.tau * (f - at))  # 1 at `at`

def gait(name, st, dur, dist, hold, lift, crouch, lean, arms, bob, run=False, climb=0):
    """One stride of both feet; the right one lands at 0. A foot that carries travels back at the speed of the ground, rolls over its ball and
    leaves from the toes; the hips fall onto each landing, turn with the leading leg, and the shoulders turn against them."""
    b = S[st]; half = dist * hold / 2; narrow = .07 if not run else .055; off = 34 if not run else 52; held = b['g'] > .5 or b['k'] > .5
    def foot(f, k):
        f %= 1; yaw = k * (7 if not run else 3)
        if f < hold:
            u = f / hold; z = half - 2 * half * u; pitch = off * smooth((u - (.58 if not run else .45)) / (.42 if not run else .55)) ** 1.3 - (15 if not run else 7) * (1 - smooth(u / .2)); up = 0; toe = max(0, pitch) * .92
        else:
            u = (f - hold) / (1 - hold); m = -2 * half * (1 - hold) / hold * .7; z = (2*u**3 - 3*u**2 + 1) * -half + (u**3 - 2*u**2 + u) * m + (3*u**2 - 2*u**3) * half + (u**3 - u**2) * m
            up = lift * math.sin(math.pi * u ** (.8 if run else .9)) + climb * smooth(u) * (1 - smooth((u - .8) / .2)); pitch = off * (1 - smooth(u / .55)) + (18 if run else 6) * math.sin(math.pi * u) - (15 if not run else 7) * smooth((u - .45) / .5); toe = max(0, pitch) * .5 * (1 - u)
        q = clip_motion.ankle(V(k * narrow, 0, z + clip_motion.BALL[2]), pitch, yaw); return (q[0], q[2], q[1] - clip_motion.ANKLE + up, pitch, yaw, toe)
    def fn(f):
        low = .055 if not run else hold / 2; hip = wave(f); q = {**b, 'fr': foot(f, -1), 'fl': foot(f + .5, 1), 'wind': min(20, dist * 11)}; side = math.sin(math.tau * (f + .03)); yaw = (9 if not run else 13) * hip; late = wave(f, .06)
        q['p'] = (-(.017 if not run else .01) * side, -crouch - bob * wave(2 * f, 2 * low), .006 * wave(2 * f, .1) + lean * .0012)
        q['pr'] = (lean * .4, yaw, -2.4 * side); q['s'] = (lean * .6 + b['s'][0] * .5 + (1.5 if not run else 3) * wave(2 * f, 2 * low + .12), -(1.75 if held else 2.05) * (9 if not run else 13) * late, 3.2 * math.sin(math.tau * (f - .02))); q['look'] = (lean * .2, 0)
        a = arms * (.05 if not run else .085); r, l = np.array(b['r'], float), np.array(b['l'], float); sr, sl = -wave(f, .05), wave(f, .05)
        if held: q['r'] = r + V(.006 * sr, .009 * wave(2 * f, 2 * low + .18), .022 * arms * sr); q['l'] = l + V(0, .009 * wave(2 * f, 2 * low + .2), .02 * arms * sl)
        else: q['r'] = r + V(-.01, .035 * abs(sr) * arms * (sr > 0) + .01, a * 1.5 * sr); q['l'] = l + V(.01, .035 * abs(sl) * arms * (sl > 0) + .01, a * 1.7 * sl)
        dip = .07 * wave(2 * f, 2 * low + .22) * (1.6 if run else 1); q['w'] = np.array(b['w'], float) + V(.03 * sr, dip * .6, -dip); q['v'] = np.array(b['v'], float) + (V(0, 0, 0) if b['k'] else V(0, dip * .4, -dip * .7)); return q
    cycle(name, dur, fn, steps=[0, round(dur / 2, 3)], move=round(dist / dur, 2))

for st, b in S.items():
    robe, two = st in ROBED, S[st]['g'] > .5 or S[st]['k'] > .5
    def idle(f, b=b, st=st):
        """Breath from the belly to the shoulders, the weight going slowly from leg to leg, the weapon a little behind the hand."""
        br, sway, turn_ = math.sin(math.tau * f * 3 - .4), math.sin(math.tau * f), math.sin(math.tau * f + .9); in_ = math.sin(math.tau * f * 3); q = dict(b)
        q['p'] = add(b['p'], .016 * sway, -.004 - .0045 * in_ - .004 * sway * sway, .006 * turn_); q['pr'] = add(b['pr'], .4 * in_, 2.4 * turn_, 1.5 * sway); q['s'] = add(b['s'], 1.7 * br, -2.6 * turn_, -1.9 * sway)
        q['look'] = add(b['look'], 1.2 * br, 6 * math.sin(math.tau * f + 2.1) + 3 * math.sin(math.tau * f * 2)); q['nod'] = 1.2 * sway
        q['r'] = add(b['r'], .003 * sway, .0085 * br, .004 * turn_); q['l'] = add(b['l'], .003 * sway, .0085 * math.sin(math.tau * f * 3 - .7), .003 * turn_)
        d = .02 * math.sin(math.tau * f * 3 - 1.1); q['w'] = add(b['w'], .015 * math.sin(math.tau * f - .6), d * .4, -d); q['wind'] = 2 + 2 * sway; return q
    cycle(f'idle_{st}', 6, idle)
    gait(f'walk_{st}', st, .93, .74 if robe else .9, .61, .045, .02 if robe else .032, 5, .7 if two else 1, .014)
    gait(f'run_{st}', st, .54, 1.3 if robe else 1.7, .36 if robe else .34, .15 if robe else .2, .055 if robe else .07, 15, .9 if two else 1, .024, run=True)
    gait(f'climb_{st}', st, .74, .56, .6, .1, .05, 13, .7, .022, climb=.08); gait(f'descend_{st}', st, .74, .56, .58, .09, .06, -2, .7, .026)
    CLIPS[f'climb_{st}']['move'] = CLIPS[f'descend_{st}']['move'] = .8
    fr, fl = b['fr'], b['fl']; R_, L_ = fr[4], fl[4]; quiet = dict(bare=not b['k'] and st not in ('dagger', 'bow'), blade=False, jolt=0)
    # on the spot: each foot is lifted and set down again as the body comes round
    move(f'turn_{st}', st, .6, (.10, dict(p=add(b['p'], .022, -.012, 0), s=add(b['s'], 0, 5, 1))), (.28, dict(fr=(fr[0] - .012, fr[1] - .02, R_ - 14), step=.22)), (.36, dict(p=add(b['p'], -.022, -.014, 0), s=add(b['s'], 0, 2, -1))), (.56, dict(fl=(fl[0], fl[1], L_), fr=(fr[0], fr[1], R_), step=.2)), hits=[], home=.6, fps=FPS, **quiet)
    CLIPS[f'turn_{st}']['loop'] = True

    # ---- reactions: the blow goes in at one shoulder and comes out through the feet
    back = .6 if robe else 1.
    move(f'hit_{st}', st, .7,
        (.07, dict(p=add(b['p'], .012, -.02, -.055), pr=add(b['pr'], -6, 16, 3), s=add(b['s'], -17, 20, 8), look=(-15, 20), r=add(b['r'], -.035, .05, -.07), l=add(b['l'], .035, .06, -.075))),
        (.17, dict(fr=(fr[0] - .015, fr[1] - .1 * back, R_ - 4), step=.12)),
        (.23, dict(p=add(b['p'], .004, -.075, -.055 * back), pr=add(b['pr'], 5, 6, 0), s=add(b['s'], 15, 8, -2), look=(11, 4), r=add(b['r'], .01, -.025, .01), l=add(b['l'], -.01, -.02, .0))),
        (.38, dict(p=add(b['p'], 0, -.055, -.03 * back), s=add(b['s'], 9, 3, 0))), home=.6, hits=[.06], **quiet)
    move(f'stagger_{st}', st, 1.2,
        (.08, dict(p=add(b['p'], .02, -.02, -.08), pr=add(b['pr'], -10, 26, 6), s=add(b['s'], -26, 28, 12), look=(-20, 34), r=add(b['r'], -.09, .09, -.09), l=add(b['l'], .11, .13, -.12))),
        (.22, dict(fr=(fr[0] - .05, fr[1] - .24 * back, R_ - 12), step=.17)),
        (.27, dict(p=add(b['p'], .01, -.12, -.17 * back), pr=add(b['pr'], -2, 14, 5), s=add(b['s'], 6, 12, 8), look=(4, 14), r=add(b['r'], -.12, .0, -.02), l=add(b['l'], .13, .04, -.04))),
        (.42, dict(fl=(fl[0] + .02, fl[1] - .2 * back, L_ + 6), step=.16)),
        (.46, dict(p=add(b['p'], .0, -.15, -.2 * back), pr=add(b['pr'], 9, 4, 0), s=add(b['s'], 26, 2, -3), look=(18, 2), r=add(b['r'], -.02, -.06, .02), l=add(b['l'], .03, -.06, .02))),
        (.70, dict(p=add(b['p'], .0, -.11, -.17 * back), s=add(b['s'], 15, 0, 0), look=(5, 0), r=b['r'], l=b['l'], g=b['g'])),
        (.92, dict(fl=(fl[0], fl[1], L_), step=.2)), home=1.1, hits=[.08], **quiet)
    move(f'knockback_{st}', st, 1.0,
        (.08, dict(p=add(b['p'], 0, -.03, -.06), pr=add(b['pr'], -12, 4, 0), s=add(b['s'], -18, 4, 0), look=(8, 0), r=add(b['r'], -.07, .1, .02), l=add(b['l'], .08, .12, .0))),
        (.20, dict(fr=(fr[0] - .05, fr[1] - .22 * back, R_ - 14), step=.15)),
        (.26, dict(p=add(b['p'], 0, -.19, -.13 * back), pr=add(b['pr'], 10, 0, 0), s=add(b['s'], 32, 0, 0), look=(4, 0), r=add(b['r'], -.03, -.04, .04), l=add(b['l'], .09, -.1, .02))),
        (.36, dict(fl=(fl[0] + .03, fl[1] - .06 * back, L_ + 6), step=.13)),
        (.52, dict(p=add(b['p'], 0, -.17, -.12 * back), s=add(b['s'], 28, 0, 0), g=b['g'], l=b['l'], r=b['r'])), home=.9, hits=[.075], **quiet)
    move(f'dodge_{st}', st, .85,
        (.08, dict(p=add(b['p'], .02, -.06, .0), s=add(b['s'], 8, -4, -4))),
        (.22, dict(fr=(fr[0] - .2 * back, fr[1] - .1 * back, R_ - 10), step=.15)),
        (.26, dict(p=add(b['p'], -.15 * back, -.15, -.08 * back), pr=add(b['pr'], -2, 26, 9), s=add(b['s'], 6, 20, 19), look=(3, -8), r=add(b['r'], -.03, .03, -.05), l=add(b['l'], .0, .03, .03))),
        (.36, dict(fl=(fl[0] - .1 * back, fl[1] - .04, L_), step=.13)),
        (.44, dict(p=add(b['p'], -.12 * back, -.12, -.05 * back), pr=add(b['pr'], 1, 12, 3), s=add(b['s'], 12, 8, 5), look=(2, 0))), home=.75, hits=[.18], **quiet)
    if b['k']: up = dict(L=(.03, .26, .34), F=(.0, .12, 1), A=(0, 1, -.1), r=add(b['r'], -.04, -.02, -.12), s=add(b['s'], 9, -12, 0))
    elif b['g']: up = dict(R=(-.15, .3, .32), W=(1, .2, .08), go=.27 if st != 'aim' else .2, s=add(b['s'], 8, 6, 0))
    elif st == 'dagger': up = dict(R=(.03, .27, .33), W=(.75, .65, .15), L=(-.03, .22, .31), A=(-.75, .65, .15), s=add(b['s'], 6, 0, 0))
    elif st in ('staff', 'crook'): up = dict(R=(-.13, .28, .32), W=(.72, .68, .1), L=(.13, .2, .32), A=(-.5, .8, .2), s=add(b['s'], 7, 0, 0))
    elif st == 'bow': up = dict(L=(.03, .26, .34), A=(-.8, .6, .1), F=(0, 0, 1), R=(-.12, .12, .22), s=add(b['s'], 7, 0, 0))
    else: up = dict(R=(-.05, .28, .33), W=(.8, .6, .1), L=(.12, .2, .28), s=add(b['s'], 6, 0, 0))
    move(f'block_{st}', st, .9,
        (.14, dict(**up, p=add(b['p'], 0, -.06, .025), look=(3, 0), fl=(fl[0], fl[1] + .05 * back, L_), step=.12)),
        (.22, dict(p=add(b['p'], .0, -.115, -.075), pr=add(b['pr'], -3, 4, 0), s=add(up['s'], -9, 6, 2), fr=(fr[0] - .02, fr[1] - .08 * back, R_ - 4), step=.1, look=(-2, 0))),
        (.36, dict(p=add(b['p'], 0, -.1, -.03), s=add(up['s'], 4, 0, 0), look=(4, 0))), (.5, dict(p=add(b['p'], 0, -.08, -.01))), home=.8, hits=[.168], bare=False, blade=False, jolt=0)

    # ---- conditions held over the idle
    def stunned(f, b=b):
        a = math.tau * f; q = dict(b); q['p'] = add(b['p'], .035 * math.cos(a), -.045 - .01 * math.cos(2 * a), .03 * math.sin(a)); q['pr'] = add(b['pr'], 5 * math.sin(a), 6 * math.cos(a), -5 * math.cos(a)); q['s'] = (22 + 6 * math.sin(a - .5), b['s'][1] + 5 * math.sin(a), 8 * math.cos(a - .5))
        q['look'] = (28 + 7 * math.cos(a - .8), 16 * math.sin(a - .8)); q['nod'] = 12 * math.sin(a - .8); q['g'] = 0; q['r'] = (-.19 - .015 * math.cos(a - .7), -.09 + .012 * math.sin(a), .1 + .03 * math.sin(a - .7)); q['l'] = (.19 + .015 * math.cos(a - .9), -.09, .1 + .03 * math.cos(a - .9)); q['w'] = (.1, -.35, .9); q['v'] = (.1, .4, .9) if not b['k'] else b['v']; return q
    cycle(f'stunned_{st}', 2.6, stunned)
    def held(f, b=b):
        a = math.tau * f; pull_ = max(0, math.sin(a)) ** 2; q = dict(b); q['p'] = add(b['p'], .035 * math.sin(a), -.055 - .02 * pull_, .025 * pull_); q['s'] = add(b['s'], 9 + 13 * pull_, 17 * math.sin(a), 7 * math.sin(a - .3)); q['pr'] = add(b['pr'], 0, 8 * math.sin(a + .2), 2 * math.cos(a)); q['look'] = (24 - 8 * pull_, 12 * math.sin(a - .4)); q['r'] = add(b['r'], 0, .02 * pull_, -.03 * pull_); q['l'] = add(b['l'], 0, .02 * pull_, -.02 * pull_); return q
    cycle(f'held_{st}', 1.9, held)
    def sick(f, b=b):
        a = math.tau * f; c = max(0, math.sin(2 * a)) ** 5; q = dict(b); q['p'] = add(b['p'], .008 * math.sin(a), -.045 - .022 * c, 0); q['s'] = add(b['s'], 18 + 13 * c + 2.5 * math.sin(a), 3 * math.sin(a), 3); q['look'] = (17 + 11 * c, 6 * math.sin(a)); q['pr'] = add(b['pr'], 2 * c, 0, 0)
        if not b['g'] and not b['k'] and st not in ('bow', 'dagger'): q['l'] = (.03, .02 + .012 * c, .15)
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
    keep(f'arrive_{st}', lambda: settle(clip_rig.sample([(x / dur, q, e) for x, q, e in ks], dur, FPS), FPS, bare=not b['k'] and st not in ('dagger', 'bow')), dur, hits=[AIR])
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
move('slash', 'guard', 1.2,
    (.13, dict(p=(-.03, -.065, -.05))),
    (.29, dict(p=(-.045, -.075, -.08), pr=(-3, -54, 2), s=(-5, -26, -7), look=(0, 0), R=(-.17, .46, -.17), W=(-.35, .45, -.82), L=(.06, .15, .36), F=(.1, .1, 1), A=(0, 1, 0))),
    (.40, dict(R=(-.13, .43, .12), W=(-.35, .93, -.1), fl=(.12, .38, 4), step=.2)),
    (.46, dict(p=(.0, -.11, .13), pr=(5, 0, 0), s=(12, 16, 4), R=(.0, .15, .37), W=(-.05, .05, .99), L=(.24, .16, .2), F=(.6, 0, .8), tag='hit')),
    (.57, dict(pr=(7, 16, 0), s=(20, 26, 6), R=(.12, -.2, .26), W=(.55, -.78, .3), L=(.3, .22, .02), F=(.9, .1, .4))),
    (.72, dict(p=(.02, -.12, .14), R=(.14, -.22, .2), W=(.72, -.66, .05), L=(.28, .2, .05), F=(.85, .1, .5))),
    home=1.08)
# the return stroke: wound up over the left hip behind the shield, unwinding low to high across the target
move('backslash', 'guard', 1.2,
    (.12, dict(p=(.02, -.07, -.03))),
    (.30, dict(p=(.045, -.11, -.02), pr=(4, 20, -2), s=(12, 32, 6), look=(2, 0), R=(.2, -.08, .1), W=(.62, -.35, -.72), E=(-.3, .6, -.7), L=(.2, .2, .2), F=(.7, 0, .7))),
    (.40, dict(R=(.16, .0, .24), W=(.93, -.1, .1), fl=(.13, .36, 6), step=.19)),
    (.47, dict(p=(.0, -.095, .11), pr=(3, -18, 0), s=(4, -6, -2), R=(-.02, .14, .36), W=(.1, .06, .99), L=(.2, .06, .1), F=(.8, 0, .5), tag='hit')),
    (.58, dict(pr=(0, -36, 0), s=(-4, -28, -6), R=(-.28, .3, .16), W=(-.72, .62, .05), L=(.22, .02, -.02), F=(.95, 0, .2))),
    (.72, dict(p=(-.01, -.09, .11), R=(-.27, .34, .06), W=(-.66, .68, -.25), L=(.18, .06, .12), F=(.6, 0, .8))),
    home=1.06)
# straight in behind the shield: the longest reach of the sword
move('lunge', 'guard', 1.15,
    (.12, dict(p=(-.02, -.08, -.05))),
    (.30, dict(p=(-.03, -.115, -.095), pr=(2, -58, 0), s=(6, -20, 0), look=(2, 0), R=(-.2, .02, -.2), W=(.12, .06, .99), E=(1, 0, 0), L=(.04, .12, .36), F=(.05, 0, 1))),
    (.44, dict(fl=(.11, .5, 2), step=.2)),
    (.47, dict(p=(.0, -.19, .22), pr=(8, -14, 0), s=(12, 10, 0), R=(-.03, .17, .4), W=(.02, .0, 1), E=(1, .2, 0), L=(.26, .08, .06), F=(.9, 0, .3), tag='hit')),
    (.56, dict(p=(.0, -.205, .245), pr=(9, -8, 0), s=(14, 14, 0), R=(.0, .15, .42), W=(.03, -.03, 1), E=(.9, -.4, 0))),
    (.68, dict(p=(.0, -.17, .19), R=(-.06, .08, .3), W=(.05, .12, .98), L=(.2, .1, .2), F=(.5, 0, .9))),
    home=1.02, blade=False)
# the finisher: both the sword and the man come down from as high as he reaches
move('sunder', 'guard', 1.55,
    (.18, dict(p=(-.02, -.13, -.05), pr=(6, -34, 0), s=(16, -10, 0), look=(4, 0), R=(-.2, .02, .08), W=(-.35, -.1, .9), L=(.1, .1, .3), F=(.1, 0, 1))),
    (.46, dict(p=(-.02, .03, .0), pr=(-8, -40, 0), s=(-16, -16, -4), look=(-2, 0), R=(-.1, .53, -.12), W=(-.1, .3, -.95), L=(.16, .32, .24), F=(.2, .3, .9))),
    (.62, dict(p=(-.01, .02, .12), R=(-.05, .52, .12), W=(-.06, .99, -.05), fl=(.13, .46, 6), step=.26)),
    (.69, dict(p=(.0, -.17, .2), pr=(12, -6, 0), s=(26, 8, 2), look=(6, 0), R=(-.01, .08, .38), W=(.02, .0, 1), L=(.26, .14, .02), F=(.9, .1, .3), tag='hit')),
    (.80, dict(p=(.0, -.235, .21), pr=(15, 2, 0), s=(36, 12, 2), look=(12, 0), R=(.04, -.17, .3), W=(.16, -.62, .77), L=(.3, .1, -.08), F=(.95, .1, .1))),
    (1.02, dict(p=(.0, -.225, .2), R=(.05, -.18, .27), W=(.2, -.66, .7), L=(.28, .1, -.02))),
    home=1.42, jolt=1.5)
# all the way round at the height of the ribs: every enemy in front pays
move('sweep', 'guard', 1.35,
    (.14, dict(p=(-.03, -.09, -.04))),
    (.34, dict(p=(-.05, -.15, -.05), pr=(2, -66, 0), s=(10, -36, 0), look=(2, 0), R=(-.25, .1, -.24), W=(-.62, .1, -.78), E=(.8, 0, -.6), L=(.02, .16, .34), F=(-.1, 0, 1))),
    (.45, dict(R=(-.32, .1, .08), W=(-.98, .02, .2), E=(.2, 0, 1), fl=(.17, .36, 14), step=.22)),
    (.52, dict(p=(.01, -.16, .1), pr=(5, -8, 0), s=(12, 10, 0), R=(-.03, .12, .38), W=(-.12, .0, .99), E=(1, 0, .1), L=(.27, .12, .08), F=(.9, 0, .3), tag='hit')),
    (.61, dict(pr=(5, 26, 0), s=(12, 40, 0), R=(.3, .1, .2), W=(.96, .02, .25), E=(.2, 0, -1), L=(.24, .14, -.22), F=(.8, 0, -.6))),
    (.72, dict(p=(.03, -.15, .08), pr=(4, 34, 0), s=(10, 46, 0), look=(2, 10), R=(.3, .14, .06), W=(.62, .2, -.76), E=(-.75, 0, -.6))),
    (.86, dict(R=(.26, .16, .1), W=(.6, .5, -.6))),
    home=1.2)
# the shield as a ram: from the back heel, through the shoulder, into the face
move('bash', 'guard', 1.1,
    (.12, dict(p=(.0, -.08, -.05))),
    (.27, dict(p=(.01, -.125, -.09), pr=(4, 2, 0), s=(12, 26, 2), look=(3, 0), L=(.14, .1, .06), F=(.5, 0, .85), A=(.05, 1, .1), R=(-.22, -.08, .1), W=(-.3, .3, .9))),
    (.41, dict(fl=(.09, .44, 0), step=.2)),
    (.44, dict(p=(.01, -.12, .18), pr=(9, -34, 0), s=(14, -28, 0), L=(.02, .22, .38), F=(.0, .05, 1), A=(0, 1, -.05), R=(-.26, -.06, -.12), W=(-.4, .5, .75), tag='hit')),
    (.53, dict(p=(.01, -.115, .2), pr=(8, -40, 0), s=(12, -36, 0), L=(.0, .25, .4), F=(-.05, .1, 1))),
    (.66, dict(p=(.0, -.1, .15), L=(.03, .18, .34), F=(.0, 0, 1))),
    home=.98, blade=False)


# ---------------------------------------------------------------- two-handed axe
move('cleave', 'axe', 1.45,
    (.17, dict(p=(-.03, -.11, -.04), pr=(5, -36, 0), s=(18, -12, 0), look=(3, 0), R=(-.24, -.06, .1), W=(-.78, -.3, .2))),
    (.40, dict(p=(-.02, .0, -.05), pr=(-7, -34, 0), s=(-15, -14, -4), look=(-2, 0), R=(-.12, .5, -.1), W=(-.12, .4, -.9), go=-.19)),
    (.54, dict(R=(-.06, .46, .33), W=(-.05, .95, .3), fl=(.15, .42, 8), step=.25)),
    (.61, dict(p=(.0, -.17, .17), pr=(11, -8, 0), s=(24, 4, 0), look=(5, 0), R=(-.01, .02, .5), W=(.02, .02, 1), tag='hit')),
    (.71, dict(p=(.0, -.235, .18), pr=(14, -4, 0), s=(34, 6, 0), look=(11, 0), R=(.0, -.2, .43), W=(.04, -.46, .88))),
    (.90, dict(p=(.0, -.225, .17), R=(.0, -.19, .42), W=(.04, -.42, .9))),
    home=1.32, jolt=1.4)
move('hew', 'axe', 1.35,
    (.15, dict(p=(-.03, -.09, -.03))),
    (.36, dict(p=(-.055, -.12, -.06), pr=(0, -66, 2), s=(4, -36, -4), look=(1, 0), R=(-.3, .26, -.16), W=(-.62, .36, -.7), go=-.19)),
    (.47, dict(R=(-.33, .27, .06), W=(-.95, .3, .05), fl=(.17, .38, 12), step=.22)),
    (.54, dict(p=(.0, -.14, .12), pr=(6, -10, 0), s=(14, 10, 2), R=(-.06, .1, .44), W=(-.1, .02, .99), tag='hit')),
    (.64, dict(pr=(7, 18, 0), s=(18, 34, 4), R=(.2, .0, .32), W=(.9, -.28, .3), look=(4, 4))),
    (.80, dict(p=(.02, -.145, .11), pr=(6, 22, 0), R=(.24, -.02, .26), W=(.93, -.2, -.2))),
    home=1.22, jolt=1.3)
# all the way round on the two feet, axe at arm's length: whoever stands near pays
_a = S['axe']
def about(foot, th, r=1.12):
    x, z, y = _a[foot][0], _a[foot][1], _a[foot][4]; c, s_ = math.cos(math.radians(th)), math.sin(math.radians(th)); return (r * (x * c + z * s_), r * (z * c - x * s_), y + th)
move('whirl', 'axe', 1.75,
    (.15, dict(p=(-.02, -.09, -.02))),
    (.36, dict(p=(-.04, -.15, -.04), pr=(2, -78, 0), s=(8, -36, 0), look=(2, -14), r=(-.17, .1, .26), w=(-.86, .1, .3), ws=(.3, 0, 1), go=-.19)),
    (.52, dict(fl=about('fl', 70), step=.2)),
    (.60, dict(p=(.0, -.15, .02), pr=(4, 2, 0), s=(9, 8, 0), look=(4, 12), r=(-.06, .1, .34), w=(-.34, .02, .94), ws=(1, 0, .3), tag='hit')),
    (.74, dict(fr=about('fr', 200), step=.24)),
    (.86, dict(pr=(4, 190, 0), s=(8, 22, 0), look=(4, 215), r=(-.03, .1, .34), w=(-.2, .0, .98), ws=(1, 0, .2))),
    (.98, dict(fl=about('fl', 330), step=.22)),
    (1.08, dict(pr=(4, 330, 0), s=(9, 34, 0), look=(4, 362), r=(.02, .08, .33), w=(.25, -.02, .97))),
    (1.2, dict(p=(.02, -.13, .02), pr=(4, 356, 0), s=(11, 40, 0), look=(4, 365), r=(.08, .04, .3), w=(.62, -.1, .78), fr=about('fr', 360, 1), step=.22)),
    home=1.6, end=P(_a, pr=(1, 338, 0), look=(1, 360), FR=about('fr', 360, 1) + (0,), FL=about('fl', 360, 1) + (0,)), hits=[.60, .92])
# the headsman: a slow gather, a leap, and the whole body behind the iron
move('execute', 'axe', 1.85,
    (.22, dict(p=(-.03, -.17, -.05), pr=(8, -40, 0), s=(24, -14, 0), look=(6, 0), R=(-.27, -.1, .06), W=(-.7, -.5, -.1))),
    (.56, dict(p=(-.02, .03, -.03), pr=(-10, -36, 0), s=(-20, -14, -4), look=(-3, 0), R=(-.1, .54, -.12), W=(-.06, .12, -.99), go=-.2)),
    (.70, dict(p=(-.02, .035, .04), R=(-.1, .55, -.06), W=(-.06, .2, -.97))),
    (.82, dict(R=(-.04, .46, .34), W=(-.03, .95, .3), fl=(.16, .48, 8), step=.27)),
    (.88, dict(p=(.0, -.2, .22), pr=(13, -4, 0), s=(30, 4, 0), look=(8, 0), R=(.0, -.02, .53), W=(.01, -.1, .99), tag='hit')),
    (.97, dict(p=(.0, -.285, .23), pr=(17, -2, 0), s=(42, 4, 0), look=(16, 0), R=(.01, -.24, .44), W=(.02, -.44, .9))),
    (1.27, dict(p=(.0, -.275, .22), R=(.01, -.23, .43), W=(.02, -.4, .9))),
    home=1.72, jolt=1.8)


# ---------------------------------------------------------------- stand fast, roar, charge
move('brace', 'guard', 1.35,
    (.14, dict(p=(.0, -.02, .0), s=(-4, -4, 0), L=(.08, .3, .28), R=(-.24, .12, .08))),
    (.30, dict(fl=(.14, .3, 0), step=.16)),
    (.36, dict(p=(.0, -.2, .05), pr=(6, -34, 0), s=(16, -10, 0), look=(1, 0), L=(.02, .15, .37), F=(0, .12, 1), A=(0, 1, -.12), R=(-.24, .06, .02), W=(-.15, .75, .65), tag='hit')),
    (.46, dict(p=(.0, -.235, .035), s=(20, -12, 0), fr=(-.2, -.24, -48), step=.12)),
    (.95, dict(p=(.0, -.225, .04), s=(18, -11, 0))),
    home=1.24, blade=False, jolt=0)
move('taunt', 'guard', 1.7,
    (.20, dict(p=(.0, -.05, .0), s=(-2, -6, 0), R=(-.1, .16, .32), W=(.45, .85, .2), L=(.14, .1, .3), F=(.3, 0, 1))),
    (.30, dict(s=(5, -8, 0), R=(.03, .13, .33), W=(.85, .5, .1), L=(.1, .12, .32), tag='hit')),
    (.42, dict(s=(-2, -6, 0), R=(-.12, .17, .32), W=(.4, .88, .2), L=(.16, .1, .29))),
    (.52, dict(s=(6, -8, 0), R=(.03, .13, .33), W=(.85, .5, .1), L=(.1, .12, .32), tag='hit')),
    (.70, dict(p=(.0, -.09, .0), s=(12, 0, 0), look=(8, 0), R=(-.14, .06, .28), W=(-.1, .7, .7), L=(.2, .04, .24))),
    (.92, dict(p=(.0, -.03, .05), pr=(-4, -14, 0), s=(-20, 0, 0), look=(-14, 0), R=(-.38, .3, .08), W=(-.6, .75, .25), L=(.38, .24, .06), F=(.8, 0, .6), fl=(.16, .26, 8), step=.2)),
    (1.24, dict(p=(.0, -.035, .05), s=(-22, 2, 1), look=(-15, 4), R=(-.38, .33, .05), W=(-.65, .75, .1))),
    home=1.56, blade=False, jolt=0)
move('last_stand', 'guard', 2.0,
    (.36, dict(p=(.0, -.28, -.02), pr=(6, -22, 0), s=(34, 0, 0), look=(28, 0), R=(-.12, -.06, .22), W=(.1, -.7, .7), E=(1, 0, 0), L=(.12, -.02, .26))),
    (.72, dict(p=(.0, .01, .0), pr=(-6, -14, 0), s=(-22, 0, 0), look=(-24, 0), R=(-.16, .54, .02), W=(-.05, 1, .0), L=(.26, .3, .16), F=(.6, .2, .8), wind=10)),
    (.90, dict(p=(.0, .012, .0), s=(-24, 0, 0), R=(-.16, .55, .01))),
    (1.02, dict(fl=(.14, .3, 4), step=.2)),
    (1.08, dict(p=(.0, -.2, .09), pr=(8, -22, 0), s=(26, 4, 0), look=(3, 0), R=(-.1, -.04, .34), W=(.1, -.35, .93), L=(.05, .16, .36), F=(0, 0, 1), wind=0, tag='hit')),
    (1.20, dict(p=(.0, -.225, .085), s=(30, 4, 0))),
    (1.5, dict(p=(.0, -.2, .08), s=(24, 4, 0))),
    home=1.88, jolt=1.2)
for nm, st in (('ram', 'guard'), ('ram_axe', 'axe')):
    a = S[st]; shield = st == 'guard'
    move(nm, st, 1.3,
        (.20, dict(p=(-.01, -.17, -.1), pr=(10, -36, 0), s=(26, -10, 0), look=(5, 0), **(dict(L=(.06, .12, .34), F=(.1, 0, 1), R=(-.24, -.06, -.06), W=(-.3, .3, .9)) if shield else dict(R=(-.16, .08, .22), W=(-.75, .6, .3))))),
        (.38, dict(fr=(-.12, .26, -24), step=.2)),
        (.44, dict(p=(.0, -.17, .12), pr=(14, -58, 0), s=(24, -14, 0))),
        (.54, dict(fl=(.12, .56, -6), step=.17)),
        (.56, dict(p=(.015, -.17, .36), pr=(14, -64, -3), s=(20, -20, 0), look=(2, 0), **(dict(L=(.04, .2, .36), F=(.05, .1, 1)) if shield else {}), tag='hit')),
        (.66, dict(p=(.015, -.18, .385), s=(24, -20, 0))),
        (.84, dict(p=(.0, -.15, .26), pr=(8, -48, 0), s=(16, -8, 0))),
        (.98, dict(fr=(a['FR'][0], a['FR'][1] + .05, a['FR'][2]), step=.22)),
        home=1.2, blade=False, jolt=1.6)
move('taunt_axe', 'axe', 1.8,
    (.24, dict(p=(.0, -.06, .0), g=0, s=(-4, 6, 0), look=(-2, 0), R=(-.3, .1, .16), W=(-.35, .85, .3), L=(.1, .2, .26), A=(-.9, .3, .3), F=(0, 0, 1))),
    (.34, dict(s=(4, 4, 0), L=(.02, .13, .17), tag='hit')),
    (.46, dict(s=(-5, 6, 0), L=(.1, .2, .27))),
    (.56, dict(s=(5, 4, 0), L=(.02, .13, .17), tag='hit')),
    (.74, dict(p=(.0, -.13, .0), s=(16, 0, 0), look=(12, 0), R=(-.2, .0, .26), W=(-.4, .6, .7), L=(.22, .0, .22), A=(.2, .4, .9))),
    (.98, dict(p=(.0, -.04, .05), pr=(-5, -12, 0), s=(-23, 0, 0), look=(-18, 0), R=(-.36, .36, .06), W=(-.55, .8, .2), L=(.4, .28, .06), A=(.6, .7, .3), fl=(.18, .26, 12), step=.2)),
    (1.32, dict(p=(.0, -.045, .05), s=(-25, 2, 2), look=(-19, 6), R=(-.36, .38, .03), L=(.4, .3, .03))),
    (1.55, dict(g=1)),
    home=1.7, blade=False, jolt=0, bare=True)


# ---------------------------------------------------------------- daggers and hatchet
# off the back foot and under the guard; the blade turns in the wound before it comes out
move('stab', 'dagger', 1.05,
    (.11, dict(p=(-.02, -.14, -.04))),
    (.26, dict(p=(-.03, -.175, -.09), pr=(4, -60, 0), s=(18, -18, 0), look=(3, 0), R=(-.22, -.02, -.2), W=(.1, .05, 1), E=(0, 1, 0), L=(.03, .16, .32), A=(-.6, .6, .5))),
    (.39, dict(fl=(.11, .5, 2), step=.19)),
    (.42, dict(p=(.0, -.2, .2), pr=(8, -10, 0), s=(20, 16, 0), R=(-.02, .16, .4), W=(.02, .06, 1), E=(.1, 1, 0), L=(.26, .02, -.04), A=(.3, .2, .9), tag='hit')),
    (.51, dict(p=(.0, -.21, .225), pr=(9, -4, 0), s=(22, 20, 0), R=(.01, .17, .42), W=(.22, .1, .97), E=(1, .3, 0))),
    (.64, dict(p=(.0, -.17, .14), R=(-.06, .05, .22), W=(.2, .3, .92), E=(0, 1, 0), L=(.14, .12, .2), A=(-.2, .5, .8))),
    home=.94, blade=False)
move('flurry', 'dagger', 1.4,
    (.16, dict(p=(-.02, -.14, -.05), pr=(3, -56, 0), s=(12, -22, 0), look=(2, 0), R=(-.24, .28, -.14), W=(-.4, .6, -.65), L=(.05, .14, .32), A=(-.6, .6, .5))),
    (.28, dict(fl=(.12, .36, 4), step=.17)),
    (.30, dict(p=(.0, -.155, .1), pr=(6, -4, 0), s=(16, 14, 0), R=(.0, .16, .38), W=(.1, .08, .99), L=(.25, .06, -.04), A=(.2, .1, 1), tag='hit')),
    (.38, dict(pr=(6, 8, 0), s=(17, 26, 0), R=(.17, .0, .24), W=(.86, -.4, .3))),
    (.48, dict(p=(.02, -.15, .13), pr=(6, -34, 0), s=(16, -24, 0), L=(.02, .17, .4), A=(-.04, .05, 1), F=(.8, .4, 0), R=(-.14, .08, .02), W=(.3, .35, .9), tag='hit')),
    (.62, dict(p=(.0, -.06, .09), pr=(-3, -18, 0), s=(-9, -4, 0), look=(-2, 0), R=(-.2, .44, .04), W=(-.35, .75, -.55), L=(.2, .45, .04), A=(.35, .75, -.55), fl=(.12, .44, 2), step=.16)),
    (.74, dict(p=(.0, -.2, .18), pr=(10, -12, 0), s=(28, 0, 0), look=(5, 0), R=(.04, .1, .37), W=(.35, -.25, .9), L=(-.05, .06, .36), A=(-.35, -.25, .9), tag='hit')),
    (.83, dict(p=(.0, -.21, .18), s=(32, 0, 0), R=(.13, -.1, .28), W=(.75, -.6, .3), L=(-.13, -.14, .26), A=(-.75, -.6, .3))),
    (.96, dict(p=(.0, -.19, .16), R=(.1, -.1, .27), W=(.7, -.6, .4), L=(-.12, -.13, .25), A=(-.7, -.6, .4))),
    home=1.28, hits=[.30, .48, .74])
# out of a crouch, off the floor, both points down from above
move('shadow_stab', 'dagger', 1.4,
    (.24, dict(p=(-.01, -.26, -.05), pr=(8, -20, 0), s=(34, -2, 0), look=(8, 0), R=(-.14, .02, .2), W=(.4, .1, .9), L=(.14, .02, .2), A=(-.4, .1, .9))),
    (.45, dict(p=(.0, .03, .06), pr=(-8, -16, 0), s=(-20, -4, 0), look=(-2, 0), R=(-.15, .5, .0), W=(-.1, .1, -1), L=(.15, .5, .0), A=(.1, .1, -1), F=(1, 0, 0), wind=12)),
    (.55, dict(fl=(.12, .5, 4), step=.26)),
    (.60, dict(p=(.0, -.2, .23), pr=(12, -10, 0), s=(30, 0, 0), look=(8, 0), R=(-.06, .1, .37), W=(.08, -.36, .93), E=(1, 0, 0), L=(.07, .1, .37), A=(-.08, -.36, .93), wind=0, tag='hit')),
    (.69, dict(p=(.0, -.27, .24), pr=(15, -8, 0), s=(40, 0, 0), look=(14, 0), R=(-.05, -.1, .32), W=(.1, -.7, .7), L=(.06, -.1, .32), A=(-.1, -.7, .7))),
    (.86, dict(p=(.0, -.26, .22))),
    (1.02, dict(p=(.0, -.17, .1), R=(-.2, .02, .12), W=(-.2, .2, .95), L=(.22, .06, .1), A=(.2, .2, .95))),
    home=1.27, blade=False, jolt=1.2)
for nm, st in (('throw', 'dagger'), ('throw_hatchet', 'hatchet'), ('throw_sword', 'guard')):
    b, big = S[st], st != 'dagger'
    move(nm, st, 1.15,
        (.14, dict(p=add(b['p'], -.02, -.02, -.04))),
        (.31, dict(p=add(b['p'], -.045, -.02, -.085), pr=(-4, -62, 0), s=(-9, -28, -6), look=(0, 0), R=(-.2, .44, -.18), W=(-.2, .5, -.85), L=(.05, .2, .38), **(dict(F=(.1, 0, 1)) if b['k'] else dict(A=(0, .8, .5))))),
        (.44, dict(R=(-.12, .47, .1), W=(-.15, .95, .1), fl=(b['fl'][0], .4, 4), step=.2)),
        (.50, dict(p=add(b['p'], .0, -.05, .14), pr=(7, 0, 0), s=(16, 20, 4), look=(1, 0), R=(-.02, .26, .39), W=(.0, .35, .94), L=(.26, .04, -.02), **(dict(F=(.9, 0, .3)) if b['k'] else {}), tag='hit')),
        (.60, dict(p=add(b['p'], .0, -.08, .16), pr=(9, 10, 0), s=(28, 32, 4), R=(.13, -.06, .3), W=(.4, -.6, .7))),
        (.74, dict(p=add(b['p'], .0, -.07, .13), R=(.13, -.12, .22), W=(.45, -.6, .66), L=(.2, .06, .08))),
        home=1.03, blade=big, jolt=.4)
move('chop', 'hatchet', 1.1,
    (.12, dict(p=(-.02, -.1, -.04))),
    (.28, dict(p=(-.04, -.06, -.08), pr=(-4, -54, 0), s=(-8, -24, -7), look=(0, 0), R=(-.17, .48, -.14), W=(-.25, .5, -.83), L=(.05, .15, .34), A=(-.1, 1, .1))),
    (.39, dict(R=(-.12, .47, .1), W=(-.2, .97, .0), fl=(.12, .4, 4), step=.2)),
    (.44, dict(p=(.0, -.14, .13), pr=(7, -2, 0), s=(20, 16, 4), look=(3, 0), R=(-.01, .12, .37), W=(.02, .06, 1), L=(.25, .08, -.02), tag='hit')),
    (.53, dict(p=(.0, -.17, .14), pr=(8, 8, 0), s=(30, 24, 4), R=(.09, -.16, .28), W=(.35, -.66, .66))),
    (.67, dict(p=(.0, -.16, .12), R=(.1, -.16, .24), W=(.42, -.6, .66), L=(.22, .06, .06))),
    home=.98)
move('hook_chop', 'hatchet', 1.15,
    (.12, dict(p=(.02, -.09, -.03))),
    (.29, dict(p=(.04, -.12, -.03), pr=(2, 22, 0), s=(12, 34, 3), look=(1, 0), R=(.17, .22, .1), W=(.6, .62, -.5), L=(.27, .0, -.04))),
    (.40, dict(R=(.13, .2, .26), W=(.95, .3, .1), fl=(.13, .38, 6), step=.19)),
    (.46, dict(p=(.0, -.13, .12), pr=(4, -22, 0), s=(12, -8, 0), R=(-.05, .13, .37), W=(.12, .0, .99), L=(.24, .0, .02), tag='hit')),
    (.56, dict(pr=(2, -40, 0), s=(10, -30, 0), R=(-.3, .08, .14), W=(-.88, -.05, .45), L=(.18, .06, .14))),
    (.70, dict(p=(.0, -.12, .1), R=(-.28, .08, .06), W=(-.92, .15, .3))),
    home=1.02)

# ---------------------------------------------------------------- bow
# side-on to the target: the chest looks to the figure's right, so ahead is (+x, +z) of its axes
_y = math.radians(76); AHEAD = (math.sin(_y), 0, math.cos(_y))
def aim(up=0):
    c, s_ = math.cos(math.radians(up)), math.sin(math.radians(up)); f = (AHEAD[0] * c, s_, AHEAD[2] * c); hold = (.153 + f[0] * .3, .215 + f[1] * .3, f[2] * .3 + .02)
    return dict(pr=(0, -62, 0), s=(0, -14, -up * .35), look=(-up * .8, 0), l=hold, el=(.3, -.9, -.2), v=(-AHEAD[0] * s_, c, -AHEAD[2] * s_), vz=f)
def pull(up=0, d=1.):
    q = aim(up); f = np.array(q['vz']); h = np.array(q['l']); q['r'] = tuple(h - f * (.09 + .37 * d) + V(0, .02 * d, -.015 * d)); q['er'] = (-1, .1, -.5); q['w'] = tuple(f); q['draw'] = 1.; return q
def shots(name, up, dur, times, low=0):
    """Step side-on, arrow from the quiver hand to the string, bow up as the back opens, a breath, and the string goes: the drawing hand
    flies back past the ear and the bow arm gives toward the target."""
    base = (-.01, -.05 - low, -.01); ks = [(.10, dict(p=(-.01, -.045 - low * .3, -.015))), (.24, dict(fr=(-.1, -.2, -72), step=.17, p=base, s=(5, 0, 0), r=(-.12, -.1, .16), er=(-1, -.2, -.5), w=(.5, .1, .85)))]; prev = .2
    for i, t in enumerate(times):
        load, full = prev + (t - prev) * .34, prev + (t - prev) * .8; first = {**pull(up * .3 - 10, .0), 's': (4, -10, 0), 'fl': (.05, .19, -16), 'step': .17}; back = np.array(aim(up)['vz'])
        ks += [(load - .03, dict(draw=0)), (load, first if not i else pull(up, .0)), (full, {**pull(up, .97), 'p': (-.02, -.05 - low, -.045)}), (t, {**pull(up, 1.04), 'tag': 'hold'}),
               (t + .02, dict(draw=0)), (t + .06, dict(r=tuple(np.array(pull(up, 1.)['r']) - back * .13 + V(-.02, .03, -.03)), l=tuple(np.array(aim(up)['l']) + back * .035 - V(0, .01, 0)), s=(-5, -20, -up * .35 - 2), p=(-.01, -.045 - low, -.02)))]
        prev = t + .1
    ks += [(times[-1] + .24, dict(v=tuple(unit(np.array(aim(up)['v']) + back * .35)), r=tuple(np.array(pull(up, 1.)['r']) - back * .1 + V(-.03, -.03, -.02))))]
    move(name, 'bow', dur, *ks, home=dur - .1, hits=list(times), blade=False, jolt=0)
shots('shoot', 3, 1.35, [.72]); shots('shoot_twice', 3, 1.75, [.62, 1.08]); shots('shoot_low', -14, 1.4, [.74], low=.08); shots('shoot_far', 6, 1.65, [.95]); shots('shoot_sky', 52, 1.6, [.8])


# ---------------------------------------------------------------- staff: the feet stay under the robe, the back and the arms do the rest
move('bolt', 'staff', 1.2,
    (.13, dict(p=(-.01, -.035, -.015))),
    (.34, dict(p=(-.02, -.055, -.045), pr=(-3, -24, 0), s=(-8, -26, -3), look=(0, 0), R=(-.25, .22, -.1), W=(-.3, .88, -.4), L=(.03, .22, .35), A=(0, .9, .4), wind=6)),
    (.47, dict(fr=(-.11, .13, -10), step=.18)),
    (.50, dict(p=(.0, -.08, .085), pr=(6, 16, 0), s=(14, 22, 2), R=(-.12, .2, .36), W=(.2, .34, .92), L=(.27, .06, -.1), A=(.3, .6, .7), wind=0, tag='hit')),
    (.59, dict(p=(.0, -.085, .1), s=(17, 26, 2), R=(-.1, .19, .38), W=(.2, .22, .95))),
    (.80, dict(p=(.0, -.075, .085), s=(12, 20, 0), R=(-.12, .18, .34), W=(.16, .4, .9), L=(.25, .04, .0))),
    home=1.08, blade=False, jolt=.7)
move('bolt_sweep', 'staff', 1.2,
    (.13, dict(p=(.01, -.035, -.01))),
    (.34, dict(p=(.02, -.06, -.03), pr=(0, 30, 0), s=(4, 34, 3), look=(0, 0), R=(.12, .22, .22), W=(.72, .66, -.2), L=(.27, .04, .0), wind=5)),
    (.46, dict(fr=(-.11, .1, -10), step=.17)),
    (.50, dict(p=(.0, -.08, .07), pr=(4, -6, 0), s=(10, -6, 0), R=(-.15, .2, .34), W=(.2, .36, .91), L=(.24, .1, .12), wind=0, tag='hit')),
    (.61, dict(pr=(2, -20, 0), s=(8, -24, -2), R=(-.33, .22, .14), W=(-.62, .5, .6), L=(.1, .16, .28))),
    (.78, dict(p=(.0, -.075, .06), R=(-.32, .22, .08), W=(-.6, .6, .5))),
    home=1.08, jolt=.5)
# a sphere drawn up from the ground, weighed behind the ear and thrown with the whole back
move('hurl', 'staff', 1.45,
    (.22, dict(p=(-.01, -.1, .0), pr=(2, 22, 0), s=(22, 14, 0), look=(10, 0), L=(.2, -.14, .2), A=(0, .3, 1), F=(0, 1, .3), R=(-.24, .02, .2), W=(-.1, 1, .05))),
    (.48, dict(p=(-.01, -.03, -.05), pr=(-4, 44, 0), s=(-14, 26, 6), look=(-3, 0), L=(.18, .42, -.2), F=(0, 1, 0), R=(-.12, .2, .32), W=(-.08, .98, .15), wind=9)),
    (.58, dict(L=(.16, .46, .06), fl=(.1, .19, 8), step=.17)),
    (.64, dict(p=(.0, -.1, .1), pr=(7, -8, 0), s=(20, -24, -3), look=(2, 0), L=(.05, .24, .4), A=(0, -.2, 1), F=(0, 1, .3), R=(-.27, .12, .02), W=(-.2, .97, -.1), wind=0, tag='hit')),
    (.75, dict(p=(.0, -.115, .11), pr=(8, -18, 0), s=(27, -32, -3), L=(-.06, .02, .36))),
    (.95, dict(p=(.0, -.1, .09), L=(-.04, .02, .32))),
    home=1.32, blade=False, jolt=.6)
# staff to the sky, staff to the stone
move('nova', 'staff', 1.5,
    (.20, dict(p=(.0, -.08, .0), s=(14, 0, 0), look=(12, 0), R=(-.16, -.02, .24), L=(.12, -.02, .26))),
    (.48, dict(p=(.0, .012, -.01), pr=(-3, 6, 0), s=(-13, 0, 0), look=(-14, 0), R=(-.12, .47, .14), W=(.02, 1, .0), L=(.16, .5, .1), A=(0, 1, 0), wind=10)),
    (.56, dict(R=(-.12, .48, .16))),
    (.64, dict(p=(.0, -.15, .02), pr=(4, 6, 0), s=(24, 2, 0), look=(12, 0), R=(-.15, -.05, .3), W=(.02, 1, .02), L=(.3, .0, .16), A=(.6, .1, .8), F=(0, 1, 0), wind=0, tag='hit')),
    (.76, dict(p=(.0, -.165, .02), s=(28, 2, 0), L=(.36, .08, .02))),
    (1.02, dict(p=(.0, -.15, .02), s=(22, 2, 0), look=(4, 0), L=(.35, .08, .04))),
    home=1.38, blade=False, jolt=1.3)
move('cataclysm', 'staff', 2.2,
    (.30, dict(p=(.0, -.12, .0), s=(26, 0, 0), look=(22, 0), R=(-.14, -.04, .24), W=(.05, 1, .1), L=(.12, -.06, .26), A=(-.3, .5, .8))),
    (.85, dict(p=(.0, .015, -.02), pr=(-5, 4, 0), s=(-20, 0, 0), look=(-26, 0), R=(-.24, .5, .02), W=(-.12, 1, -.08), L=(.27, .5, .0), A=(.3, .9, .0), wind=16)),
    (1.08, dict(p=(.0, .018, -.03), s=(-23, 0, 0), look=(-24, 0), R=(-.23, .51, .0), L=(.26, .51, -.03), wind=18)),
    (1.14, dict(fr=(-.11, .1, -10), step=.18)),
    (1.20, dict(p=(.0, -.12, .07), pr=(6, 8, 0), s=(24, 6, 0), look=(4, 0), R=(-.15, .16, .37), W=(.16, .5, .85), L=(.14, .2, .38), A=(0, .6, .8), wind=0, tag='hit')),
    (1.33, dict(p=(.0, -.14, .08), s=(32, 6, 0), look=(8, 0), R=(-.15, .04, .35), W=(.16, .36, .92), L=(.16, .02, .34))),
    (1.62, dict(p=(.0, -.125, .065), s=(27, 4, 0))),
    home=2.05, blade=False, jolt=1.6)
move('conjure', 'staff', 1.4,
    (.18, dict(p=(-.01, -.05, -.02), pr=(0, 22, 0), s=(8, 14, 0), look=(8, 4), L=(.1, -.12, .22), F=(0, 1, .4), R=(-.24, .08, .1))),
    (.40, dict(p=(-.01, -.02, -.04), pr=(-2, 32, 0), s=(-7, 20, 3), look=(-4, 4), L=(.3, .3, .02), A=(.4, .9, 0), F=(-.5, .5, .7), wind=6)),
    (.55, dict(L=(.16, .46, .16), A=(0, 1, 0))),
    (.68, dict(p=(.0, -.075, .06), pr=(4, -6, 0), s=(12, -20, -2), look=(1, 0), L=(.04, .2, .4), A=(0, .95, .3), F=(0, -.3, 1), R=(-.27, .1, .04), W=(-.16, .98, .05), wind=0, tag='hit')),
    (.80, dict(p=(.0, -.08, .07), s=(14, -24, -2), L=(.03, .19, .41))),
    (1.0, dict(p=(.0, -.07, .055), L=(.04, .18, .38))),
    home=1.28, blade=False, jolt=.7)
move('blink', 'staff', .85,
    (.24, dict(p=(.0, -.2, .0), pr=(4, 4, 0), s=(36, 0, 0), look=(30, 0), R=(-.05, .06, .24), W=(-.05, 1, .15), L=(.07, .1, .26), A=(-.6, .7, .3))),
    (.33, dict(p=(.0, -.205, .0))),
    (.50, dict(p=(.0, .008, .0), pr=(-3, 10, 0), s=(-15, -2, 0), look=(-10, 0), R=(-.31, .2, .06), W=(-.2, .97, .0), L=(.34, .22, .04), A=(.5, .8, .2), wind=14)),
    home=.76, hits=[.28], blade=False, jolt=0)
move('read', 'staff', 1.9,
    (.26, dict(p=(.0, -.05, .0), s=(12, 2, 0), look=(24, 8), L=(.06, .0, .27), A=(-.3, .2, 1), F=(0, 1, -.3))),
    (.62, dict(s=(9, 6, 0), look=(24, 16), L=(.12, .03, .28), R=(-.24, .06, .13))),
    (.92, dict(p=(.0, .01, -.02), pr=(-3, 10, 0), s=(-18, 0, 0), look=(-16, 0), L=(.27, .44, .06), A=(.3, .9, .1), F=(0, 0, 1), R=(-.28, .32, .08), W=(-.14, .99, .0), wind=16)),
    (1.02, dict(L=(.24, .48, .08), wind=14)),
    (1.10, dict(p=(.0, -.12, .04), pr=(4, 10, 0), s=(22, -2, 0), look=(6, 0), L=(.14, .06, .37), A=(0, .4, .9), F=(0, 1, 0), R=(-.17, -.04, .3), W=(.02, 1, .06), wind=0, tag='hit')),
    (1.24, dict(p=(.0, -.13, .045), s=(27, -2, 0), L=(.18, -.06, .32))),
    (1.50, dict(p=(.0, -.115, .035))),
    home=1.78, blade=False, jolt=1.1)
move('lash', 'staff', 1.25,
    (.12, dict(p=(-.01, -.035, -.01))),
    (.36, dict(p=(-.015, .0, -.05), pr=(-4, -26, 0), s=(-15, -20, -5), look=(-3, 0), R=(-.15, .48, -.1), W=(-.35, .55, -.75), L=(.08, .1, .34), A=(0, .7, .7), wind=9)),
    (.46, dict(R=(-.12, .47, .12), W=(-.18, .98, .05), fr=(-.11, .13, -10), step=.18)),
    (.52, dict(p=(.0, -.1, .09), pr=(7, 14, 0), s=(21, 18, 3), look=(3, 0), R=(-.12, .16, .37), W=(.18, .04, .98), L=(.29, .12, -.08), wind=0, tag='hit')),
    (.62, dict(p=(.0, -.12, .1), pr=(8, 20, 0), s=(28, 26, 3), R=(-.04, .0, .34), W=(.42, -.34, .84))),
    (.80, dict(p=(.0, -.105, .08), R=(-.05, .0, .3), W=(.4, -.2, .88), L=(.24, .06, .02))),
    home=1.12)
move('storm_eye', 'staff', 1.7,
    (.22, dict(p=(.0, -.09, .0), pr=(0, 24, 0), s=(18, 10, 0), look=(12, 0), R=(-.1, .0, .24), L=(.2, -.1, .18))),
    (.62, dict(p=(.0, .015, -.02), pr=(-4, -4, 0), s=(-16, -6, 0), look=(-24, 0), R=(-.12, .54, .04), W=(.0, 1, .0), L=(.34, .24, .06), A=(.7, .7, 0), F=(0, 1, 0), wind=16, tag='hit')),
    (.98, dict(p=(.0, .012, -.02), pr=(-4, 8, 0), s=(-18, 6, 0), R=(-.14, .54, .0), W=(.05, 1, -.05), L=(.35, .3, -.08), wind=18)),
    (1.18, dict(p=(.0, -.11, .02), pr=(3, 8, 0), s=(20, 0, 0), look=(8, 0), R=(-.15, -.02, .3), W=(.02, 1, .04), L=(.12, .02, .32), A=(-.4, .5, .8), wind=0)),
    (1.34, dict(p=(.0, -.1, .02), s=(17, 0, 0))),
    home=1.58, blade=False, jolt=0)
move('twin_hex', 'staff', 1.6,
    (.26, dict(p=(-.01, -.06, -.03), pr=(-1, -20, 0), s=(8, -20, 0), look=(4, 0), R=(-.26, .16, -.06), W=(-.25, .95, -.2), L=(.04, .1, .3), A=(-.5, .6, .6))),
    (.42, dict(p=(.0, -.075, .06), pr=(4, 20, 0), s=(12, 22, 0), look=(0, 16), R=(-.1, .2, .37), W=(.24, .3, .92), L=(.24, .02, -.02), tag='hit')),
    (.62, dict(p=(.0, -.05, -.01), pr=(-1, 28, 0), s=(0, 26, 0), look=(0, 0), R=(-.2, .14, .24), W=(-.05, .9, .4), L=(.3, .32, -.04), A=(.3, .9, 0))),
    (.82, dict(p=(.0, -.08, .07), pr=(4, -14, 0), s=(12, -24, 0), look=(0, -16), L=(-.02, .2, .4), A=(0, .95, .3), F=(0, -.3, 1), R=(-.28, .08, .02), W=(-.2, .97, .0), tag='hit')),
    (.94, dict(p=(.0, -.085, .08), s=(14, -28, 0), L=(-.03, .19, .41))),
    (1.14, dict(p=(.0, -.07, .06))),
    home=1.48, blade=False, jolt=.7)

# ---------------------------------------------------------------- mace and relic, hammer, crook
move('mace', 'mace', 1.15,
    (.12, dict(p=(-.02, -.05, -.03))),
    (.31, dict(p=(-.03, -.04, -.06), pr=(-4, -46, 0), s=(-9, -26, -6), look=(0, 0), R=(-.17, .47, -.14), W=(-.25, .55, -.8), L=(.05, .12, .34), F=(.1, 0, 1))),
    (.42, dict(R=(-.12, .46, .1), W=(-.22, .97, .0), fl=(.11, .26, 6), step=.18)),
    (.48, dict(p=(.0, -.1, .1), pr=(6, 0, 0), s=(18, 18, 4), look=(2, 0), R=(-.01, .12, .37), W=(.02, .06, 1), L=(.25, .08, .02), F=(.8, 0, .6), tag='hit')),
    (.57, dict(p=(.0, -.13, .11), pr=(7, 8, 0), s=(28, 25, 4), R=(.09, -.14, .29), W=(.36, -.6, .72))),
    (.73, dict(p=(.0, -.12, .095), R=(.09, -.14, .26), W=(.4, -.52, .75), L=(.21, .06, .1), F=(.6, 0, .8))),
    home=1.03)
move('mace_back', 'mace', 1.15,
    (.12, dict(p=(.015, -.06, -.02))),
    (.31, dict(p=(.03, -.075, -.03), pr=(2, 22, 0), s=(8, 36, 3), look=(1, 0), R=(.18, .2, .1), W=(.62, .6, -.5), L=(.27, .0, -.06), F=(.95, 0, .2))),
    (.42, dict(R=(.13, .18, .26), W=(.96, .25, .1), fl=(.11, .25, 6), step=.17)),
    (.48, dict(p=(.0, -.085, .09), pr=(3, -16, 0), s=(9, -8, 0), R=(-.05, .14, .37), W=(.1, .04, .99), L=(.24, .02, .04), F=(.8, 0, .5), tag='hit')),
    (.58, dict(pr=(1, -32, 0), s=(5, -30, 0), R=(-.31, .16, .13), W=(-.84, .3, .45), L=(.16, .06, .16), F=(.5, 0, .9))),
    (.73, dict(p=(.0, -.08, .08), R=(-.3, .16, .06), W=(-.84, .45, .3))),
    home=1.03)
move('smite', 'mace', 1.5,
    (.20, dict(p=(-.01, -.1, -.02), pr=(4, -24, 0), s=(18, -6, 0), look=(10, 0), R=(-.2, -.04, .14), W=(-.1, .5, .85), L=(.06, .06, .28), F=(.1, 0, 1))),
    (.50, dict(p=(-.01, .01, -.03), pr=(-6, -24, 0), s=(-17, -12, -3), look=(-16, 0), R=(-.12, .54, -.02), W=(-.03, .97, -.25), L=(.1, .26, .3), F=(.1, .5, .9), wind=9)),
    (.62, dict(p=(-.01, .014, .0), R=(-.12, .55, .0), W=(-.03, .99, -.12))),
    (.70, dict(R=(-.08, .52, .15), W=(-.04, .99, .0), fl=(.11, .27, 6), step=.18)),
    (.76, dict(p=(.0, -.14, .12), pr=(10, -4, 0), s=(28, 8, 0), look=(6, 0), R=(-.01, .07, .37), W=(.02, -.05, 1), L=(.25, .1, .02), F=(.85, .1, .4), wind=0, tag='hit')),
    (.86, dict(p=(.0, -.19, .125), pr=(12, 0, 0), s=(38, 10, 0), look=(12, 0), R=(.02, -.15, .31), W=(.06, -.5, .86))),
    (1.08, dict(p=(.0, -.18, .115))),
    home=1.38, jolt=1.5)
move('heal', 'mace', 1.4,
    (.24, dict(p=(.0, -.07, -.01), pr=(1, -8, 0), s=(16, 0, 0), look=(22, 0), L=(.05, -.05, .24), F=(.0, .6, .8), R=(-.17, -.06, .14), W=(.0, .9, .4))),
    (.58, dict(p=(.0, -.01, .03), pr=(-1, -12, 0), s=(-7, -10, 0), look=(-6, 0), L=(.05, .33, .34), A=(0, 1, -.3), F=(0, .3, 1), R=(-.24, .06, .06), W=(-.15, .95, .2), wind=7, tag='hit')),
    (.90, dict(p=(.0, -.005, .035), s=(-9, -11, 0), L=(.05, .35, .34), wind=9)),
    home=1.28, blade=False, jolt=0)
move('ward', 'mace', 1.4,
    (.26, dict(p=(.0, -.08, -.01), s=(16, 0, 0), look=(20, 0), L=(-.02, .08, .25), F=(-.2, .1, 1), R=(-.01, .1, .26), W=(.35, .92, .1))),
    (.52, dict(p=(.0, -.01, .02), pr=(-1, -12, 0), s=(-10, 0, 0), look=(-6, 0), L=(.31, .27, .14), F=(.6, .15, .8), R=(-.32, .3, .1), W=(-.4, .9, .1), wind=9, tag='hit')),
    (.90, dict(p=(.0, -.008, .02), s=(-12, 0, 0), L=(.32, .29, .1), R=(-.33, .32, .07), wind=7)),
    home=1.28, blade=False, jolt=0)
move('cleanse', 'mace', 1.55,
    (.28, dict(p=(.0, -.15, .0), pr=(4, -10, 0), s=(30, 0, 0), look=(28, 0), L=(.07, -.12, .24), F=(0, .8, .6), R=(-.1, -.1, .22), W=(.1, .5, .85))),
    (.68, dict(p=(.0, .012, -.01), pr=(-4, -8, 0), s=(-17, 0, 0), look=(-24, 0), L=(.22, .5, .08), A=(.1, .8, -.6), F=(.1, .8, .6), R=(-.26, .42, .04), W=(-.25, .96, -.05), wind=14, tag='hit')),
    (1.02, dict(s=(-19, 0, 0), L=(.24, .5, .04), R=(-.28, .42, .0), wind=12)),
    home=1.42, blade=False, jolt=0)
move('dawn', 'mace', 2.1,
    (.34, dict(p=(.0, -.2, .0), pr=(6, -10, 0), s=(36, 0, 0), look=(34, 0), L=(.05, -.12, .24), F=(0, .8, .6), R=(-.08, -.1, .24), W=(.1, .5, .85))),
    (.92, dict(p=(.0, .018, -.015), pr=(-5, -6, 0), s=(-22, 0, 0), look=(-32, 0), L=(.13, .54, .08), A=(0, .8, -.6), F=(0, .7, .75), R=(-.3, .44, .02), W=(-.4, .9, .0), wind=18, tag='hit')),
    (1.45, dict(p=(.0, .015, -.015), s=(-24, 0, 0), L=(.14, .54, .05), R=(-.32, .42, -.02), wind=14)),
    home=1.98, blade=False, jolt=0)
move('bless', 'mace', 1.3,
    (.24, dict(p=(.0, -.06, -.01), s=(13, 0, 0), look=(22, 0), R=(-.05, .1, .25), W=(.05, .98, .15), L=(.1, .0, .24))),
    (.58, dict(p=(.0, -.02, .035), pr=(1, -4, 0), s=(-4, 8, 0), look=(-3, 0), R=(-.08, .38, .33), W=(.0, .85, .5), L=(.2, .06, .1), F=(.6, 0, .8), wind=7, tag='hit')),
    (.86, dict(p=(.0, -.02, .04), R=(-.07, .37, .34), W=(.05, .75, .65))),
    home=1.18, blade=False, jolt=0)
def toll(f, swings=3):
    """The bell carried high and swung from side to side, the body answering each stroke."""
    b = S['mace']; on = smooth(f / .15) * smooth((1 - f) / .18); a = math.sin(math.tau * swings * np.clip((f - .15) / .67, 0, 1)); late = math.sin(math.tau * swings * np.clip((f - .19) / .67, 0, 1))
    hi = P(b, r=(-.05, .49, .14), er=(-1, 0, 0), w=(0, 1, .1), l=(.12, .1, .24), s=(-9, 0, 0), look=(-12, 0), p=(0, -.01, 0)); q = {k: np.array(b[k], float) * (1 - on) + np.array(hi[k], float) * on for k in b}
    q['w'] = q['w'] + V(.85 * late * on, 0, .15 * late * on); q['r'] = q['r'] + V(-.045 * a * on, 0, 0); q['s'] = q['s'] + V(0, 4 * a * on, 7 * a * on); q['p'] = q['p'] + V(.022 * a * on, -.008 * abs(a) * on, 0); q['pr'] = q['pr'] + V(0, 0, -3 * a * on); return q
keep('toll', lambda: settle([toll(i / 48) for i in range(49)], FPS), 1.6, hits=[.42, .78, 1.13])

move('smash', 'hammer', 1.45,
    (.17, dict(p=(-.02, -.08, -.03), pr=(4, -26, 0), s=(16, -12, 0), look=(3, 0), R=(-.24, -.02, .12), W=(-.75, -.1, .3))),
    (.40, dict(p=(-.015, .005, -.04), pr=(-6, -24, 0), s=(-15, -12, -3), look=(-2, 0), R=(-.12, .5, -.08), W=(-.1, .4, -.9), go=-.18)),
    (.54, dict(R=(-.06, .46, .33), W=(-.04, .95, .3), fl=(.12, .28, 8), step=.2)),
    (.61, dict(p=(.0, -.14, .11), pr=(10, -4, 0), s=(26, 4, 0), look=(5, 0), R=(-.01, .02, .5), W=(.02, .02, 1), tag='hit')),
    (.71, dict(p=(.0, -.195, .115), pr=(12, -2, 0), s=(36, 4, 0), look=(11, 0), R=(.0, -.2, .43), W=(.03, -.44, .89))),
    (.92, dict(p=(.0, -.185, .105), R=(.0, -.19, .42), W=(.03, -.4, .9))),
    home=1.32, jolt=1.5)
move('hammer_sweep', 'hammer', 1.4,
    (.15, dict(p=(-.02, -.06, -.02))),
    (.37, dict(p=(-.04, -.1, -.04), pr=(1, -54, 0), s=(6, -38, -3), look=(1, 0), R=(-.3, .16, -.14), W=(-.7, .2, -.7), go=-.18)),
    (.48, dict(R=(-.33, .16, .07), W=(-.98, .16, .1), fl=(.13, .26, 12), step=.18)),
    (.55, dict(p=(.0, -.11, .08), pr=(5, -6, 0), s=(14, 10, 2), R=(-.06, .08, .44), W=(-.1, .02, .99), tag='hit')),
    (.65, dict(pr=(6, 18, 0), s=(17, 34, 3), look=(3, 4), R=(.2, .02, .32), W=(.92, -.15, .3))),
    (.83, dict(p=(.015, -.11, .07), pr=(5, 20, 0), R=(.24, .02, .26), W=(.95, -.1, -.15))),
    home=1.28, jolt=1.4)
move('judge', 'hammer', 1.75,
    (.24, dict(p=(-.03, -.12, -.02), pr=(3, -46, 0), s=(16, -30, 0), look=(3, 0), R=(-.26, -.08, .0), W=(-.62, -.5, -.6), go=-.18)),
    (.44, dict(p=(.0, -.05, .05), pr=(2, 2, 0), s=(0, 16, 0), R=(-.03, .26, .42), W=(.1, .75, .65), tag='hit')),
    (.62, dict(p=(.0, .015, .0), pr=(-6, -10, 0), s=(-17, -6, -2), look=(-4, 0), R=(-.09, .53, .0), W=(-.05, .5, -.86))),
    (.74, dict(R=(-.05, .46, .33), W=(-.04, .95, .3), fl=(.12, .29, 8), step=.21)),
    (.80, dict(p=(.0, -.15, .12), pr=(10, -4, 0), s=(28, 4, 0), look=(6, 0), R=(-.01, .0, .51), W=(.02, -.04, 1), tag='hit')),
    (.90, dict(p=(.0, -.21, .125), pr=(13, -2, 0), s=(39, 4, 0), look=(13, 0), R=(.0, -.22, .43), W=(.03, -.46, .88))),
    (1.18, dict(p=(.0, -.2, .115))),
    home=1.62, hits=[.80, .44], jolt=1.7)
move('invoke', 'hammer', 1.4,
    (.26, dict(p=(.0, -.07, -.01), s=(15, 0, 0), look=(20, 0), g=0, R=(-.2, .0, .16), W=(-.2, .8, .5), L=(.06, .0, .26), A=(-.2, .5, .8), F=(0, .8, .5))),
    (.60, dict(p=(.0, -.01, .035), pr=(-1, -10, 0), s=(-8, -10, 0), look=(-5, 0), L=(.08, .36, .34), A=(0, .95, .2), F=(0, .2, 1), R=(-.24, .06, .08), W=(-.25, .9, .3), wind=8, tag='hit')),
    (.92, dict(p=(.0, -.006, .04), s=(-10, -11, 0), L=(.09, .38, .33), wind=9)),
    home=1.28, blade=False, jolt=0)
move('crook', 'crook', 1.3,
    (.13, dict(p=(-.01, -.04, -.02))),
    (.34, dict(p=(-.025, -.07, -.04), pr=(0, -42, 0), s=(6, -34, -3), look=(1, 0), R=(-.26, .2, -.06), W=(-.62, .66, -.45), g=1, go=-.2)),
    (.45, dict(R=(-.28, .18, .12), W=(-.92, .36, .15), fl=(.1, .22, 8), step=.17)),
    (.51, dict(p=(.0, -.09, .07), pr=(4, 0, 0), s=(12, 12, 0), R=(-.1, .12, .4), W=(-.14, .12, .98), tag='hit')),
    (.61, dict(pr=(5, 14, 0), s=(14, 32, 0), look=(2, 4), R=(.1, .06, .36), W=(.86, .05, .5))),
    (.78, dict(p=(.01, -.085, .06), pr=(4, 16, 0), R=(.14, .06, .3), W=(.94, .1, .15))),
    (.98, dict(g=0)),
    home=1.18)
# the other end of the crook, straight into the ribs
move('crook_butt', 'crook', 1.2,
    (.13, dict(p=(-.01, -.04, -.02))),
    (.33, dict(p=(-.02, -.08, -.05), pr=(2, -44, 0), s=(8, -20, 0), look=(2, 0), R=(-.2, .1, -.06), W=(.25, .8, -.55), g=1, go=-.24)),
    (.46, dict(fl=(.1, .24, 6), step=.18)),
    (.50, dict(p=(.0, -.1, .09), pr=(5, -4, 0), s=(14, 16, 0), R=(-.14, .2, .22), W=(-.06, .5, -.86), tag='hit')),
    (.60, dict(p=(.0, -.105, .1), s=(16, 20, 0), R=(-.13, .2, .26), W=(-.06, .45, -.89))),
    (.80, dict(p=(.0, -.08, .06), g=0, R=(-.14, .12, .24), W=(.05, .95, -.1))),
    home=1.08, blade=False)
move('whistle', 'crook', 1.6,
    (.26, dict(p=(.0, -.03, .0), s=(4, 0, 0), look=(4, 0), L=(.04, .3, .2), A=(-.8, .5, .2), el=(.7, -.5, .2))),
    (.48, dict(p=(.0, -.01, -.01), s=(-11, 0, 0), look=(-18, 0), L=(.04, .33, .17), wind=4)),
    (.68, dict(p=(.0, -.05, .045), pr=(2, -16, 0), s=(5, -22, 0), look=(-2, 0), L=(.1, .3, .38), A=(.1, .5, .85), F=(0, 1, 0), R=(-.23, .1, .12), wind=10, tag='hit')),
    (.98, dict(p=(.0, -.045, .045), L=(.1, .29, .38))),
    home=1.46, blade=False, jolt=0)
move('soothe', 'crook', 1.4,
    (.26, dict(p=(.0, -.07, -.01), s=(15, 0, 0), look=(20, 0), L=(.06, -.04, .26), A=(-.2, .5, .8), F=(0, .9, .4))),
    (.60, dict(p=(.0, -.035, .04), pr=(1, -14, 0), s=(1, -14, 0), look=(0, 0), L=(.07, .24, .38), A=(0, .5, .85), F=(0, .9, .4), R=(-.21, .1, .14), wind=6, tag='hit')),
    (.92, dict(p=(.0, -.03, .045), L=(.07, .25, .39))),
    home=1.28, blade=False, jolt=0)

# ---------------------------------------------------------------- crossbow and firearm, sling, spear, throw
move('loose', 'aim', 1.4,
    (.14, dict(p=(-.01, -.045, -.01))),
    (.34, dict(p=(-.01, -.055, .015), pr=(1, -40, 0), s=(6, 2, 2), look=(3, 0), r=(-.1, .18, .23), er=(-1, -.1, -.1), w=(.55, .0, .83), go=.16, fr=(-.13, -.17, -52), step=.17)),
    (.60, dict(p=(-.01, -.055, .02), s=(7, 2, 2), w=(.55, .01, .83), tag='hold')),
    (.655, dict(p=(.0, -.05, -.045), pr=(-3, -46, 0), s=(-10, -4, 0), look=(-4, 0), r=(-.12, .2, .16), w=(.55, .3, .78))),
    (.82, dict(p=(.0, -.055, -.015), pr=(0, -40, 0), s=(3, 2, 1), look=(1, 0), r=(-.11, .16, .23), w=(.54, -.02, .84))),
    (1.0, dict(p=(.0, -.05, .0), r=(-.11, .14, .23), w=(.52, -.08, .85))),
    home=1.28, hits=[.60], blade=False, jolt=0, lead=0)
_whirl = [(.26 + .07 * (i + 1), dict(r=(-.17 + .025 * x, .47, .02 + .03 * z), w=(x, .14, z))) for i, (x, z) in enumerate(((-1, .1), (0, 1), (1, 0), (0, -1), (-1, 0), (0, 1), (1, 0), (0, -1)))]
move('sling_shot', 'sling', 1.6,
    (.14, dict(p=(-.02, -.06, -.02))),
    (.26, dict(p=(-.03, -.05, -.04), pr=(-1, -44, 0), s=(-6, -14, -3), look=(0, 0), r=(-.2, .42, .0), er=(-1, 0, 0), w=(-.2, .1, -1), L=(.04, .2, .36), A=(0, .8, .5))), *_whirl,
    (.86, dict(fl=(.12, .4, 4), step=.19)),
    (.91, dict(p=(.0, -.1, .13), pr=(6, 0, 0), s=(16, 18, 3), look=(1, 0), R=(-.03, .3, .38), W=(.02, .5, .87), L=(.26, .04, -.02), tag='hit')),
    (1.01, dict(p=(.0, -.13, .14), pr=(8, 10, 0), s=(28, 30, 3), R=(.12, -.05, .3), W=(.5, -.7, .5))),
    (1.18, dict(p=(.0, -.12, .12), R=(.12, -.1, .24), W=(.4, -.85, .3))),
    home=1.46, blade=False, jolt=.4)
move('thrust', 'spear', 1.2,
    (.12, dict(p=(-.02, -.08, -.04))),
    (.31, dict(p=(-.03, -.115, -.1), pr=(1, -56, 0), s=(4, -14, 0), look=(1, 0), R=(-.2, .04, -.18), W=(.24, .1, .96), go=.26)),
    (.44, dict(fl=(.11, .5, 2), step=.2)),
    (.48, dict(p=(.0, -.165, .2), pr=(8, -14, 0), s=(16, 10, 0), R=(-.13, .06, .3), W=(.18, .16, .97), go=.07, tag='hit')),
    (.57, dict(p=(.0, -.18, .225), pr=(9, -10, 0), s=(18, 14, 0), R=(-.12, .07, .33), W=(.18, .13, .97))),
    (.72, dict(p=(.0, -.14, .13), R=(-.17, .03, .14), W=(.2, .16, .96), go=.17)),
    home=1.08, blade=False)
move('spear_sweep', 'spear', 1.4,
    (.14, dict(p=(-.03, -.09, -.03))),
    (.36, dict(p=(-.05, -.13, -.05), pr=(1, -64, 0), s=(6, -30, 0), look=(1, 0), R=(-.18, .1, .0), W=(-.72, .3, -.62), go=-.2)),
    (.47, dict(R=(-.2, .1, .22), W=(-.9, .15, .42), go=-.2, fl=(.16, .38, 12), step=.21)),
    (.54, dict(p=(.0, -.14, .1), pr=(5, -8, 0), s=(13, 12, 0), R=(-.16, .06, .3), W=(-.1, .06, .99), tag='hit')),
    (.64, dict(pr=(6, 20, 0), s=(15, 34, 0), look=(2, 4), R=(-.06, .02, .28), W=(.88, -.06, .46))),
    (.82, dict(p=(.02, -.135, .09), pr=(5, 24, 0), R=(-.05, .02, .22), W=(.98, .02, .1))),
    home=1.28)
move('fling', 'dart', 1.3,
    (.14, dict(p=(-.02, -.07, -.04))),
    (.36, dict(p=(-.045, -.07, -.09), pr=(-4, -62, 0), s=(-11, -24, -6), look=(-1, 0), R=(-.2, .42, -.22), W=(.06, .16, .98), L=(.04, .26, .37), A=(0, .7, .7))),
    (.48, dict(R=(-.14, .46, .06), W=(.02, .22, .97), fl=(.12, .44, 4), step=.21)),
    (.54, dict(p=(.0, -.11, .16), pr=(7, 0, 0), s=(17, 20, 4), look=(1, 0), R=(-.03, .32, .38), W=(.02, .2, .98), L=(.26, .04, -.04), tag='hit')),
    (.64, dict(p=(.0, -.14, .17), pr=(9, 10, 0), s=(30, 32, 4), R=(.12, -.05, .3), W=(.4, -.5, .75))),
    (.80, dict(p=(.0, -.13, .15), R=(.12, -.12, .22), W=(.35, -.3, .9), L=(.2, .06, .08))),
    home=1.17, blade=False, jolt=.4)


# ---------------------------------------------------------------- gestures with any weapon in hand
U = P(N, p=(0, -.02, 0), pr=(0, -10, 0), w=(.1, .5, .85), v=(0, .8, .6))
U = stand(U)
def E(name, dur, *keys, **o): move(name, U, dur, *keys, **{**dict(home=dur - .12, fps=FPS, blade=False, jolt=0), **o})
low = dict(fl=(.13, .15, 10), fr=(-.12, -.16, -14, 34), step=.2)  # down on the back knee
E('point', 1.35, (.24, dict(p=(-.01, -.04, -.03), s=(-5, 14, 0), L=(.2, .1, .08))), (.46, dict(p=(.0, -.07, .06), pr=(2, -20, 0), s=(8, -20, 0), look=(-1, 0), L=(.04, .25, .4), A=(.1, .1, 1), F=(1, 0, 0), fl=(.12, .2, 6), step=.18, tag='hit')), (.95, dict(p=(.0, -.065, .06), L=(.04, .26, .4))))
E('push', 1.15, (.24, dict(p=(.0, -.09, -.03), pr=(4, -8, 0), s=(10, 4, 0), L=(.12, .14, .2), A=(0, 1, -.3), F=(0, 0, 1), R=(-.14, .1, .16))), (.42, dict(fl=(.12, .26, 6), step=.18)), (.50, dict(p=(.0, -.12, .12), pr=(10, -16, 0), s=(20, -16, 0), look=(1, 0), L=(.06, .2, .4), R=(-.12, .06, .26), tag='hit')), (.78, dict(p=(.0, -.11, .15), s=(16, -14, 0))))
E('search', 1.7, (.34, dict(p=(.0, -.29, .03), pr=(12, -10, 0), s=(34, 2, 0), look=(32, 0), L=(.1, -.12, .32), A=(0, .2, 1), F=(0, 1, 0), R=(-.2, -.02, .14), **low)), (.56, dict(s=(38, -10, 0), look=(34, -8), L=(.0, -.16, .34), tag='hit')), (.80, dict(s=(36, 6, 0), look=(34, 8), L=(.14, -.15, .3))), (1.06, dict(s=(38, -4, 0), look=(34, 0), L=(.05, -.17, .33))), (1.26, dict(s=(30, 0, 0), look=(24, 0), L=(.08, .0, .24))), home=1.58, hits=[.56])
E('lever', 1.2, (.30, dict(p=(.0, -.01, .02), s=(-8, -8, 0), look=(-10, 0), L=(.06, .42, .28), A=(-.9, .2, .2), F=(0, 0, 1))), (.40, dict(L=(.06, .41, .29))), (.58, dict(p=(.0, -.19, .02), pr=(6, -6, 0), s=(30, -4, 0), look=(18, 0), L=(.06, -.04, .3), tag='hit')), (.74, dict(p=(.0, -.2, .015), s=(32, -4, 0))))
E('drink', 1.7, (.30, dict(p=(.0, -.03, .0), s=(5, 2, 0), look=(16, 8), L=(.12, -.06, .22), A=(-.1, 1, .1))), (.62, dict(p=(.0, -.01, -.01), s=(-9, 0, 0), look=(-18, 0), L=(.03, .32, .19), A=(-.35, .75, -.5), el=(1, -.2, .1))), (.86, dict(s=(-13, 0, 0), look=(-30, 0), L=(.03, .35, .18), A=(-.35, .3, -.9), tag='hit')), (1.12, dict(s=(-12, 0, 0), look=(-28, 0))), (1.36, dict(p=(.0, -.05, .0), s=(8, 0, 0), look=(8, 0), L=(.2, .02, .16), A=(.2, .9, .3))))
E('toss', 1.2, (.28, dict(p=(-.01, -.09, -.03), pr=(2, 8, 0), s=(12, 24, 0), look=(1, 0), L=(.22, -.12, -.08), F=(0, 1, 0), A=(0, 0, 1))), (.44, dict(fl=(.12, .22, 6), step=.17)), (.50, dict(p=(.0, -.04, .07), pr=(1, -18, 0), s=(3, -18, 0), look=(-2, 0), L=(.07, .22, .39), A=(0, .5, .8), F=(0, .8, -.5), tag='hit')), (.62, dict(L=(.06, .38, .3), s=(-2, -20, 0))))
E('mend', 2.0, (.32, dict(p=(.0, -.3, .03), pr=(12, 0, 0), s=(34, 0, 0), look=(36, 0), L=(.09, -.1, .32), R=(-.09, -.1, .3), W=(-.6, .5, .3), **low)), (.58, dict(L=(.03, -.16, .33), R=(-.1, -.12, .3))), (.80, dict(L=(.12, -.03, .3), s=(31, 0, 0))), (1.02, dict(L=(.03, -.16, .33), s=(35, 0, 0), tag='hit')), (1.24, dict(L=(.12, -.03, .3), s=(31, 0, 0))), (1.46, dict(L=(.05, -.12, .32), s=(33, 0, 0))), home=1.86)
E('listen', 2.0, (.34, dict(p=(.0, -.28, .0), pr=(9, 0, 0), s=(30, 4, 0), look=(34, 6), L=(.14, -.17, .3), A=(0, .2, 1), F=(0, 1, 0), **low)), (.70, dict(s=(27, 14, 4), look=(16, 36), L=(.14, -.18, .3), tag='hit')), (.92, dict(s=(27, 13, 4), look=(16, 34))), (1.28, dict(s=(27, -8, -3), look=(17, -32))), (1.48, dict(look=(17, -30))), home=1.86)
E('slip', .85, (.20, dict(p=(.0, -.22, -.03), pr=(8, 14, 0), s=(34, 18, 0), look=(12, 0), L=(.04, .04, .26), A=(-.6, .6, .5), R=(-.08, .02, .24), wind=8, tag='hit')), (.36, dict(fr=(-.14, -.16, -30), step=.14)), (.44, dict(p=(.0, -.16, -.05), pr=(4, -14, 0), s=(20, -8, 0), look=(2, 0), L=(.26, .06, .0), A=(.3, .2, .9), R=(-.26, .04, -.02), wind=0)), hits=[.21])
E('smoke', 1.4, (.30, dict(p=(.0, .0, -.01), pr=(-2, 6, 0), s=(-11, 8, 0), look=(-6, 0), L=(.2, .48, .06), A=(0, 1, -.2))), (.46, dict(p=(.0, -.21, .02), pr=(8, -10, 0), s=(34, -8, 0), look=(24, 0), L=(.08, -.16, .34), A=(0, -.3, 1), tag='hit')), (.62, dict(p=(.0, -.26, .0), s=(40, 0, 0), look=(32, 0), L=(.06, .06, .28), A=(-.6, .6, .4), R=(-.06, .06, .28), W=(.5, .6, .5))), (1.0, dict(p=(.0, -.27, .0), s=(41, 0, 0))), home=1.32)
E('dash', 1.0, (.20, dict(p=(.0, -.15, -.05), pr=(6, 0, 0), s=(24, 6, 0), look=(4, 0), L=(.22, -.02, -.1), R=(-.18, .08, .26))), (.38, dict(fl=(.11, .36, 4), step=.2)), (.42, dict(p=(.0, -.13, .16), pr=(16, -14, 0), s=(24, -12, 0), look=(2, 0), L=(.12, .14, .34), R=(-.24, -.02, -.1), wind=14, tag='hit')), (.56, dict(p=(.0, -.12, .15), wind=6)), home=.9, hits=[.4])
E('select', 1.0, (.26, dict(p=(.0, .0, .01), pr=(-1, -12, 0), s=(-8, 0, 0), look=(-9, 0), R=(-.24, .0, .12), L=(.24, .0, .1), tag='hit')), (.54, dict(p=(.0, -.035, .0), s=(6, 0, 0), look=(11, 0))), home=.9)
# victories, one per temper
E('cheer', 2.2, (.24, dict(p=(.0, -.15, .0), pr=(4, -8, 0), s=(20, 0, 0), look=(8, 0), R=(-.2, -.02, .14), L=(.18, .0, .18))), (.46, dict(p=(.0, .015, .0), pr=(-4, -8, 0), s=(-18, 0, 0), look=(-24, 0), R=(-.18, .55, .02), W=(-.05, 1, .0), L=(.32, .3, .06), A=(.5, .8, .2), tag='hit')), (.72, dict(p=(.0, -.05, .0), s=(-9, 0, 0), R=(-.17, .46, .06))), (.92, dict(p=(.0, .012, .0), s=(-19, 0, 0), R=(-.18, .55, .02), L=(.33, .34, .05))), (1.18, dict(p=(.0, -.045, .0), s=(-10, 2, 0), R=(-.17, .46, .06))), (1.4, dict(p=(.0, .01, .0), s=(-19, 0, 0), R=(-.18, .55, .02))), (1.7, dict(s=(-17, 0, 0))), home=2.08)
E('thanks', 2.4, (.40, dict(p=(.0, -.03, .0), s=(9, 0, 0), look=(20, 0), L=(.0, .13, .19), A=(-.8, .5, .2), F=(0, 0, -1), R=(-.22, .0, .12), W=(0, .9, .4), tag='hit')), (.90, dict(p=(.0, -.055, .0), pr=(4, -8, 0), s=(21, 0, 0), look=(34, 0))), (1.30, dict(s=(19, 0, 0))), (1.72, dict(p=(.0, -.01, .0), s=(-6, 0, 0), look=(-14, 0))), home=2.26)
E('flourish', 2.0, (.26, dict(p=(.0, -.01, .02), s=(-7, -8, 0), look=(-4, 0), L=(.1, .38, .24), A=(0, .9, .3), R=(-.22, .06, .1))), (.44, dict(fr=(-.12, -.26, -36), step=.2)), (.62, dict(p=(.0, -.12, -.06), pr=(10, -8, 0), s=(38, 4, 0), look=(26, 0), L=(.4, .06, -.04), A=(.9, .1, -.3), F=(0, 1, 0), R=(.0, .0, .27), W=(.9, .2, .3), tag='hit')), (1.20, dict(p=(.0, -.13, -.06), s=(40, 4, 0))), (1.5, dict(p=(.0, -.02, .0), s=(-3, 0, 0), look=(-6, 0), L=(.24, .06, .12))), home=1.88)
E('omen', 2.4, (.30, dict(p=(.0, -.07, .0), s=(15, 0, 0), look=(20, 0), L=(.1, -.06, .24), R=(-.18, .0, .18))), (.80, dict(p=(.0, .01, -.01), pr=(-3, -6, 0), s=(-15, 0, 0), look=(-24, 0), L=(.27, .44, .08), A=(.3, .9, .2), F=(-.3, 0, 1), R=(-.28, .3, .08), W=(-.15, 1, .0), wind=15, tag='hit')), (1.30, dict(s=(-18, 3, 1), L=(.3, .46, .04), wind=17)), (1.75, dict(s=(-16, -2, 0), L=(.27, .47, .06), wind=14)), home=2.24, hits=[.6])
E('show', 2.6, (.36, dict(p=(.01, -.03, .0), s=(4, 10, 0), look=(14, -8), R=(-.05, .16, .32), W=(.6, .8, .1), L=(.12, .06, .22))), (.80, dict(s=(3, 9, 0), look=(10, -10), R=(-.05, .18, .33), W=(.1, .95, .3), tag='hit')), (1.30, dict(p=(-.01, -.03, .0), s=(3, 12, 0), look=(5, -15), R=(-.08, .22, .33), W=(-.55, .82, .2))), (1.70, dict(s=(1, 8, 0), look=(2, -8), R=(-.1, .2, .32), W=(-.1, .9, .4))), home=2.46)
# down: the knees go first, then the back; the feet slide away and the head is the last to come to rest
FALL = stand(P(U, p=(0, -.53, -.05), pr=(-86, 0, 4), s=(-2, 0, 0), look=(-84, 22), r=(-.29, .1, .03), er=(-1, -.3, 0), l=(.26, .06, -.04), el=(1, -.3, 0), w=(-.75, .6, .1), v=(.7, .7, 0), FR=(-.15, .5, -20, -62), FL=(.14, .48, 16, -46)))
_G = solve(FALL, None)[4]; FALL['w'] = tuple(_G.T @ unit(V(-.55, .09, -.8)))  # the haft lies along the floor, head a little higher than the butt
move('down', U, 1.45,
    (.09, dict(p=(.01, -.03, -.06), pr=(-7, 0, 3), s=(-20, 14, 5), look=(-20, 16), r=(-.26, .16, .04), l=(.27, .18, .02))),
    (.30, dict(p=(.02, -.22, -.05), pr=(-2, -4, 5), s=(24, 4, 8), look=(28, 8), r=(-.22, -.06, .14), l=(.2, -.04, .16), fr=(-.14, .0, -16), fl=(.14, .13, 14), step=.12)),
    (.50, dict(p=(.01, -.36, -.1), pr=(-22, 0, 5), s=(8, 0, 4), look=(2, 10), r=(-.28, .0, .06), l=(.28, -.02, .02))),
    (.66, dict(fr=FALL['FR'], fl=FALL['FL'], step=.22)),
    (.70, dict(p=FALL['p'], pr=FALL['pr'], s=(4, 0, 0), look=(-62, 18), r=(-.3, .12, .06), l=(.28, .1, .0), w=FALL['w'], tag='hit')),
    (.79, dict(p=(0, -.512, -.05), s=(-4, 0, 0), look=(-88, 21), r=(-.29, .13, .07), l=(.27, .1, .03))),
    (.90, dict(p=FALL['p'], look=(-80, 22), r=FALL['r'], l=FALL['l'])), (1.05, dict(look=FALL['look'])), end=FALL, fps=FPS, blade=False, jolt=0, calm=False, bare=True)
def lying(f):
    q = dict(FALL); b = math.sin(math.tau * f); q['s'] = (-2 - 2 * b, 0, 0); q['l'] = add(FALL['l'], 0, 0, .008 * b); q['look'] = add(FALL['look'], 1.5 * b, 0); return q
keep('downed', lambda: settle([lying(i / 90) for i in range(91)], FPS, True), 3, True)
move('rise', FALL, 1.9,
    (.22, dict(p=(.0, -.525, -.05), s=(14, 6, 0), look=(-40, 10), l=(.24, -.04, -.02), r=(-.22, .02, .1))),
    (.52, dict(p=(.0, -.47, -.06), pr=(-30, -6, 4), s=(34, 10, 4), look=(4, 0), l=(.25, -.14, -.06), r=(-.18, .0, .18), fl=(.13, .2, 10), step=.3)),
    (.84, dict(p=(.0, -.36, -.01), pr=(4, -4, 0), s=(34, 6, 0), look=(18, 0), l=(.16, -.1, .2), r=(-.18, -.04, .18), fr=(-.12, -.12, -12, 42), step=.34)),
    (1.02, dict(p=(.0, -.31, .03), pr=(12, 0, 0), s=(32, 0, 0), look=(16, 0), l=(.12, -.1, .26), tag='hit')),
    (1.42, dict(p=(.0, -.08, .01), pr=(2, -6, 0), s=(8, 0, 0), look=(4, 0), l=(.2, -.04, .12), r=(-.2, -.04, .1), fr=U['FR'], step=.22)),
    home=1.8, end=U, fps=FPS, blade=False, jolt=0, bare=True)


# ---------------------------------------------------------------- the viewer's and the reviewer's copy
def one(nm):
    """What the viewer needs of a clip, and what is wrong with it."""
    c = CLIPS[nm]; bk = baked(nm); q = {}
    for b in bk[0][0]:
        qs = []
        for L, *_ in bk:
            r = quat(L[b]); r = r / np.linalg.norm(r); qs.append(r if not qs or r @ qs[-1] > 0 else -r)
        q[b] = [round(float(x), 5) for r in qs for x in r]
    data = dict(fps=c['fps'], q=q, pel=[round(float(x), 5) for f in bk for x in f[1]], nock=[round(float(x), 5) for f in bk for x in (f[2] if f[2] is not None else V(0, 0, -.12))], arrow=[1. if f[2] is not None else .001 for f in bk for _ in range(3)]); said = ''
    if c['hits']:
        h = c['held']; r = report(c['frames'], c['fps'], c['hits'], LONG.get(h, .3), shield=bool(h and S[h]['k'] > .5), butt=BUTT.get(h, 0)); said = f"tip {r['tip']} v {r['speed']} peak {r['peak']}  {'; '.join(r['bad'])}"
    return nm, data, said

if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    args = sys.argv[1:]; js = args[args.index('--json') + 1] if '--json' in args else None; names = [n for a in args for n in CLIPS if n == a or a.endswith('*') and n.startswith(a[:-1])] or list(CLIPS)
    out = dict(rest=dict(parent=PARENT, off={k: list(v) for k, v in OFF.items()}), clips={}, meta={})
    with ProcessPoolExecutor() as ex:
        for nm, data, said in ex.map(one, names):
            out['clips'][nm] = data; out['meta'][nm] = {k: CLIPS[nm][k] for k in ('dur', 'hits', 'steps', 'swing', 'move', 'loop') if CLIPS[nm][k]}
            if said: print(f"{nm:14} {CLIPS[nm]['dur']:.2f}s hit {CLIPS[nm]['hits']} {said}")
    if js: json.dump(out, open(js, 'w'))
