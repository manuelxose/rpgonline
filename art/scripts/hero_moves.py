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
         w=(0, .5, .8), ws=(1, 0, 0), v=(0, 1, .2), vz=(0, 0, 1), g=0, go=0, k=0, fr=(-.11, -.05, 0, 0, -12), fl=(.11, .06, 0, 0, 12), draw=0, wind=0, rev=0)
def P(base, **o): return {**base, **o}
# Stances, one per weapon family: the idle, the guard every action starts from and returns to.
S = {
    'guard': P(N, p=(0, -.045, -.005), pr=(1, -26, 0), s=(5, 4, 0), look=(1, 0), r=(-.2, .0, .18), w=(-.06, .88, .46), ws=(0, 0, 1), l=(.1, .1, .235), v=(0, 1, .05), vz=(.15, 0, 1), k=1, fr=(-.17, -.15, 0, 0, -42), fl=(.11, .15, 0, 0, 4)),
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
    'spear': P(N, p=(0, -.055, 0), pr=(0, -30, 0), s=(8, 6, 0), r=(-.12, .0, .1), er=(-1, -.3, -.4), w=(.45, .68, .58), ws=(0, 0, 1), g=1, go=.2, fr=(-.17, -.16, 0, 0, -42), fl=(.11, .16, 0, 0, 4)),
    # what the creatures of the Hollow do with bare hands (foe-moves.ts): no hero has it
    'claws': P(N, p=(0, -.075, 0), pr=(4, -10, 0), s=(11, 0, 0), r=(-.23, .0, .19), l=(.23, -.02, .17), er=(-1, -.15, -.5), el=(1, -.15, -.5), w=(.35, .8, .5), ws=(0, 0, 1), v=(-.35, .8, .5), fr=(-.17, -.11, 0, 0, -26), fl=(.15, .11, 0, 0, 14)),
    'dart': P(N, p=(0, -.05, .01), pr=(2, -26, 0), s=(6, 8, 0), r=(-.21, .04, .13), w=(.16, .6, .78), ws=(0, -1, 1), l=(.12, .1, .2), v=(0, 1, 0), fr=(-.17, -.14, 0, 0, -38), fl=(.12, .14, 0, 0, 4)),
}
ROBED = {'staff', 'mace', 'hammer', 'crook'}
S = {st: elbows([stand(b)], FPS)[0] for st, b in S.items()}
CLIPS = {}
add = lambda a, *b: tuple(x + y for x, y in zip(a, b))
BUTT = dict(axe=.34, staff=.62, hammer=.36, crook=.62, spear=.62, dart=.5)
LONG = dict(guard=.74, axe=.58, dagger=.31, hatchet=.34, staff=.72, mace=.48, hammer=.56, crook=.55, spear=.76, dart=.7, claws=.17)  # what sticks out of the fist, for the trail and the report


def keep(name, make, dur, loop=False, hits=(), steps=(), swing=None, move=None, fps=FPS, held=None):
    """`make` returns the frames; it runs when somebody asks for the clip (`frames`)."""
    assert name not in CLIPS, name
    CLIPS[name] = dict(make=make, loop=loop, dur=round(dur * fps) / fps, fps=fps, hits=[round(h, 3) for h in hits], steps=list(steps), swing=swing, move=move, held=held)

def over(b, last, hand, haft, home):
    """The key that brings a spent weapon back: upright and close to the body, round the target and not through it a second time."""
    G = clip_motion.torso(b['p'], b['pr'], b['s'])[1]; r = (np.array(hand) + G @ b['r']) / 2; w = unit(np.array(haft)) * .3 + unit(G @ b['w']) * .5 + V(0, .9, -.3)
    if b['g'] > .5: return last + (home - last) * .46, dict(R=(r[0] - .05, r[1] - .02, max(r[2], .27)), W=tuple(unit(w + V(-.1, -.35, .3))))
    return last + (home - last) * .46, dict(R=(r[0], r[1] + .05, r[2] * .72), W=tuple(unit(w)))
def move(name, st, dur, *keys, home=None, hits=None, swing=None, end=None, fps=FAST, blade=True, jolt=1, back=None, **o):
    b = S[st] if isinstance(st, str) else st; hits = hits if hits is not None else [t for t, k in keys if k.get('tag') == 'hit']
    if back if back is not None else blade and hits and home:
        keys += (over(b, keys[-1][0], next(k['R'] for _, k in keys[::-1] if 'R' in k), next(k['W'] for _, k in keys[::-1] if 'W' in k), home),)
    edge = (min(hits) - .2, max(hits) + .2) if blade and hits else None; held = o.pop('held', st if isinstance(st, str) else None)
    bare = o.pop('bare', st in ('staff', 'crook', 'hammer', 'hatchet', 'sling', 'dart') or isinstance(st, dict))
    keep(name, lambda: perform(b, dur, list(keys), fps, hits, home, end, jolt=jolt, edge=edge, bare=bare, haft=(BUTT[st], LONG[st]) if isinstance(st, str) and st in BUTT else None, **o), dur, hits=hits, swing=swing, fps=fps, held=held)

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
    """What lands: the weapon, the hand, or a part of the body so far ahead of its own place."""
    c = CLIPS[name]
    if name in BODY: return BODY[name]
    if name in CLAWS: return 'hand'
    return 'weapon' if name in SWUNG and LONG.get(c['held']) else None
# what lands is not a weapon: the face of the shield, the shoulder; the claws of the hand that goes farther
BODY = dict(bash=.68, ram=.84, ram_axe=.6, bow_club=.86, blowout=.64); CLAWS = 'rake', 'rake_back', 'pound', 'rend', 'vitriol', 'ember', 'grasp', 'libation', 'ward', 'codex', 'flint', 'overboard', 'drown', 'headlong', 'angelus', 'flask', 'lullaby'
# the hand that swings: a clip that is not here leaves no trail
SWUNG = {**dict.fromkeys('slash backslash lunge sunder sweep cleave hew whirl execute stab shadow_stab chop hook_chop bolt bolt_sweep lash twin_hex mace mace_back smite smash hammer_sweep judge crook crook_hook thrust spear_sweep fling last_stand split impale fell doom eclipse quake uproot forge backhand clobber rising kingscut moulinet glide roundhouse pendulum deadfall scourge decree swing_lamp undertow voidlance crownfall watchlight pyre sounding lancet vigil snuff gutter breaker knell brand reap reap_back harvest arrow_stab stir tithe unseen communion haul gyre tremor flint penance'.split(), 'R'), 'flurry': 'R'}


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
move('slash', 'guard', 1.25,
    (.13, dict(p=(-.03, -.065, -.05))),
    (.29, dict(p=(-.045, -.075, -.08), pr=(-3, -54, 2), s=(-5, -26, -7), look=(0, 0), R=(-.21, .47, -.17), W=(-.35, .45, -.82), L=(.06, .15, .36), F=(.1, .1, 1), A=(0, 1, 0))),
    (.40, dict(R=(-.16, .43, .14), W=(-.35, .93, -.1), fl=(.12, .38, 4), step=.2)),
    (.46, dict(p=(.0, -.11, .13), pr=(5, 0, 0), s=(12, 16, 4), R=(.0, .15, .37), W=(-.05, .05, .99), L=(.24, .16, .2), F=(.6, 0, .8), tag='hit')),
    (.57, dict(pr=(7, 16, 0), s=(20, 26, 6), R=(.12, -.2, .26), W=(.55, -.78, .3), L=(.3, .22, .02), F=(.9, .1, .4))),
    (.68, dict(p=(.02, -.12, .14), R=(.13, -.22, .24), W=(.6, -.76, .22), L=(.3, .2, .03), F=(.85, .1, .5))),
    # back under the shield, the point low and in front, and up again outside it
    (.88, dict(p=(-.01, -.085, .05), pr=(3, -14, 0), s=(9, 4, 0), R=(-.2, -.13, .14), W=(-.3, -.5, .81), L=(.2, .14, .2), F=(.45, 0, .9))),
    home=1.12, back=False)
# the return stroke: wound up over the left hip behind the shield, unwinding low to high across the target
move('backslash', 'guard', 1.25,
    (.13, dict(p=(.02, -.07, -.03), R=(-.12, .18, .33), W=(.1, .95, .28), L=(.23, .05, .14), F=(.7, 0, .7))),
    (.23, dict(R=(.08, .1, .26), W=(.72, .55, -.35), L=(.27, .08, .06), F=(.85, 0, .5))),
    (.34, dict(p=(.045, -.11, -.02), pr=(4, 20, -2), s=(12, 32, 6), look=(2, 0), R=(.18, -.1, .1), W=(.62, -.35, -.72), E=(-.3, .6, -.7), L=(.24, .22, .14), F=(.8, 0, .6))),
    (.43, dict(R=(.16, .0, .24), W=(.93, -.1, .1), fl=(.13, .36, 6), step=.19)),
    (.49, dict(p=(.0, -.095, .11), pr=(3, -18, 0), s=(4, -6, -2), R=(-.02, .14, .36), W=(.1, .06, .99), L=(.28, .0, .02), F=(.92, 0, .3), tag='hit')),
    (.60, dict(pr=(0, -36, 0), s=(-4, -28, -6), R=(-.28, .3, .16), W=(-.72, .62, .05), L=(.26, -.02, -.04), F=(.96, 0, .15))),
    (.74, dict(p=(-.01, -.09, .11), R=(-.27, .34, .06), W=(-.66, .68, -.25), L=(.24, .0, .06), F=(.8, 0, .6))),
    home=1.1)
# straight in behind the shield: the longest reach of the sword
move('lunge', 'guard', 1.2,
    (.12, dict(p=(-.02, -.08, -.05))),
    (.32, dict(p=(-.035, -.12, -.1), pr=(2, -60, 0), s=(6, -20, 0), look=(2, 0), R=(-.24, .02, -.2), W=(.12, .06, .99), E=(1, 0, 0), L=(.12, .12, .34), F=(.05, 0, 1))),
    (.385, dict(R=(-.24, .03, -.18), W=(.12, .05, .99))),
    (.45, dict(fl=(.11, .5, 2), step=.21)),
    (.485, dict(p=(-.002, -.17, .14), pr=(7, -28, 0), s=(12, 2, 0), R=(-.2, .08, .12), W=(.24, .0, .97), E=(1, .15, 0), L=(.23, .09, .1), F=(.8, 0, .45), tag='hit')),
    (.555, dict(p=(.0, -.2, .2), pr=(9, -16, 0), s=(14, 9, 0), R=(-.18, .09, .21), W=(.2, -.02, .98), E=(1, .2, 0), L=(.27, .08, .04), F=(.9, 0, .3))),
    (.66, dict(p=(.0, -.205, .205), R=(-.18, .08, .22), W=(.2, -.03, .98), E=(.6, -.8, 0))),
    (.80, dict(p=(.0, -.16, .15), pr=(5, -18, 0), R=(-.2, .03, .15), W=(.02, .16, .98), E=(1, 0, 0), L=(.18, .1, .22), F=(.5, 0, .9))),
    home=1.08, blade=False)
# the finisher: both the sword and the man come down from as high as he reaches
move('sunder', 'guard', 1.55,
    (.18, dict(p=(-.02, -.13, -.05), pr=(6, -34, 0), s=(16, -10, 0), look=(4, 0), R=(-.25, .02, .12), W=(-.2, -.1, .95), L=(.1, .1, .3), F=(.1, 0, 1))),
    (.46, dict(p=(-.02, .03, .0), pr=(-8, -40, 0), s=(-16, -16, -4), look=(-2, 0), R=(-.18, .54, -.12), W=(-.1, .3, -.95), L=(.16, .32, .24), F=(.2, .3, .9))),
    (.62, dict(p=(-.01, .02, .12), R=(-.16, .51, .2), W=(.0, .99, -.05), fl=(.13, .46, 6), step=.26)),
    (.69, dict(p=(.0, -.17, .2), pr=(12, -6, 0), s=(26, 8, 2), look=(6, 0), R=(-.01, .08, .38), W=(.02, .0, 1), L=(.26, .14, .02), F=(.9, .1, .3), tag='hit')),
    (.80, dict(p=(.0, -.235, .21), pr=(15, 2, 0), s=(36, 12, 2), look=(12, 0), R=(.04, -.17, .3), W=(.16, -.62, .77), L=(.3, .1, -.08), F=(.95, .1, .1))),
    (1.02, dict(p=(.0, -.225, .2), R=(.05, -.18, .27), W=(.2, -.66, .7), L=(.28, .1, -.02))),
    home=1.42, jolt=1.5)
# all the way round at the height of the ribs: every enemy in front pays
move('sweep', 'guard', 1.45,
    (.14, dict(p=(-.03, -.09, -.04))),
    (.34, dict(p=(-.05, -.15, -.05), pr=(2, -66, 0), s=(10, -36, 0), look=(2, 0), R=(-.25, .1, -.24), W=(-.62, .1, -.78), E=(.8, 0, -.6), L=(.02, .16, .34), F=(-.1, 0, 1))),
    (.45, dict(R=(-.32, .1, .08), W=(-.98, .02, .2), E=(.2, 0, 1), fl=(.17, .36, 14), step=.22)),
    (.52, dict(p=(.01, -.16, .1), pr=(5, -8, 0), s=(12, 10, 0), R=(-.03, .14, .38), W=(-.12, .0, .99), E=(1, 0, .1), L=(.27, .04, .04), F=(.9, 0, .3), tag='hit')),
    (.61, dict(pr=(5, 24, 0), s=(12, 36, 0), R=(.27, .16, .24), W=(.95, .08, .3), E=(.2, 0, -1), L=(.27, .0, -.16), F=(.9, 0, -.3))),
    (.72, dict(p=(.03, -.15, .08), pr=(4, 30, 0), s=(8, 40, 0), look=(2, 10), R=(.25, .24, .12), W=(.72, .5, -.46), E=(-.75, 0, -.6), L=(.26, -.06, -.1))),
    (.90, dict(p=(.02, -.12, .06), pr=(3, 10, 0), s=(6, 16, 0), look=(2, 2), R=(.08, .38, .14), W=(.25, .92, -.3), E=(-.6, 0, -.8), L=(.24, -.02, .06), F=(.8, 0, .4))),
    home=1.3, back=False)
# the shield as a ram: from the back heel, through the shoulder, into the face
move('bash', 'guard', 1.1,
    (.12, dict(p=(.0, -.08, -.05))),
    (.27, dict(p=(.01, -.125, -.09), pr=(4, 2, 0), s=(12, 26, 2), look=(3, 0), L=(.14, .1, .06), F=(.5, 0, .85), A=(.05, 1, .1), R=(-.22, -.08, .1), W=(-.3, .3, .9))),
    (.41, dict(fl=(.09, .44, 0), step=.2)),
    (.44, dict(p=(.01, -.125, .14), pr=(9, -28, 0), s=(14, -22, 0), L=(.02, .22, .38), F=(.0, .05, 1), A=(0, 1, -.05), R=(-.26, -.06, -.12), W=(-.4, .5, .75), tag='hit')),
    (.53, dict(p=(.01, -.12, .22), pr=(9, -42, 0), s=(14, -38, 0), L=(.0, .25, .4), F=(-.05, .1, 1))),
    (.66, dict(p=(.0, -.1, .15), L=(.03, .18, .34), F=(.0, 0, 1))),
    home=.98, blade=False)


# ---------------------------------------------------------------- two-handed axe
move('cleave', 'axe', 1.5,
    (.17, dict(p=(-.03, -.12, -.06), pr=(5, -38, 0), s=(17, -14, 0), look=(3, 0), R=(-.24, -.06, .1), W=(-.78, -.3, .2))),
    (.40, dict(p=(-.02, -.005, -.05), pr=(-7, -38, 0), s=(-14, -16, -4), look=(-2, 0), R=(-.12, .46, -.08), W=(-.12, .4, -.9), go=-.19)),
    (.55, dict(p=(-.01, -.05, .1), R=(-.06, .42, .32), W=(-.05, .95, .3), fl=(.15, .54, 8), step=.27)),
    (.62, dict(p=(.0, -.2, .25), pr=(10, -8, 0), s=(15, 6, 0), look=(4, 0), R=(-.07, .06, .48), W=(.12, .02, .99), tag='hit')),  # the end of the haft goes by the right side, not into the belly
    (.72, dict(p=(.0, -.285, .27), pr=(12, -4, 0), s=(24, 8, 0), look=(10, 0), R=(-.08, -.14, .42), W=(.17, -.45, .87))),
    (.92, dict(p=(.0, -.275, .26), R=(-.08, -.13, .41), W=(.17, -.41, .89))),
    home=1.37, jolt=1.4)
move('hew', 'axe', 1.4,
    (.15, dict(p=(-.03, -.09, -.03))),
    (.36, dict(p=(-.055, -.12, -.07), pr=(0, -66, 2), s=(4, -36, -4), look=(1, 0), R=(-.31, .14, -.12), W=(-.68, .3, -.66), go=-.19)),
    (.47, dict(R=(-.33, .13, .22), W=(-.86, .2, -.46), fl=(.17, .44, 12), step=.22)),
    (.54, dict(p=(.0, -.155, .17), pr=(6, -10, 0), s=(13, 10, 2), R=(-.13, .08, .45), W=(.06, .02, .99), tag='hit')),
    (.64, dict(pr=(7, 18, 0), s=(17, 34, 4), R=(.1, .0, .42), W=(.85, -.22, .48), look=(4, 4))),
    (.80, dict(p=(.03, -.155, .15), pr=(6, 24, 0), s=(15, 38, 4), R=(.24, .02, .24), W=(.93, .1, -.3))),
    home=1.27, jolt=1.3)
# all the way round on the two feet, axe at arm's length: whoever stands near pays
_a = S['axe']
def about(foot, th, r=1.12):
    x, z, y = _a[foot][0], _a[foot][1], _a[foot][4]; c, s_ = math.cos(math.radians(th)), math.sin(math.radians(th)); return (r * (x * c + z * s_), r * (z * c - x * s_), y + th)
move('whirl', 'axe', 1.75,
    (.15, dict(p=(-.02, -.09, -.02))),
    (.36, dict(p=(-.04, -.15, -.04), pr=(2, -78, 0), s=(8, -36, 0), look=(2, -14), r=(-.17, .1, .26), w=(-.86, .1, .3), ws=(.3, 0, 1), go=-.19)),
    (.52, dict(fl=about('fl', 70), step=.2)),
    (.57, dict(p=(.0, -.19, .06), pr=(6, -4, -3), s=(12, 8, -4), look=(4, 12), r=(-.06, .14, .33), w=(-.72, .3, .62), ws=(1, 0, .3), tag='hit')),
    (.74, dict(fr=about('fr', 200), step=.24)),
    (.80, dict(p=(.02, -.07, -.02), pr=(-2, 180, 4), s=(2, 20, 5), look=(0, 225), r=(-.03, .1, .34), w=(-.2, .0, .98), ws=(1, 0, .2))),
    (.98, dict(fl=about('fl', 330), step=.22)),
    (1.02, dict(p=(.0, -.2, .08), pr=(7, 322, -3), s=(14, 30, -4), look=(4, 362), r=(-.02, .12, .33), w=(-.3, .3, .9), ws=(1, 0, .2), tag='hit')),
    (1.16, dict(p=(.02, -.17, .05), pr=(5, 354, 0), s=(13, 42, 0), look=(4, 365), r=(.08, .08, .3), w=(.62, .14, .77), fr=about('fr', 360, 1), step=.22)),
    (1.34, dict(p=(.0, -.12, .02), pr=(3, 344, 0), s=(10, 16, 0), look=(2, 362), r=(-.1, .04, .29), w=(-.12, .86, .5))),
    home=1.58, end=P(_a, pr=(1, 338, 0), look=(1, 360), FR=about('fr', 360, 1) + (0,), FL=about('fl', 360, 1) + (0,)), hits=[.57, 1.02], back=False)
# the headsman: a slow gather, a leap, and the whole body behind the iron
move('execute', 'axe', 2.05,
    (.20, dict(p=(.0, -.16, .03), pr=(8, -12, 0), s=(26, 14, 0), look=(8, 0), R=(-.06, -.16, .32), W=(-.1, -.72, .7), go=-.2)),
    (.42, dict(p=(-.05, -.09, -.08), pr=(2, -62, 0), s=(4, -34, -4), look=(2, 0), R=(-.32, -.02, -.1), W=(-.5, -.35, -.8))),
    (.62, dict(p=(-.02, .025, -.02), pr=(-9, -44, 0), s=(-20, -18, -6), look=(-3, 0), R=(-.13, .47, -.1), W=(-.1, .5, -.86))),
    (.74, dict(p=(-.02, .03, .02), R=(-.12, .48, -.05), W=(-.1, .62, -.8))),
    (.87, dict(p=(-.01, -.03, .14), R=(-.05, .43, .32), W=(-.03, .95, .3), fl=(.17, .56, 8), step=.29)),
    (.93, dict(p=(.0, -.22, .27), pr=(12, -4, 0), s=(24, 4, 0), look=(7, 0), R=(.0, .02, .5), W=(.01, -.08, .99), tag='hit')),
    (1.02, dict(p=(.0, -.36, .27), pr=(15, -2, 0), s=(34, 4, 0), look=(15, 0), R=(.01, -.17, .42), W=(.02, -.4, .92), fr=(-.17, -.14, -20, 48), step=.14)),
    (1.30, dict(p=(.0, -.35, .26), R=(.01, -.16, .41), W=(.02, -.38, .92))),
    (1.42, dict(p=(-.01, -.31, .2), s=(38, -2, 0), R=(-.02, -.2, .36), W=(.05, -.3, .95))),
    (1.54, dict(p=(-.02, -.17, .06), pr=(2, -26, 0), s=(8, -16, -3), look=(3, 0), R=(-.12, .06, .22), W=(-.25, .55, .8), fr=(-.19, -.13, -38, 0), step=.16)),
    home=1.9, jolt=1.8, back=False)
# three that no hero has (foe-moves.ts): each of the great ones ends a fight in its own way
# the king: the blade goes up in one hand, like a sentence being read, comes down level beside the crown to choose, and goes in to the guard
move('doom', 'axe', 2.15,
    (.24, dict(p=(-.02, -.1, -.03), pr=(2, -30, 0), s=(8, -14, 0), look=(2, 0), R=(-.28, -.1, .1), W=(-.3, -.5, .8), g=0, L=(.14, .02, .3), A=(-.4, .5, .77))),
    (.52, dict(p=(-.015, .01, -.02), pr=(-4, -34, 0), s=(-12, -14, -4), look=(-8, 0), R=(-.22, .5, .0), W=(-.06, 1, .0), L=(.16, .0, .3), A=(-.3, .7, .6), wind=10)),
    (.64, dict(p=(-.015, .012, -.025), R=(-.22, .51, -.01), W=(-.06, 1, -.02))),
    (.80, dict(p=(-.03, -.12, -.1), pr=(2, -60, 0), s=(2, -34, -4), look=(0, 0), R=(-.26, .3, -.12), W=(.2, -.04, .98), E=(1, 0, 0), L=(.1, .2, .42), A=(-.2, .5, .84), wind=6)),
    (.89, dict(p=(-.03, -.12, -.08), R=(-.27, .3, -.13), W=(.2, -.05, .98), fl=(.15, .56, 8), step=.27)),
    (1.01, dict(p=(.0, -.2, .27), pr=(8, -14, 0), s=(18, 24, 2), look=(3, 0), R=(-.1, .16, .5), W=(.04, -.06, 1), L=(.32, .1, -.16), A=(.4, .8, -.3), wind=0, tag='hit')),
    (1.12, dict(p=(.0, -.22, .3), pr=(9, -8, 0), s=(22, 30, 2), R=(-.07, .13, .5), W=(.03, -.08, 1))),
    (1.34, dict(p=(.0, -.215, .29), look=(-3, 0), R=(-.08, .14, .48), W=(.03, -.06, 1))),
    (1.50, dict(p=(-.01, -.15, .12), pr=(3, -40, 0), s=(6, -20, 0), look=(0, 0), R=(-.32, .04, .12), W=(.1, -.1, .99), L=(.2, .1, .2))),
    (1.68, dict(p=(-.01, -.12, .06), R=(-.34, .1, .2), W=(-.5, .6, .6), g=.4)),
    home=2.0, jolt=1.1, back=False)
# the fallen paladin: a step across, his back to his enemy for an instant, and the edge comes out of the turn at the height of the heart
move('eclipse', 'axe', 1.95,
    (.20, dict(p=(.0, -.12, .02), pr=(3, 14, 0), s=(10, 26, 0), look=(2, 0), r=(.06, .07, .29), w=(.62, .34, .7), ws=(1, 0, .2), go=-.18)),
    (.36, dict(fl=about('fl', -75), step=.2)),
    (.46, dict(p=(.02, -.16, .05), pr=(4, -96, 3), s=(12, -8, 2), look=(0, -70), r=(.06, .06, .3), w=(.84, .1, .53))),
    (.60, dict(fr=about('fr', -190), step=.24)),
    (.70, dict(p=(.0, -.1, .02), pr=(2, -236, 2), s=(8, -20, 3), look=(0, -300), r=(.08, .08, .3), w=(.9, .06, .42))),
    (.84, dict(fl=about('fl', -352, 1.25), step=.24)),
    (.90, dict(p=(.0, -.17, .1), pr=(6, -352, -3), s=(13, -8, 0), look=(2, -360), r=(-.03, .1, .37), w=(.56, .22, .8), ws=(1, 0, .1), tag='hit')),
    (1.02, dict(p=(-.01, -.19, .11), pr=(7, -384, 0), s=(15, -30, -2), look=(3, -362), r=(-.22, .08, .3), w=(-.72, .1, .69), fr=about('fr', -360, 1.05), step=.2)),
    (1.26, dict(p=(-.01, -.17, .1), pr=(6, -388, 0), s=(12, -34, -2), look=(0, -360), r=(-.24, .11, .25), w=(-.82, .3, .48))),
    (1.52, dict(r=(-.14, .07, .26), w=(-.62, .68, .38), pr=(3, -384, 0), s=(9, -8, 0))),
    home=1.82, end=P(_a, pr=(1, -382, 0), look=(1, -360), FR=about('fr', -360, 1) + (0,), FL=about('fl', -360, 1) + (0,)), hits=[.90], back=False, jolt=1.2)
# iron too heavy to lift: it is swung like a mill, down past the knee, back, up over the head and into the ground, and the whole body follows it
move('quake', 'axe', 2.1,
    (.22, dict(p=(-.02, -.12, .04), pr=(6, -16, 0), s=(24, 4, 0), look=(4, 0), R=(-.14, -.1, .38), W=(-.15, -.35, .92), go=-.18)),
    (.48, dict(p=(-.05, -.15, -.08), pr=(4, -64, 0), s=(12, -34, -4), look=(2, 0), R=(-.34, -.1, -.1), W=(-.35, -.5, -.79))),
    (.66, dict(p=(-.03, -.03, -.06), pr=(-4, -54, 0), s=(-8, -28, -8), R=(-.26, .3, -.18), W=(-.3, .5, -.81), wind=8)),
    (.80, dict(p=(-.01, .03, .03), pr=(-8, -26, 0), s=(-18, -10, -3), look=(-3, 0), R=(-.1, .5, .02), W=(-.06, .9, -.42), wind=10)),
    (.90, dict(R=(-.04, .42, .34), W=(-.03, .92, .38), fl=(.18, .58, 10), step=.27)),
    (.96, dict(p=(.0, -.2, .26), pr=(13, -4, 0), s=(28, 6, 0), look=(6, 0), R=(-.01, .05, .5), W=(.02, .0, 1), wind=0, tag='hit')),
    (1.06, dict(p=(.0, -.27, .29), pr=(17, -2, 0), s=(44, 6, 0), look=(12, 0), R=(.0, -.22, .42), W=(.03, -.6, .8))),
    (1.40, dict(p=(.0, -.26, .28), s=(42, 6, 0), look=(-6, 0), R=(.0, -.21, .41), W=(.03, -.56, .82))),
    (1.60, dict(p=(-.01, -.15, .12), pr=(6, -14, 0), s=(20, -6, 0), look=(0, 0), R=(-.1, -.06, .34), W=(-.2, .1, .97))),
    home=1.96, jolt=2, back=False)
# what the crypts are dug with: the iron left behind on the floor, and torn out of it from below, up through whoever stands there
move('uproot', 'axe', 2.05,
    (.26, dict(p=(-.03, -.12, -.03), pr=(4, -40, 0), s=(20, -20, 0), look=(3, 0), R=(-.24, -.12, .16), W=(-.55, -.62, .3), go=-.18)),
    (.56, dict(p=(-.06, -.24, -.12), pr=(6, -84, 2), s=(22, -44, -6), look=(3, 0), R=(-.3, -.16, -.16), W=(-.5, -.5, -.7), wind=6)),
    (.74, dict(p=(-.06, -.255, -.125), pr=(6, -88, 2), s=(24, -46, -6), R=(-.3, -.17, -.18), W=(-.48, -.52, -.7))),
    (.86, dict(p=(-.02, -.22, .06), pr=(7, -46, 0), s=(20, -16, -2), R=(-.26, -.18, .2), W=(-.4, -.8, .45), fl=(.17, .5, 14), step=.25)),
    (.93, dict(p=(.0, -.15, .19), pr=(3, -14, 0), s=(8, 10, 2), look=(0, 0), R=(-.1, .0, .46), W=(-.04, -.05, 1), wind=0, tag='hit')),
    (1.03, dict(p=(.02, -.06, .21), pr=(-4, 14, 0), s=(-10, 30, 6), look=(-6, 0), R=(.08, .34, .4), W=(.3, .78, .55))),
    (1.14, dict(p=(.03, -.02, .19), pr=(-7, 30, 0), s=(-18, 40, 8), look=(-8, 0), R=(.16, .48, .2), W=(.45, .85, -.26))),
    (1.36, dict(p=(.03, -.03, .18), pr=(-6, 30, 0), s=(-16, 38, 8), R=(.16, .47, .18), W=(.45, .83, -.32))),
    (1.62, dict(p=(.0, -.08, .06), pr=(1, -2, 0), s=(4, 6, 0), look=(0, 0), R=(-.04, .14, .3), W=(-.02, .92, .4))),
    home=1.9, jolt=1.5, back=False)
# ---------------------------------------------------------------- stand fast, roar, charge
move('brace', 'guard', 1.35,
    (.14, dict(p=(.0, -.02, .0), s=(-4, -4, 0), L=(.08, .3, .28), R=(-.24, .12, .08))),
    (.24, dict(fr=(-.2, -.24, -48), step=.12)),
    (.34, dict(fl=(.14, .3, 0), step=.16)),
    (.37, dict(p=(.0, -.205, .045), pr=(6, -34, 0), s=(17, -10, 0), look=(1, 0), L=(.02, .15, .37), F=(0, .12, 1), A=(0, 1, -.12), R=(-.24, .06, .02), W=(-.15, .75, .65), tag='hit')),
    (.47, dict(p=(.0, -.24, .035), s=(21, -12, 0))),
    (.95, dict(p=(.0, -.225, .04), s=(18, -11, 0))),
    home=1.24, blade=False, jolt=0)
move('taunt', 'guard', 1.7,
    (.19, dict(p=(.0, -.05, -.01), pr=(-1, -34, 0), s=(-5, -10, 0), look=(-3, 0), R=(-.35, .13, .22), W=(-.42, .82, .38), E=(0, -.5, 1), L=(.12, .08, .2), F=(-.05, 0, 1))),
    (.29, dict(p=(.0, -.08, .015), s=(7, -4, 0), look=(2, 0), R=(-.18, .07, .26), W=(.05, .9, .42), L=(.08, .1, .235), tag='hit')),
    (.42, dict(p=(.0, -.05, -.01), s=(-5, -10, 0), R=(-.36, .15, .22), W=(-.48, .8, .36), L=(.12, .07, .19))),
    (.52, dict(p=(.0, -.09, .02), s=(9, -4, 0), look=(3, 0), R=(-.18, .07, .26), W=(.05, .9, .42), L=(.08, .1, .235), tag='hit')),
    (.70, dict(p=(.0, -.11, .0), s=(14, 0, 0), look=(10, 0), R=(-.24, .04, .26), W=(-.2, .7, .7), E=(1, 0, 0), L=(.2, .04, .24))),
    (.92, dict(p=(.0, -.03, .05), pr=(-4, -14, 0), s=(-20, 0, 0), look=(-14, 0), R=(-.38, .3, .08), W=(-.6, .75, .25), L=(.4, .02, .0), F=(.95, -.1, .3), fl=(.16, .26, 8), step=.2)),
    (1.24, dict(p=(.0, -.035, .05), s=(-22, 2, 1), look=(-15, 4), R=(-.38, .33, .05), W=(-.65, .75, .1))),
    home=1.56, blade=False, jolt=0)
move('last_stand', 'guard', 2.0,
    (.36, dict(p=(.0, -.28, -.02), pr=(6, -22, 0), s=(34, 0, 0), look=(28, 0), R=(-.24, -.08, .2), W=(-.05, -.7, .7), E=(1, 0, 0), L=(.15, -.02, .26))),
    (.54, dict(R=(-.3, .2, .16), W=(-.5, .8, .1))),
    (.72, dict(p=(.0, .01, .0), pr=(-6, -14, 0), s=(-22, 0, 0), look=(-24, 0), R=(-.16, .54, .02), W=(-.05, 1, .0), L=(.36, .14, .08), F=(.9, .1, .4), wind=10)),
    (.90, dict(p=(.0, .012, .0), s=(-24, 0, 0), R=(-.16, .55, .01))),
    (1.02, dict(fl=(.14, .34, 4), step=.2)),
    (1.05, dict(p=(.0, -.15, .08), pr=(6, -18, 0), s=(16, 4, 0), look=(3, 0), R=(-.27, .08, .36), W=(.02, .0, 1), L=(.2, .1, .3), F=(.3, 0, 1), wind=0, tag='hit')),
    (1.15, dict(p=(.0, -.225, .11), pr=(8, -14, 0), s=(28, 8, 0), R=(-.3, -.12, .26), W=(-.1, -.5, .86), L=(.19, .17, .3), F=(.3, 0, 1))),
    (1.5, dict(p=(.0, -.205, .1), s=(24, 6, 0), R=(-.3, -.1, .25), W=(-.1, -.42, .9))),
    home=1.88, jolt=1.2, back=False)
for nm, st in (('ram', 'guard'), ('ram_axe', 'axe')):
    a = S[st]; shield = st == 'guard'
    move(nm, st, 1.4,
        (.20, dict(p=(-.01, -.17, -.1), pr=(10, -36, 0), s=(26 if shield else 14, -10, 0), look=(5 if shield else -4, 0), **(dict(L=(.06, .12, .34), F=(.1, 0, 1), R=(-.24, -.06, -.06), W=(-.3, .3, .9)) if shield else dict(g=0, L=(-.1, .12, .15), A=(-.95, .3, .1), F=(0, 0, 1), R=(-.33, -.08, -.1), W=(-.4, -.2, -.9))))),
        *(((.38, dict(fr=(-.12, .3, -24), step=.2)),) if shield else ()),  # the dwarf drives off the foot he leaves behind
        (.42, dict(p=(.0, -.17, .13), pr=(14, -58, 0), s=(24 if shield else 12, -14, 0))),
        (.53, dict(fl=(.12, .66, -6), step=.18)),
        (.53, dict(p=(.02, -.175, .37), pr=(14, -62, -4), s=(18, -22, 0), look=(2 if shield else -4, 0), **(dict(L=(.04, .2, .37), F=(.05, .1, 1)) if shield else dict(L=(-.15, .13, .1), A=(-.95, .3, .1), R=(-.34, -.04, -.14), W=(-.45, -.1, -.89))), tag='hit')),
        (.62, dict(p=(.02, -.2, .5), pr=(15, -64, -4), s=(28, -20, 0))),
        (.71, dict(p=(.01, -.18, .44), s=(12, -16, 0), look=(-2, 0))),
        (.84, dict(p=(.0, -.15, .34), pr=(8, -48, 0), s=(16, -8, 0), **(dict(L=(.06, .22, .32)) if shield else {}))),
        (.96, dict(fl=(.13, .4, 0), step=.17)),
        (1.02, dict(p=(.0, -.1, .14), **(dict(L=(.08, .18, .3)) if shield else dict(R=(-.3, .02, .16), W=(-.6, .6, .5))))), *(() if shield else ((1.16, dict(g=1)),)),
        (1.14, dict(fr=a['FR'][:3], step=.24)),
        home=1.29, blade=False, jolt=1.6)
move('taunt_axe', 'axe', 1.8,
    (.22, dict(p=(.0, -.05, -.02), g=0, pr=(-2, -6, 0), s=(-9, 14, 0), look=(-4, 0), R=(-.32, .12, .14), W=(-.4, .85, .25), L=(.34, .24, .26), A=(-.8, .5, .3), F=(0, 0, 1))),
    (.32, dict(p=(.0, -.1, .02), s=(10, -4, 0), look=(4, 0), L=(.03, .13, .15), tag='hit')),
    (.46, dict(p=(.0, -.05, -.02), s=(-9, 14, 0), look=(-4, 0), L=(.34, .24, .26))),
    (.56, dict(p=(.0, -.11, .02), s=(12, -4, 0), look=(5, 0), L=(.03, .13, .15), tag='hit')),
    (.76, dict(p=(.0, -.17, .0), s=(22, 0, 0), look=(16, 0), R=(-.24, -.04, .24), W=(-.4, .6, .7), L=(.22, .0, .22), A=(.2, .4, .9))),
    (1.0, dict(p=(.0, -.03, .06), pr=(-6, -12, 0), s=(-25, 0, 0), look=(-20, 0), R=(-.34, .4, .06), W=(-.55, .8, .2), L=(.4, .3, .06), A=(.6, .7, .3), fl=(.18, .3, 12), step=.22)),
    (1.34, dict(p=(.0, -.035, .06), s=(-27, 2, 2), look=(-21, 6), R=(-.34, .42, .03), L=(.4, .32, .03))),
    (1.56, dict(g=1)),
    home=1.7, blade=False, jolt=0, bare=True)
# ---------------------------------------------------------------- daggers and hatchet
# off the back foot and under the guard; the blade turns in the wound before it comes out
move('stab', 'dagger', 1.1,
    (.11, dict(p=(-.02, -.14, -.04))),
    (.27, dict(p=(-.03, -.185, -.1), pr=(4, -62, 0), s=(18, -20, 0), look=(3, 0), R=(-.22, -.02, -.2), W=(.1, .05, 1), E=(0, 1, 0), L=(.03, .16, .32), A=(-.6, .6, .5))),
    (.345, dict(R=(-.22, -.01, -.18))),
    (.41, dict(fl=(.11, .6, 2), step=.21)),
    (.42, dict(p=(.0, -.2, .23), pr=(7, -28, 0), s=(18, 2, 0), R=(-.15, .09, .24), W=(.04, .06, 1), E=(.1, 1, 0), L=(.22, .06, .1), A=(.1, .4, .9), tag='hit')),
    (.48, dict(p=(.0, -.225, .34), pr=(10, -6, 0), s=(22, 20, 0), R=(-.01, .17, .42), W=(.02, .06, 1), E=(.2, 1, 0), L=(.27, .02, -.06), A=(.3, .2, .9))),
    (.58, dict(R=(.02, .18, .42), W=(.24, .1, .97), E=(1, .3, 0))),
    (.72, dict(p=(.0, -.17, .17), R=(-.18, .04, .19), W=(.1, .3, .95), E=(0, 1, 0), L=(.14, .12, .2), A=(-.2, .5, .8))),
    home=1.0, blade=False)
move('flurry', 'dagger', 1.45,
    (.16, dict(p=(-.02, -.14, -.06), pr=(3, -56, 0), s=(12, -22, 0), look=(2, 0), R=(-.24, .28, -.14), W=(-.4, .6, -.65), L=(.05, .14, .32), A=(-.6, .6, .5))),
    (.29, dict(fl=(.12, .5, 4), step=.19)),
    (.30, dict(p=(.0, -.17, .22), pr=(7, -6, 0), s=(16, 12, 0), R=(-.03, .18, .4), W=(.0, .06, 1), L=(.25, .06, -.04), A=(.2, .1, 1), tag='hit')),
    (.39, dict(p=(.01, -.17, .24), pr=(6, 8, 0), s=(17, 26, 0), R=(.18, .0, .22), W=(.86, -.4, .3))),
    (.50, dict(p=(.02, -.175, .27), pr=(7, -36, 0), s=(16, -28, 0), L=(.02, .18, .42), A=(-.02, .04, 1), F=(.8, .4, 0), R=(-.24, .06, .04), W=(.1, .35, .93), tag='hit')),
    (.64, dict(p=(.0, -.05, .17), pr=(-3, -18, 0), s=(-9, -4, 0), look=(-2, 0), R=(-.2, .42, .04), W=(-.35, .75, -.55), L=(.2, .43, .04), A=(.35, .75, -.55), fl=(.12, .58, 2), step=.17)),
    (.76, dict(p=(.0, -.22, .31), pr=(10, -12, 0), s=(26, 0, 0), look=(5, 0), R=(-.04, .12, .4), W=(.12, -.2, .97), L=(.03, .08, .39), A=(-.12, -.2, .97), tag='hit')),
    (.85, dict(p=(.0, -.24, .31), s=(32, 0, 0), R=(.12, -.1, .28), W=(.75, -.6, .3), L=(-.12, -.14, .26), A=(-.75, -.6, .3))),
    (.99, dict(p=(.0, -.21, .27), R=(.1, -.1, .27), W=(.7, -.6, .4), L=(-.11, -.13, .25), A=(-.7, -.6, .4))),
    home=1.33, hits=[.30, .50, .76], back=False)
# out of a crouch, off the floor, both points down from above
move('shadow_stab', 'dagger', 1.5,
    (.24, dict(p=(-.01, -.27, -.05), pr=(8, -20, 0), s=(34, -2, 0), look=(4, 0), R=(-.2, .0, .06), W=(-.2, .0, 1), L=(.2, .0, .06), A=(.2, .0, 1))),
    (.45, dict(p=(.0, .03, .1), pr=(-8, -16, 0), s=(-20, -4, 0), look=(2, 0), R=(-.17, .48, .0), W=(-.12, .3, -.95), L=(.17, .48, .0), A=(.12, .3, -.95), F=(1, 0, 0), wind=12)),
    (.56, dict(fl=(.12, .6, 4), step=.28)),
    (.60, dict(p=(.0, -.16, .32), pr=(10, -10, 0), s=(22, 0, 0), look=(8, 0), R=(-.06, .22, .4), W=(.06, -.3, .95), E=(1, 0, 0), L=(.07, .22, .4), A=(-.06, -.3, .95), wind=0, tag='hit')),
    (.69, dict(p=(.0, -.24, .35), pr=(13, -8, 0), s=(32, 0, 0), look=(14, 0), R=(-.05, .1, .39), W=(.06, -.5, .86), L=(.06, .1, .39), A=(-.06, -.5, .86))),
    (.88, dict(p=(.0, -.235, .34), R=(-.05, .09, .38), L=(.06, .09, .38))),
    (1.02, dict(p=(.0, -.17, .19), pr=(4, -16, 0), s=(20, 0, 0), R=(-.28, .06, .12), W=(-.5, .2, .85), L=(.29, .08, .1), A=(.5, .2, .85))),
    (1.2, dict(p=(.0, -.13, .06), fl=(.12, .16, 4), step=.27)),
    home=1.37, blade=False, jolt=1.2)
# a dagger is flicked from under the off arm, off a step of the other foot
move('throw', 'dagger', 1.2,
    (.14, dict(p=(.02, -.11, -.05), pr=(3, 4, 0), s=(12, 12, 0))),
    (.35, dict(p=(.05, -.15, -.12), pr=(2, 44, 0), s=(6, 44, 6), look=(1, 0), R=(.2, .16, .1), W=(.72, .2, -.66), E=(0, 1, 0), L=(.3, .02, -.12), A=(.6, .3, .7))),
    (.45, dict(p=(.02, -.12, .1), pr=(3, 18, 0), s=(10, 30, 2), fr=(-.13, .42, -16), step=.22)),
    (.50, dict(p=(.0, -.13, .27), pr=(8, -20, 0), s=(20, -12, -2), look=(1, 0), R=(-.09, .22, .47), W=(.1, .06, .99), E=(0, 1, 0), L=(.27, -.06, -.12), A=(.75, .1, .6), tag='hit')),
    (.60, dict(p=(.0, -.15, .32), pr=(9, -46, 0), s=(26, -38, -5), R=(-.36, .08, .24), W=(-.84, -.1, .54), L=(.24, -.08, -.06), A=(.85, .1, .5))),
    (.76, dict(p=(.0, -.13, .29), s=(20, -34, -3), R=(-.36, .05, .17), W=(-.86, .1, .5), L=(.25, .0, .06), A=(.6, .4, .7))),
    (.96, dict(fr=(-.17, -.17, -36), step=.26)),
    home=1.09, blade=False, jolt=.3)
# a hatchet goes straight over the top, and the back leg walks through after it
# two steps' worth of run in one: up on the front foot, the hatchet far behind the head, and the whole body down after it
move('split', 'hatchet', 1.5,
    (.16, dict(p=(-.02, -.14, -.05), pr=(4, -36, 0), s=(18, -14, 0), look=(4, 0), R=(-.26, -.1, .02), W=(-.4, -.2, .85), L=(.1, .12, .26))),
    (.40, dict(p=(-.02, .03, .02), pr=(-10, -48, 0), s=(-22, -30, -8), look=(-2, 0), R=(-.17, .5, -.14), W=(-.1, .1, -.99), L=(.06, .3, .32), A=(-.1, 1, .1))),
    (.56, dict(p=(-.01, .02, .12), R=(-.12, .52, .1), W=(-.1, .9, -.4), fl=(.12, .52, 4), step=.27)),
    (.64, dict(p=(.0, -.17, .21), pr=(11, 0, 0), s=(22, 18, 4), look=(5, 0), R=(-.02, .07, .48), W=(.02, .1, 1), L=(.27, .06, -.06), tag='hit')),
    (.74, dict(p=(.0, -.26, .25), pr=(15, 8, 0), s=(38, 26, 4), look=(12, 0), R=(.06, -.14, .4), W=(.2, -.5, .84))),
    (.98, dict(p=(.0, -.25, .24), R=(.06, -.13, .39), W=(.2, -.44, .88), L=(.24, .02, .04))),
    home=1.36, jolt=1.3)
move('throw_hatchet', 'hatchet', 1.35,
    (.15, dict(p=(-.02, -.09, -.05), R=(-.1, .08, .34), W=(.0, .5, .86))),
    (.38, dict(p=(-.02, -.05, -.09), pr=(-7, -40, 0), s=(-18, -14, -3), look=(-1, 0), R=(-.15, .44, -.2), W=(-.03, .1, -1), L=(.06, .26, .39), A=(0, .5, .85))),
    (.50, dict(R=(-.14, .52, .06), W=(-.02, .85, -.5), fl=(.11, .36, 4), step=.2)),
    (.56, dict(p=(.0, -.07, .16), pr=(6, -2, 0), s=(12, 14, 3), look=(1, 0), R=(-.08, .36, .42), W=(.0, .75, .66), L=(.24, .02, .0), tag='hit')),
    (.66, dict(p=(.0, -.1, .23), pr=(10, 20, 0), s=(30, 24, 4), R=(.06, .02, .36), W=(.12, -.55, .82))),
    (.76, dict(p=(-.01, -.09, .27), pr=(8, 34, 0), fr=(-.08, .5, 12), step=.24)),
    (.90, dict(p=(-.01, -.1, .28), s=(24, 16, 2), R=(.02, -.1, .3), W=(.12, -.4, .9), L=(.22, .02, .06))),
    (1.10, dict(fr=(-.17, -.15, -40), step=.26)),
    home=1.22, blade=False, jolt=.3)
# a sword is slung side-arm, off a turn of the whole trunk
move('throw_sword', 'guard', 1.35,
    (.15, dict(p=(-.02, -.08, -.03))),
    (.38, dict(p=(-.05, -.15, -.07), pr=(3, -82, 0), s=(8, -40, -8), look=(2, 0), R=(-.34, .0, -.22), W=(-.55, -.1, -.83), E=(0, -1, 0), L=(.04, .18, .36), F=(.0, 0, 1))),
    (.50, dict(R=(-.38, .1, .06), W=(-.95, .1, -.25), fl=(.16, .46, 14), step=.22)),
    (.57, dict(p=(.0, -.17, .16), pr=(6, -4, 0), s=(12, 16, -6), look=(1, 0), R=(-.16, .18, .4), W=(-.42, .1, .9), E=(0, -1, 0), L=(.28, .08, -.02), F=(.9, 0, .2), tag='hit')),
    (.68, dict(p=(.03, -.17, .17), pr=(7, 26, 0), s=(16, 42, 0), look=(2, 6), R=(.14, .2, .42), W=(.6, .1, .8), L=(.28, .0, -.2), F=(.85, 0, -.5))),
    (.86, dict(p=(.03, -.15, .14), R=(.16, .16, .34), W=(.5, .4, .77), L=(.27, .02, -.12))),
    (1.04, dict(R=(-.12, .14, .34), W=(.1, .85, .5), L=(.24, .04, .06), F=(.7, 0, .6))),
    home=1.23, blade=False, jolt=.4)
move('chop', 'hatchet', 1.1,
    (.12, dict(p=(-.02, -.1, -.04))),
    (.28, dict(p=(-.04, -.06, -.08), pr=(-4, -54, 0), s=(-8, -24, -7), look=(0, 0), R=(-.21, .48, -.13), W=(-.25, .5, -.83), L=(.05, .15, .34), A=(-.1, 1, .1))),
    (.39, dict(R=(-.17, .47, .14), W=(-.2, .97, .0), fl=(.12, .4, 4), step=.2)),
    (.44, dict(p=(.0, -.14, .13), pr=(7, -2, 0), s=(20, 16, 4), look=(3, 0), R=(-.01, .12, .37), W=(.02, .06, 1), L=(.25, .08, -.02), tag='hit')),
    (.53, dict(p=(.0, -.17, .14), pr=(8, 8, 0), s=(30, 24, 4), R=(.09, -.16, .28), W=(.35, -.66, .66))),
    (.67, dict(p=(.0, -.16, .12), R=(.1, -.16, .24), W=(.42, -.6, .66), L=(.22, .06, .06))),
    home=.98)
move('hook_chop', 'hatchet', 1.2,
    (.12, dict(p=(.02, -.09, -.03))),
    (.29, dict(p=(.045, -.13, -.04), pr=(2, 26, 0), s=(12, 38, 3), look=(1, 0), R=(.16, .2, .15), W=(.6, .55, -.58), L=(.27, .0, -.04))),
    (.41, dict(p=(.02, -.14, .1), R=(.15, .18, .26), W=(.97, .2, .1), fl=(.13, .52, 6), step=.22)),
    (.47, dict(p=(.0, -.165, .23), pr=(5, -18, 0), s=(12, -6, 0), R=(-.04, .15, .41), W=(.1, .0, .99), L=(.24, .0, .02), tag='hit')),
    # the beard of the axe has bitten: the whole body hauls it back
    (.55, dict(p=(.0, -.17, .22), pr=(4, -22, 0), s=(13, -10, 0), R=(-.09, .13, .37), W=(-.12, -.06, .99), L=(.22, .03, .1))),
    (.72, dict(p=(-.02, -.15, .04), pr=(0, -46, 0), s=(-2, -26, 0), R=(-.27, .04, .02), W=(-.2, .16, .97), L=(.16, .14, .26))),
    (.82, dict(p=(-.02, -.13, .03), R=(-.29, .06, .03), W=(-.4, .5, .77))),
    home=1.07)
# ---------------------------------------------------------------- bare hands: thumbs up to rake, palms down to pound
move('rake', 'claws', 1.25,
    (.13, dict(p=(-.02, -.12, -.03))),
    (.31, dict(p=(-.045, -.125, -.08), pr=(0, -52, 2), s=(2, -30, -7), look=(-3, 0), R=(-.27, .44, -.12), W=(-.3, .9, -.2), L=(.12, .12, .33), A=(-.4, .85, .2))),
    (.42, dict(R=(-.27, .38, .14), W=(-.45, .85, .1), fl=(.14, .42, 8), step=.2)),
    (.47, dict(p=(.0, -.165, .15), pr=(8, -4, 0), s=(20, 18, 4), look=(2, 0), R=(-.03, .17, .42), W=(.05, .95, .25), L=(.3, .06, -.05), A=(-.2, .9, .3), tag='hit')),
    (.57, dict(pr=(9, 14, 0), s=(28, 32, 6), R=(.23, -.08, .27), W=(.55, .75, .3))),
    (.74, dict(p=(.02, -.17, .14), R=(.25, -.15, .16), W=(.65, .65, .2), L=(.28, .04, .02))),
    home=1.12, blade=False)
move('rake_back', 'claws', 1.25,
    (.13, dict(p=(.02, -.12, -.03))),
    (.31, dict(p=(.045, -.125, -.06), pr=(0, 44, -2), s=(2, 30, 7), look=(-3, 0), L=(.27, .44, -.12), A=(.3, .9, -.2), R=(-.12, .12, .33), W=(.4, .85, .2))),
    (.42, dict(L=(.27, .38, .14), A=(.45, .85, .1), fr=(-.13, .54, -8), step=.29)),
    (.47, dict(p=(.0, -.135, .25), pr=(8, 4, 0), s=(20, -18, -4), look=(2, 0), L=(.03, .17, .42), A=(-.05, .95, .25), R=(-.3, .06, -.05), W=(.2, .9, .3), tag='hit')),
    (.57, dict(pr=(9, -14, 0), s=(28, -32, -6), L=(-.23, -.08, .27), A=(-.55, .75, .3))),
    (.74, dict(p=(-.02, -.14, .24), L=(-.25, -.15, .16), A=(-.65, .65, .2), R=(-.28, .04, .02))),
    (.96, dict(p=(.0, -.1, .08), fr=(-.17, -.17, -36), step=.27)),
    home=1.12, blade=False)
# both fists from over the head to the floor
move('pound', 'claws', 1.55,
    (.18, dict(p=(.0, -.17, -.02), pr=(6, -8, 0), s=(26, 0, 0), look=(8, 0), R=(-.22, -.12, .2), L=(.22, -.12, .2), W=(.7, .6, .3), A=(-.7, .6, .3))),
    (.43, dict(p=(.0, .0, -.05), pr=(-8, -8, 0), s=(-22, 0, 0), look=(-6, 0), R=(-.16, .55, -.04), L=(.16, .55, -.04), W=(.85, .2, -.45), A=(-.85, .2, -.45))),
    (.56, dict(R=(-.12, .52, .25), L=(.12, .52, .25), W=(.95, .2, .0), A=(-.95, .2, .0), fl=(.15, .34, 10), step=.2)),
    (.62, dict(p=(.0, -.18, .13), pr=(12, -4, 0), s=(30, 0, 0), look=(6, 0), R=(-.08, .05, .46), L=(.08, .05, .46), W=(.97, .1, .2), A=(-.97, .1, .2), tag='hit')),
    (.72, dict(p=(.0, -.26, .13), pr=(14, -2, 0), s=(42, 0, 0), look=(14, 0), R=(-.1, -.22, .36), L=(.1, -.22, .36))),
    (.98, dict(p=(.0, -.24, .12), R=(-.11, -.2, .34), L=(.11, -.2, .34))),
    home=1.42, blade=False, jolt=1.6)
# arms wide, a leap onto the prey, and apart what the claws have closed on
move('rend', 'claws', 1.65,
    (.20, dict(p=(.0, -.19, -.08), pr=(6, -10, 0), s=(22, 0, 0), look=(-6, 0), R=(-.33, -.02, -.02), L=(.33, -.02, -.02), W=(-.1, .9, .3), A=(.1, .9, .3))),
    (.38, dict(p=(.0, -.12, -.03), s=(6, 0, 0), R=(-.38, .3, .08), L=(.38, .3, .08), W=(-.4, .85, .2), A=(.4, .85, .2))),
    (.49, dict(R=(-.3, .3, .28), L=(.3, .24, .28), fl=(.13, .5, 6), step=.2)),
    (.54, dict(p=(.0, -.17, .19), pr=(9, -4, 0), s=(22, 0, 0), look=(2, 0), R=(-.08, .2, .42), L=(.08, .1, .42), W=(.1, .95, .2), A=(-.1, .95, .2), tag='hit')),
    (.63, dict(p=(.0, -.19, .21), s=(28, 0, 0), R=(.09, .08, .38), L=(-.09, -.03, .36), W=(.5, .8, .2), A=(-.5, .8, .2))),
    (.82, dict(s=(30, 4, 0), R=(.09, .06, .36), L=(-.09, -.04, .34))),
    (1.06, dict(p=(.0, -.13, .12), pr=(4, -8, 0), s=(14, 0, 0), look=(-6, 0), R=(-.3, .0, .2), L=(.3, -.02, .2), W=(.1, .9, .4), A=(-.1, .9, .4))),
    home=1.52, blade=False)
move('lob', 'claws', 1.4,
    (.16, dict(p=(-.02, -.12, -.04), R=(-.24, -.04, .1))),
    (.38, dict(p=(-.045, -.09, -.09), pr=(-4, -58, 0), s=(-12, -24, -6), look=(-2, 0), R=(-.24, .42, -.2), W=(.2, .95, -.2), L=(.05, .24, .37), A=(-.4, .8, .4))),
    (.50, dict(R=(-.15, .5, .08), W=(.3, .9, .2), fl=(.13, .4, 6), step=.21)),
    (.56, dict(p=(.0, -.13, .15), pr=(7, 0, 0), s=(17, 20, 4), look=(1, 0), R=(-.03, .33, .4), W=(.5, .7, .4), L=(.26, .04, -.04), tag='hit')),
    (.67, dict(p=(.0, -.15, .16), pr=(9, 10, 0), s=(30, 32, 4), R=(.13, -.06, .3), W=(.7, .6, .3))),
    (.84, dict(p=(.0, -.15, .14), R=(.14, -.13, .22), L=(.22, .02, .08))),
    home=1.27, blade=False, jolt=.4)
# what the ground gives back when it is called: gathered low, lifted, and thrown out with the chest behind it
move('beckon', 'claws', 1.6,
    (.24, dict(p=(.0, -.2, .0), pr=(8, -8, 0), s=(34, 0, 0), look=(16, 0), R=(-.12, -.14, .26), L=(.12, -.14, .26), W=(.9, .3, .2), A=(-.9, .3, .2))),
    (.50, dict(p=(.0, -.02, -.05), pr=(-6, -8, 0), s=(-18, 0, 0), look=(-16, 0), R=(-.32, .4, .06), L=(.32, .4, .06), W=(.2, .3, -.95), A=(-.2, .3, -.95))),
    (.64, dict(p=(.0, -.12, .1), pr=(6, -6, 0), s=(20, 0, 0), look=(-2, 0), R=(-.14, .22, .42), L=(.14, .22, .42), W=(.8, .6, .1), A=(-.8, .6, .1), fl=(.14, .3, 10), step=.2, tag='hit')),
    (.76, dict(p=(.0, -.14, .11), s=(25, 0, 0), R=(-.2, .16, .42), L=(.2, .16, .42))),
    (1.02, dict(s=(20, 0, 0), R=(-.24, .12, .38), L=(.24, .12, .38))),
    home=1.46, blade=False, jolt=.5)
for n in 'idle walk run climb descend turn stunned held sick arrive'.split(): CLIPS.pop(n + '_claws', None)  # those each creature has of its own

# ---------------------------------------------------------------- bow
# side-on to the target: the chest looks to the figure's right, so ahead is (+x, +z) of its axes
_y = math.radians(76); AHEAD = (math.sin(_y), 0, math.cos(_y))
BACK = .45  # of a high shot, what the back gives by leaning away from the target; the arms keep the rest, and the hand its place under the chin
def aim(up=0, cant=0):
    a = math.radians(up * (1 - BACK)); c, s_ = math.cos(a), math.sin(a); f = np.array((AHEAD[0] * c, s_, AHEAD[2] * c)); hold = (.153 + f[0] * .3, .225 + f[1] * .4, f[2] * .3 + .02); v = np.array((-AHEAD[0] * s_, c, -AHEAD[2] * s_))
    return dict(pr=(0, -62, 0), s=(0, -14, up * BACK), look=(-up * .9, 0), l=hold, el=(.3, -.9, -.2), v=tuple(rot(f, cant) @ v), vz=tuple(f))
def pull(up=0, d=1., cant=0):
    q = aim(up, cant); f = np.array(q['vz']); h = np.array(q['l']); q['r'] = tuple(h - f * (.09 + .37 * d) + V(0, .02 * d, -.015 * d)); q['er'] = (-1, .1, -.5); q['w'] = tuple(f); q['draw'] = 1.; return q
def shots(name, up, dur, times, low=0, cant=0, wide=0, back=0, low_first=True):
    """Side-on, the hand over the shoulder for an arrow, down to the string, bow up as the back opens, a breath, and the string goes: the
    drawing hand flies back past the ear, the bow arm gives toward the target, and both stay there until the arrow has landed."""
    base = (-.01 - back, -.05 - low, -.01); quiver = dict(r=(-.2, .36, -.13), er=(-1, .7, .1), w=(.1, 1, -.2), draw=0); ks = [(.10, dict(p=(-.01, -.045 - low * .3, -.015)))]; prev = .10
    for i, t in enumerate(times):
        full = t - .15; load = prev + (full - prev) * .62; turn_ = np.array(aim(up, cant)['vz']); side = dict(fr=(-.1 - wide * .2, -.2 - wide, -72), step=.17) if not i else {}
        reach_ = prev + (full - prev) * .30; rest = {k: v for k, v in aim(up * .2 - 12, cant).items() if k != 'el'} if not i else {}
        ks += [(reach_, {**rest, **quiver, **side, 'p': base, 's': (3, -4, up * .1)}), (reach_ + (load - reach_) * .42, dict(draw=0)), (reach_ + (load - reach_) * .5, dict(draw=1)), (load, {**(pull(up * .45 - 6, .0, cant) if not i else pull(up, .0, cant)), **(dict(fl=(.05, .19 + wide, -16), step=.17) if not i else {})}),
               (full, {**pull(up, .97, cant), 'p': (base[0] - .01, base[1], base[2] - .035)}), (t, {**pull(up, 1.05, cant), 'tag': 'hold'}), (t + .02, dict(draw=0)),
               (t + .06, dict(r=tuple(np.array(pull(up, 1.)['r']) - turn_ * .15 + V(-.02, .03, -.03)), l=tuple(np.array(aim(up)['l']) + turn_ * .035 - V(0, .01, 0)), s=(-6, -20, up * BACK + 3), p=(base[0], base[1] + .005, -.02)))]
        prev = t + .1
    t = times[-1]
    ks += [(t + .30, dict(v=tuple(unit(np.array(aim(up, cant)['v']) + turn_ * .22)), l=tuple(np.array(aim(up)['l']) + turn_ * .02), r=tuple(np.array(pull(up, 1.)['r']) - turn_ * .13 + V(-.03, .0, -.02)), look=(-up * .8, 0)))]
    move(name, 'bow', dur, *ks, home=dur - .1, hits=list(times), blade=False, jolt=0)
shots('shoot', 3, 1.6, [.80], cant=-14); shots('shoot_twice', 3, 2.05, [.72, 1.32], cant=-14); shots('shoot_low', -24, 1.6, [.82], low=.11, cant=34, wide=.05); shots('shoot_far', 17, 1.95, [1.08], low=.03, wide=.09, back=.02, cant=-12); shots('shoot_sky', 62, 1.85, [.95], wide=.06, back=.035)


# ---------------------------------------------------------------- staff: the feet stay under the robe, the back and the arms do the rest
move('bolt', 'staff', 1.2,
    (.13, dict(p=(-.01, -.035, -.015))),
    (.34, dict(p=(-.02, -.055, -.045), pr=(-3, -24, 0), s=(-8, -26, -3), look=(0, 0), R=(-.25, .22, -.1), W=(-.3, .88, -.4), L=(.03, .22, .35), A=(0, .9, .4), wind=6)),
    (.47, dict(fr=(-.11, .13, -10), step=.18)),
    (.50, dict(p=(.0, -.08, .085), pr=(6, 16, 0), s=(14, 22, 2), R=(-.2, .1, .36), W=(.26, .32, .91), L=(.27, .06, -.1), A=(.3, .6, .7), wind=0, tag='hit')),
    (.59, dict(p=(.0, -.085, .1), s=(17, 26, 2), R=(-.18, .1, .38), W=(.26, .22, .94))),
    (.80, dict(p=(.0, -.075, .085), s=(12, 20, 0), R=(-.19, .1, .33), W=(.2, .42, .88), L=(.25, .04, .0))),
    home=1.08, blade=False, jolt=.7)
move('bolt_sweep', 'staff', 1.25,
    (.13, dict(p=(.01, -.035, -.01))),
    (.34, dict(p=(.025, -.065, -.04), pr=(0, 36, 0), s=(4, 38, 3), look=(0, 0), R=(.12, .2, .2), W=(.7, .62, -.36), L=(.28, .02, -.04), wind=5)),
    (.45, dict(R=(.02, .14, .34), W=(.96, .3, .12), fr=(-.13, .22, -14), step=.2)),
    (.51, dict(p=(.0, -.12, .11), pr=(4, -4, 0), s=(11, -2, 0), R=(-.24, .05, .37), W=(.36, .2, .91), L=(.25, .06, .06), wind=0, tag='hit')),
    # it bounces off: the point flies up and the butt stays outside the hip
    (.60, dict(p=(-.02, -.13, .1), pr=(2, -18, 0), s=(8, -22, -2), R=(-.38, .08, .26), W=(.12, .62, .78), L=(.14, .14, .24))),
    (.78, dict(p=(-.02, -.11, .08), R=(-.37, .08, .2), W=(.02, .76, .65))),
    home=1.12, jolt=.4)
# a sphere drawn up from the ground, weighed behind the ear and thrown with the whole back
move('hurl', 'staff', 1.45,
    (.22, dict(p=(-.01, -.1, .0), pr=(2, 26, 0), s=(22, 16, 0), look=(10, 0), L=(.2, -.12, .2), A=(0, .3, 1), F=(0, 1, .3), R=(-.24, .02, .2), W=(-.1, 1, .05))),
    (.47, dict(p=(-.015, -.055, -.06), pr=(-3, 48, 0), s=(-6, 32, 8), look=(-1, 0), L=(.26, .2, -.2), F=(0, 1, 0), R=(-.12, .18, .32), W=(-.08, .98, .15), wind=9)),
    (.57, dict(L=(.27, .24, .06), fl=(.1, .2, 8), step=.17)),
    (.63, dict(p=(.0, -.11, .11), pr=(7, -10, 0), s=(18, -26, -3), look=(1, 0), L=(.06, .18, .4), A=(0, -.2, 1), F=(0, 1, .3), R=(-.3, .1, -.04), W=(-.3, .94, -.15), wind=0, tag='hit')),
    (.74, dict(p=(.0, -.125, .12), pr=(8, -22, 0), s=(25, -36, -3), L=(-.12, .12, .36), R=(-.32, .1, -.08))),
    (.96, dict(p=(.0, -.11, .1), L=(-.12, .06, .33))),
    home=1.32, blade=False, jolt=.6)
# staff to the sky, staff to the stone
move('nova', 'staff', 1.5,
    (.20, dict(p=(.0, -.08, .0), s=(14, 0, 0), look=(12, 0), R=(-.16, -.02, .24), L=(.12, -.02, .26))),
    (.48, dict(p=(.0, .012, -.01), pr=(-3, 6, 0), s=(-13, 0, 0), look=(-14, 0), R=(-.12, .47, .14), W=(.02, 1, .0), L=(.3, .22, .16), A=(.4, .9, .2), F=(0, 1, 0), wind=10)),
    (.56, dict(R=(-.12, .48, .16))),
    (.64, dict(p=(.0, -.15, .02), pr=(4, 6, 0), s=(24, 2, 0), look=(12, 0), R=(-.15, -.05, .3), W=(.02, 1, .02), L=(.3, .0, .16), A=(.6, .1, .8), F=(0, 1, 0), wind=0, tag='hit')),
    (.76, dict(p=(.0, -.165, .02), s=(28, 2, 0), L=(.36, .08, .02))),
    (1.02, dict(p=(.0, -.15, .02), s=(22, 2, 0), look=(4, 0), L=(.35, .08, .04))),
    home=1.38, blade=False, jolt=1.3)
move('cataclysm', 'staff', 2.4,
    (.32, dict(p=(.0, -.13, .02), pr=(3, 4, 0), s=(28, 0, 0), look=(20, 0), R=(-.2, -.08, .26), W=(.86, .5, .1), E=(0, 0, 1), g=1, rev=1, go=.34)),
    (.62, dict(p=(.0, -.05, .0), s=(4, 0, 0), look=(-4, 0), R=(-.21, .2, .3), W=(1, .06, .0))),
    (.96, dict(p=(.0, .016, -.03), pr=(-5, 2, 0), s=(-12, 0, 0), look=(-16, 0), R=(-.27, .5, .06), W=(1, .02, .0), go=.52, wind=14)),
    (1.22, dict(p=(.0, .018, -.045), pr=(-6, 2, 0), s=(-15, 0, 0), look=(-18, 0), R=(-.27, .51, .01), W=(1, .0, .0), go=.52, wind=18)),
    (1.30, dict(fr=(-.13, .15, -12), step=.2)),
    (1.38, dict(p=(.0, -.17, .07), pr=(8, 4, 0), s=(24, 0, 0), look=(2, 0), R=(-.22, .1, .4), W=(1, -.02, .04), go=.4, wind=0, tag='hit')),
    (1.48, dict(p=(.0, -.24, .07), pr=(10, 4, 0), s=(38, 0, 0), look=(10, 0), R=(-.2, -.14, .34), W=(1, -.02, .0))),
    (1.78, dict(p=(.0, -.23, .065), s=(36, 0, 0), look=(4, 0), R=(-.2, -.13, .33))),
    (2.02, dict(p=(.0, -.09, .03), s=(8, 0, 0), look=(0, 0), g=.6, R=(-.2, .08, .28), W=(.45, .88, .1))),
    (2.12, dict(g=0)), (2.2, dict(rev=0)),
    home=2.27, blade=False, jolt=1.6)
move('conjure', 'staff', 1.4,
    (.30, dict(p=(.0, -.17, .02), pr=(4, -6, 0), s=(30, -14, 0), look=(12, 0), L=(.1, -.2, .28), A=(.9, .1, .4), F=(0, 1, .1), R=(-.25, .06, .16), W=(-.12, .98, .1), wind=2)),
    (.44, dict(p=(.0, -.165, .02), L=(.1, -.19, .29))),
    (.60, dict(p=(.0, -.05, .04), pr=(1, -10, 0), s=(4, -14, 0), look=(0, 0), L=(.09, .1, .38), fl=(.1, .13, 10), step=.16, wind=8)),
    (.68, dict(p=(.0, -.015, .05), pr=(-1, -12, 0), s=(-5, -14, 0), look=(-5, 0), L=(.1, .27, .35), F=(0, .8, -.6), R=(-.28, .1, .06), W=(-.2, .97, .0), wind=12, tag='hit')),
    (.78, dict(p=(.0, .0, .045), s=(-10, -14, 0), look=(-8, 0), L=(.1, .34, .32))),
    (.98, dict(p=(.0, .0, .03), s=(-11, -14, 0), look=(-9, 0), L=(.11, .33, .31), wind=9)),
    home=1.27, blade=False, jolt=0)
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
# the staff in both hands from over the head: the blow of those who have run out of patience with words
move('fell', 'staff', 1.6,
    (.17, dict(p=(-.01, -.05, -.02), pr=(3, -14, 0), s=(12, -10, 0), look=(4, 0), R=(-.2, -.02, .24), W=(-.35, .85, .4), g=0)),
    (.44, dict(p=(-.01, .012, -.05), pr=(-6, -22, 0), s=(-20, -10, -3), look=(-6, 0), R=(-.12, .52, .0), W=(-.08, .5, -.86), g=1, go=-.18, wind=10)),
    (.57, dict(R=(-.06, .49, .27), W=(-.03, .97, .2), g=1, go=-.18, fl=(.12, .26, 10), step=.2)),
    (.64, dict(p=(.0, -.12, .07), pr=(9, -4, 0), s=(22, 4, 0), look=(6, 0), R=(-.2, .06, .36), W=(.3, .0, .95), g=1, go=-.18, wind=0, tag='hit')),  # the long end goes by the right flank, under the arm
    (.74, dict(p=(.0, -.15, .075), pr=(10, 0, 0), s=(29, 5, 0), look=(11, 0), R=(-.2, -.1, .36), W=(.36, -.36, .86), g=1)),
    (.98, dict(p=(.0, -.145, .07), R=(-.2, -.09, .35), W=(.36, -.32, .87), g=1)),
    (1.2, dict(p=(.0, -.06, .05), pr=(4, 2, 0), s=(12, 0, 0), look=(2, 0), R=(-.18, .05, .3), W=(.02, .7, .7), g=0)),
    home=1.46, jolt=1.5, back=False)
move('lash', 'staff', 1.45,
    (.12, dict(p=(-.01, -.035, -.01))),
    (.36, dict(p=(-.015, .0, -.05), pr=(-4, -30, 0), s=(-15, -22, -5), look=(-3, 0), R=(-.19, .47, -.08), W=(-.45, .6, -.66), L=(.08, .1, .34), A=(0, .7, .7), wind=9)),
    (.46, dict(R=(-.2, .42, .16), W=(-.3, .95, .05), fr=(-.12, .26, -10), step=.2)),
    (.52, dict(p=(.0, -.13, .13), pr=(7, 6, 0), s=(20, 14, 3), look=(3, 0), R=(-.22, .12, .34), W=(.28, .02, .96), L=(.29, .12, -.08), wind=0, tag='hit')),
    (.62, dict(p=(.0, -.17, .14), pr=(8, 14, 0), s=(27, 22, 3), R=(-.16, -.08, .34), W=(.52, -.3, .8))),
    (.80, dict(p=(.0, -.15, .12), R=(-.16, -.07, .3), W=(.52, -.18, .84), L=(.24, .06, .02))),
    (1.04, dict(p=(.0, -.07, .05), pr=(4, 0, 0), s=(12, 4, 0), R=(-.24, .06, .29), W=(.24, .72, .65))),
    home=1.3, back=False)
move('storm_eye', 'staff', 1.8,
    (.22, dict(p=(.0, -.09, .0), pr=(0, 24, 0), s=(18, 10, 0), look=(12, 0), R=(-.14, .0, .24), L=(.2, -.1, .18))),
    (.46, dict(p=(-.012, .008, -.015), pr=(-3, 4, 0), s=(-12, -4, -3), look=(-22, 0), R=(-.15, .48, .1), W=(.42, .88, .2), L=(.32, .2, .1), A=(.7, .7, 0), F=(0, 1, 0), wind=12)),
    (.58, dict(p=(.0, .014, -.025), pr=(-4, 0, 0), s=(-17, 0, 0), R=(-.14, .52, .04), W=(.26, .88, -.4))),
    (.70, dict(p=(.012, .014, -.02), pr=(-4, -4, 0), s=(-15, 4, 3), R=(-.18, .53, .05), W=(-.38, .88, -.28), L=(.35, .3, -.04), wind=18)),
    (.82, dict(p=(.0, .01, -.01), pr=(-3, 0, 0), s=(-14, 0, 0), look=(-18, 0), R=(-.16, .5, .12), W=(-.2, .95, .24))),
    (.95, dict(p=(.0, -.155, .025), pr=(4, 8, 0), s=(26, 2, 0), look=(8, 0), R=(-.17, -.1, .3), W=(.02, 1, .04), L=(.3, -.02, .24), A=(.6, .1, .8), wind=0, tag='hit')),
    (1.03, dict(p=(.0, -.16, .025), s=(28, 2, 0), look=(11, 0), R=(-.17, -.09, .29), L=(.32, -.06, .2))),
    (1.30, dict(p=(.0, -.14, .02), s=(22, 2, 0))),
    home=1.66, blade=False, jolt=1.2)
move('twin_hex', 'staff', 1.6,
    (.26, dict(p=(-.01, -.06, -.03), pr=(-1, -20, 0), s=(8, -20, 0), look=(4, 0), R=(-.26, .16, -.06), W=(-.25, .95, -.2), L=(.04, .1, .3), A=(-.5, .6, .6))),
    (.42, dict(p=(.0, -.075, .06), pr=(4, 20, 0), s=(12, 22, 0), look=(0, 16), R=(-.1, .2, .37), W=(.24, .3, .92), L=(.24, .02, -.02), tag='hit')),
    (.64, dict(p=(.0, -.04, -.035), pr=(-3, 34, 0), s=(-7, 34, 3), look=(0, 0), R=(-.2, .14, .24), W=(-.05, .9, .4), L=(.3, .34, -.1), A=(.3, .9, 0))),
    (.82, dict(p=(.0, -.11, .1), pr=(7, -18, 0), s=(20, -28, 0), look=(0, -16), L=(-.02, .2, .4), A=(0, .95, .3), F=(0, -.3, 1), R=(-.28, .08, .02), W=(-.2, .97, .0), tag='hit')),
    (.93, dict(p=(.0, -.12, .11), s=(25, -34, 0), L=(-.05, .1, .4))),
    (1.14, dict(p=(.0, -.07, .06))),
    home=1.48, blade=False, jolt=.7)

# ---------------------------------------------------------------- mace and relic, hammer, crook
move('mace', 'mace', 1.15,
    (.12, dict(p=(-.02, -.05, -.03))),
    (.31, dict(p=(-.03, -.04, -.06), pr=(-4, -46, 0), s=(-9, -26, -6), look=(0, 0), R=(-.21, .47, -.14), W=(-.25, .55, -.8), L=(.05, .12, .34), F=(.1, 0, 1))),
    (.42, dict(R=(-.17, .46, .14), W=(-.22, .97, .0), fl=(.11, .26, 6), step=.18)),
    (.48, dict(p=(.0, -.1, .1), pr=(6, 0, 0), s=(18, 18, 4), look=(2, 0), R=(-.01, .12, .37), W=(.02, .06, 1), L=(.25, .08, .02), F=(.8, 0, .6), tag='hit')),
    (.57, dict(p=(.0, -.13, .11), pr=(7, 8, 0), s=(28, 25, 4), R=(.09, -.14, .29), W=(.36, -.6, .72))),
    (.73, dict(p=(.0, -.12, .095), R=(.09, -.14, .26), W=(.4, -.52, .75), L=(.21, .06, .1), F=(.6, 0, .8))),
    (.88, dict(p=(-.01, -.07, .04), pr=(2, -8, 0), s=(8, 4, 0), R=(-.2, -.12, .16), W=(-.22, -.35, .9), L=(.17, .08, .18), F=(.45, 0, .9))),
    home=1.05, back=False)
move('mace_back', 'mace', 1.2,
    (.15, dict(p=(.02, -.06, -.02), R=(-.08, .24, .28), W=(.1, .97, .1), L=(.22, .02, .1), F=(.8, 0, .6))),
    (.32, dict(p=(.045, -.1, -.05), pr=(2, 34, 0), s=(10, 42, 4), look=(1, 0), R=(.2, .08, .14), W=(.7, .4, -.6), L=(.28, -.02, -.08), F=(.95, 0, .2))),
    (.42, dict(R=(.18, .1, .28), W=(.98, .1, .15), fl=(.12, .3, 6), step=.18)),
    (.48, dict(p=(.0, -.115, .13), pr=(4, -12, 0), s=(11, -4, 0), R=(-.03, .15, .39), W=(.12, .04, .99), L=(.25, .0, .02), F=(.8, 0, .5), tag='hit')),
    (.58, dict(p=(-.015, -.105, .13), pr=(0, -36, 0), s=(3, -34, -3), R=(-.32, .24, .16), W=(-.82, .45, .35), L=(.26, -.02, .02), F=(.85, 0, .5))),
    (.74, dict(p=(-.015, -.09, .1), R=(-.31, .26, .06), W=(-.8, .6, .1))),
    home=1.07)
move('smite', 'mace', 1.5,
    (.20, dict(p=(-.01, -.1, -.02), pr=(4, -24, 0), s=(18, -6, 0), look=(10, 0), R=(-.2, -.04, .14), W=(-.1, .5, .85), L=(.06, .06, .28), F=(.1, 0, 1))),
    (.50, dict(p=(-.01, .01, -.03), pr=(-6, -24, 0), s=(-17, -12, -3), look=(-16, 0), R=(-.18, .53, -.02), W=(.0, .97, -.25), L=(.1, .26, .3), F=(.1, .5, .9), wind=9)),
    (.62, dict(p=(-.01, .014, .0), R=(-.18, .54, .02), W=(.0, .99, -.12))),
    (.70, dict(R=(-.15, .51, .19), W=(.0, .99, .0), fl=(.11, .27, 6), step=.18)),
    (.76, dict(p=(.0, -.14, .12), pr=(10, -4, 0), s=(28, 8, 0), look=(6, 0), R=(-.01, .07, .37), W=(.02, -.05, 1), L=(.25, .1, .02), F=(.85, .1, .4), wind=0, tag='hit')),
    (.86, dict(p=(.0, -.19, .125), pr=(12, 0, 0), s=(38, 10, 0), look=(12, 0), R=(.02, -.15, .31), W=(.06, -.5, .86))),
    (1.08, dict(p=(.0, -.18, .115))),
    (1.2, dict(p=(-.01, -.07, .04), pr=(2, -8, 0), s=(8, 4, 0), R=(-.2, -.12, .16), W=(-.22, -.35, .9), L=(.17, .08, .18), F=(.45, 0, .9))),
    home=1.38, jolt=1.5, back=False)
move('heal', 'mace', 1.4,
    (.24, dict(p=(.0, -.07, -.01), pr=(1, -8, 0), s=(16, 0, 0), look=(22, 0), L=(.05, -.05, .24), F=(.0, .6, .8), R=(-.17, -.06, .14), W=(.0, .9, .4))),
    (.58, dict(p=(.0, -.01, .03), pr=(-1, -12, 0), s=(-7, -10, 0), look=(-6, 0), L=(.05, .33, .34), A=(0, 1, -.3), F=(0, .3, 1), R=(-.24, .06, .06), W=(-.15, .95, .2), wind=7, tag='hit')),
    (.90, dict(p=(.0, -.005, .035), s=(-9, -11, 0), L=(.05, .35, .34), wind=9)),
    home=1.28, blade=False, jolt=0)
# nobody enters the circle: the staff goes across, a hand at each end of it, and the cultist walks whoever is there out of it
move('ward', 'staff', 1.6,
    (.20, dict(p=(.0, -.04, .0), pr=(1, -8, 0), s=(6, -8, 0), look=(2, 0), R=(-.27, .12, .24), W=(-.1, .9, .42), L=(.18, .08, .28), A=(0, .6, .8))),
    (.40, dict(p=(.0, -.05, -.03), pr=(0, -10, 0), s=(0, -10, -2), R=(-.25, .13, .24), W=(.93, .3, .2), g=1, go=.44, wind=4)),
    (.52, dict(p=(.0, -.07, -.06), pr=(-2, 0, 0), s=(-7, 0, 0), look=(-2, 0), R=(-.24, .17, .18), W=(.99, .1, .06), g=1, go=.44, wind=7, fl=(.12, .36, 8), step=.24)),
    (.62, dict(p=(.0, -.13, .17), pr=(5, 4, 0), s=(13, 4, 0), look=(4, 0), R=(-.23, .16, .47), W=(.99, .12, -.04), g=1, go=.44, wind=0, tag='hit')),
    (.74, dict(p=(.0, -.15, .2), pr=(6, 4, 0), s=(17, 4, 0), R=(-.23, .17, .5), W=(.98, .16, -.04), g=1, go=.44)),
    (.96, dict(p=(.0, -.13, .19), pr=(4, 2, 0), s=(12, 2, 0), look=(-4, 0), R=(-.23, .22, .5), W=(.97, .2, -.04), g=1, go=.44)),
    (1.18, dict(fl=(.1, .03, 14), step=.22, p=(.0, -.05, .04), pr=(1, 0, 0), s=(4, 0, 0), look=(0, 0), R=(-.24, .12, .28), W=(.3, .88, .36), g=0, L=(.17, .06, .24), A=(0, .6, .8))),
    home=1.44, back=False, jolt=.8)
move('cleanse', 'mace', 1.55,
    (.28, dict(p=(.0, -.15, .0), pr=(4, -10, 0), s=(30, 0, 0), look=(28, 0), L=(.07, -.12, .24), F=(0, .8, .6), R=(-.1, -.1, .22), W=(.1, .5, .85))),
    (.68, dict(p=(.0, .012, -.01), pr=(-4, -8, 0), s=(-17, 0, 0), look=(-24, 0), L=(.36, .42, -.02), A=(.1, .7, -.7), F=(.45, .7, .55), R=(-.26, .42, .04), W=(-.25, .96, -.05), wind=14, tag='hit')),
    (1.02, dict(s=(-19, 0, 0), L=(.37, .43, -.05), R=(-.28, .42, .0), wind=12)),
    home=1.42, blade=False, jolt=0)
move('dawn', 'mace', 2.1,
    (.34, dict(p=(.0, -.2, .0), pr=(6, -10, 0), s=(36, 0, 0), look=(34, 0), L=(.12, -.17, .27), F=(.1, .85, .5), R=(-.08, -.1, .24), W=(.1, .5, .85))),
    (.92, dict(p=(.0, .018, -.015), pr=(-5, -6, 0), s=(-22, 0, 0), look=(-32, 0), L=(.33, .02, -.02), A=(.2, .9, .2), F=(.8, .1, .6), R=(-.1, .55, .07), W=(.02, 1, .08), wind=18, tag='hit')),
    (1.45, dict(p=(.0, .015, -.015), s=(-24, 0, 0), L=(.35, .05, -.05), R=(-.1, .56, .04), W=(.02, 1, .02), wind=14)),
    home=1.98, blade=False, jolt=0)
move('bless', 'mace', 1.3,
    (.24, dict(p=(.0, -.06, -.01), s=(13, 0, 0), look=(22, 0), R=(-.05, .1, .25), W=(.05, .98, .15), L=(.1, .0, .24))),
    (.58, dict(p=(.0, -.02, .035), pr=(1, -4, 0), s=(-4, 8, 0), look=(-3, 0), R=(-.08, .38, .33), W=(.0, .85, .5), L=(.2, .06, .1), F=(.6, 0, .8), wind=7, tag='hit')),
    (.86, dict(p=(.0, -.02, .04), R=(-.07, .37, .34), W=(.05, .75, .65))),
    home=1.18, blade=False, jolt=0)
def toll(f, swings=3):
    """A bell too heavy for one arm, carried high: the hips throw it to one side, the knees take its weight, and the back brings it round."""
    b = S['mace']; on = smooth(f / .15) * smooth((1 - f) / .18); turn = lambda x: math.tanh(1.3 * math.sin(math.tau * swings * np.clip((f - x) / .67, 0, 1))) / math.tanh(1.3);  # it hangs at each end and comes through all at once
    first, a, late = turn(.13), turn(.155), turn(.195)
    hi = P(b, r=(-.08, .45, .23), er=(-1, 0, 0), w=(0, 1, .1), l=(.2, .06, .2), s=(-6, 0, 0), look=(-10, 0), p=(0, -.05, 0)); q = {k: np.array(b[k], float) * (1 - on) + np.array(hi[k], float) * on for k in b}
    q['w'] = q['w'] + V(1.25 * late * on, 0, .2 * late * on); q['r'] = q['r'] + V(-.09 * a * on, -.05 * abs(late) * on, .03 * a * on); q['l'] = q['l'] + V(.05 * a * on, .05 * a * on, -.05 * a * on)
    q['p'] = q['p'] + V(.05 * first * on, -.045 * abs(a) * on, .01 * abs(a) * on); q['pr'] = q['pr'] + V(3 * abs(a) * on, -12 * first * on, -4 * first * on); q['s'] = q['s'] + V(8 * abs(late) * on, -14 * a * on, 12 * a * on); return q
keep('toll', lambda: settle([toll(i / 48) for i in range(49)], FPS), 1.6, hits=[.42, .78, 1.13])

move('smash', 'hammer', 1.45,
    (.17, dict(p=(-.02, -.08, -.03), pr=(4, -26, 0), s=(16, -12, 0), look=(3, 0), R=(-.24, -.02, .12), W=(-.75, -.1, .3))),
    (.40, dict(p=(-.015, .005, -.04), pr=(-6, -24, 0), s=(-15, -12, -3), look=(-2, 0), R=(-.12, .5, -.08), W=(-.1, .4, -.9), go=-.18)),
    (.54, dict(p=(-.01, -.03, .1), R=(-.06, .46, .33), W=(-.04, .95, .3), fl=(.13, .44, 8), step=.24)),
    (.61, dict(p=(.0, -.14, .21), pr=(10, -4, 0), s=(24, 4, 0), look=(5, 0), R=(-.02, .02, .48), W=(.03, .02, 1), tag='hit')),
    (.71, dict(p=(.0, -.185, .23), pr=(12, -2, 0), s=(33, 4, 0), look=(11, 0), R=(-.02, -.18, .42), W=(.05, -.42, .9))),
    (.92, dict(p=(.0, -.175, .22), R=(-.02, -.17, .41), W=(.05, -.38, .92))),
    home=1.32, jolt=1.5)
move('hammer_sweep', 'hammer', 1.4,
    (.15, dict(p=(-.02, -.06, -.02))),
    (.37, dict(p=(-.04, -.1, -.04), pr=(1, -54, 0), s=(6, -38, -3), look=(1, 0), R=(-.3, .16, -.14), W=(-.7, .2, -.7), go=-.18)),
    (.48, dict(R=(-.32, .15, .22), W=(-.86, .18, -.46), fl=(.13, .26, 12), step=.18)),
    (.55, dict(p=(.0, -.11, .08), pr=(5, -6, 0), s=(14, 10, 2), R=(-.12, .08, .44), W=(.04, .02, .99), tag='hit')),
    (.65, dict(pr=(6, 18, 0), s=(17, 34, 3), look=(3, 4), R=(.12, .02, .4), W=(.87, -.15, .46))),
    (.83, dict(p=(.015, -.11, .07), pr=(5, 20, 0), R=(.24, .02, .26), W=(.95, -.1, -.15))),
    home=1.28, jolt=1.4)
move('judge', 'hammer', 2.1,
    (.24, dict(p=(-.03, -.13, -.03), pr=(3, -50, 0), s=(16, -30, 0), look=(3, 0), R=(-.26, -.1, .02), W=(-.62, -.55, -.55), go=-.18)),
    (.35, dict(p=(-.01, -.14, .03), pr=(4, -26, 0), s=(12, -8, 0), R=(-.2, -.12, .28), W=(-.3, -.6, .74), fl=(.12, .3, 8), step=.17)),
    (.42, dict(p=(.0, -.07, .1), pr=(1, -4, 0), s=(-2, 8, 0), R=(-.08, .14, .44), W=(.0, .3, .95), tag='hit')),
    (.52, dict(p=(.0, -.0, .08), pr=(-5, 2, 0), s=(-15, 10, 0), look=(-5, 0), R=(-.05, .45, .24), W=(.05, .98, .2))),
    (.70, dict(p=(.0, .012, .02), pr=(-7, -8, 0), s=(-18, -4, -2), R=(-.09, .5, .02), W=(-.05, .7, -.7))),
    (.82, dict(p=(.0, -.05, .06), R=(-.05, .44, .32), W=(-.04, .95, .3))),
    (.88, dict(p=(.0, -.2, .12), pr=(8, -4, 0), s=(22, 2, 0), look=(5, 0), R=(-.01, .04, .5), W=(.02, -.04, 1), tag='hit')),
    (.99, dict(p=(.0, -.4, .1), pr=(10, -2, 0), s=(30, 0, 0), look=(24, 0), R=(-.02, -.12, .4), W=(.0, -.36, .93), fr=(-.13, -.2, -10, 58), step=.17)),
    (1.36, dict(p=(.0, -.395, .1), s=(32, 0, 0), look=(28, 0), R=(-.02, -.12, .39))),
    (1.58, dict(p=(.0, -.2, .05), pr=(4, -10, 0), s=(12, 0, 0), look=(4, 0), R=(-.08, .0, .26), W=(-.35, .75, .55), fr=(-.13, -.06, -28, 0), step=.2)),
    home=1.95, hits=[.88, .42], jolt=1.7, back=False)
move('invoke', 'hammer', 1.9,
    (.36, dict(p=(.0, -.36, .02), pr=(4, -8, 0), s=(20, 0, 0), look=(30, 0), r=(-.07, .0, .27), w=(.12, .98, .12), go=.12, fl=(.13, .22, 6), step=.24)),
    (.38, dict(fr=(-.13, -.2, -10, 58), step=.22)),
    (.74, dict(p=(.0, -.375, .02), s=(23, 0, 0), look=(34, 0))),
    (.80, dict(g=0)),
    (1.02, dict(p=(.0, -.33, .03), pr=(-1, -12, 0), s=(-8, -10, 0), look=(-14, 0), r=(-.11, .02, .27), w=(.0, .99, .1), L=(.13, .42, .26), A=(.2, .95, .1), F=(0, .3, 1), wind=9, tag='hit')),
    (1.30, dict(p=(.0, -.325, .03), s=(-11, -11, 0), look=(-17, 0), L=(.14, .45, .24), wind=8)),
    (1.50, dict(p=(.0, -.17, .02), s=(4, -4, 0), look=(0, 0), fr=(-.13, -.06, -28, 0), step=.22)),
    (1.62, dict(g=1)),
    home=1.78, blade=False, jolt=0)
move('crook', 'crook', 1.3,
    (.13, dict(p=(-.01, -.04, -.02))),
    (.34, dict(p=(-.025, -.07, -.04), pr=(0, -42, 0), s=(6, -34, -3), look=(1, 0), R=(-.26, .2, -.06), W=(-.62, .66, -.45), g=1, go=-.2)),
    (.45, dict(R=(-.31, .18, .21), W=(-.86, .33, -.38), fl=(.1, .22, 8), step=.17)),
    (.51, dict(p=(.0, -.09, .07), pr=(4, 0, 0), s=(12, 12, 0), R=(-.1, .12, .4), W=(-.14, .12, .98), g=1, tag='hit')),
    (.61, dict(pr=(5, 14, 0), s=(14, 32, 0), look=(2, 4), R=(.1, .06, .36), W=(.86, .05, .5))),
    (.78, dict(p=(.01, -.085, .06), pr=(4, 16, 0), R=(.14, .06, .3), W=(.94, .1, .15))),
    (.70, dict(g=0, L=(.24, .16, .22))),
    home=1.18)
# what a crook is for: over the enemy's shoulder, and back with the weight of the whole body
move('crook_hook', 'crook', 1.45,
    (.13, dict(p=(-.01, -.04, -.02))),
    (.33, dict(p=(-.02, -.05, -.05), pr=(-1, -36, 0), s=(-2, -20, -2), look=(0, 0), R=(-.24, .22, .02), W=(-.2, .97, -.15), g=1, go=-.2)),
    (.46, dict(p=(-.01, -.07, .06), R=(-.18, .26, .26), W=(-.1, .75, .66), fl=(.1, .32, 6), step=.19)),
    (.53, dict(p=(.0, -.1, .14), pr=(7, -8, 0), s=(16, 10, 0), look=(1, 0), R=(-.1, .2, .4), W=(.1, .22, .97), tag='hit')),
    (.64, dict(p=(.0, -.12, .15), s=(18, 12, 0), R=(-.09, .13, .4), W=(.1, .12, .99))),
    (.80, dict(p=(-.02, -.14, -.06), pr=(-5, -34, 0), s=(-8, -16, -3), look=(3, 0), R=(-.16, .04, .15), W=(.16, .3, .94))),
    (.94, dict(p=(-.02, -.12, -.05), R=(-.16, .07, .15), W=(.1, .5, .86), g=1)),
    (1.08, dict(g=0)),
    home=1.33, back=False)
move('whistle', 'crook', 1.7,
    (.28, dict(p=(.0, -.03, .0), s=(5, 4, 0), look=(5, 0), L=(.09, .28, .2), A=(-.5, .4, .8), el=(1, -.3, .3))),
    (.38, dict(p=(.0, -.0, -.02), s=(-9, 4, 0), look=(-6, 0), L=(.05, .255, .15), A=(-.62, .5, .6), el=(1, -.25, .3), wind=3)),
    (.64, dict(p=(.0, -.012, -.005), pr=(1, -10, 0), s=(-4, 4, 0), look=(-10, 0), L=(.05, .25, .155), el=(1, -.25, .3), wind=5)),
    (.80, dict(p=(.0, -.06, .055), pr=(3, -18, 0), s=(8, -24, 0), look=(-1, 0), L=(.1, .28, .39), A=(.1, .5, .85), F=(0, 1, 0), el=(.7, -.6, -.2), R=(-.24, .1, .1), wind=10, tag='hit')),
    (1.10, dict(p=(.0, -.05, .05), L=(.1, .27, .39))),
    home=1.57, blade=False, jolt=0)
move('soothe', 'crook', 1.4,
    (.26, dict(p=(.0, -.07, -.01), s=(15, 0, 0), look=(20, 0), L=(.06, -.04, .26), A=(-.2, .5, .8), F=(0, .9, .4))),
    (.60, dict(p=(.0, -.035, .04), pr=(1, -14, 0), s=(1, -14, 0), look=(0, 0), L=(.07, .24, .38), A=(0, .5, .85), F=(0, .9, .4), R=(-.21, .1, .14), wind=6, tag='hit')),
    (.92, dict(p=(.0, -.03, .045), L=(.07, .25, .39))),
    home=1.28, blade=False, jolt=0)

# ---------------------------------------------------------------- crossbow and firearm, sling, spear, throw
move('loose', 'aim', 1.4,
    (.14, dict(p=(-.01, -.045, -.01))),
    (.36, dict(p=(-.01, -.065, .03), pr=(1, -40, 0), s=(9, 2, 3), look=(12, -6), nod=30, R=(-.075, .275, .19), er=(-1, -.05, -.1), W=(.02, .0, 1), go=.16, fr=(-.13, -.2, -52), step=.19)),
    (.60, dict(p=(-.01, -.065, .035), s=(10, 2, 3), look=(12, -6), nod=30, R=(-.075, .275, .19), W=(.02, .01, 1), tag='hold')),
    (.65, dict(p=(.0, -.05, -.06), pr=(-5, -50, 0), s=(-15, -8, -2), look=(-4, -4), nod=12, R=(-.09, .29, .08), W=(.02, .38, .92))),
    (.80, dict(p=(.0, -.07, -.03), pr=(-1, -43, 0), s=(1, 0, 1), look=(4, -5), nod=22, R=(-.08, .245, .17), W=(.02, .04, 1))),
    (1.0, dict(p=(.0, -.05, .0), look=(2, 0), nod=0, R=(-.06, .13, .2), W=(.06, -.08, .99))),
    home=1.28, hits=[.60], blade=False, jolt=0, lead=0)
_whirl = [(.26 + .07 * (i + 1), dict(r=(-.24 + .03 * x, .5, .02 + .03 * z), w=(x, .22, z))) for i, (x, z) in enumerate(((-1, .1), (0, 1), (1, 0), (0, -1), (-1, 0), (0, 1), (1, 0), (.1, -1)))]
move('sling_shot', 'sling', 1.6,
    (.14, dict(p=(-.02, -.06, -.02))),
    (.26, dict(p=(-.03, -.05, -.04), pr=(-1, -44, 0), s=(-6, -14, -3), look=(0, 0), r=(-.2, .42, .0), er=(-1, 0, 0), w=(-.2, .1, -1), L=(.04, .2, .36), A=(0, .8, .5))), *_whirl,
    (.87, dict(R=(-.16, .47, .17), W=(-.04, .93, -.36), fl=(.12, .4, 4), step=.2)),
    (.91, dict(p=(.0, -.1, .13), pr=(6, 0, 0), s=(16, 18, 3), look=(1, 0), R=(-.03, .3, .38), W=(.02, .5, .87), L=(.26, .04, -.02), tag='hit')),
    (1.01, dict(p=(.0, -.13, .14), pr=(8, 10, 0), s=(28, 30, 3), R=(.12, -.05, .3), W=(.5, -.7, .5))),
    (1.18, dict(p=(.0, -.12, .12), R=(.12, -.1, .24), W=(.4, -.85, .3))),
    home=1.46, blade=False, jolt=.4)
move('thrust', 'spear', 1.25,
    (.12, dict(p=(-.02, -.08, -.04))),
    (.31, dict(p=(-.035, -.125, -.11), pr=(1, -58, 0), s=(4, -16, 0), look=(1, 0), R=(-.2, .04, -.2), W=(.24, .1, .96), go=.26)),
    (.38, dict(R=(-.2, .05, -.18))),
    (.45, dict(fl=(.11, .52, 2), step=.21)),
    (.48, dict(p=(-.005, -.165, .16), pr=(7, -25, 0), s=(14, 5, 0), R=(-.19, .05, .08), W=(.155, .12, .98), go=.17, tag='hit')),
    (.53, dict(p=(.0, -.18, .2), pr=(9, -18, 0), s=(17, 9, 0), R=(-.18, .05, .2), W=(.14, .12, .98), go=.11)),
    (.63, dict(p=(.0, -.185, .205), s=(18, 10, 0), R=(-.18, .045, .21), W=(.14, .08, .98))),
    (.80, dict(p=(-.01, -.13, .1), pr=(3, -26, 0), R=(-.18, .04, .06), W=(.24, .2, .95), go=.2)),
    home=1.12, blade=False)
# from the left shoulder across to the right, the left hand always ahead on the shaft: the butt goes round outside the right hip
move('spear_sweep', 'spear', 1.4,
    (.15, dict(p=(.0, -.09, -.03), pr=(1, 0, 0), s=(6, 14, 0), R=(-.1, .06, .22), W=(.72, .38, .58), go=.17)),
    (.35, dict(p=(.03, -.12, -.05), pr=(1, 22, 0), s=(3, 40, 3), look=(1, 0), R=(.05, .12, .22), W=(.74, .5, -.3), go=.14)),
    (.46, dict(R=(-.13, .1, .3), W=(.96, .26, -.08), go=.15, fl=(.14, .42, 8), step=.21)),
    (.54, dict(p=(.0, -.15, .12), pr=(5, -30, 0), s=(12, -12, 0), look=(2, 0), R=(-.25, .06, .22), W=(.42, .08, .9), go=.16, tag='hit')),
    # the body goes round with the shaft, so that its butt stays under the right arm instead of crossing the chest
    (.63, dict(p=(-.01, -.16, .13), pr=(5, -46, 0), s=(12, -30, -2), R=(-.33, .03, .1), W=(-.5, .06, .86), go=.17)),
    (.82, dict(p=(-.015, -.15, .1), pr=(4, -50, 0), s=(10, -34, -3), R=(-.31, .05, .04), W=(-.68, .18, .71), go=.17)),
    (1.02, dict(p=(-.01, -.1, .04), pr=(2, -44, 0), s=(8, -12, 0), R=(-.24, .06, .03), W=(-.16, .36, .92), go=.18)),
    home=1.24, back=False)
# a jab at the eyes to raise the guard, then through it from below with the whole length of the body, and the point is wrenched free
move('impale', 'spear', 1.7,
    (.20, dict(p=(-.01, -.07, .04), pr=(2, -32, 0), s=(8, 0, 0), R=(-.18, .1, .06), W=(.2, .24, .95), go=.18)),
    (.44, dict(p=(-.045, -.17, -.15), pr=(2, -66, 0), s=(10, -20, 0), look=(2, 0), R=(-.2, .02, -.23), W=(.24, .06, .97), go=.27)),
    (.53, dict(p=(-.04, -.18, -.13), R=(-.2, .03, -.22))),
    (.63, dict(fl=(.11, .62, 2), step=.24)),
    (.66, dict(p=(-.01, -.2, .12), pr=(8, -34, 0), s=(15, -2, 0), R=(-.17, .06, .04), W=(.16, .08, .98), go=.2, tag='hit')),
    (.74, dict(p=(.0, -.235, .23), pr=(11, -12, 0), s=(20, 10, 0), look=(4, 0), R=(-.175, .06, .2), W=(.15, .1, .98), go=.12)),
    (1.00, dict(p=(.0, -.24, .235), s=(21, 11, 0), R=(-.175, .05, .21), W=(.15, .06, .98))),
    (1.13, dict(p=(-.01, -.19, .19), pr=(4, -34, 0), s=(6, -8, 0), look=(0, 0), R=(-.2, .06, -.06), W=(.22, .12, .97), go=.24)),
    (1.24, dict(p=(-.01, -.17, .17), pr=(3, -34, 0), s=(8, 0, 0))),
    (1.38, dict(p=(.0, -.08, .04), fl=(.11, .16, 4), step=.24)),
    home=1.54, blade=False, jolt=1.3)
move('fling', 'dart', 1.3,
    (.14, dict(p=(-.02, -.07, -.04))),
    (.36, dict(p=(-.045, -.07, -.09), pr=(-4, -62, 0), s=(-11, -24, -6), look=(-1, 0), R=(-.2, .42, -.22), W=(.06, .16, .98), L=(.04, .26, .37), A=(0, .7, .7))),
    (.47, dict(R=(-.15, .5, .06), W=(.03, .2, .98), fl=(.12, .44, 4), step=.21)),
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


# ---------------------------------------------------------------- spells: a gesture for each, let go exactly where the clip says `hit`
def spell(name, dur, *keys, **o): move(name, 'staff', dur, *keys, **{**dict(home=dur - .13, blade=False, jolt=0), **o})
up_ = dict(A=(.1, .98, .1), F=(0, .2, 1)); down_ = dict(A=(0, .2, 1), F=(0, -1, .1)); out_ = dict(A=(0, 1, -.2), F=(0, 0, 1)); cup_ = dict(A=(.1, .15, 1), F=(0, 1, -.1))
# a spark struck off the thumb and flicked away
spell('kindle', 1.05,
    (.20, dict(p=(-.01, -.03, -.02), s=(4, 12, 0), look=(8, 6), L=(.12, .22, .16), A=(-.3, .9, .2), F=(-.6, .1, .6))),
    (.32, dict(p=(-.01, -.04, -.03), pr=(0, 20, 0), s=(-2, 18, 2), look=(2, 4), L=(.2, .3, .02), A=(0, .9, -.4), F=(-.5, .2, .8), wind=3)),
    (.42, dict(p=(.0, -.05, .05), pr=(3, 2, 0), s=(9, -14, 0), look=(0, 0), L=(.09, .2, .41), A=(-.1, .1, 1), F=(0, 1, .1), fl=(.11, .15, 10), step=.15, tag='hit')),
    (.54, dict(p=(.0, -.055, .055), s=(11, -18, 0), L=(.03, .24, .4))))
# the fire is hauled up out of the stone on both sides, carried over the head and thrown down
spell('inferno', 1.95,
    (.28, dict(p=(.0, -.2, .0), pr=(5, 4, 0), s=(36, 0, 0), look=(18, 0), R=(-.3, -.05, .14), W=(-.5, .8, .3), L=(.32, -.18, .12), **cup_)),
    (.42, dict(p=(.0, -.205, .0), R=(-.31, -.04, .13), L=(.33, -.17, .11))),
    (.78, dict(p=(.0, .012, -.03), pr=(-5, 4, 0), s=(-16, 0, 0), look=(-14, 0), R=(-.24, .46, .02), W=(-.2, .97, -.12), L=(.2, .5, .02), A=(-.3, .9, -.2), F=(0, .6, .8), wind=16)),
    (.90, dict(p=(.0, .014, -.04), s=(-19, 0, 0), R=(-.23, .48, -.02), L=(.19, .51, -.03), wind=18)),
    (.98, dict(fr=(-.11, .16, -10), step=.19)),
    (1.04, dict(p=(.0, -.13, .11), pr=(9, 4, 0), s=(26, 0, 0), look=(2, 0), R=(-.2, .12, .36), W=(.08, .55, .83), L=(.12, .14, .42), **{**down_, 'F': (0, -.5, .9)}, wind=0, tag='hit')),
    (1.16, dict(p=(.0, -.16, .12), pr=(10, 4, 0), s=(33, 0, 0), look=(6, 0), R=(-.2, .0, .34), L=(.16, -.02, .4))),
    (1.42, dict(p=(.0, -.15, .11), s=(31, 0, 0), L=(.17, -.02, .38))), jolt=1.2)
# the staff touches the stone and something under it is told to rise
spell('upheaval', 1.45,
    (.26, dict(p=(-.01, -.11, .03), pr=(4, 12, 0), s=(20, 10, 0), look=(10, 0), R=(-.2, -.02, .3), W=(.3, -.35, .88), L=(.26, -.06, .0), wind=2)),
    (.42, dict(p=(-.01, -.115, .035), s=(22, 8, 0), R=(-.19, -.03, .31), W=(.32, -.42, .85))),
    (.66, dict(p=(.0, -.03, .05), pr=(0, -8, 0), s=(0, -8, 0), look=(-4, 0), R=(-.2, .3, .3), W=(.12, .84, .52), L=(.24, .16, .16), **up_, wind=9, tag='hit')),
    (.78, dict(p=(.0, -.01, .04), s=(-9, -10, 0), look=(-9, 0), R=(-.2, .4, .24), W=(.05, .98, .2), L=(.24, .24, .14))),
    (1.04, dict(p=(.0, -.01, .035), s=(-10, -10, 0), wind=11)))
# levelled like a lance and thrust from the hip with both hands
spell('frost_bolt', 1.3,
    (.16, dict(p=(-.01, -.05, -.02), pr=(0, -16, 0), s=(8, -8, 0), R=(-.2, .06, .18), W=(.2, .75, .62))),
    (.36, dict(p=(-.03, -.09, -.075), pr=(-1, -46, 0), s=(4, -24, 0), look=(1, 0), R=(-.24, .04, -.08), W=(.22, .16, .96), g=1, go=.3, wind=5)),
    (.45, dict(p=(-.03, -.095, -.08), R=(-.245, .04, -.1), fl=(.11, .3, 6), step=.19)),
    (.52, dict(p=(.0, -.12, .11), pr=(6, -16, 0), s=(15, 8, 0), look=(0, 0), R=(-.18, .1, .24), W=(.12, .16, .98), g=1, go=.22, wind=0, tag='hit')),
    (.62, dict(p=(.0, -.13, .125), s=(18, 10, 0), R=(-.17, .1, .28), W=(.12, .1, .99))),
    (.84, dict(p=(.0, -.115, .1), R=(-.18, .1, .22), W=(.12, .3, .94))), (1.0, dict(g=0)), jolt=.6)
# a handful of splinters thrown flat, from the right shoulder outwards, the back of the hand leading
spell('ice_shard', 1.25,
    (.18, dict(p=(-.01, -.04, -.01), s=(8, -14, 0), L=(-.04, .1, .26), A=(-.9, .2, .2), F=(0, 0, -1))),
    (.34, dict(p=(-.02, -.06, -.04), pr=(-1, -30, 0), s=(4, -36, -2), look=(0, 0), L=(-.2, .2, .2), A=(-.8, .5, -.1), F=(-.2, .1, -1), R=(-.27, .02, .02), wind=4)),
    (.44, dict(fl=(.13, .2, 12), step=.17)),
    (.50, dict(p=(.0, -.08, .07), pr=(4, 2, 0), s=(12, 2, 0), L=(.12, .2, .42), A=(.4, .1, .9), F=(.3, .8, -.5), wind=0, tag='hit')),
    (.60, dict(p=(.01, -.085, .07), pr=(4, 18, 0), s=(12, 26, 2), L=(.4, .2, .14), A=(.95, .1, .2), F=(.1, .8, -.6))),
    (.82, dict(p=(.01, -.075, .055), L=(.4, .16, .08))))
# the open hand finds the figure from afar, shuts on it, and is wrenched upwards
spell('glacial_prison', 1.5,
    (.28, dict(p=(.0, -.05, .04), pr=(2, -10, 0), s=(8, -16, 0), look=(0, 0), L=(.08, .16, .42), A=(0, .5, .85), F=(0, -.5, .9))),
    (.50, dict(p=(.0, -.075, .055), s=(12, -18, 0), L=(.07, .11, .43), A=(0, .7, .7), F=(0, -.2, 1), R=(-.26, .02, .1))),
    (.60, dict(p=(.0, -.12, .05), pr=(5, -10, 0), s=(20, -16, 0), look=(3, 0), L=(.1, .0, .36), A=(-.3, .6, .7), F=(0, .7, -.7))),
    (.74, dict(p=(.0, -.02, .02), pr=(-2, -4, 0), s=(-7, -8, 0), look=(-5, 0), L=(.12, .3, .3), A=(-.2, .95, .1), F=(0, 0, -1), R=(-.28, .08, .06), W=(-.2, .97, .0), wind=9, tag='hit')),
    (.86, dict(p=(.0, -.005, .015), s=(-11, -8, 0), look=(-8, 0), L=(.13, .36, .27))),
    (1.12, dict(s=(-11, -8, 0), L=(.13, .35, .27), wind=7)))
# the sky is stirred with the point of the staff until it comes down
spell('blizzard', 2.1,
    (.26, dict(p=(.0, -.07, .0), pr=(0, -12, 0), s=(12, -8, 0), look=(6, 0), R=(-.22, .1, .2), W=(-.2, .95, .2), L=(.24, .0, .14))),
    (.54, dict(p=(-.012, .01, -.01), pr=(-2, -8, 0), s=(-12, -6, -3), look=(-18, 0), R=(-.24, .5, .1), W=(-.6, .75, .3), L=(.36, .22, .06), A=(.9, .4, 0), F=(0, 1, 0), wind=12)),
    (.72, dict(p=(.0, .012, .0), R=(-.18, .52, .18), W=(.1, .72, .68))),
    (.88, dict(p=(.012, .012, -.01), pr=(-2, 6, 0), s=(-13, 6, 3), R=(-.12, .53, .12), W=(.66, .74, .1), wind=16)),
    (1.02, dict(p=(.0, .014, -.025), R=(-.17, .53, .03), W=(.1, .76, -.64), wind=20)),
    (1.14, dict(p=(-.01, .012, -.01), pr=(-1, -10, 0), s=(-9, -10, -2), look=(-10, 0), R=(-.27, .47, .1), W=(-.55, .82, .1))),
    (1.28, dict(p=(.0, -.11, .06), pr=(6, 10, 0), s=(20, 16, 0), look=(2, 0), R=(-.1, .16, .4), W=(.35, .42, .84), L=(.36, .14, .02), wind=0, tag='hit')),
    (1.40, dict(p=(.0, -.13, .06), pr=(6, 18, 0), s=(25, 26, 0), look=(4, 0), R=(-.02, .06, .38), W=(.7, .3, .65))),
    (1.62, dict(p=(.0, -.12, .055), R=(-.02, .06, .36))), jolt=.8)
# one finger writes a circle in the air, and the palm puts it on the ground
spell('trace_seal', 1.75,
    (.22, dict(p=(.0, -.03, .03), pr=(1, -8, 0), s=(6, -14, 0), look=(2, 4), L=(.1, .34, .32), A=(-.1, .5, .85), F=(-.6, -.6, .3))),
    (.36, dict(look=(4, 8), L=(.24, .24, .33))), (.48, dict(look=(8, 6), L=(.16, .1, .38))), (.60, dict(look=(6, -4), L=(.0, .16, .38))), (.72, dict(look=(2, -2), L=(.04, .32, .33))),
    (.82, dict(p=(.0, -.01, .02), s=(-4, -12, 0), look=(0, 0), L=(.12, .4, .28), **out_)),
    (.98, dict(p=(.0, -.17, .06), pr=(6, -8, 0), s=(32, -14, 0), look=(16, 0), L=(.1, -.12, .36), **down_, R=(-.24, .06, .18), tag='hit')),
    (1.10, dict(p=(.0, -.185, .06), s=(35, -14, 0), L=(.1, -.16, .35))),
    (1.36, dict(s=(34, -14, 0))), jolt=.6)
# two leaves of a door pushed together against something that does not want them shut
spell('threshold_closing', 1.8,
    (.30, dict(p=(.0, -.04, -.02), pr=(-1, 6, 0), s=(-8, 0, 0), look=(-2, 0), R=(-.4, .2, .1), W=(-.25, .96, .1), L=(.42, .2, .1), A=(.2, .9, .3), F=(-.9, 0, .4), wind=8)),
    (.48, dict(p=(.0, -.05, -.03), s=(-10, 0, 0), R=(-.41, .21, .08), L=(.43, .21, .08), fr=(-.11, .12, -10), step=.18)),
    (.74, dict(p=(.0, -.11, .06), pr=(6, 6, 0), s=(18, 0, 0), look=(4, 0), R=(-.17, .16, .38), W=(-.02, .99, .12), L=(.14, .16, .39), A=(0, 1, .1), F=(-1, 0, .1))),
    (.84, dict(p=(.0, -.12, .075), s=(21, 0, 0), R=(-.09, .15, .4), W=(.0, 1, .08), L=(.05, .15, .4), wind=0, tag='hit')),
    (.98, dict(p=(.0, -.14, .08), s=(26, 0, 0), look=(8, 0), R=(-.08, .1, .4), L=(.045, .1, .4))),
    (1.32, dict(s=(25, 0, 0))), jolt=1.1)
# all that was written is called in from both sides, gathered against the breast and opened over the board
spell('convergence', 2.3,
    (.30, dict(p=(.0, -.05, .0), s=(8, 0, 0), look=(4, 0), R=(-.36, .02, .16), W=(-.3, .94, .1), L=(.38, -.02, .16), **cup_)),
    (.56, dict(p=(.0, .0, -.01), pr=(-2, 6, 0), s=(-11, 0, 0), look=(-10, 0), R=(-.42, .3, .02), W=(-.3, .95, .0), L=(.45, .3, .02), A=(.9, .5, .1), F=(0, .8, .5), wind=12)),
    (.86, dict(p=(.0, -.12, -.01), pr=(4, 6, 0), s=(26, 0, 0), look=(22, 0), R=(-.12, .06, .24), W=(-.04, 1, .05), L=(.07, .06, .24), A=(-.6, .7, .2), F=(0, 0, -1), wind=2)),
    (1.04, dict(p=(.0, -.135, -.01), s=(29, 0, 0), R=(-.11, .05, .23), L=(.06, .05, .23))),
    (1.24, dict(p=(.0, .01, .02), pr=(-4, 6, 0), s=(-16, 0, 0), look=(-16, 0), R=(-.26, .46, .16), W=(-.2, .98, .05), L=(.28, .46, .16), **{**up_, 'F': (0, .5, .85)}, wind=18, tag='hit')),
    (1.38, dict(p=(.0, .014, .015), s=(-19, 0, 0), look=(-19, 0), R=(-.3, .48, .1), L=(.33, .47, .1))),
    (1.78, dict(s=(-18, 0, 0), wind=14)), jolt=.5)
# hauled up by threads tied to the fingers, in three pulls
spell('soot_servant', 1.85,
    (.28, dict(p=(.0, -.19, .03), pr=(5, -8, 0), s=(36, -14, 0), look=(14, 0), L=(.1, -.2, .3), **down_, R=(-.25, .04, .18), W=(-.12, .98, .12))),
    (.44, dict(p=(.0, -.15, .035), s=(27, -14, 0), L=(.09, -.05, .35), A=(0, -.5, .85), F=(0, -.85, -.5))), (.54, dict(p=(.0, -.165, .035), s=(29, -14, 0), L=(.11, -.09, .34))),
    (.68, dict(p=(.0, -.1, .035), s=(15, -14, 0), look=(6, 0), L=(.07, .1, .38))), (.78, dict(p=(.0, -.115, .035), s=(17, -14, 0), L=(.09, .06, .37), wind=6)),
    (.94, dict(p=(.0, -.01, .02), pr=(-2, -10, 0), s=(-9, -12, 0), look=(-6, 0), L=(.1, .36, .32), A=(0, -.3, .95), F=(0, -.95, -.3), R=(-.28, .1, .08), wind=12, tag='hit')),
    (1.08, dict(p=(.0, .0, .015), s=(-12, -12, 0), L=(.11, .4, .3))),
    (1.36, dict(L=(.11, .38, .3), wind=8)))
# the sleeve is drawn across the face like a curtain, and there is nobody behind it
spell('veil_of_remains', 1.4,
    (.24, dict(p=(-.01, -.08, -.01), pr=(2, -18, 0), s=(16, -24, 0), look=(12, -6), L=(-.2, -.02, .22), A=(-.7, -.4, .5), F=(0, 0, -1))),
    (.46, dict(p=(.0, -.04, .0), pr=(0, -6, 0), s=(4, -10, 0), look=(4, 0), L=(-.03, .3, .26), A=(-.8, .6, .0), F=(0, 0, -1), wind=12)),
    (.60, dict(p=(.0, -.06, .0), pr=(0, 10, 0), s=(8, 14, 0), look=(8, 8), L=(.24, .32, .2), A=(-.4, .9, .1), F=(-.5, 0, -.9), R=(-.2, .06, .22), wind=16, tag='hit')),
    (.76, dict(p=(.0, -.13, -.01), pr=(3, 14, 0), s=(24, 20, 0), look=(20, 6), L=(.3, .08, .14), A=(.2, .4, .9), F=(0, -1, .1))),
    (1.02, dict(p=(.0, -.125, -.01), s=(24, 18, 0), wind=5)))
# the fist to the heart, and what it finds there held out on the open hand
spell('ember_pact', 1.6,
    (.28, dict(p=(.0, -.04, -.01), s=(10, 2, 0), look=(24, 4), L=(.0, .13, .19), A=(-.8, .5, .2), F=(0, 0, -1))),
    (.46, dict(p=(.0, -.09, -.02), pr=(3, 6, 0), s=(22, 6, 0), look=(30, 4), L=(-.01, .11, .175))),
    (.60, dict(p=(.0, -.07, .0), s=(14, -4, 0), look=(16, 0), L=(.04, .1, .26), A=(-.4, .4, .8), F=(0, .7, -.7))),
    (.78, dict(p=(.0, -.05, .05), pr=(2, -10, 0), s=(6, -20, 0), look=(4, 0), L=(.06, .2, .42), **cup_, R=(-.27, .02, .06), wind=6, tag='hit')),
    (.92, dict(p=(.0, -.05, .055), L=(.06, .21, .425))),
    (1.22, dict(L=(.06, .2, .42), look=(2, 0))))
# the staff goes into the ground as a stake, with the weight of both shoulders behind it
spell('anchor_point', 1.5,
    (.26, dict(p=(.0, -.03, .0), pr=(0, 2, 0), s=(4, 0, 0), R=(-.08, .16, .3), W=(-.02, 1, .02), g=1, go=-.16)),
    (.46, dict(p=(.0, .014, -.01), pr=(-3, 2, 0), s=(-9, 0, 0), look=(4, 0), R=(-.07, .38, .28), W=(-.02, 1, .0), g=1, go=-.16, wind=8)),
    (.54, dict(R=(-.07, .39, .285))),
    (.62, dict(p=(.0, -.17, .04), pr=(7, 2, 0), s=(27, 0, 0), look=(16, 0), R=(-.07, .04, .34), W=(.0, 1, .02), g=1, go=-.16, wind=0, tag='hit')),
    (.74, dict(p=(.0, -.19, .045), s=(31, 0, 0), look=(20, 0))),
    (1.02, dict(p=(.0, -.18, .04), s=(29, 0, 0))), (1.2, dict(g=0)), jolt=1.5)
# space taken by two corners and folded one over the other
spell('space_fold', 1.35,
    (.24, dict(p=(.0, -.05, .02), pr=(0, -10, 0), s=(6, -4, 0), look=(2, 0), R=(-.12, .18, .32), W=(-.3, .9, .3), L=(.06, .18, .36), A=(0, .3, .95), F=(-1, 0, 0))),
    (.44, dict(p=(.0, -.03, .0), pr=(-2, 14, 0), s=(-4, 14, 0), R=(-.36, .24, .16), W=(-.5, .85, .1), L=(.4, .24, .14), A=(.8, .3, .5), F=(-.4, 0, .9), wind=7)),
    (.60, dict(p=(.0, -.12, .02), pr=(4, -10, 0), s=(18, -20, 0), look=(10, 0), R=(-.02, .06, .3), W=(-.55, .6, .55), L=(-.05, .18, .33), A=(-.9, .1, .4), F=(0, -1, .1), wind=3, tag='hit')),
    (.72, dict(p=(.0, -.15, .02), s=(24, -26, 0), look=(14, 0), L=(-.12, .12, .3))),
    (.94, dict(p=(.0, -.13, .02), s=(20, -20, 0))))
# a room is drawn where there is none: one wall, the other, the lintel; and the staff knocks to be let in
spell('impossible_chamber', 2.5,
    (.24, dict(p=(.0, -.05, .02), s=(12, -4, 0), look=(12, 8), L=(.3, -.08, .3), A=(0, .3, 1), F=(-1, 0, 0))),
    (.50, dict(p=(.0, .0, .01), s=(-6, 0, 0), look=(-10, 6), L=(.3, .44, .2), A=(0, .9, .4), F=(-1, 0, 0), wind=5)),
    (.74, dict(p=(.0, .004, .01), pr=(-1, -4, 0), s=(-7, -14, 0), look=(-10, -8), L=(-.06, .46, .22), A=(-.6, .8, .2), F=(0, -.3, .9))),
    (.98, dict(p=(.0, -.06, .02), s=(10, -20, 0), look=(8, -10), L=(-.1, .02, .34), A=(-.2, .1, 1), F=(1, 0, 0))),
    (1.18, dict(p=(.0, .012, -.01), pr=(-3, 8, 0), s=(-14, 0, 0), look=(-14, 0), R=(-.14, .46, .16), W=(.02, 1, .0), L=(.34, .3, .1), **out_, wind=12)),
    (1.28, dict(R=(-.14, .47, .17))),
    (1.36, dict(p=(.0, -.15, .03), pr=(5, 6, 0), s=(24, 0, 0), look=(8, 0), R=(-.15, -.04, .3), W=(.02, 1, .02), L=(.34, .16, .22), **out_, wind=0, tag='hit')),
    (1.50, dict(p=(.0, -.16, .03), s=(27, 0, 0), L=(.38, .2, .16))),
    (1.90, dict(p=(.0, -.14, .025), s=(20, 0, 0), look=(0, 0), L=(.4, .24, .1))), jolt=1.4)
# the plain bolt when everything is behind it: both hands on the staff, a step, and the whole back
spell('surge', 1.55,
    (.17, dict(p=(-.01, -.05, -.02), pr=(2, -16, 0), s=(10, -12, 0), look=(3, 0), R=(-.2, .0, .23), W=(-.32, .86, .4), g=0)),
    (.45, dict(p=(-.015, .004, -.06), pr=(-6, -26, 0), s=(-19, -14, -3), look=(-5, 0), R=(-.12, .51, .0), W=(-.08, .5, -.86), g=1, go=-.18, wind=12)),
    (.58, dict(R=(-.08, .45, .29), W=(-.02, .92, .4), g=1, go=-.18, fl=(.12, .32, 8), step=.2)),
    (.66, dict(p=(.0, -.11, .12), pr=(8, -6, 0), s=(19, 6, 0), look=(2, 0), R=(-.19, .16, .38), W=(.22, .28, .93), g=1, go=-.18, wind=0, tag='hit')),
    (.76, dict(p=(.0, -.13, .13), pr=(9, -4, 0), s=(23, 7, 0), R=(-.19, .12, .4), W=(.24, .16, .95), g=1)),
    (1.0, dict(p=(.0, -.12, .115), R=(-.19, .12, .38), W=(.24, .2, .95), g=1)),
    (1.22, dict(p=(.0, -.05, .05), pr=(3, 0, 0), s=(10, 0, 0), R=(-.18, .07, .28), W=(.02, .8, .6), g=0)), jolt=1.4)

# Silvia needs no weapon: what is inked on her arms goes where her arms go
E('tide_lash', 1.25, (.18, dict(p=(-.01, -.06, -.02), pr=(1, -26, 0), s=(8, -14, 0), R=(-.3, .02, .02), L=(.1, .16, .3), wind=2)), (.36, dict(p=(-.025, -.02, -.05), pr=(-3, -44, 0), s=(-12, -28, -4), look=(-2, 0), R=(-.26, .42, -.2), W=(-.2, .5, -.8), L=(.06, .18, .36), A=(0, .5, .85), wind=8)),
    (.46, dict(R=(-.24, .48, .06), W=(-.1, .95, .2), fl=(.12, .28, 6), step=.18)), (.52, dict(p=(.0, -.1, .1), pr=(6, 2, 0), s=(18, 16, 3), look=(1, 0), R=(-.04, .22, .44), W=(.1, .1, 1), L=(.28, .06, -.06), wind=0, tag='hit')), (.62, dict(p=(.0, -.13, .11), pr=(7, 14, 0), s=(27, 28, 3), R=(.18, -.06, .32), W=(.7, -.4, .5))), (.82, dict(p=(.0, -.12, .09), R=(.2, -.08, .26))), fps=FAST)
E('riptide', 1.35, (.26, dict(p=(.0, -.08, .05), pr=(5, -10, 0), s=(16, -4, 0), look=(0, 0), R=(-.12, .16, .4), W=(-.3, .9, .3), L=(.12, .16, .42), **down_)), (.42, dict(p=(.0, -.1, .08), s=(20, -4, 0), R=(-.1, .14, .43), L=(.1, .14, .45), fl=(.13, .22, 6), step=.17, tag='hit')),
    (.62, dict(p=(-.01, -.15, -.09), pr=(-4, -26, 0), s=(-8, -20, 0), look=(2, 0), R=(-.26, .0, .06), W=(.2, .6, .8), L=(.14, .02, .16), A=(-.3, .6, .7), F=(-.4, .5, -.7), wind=-6)), (.86, dict(p=(-.01, -.14, -.085), s=(-9, -20, 0))))
E('tide_break', 1.6, (.30, dict(p=(.0, -.24, .0), pr=(7, -4, 0), s=(34, 0, 0), look=(20, 0), R=(-.14, -.16, .3), W=(-.5, .4, .7), L=(.14, -.16, .3), **cup_)), (.48, dict(p=(.0, -.06, -.01), s=(4, 0, 0), look=(4, 0), R=(-.1, .12, .26), W=(-.4, .85, .3), L=(.1, .12, .26), A=(-.3, .9, .2), F=(0, 0, 1), wind=6)), (.58, dict(p=(.0, -.05, -.02), s=(0, 0, 0), R=(-.09, .14, .24), L=(.09, .14, .24))),
    (.70, dict(p=(.0, -.13, .03), pr=(3, -4, 0), s=(8, 0, 0), look=(-2, 0), R=(-.44, .16, .12), W=(-.4, .8, .4), L=(.46, .16, .12), A=(.6, .8, .1), F=(.8, 0, .6), fr=(-.2, -.12, -30), step=.17, wind=0, tag='hit')), (.82, dict(p=(.0, -.15, .03), s=(12, 0, 0), R=(-.46, .1, .06), L=(.48, .1, .06))), (1.12, dict(p=(.0, -.14, .025))), jolt=1.1, fps=FAST)
E('living_water', 1.7, (.32, dict(p=(.0, -.2, .02), pr=(6, -4, 0), s=(34, 0, 0), look=(30, 0), R=(-.06, -.2, .3), W=(-.3, .3, .9), L=(.06, -.2, .3), **cup_)), (.62, dict(p=(.0, -.03, .01), s=(4, 0, 0), look=(20, 0), R=(-.05, .14, .28), W=(-.3, .5, .8), L=(.05, .14, .28), **cup_, wind=5)), (.76, dict(p=(.0, -.025, .01), s=(2, 0, 0), look=(12, 0))),
    (.92, dict(p=(.0, -.06, .05), pr=(2, -8, 0), s=(12, -8, 0), look=(6, 0), R=(-.12, .14, .4), W=(-.4, .5, .75), L=(.12, .14, .42), A=(.1, -.2, 1), F=(0, .9, .4), wind=3, tag='hit')), (1.20, dict(p=(.0, -.06, .05), R=(-.2, .1, .38), L=(.22, .1, .4))))
E('dragon_unbound', 2.5, (.30, dict(p=(.0, -.08, .0), pr=(1, -16, 0), s=(14, -4, 0), look=(24, -14), R=(-.1, .08, .3), W=(.5, .8, .2), L=(-.02, .14, .28), A=(-.7, .1, .6), F=(0, -.8, -.5))), (.62, dict(p=(.0, -.09, .0), s=(16, 4, 0), look=(24, -6), R=(-.1, .1, .33), L=(.1, .06, .22), A=(-.7, .2, .6), F=(0, -.9, -.3), wind=4)),
    (.92, dict(p=(-.02, -.18, -.05), pr=(3, -50, 0), s=(20, -34, 0), look=(4, 0), R=(-.31, -.08, -.08), W=(-.35, .3, .88), L=(.04, .16, .36), A=(0, .4, .9), F=(0, -.3, 1), fr=(-.18, -.2, -44), step=.2, wind=-4)), (1.10, dict(p=(-.02, -.19, -.055), R=(-.33, -.09, -.1), wind=-8)), (1.18, dict(fl=(.12, .3, 4), step=.2)),
    (1.26, dict(p=(.0, -.09, .13), pr=(4, 4, 0), s=(8, 22, 3), look=(-4, 0), R=(-.02, .32, .44), W=(.2, .9, .3), L=(.28, .04, -.12), A=(.2, -.3, -.9), wind=10, tag='hit')), (1.42, dict(p=(.0, -.07, .12), s=(0, 26, 4), look=(-10, 0), R=(.0, .44, .36), W=(.1, .7, -.6))), (1.84, dict(p=(.0, -.075, .11), s=(1, 25, 4), R=(.0, .43, .35), wind=12)), jolt=1.4, fps=FAST, home=2.34)
E('maelstrom', 2.2, (.26, dict(p=(.0, -.12, .0), pr=(3, 12, 0), s=(18, 14, 0), look=(8, 0), R=(-.1, .0, .3), W=(-.3, .6, .7), L=(.34, .02, .1), **down_)), (.50, dict(p=(-.015, -.06, .0), pr=(1, -20, 0), s=(4, -26, -4), look=(0, 0), R=(-.4, .14, .04), W=(-.6, .7, .2), L=(.02, .16, .36), A=(-.8, .2, .5), F=(0, -1, .1), wind=8)),
    (.76, dict(p=(.015, -.02, .0), pr=(-1, 20, 0), s=(-4, 26, 4), look=(-6, 0), R=(-.02, .3, .34), W=(.3, .8, .4), L=(.4, .3, .02), A=(.9, .3, .1), F=(0, -.9, .3), wind=14)), (1.00, dict(p=(-.012, .0, -.01), pr=(-3, -14, 0), s=(-12, -16, -3), look=(-14, 0), R=(-.34, .46, .02), W=(-.4, .9, .0), L=(.08, .48, .22), A=(-.3, .9, .2), F=(0, -.4, .9), wind=18)), (1.14, dict(p=(.0, .008, -.015), pr=(-4, 0, 0), s=(-16, 0, 0), R=(-.2, .53, .04), L=(.2, .53, .06))),
    (1.26, dict(p=(.0, -.2, .05), pr=(8, -2, 0), s=(32, 0, 0), look=(10, 0), R=(-.12, .0, .4), W=(-.3, .3, .9), L=(.12, .0, .42), **down_, wind=0, tag='hit')), (1.38, dict(p=(.0, -.23, .05), s=(37, 0, 0), look=(14, 0), R=(-.14, -.12, .36), L=(.14, -.12, .38))), (1.72, dict(p=(.0, -.22, .045))), jolt=1.4, fps=FAST, home=2.06)
E('leviathan_bite', 1.45, (.24, dict(p=(-.01, -.06, -.04), pr=(-2, -14, 0), s=(-4, -4, 0), R=(-.24, -.1, .16), W=(-.5, .2, .8), L=(.16, .36, .14), A=(0, .8, .6), F=(0, -.5, .85))), (.46, dict(p=(-.015, -.05, -.07), pr=(-5, -20, 0), s=(-14, -6, 0), look=(-3, 0), R=(-.22, -.16, .2), W=(-.5, .0, .85), L=(.12, .5, .08), A=(0, .7, .7), F=(0, -.7, .7), wind=8)), (.55, dict(fl=(.12, .32, 6), step=.19)),
    (.62, dict(p=(.0, -.14, .15), pr=(9, -8, 0), s=(20, 0, 0), look=(1, 0), R=(-.05, .1, .42), W=(-.8, .1, .5), L=(.05, .19, .44), A=(-.1, .1, 1), F=(0, -1, .1), wind=0, tag='hit')), (.70, dict(p=(.0, -.15, .16), R=(-.03, .11, .43), L=(.03, .17, .445))), (.86, dict(p=(-.01, -.12, .06), pr=(3, -26, 0), s=(8, -22, -4), R=(-.14, .06, .3), L=(-.06, .14, .3))), jolt=1.2, fps=FAST)
E('scale_skin', 1.5, (.30, dict(p=(.0, -.1, .0), pr=(4, -6, 0), s=(20, 0, 0), look=(20, 0), R=(.05, .16, .25), W=(.6, .75, .1), L=(-.05, .2, .29), A=(-.6, .8, .0), F=(0, 0, -1))), (.50, dict(p=(.0, -.13, .0), s=(25, 0, 0), look=(24, 0), R=(.06, .15, .23), L=(-.06, .19, .27), wind=3)), (.68, dict(p=(.0, -.05, .02), pr=(-2, -6, 0), s=(-10, 0, 0), look=(-4, 0), R=(-.32, -.04, .1), W=(-.1, .5, .85), L=(.32, -.04, .1), A=(.1, .2, .95), F=(-.9, .1, 0), fr=(-.19, -.1, -28), step=.17, wind=9, tag='hit')), (.82, dict(p=(.0, -.06, .02), s=(-13, 0, 0), look=(-7, 0), R=(-.34, -.06, .06), L=(.34, -.06, .06))), (1.10, dict(s=(-12, 0, 0))), jolt=.8, fps=FAST)
E('storm_skin', 1.55, (.28, dict(p=(.0, -.06, .0), s=(12, 0, 0), look=(16, 0), R=(-.03, .1, .28), W=(-.2, .9, .3), L=(.05, .1, .29), A=(-.7, .7, .1), F=(-.7, 0, -.4))), (.44, dict(p=(.0, -.1, -.01), pr=(3, -10, 0), s=(20, 0, 0), look=(20, 0), R=(-.02, .09, .26), L=(.04, .09, .27))), (.52, dict(p=(.0, -.11, -.01), R=(-.02, .08, .25))),
    (.72, dict(p=(.0, .012, -.01), pr=(-4, -8, 0), s=(-19, 0, 0), look=(-26, 0), R=(-.38, .38, .0), W=(-.5, .85, .0), L=(.4, .38, .0), A=(.6, .8, .0), F=(0, .3, .95), wind=18, tag='hit')), (.90, dict(p=(.0, .014, -.015), s=(-21, 0, 0), R=(-.39, .4, -.03), L=(.41, .4, -.03))), (1.16, dict(s=(-20, 0, 0), wind=14)), fps=FAST)

# those who pray do it with whatever they carry: mace, hammer or crook stays in the right hand
E('pray', 1.8, (.30, dict(p=(.0, -.04, .0), s=(10, 0, 0), look=(20, 0), L=(.03, .24, .24), A=(-.2, .95, .2), F=(-.9, 0, -.2), R=(-.09, .12, .26), W=(-.02, .99, .1))), (.62, dict(p=(.0, -.09, -.01), pr=(3, -8, 0), s=(24, 0, 0), look=(32, 0), L=(.02, .27, .19), R=(-.08, .14, .24))), (.90, dict(p=(.0, -.035, .04), pr=(1, -14, 0), s=(2, -14, 0), look=(2, 0), L=(.08, .24, .4), **cup_, R=(-.24, .02, .12), W=(-.05, .96, .25), wind=6, tag='hit')), (1.10, dict(p=(.0, -.03, .045), L=(.08, .27, .4))), (1.36, dict(L=(.08, .26, .4))))
E('bulwark', 1.5, (.26, dict(p=(-.01, -.07, -.02), pr=(0, -20, 0), s=(8, -26, 0), L=(-.14, .12, .24), A=(-.4, .8, .3), F=(.2, 0, -1), R=(-.26, .02, .1))), (.42, dict(fl=(.13, .26, 6), step=.18)), (.58, dict(p=(.0, -.13, .08), pr=(6, -10, 0), s=(14, -8, 0), look=(0, 0), L=(.1, .22, .42), **out_, R=(-.26, -.02, .0), wind=5, tag='hit')), (.72, dict(p=(.0, -.14, .09), s=(16, -4, 0), L=(.16, .23, .41))), (1.06, dict(p=(.0, -.135, .085), L=(.2, .22, .39))), jolt=.8, fps=FAST)
E('sear', 1.6, (.26, dict(p=(-.01, -.07, -.01), pr=(1, -18, 0), s=(10, -8, 0), look=(4, 0), R=(-.2, .06, .18), W=(-.1, .95, .2), L=(.1, .12, .26))), (.56, dict(p=(-.01, .012, -.02), pr=(-4, -22, 0), s=(-16, -8, -2), look=(-22, 0), R=(-.16, .54, .02), W=(.0, 1, -.05), L=(.22, .22, .18), **up_, wind=12)), (.68, dict(R=(-.16, .55, .03), fl=(.12, .26, 6), step=.18)),
    (.80, dict(p=(.0, -.09, .1), pr=(5, -6, 0), s=(14, 10, 0), look=(0, 0), R=(-.06, .26, .42), W=(.04, .3, .95), L=(.28, .06, -.02), wind=0, tag='hit')), (.94, dict(p=(.0, -.095, .105), R=(-.05, .25, .43), W=(.04, .22, .97))), (1.22, dict(p=(.0, -.09, .1), R=(-.05, .24, .42), W=(.04, .3, .95))), jolt=.7, fps=FAST)
E('sunrise', 2.4, (.36, dict(p=(.0, -.3, .02), pr=(8, -6, 0), s=(34, 0, 0), look=(34, 0), L=(.1, -.14, .3), **cup_, R=(-.12, -.06, .28), W=(-.02, .97, .2), **low)), (.66, dict(p=(.0, -.31, .02), s=(37, 0, 0), look=(36, 0))), (.96, dict(p=(.0, -.12, .02), s=(6, 0, 0), look=(4, 0), L=(.2, .14, .32), R=(-.24, .14, .24), fl=U['FL'], fr=U['FR'], step=.28, wind=8)),
    (1.24, dict(p=(.0, .014, -.01), pr=(-5, -4, 0), s=(-20, 0, 0), look=(-30, 0), L=(.36, .44, .04), A=(.4, .9, .1), F=(0, .5, .85), R=(-.32, .46, .04), W=(-.15, .98, .05), wind=18, tag='hit')), (1.44, dict(s=(-22, 0, 0), L=(.4, .44, .0), R=(-.36, .46, .0))), (1.86, dict(s=(-21, 0, 0), wind=14)))
E('aegis', 1.7, (.30, dict(p=(.0, -.1, .0), pr=(3, -6, 0), s=(18, 0, 0), look=(16, 0), R=(-.03, .1, .3), W=(.0, 1, .05), L=(.0, .16, .35), A=(-.8, .5, .2), F=(0, 0, -1))), (.54, dict(p=(.0, -.13, .0), s=(23, 0, 0), look=(20, 0), R=(-.03, .08, .29), L=(-.02, .14, .34))), (.72, dict(p=(.0, -.03, .02), pr=(-2, -8, 0), s=(-9, 0, 0), look=(-6, 0), R=(-.36, .24, .16), W=(-.3, .95, .1), L=(.36, .22, .2), **out_, wind=9, tag='hit')), (.88, dict(p=(.0, -.025, .02), s=(-12, 0, 0), R=(-.38, .26, .12), L=(.39, .24, .15))), (1.24, dict(s=(-11, 0, 0), wind=6)))
E('anoint', 1.8, (.24, dict(p=(.0, -.03, .02), s=(4, -8, 0), look=(0, 0), L=(.07, .38, .32), A=(0, .8, .6), F=(-.3, -.3, .9))), (.42, dict(s=(9, -8, 0), look=(5, 0), L=(.07, .12, .4), A=(0, .5, .85))), (.58, dict(L=(-.04, .27, .38), look=(0, -4))), (.74, dict(L=(.2, .27, .38), look=(0, 4))), (.94, dict(p=(.0, -.05, .05), pr=(1, -14, 0), s=(6, -18, 0), look=(4, 0), L=(.06, .28, .42), **down_, wind=5, tag='hit')), (1.10, dict(p=(.0, -.055, .055), L=(.06, .25, .43))), (1.40, dict(L=(.06, .25, .43))))
E('wash', 1.7, (.30, dict(p=(.0, .0, -.01), pr=(-2, -8, 0), s=(-10, 0, 0), look=(-12, 0), L=(.18, .46, .14), A=(-.3, .9, .2), F=(0, 0, -1), R=(-.22, .34, .14), W=(-.1, .98, .1), wind=5)), (.62, dict(p=(.0, -.12, .0), pr=(4, -6, 0), s=(26, 0, 0), look=(24, 0), L=(.1, .0, .24), A=(-.3, -.4, .85), F=(0, -.8, -.5), R=(-.16, .0, .2), W=(-.05, .95, .3), wind=0)), (.80, dict(p=(.0, -.07, .02), pr=(0, -8, 0), s=(4, 0, 0), look=(0, 0), L=(.44, .1, .12), A=(.9, .1, .3), F=(0, .3, .95), R=(-.36, .1, .1), W=(-.4, .9, .1), wind=10, tag='hit')), (.96, dict(p=(.0, -.06, .02), s=(-2, 0, 0), L=(.46, .16, .04), R=(-.37, .14, .05))), (1.24, dict(wind=7)))
E('steady', 1.6, (.34, dict(p=(.0, -.03, .02), s=(3, -8, 0), look=(2, 0), L=(.1, .28, .32), **out_)), (.62, dict(p=(.0, -.06, .045), pr=(1, -14, 0), s=(7, -16, 0), look=(3, 0), L=(.06, .22, .42), A=(0, .2, 1), F=(0, -1, .1), wind=3, tag='hit')), (.90, dict(p=(.0, -.075, .05), s=(9, -16, 0), L=(.06, .14, .42))), (1.24, dict(p=(.0, -.075, .05), L=(.06, .13, .42))))
E('lantern', 1.8, (.30, dict(p=(.0, -.07, .0), s=(12, 0, 0), look=(8, 0), R=(-.14, .06, .26), W=(.0, .99, .1), L=(.12, .06, .26))), (.70, dict(p=(.0, .012, .01), pr=(-2, -14, 0), s=(-9, -4, 0), look=(-14, 0), R=(-.12, .53, .16), W=(.02, 1, .02), L=(.3, .16, .24), A=(.4, .5, .75), F=(0, .8, .5), wind=9, tag='hit')), (.94, dict(R=(-.12, .545, .15), L=(.36, .18, .18), A=(.7, .4, .5))), (1.38, dict(R=(-.12, .535, .15), look=(-8, 0), wind=6)))
E('shepherd', 1.7, (.28, dict(p=(-.01, -.05, -.02), pr=(0, -4, 0), s=(4, 16, 0), look=(0, 14), R=(-.18, .3, .16), W=(-.05, .98, .15), L=(.34, .1, .02), **cup_)), (.46, dict(fl=(.12, .28, 4), step=.19)), (.64, dict(p=(.0, -.07, .1), pr=(3, -18, 0), s=(4, -16, 0), look=(0, 0), R=(-.14, .48, .14), W=(.0, .96, .25), L=(.12, .24, .4), A=(-.1, .3, .95), F=(0, 1, -.2), wind=8, tag='hit')), (.82, dict(p=(.0, -.065, .105), L=(.04, .28, .39))), (1.20, dict(p=(.0, -.065, .1), L=(.04, .27, .38), wind=6)))
E('drum', 1.7, (.18, dict(p=(.0, -.01, .0), s=(-4, 0, 0), look=(-2, 0), R=(-.17, .16, .24), W=(.0, 1, .02), L=(.2, .1, .18))), (.32, dict(p=(.0, -.09, .01), s=(12, 0, 0), look=(4, 0), R=(-.17, -.04, .26), tag='hit')), (.50, dict(p=(.0, -.01, .0), s=(-5, 0, 0), look=(-3, 0), R=(-.17, .17, .24))), (.64, dict(p=(.0, -.095, .01), s=(13, 0, 0), look=(4, 0), R=(-.17, -.04, .26))),
    (.84, dict(p=(.0, .01, .0), pr=(-2, -10, 0), s=(-10, 0, 0), look=(-6, 0), R=(-.17, .28, .22), L=(.18, .34, .24), A=(0, .9, .3), F=(-.8, 0, .3))), (.98, dict(p=(.0, -.13, .02), s=(20, 0, 0), look=(4, 0), R=(-.17, -.06, .27), L=(.22, .1, .34), A=(0, .5, .85), F=(0, 0, 1), fl=(.12, .2, 8), step=.16)), (1.22, dict(p=(.0, -.12, .02), s=(18, 0, 0))), hits=[.98, .32, .64], jolt=1, fps=FAST)
E('halt', 1.3, (.24, dict(p=(.0, -.03, .01), s=(0, -20, 0), look=(0, 0), L=(-.12, .32, .24), A=(-.6, .8, .1), F=(0, -.9, .3))), (.36, dict(L=(-.13, .33, .23))), (.46, dict(p=(.0, -.07, .04), pr=(2, 0, 0), s=(7, 6, 0), L=(.2, .2, .4), A=(.4, .1, .9), F=(0, -1, .1), wind=4, tag='hit')), (.58, dict(p=(.0, -.075, .04), s=(8, 16, 0), L=(.42, .17, .16), A=(.95, .1, .2))), (.86, dict(L=(.42, .16, .14))), fps=FAST)
E('conduct', 2.2, (.28, dict(p=(.0, -.06, .0), s=(12, 0, 0), look=(4, 0), L=(.18, .06, .34), **down_, R=(-.18, .06, .3), W=(-.1, .8, .6))), (.54, dict(p=(-.012, -.02, .0), s=(-2, -8, -3), look=(-4, -8), L=(.1, .3, .36), R=(-.32, .28, .2), W=(-.3, .9, .3), wind=5)), (.80, dict(p=(.012, -.05, .0), s=(5, 8, 3), look=(-2, 8), L=(.36, .14, .22), R=(-.12, .14, .34), W=(.1, .8, .6))), (1.10, dict(p=(.0, .014, .0), pr=(-4, -6, 0), s=(-17, 0, 0), look=(-20, 0), L=(.34, .47, .1), A=(.3, .9, .2), F=(0, .6, .8), R=(-.3, .48, .08), W=(-.2, .97, .05), wind=16, tag='hit')), (1.30, dict(s=(-19, 0, 0), L=(.36, .48, .06), R=(-.32, .49, .04))), (1.70, dict(s=(-18, 0, 0), wind=12)))
E('beacon', 1.5, (.26, dict(p=(-.01, -.15, .0), pr=(4, 4, 0), s=(24, 14, 0), look=(12, 0), L=(.2, -.16, .16), **cup_)), (.38, dict(p=(-.01, -.155, .0), L=(.2, -.17, .15))), (.54, dict(p=(.0, .014, .0), pr=(-4, -10, 0), s=(-18, -10, 0), look=(-30, 0), L=(.14, .56, .12), A=(0, 1, .1), F=(0, .3, .95), wind=12, tag='hit')), (.68, dict(L=(.15, .57, .08), s=(-20, -10, 0))), (1.06, dict(L=(.16, .55, .08), look=(-32, 0), wind=8)), fps=FAST)
E('usher', 1.8, (.30, dict(p=(.0, -.03, .01), s=(4, -10, 0), look=(4, 0), L=(-.02, .14, .28), A=(-.7, .4, .6), F=(0, .4, -.9))), (.66, dict(p=(-.01, -.09, .0), pr=(3, 6, 0), s=(20, 16, 0), look=(10, 10), L=(.4, .08, .22), A=(.7, .0, .7), F=(0, 1, .1), fr=(-.12, -.12, -20), step=.18, wind=5, tag='hit')), (.88, dict(p=(-.01, -.095, .0), s=(22, 18, 0), look=(8, 14), L=(.43, .06, .16))), (1.30, dict(s=(21, 17, 0), look=(4, 12))))
E('circle', 2.0, (.28, dict(p=(.0, -.14, .01), pr=(3, -24, 0), s=(26, -28, 0), look=(20, -16), L=(-.16, -.1, .34), A=(-.4, -.4, .85), F=(0, -1, 0))), (.56, dict(p=(.0, -.17, .02), pr=(4, -6, 0), s=(32, -4, 0), look=(22, 0), L=(.1, -.18, .4), A=(.1, -.5, .85), wind=3)), (.84, dict(p=(.0, -.15, .01), pr=(3, 14, 0), s=(28, 26, 0), look=(18, 18), L=(.36, -.12, .26), A=(.7, -.4, .6), wind=6)),
    (1.06, dict(p=(.0, -.02, .0), pr=(-2, -4, 0), s=(-7, 0, 0), look=(-6, 0), L=(.24, .34, .28), A=(.1, .7, .7), F=(0, 1, -.2), R=(-.26, .12, .1), wind=9, tag='hit')), (1.26, dict(p=(.0, -.01, .0), s=(-10, 0, 0), L=(.24, .39, .26))), (1.56, dict(L=(.24, .38, .26))))
E('shroud', 1.6, (.32, dict(p=(.0, .0, .0), pr=(-2, -10, 0), s=(-9, -8, 0), look=(-20, 0), L=(.12, .5, .22), A=(0, .8, .6), F=(0, .2, 1), wind=6)), (.50, dict(L=(.12, .51, .22), A=(-.3, .8, .5))), (.68, dict(p=(.0, -.14, .02), pr=(4, -12, 0), s=(24, -12, 0), look=(8, 0), L=(.08, .04, .34), A=(-.4, .3, .85), F=(0, -.9, -.3), wind=0, tag='hit')), (.82, dict(p=(.0, -.16, .02), s=(29, -12, 0), L=(.1, -.06, .3))), (1.14, dict(p=(.0, -.15, .02), look=(4, 0))), fps=FAST)
E('cover_tracks', 1.5, (.26, dict(p=(.0, -.12, .02), pr=(4, -18, 0), s=(24, -18, 0), look=(8, -8), L=(-.06, -.06, .36), **down_)), (.52, dict(p=(.0, -.15, -.01), pr=(4, 14, 0), s=(26, 24, 0), look=(18, 26), L=(.36, -.08, .12), A=(.6, -.2, -.6), F=(0, -.9, .3), wind=10, tag='hit')), (.70, dict(p=(.0, -.14, -.02), pr=(3, 22, 0), s=(22, 34, 0), look=(16, 34), L=(.36, -.04, -.12))), (.98, dict(p=(.0, -.1, .0), pr=(2, 0, 0), s=(16, 4, 0), look=(0, 0), L=(.22, .02, .1))))
E('earth', 1.9, (.34, dict(p=(.0, -.31, .03), pr=(11, -4, 0), s=(36, 0, 0), look=(24, 0), L=(.1, -.2, .33), **down_, R=(-.2, .0, .16), **low)), (.62, dict(p=(.0, -.33, .035), s=(41, 0, 0), look=(30, 0), L=(.1, -.25, .33), tag='hit')), (.90, dict(p=(.0, -.33, .035), s=(41, 0, 0), look=(22, 14))), (1.20, dict(s=(39, 0, 0), look=(12, -12))), home=1.76)

# ---------------------------------------------------------------- what only the enemies do (foe-moves.ts): each of the great ones and of the sorcerers hits its own way
# the smith: the hammer goes up on both arms over an open back, drops straight, and bounces off the iron
move('forge', 'axe', 1.6,
    (.18, dict(p=(-.02, -.13, -.02), pr=(6, -16, 0), s=(24, 0, 0), look=(4, 0), R=(-.14, -.1, .3), W=(-.2, .35, .9), go=-.18)),
    (.46, dict(p=(-.01, .02, -.05), pr=(-9, -14, 0), s=(-20, -4, -2), look=(-4, 0), R=(-.06, .53, -.02), W=(-.02, .3, -.95), go=-.19, wind=8)),
    (.54, dict(p=(-.01, .022, -.05), R=(-.06, .54, -.04), W=(-.02, .22, -.97))),
    (.63, dict(p=(-.01, -.03, .1), R=(-.03, .48, .32), W=(-.02, .95, .3), fl=(.15, .5, 8), step=.24)),
    (.70, dict(p=(.0, -.19, .23), pr=(11, -4, 0), s=(24, 2, 0), look=(5, 0), R=(-.03, .06, .49), W=(.02, .06, 1), wind=0, tag='hit')),
    (.80, dict(p=(.0, -.16, .21), pr=(8, -5, 0), s=(16, 2, 0), look=(3, 0), R=(-.04, .2, .44), W=(-.02, .62, .78))),  # the bounce
    (.93, dict(p=(.0, -.2, .22), pr=(10, -4, 0), s=(24, 3, 0), look=(8, 0), R=(-.04, .0, .44), W=(.02, .06, 1))),
    (1.06, dict(p=(.0, -.19, .21), R=(-.04, .02, .43), W=(.02, .1, .99))),
    home=1.46, jolt=1.6)
# whatever is long and heavy brought back the way it came, from the left hip up to the enemy's ribs
move('backhand', 'axe', 1.5,
    (.16, dict(p=(.02, -.1, -.03), pr=(3, 0, 0), s=(14, 10, 0), look=(2, 0), r=(-.02, .0, .3), w=(.6, .2, .77), go=-.18)),
    (.40, dict(p=(.05, -.16, -.07), pr=(4, 42, -2), s=(16, 36, 5), look=(2, 0), R=(.14, -.02, .22), W=(.72, -.12, -.68), go=-.17, fl=(.17, .2, 24), step=.16)),
    (.53, dict(R=(.1, .0, .36), W=(.98, -.05, .2), fr=(-.13, .3, -20), step=.27)),
    (.60, dict(p=(.0, -.13, .17), pr=(4, -14, 0), s=(10, -8, 0), look=(1, 0), R=(-.12, .1, .45), W=(.06, .04, 1), tag='hit')),
    (.70, dict(p=(-.02, -.09, .16), pr=(0, -40, 0), s=(2, -34, -4), look=(-2, -4), R=(-.32, .22, .3), W=(-.8, .42, .43), g=0, L=(.1, .16, .4), A=(-.2, .4, .9))),
    (.86, dict(p=(-.03, -.08, .13), pr=(-1, -48, 0), s=(0, -40, -5), R=(-.36, .27, .14), W=(-.86, .5, -.06), L=(.12, .1, .34))),
    (1.10, dict(p=(-.01, -.1, .06), pr=(1, -32, 0), s=(6, -14, 0), R=(-.24, .14, .2), W=(-.7, .7, .2), L=(.08, .06, .26), fr=(-.19, -.13, -38), step=.28)),
    home=1.36, back=False, jolt=1.3)
# the brute does not aim: bent double, he throws the iron over his shoulder like a sack
move('clobber', 'axe', 1.55,
    (.20, dict(p=(-.03, -.16, -.05), pr=(8, -46, 0), s=(30, -22, 0), look=(8, 0), R=(-.26, -.14, .12), W=(-.5, -.7, .1), go=-.18)),
    (.44, dict(p=(-.05, -.1, -.08), pr=(0, -58, 4), s=(6, -34, -12), look=(0, 0), R=(-.32, .36, -.16), W=(-.5, .2, -.84), go=-.17)),
    (.57, dict(p=(-.02, -.08, .1), R=(-.24, .46, .16), W=(-.5, .84, .1), fl=(.19, .56, 14), step=.28)),
    (.64, dict(p=(.02, -.22, .26), pr=(13, 0, -4), s=(28, 14, 6), look=(6, 0), R=(-.02, .08, .47), W=(.1, .0, 1), tag='hit')),
    (.74, dict(p=(.04, -.31, .27), pr=(16, 14, -6), s=(42, 24, 8), look=(16, 4), R=(.12, -.24, .38), W=(.5, -.55, .67))),
    (.98, dict(p=(.04, -.3, .26), s=(40, 24, 8), look=(4, 0), R=(.13, -.23, .36), W=(.52, -.5, .69))),
    (1.20, dict(p=(.01, -.2, .12), pr=(8, -8, 0), s=(28, 2, 0), R=(-.06, -.12, .32), W=(-.1, .2, .97))),
    home=1.42, back=False, jolt=1.9)
# the king's cut from below: the blade trails on the left, and rises through the enemy as he walks in
move('rising', 'axe', 1.45,
    (.18, dict(p=(.02, -.1, -.03), pr=(2, 2, 0), s=(10, 12, 0), look=(2, 0), R=(-.02, .06, .3), W=(.5, .5, .7), go=-.18)),
    (.40, dict(p=(.04, -.18, -.06), pr=(5, 40, 0), s=(16, 30, 3), look=(2, 0), R=(.12, -.06, .25), W=(.55, -.62, -.56), g=0, L=(.27, .02, .04), A=(.2, .3, .9))),
    (.50, dict(R=(.05, -.1, .42), W=(.5, -.86, .1), L=(.3, .02, .06), fr=(-.12, .36, -22), step=.26)),
    (.57, dict(p=(.0, -.11, .2), pr=(1, -4, 0), s=(4, 0, 0), look=(0, 0), R=(-.09, .08, .48), W=(-.02, .06, 1), L=(.28, .06, .14), tag='hit')),
    (.67, dict(p=(-.02, -.03, .19), pr=(-5, -30, 0), s=(-10, -26, -5), look=(-3, 0), R=(-.24, .44, .3), W=(-.44, .88, .15), L=(.2, .1, .28))),
    (.82, dict(p=(-.03, -.02, .17), pr=(-6, -38, 0), s=(-12, -32, -6), R=(-.3, .5, .12), W=(-.6, .74, -.3), L=(.16, .08, .3))),
    (1.06, dict(p=(-.01, -.07, .07), pr=(0, -30, 0), s=(2, -10, 0), R=(-.22, .24, .2), W=(-.6, .78, .15), L=(.1, .06, .25), fr=(-.19, -.13, -38), step=.28)),
    home=1.32, back=False, jolt=1.1)
# and from above, with one hand and no hurry: the arm of somebody who has never had to strike twice
move('kingscut', 'axe', 1.6,
    (.20, dict(p=(-.02, -.05, -.02), pr=(0, -34, 0), s=(2, -14, 0), look=(-2, 0), R=(-.3, .1, .16), W=(-.6, .78, .1), g=0, L=(.17, .02, .24), A=(-.2, .6, .7))),
    (.46, dict(p=(-.02, .012, -.05), pr=(-4, -54, 0), s=(-8, -28, -8), look=(-4, 0), R=(-.27, .47, -.1), W=(-.5, .5, -.7), L=(.12, .2, .38), A=(0, .5, .85), wind=8)),
    (.56, dict(R=(-.27, .44, .14), W=(-.62, .78, .05), fl=(.15, .5, 8), step=.26)),
    (.63, dict(p=(.0, -.16, .22), pr=(6, -10, 0), s=(12, 16, 2), look=(2, 0), R=(-.14, .13, .48), W=(.04, .02, 1), L=(.3, .06, -.1), A=(.4, .6, -.4), wind=0, tag='hit')),
    (.74, dict(p=(.01, -.2, .24), pr=(8, 6, 0), s=(18, 34, 3), look=(4, 0), R=(.1, -.12, .4), W=(.66, -.4, .63), L=(.32, .02, -.18))),
    (.98, dict(p=(.01, -.19, .23), R=(.12, -.12, .37), W=(.72, -.34, .6), look=(-3, 0))),
    (1.22, dict(p=(.0, -.11, .08), pr=(2, -20, 0), s=(8, -4, 0), look=(0, 0), R=(-.16, .08, .3), W=(-.2, .7, .68), L=(.16, .08, .2), A=(-.2, .5, .84), g=.3)),
    home=1.48, back=False, jolt=1)
# the paladin's: the blade wheels flat over the head, and comes in from the side nobody was watching
move('moulinet', 'axe', 1.55,
    (.18, dict(p=(-.02, -.08, -.03), pr=(1, -34, 0), s=(6, -16, 0), look=(1, 0), R=(-.24, .16, .16), W=(-.7, .7, .1), go=-.17)),
    (.33, dict(p=(-.02, -.02, -.03), pr=(-2, -34, 0), s=(-6, -14, -3), R=(-.27, .47, .1), W=(-.94, .34, -.05), g=0, L=(.2, .1, .22), A=(0, .5, .85))),
    (.42, dict(p=(-.01, -.01, -.01), pr=(-3, -14, 0), s=(-8, 2, 0), R=(-.29, .54, .1), W=(-.55, .45, -.7), L=(.27, .12, .14), wind=8)),
    (.50, dict(p=(.0, -.03, .03), pr=(-2, 8, 0), s=(-5, 16, 2), R=(-.2, .55, .22), W=(.5, .5, -.7), fl=(.16, .4, 12), step=.23)),
    (.57, dict(p=(.02, -.09, .11), pr=(2, 16, 0), s=(5, 22, 4), R=(-.0, .36, .44), W=(.96, .22, .16), L=(.32, .1, .02))),
    (.63, dict(p=(.0, -.16, .17), pr=(5, -2, 0), s=(12, 4, 0), look=(2, 0), R=(-.2, .12, .48), W=(.12, .02, 1), L=(.3, .08, -.1), A=(.4, .7, -.2), wind=0, tag='hit')),
    (.73, dict(p=(-.02, -.17, .17), pr=(5, -30, 0), s=(12, -28, -3), look=(2, -4), R=(-.3, .02, .32), W=(-.84, -.1, .52))),
    (.92, dict(p=(-.02, -.15, .14), pr=(4, -38, 0), s=(10, -32, -3), R=(-.33, .04, .18), W=(-.96, .22, .0), L=(.24, .08, .08), A=(0, .5, .85))),
    (1.14, dict(p=(-.01, -.1, .05), pr=(2, -30, 0), s=(8, -12, 0), look=(1, 0), R=(-.22, .08, .22), W=(-.7, .66, .25), L=(.12, .08, .22), g=.3)),
    home=1.42, back=False, jolt=1)
# or straight in, the whole length of the arm and of the sword behind one point
move('glide', 'axe', 1.45,
    (.16, dict(p=(-.01, -.1, -.03), pr=(2, -34, 0), s=(8, -12, 0), look=(1, 0), R=(-.18, .06, .2), W=(-.2, .3, .93), go=-.17)),
    (.40, dict(p=(-.03, -.16, -.1), pr=(3, -68, 0), s=(8, -30, -3), look=(1, 0), R=(-.27, .2, -.12), W=(.2, .02, .98), g=0, E=(-.6, .8, 0), L=(.02, .22, .4), A=(-.2, .6, .78))),
    (.52, dict(R=(-.24, .19, .16), W=(.1, .02, .99), fl=(.14, .62, 4), step=.25)),
    (.56, dict(p=(.0, -.21, .29), pr=(9, -22, 0), s=(16, 14, 0), look=(2, 0), R=(-.1, .16, .5), W=(.02, -.02, 1), L=(.32, .14, -.22), A=(.3, .6, -.7), tag='hit')),
    (.66, dict(p=(.0, -.235, .33), pr=(11, -16, 0), s=(20, 22, 0), R=(-.07, .15, .52), W=(.02, -.02, 1))),
    (.86, dict(p=(.0, -.23, .32), R=(-.08, .15, .5), W=(.03, .0, 1))),
    (1.06, dict(p=(-.01, -.14, .1), pr=(3, -34, 0), s=(8, -14, 0), R=(-.2, .1, .22), W=(-.3, .6, .74), L=(.16, .1, .2), A=(-.2, .5, .84), fl=(.15, .14, 8), step=.27)),
    home=1.33, back=False, jolt=.9)
# all of it from the waist: the head goes out flat behind the shoulder, comes round at the height of the ribs and carries them half way about
move('roundhouse', 'axe', 1.65,
    (.18, dict(p=(-.03, -.09, -.02), pr=(2, -34, 0), s=(10, -20, 0), look=(2, 0), R=(-.34, .04, .06), W=(-.86, .1, .5), g=0, L=(.14, .08, .28), A=(-.2, .5, .84))),
    (.42, dict(p=(-.045, -.11, -.07), pr=(2, -58, 0), s=(8, -42, -5), look=(0, 0), R=(-.38, .16, -.14), W=(-.82, .14, -.55), L=(.08, .18, .36), A=(-.4, .7, .5), wind=9)),
    (.57, dict(p=(-.02, -.11, .04), pr=(4, -34, 0), s=(9, -14, -2), R=(-.36, .14, .18), W=(-.97, .08, .22), L=(.24, .14, .16), fl=(.17, .44, 12), step=.26)),
    (.66, dict(p=(.01, -.14, .2), pr=(6, 4, -1), s=(13, 24, 3), look=(3, 0), R=(-.14, .13, .5), W=(-.04, .02, 1), L=(.34, .1, -.1), A=(.5, .6, -.3), wind=0, tag='hit')),
    (.76, dict(p=(.03, -.12, .21), pr=(5, 30, -2), s=(12, 50, 5), look=(2, 6), R=(.2, .16, .42), W=(.94, .1, .33), L=(.32, .06, -.2))),
    (.98, dict(p=(.035, -.11, .2), pr=(4, 34, -2), s=(9, 54, 5), R=(.25, .19, .34), W=(.98, .2, .02), look=(-2, 4))),
    (1.24, dict(p=(.0, -.08, .07), pr=(2, -10, 0), s=(8, -2, 0), look=(0, 0), R=(-.2, .06, .28), W=(-.4, .5, .76), L=(.16, .06, .22), A=(-.2, .5, .84), g=.3)),
    home=1.52, back=False, jolt=1.4)
# a weight that hangs from a fist: it swings, and whoever carries it only has to let it
move('pendulum', 'claws', 1.6,
    (.18, dict(p=(.02, -.08, .02), pr=(4, 6, 0), s=(14, 8, 0), R=(-.18, -.1, .34), W=(.1, .1, 1), L=(.26, .0, .06), A=(-.2, .8, .5))),
    (.46, dict(p=(-.04, -.13, -.08), pr=(4, -52, 0), s=(12, -34, -5), look=(2, 0), R=(-.36, -.12, -.24), W=(-.2, -.4, -.9), L=(.1, .16, .36), A=(-.5, .7, .4), wind=8)),
    (.58, dict(p=(-.02, -.16, .04), pr=(6, -34, 0), s=(12, -10, 0), R=(-.3, -.24, .12), W=(-.1, -.9, .4), fl=(.15, .44, 10), step=.24)),
    (.66, dict(p=(.0, -.1, .19), pr=(2, -6, 0), s=(8, 10, 2), look=(0, 0), R=(-.07, .08, .5), W=(.05, .3, .95), L=(.32, .04, -.06), A=(.1, .9, .3), wind=0, tag='hit')),
    (.77, dict(p=(.02, -.02, .18), pr=(-6, 12, 0), s=(-10, 26, 6), look=(-4, 0), R=(.06, .46, .34), W=(.2, .95, .1), L=(.34, .0, -.1))),
    (.94, dict(p=(.02, -.02, .16), R=(.08, .5, .24), W=(.3, .9, -.3))),
    (1.2, dict(p=(.0, -.1, .08), pr=(2, -6, 0), s=(10, 4, 0), R=(-.12, .1, .36), W=(.2, .7, .7), L=(.26, .0, .08))),
    home=1.46, blade=False, jolt=1.3)
move('deadfall', 'claws', 1.6,
    (.22, dict(p=(-.02, -.13, -.03), pr=(6, -22, 0), s=(24, -10, 0), look=(8, 0), R=(-.24, -.12, .14), W=(.2, .3, .9), L=(.2, -.08, .2), A=(-.6, .6, .4))),
    (.50, dict(p=(-.02, .02, -.05), pr=(-7, -40, 0), s=(-18, -18, -8), look=(-5, 0), R=(-.16, .55, -.08), W=(.2, .7, -.7), L=(.1, .3, .36), A=(-.4, .85, .3), wind=6)),
    (.60, dict(p=(-.02, .02, -.02), R=(-.14, .56, .06), W=(.1, .95, -.2), fl=(.15, .46, 8), step=.24)),
    (.68, dict(p=(.0, -.2, .21), pr=(12, 0, 0), s=(28, 16, 4), look=(6, 0), R=(-.05, .06, .48), W=(.05, .1, 1), L=(.3, .02, -.08), A=(.0, .9, .3), wind=0, tag='hit')),
    (.78, dict(p=(.01, -.3, .22), pr=(15, 6, 0), s=(42, 22, 4), look=(16, 0), R=(.0, -.26, .38), W=(.1, -.5, .85), L=(.3, -.02, -.1))),
    (1.04, dict(p=(.01, -.29, .21), R=(.0, -.25, .36), look=(2, 0))),
    (1.28, dict(p=(.0, -.17, .1), pr=(6, -6, 0), s=(24, 4, 0), R=(-.12, -.12, .3), W=(.2, .5, .84), L=(.24, .0, .1))),
    home=1.47, blade=False, jolt=1.9)
# the inquisitor: an open hand that forbids, the staff once round over the cowl, and the chain comes down on what was forbidden
move('scourge', 'staff', 1.6,
    (.20, dict(p=(-.01, -.03, .0), pr=(1, -16, 0), s=(4, -10, 0), look=(0, 0), R=(-.27, .1, .04), W=(-.35, .92, -.1), L=(.06, .22, .42), A=(0, 1, .15))),
    (.38, dict(fl=(.12, .17, 14), step=.24, p=(-.01, -.03, .03), pr=(-3, -10, 0), s=(-8, -6, -3), look=(-3, 0), R=(-.14, .5, .02), W=(-.85, .5, .1), L=(.07, .24, .43))),
    (.48, dict(p=(-.01, -.02, .04), pr=(-4, -18, 0), s=(-11, -14, -5), R=(-.18, .52, -.02), W=(-.1, .6, -.8), L=(.12, .18, .36), wind=8)),
    (.57, dict(R=(-.2, .44, .18), W=(-.28, .95, .1), fr=(-.12, .36, -8), step=.2)),
    (.63, dict(p=(.0, -.15, .2), pr=(8, 4, 0), s=(21, 14, 3), look=(4, 0), R=(-.2, .1, .36), W=(.26, .0, .97), L=(.28, .1, -.1), A=(.4, .6, .4), wind=0, tag='hit')),
    (.73, dict(p=(.0, -.19, .21), pr=(9, 12, 0), s=(30, 24, 3), look=(8, 0), R=(-.13, -.1, .34), W=(.55, -.36, .75))),
    (.96, dict(p=(.0, -.17, .19), R=(-.13, -.09, .32), W=(.55, -.28, .79), look=(0, 0))),
    (1.2, dict(fl=(.1, .03, 14), step=.2, p=(.0, -.07, .1), pr=(4, 0, 0), s=(12, 2, 0), R=(-.24, .06, .28), W=(.2, .74, .64), L=(.2, .04, .1), A=(0, .6, .8))),
    home=1.46, back=False)
# the judge weighs: the staff comes up off the floor as the pan of a scale does when there is nothing on it, and she stands up with it
move('decree', 'staff', 1.6,
    (.20, dict(p=(.0, -.03, .0), pr=(1, -8, 0), s=(6, -8, 0), look=(-2, 0), R=(-.27, .1, .22), W=(-.4, .7, .6), L=(.2, .0, .22), A=(0, .3, .95), F=(0, 1, 0))),
    (.46, dict(p=(-.015, -.13, -.03), pr=(4, -30, 0), s=(14, -28, -4), look=(-2, 0), R=(-.36, -.06, .02), W=(-.62, -.62, .48), L=(.14, .04, .28), wind=7)),
    (.58, dict(p=(-.01, -.13, .04), pr=(4, -14, 0), s=(12, -10, -2), R=(-.32, -.08, .24), W=(-.3, -.46, .84), fr=(-.13, .26, -12), step=.24)),
    (.65, dict(p=(.0, -.08, .12), pr=(1, 2, 0), s=(0, 8, 0), look=(-5, 0), R=(-.24, -.02, .44), W=(.08, .34, .94), L=(.24, -.02, .14), wind=0, tag='hit')),
    (.76, dict(p=(.0, -.015, .12), pr=(-3, 8, 0), s=(-8, 16, 2), look=(-9, 0), R=(-.16, .4, .36), W=(.12, .88, .46))),
    (.98, dict(p=(.0, -.01, .115), pr=(-3, 8, 0), s=(-9, 16, 2), R=(-.16, .43, .32), W=(.1, .97, .2), look=(-10, 0))),
    (1.22, dict(p=(.0, -.02, .04), pr=(0, 2, 0), s=(0, 2, 0), look=(-4, 0), R=(-.21, .18, .26), W=(.0, .98, .2))),
    home=1.46, back=False, jolt=.8)
# what hangs from the end does the work: a lamp, a bell or a net of weed swung up from beside the skirt
move('swing_lamp', 'staff', 1.6,
    (.16, dict(p=(.01, -.03, .0), pr=(2, 14, 0), s=(8, 10, 0), R=(-.2, .02, .3), W=(-.05, .7, .7))),
    (.42, dict(p=(-.02, -.05, -.05), pr=(0, -28, 0), s=(4, -32, -5), look=(1, 0), R=(-.32, .06, -.08), W=(-.8, -.1, -.6), L=(.06, .14, .34), A=(0, .6, .8), wind=7)),
    (.54, dict(p=(-.01, -.09, .02), R=(-.33, -.02, .16), W=(-.88, -.34, .33), fr=(-.11, .15, -10), step=.19)),
    (.61, dict(p=(.0, -.09, .09), pr=(4, 8, 0), s=(9, 12, 2), look=(0, 0), R=(-.24, .08, .36), W=(.3, .04, .95), L=(.28, .06, -.04), wind=0, tag='hit')),
    (.70, dict(p=(.01, -.04, .08), pr=(-1, 24, 0), s=(-2, 34, 6), look=(-3, 2), R=(.02, .3, .34), W=(.8, .58, .1))),
    (.96, dict(p=(.01, -.035, .06), pr=(-1, 26, 0), R=(.05, .32, .26), W=(.72, .66, -.2))),
    (1.19, dict(p=(.0, -.04, .03), pr=(0, 8, 0), s=(2, 4, 0), R=(-.14, .16, .3), W=(.2, .95, .2), L=(.18, .0, .12))),
    home=1.47, back=False, jolt=.8)
# the tide goes out from under the feet: the staff in the water like an oar, on her left, one long stroke from behind, and what it throws up at the end is whoever was standing there
move('undertow', 'staff', 1.65,
    (.20, dict(p=(.01, -.04, .01), pr=(1, 12, 0), s=(8, 12, 0), look=(4, 0), R=(-.04, .14, .32), W=(.5, .5, .7), L=(.16, .16, .3))),
    (.46, dict(p=(.03, -.12, -.06), pr=(3, 38, 0), s=(12, 34, 7), look=(4, 0), R=(.24, -.02, .06), W=(.3, -.6, -.74), g=1, go=-.36, wind=8)),
    (.58, dict(p=(.03, -.16, .02), R=(.25, -.08, .2), W=(.24, -.84, -.48), g=1, go=-.36, fr=(-.1, .3, -8), step=.24)),
    (.66, dict(p=(.01, -.17, .14), pr=(3, 14, 0), s=(13, 10, 4), look=(6, 0), R=(.16, -.12, .4), W=(-.02, -.5, .86), g=1, go=-.36, wind=0, tag='hit')),
    (.76, dict(p=(.0, -.08, .16), pr=(-1, -2, 0), s=(2, -4, 0), look=(-2, 0), R=(.04, .1, .46), W=(-.12, .3, .94), g=1, go=-.36)),
    (.92, dict(p=(.0, -.02, .12), pr=(-4, -10, 0), s=(-10, -12, -3), look=(-10, 0), R=(-.06, .36, .36), W=(-.16, .86, .48), g=1, go=-.34)),
    (1.10, dict(p=(.0, -.02, .11), s=(-10, -13, -3), look=(-9, 0), R=(-.07, .37, .32), W=(-.16, .92, .36), g=1, go=-.34)),
    (1.34, dict(p=(.0, -.04, .03), pr=(0, 2, 0), s=(2, 0, 0), look=(0, 0), R=(-.21, .12, .28), W=(-.04, .95, .3), g=0, L=(.16, .05, .24))),
    home=1.5, back=False, jolt=.8)
# the Voice of the Void: the staff lies level with the eyes, one hand makes the bridge, the other drives it through from behind, and it goes where she was looking
move('voidlance', 'staff', 1.45,
    (.20, dict(p=(-.01, -.02, -.02), pr=(0, -22, 0), s=(1, -16, 0), look=(0, 0), R=(-.27, .16, .12), W=(-.04, .6, .8), L=(.08, .24, .42), A=(0, .7, .7), F=(-1, 0, 0))),
    (.42, dict(p=(-.02, -.07, -.08), pr=(0, -52, 0), s=(1, -30, -3), look=(2, 0), R=(-.25, .31, -.2), W=(.22, -.02, .97), g=1, go=.58, wind=7)),
    (.52, dict(R=(-.25, .31, -.1), W=(.21, -.01, .98), g=1, go=.52, fl=(.08, .44, 4), step=.23)),
    (.58, dict(p=(.0, -.15, .19), pr=(4, -16, 0), s=(7, 2, 0), look=(1, 0), R=(-.15, .29, .2), W=(.12, .0, .99), g=1, go=.32, wind=0, tag='hit')),
    (.635, dict(p=(.0, -.165, .23), pr=(5, -10, 0), s=(9, 8, 0), R=(-.11, .27, .37), W=(.09, .0, .99), g=1, go=.16)),
    (.84, dict(p=(.0, -.16, .21), R=(-.11, .27, .36), W=(.09, .02, .99), g=1, go=.17, look=(-3, 0))),
    (.98, dict(p=(-.01, -.12, .1), pr=(1, -32, 0), s=(2, -14, 0), look=(0, 0), R=(-.24, .26, .06), W=(.2, .14, .97), g=1, go=.34)),
    (1.14, dict(fl=(.1, .03, 14), step=.2, p=(.0, -.05, .04), pr=(0, -8, 0), s=(1, -4, 0), R=(-.23, .12, .22), W=(-.02, .84, .54), g=0, L=(.17, .1, .26), A=(0, .6, .8))),
    home=1.33, back=False, jolt=.6)
# she opens her arms to the ceiling, up on her toes, and brings it down with both of them: the staff on one side, an empty hand on the other
move('crownfall', 'staff', 2.15,
    (.26, dict(p=(.0, -.05, .0), pr=(3, 0, 0), s=(16, 0, 0), look=(12, 0), R=(-.16, .02, .28), W=(-.2, .9, .4), L=(.16, .02, .26), A=(-.4, .3, .86), F=(0, 1, 0))),
    (.62, dict(p=(.0, .012, -.02), pr=(-4, 0, 0), s=(-16, 0, 0), look=(-18, 0), R=(-.36, .42, .02), W=(-.3, .95, .0), L=(.38, .4, .02), A=(.5, .85, 0), F=(0, 1, 0), wind=12)),
    (.88, dict(p=(.0, .014, -.02), s=(-19, 0, 0), look=(-22, 0), R=(-.33, .5, -.06), W=(-.36, .84, -.4), L=(.34, .5, -.04), A=(.4, .9, -.1), wind=14)),
    (.96, dict(R=(-.36, .44, .2), W=(-.24, .92, .3), L=(.36, .44, .22), A=(.2, .8, .56), F=(0, -.56, .8), fr=(-.11, .18, -10), step=.2)),
    (1.03, dict(p=(.0, -.15, .1), pr=(9, 0, 0), s=(24, 0, 0), look=(0, 0), R=(-.29, .06, .4), W=(.2, .04, .98), L=(.34, .1, .4), A=(.1, .2, .97), F=(0, -.97, .2), wind=0, tag='hit')),
    (1.14, dict(p=(.0, -.2, .1), pr=(11, 0, 0), s=(33, 0, 0), look=(6, 0), R=(-.31, -.14, .34), W=(.22, -.34, .91), L=(.34, -.14, .34), A=(.14, -.1, .98), F=(0, -1, -.1))),
    (1.46, dict(p=(.0, -.19, .1), s=(31, 0, 0), look=(-12, 0), R=(-.31, -.13, .33), W=(.22, -.3, .93), L=(.34, -.13, .33))),
    (1.72, dict(p=(.0, -.07, .05), pr=(4, 0, 0), s=(12, 0, 0), look=(-2, 0), R=(-.22, .05, .3), W=(.0, .74, .67), L=(.2, .02, .2), A=(0, .5, .86), F=(-.6, .6, 0))),
    home=2.0, jolt=1.7, back=False)
# the watch: the lantern goes up to the face of whoever comes, there is time to look at them from under a hand, and then it goes into it, with the eyes turned away from the light
move('watchlight', 'staff', 1.65,
    (.24, dict(p=(-.01, -.02, -.01), pr=(0, -10, 0), s=(2, -8, 0), look=(-2, 0), R=(-.22, .2, .24), W=(-.1, .97, .2), L=(.12, .26, .28), A=(-.9, .4, .2), F=(0, .2, 1))),
    (.48, dict(fl=(.17, .1, 18), step=.22, p=(.03, -.05, .04), pr=(3, 4, 0), s=(10, 6, 2), look=(4, 4), R=(-.17, .34, .34), W=(.06, .8, .6), L=(.06, .37, .24), A=(-1, .15, .1), F=(0, .1, 1))),
    (.68, dict(p=(.01, -.05, -.05), pr=(-1, -34, 0), s=(-4, -28, -3), look=(0, 14), R=(-.36, .22, -.1), W=(-.02, .42, .9), L=(.07, .36, .25), A=(-1, .15, .1), F=(0, .1, 1), wind=8)),
    (.76, dict(R=(-.34, .27, .06), W=(.04, .28, .96), fr=(-.1, .34, -6), step=.23)),
    (.82, dict(p=(.0, -.1, .17), pr=(3, 14, 0), s=(7, 28, 3), look=(4, 44), R=(-.16, .3, .4), W=(.07, .2, .98), L=(.16, .36, .1), A=(-.9, .2, -.3), F=(-.3, .1, 1), wind=0, tag='hit')),
    (.875, dict(p=(.0, -.11, .205), pr=(4, 18, 0), s=(9, 34, 4), look=(6, 48), R=(-.1, .33, .54), W=(.06, .3, .95))),
    (1.10, dict(p=(.0, -.1, .17), R=(-.11, .36, .5), W=(.04, .4, .92), look=(2, 34))),
    (1.32, dict(fl=(.1, .03, 14), step=.2, p=(.0, -.05, .03), pr=(1, 2, 0), s=(3, 0, 0), look=(0, 4), R=(-.23, .12, .24), W=(-.02, .86, .5), L=(.17, .1, .2), A=(-.3, .7, .6), F=(-.6, .6, 0))),
    home=1.52, back=False, jolt=.6)
# the cultist lights a pyre: down on the hams, the torch put in low where the kindling is, the other arm before the face against the heat
move('pyre', 'staff', 1.8,
    (.22, dict(p=(.0, -.05, .0), pr=(2, 4, 0), s=(8, 0, 0), look=(6, 0), R=(-.24, .2, .24), W=(-.1, .93, .34), L=(.12, .1, .3), A=(-.3, .6, .7), F=(-1, 0, 0))),
    (.52, dict(p=(-.01, -.2, -.07), pr=(3, -30, 0), s=(14, -24, 0), look=(4, 4), R=(-.35, -.06, -.1), W=(-.1, .06, .99), L=(.08, .3, .34), A=(-.75, .6, .2), F=(0, 0, -1), wind=7, fl=(.14, -.12, 26), step=.22)),
    (.71, dict(p=(-.01, -.28, -.01), R=(-.35, -.12, -.04), W=(-.02, -.12, .99), fr=(-.13, .3, -10), step=.24)),
    (.80, dict(p=(.0, -.34, .13), pr=(9, 6, 0), s=(18, 12, 3), look=(-6, 26), R=(-.24, -.13, .34), W=(.05, -.2, .98), L=(.06, .34, .24), A=(-.75, .6, .2), F=(0, 0, -1), wind=0, tag='hit')),
    (.86, dict(p=(.0, -.35, .16), pr=(9, 8, 0), s=(20, 14, 4), look=(-6, 34), R=(-.2, -.16, .46), W=(.07, -.2, .98))),
    (1.10, dict(p=(.0, -.33, .13), s=(19, 12, 4), R=(-.21, -.12, .43), W=(.07, -.12, .99))),
    (1.40, dict(fl=(.1, .03, 14), step=.24, p=(.0, -.08, .02), pr=(-1, -8, 0), s=(-4, -10, 0), look=(-4, 12), R=(-.27, .1, .22), W=(-.08, .8, .6), L=(.12, .2, .28))),
    home=1.64, back=False, jolt=.9)
# the alchemist: the cane keeps you where you are while the flask goes round behind the hip and is emptied in your face
move('vitriol', 'staff', 1.5,
    (.18, dict(p=(.01, -.03, .02), pr=(2, 14, 0), s=(8, 10, 0), look=(2, 0), R=(-.2, .1, .26), W=(-.02, .88, .46), L=(.22, -.02, .1), A=(0, .2, 1), F=(0, 1, 0))),
    (.42, dict(p=(.0, -.08, -.05), pr=(1, 34, 0), s=(6, 30, 4), look=(0, -4), R=(-.2, .12, .25), W=(.06, .9, .4), L=(.34, -.16, -.16), A=(.3, -.5, -.8), F=(0, 1, 0), wind=7)),
    (.53, dict(L=(.36, -.08, .1), A=(.4, -.1, .9), F=(0, 1, 0), fl=(.11, .27, 8), step=.22)),
    (.59, dict(p=(.0, -.1, .13), pr=(3, -8, 0), s=(9, -12, -2), look=(0, 0), R=(-.26, .06, .14), W=(-.1, .84, .52), L=(.16, .16, .48), A=(-.1, .5, .86), F=(-.3, .8, 0), wind=0, tag='hit')),
    (.69, dict(p=(-.01, -.05, .1), pr=(1, -24, 0), s=(3, -32, -4), look=(-2, 4), L=(-.06, .3, .42), A=(-.7, .6, .3), F=(-.4, .5, -.7))),
    (.90, dict(p=(-.01, -.045, .08), L=(-.05, .28, .38), look=(1, 2))),
    (1.12, dict(p=(.0, -.03, .02), pr=(0, 2, 0), s=(3, -2, 0), look=(0, 0), R=(-.22, .05, .18), W=(-.04, .95, .3), L=(.16, .06, .26), A=(0, .3, .95), F=(0, 1, 0))),
    home=1.36, back=False, blade=False, jolt=.6)
# the alchemist of black salt dips the rod in the flask, stirs it twice, and shakes it over whoever is near, with the face well out of the way
move('stir', 'staff', 1.65,
    (.26, dict(p=(.0, -.05, .01), pr=(2, 2, 0), s=(14, 2, 0), look=(20, 4), R=(-.1, .44, .34), W=(.36, -.92, .12), er=(-.9, .55, -.1), L=(.03, .06, .37), A=(0, 1, .05), F=(0, 0, 1))),
    (.37, dict(R=(-.12, .45, .31), W=(.28, -.93, .24), er=(-.9, .55, -.1))),
    (.47, dict(R=(-.09, .43, .35), W=(.38, -.92, .02), er=(-.9, .55, -.1), look=(18, 8))),
    (.58, dict(p=(.0, -.05, -.05), pr=(0, 20, 0), s=(4, 18, 2), look=(-2, 0), R=(-.02, .32, .3), W=(.5, .85, .1), L=(.16, .06, .32), wind=6)),
    (.66, dict(fr=(-.13, .3, -14), step=.2)),
    (.72, dict(p=(-.01, -.09, .09), pr=(-4, -16, -4), s=(-10, -14, -8), look=(-6, -44), R=(-.24, .22, .46), W=(.09, -.08, .99), L=(.33, .02, .16), A=(.05, 1, .05), F=(0, 0, 1), wind=0, tag='hit')),
    (.80, dict(R=(-.3, .16, .44), W=(-.16, -.3, .94))),
    (.92, dict(p=(-.01, -.09, .08), pr=(-4, -20, -4), s=(-10, -20, -8), R=(-.35, .24, .36), W=(-.4, .3, .86))),
    (1.10, dict(look=(2, -10), R=(-.35, .22, .32), W=(-.4, .5, .77))),
    (1.32, dict(p=(.0, -.04, .02), pr=(0, 0, 0), s=(3, 0, 0), look=(0, 0), R=(-.23, .1, .24), W=(-.1, .9, .4), L=(.16, .02, .22))),
    home=1.5, back=False, jolt=.5)
# the blind man asks the floor where you are, one side and the other; he does not look, he turns his ear, and the cane that was asking takes the legs from under the answer
move('sounding', 'staff', 1.8,
    (.22, dict(p=(.0, -.05, .02), pr=(3, 2, 0), s=(14, 4, 0), look=(10, 14), R=(-.17, .04, .32), W=(-.3, -.42, .86), L=(.2, .06, .22))),
    (.34, dict(fl=(.11, .13, 16), step=.14, R=(-.18, .0, .33), W=(-.34, -.62, .74))),
    (.50, dict(p=(.0, -.055, .02), pr=(3, 8, 0), s=(15, 12, 0), look=(10, -14), R=(-.12, .05, .33), W=(.4, -.36, .84))),
    (.60, dict(R=(-.12, .01, .33), W=(.4, -.6, .74))),
    (.80, dict(p=(-.03, -.05, -.05), pr=(-2, -30, 0), s=(-4, -30, -6), look=(-14, 34), R=(-.44, -.04, -.02), W=(-.82, -.36, .1), L=(.16, .2, .3), A=(-.3, .9, .3), wind=7)),
    (.90, dict(R=(-.44, -.08, .16), W=(-.62, -.5, .6), fr=(-.16, .3, -20), step=.22)),
    (.96, dict(p=(-.02, -.08, .14), pr=(-1, -12, -3), s=(-3, -8, -8), look=(-15, 40), R=(-.38, -.08, .4), W=(.28, -.34, .9), L=(.26, .28, .16), A=(-.2, .95, .2), wind=0, tag='hit')),
    (1.06, dict(p=(-.01, -.085, .15), pr=(0, 8, -2), s=(0, 16, -5), look=(-13, 34), R=(-.18, -.06, .46), W=(.8, -.3, .52))),
    (1.24, dict(p=(-.01, -.07, .1), pr=(0, 10, 0), s=(0, 18, -3), look=(-10, 24), R=(-.12, -.04, .38), W=(.88, -.2, .42))),
    (1.46, dict(fl=(.1, .03, 14), step=.2, p=(.0, -.04, .02), pr=(1, 6, 0), s=(5, 2, 0), look=(0, 8), R=(-.2, .06, .26), W=(.1, .8, .6), L=(.16, .02, .16))),
    home=1.65, back=False, jolt=.6)

# a palm on the flags to hear where they stand, and the shaft goes round at the height of the ankles
move('tremor', 'staff', 1.9,
    (.20, dict(p=(.0, -.08, .0), pr=(2, -6, 0), s=(12, -6, 0), look=(14, 10), R=(-.28, .08, .2), W=(-.3, .8, .5), L=(.2, .04, .28), A=(.1, .0, 1))),
    (.48, dict(p=(.0, -.28, -.02), pr=(14, -18, 0), s=(38, -20, 0), look=(4, 46), R=(-.44, -.12, .04), W=(-.84, -.2, .5), L=(.16, -.47, .3), A=(.1, -.2, .97), F=(0, 1, .2), fr=(-.13, -.26, -12, 58), step=.22)),
    (.76, dict(p=(.0, -.3, -.03), pr=(15, -26, 0), s=(41, -28, 0), look=(8, 52), R=(-.46, -.12, -.08), W=(-.9, -.22, .1), L=(.16, -.5, .3), A=(.1, -.2, .97), F=(0, 1, .2), wind=8)),
    (.86, dict(fl=(.12, .3, 10), step=.18)),
    (.90, dict(p=(.0, -.29, .08), pr=(14, 0, 0), s=(38, 4, 0), look=(0, 20), R=(-.2, -.18, .42), W=(-.1, -.36, .92), L=(.18, -.46, .24), A=(.1, -.2, .97), F=(0, 1, .2), wind=0, tag='hit')),
    (.97, dict(p=(.0, -.29, .1), pr=(14, 14, 0), s=(36, 18, 0), look=(0, 14), R=(.0, -.2, .43), W=(.62, -.3, .72), L=(.24, -.38, .16))),
    (1.14, dict(p=(.0, -.27, .06), pr=(12, 18, 0), s=(33, 22, 0), look=(4, 0), R=(.06, -.14, .38), W=(.86, -.1, .5), L=(.27, -.3, .1))),
    (1.30, dict(fl=(.1, .03, 14), step=.18)),
    (1.36, dict(p=(.0, -.2, .02), pr=(6, 8, 0), s=(20, 10, 0), R=(-.1, .04, .34), W=(.3, .6, .74), L=(.22, -.06, .2), A=(0, .3, .95), F=(-.4, .7, 0))),
    (1.54, dict(fr=(-.1, .0, -14), step=.22, p=(.0, -.06, .0), pr=(0, 0, 0), s=(6, 0, 0), look=(4, 4), R=(-.24, .1, .24), W=(-.1, .9, .42), L=(.18, .05, .24), A=(0, .5, .86), F=(-.6, .6, 0))),
    home=1.74, back=False, jolt=.7)
# the priestess: the cup goes up to be blessed and all eyes go after it, and it is poured out in the face of whoever was looking
move('libation', 'staff', 1.65,
    (.24, dict(p=(.0, -.01, .0), pr=(0, 4, 0), s=(-3, 4, 0), look=(-6, 0), R=(-.26, .06, .2), W=(-.24, .92, .3), L=(.1, .2, .32), A=(0, 1, .1), F=(0, 0, 1))),
    (.52, dict(p=(.0, .0, -.05), pr=(-2, 14, 0), s=(-11, 18, 2), look=(-18, 0), R=(-.34, .1, .1), W=(-.4, .9, .1), L=(.16, .54, .1), A=(0, .98, .2), F=(0, -.2, .98), wind=8)),
    (.64, dict(p=(.0, -.02, .04), look=(-6, 0), L=(.14, .52, .3), A=(0, .7, .7), F=(0, -.7, .7), fl=(.1, .32, 6), step=.24)),
    (.72, dict(p=(.0, -.08, .14), pr=(3, -16, 0), s=(8, -26, -2), look=(2, 0), R=(-.38, .14, -.08), W=(-.55, .82, -.12), L=(.05, .37, .5), A=(-.1, .1, .99), F=(-.2, -.75, .3), wind=0, tag='hit')),
    (.84, dict(p=(.0, -.09, .15), pr=(3, -20, 0), s=(10, -32, -3), look=(6, 2), L=(-.06, .16, .52), A=(-.3, -.1, .95), F=(-.3, -.9, .1))),
    (1.04, dict(p=(.0, -.07, .12), pr=(2, -18, 0), s=(7, -28, -2), L=(-.06, .18, .48), R=(-.37, .14, -.04), W=(-.5, .85, -.1))),
    (1.28, dict(p=(.0, -.02, .02), pr=(0, 4, 0), s=(0, 2, 0), look=(4, 0), R=(-.24, .08, .22), W=(-.1, .97, .16), L=(.12, .1, .3), A=(0, 1, .1), F=(0, 0, 1))),
    home=1.48, back=False, blade=False, jolt=.6)
# her share: the blade goes in from below, the cup is already under it, and she tastes what it gives
# the duellist: side on, the cup held high behind out of harm, and all her length behind the point ; then the cup goes under the wound
move('tithe', 'staff', 1.8,
    (.22, dict(p=(.0, -.03, .0), pr=(0, 14, 0), s=(4, 10, 0), look=(4, -4), R=(-.24, .06, .22), W=(-.12, .6, .79), L=(.24, .1, .28), A=(0, 1, .05), F=(0, 0, 1))),
    (.48, dict(p=(.0, -.1, -.09), pr=(0, 40, 0), s=(-3, 22, 0), look=(2, -6), R=(-.22, .12, .14), W=(.06, .04, .99), L=(.26, .5, .02), A=(0, 1, .05), F=(0, 0, 1), wind=8)),
    (.62, dict(R=(-.14, .16, .16), W=(.02, .03, 1), fr=(-.07, .46, -2), step=.22)),
    (.70, dict(p=(.0, -.19, .22), pr=(4, 46, 0), s=(7, 22, 0), look=(4, -6), R=(-.1, .17, .44), W=(.03, -.02, 1), L=(.17, .6, -.02), A=(0, 1, .05), F=(0, 0, 1), wind=0, tag='hit')),
    (.75, dict(p=(.0, -.2, .27), R=(-.08, .17, .56), W=(.03, -.03, 1))),
    (.98, dict(p=(.0, -.19, .24), pr=(3, 20, 0), s=(9, 0, 0), look=(14, 4), R=(-.16, .14, .5), W=(.04, .06, 1), L=(.1, -.12, .5), A=(0, 1, .05), F=(0, 0, 1))),
    (1.24, dict(fr=(-.1, .0, -14), step=.22, p=(.0, -.03, .03), pr=(-2, -8, 0), s=(-8, -8, 0), look=(-18, 0), R=(-.34, .0, .2), W=(-.4, .4, .82), L=(.02, .27, .23), A=(0, .84, -.54), F=(0, .54, .84))),
    (1.40, dict(R=(-.3, .02, .22), W=(-.24, .66, .7))),
    (1.54, dict(p=(.0, -.02, .01), pr=(0, 0, 0), s=(0, 0, 0), look=(-2, 0), R=(-.23, .06, .2), W=(-.06, .96, .2), L=(.13, .05, .28), A=(0, 1, .1), F=(0, 0, 1))),
    home=1.7, back=False, jolt=.6)
# the physician: one hand to hold the patient still, the lancet from above into the hollow of the shoulder, half a turn, and out slowly
move('lancet', 'staff', 1.7,
    (.20, dict(p=(.0, -.04, .02), pr=(3, 10, 0), s=(12, 8, 0), look=(4, 6), R=(-.2, .06, .22), W=(.0, .6, .8), L=(.14, .12, .4), A=(0, .7, .7), F=(-1, 0, 0))),
    (.46, dict(p=(-.01, -.03, .04), pr=(2, -22, 0), s=(4, -20, -3), look=(3, 0), R=(-.28, .42, -.02), W=(.05, .2, .98), E=(-1, .3, 0), L=(.04, .14, .5), A=(0, .6, .8), F=(-1, 0, 0), wind=5, fl=(.11, .2, 8), step=.2)),
    (.56, dict(R=(-.24, .43, .16), W=(.1, -.24, .96), E=(-1, .3, 0))),
    (.61, dict(p=(.0, -.08, .13), pr=(6, 0, 0), s=(18, 12, 2), look=(6, 0), R=(-.13, .24, .42), W=(.16, -.42, .9), E=(-1, .2, 0), L=(.12, .1, .4), wind=0, tag='hit')),
    (.70, dict(p=(.0, -.09, .14), s=(20, 15, 2), R=(-.11, .2, .43), W=(.18, -.46, .87))),
    (.86, dict(R=(-.12, .2, .43), W=(-.14, -.44, .89), look=(4, 10))),
    (1.02, dict(R=(-.11, .21, .42), W=(.2, -.36, .91), look=(4, -4))),
    (1.24, dict(p=(.0, -.06, .05), pr=(2, -6, 0), s=(8, -4, 0), look=(-2, 4), R=(-.2, .2, .2), W=(.1, .3, .95), L=(.16, .1, .26))),
    home=1.52, back=False, jolt=.5)
# the mother of lanterns goes round once with every lamp she has, as a carousel does, and the last one, at the end of the whole arm, stops where the child is
_s = S['staff']
def round_(foot, th, r=1): x, z, y = _s[foot][0], _s[foot][1], _s[foot][4]; c, s_ = math.cos(math.radians(th)), math.sin(math.radians(th)); return (r * (x * c + z * s_), r * (z * c - x * s_), y + th)
move('vigil', 'staff', 1.9,
    (.22, dict(p=(.0, -.04, .0), pr=(2, -14, 0), s=(8, -16, 0), look=(4, 4), R=(-.28, .1, .16), W=(-.5, .8, .3), L=(.16, .1, .3), A=(0, .5, .86))),
    (.36, dict(fl=round_('fl', 80, 1.2), step=.2, p=(.01, -.05, .02), pr=(1, 40, 2), s=(2, -20, 2), look=(2, 60), wind=8)),
    (.44, dict(p=(.01, -.03, .0), pr=(0, 90, 3), s=(-2, -24, 3), r=(-.42, .15, .0), w=(-.88, .12, -.34), l=(.42, .18, .04), v=(.8, .55, .1), F=(0, 1, 0))),
    (.58, dict(fr=round_('fr', 210, 1.2), step=.22, p=(.0, -.02, .0), pr=(0, 210, 3), s=(-2, -22, 3), look=(0, 250), r=(-.45, .17, .0), w=(-.95, .06, -.2), l=(.45, .2, -.02), v=(.85, .5, .0), wind=12)),
    (.74, dict(fl=round_('fl', 385, 1.4), step=.2, p=(.0, -.05, .03), pr=(1, 318, 2), s=(2, -18, 2), look=(1, 356), r=(-.45, .16, .1), w=(-.97, .0, -.1), l=(.44, .2, -.06), v=(.85, .5, -.1))),
    (.86, dict(fr=(-.06, .3, 18), step=.2)),
    (.90, dict(p=(.0, -.1, .11), pr=(3, 390, 0), s=(6, 20, 0), look=(2, 362), R=(-.05, .18, .56), W=(-.14, -.05, .99), l=(.43, .2, -.12), v=(.85, .5, -.1), wind=0, tag='hit')),
    (.99, dict(p=(.01, -.11, .12), pr=(3, 416, 0), s=(6, 28, 0), look=(2, 364), R=(.2, .16, .5), W=(.86, .0, .5), l=(.43, .18, -.14))),
    (1.24, dict(p=(.01, -.09, .09), pr=(2, 414, 0), s=(6, 22, 0), R=(.12, .2, .48), W=(.56, .7, .45))),
    (1.50, dict(fr=round_('fr', 360), step=.22, p=(.0, -.03, .02), pr=(0, 378, 0), s=(3, 2, 0), look=(2, 361), R=(-.16, .14, .3), W=(.0, .94, .34), L=(.2, .04, .1), A=(0, .5, .86), F=(-.6, .6, 0))),
    home=1.74, end=P(_s, pr=(0, 370, 0), look=(0, 360), FR=round_('fr', 360) + (0,), FL=round_('fl', 360) + (0,)), hits=[.90], back=False, jolt=.7)
# the last taper puts out a wick with wet fingers: one hand waits on one side of the flame, the staff comes to it from the other, and there is no flame
move('snuff', 'staff', 1.8,
    (.24, dict(p=(.0, -.04, .0), pr=(0, 6, 0), s=(9, 4, 0), look=(8, 0), R=(-.24, .12, .26), W=(-.05, .97, .2), L=(.15, .06, .26), A=(0, .6, .8))),
    (.56, dict(p=(.0, .0, -.05), pr=(-2, -22, 0), s=(-9, -18, 0), look=(-4, 0), R=(-.3, .4, .0), W=(-.34, .8, -.5), L=(.17, .02, .24), wind=8)),
    (.68, dict(R=(-.22, .45, .26), W=(-.12, .84, .52), fl=(.1, .32, 8), step=.24)),
    (.77, dict(p=(.0, -.02, .15), pr=(2, 10, 0), s=(7, 14, 0), look=(14, 0), R=(-.1, .39, .43), W=(.0, -.5, .87), L=(.17, .0, .2), wind=0, tag='hit')),
    (.82, dict(p=(.0, -.03, .22), R=(-.09, .37, .5), W=(.01, -.66, .75))),
    (1.14, dict(p=(.0, -.05, .22), s=(10, 16, 0), look=(20, 0), R=(-.08, .32, .47), W=(.02, -.7, .71))),
    (1.44, dict(fl=(.1, .03, 14), step=.24, p=(.0, -.03, .04), pr=(0, 2, 0), s=(3, 2, 0), look=(3, 0), R=(-.2, .2, .32), W=(-.05, .7, .71), L=(.18, .04, .24))),
    home=1.66, back=False, jolt=.5)
# and a whole row of candles goes out at once: turned half away, the staff flat from one shoulder to the other, and the back is all you see of it
move('gutter', 'staff', 1.7,
    (.22, dict(p=(.01, -.03, .0), pr=(2, 20, 0), s=(8, 18, 3), look=(8, 0), R=(-.06, .14, .34), W=(.4, .7, .6), L=(.2, .06, .2))),
    (.54, dict(fl=(.12, -.14, 46), step=.24, p=(.03, -.07, -.06), pr=(0, 50, 0), s=(4, 44, 5), look=(0, 0), R=(.2, .13, .17), W=(.86, .12, -.5), L=(.3, .02, -.06), wind=8)),
    (.67, dict(p=(.02, -.11, .03), R=(.22, .0, .3), W=(.9, .02, .44), fr=(-.2, .24, -24), step=.22)),
    (.74, dict(p=(.02, -.14, .1), pr=(3, 28, 0), s=(9, 26, 3), look=(0, 0), R=(.1, -.06, .44), W=(-.22, .02, .97), L=(.3, .16, -.2), wind=0, tag='hit')),
    (.86, dict(p=(-.03, -.13, .11), pr=(2, -30, 0), s=(6, -34, -4), look=(0, 8), R=(-.42, -.0, .32), W=(-.34, .26, .9), L=(.22, .1, .2))),
    (1.06, dict(p=(-.03, -.11, .08), pr=(1, -38, 0), R=(-.43, .02, .26), W=(-.44, .42, .8), look=(-6, 14))),
    (1.32, dict(fl=(.1, .03, 14), step=.22, p=(-.01, -.05, .03), pr=(0, -8, 0), s=(3, -8, 0), look=(0, 0), R=(-.24, .1, .24), W=(-.1, .9, .4), L=(.16, .02, .16))),
    home=1.52, back=False, jolt=.8)
# the pilgrim kneels as at every shrine, both hands on the crook and the forehead to it, and gets up as with the load of every morning, but under whoever stands there
move('penance', 'staff', 1.8,
    (.20, dict(p=(.0, -.03, .0), pr=(0, 2, 0), s=(8, 0, 0), look=(12, 0), R=(-.1, .12, .34), W=(-.02, 1, .02), g=1, go=-.18)),
    (.44, dict(p=(.0, -.3, -.03), pr=(4, 0, 0), s=(24, 0, 0), look=(24, 0), R=(-.1, .16, .32), W=(-.02, .99, .08), g=1, go=-.18, fr=(-.12, -.24, -12, 24), step=.2)),
    (.64, dict(p=(.0, -.31, -.06), pr=(4, -20, 0), s=(20, -16, 0), look=(-6, 14), R=(-.17, -.1, .25), W=(-.03, -.18, .98), g=1, go=-.18, wind=8, fl=(.1, .38, 10), step=.2)),
    (.76, dict(p=(.0, -.2, .15), pr=(4, 0, 0), s=(12, 4, 0), look=(-2, 0), R=(-.13, -.12, .42), W=(.02, .2, .98), g=1, go=-.18, wind=0, tag='hit')),
    (.82, dict(p=(.0, -.12, .2), pr=(2, 2, 0), s=(4, 6, 0), R=(-.12, .0, .46), W=(.02, .4, .92), g=1, go=-.18)),
    (1.06, dict(p=(.0, .0, .17), pr=(-2, 2, 0), s=(-9, 6, 0), look=(-10, 0), R=(-.13, .2, .42), W=(.0, .68, .73), g=1, go=-.18)),
    (1.24, dict(p=(.0, .0, .15), s=(-7, 6, 0), R=(-.13, .18, .4), W=(.0, .72, .7), g=1, go=-.18)),
    (1.46, dict(fr=(-.1, .0, -14), step=.22, p=(.0, -.04, .04), pr=(0, 0, 0), s=(4, 0, 0), look=(4, 0), R=(-.2, .1, .26), W=(-.02, .97, .2), g=0, L=(.17, .06, .2), A=(0, .5, .86), F=(-.6, .6, 0))),
    home=1.66, back=False, jolt=.9)
# the judge of bones reads out the name, and gives the sentence with the book itself: the back of it, from the other shoulder; then she looks for her page again
move('codex', 'staff', 1.7,
    (.22, dict(p=(.0, -.01, .0), pr=(0, 6, 0), s=(3, 4, 0), look=(20, -4), R=(-.23, .06, .2), W=(-.05, 1, .04), L=(.08, .14, .32), A=(-.4, .3, .86), F=(0, 1, 0))),
    (.42, dict(s=(4, 4, 0), look=(24, 8), L=(.08, .17, .31), A=(-.4, .3, .86), F=(0, 1, 0))),
    (.62, dict(p=(.01, -.04, -.03), pr=(-1, -30, 0), s=(0, -32, -3), look=(-2, 0), R=(-.36, .1, .0), W=(-.2, .97, .1), L=(-.24, .28, .24), A=(.35, .1, .93), F=(-.5, .85, .1), wind=8)),
    (.72, dict(L=(-.26, .29, .27), A=(.4, .1, .9), F=(-.45, .87, .1), fl=(.12, .3, 10), step=.23)),
    (.78, dict(p=(.0, -.07, .13), pr=(1, 0, 0), s=(4, 6, 0), look=(0, 0), R=(-.34, .06, .04), W=(-.22, .97, .1), L=(.0, .28, .53), A=(.58, .1, .8), F=(-.2, .97, .1), wind=0, tag='hit')),
    (.86, dict(p=(.01, -.08, .15), pr=(1, 18, 0), s=(3, 28, 2), look=(0, -8), L=(.36, .28, .42), A=(.95, .1, .3), F=(.1, .99, .1))),
    (1.08, dict(p=(.01, -.06, .1), pr=(0, 20, 0), s=(2, 28, 2), look=(-4, -14), L=(.44, .26, .24), A=(.97, .1, .2), F=(.2, .97, .1))),
    (1.36, dict(fl=(.1, .03, 14), step=.2, p=(.0, -.02, .02), pr=(0, 8, 0), s=(3, 4, 0), look=(20, -4), R=(-.23, .06, .2), W=(-.05, 1, .04), L=(.09, .13, .31), A=(-.4, .3, .86), F=(0, 1, 0))),
    home=1.55, back=False, blade=False, jolt=.7)
# the seer of soot: the awl draws the eye to one side, and the ember that was in the other palm goes on the face and is held there
move('ember', 'staff', 1.6,
    (.20, dict(p=(.0, -.05, .01), pr=(2, -6, 0), s=(12, -4, 0), look=(6, 0), R=(-.24, .12, .3), W=(-.1, .5, .86), L=(.12, .1, .24), A=(0, .5, .86), F=(-.6, .6, 0))),
    (.38, dict(p=(-.01, -.06, .03), pr=(3, 16, 0), s=(12, 22, 3), look=(4, 0), R=(-.24, .3, .4), W=(-.3, .5, .8), L=(.28, .02, -.06), A=(.1, .7, .7), F=(-1, 0, 0), wind=6)),
    (.50, dict(L=(.24, .1, .16), A=(0, .8, .6), F=(-1, 0, 0), fl=(.11, .34, 6), step=.22)),
    (.55, dict(p=(.0, -.14, .17), pr=(6, -10, 0), s=(15, -18, -2), look=(1, 0), R=(-.3, .12, .12), W=(-.2, .5, .84), L=(.02, .22, .5), A=(0, .9, .44), F=(-1, 0, 0), wind=0, tag='hit')),
    (.64, dict(p=(.0, -.16, .2), pr=(7, -14, 0), s=(18, -24, -2), L=(.0, .2, .52), A=(0, .92, .4))),
    (.92, dict(p=(.0, -.18, .2), pr=(8, -12, 0), s=(22, -22, -3), look=(6, 6), R=(-.3, .08, .08), L=(.0, .14, .5), A=(0, .94, .34))),
    (1.16, dict(p=(.0, -.06, .05), pr=(2, 2, 0), s=(10, 0, 0), look=(0, 0), R=(-.22, .06, .2), W=(.0, .7, .7), L=(.14, .06, .24), A=(0, .5, .86), F=(-.6, .6, 0))),
    home=1.44, back=False, blade=False, jolt=.7)
# the seer does not look: the eyes stay on the ember, where all this has been seen already, and the awl goes out behind to where it had to go
move('unseen', 'staff', 1.65,
    (.22, dict(p=(.0, -.04, .0), pr=(0, 8, 0), s=(10, 6, 0), look=(16, 8), R=(-.24, .08, .24), W=(-.1, .85, .5), L=(.12, .14, .32), A=(0, .95, .3), F=(-.6, .1, .8))),
    (.46, dict(fl=(.15, -.05, 74), step=.22, p=(.02, -.05, -.03), pr=(0, 40, 0), s=(4, 28, 3), look=(-2, 74), R=(.05, .14, .24), W=(-.12, .06, .99), L=(.4, .24, .1), A=(.2, .97, .1), F=(0, 0, 1), wind=6)),
    (.61, dict(p=(.02, -.06, -.02), pr=(0, 44, 0), R=(.05, .14, .09), W=(-.12, .05, .99), fr=(-.05, .32, 48), step=.22)),
    (.72, dict(p=(.0, -.1, .13), pr=(0, 62, 0), s=(-3, 28, 0), look=(-14, 156), R=(-.05, .135, .4), W=(-.04, -.02, 1), L=(.24, .42, -.36), A=(.1, .98, -.1), F=(.5, 0, -.8), wind=0, tag='hit')),
    (.775, dict(p=(.0, -.11, .175), R=(-.05, .12, .6), W=(-.03, -.03, 1))),
    (1.02, dict(p=(.0, -.1, .13), look=(-6, 96), R=(-.1, .14, .52), W=(-.16, .3, .94))),
    (1.18, dict(fl=(.1, .03, 14), step=.2, p=(.0, -.06, .05), pr=(0, 24, 0), s=(3, 12, 0), look=(2, 20), R=(-.24, .14, .34), W=(-.3, .74, .6), L=(.26, .16, .1), A=(.1, .98, .1), F=(0, 0, 1))),
    (1.38, dict(p=(.0, -.03, .02), pr=(0, 4, 0), s=(4, 2, 0), look=(3, 0), R=(-.21, .06, .22), W=(-.02, .8, .6), L=(.15, .06, .24))),
    home=1.52, back=False, jolt=.5)

# steel on the bowl, as one strikes a light, with whoever it is in between
move('flint', 'staff', 1.9,
    (.22, dict(p=(.0, -.05, .0), pr=(2, 0, 0), s=(12, 0, 0), look=(14, 4), R=(-.2, .12, .28), W=(.1, .8, .58), L=(.13, .12, .32), A=(0, .97, .2), F=(-.6, .1, .8))),
    (.54, dict(p=(.0, .0, -.06), pr=(-3, -14, 0), s=(-14, -14, 5), look=(6, 0), R=(-.26, .53, -.06), W=(-.2, .86, -.46), L=(.3, -.26, .04), A=(.1, .97, .2), F=(0, 0, 1), wind=8)),
    (.67, dict(R=(-.2, .52, .16), W=(-.1, .9, .42), L=(.18, -.2, .34), A=(.0, .98, .2), F=(-.3, 0, .95), fl=(.1, .34, 8), step=.22)),
    (.75, dict(p=(.0, -.13, .16), pr=(5, -4, 0), s=(20, -8, 0), look=(12, 0), R=(-.07, .24, .44), W=(.22, -.3, .93), L=(.06, -.08, .52), A=(.0, .98, .2), F=(-.6, 0, .8), wind=0, tag='hit')),
    (.80, dict(p=(.0, -.16, .19), s=(24, -8, 0), R=(-.06, .16, .46), W=(.24, -.42, .88), L=(.06, -.12, .53))),
    (1.04, dict(p=(.0, -.06, .08), pr=(-1, 0, 0), s=(-4, 0, 0), look=(-10, 0), R=(-.34, .34, .28), W=(-.3, .93, .2), L=(.3, .06, .34), A=(.1, .97, .1), F=(-.5, 0, .85))),
    (1.26, dict(p=(.0, -.055, .06), s=(-6, 0, 0), look=(-12, 0), R=(-.35, .35, .26), L=(.3, .08, .32))),
    (1.54, dict(fl=(.1, .03, 14), step=.22, p=(.0, -.03, .02), pr=(0, 2, 0), s=(4, 0, 0), look=(4, 0), R=(-.22, .08, .24), W=(-.05, .85, .5), L=(.16, .07, .26), A=(0, .95, .3), F=(-.6, .1, .8))),
    home=1.74, back=False, jolt=.8)
# the oracle of the tide: the whole of her goes down, up on her toes and over, as the water does, and breaks
move('breaker', 'staff', 1.75,
    (.26, dict(p=(-.01, -.11, -.03), pr=(4, -18, 0), s=(18, -18, 0), look=(4, 0), R=(-.32, -.08, .02), W=(-.5, .3, -.8), L=(.04, .1, .38), A=(0, .5, .86))),
    (.48, dict(p=(-.01, -.02, -.03), pr=(-3, -16, 0), s=(-6, -18, -5), look=(-4, 0), R=(-.36, .32, -.04), W=(-.6, .5, -.62), L=(.08, .26, .36), wind=8)),
    (.66, dict(p=(.0, .02, .01), pr=(-5, 0, 0), s=(-14, -2, 0), look=(-6, 0), R=(-.12, .54, .08), W=(-.1, .84, -.52), g=1, go=-.2, wind=10)),
    (.76, dict(p=(.0, -.01, .06), R=(-.12, .46, .3), W=(-.04, .96, .28), g=1, go=-.2, fr=(-.11, .36, -8), step=.24)),
    (.82, dict(p=(.0, -.17, .17), pr=(8, 2, 0), s=(22, 6, 0), look=(4, 0), R=(-.19, .16, .4), W=(.14, .02, .99), g=1, go=-.2, wind=0, tag='hit')),
    (.92, dict(p=(.0, -.25, .18), pr=(11, 6, 0), s=(36, 12, 2), look=(16, 0), R=(-.18, -.08, .38), W=(.2, -.36, .91), g=1, go=-.2)),
    (1.10, dict(p=(.0, -.21, .13), pr=(8, 8, 0), s=(32, 12, 2), look=(12, 0), R=(-.17, -.1, .32), W=(.2, -.22, .95), g=1, go=-.2)),
    (1.38, dict(p=(.0, -.05, .02), pr=(1, 6, 0), s=(6, 2, 0), look=(0, 0), R=(-.21, .08, .28), W=(.0, .84, .54), g=0, L=(.17, .02, .16))),
    home=1.6, back=False, jolt=1.1)
# the winged abbot rings before he strikes: one pull to a side that gets the bell going, over to the other shoulder, and down with all its weight across whoever is below
move('knell', 'staff', 1.7,
    (.20, dict(p=(-.01, -.03, .0), pr=(1, -16, 0), s=(4, -18, -4), look=(-2, 0), R=(-.36, .12, .12), W=(-.66, .74, .1), L=(.1, .12, .32), A=(0, .6, .8))),
    (.38, dict(p=(.01, -.05, .02), pr=(1, 12, 0), s=(7, 12, 2), R=(-.08, .2, .38), W=(.1, .84, .54), L=(.14, .14, .34))),
    (.58, dict(fl=(.2, -.05, 40), step=.24, p=(.04, -.05, -.05), pr=(-1, 34, 0), s=(-5, 32, 7), look=(-2, 0), R=(.12, .38, .16), W=(.56, .74, -.36), g=1, go=-.18, wind=9)),
    (.70, dict(p=(.02, -.07, .04), R=(.1, .38, .32), W=(.46, .76, .46), g=1, go=-.18, fr=(-.13, .3, -14), step=.22)),
    (.77, dict(p=(.0, -.13, .13), pr=(4, 4, 0), s=(13, -2, -2), look=(3, 0), R=(-.06, .19, .43), W=(-.06, -.12, .99), g=1, go=-.18, wind=0, tag='hit')),
    (.88, dict(p=(-.02, -.15, .13), pr=(5, -24, 0), s=(18, -28, -6), look=(6, 0), R=(-.3, -.02, .32), W=(-.6, -.42, .68), g=0, L=(.06, .02, .34))),
    (1.04, dict(p=(-.02, -.14, .12), pr=(5, -28, 0), s=(17, -32, -6), R=(-.36, -.04, .2), W=(-.76, -.36, .54))),
    (1.24, dict(fl=(.1, .03, 14), step=.2, p=(-.01, -.05, .05), pr=(1, -10, 0), s=(5, -10, -2), look=(0, 0), R=(-.32, .1, .22), W=(-.46, .84, .3), L=(.15, .04, .22))),
    home=1.52, back=False, jolt=.9)
# the jailer brands what is his: one hand holds it still, the iron comes from behind the shoulder, and turns, and only then is taken away
move('brand', 'staff', 1.85,
    (.24, dict(p=(.0, -.03, .0), pr=(0, 6, 0), s=(4, 4, 0), look=(2, 0), R=(-.22, .16, .3), W=(-.04, .8, .6), L=(.16, .02, .24), A=(0, .7, .7), F=(-1, 0, 0))),
    (.52, dict(p=(-.015, -.05, -.05), pr=(-1, -34, 0), s=(-4, -28, -4), look=(0, 0), R=(-.4, .3, -.14), W=(-.1, .3, .95), L=(.1, .12, .42), A=(0, .8, .6), F=(-1, 0, 0), wind=8)),
    (.63, dict(p=(-.01, -.08, .06), R=(-.41, .34, -.08), W=(.04, .08, .99), L=(.06, .14, .54), A=(0, .85, .5), F=(-1, 0, 0), fl=(.1, .3, 10), step=.24)),
    (.70, dict(p=(.0, -.12, .13), pr=(5, -24, 0), s=(12, -18, -3), look=(3, 0), R=(-.36, .34, .14), W=(.32, -.3, .9), L=(.08, .08, .52), A=(0, .85, .5), F=(-1, 0, 0), wind=0, tag='hit')),
    (.76, dict(p=(.0, -.14, .16), pr=(6, -20, 0), s=(17, -14, -5), R=(-.31, .3, .25), W=(.32, -.4, .86), L=(.08, .06, .52))),
    (1.00, dict(p=(.0, -.155, .15), pr=(7, -16, 0), s=(20, -8, 6), look=(4, 8), R=(-.3, .24, .26), W=(.32, -.34, .88))),
    (1.20, dict(p=(.0, -.09, .06), pr=(0, -26, 0), s=(2, -20, 0), look=(-4, 0), R=(-.38, .28, .02), W=(-.1, .6, .8), L=(.16, .14, .5))),
    (1.36, dict(R=(-.3, .2, .16), W=(-.07, .76, .65))),
    (1.50, dict(p=(.0, -.04, .02), pr=(0, 2, 0), s=(3, 0, 0), look=(0, 0), R=(-.23, .1, .24), W=(-.04, .9, .43), L=(.17, .02, .18), A=(0, .7, .7))),
    home=1.7, back=False, jolt=.8)
# the usurper has no need of the staff: it stands aloft, out of the way, while the empty hand closes on a throat, lifts, and throws away what is left
move('grasp', 'staff', 1.7,
    (.24, dict(p=(-.01, .0, -.02), pr=(-1, 8, 0), s=(-3, 12, 0), look=(-6, 0), R=(-.32, .18, .12), W=(-.2, .97, .0), L=(.22, .06, .16), A=(0, .5, .86), F=(-.6, .6, 0))),
    (.44, dict(p=(-.01, -.03, -.05), pr=(0, 24, 0), s=(0, 26, 3), look=(-6, 0), R=(-.36, .32, .04), W=(-.3, .93, -.2), L=(.33, .12, -.1), A=(.2, .8, .5), F=(-1, 0, 0), wind=7)),
    (.56, dict(L=(.26, .22, .2), A=(0, .8, .6), F=(-1, 0, 0), fl=(.11, .4, 4), step=.24)),
    (.61, dict(p=(.0, -.11, .19), pr=(3, -10, 0), s=(6, -20, -2), look=(-4, 0), R=(-.36, .34, -.06), W=(-.08, .84, -.54), L=(.03, .32, .5), A=(0, .8, .6), F=(-1, 0, 0), wind=0, tag='hit')),
    (.70, dict(p=(.0, -.12, .2), pr=(3, -13, 0), s=(7, -25, -2), L=(.02, .32, .51))),
    (.98, dict(p=(.0, -.02, .15), pr=(-2, -10, 0), s=(-7, -18, -3), look=(-12, 0), R=(-.36, .36, -.06), W=(-.2, .9, -.38), L=(.04, .5, .42), A=(0, .7, .7))),
    (1.10, dict(p=(.0, -.05, .1), pr=(1, 14, 0), s=(3, 22, 3), look=(0, 10), L=(.38, .14, .22), A=(.6, .5, .6), F=(-.4, .9, 0))),
    (1.28, dict(fl=(.1, .03, 14), step=.2, p=(.0, -.03, .02), pr=(0, 6, 0), s=(1, 6, 0), look=(-4, 0), R=(-.26, .14, .22), W=(-.05, .98, .16), L=(.22, .04, .12), A=(0, .5, .86), F=(-.6, .6, 0))),
    home=1.52, back=False, blade=False, jolt=.7)
# ---- what finishes a hero: each of those who cast has an end of its own
# the hammer thrower: all of him leans away from what he swings, and that is what he is seen by
# the hammer thrower: all of him leans away from what he swings, and the shaft trails, so that its butt goes by under the left arm
move('gyre', 'staff', 2.0,
    (.22, dict(p=(.0, -.06, .0), pr=(2, -22, 0), s=(12, -18, 0), look=(4, 8), R=(-.16, .02, .36), W=(-.66, .1, .74), g=1, go=-.2)),
    (.38, dict(fl=round_('fl', 80, 1.2), step=.2, p=(.0, -.08, .0), pr=(-2, 44, 0), s=(0, -18, 0), look=(2, 60), r=(.04, .0, .46), w=(-.58, .02, .81), g=1, go=-.2, wind=8)),
    (.58, dict(fr=round_('fr', 210, 1.2), step=.22, p=(.0, -.09, .0), pr=(-7, 206, 0), s=(-11, -16, 0), look=(0, 240), r=(.05, .02, .48), w=(-.56, .06, .82), g=1, go=-.2, wind=12)),
    (.74, dict(fl=round_('fl', 385, 1.4), step=.2, p=(.0, -.1, .0), pr=(-9, 306, 0), s=(-14, -12, 0), look=(0, 356), r=(.05, .02, .48), w=(-.54, .02, .84), g=1, go=-.2)),
    (.86, dict(fr=(-.06, .3, 18), step=.2)),
    (.90, dict(p=(.0, -.15, .03), pr=(-9, 384, 0), s=(-15, 4, 0), look=(4, 360), R=(.2, .0, .42), W=(-.17, -.04, .98), g=1, go=-.2, wind=0, tag='hit')),
    (.98, dict(p=(.01, -.15, .04), pr=(-8, 404, 0), s=(-14, 12, 0), look=(4, 362), R=(.34, .04, .3), W=(.24, .08, .97), g=1, go=-.2)),
    (1.22, dict(p=(.01, -.1, .03), pr=(-4, 402, 0), s=(-10, 12, 0), look=(-4, 362), R=(.24, .2, .4), W=(.1, .84, .53), g=1, go=-.2)),
    (1.38, dict(R=(.08, .16, .38), W=(.1, .9, .42), g=1, go=-.2)),
    (1.58, dict(fr=round_('fr', 360), step=.22, p=(.0, -.03, .02), pr=(0, 376, 0), s=(3, 2, 0), look=(2, 361), R=(-.18, .12, .28), W=(-.02, .94, .34), g=0, L=(.17, .04, .2), A=(0, .5, .86), F=(-.6, .6, 0))),
    home=1.78, end=P(_s, pr=(0, 370, 0), look=(0, 360), FR=round_('fr', 360) + (0,), FL=round_('fl', 360) + (0,)), hits=[.90], back=False, jolt=1)
# the last taper does to others what will be done to it: a long breath in, and out, bent over them with the hands behind the back, as a child over a cake
move('blowout', 'staff', 2.0,
    (.24, dict(p=(.0, -.03, .0), pr=(0, 4, 0), s=(6, 4, 0), look=(6, 0), R=(-.3, .08, .2), W=(-.1, .98, .16), L=(.24, .04, .22), A=(0, .7, .7))),
    (.62, dict(p=(.0, .005, -.07), pr=(-5, 0, 0), s=(-23, 0, 0), look=(-22, 0), R=(-.42, .1, .02), W=(-.34, .93, .1), L=(.42, .12, .02), A=(.6, .6, .5), wind=5)),
    (.78, dict(R=(-.42, -.02, -.12), W=(-.36, .88, -.3), L=(.4, .0, -.12), fl=(.1, .4, 6), step=.25)),
    (.90, dict(p=(.0, -.14, .22), pr=(10, 0, 0), s=(34, 0, 0), look=(40, 0), R=(-.32, .02, -.3), W=(-.3, .7, -.64), L=(.3, .02, -.3), A=(.2, .5, -.84), F=(0, .85, .5), wind=0, tag='hit')),
    (1.08, dict(p=(.0, -.16, .24), pr=(11, 0, 0), s=(40, 0, 0), look=(48, 0), R=(-.3, .04, -.32), W=(-.26, .62, -.74), L=(.28, .04, -.32))),
    (1.40, dict(p=(.0, -.165, .24), s=(40, 0, 0), look=(44, 8))),
    (1.62, dict(fl=(.1, .03, 14), step=.24, p=(.0, -.05, .06), pr=(1, 0, 0), s=(8, 0, 0), look=(0, 0), R=(-.36, .02, .06), W=(-.2, .95, .1), L=(.3, .02, .08), A=(.2, .6, .7), F=(-.6, .6, 0))),
    home=1.84, back=False, blade=False, jolt=.3)
# the mother of lanterns opens her arms, closes them, and rocks what she has in them until it does not cry
move('lullaby', 'staff', 2.4,
    (.26, dict(p=(.0, -.02, .0), pr=(0, 0, 0), s=(4, 0, 0), look=(6, 0), R=(-.32, .1, .18), W=(-.24, .93, .2), L=(.3, .06, .18), A=(.2, .5, .85))),
    (.62, dict(p=(.0, .01, -.04), pr=(-3, 0, 0), s=(-13, 0, 0), look=(-4, 0), R=(-.47, .24, .04), W=(-.6, .78, .1), L=(.47, .24, .04), A=(.75, .6, .2), F=(0, -.2, 1), wind=6)),
    (.80, dict(R=(-.42, .24, .3), W=(-.2, .84, .5), L=(.4, .24, .32), A=(.3, .7, .64), F=(-.6, 0, .6), fl=(.12, .36, 8), step=.26)),
    (.92, dict(p=(.0, -.1, .17), pr=(6, 0, 0), s=(20, 0, 0), look=(10, 0), R=(-.17, .14, .5), W=(.6, .62, .5), L=(.15, .16, .5), A=(-.6, .5, .6), F=(-.7, -.1, -.7), wind=0, tag='hit')),
    (1.10, dict(p=(.0, -.12, .17), pr=(7, 0, 0), s=(27, 0, 0), look=(16, 10), R=(-.13, .1, .45), W=(.74, .58, .34), L=(.12, .12, .45), A=(-.75, .4, .5))),
    (1.34, dict(p=(.035, -.12, .17), pr=(7, 0, -4), s=(27, 6, -8), look=(18, 12))),
    (1.60, dict(p=(-.035, -.12, .17), pr=(7, 0, 4), s=(27, -6, 8), look=(18, 6))),
    (1.84, dict(p=(.01, -.1, .15), pr=(5, 0, 0), s=(20, 0, 0), look=(12, 8), R=(-.15, .1, .44), W=(.6, .7, .36))),
    (2.02, dict(fl=(.1, .03, 14), step=.24, p=(.0, -.04, .05), pr=(1, 0, 0), s=(5, 0, 0), look=(2, 0), R=(-.27, .1, .28), W=(-.1, .94, .3), L=(.26, .06, .24), A=(.1, .5, .86), F=(-.6, .6, 0))),
    home=2.22, back=False, blade=False, jolt=.4)
# the alchemist breaks the flask on whoever is in front, and knows better than to stay and watch
# bowled along the floor, from behind and as low as it goes: whoever is hit by it is hit by what comes up
move('flask', 'staff', 2.2,
    (.24, dict(p=(.0, -.03, .0), pr=(0, 6, 0), s=(4, 6, 0), look=(4, 8), R=(-.28, .04, .16), W=(-.2, .92, .1), L=(.1, .24, .32), A=(0, 1, .05), F=(0, 0, 1))),
    (.38, dict(L=(.36, .06, .02), A=(.5, .8, .1), F=(0, 0, 1))),
    (.52, dict(p=(.0, -.24, -.03), pr=(8, 18, 0), s=(36, 20, 0), look=(-30, -4), R=(-.14, .06, .4), W=(-.04, .99, .1), L=(.22, .14, -.46), A=(.0, .9, -.4), F=(0, .4, .9), wind=8)),
    (.62, dict(L=(.24, -.36, -.12), A=(.05, -.6, .5), F=(0, .5, .6), R=(-.24, .04, .34), W=(-.16, .98, .04), fl=(.1, .46, 8), step=.22)),
    (.70, dict(p=(.0, -.27, .22), pr=(9, -10, 0), s=(33, -12, 0), look=(-26, 0), R=(-.36, .06, .22), W=(-.3, .95, -.04), L=(.05, -.26, .46), A=(.0, .2, .98), F=(0, -.98, .2), wind=0, tag='hit')),
    (.77, dict(p=(.0, -.28, .24), L=(.03, -.12, .54), A=(.0, .5, .86), F=(0, -.86, .5))),
    (.98, dict(fl=(.17, -.02, 66), step=.2, p=(.02, -.15, .04), pr=(4, 40, 0), s=(16, 20, 0), look=(12, 62), R=(-.28, .08, .18), W=(-.2, .86, .46), L=(.26, .3, .16), A=(-.3, .8, .4), F=(0, 0, 1))),
    (1.18, dict(fr=(.0, .1, 104), step=.2, p=(.03, -.27, .0), pr=(8, 100, 0), s=(34, 14, 0), look=(36, 112), r=(-.2, .06, .3), w=(-.2, .9, .4), l=(.06, .42, .2), v=(-.92, .3, .2), vz=(.2, .1, .97))),
    (1.44, dict(p=(.03, -.29, .0), s=(38, 14, 0), look=(42, 112))),
    (1.62, dict(p=(.02, -.2, .0), pr=(5, 80, 0), s=(20, 0, 0), look=(4, 34), l=(.12, .3, .24), v=(-.6, .75, .2))),
    (1.76, dict(fr=(-.1, .0, -8), step=.22, p=(.01, -.08, .01), pr=(2, 30, 0), s=(8, 4, 0), look=(2, 4), R=(-.2, .08, .26), W=(-.06, .86, .5), L=(.2, .06, .22), A=(0, .8, .6))),
    (1.96, dict(fl=(.1, .03, 14), step=.18)),
    home=2.06, back=False, blade=False, jolt=.5)
# the priestess: across the throat from side to side, the cup held under it, and then to heaven with what there is in it
move('communion', 'staff', 2.0,
    (.24, dict(p=(.0, -.03, .0), pr=(0, 10, 0), s=(5, 10, 0), look=(4, 0), R=(-.2, .1, .28), W=(-.1, .85, .5), L=(.1, .06, .36), A=(0, 1, .05), F=(0, 0, 1))),
    (.54, dict(p=(.01, -.03, -.05), pr=(0, 32, 0), s=(-3, 30, 4), look=(-3, 0), R=(.14, .3, .22), W=(.86, .46, -.2), L=(.22, -.08, .32), A=(0, 1, .05), F=(0, 0, 1), wind=7)),
    (.70, dict(R=(.08, .29, .38), W=(.88, .2, .42), fr=(-.11, .3, -10), step=.22)),
    (.77, dict(p=(.0, -.07, .13), pr=(1, 2, 0), s=(4, -4, 0), look=(0, 0), R=(-.12, .2, .47), W=(-.02, -.03, 1), L=(.24, -.1, .34), A=(0, 1, .05), F=(0, 0, 1), wind=0, tag='hit')),
    (.90, dict(p=(.0, -.06, .12), pr=(0, -28, 0), s=(-3, -34, -4), look=(4, 0), R=(-.45, .2, .2), W=(-.9, .14, .4), L=(.14, .0, .42), A=(0, 1, .05), F=(0, 0, 1))),
    (1.20, dict(p=(.0, -.0, .1), pr=(-4, -22, 0), s=(-17, -22, -4), look=(-26, 0), R=(-.5, .16, .02), W=(-.96, .24, -.1), L=(.1, .54, .18), A=(0, 1, -.05), F=(0, .05, 1))),
    (1.50, dict(p=(.0, .0, .095), s=(-19, -22, -4), look=(-28, 0), R=(-.5, .18, .0), W=(-.95, .3, -.1), L=(.1, .55, .16))),
    (1.70, dict(fr=(-.1, .0, -14), step=.22, p=(.0, -.03, .03), pr=(0, -4, 0), s=(0, -4, 0), look=(-4, 0), R=(-.28, .08, .22), W=(-.3, .92, .24), L=(.13, .12, .3), A=(0, 1, .05), F=(0, 0, 1))),
    home=1.86, back=False, jolt=.5)
# the winged abbot calls to prayer: the staff goes up with both hands and comes down on its foot, and he kneels where it stands
move('angelus', 'staff', 2.2,
    (.24, dict(p=(.0, -.04, .0), pr=(1, 0, 0), s=(8, 0, 0), look=(10, 0), R=(-.1, .12, .34), W=(-.02, 1, .02), g=1, go=-.18)),
    (.68, dict(p=(.0, .012, -.02), pr=(-4, 0, 0), s=(-15, 0, 0), look=(-18, 0), R=(-.09, .52, .24), W=(-.02, .98, -.18), g=1, go=-.18, wind=10)),
    (.86, dict(p=(.0, -.01, .06), R=(-.09, .52, .36), W=(-.02, 1, -.04), g=1, go=-.18, fl=(.13, .34, 8), step=.24)),
    (.97, dict(p=(.0, -.17, .14), pr=(6, 0, 0), s=(18, 0, 0), look=(10, 0), R=(-.09, .16, .5), W=(.0, .99, .12), g=1, go=-.18, wind=0, tag='hit')),
    (1.10, dict(p=(.0, -.31, .12), pr=(6, 0, 0), s=(24, 0, 0), look=(22, 0), R=(-.09, .19, .48), W=(.0, 1, .04), g=1, go=-.18, fr=(-.13, -.22, -10, 58), step=.19)),
    (1.52, dict(p=(.0, -.32, .11), s=(28, 0, 0), look=(30, 0), R=(-.09, .19, .47), W=(.0, 1, .04), g=1, go=-.18)),
    (1.78, dict(p=(.0, -.14, .05), pr=(2, 0, 0), s=(8, 0, 0), look=(2, 0), R=(-.17, .14, .32), W=(-.04, .98, .18), g=0, L=(.15, .08, .26), fr=(-.12, -.06, -22, 0), step=.22)),
    home=2.04, back=False, blade=False, jolt=1.4)
# the jailer takes them by the collar with both fists, staff and all, draws back that burning face, and brings it down on theirs
move('headlong', 'staff', 1.9,
    (.22, dict(p=(.0, -.04, .0), pr=(1, 0, 0), s=(6, 0, 0), look=(4, 0), R=(-.26, .12, .26), W=(-.06, .96, .26), L=(.2, .1, .28), A=(0, .8, .6), F=(-1, 0, 0))),
    (.46, dict(p=(.0, -.07, .07), pr=(2, 0, 0), s=(9, 0, 0), look=(0, 0), R=(-.26, .22, .46), W=(-.14, .98, .1), L=(.22, .22, .48), A=(0, .95, .3), F=(-1, 0, 0), fl=(.11, .26, 8), step=.23)),
    (.68, dict(p=(.0, -.03, -.06), pr=(-9, 0, 0), s=(-26, 0, 0), look=(-26, 0), R=(-.26, .28, .44), W=(-.14, .98, .1), L=(.22, .28, .46), wind=5)),
    (.73, dict(s=(-24, 0, 0), look=(-24, 0))),
    (.82, dict(p=(.0, -.13, .2), pr=(9, 0, 0), s=(31, 0, 0), look=(30, 0), R=(-.27, .06, .34), W=(-.22, .96, .16), L=(.24, .07, .34), wind=0, fr=(-.12, .12, -14), step=.2, tag='hit')),
    (.94, dict(p=(.0, -.15, .22), pr=(10, 0, 0), s=(35, 0, 0), look=(34, 0), R=(-.27, .04, .33), W=(-.22, .96, .16), L=(.24, .05, .33))),
    (1.14, dict(p=(.0, -.12, .17), pr=(5, 0, 0), s=(18, 0, 0), look=(8, 0), L=(.2, .16, .4))),
    (1.28, dict(p=(.0, -.07, .1), pr=(1, -12, 0), s=(3, -14, 0), look=(-6, 4), R=(-.3, .12, .26), W=(-.2, .94, .28), L=(.14, .2, .54), A=(0, .95, .3), F=(-.8, 0, .6))),
    (1.46, dict(fl=(.1, .03, 14), step=.22, p=(.0, -.04, .04), pr=(0, -4, 0), s=(2, -4, 0), look=(-4, 0), R=(-.25, .08, .22), W=(-.06, .95, .3), L=(.2, .06, .24), A=(0, .5, .86))),
    home=1.72, back=False, blade=False, jolt=1.4)
# the oracle needs no sea: a hand on the crown, down, and held down, whatever it does, until it stops
move('drown', 'staff', 2.3,
    (.24, dict(p=(.0, -.03, .0), pr=(0, 4, 0), s=(4, 4, 0), look=(2, 0), R=(-.29, .1, .24), W=(-.06, 1, .06), L=(.15, .1, .3), A=(0, .7, .7), F=(-.6, -.6, .4))),
    (.56, dict(p=(.0, .0, -.03), pr=(-2, 20, 0), s=(-9, 20, 2), look=(-4, 0), R=(-.32, .14, .28), W=(-.08, .99, .1), L=(.3, .46, .08), A=(.2, .97, .1), F=(0, -.1, 1), wind=5)),
    (.70, dict(L=(.2, .46, .34), A=(.05, .75, .66), F=(0, -.66, .75), fl=(.11, .36, 6), step=.24)),
    (.82, dict(p=(.0, -.23, .15), pr=(7, -8, 0), s=(28, -14, 0), look=(18, 0), R=(-.35, .3, .2), W=(-.14, .99, .04), L=(.05, .0, .5), A=(0, .1, .99), F=(0, -.99, .1), wind=0, fr=(-.13, -.22, -10, 40), step=.2, tag='hit')),
    (1.00, dict(p=(.0, -.33, .12), pr=(8, -6, 0), s=(36, -12, 0), look=(26, 0), R=(-.34, .3, .14), W=(-.14, .99, .0), L=(.05, -.28, .43), A=(0, -.1, 1), F=(0, -1, -.1))),
    (1.16, dict(p=(.012, -.31, .12), s=(33, -8, 3), L=(.08, -.22, .43))),
    (1.30, dict(p=(-.01, -.335, .12), s=(37, -14, -3), L=(.03, -.3, .43))),
    (1.42, dict(p=(.006, -.32, .12), s=(35, -10, 1), L=(.06, -.26, .43))),
    (1.64, dict(p=(.0, -.335, .12), s=(37, -12, 0), look=(30, 0), L=(.05, -.3, .42))),
    (1.88, dict(p=(.0, -.14, .05), pr=(2, 0, 0), s=(10, 0, 0), look=(2, 0), R=(-.27, .12, .26), W=(-.06, .98, .16), L=(.18, .02, .28), A=(0, .5, .86), F=(-.6, -.6, .4), fr=(-.12, -.06, -22, 0), step=.22)),
    home=2.12, back=False, blade=False, jolt=.7)
# the pilgrim has walked a long way with that crook: it goes in low, takes an ankle, and he leans back with all the road he has behind him
move('haul', 'staff', 2.0,
    (.22, dict(p=(.0, -.05, .0), pr=(1, -10, 0), s=(10, -10, 0), look=(8, 0), R=(-.24, .12, .24), W=(-.1, .9, .42), g=1, go=-.18)),
    (.50, dict(p=(-.01, -.12, -.04), pr=(2, -30, 0), s=(14, -22, -3), look=(14, 4), R=(-.3, .12, .06), W=(-.3, .3, .9), g=1, go=-.18, wind=7)),
    (.62, dict(R=(-.26, .02, .24), W=(-.24, -.34, .9), g=1, go=-.18, fl=(.12, .34, 10), step=.23)),
    (.71, dict(p=(.0, -.2, .14), pr=(6, -4, 0), s=(25, 0, 0), look=(10, 0), R=(-.17, -.08, .46), W=(.04, -.62, .78), g=1, go=-.18, wind=0, tag='hit')),
    (.84, dict(p=(.0, -.22, .13), R=(-.16, -.12, .45), W=(.06, -.58, .81), g=1, go=-.18)),
    (1.10, dict(p=(.0, -.15, -.07), pr=(-8, -10, 0), s=(-24, -10, 0), look=(8, 0), R=(-.14, .04, .3), W=(.05, -.1, .99), g=1, go=-.18, wind=4)),
    (1.36, dict(p=(.0, -.14, -.08), pr=(-9, -12, 0), s=(-27, -14, 0), look=(4, 0), R=(-.14, .1, .24), W=(.05, .16, .98), g=1, go=-.18)),
    (1.58, dict(fl=(.1, .03, 14), step=.24, p=(.0, -.05, -.02), pr=(-1, -6, 0), s=(-2, -6, 0), look=(0, 0), R=(-.21, .12, .26), W=(-.04, .9, .42), g=0, L=(.17, .06, .24), A=(0, .5, .86))),
    home=1.82, back=False, jolt=.8)
# the watch keeps a wall, and knows what a wall is for: the staff goes in low and across, and whoever comes up on it goes over
move('overboard', 'staff', 2.0,
    (.22, dict(p=(.0, -.06, .0), pr=(1, -6, 0), s=(9, -6, 0), look=(2, 0), R=(-.26, .08, .28), W=(-.1, .84, .54), L=(.18, .04, .28), A=(0, .5, .86))),
    (.48, dict(p=(.0, -.22, -.04), pr=(5, 0, 0), s=(24, 0, 0), look=(-6, 0), R=(-.24, -.1, .26), W=(.98, .1, .16), g=1, go=.44, wind=6)),
    (.62, dict(p=(.0, -.27, .02), R=(-.23, -.2, .3), W=(.99, .04, .06), g=1, go=.44, fl=(.14, .34, 10), step=.22)),
    (.72, dict(p=(.0, -.25, .14), pr=(6, 0, 0), s=(24, 0, 0), look=(-10, 0), R=(-.23, -.15, .46), W=(.99, .06, .0), g=1, go=.44, wind=0, tag='hit')),
    (.92, dict(p=(.0, -.08, .13), pr=(-1, 8, 0), s=(-2, 10, 2), look=(-16, 6), R=(-.24, .24, .48), W=(.98, .16, -.06), g=1, go=.44)),
    (1.10, dict(p=(.01, .0, .09), pr=(-5, 18, 2), s=(-18, 22, 5), look=(-24, 14), R=(-.2, .54, .22), W=(.93, .1, -.36), g=1, go=.44)),
    (1.34, dict(p=(.01, .0, .085), s=(-19, 24, 6), look=(-14, 26), R=(-.19, .53, .16), W=(.9, .06, -.42), g=1, go=.44)),
    (1.58, dict(fl=(.1, .03, 14), step=.22, p=(.0, -.04, .03), pr=(0, 2, 0), s=(2, 2, 0), look=(2, 4), R=(-.24, .16, .28), W=(.1, .94, .32), g=0, L=(.19, .08, .22), A=(0, .5, .86))),
    home=1.82, back=False, blade=False, jolt=.7)
# the scythe goes flat and low, from one side of the row to the other, and back for what is left standing
move('reap', 'hammer', 1.7,
    (.18, dict(p=(-.02, -.05, -.02), pr=(2, -20, 0), s=(10, -14, 0), look=(2, 0), R=(-.2, .0, .2), W=(-.6, .4, .6), go=-.2)),
    (.48, dict(p=(-.04, -.09, -.05), pr=(2, -58, 0), s=(10, -44, -4), look=(2, 0), R=(-.32, .04, -.08), W=(-.86, -.02, -.5), ws=(-.4, 0, .9), go=-.2, wind=8)),
    (.60, dict(p=(-.02, -.12, .02), pr=(4, -34, 0), s=(14, -18, 0), R=(-.3, .0, .24), W=(-.8, -.06, .6), ws=(.6, 0, .8), fl=(.14, .26, 12), step=.2)),
    (.68, dict(p=(.0, -.13, .09), pr=(6, -4, 0), s=(17, 12, 0), look=(3, 0), R=(-.23, .03, .44), W=(.06, .02, 1), ws=(1, 0, 0), wind=0, tag='hit')),
    (.80, dict(p=(.02, -.12, .09), pr=(5, 26, 0), s=(15, 42, 4), look=(3, 6), R=(.08, .02, .5), W=(.86, .02, .5), ws=(.5, 0, -.86))),
    (.98, dict(p=(.02, -.1, .07), pr=(4, 34, 0), s=(12, 48, 4), look=(2, 4), R=(.2, .06, .42), W=(.98, .16, -.1), ws=(-.1, 0, -1))),
    (1.24, dict(p=(.0, -.06, .03), pr=(1, 6, 0), s=(5, 8, 0), look=(0, 0), R=(-.02, .1, .3), W=(.3, .9, .3), ws=(.6, 0, .6))),
    home=1.56, back=False, jolt=.9)
move('reap_back', 'hammer', 1.7,
    (.18, dict(p=(.01, -.04, -.01), pr=(2, 10, 0), s=(8, 12, 0), look=(1, 0), R=(-.02, .06, .3), W=(.4, .7, .6), ws=(-.8, 0, .6), go=-.18)),
    (.48, dict(p=(.04, -.08, -.04), pr=(1, 44, 0), s=(8, 44, 4), look=(1, 0), R=(.16, .08, .18), W=(.86, .1, -.5), ws=(-.5, 0, -.86), go=-.18, wind=8)),
    (.60, dict(p=(.02, -.11, .03), pr=(3, 22, 0), s=(11, 18, 0), R=(.02, .04, .46), W=(.92, .0, .4), ws=(-.4, 0, .9), fr=(-.13, .16, -18), step=.2)),
    (.68, dict(p=(.0, -.12, .09), pr=(5, -4, 0), s=(14, -8, 0), look=(2, 0), R=(-.23, .05, .45), W=(.08, .02, 1), ws=(-1, 0, 0), wind=0, tag='hit')),
    (.80, dict(p=(-.02, -.11, .09), pr=(4, -34, 0), s=(12, -36, -4), look=(2, -6), R=(-.34, .06, .28), W=(-.86, .08, .5), ws=(-.5, 0, -.86))),
    (.98, dict(p=(-.02, -.09, .07), pr=(3, -42, 0), s=(9, -42, -4), R=(-.36, .1, .12), W=(-.95, .3, -.08), ws=(.1, 0, -1))),
    (1.24, dict(p=(-.01, -.05, .03), pr=(1, -22, 0), s=(5, -10, 0), look=(0, 0), R=(-.22, .1, .2), W=(-.6, .8, .1), ws=(.2, 0, 1), fr=(-.13, -.06, -28), step=.2)),
    home=1.56, back=False, jolt=.9)
# the harvest: the blade hangs a moment behind the crown of roots, hooks over what stands there and hauls it down to the furrow
move('harvest', 'hammer', 2.1,
    (.24, dict(p=(-.02, -.06, -.02), pr=(3, -26, 0), s=(14, -14, 0), look=(4, 0), R=(-.22, -.04, .2), W=(-.7, .1, .6), go=-.2)),
    (.60, dict(p=(-.01, .012, -.04), pr=(-6, -20, 0), s=(-18, -8, -3), look=(-8, 0), R=(-.12, .53, -.02), W=(-.1, .6, -.78), ws=(0, .8, .6), go=-.2, wind=12)),
    (.76, dict(p=(-.01, .014, -.045), s=(-20, -8, -3), R=(-.12, .54, -.04), W=(-.1, .54, -.83), ws=(0, .84, .54))),
    (.90, dict(p=(-.01, -.03, .06), R=(-.07, .47, .3), W=(-.04, .96, .26), ws=(0, -.26, .96), fl=(.13, .28, 8), step=.22)),
    (.97, dict(p=(.0, -.15, .11), pr=(9, -4, 0), s=(24, 4, 0), look=(5, 0), R=(-.1, .06, .46), W=(.02, .06, 1), ws=(0, -1, .06), wind=0, tag='hit')),
    (1.08, dict(p=(.0, -.22, .08), pr=(10, -10, 0), s=(34, -4, 0), look=(14, 0), R=(-.12, -.16, .36), W=(.02, -.34, .94), ws=(0, -.94, -.34))),
    (1.30, dict(p=(-.02, -.2, -.02), pr=(4, -38, 0), s=(26, -26, -3), look=(14, 0), R=(-.24, -.16, .1), W=(-.04, -.3, .95), ws=(0, -.95, -.3))),
    (1.52, dict(p=(-.02, -.18, -.02), R=(-.26, -.15, .08), W=(-.06, -.24, .97), look=(6, 0))),
    (1.74, dict(p=(-.01, -.07, .0), pr=(1, -18, 0), s=(8, -6, 0), look=(0, 0), R=(-.16, .05, .3), W=(-.5, .76, .4), ws=(.2, 0, 1))),
    home=1.96, back=False, jolt=1.4)
# archers who already have an arrow in their fingers: string, breath, and the hand goes back over the shoulder for the next one
LONG['bow'] = .5; _q = P(S['bow'], draw=1)
def snap(name, up, dur, t, low=0, cant=0, wide=0, breath=0):
    """`shots` for somebody who does not begin at the quiver but ends there."""
    base = (-.01, -.05 - low, -.01); turn_ = np.array(aim(up, cant)['vz']); full = t - .13 - breath
    ks = [(.10, dict(p=(-.01, -.045 - low * .4, -.012))), (full * .52, {**pull(up * .5 - 8, .0, cant), 'p': base, 'fr': (-.1 - wide * .2, -.2 - wide, -72), 'step': .18}), (full * .74, dict(fl=(.05, .19 + wide, -16), step=.17)),
          (full, {**pull(up, .97, cant), 'p': (base[0] - .01, base[1], base[2] - .035)}), (t, {**pull(up, 1.05, cant), 'tag': 'hold'}), (t + .02, dict(draw=0)),
          (t + .06, dict(r=tuple(np.array(pull(up, 1.)['r']) - turn_ * .15 + V(-.02, .03, -.03)), l=tuple(np.array(aim(up)['l']) + turn_ * .035 - V(0, .01, 0)), s=(-6, -20, up * BACK + 3), p=(base[0], base[1] + .005, -.02))),
          (t + .26, dict(v=tuple(unit(np.array(aim(up, cant)['v']) + turn_ * .22)), l=tuple(np.array(aim(up)['l']) + turn_ * .02), r=tuple(np.array(pull(up, 1.)['r']) - turn_ * .13 + V(-.03, .0, -.02)))),
          (t + .46, dict(r=(-.2, .36, -.13), er=(-1, .7, .1), w=(.1, 1, -.2), s=(3, -4, 0), draw=0, look=(0, 0))), (t + .50, dict(draw=0)), (t + .52, dict(draw=1)), (t + .66, dict(r=(-.24, .2, .06), w=(-.1, .8, .5)))]
    move(name, _q, dur, *ks, home=dur - .1, hits=[t], blade=False, jolt=0, held='bow')
snap('snapshot', 2, 1.65, .62, cant=-22); snap('snap_low', -14, 1.7, .66, low=.14, cant=42, wide=.07); snap('heartseeker', 4, 2.0, .98, low=.04, cant=-8, wide=.08, breath=.26)
# with no room to draw: the arrow is a dagger, and the bow a stick
move('arrow_stab', _q, 1.25,
    (.10, dict(draw=1)), (.12, dict(p=(-.02, -.1, -.03), R=(-.2, .05, .16), W=(0, .3, .95), draw=0)),
    (.31, dict(p=(-.03, -.08, -.07), pr=(0, -54, 0), s=(0, -28, -7), look=(1, 0), R=(-.24, .4, -.12), W=(-.1, .5, .86), L=(.1, .1, .32))),
    (.42, dict(R=(-.2, .4, .16), W=(-.05, .1, 1), fl=(.12, .48, 4), step=.21)),
    (.47, dict(p=(.0, -.15, .19), pr=(7, -6, 0), s=(18, 14, 3), look=(3, 0), R=(-.06, .16, .43), W=(.04, -.12, .99), L=(.28, .04, -.04), tag='hit')),
    (.56, dict(p=(.0, -.18, .21), pr=(9, 0, 0), s=(24, 20, 3), R=(-.03, .06, .43), W=(.06, -.3, .95))),
    (.76, dict(p=(.0, -.15, .15), R=(-.12, .06, .3), W=(.05, .1, .99), L=(.26, .02, .04))), (1.10, dict(draw=0)),
    home=1.12, blade=False, jolt=.8, held='bow')
move('bow_club', _q, 1.35,
    (.10, dict(draw=1)), (.12, dict(p=(.02, -.08, -.02), draw=0)),
    (.34, dict(p=(.045, -.1, -.05), pr=(0, 40, 0), s=(2, 40, 6), look=(0, 0), L=(.3, .3, -.04), A=(.5, .7, -.5), F=(.6, -.1, .8), R=(-.1, .06, .28), W=(.1, .3, .95))),
    (.47, dict(L=(.32, .26, .2), A=(.72, .68, .1), F=(.2, 0, 1), fl=(.13, .5, 8), step=.23)),
    (.54, dict(p=(.0, -.14, .18), pr=(6, 0, 0), s=(16, -12, -3), look=(2, 0), L=(.1, .12, .45), A=(.12, .3, .95), F=(-.9, 0, .2), R=(-.3, .02, -.02), W=(-.3, .3, .9), tag='hit')),
    (.64, dict(pr=(7, -20, 0), s=(20, -34, -5), L=(-.12, .0, .38), A=(-.72, .1, .68), F=(-.7, 0, -.7))),
    (.84, dict(p=(-.01, -.12, .14), L=(-.1, .02, .32), A=(-.7, .3, .64), R=(-.28, .0, .04))), (1.18, dict(draw=0)),
    home=1.2, blade=False, jolt=.9, held='bow')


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
