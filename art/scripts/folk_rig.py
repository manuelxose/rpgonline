"""The people of Saradyn, stage 4: skeleton, clips and GLB. Outside Blender (numpy, Pillow).

    python art/scripts/folk_rig.py <acolyte|a|b|c> [raw]      after folk_bake.py; leaves <who>_raw.glb in FOLK_TMP for folk_pack.mjs (a: --lambda 18 --quality 92)
                                                             raw: the dressed figure before the bake, in flat colours, to judge weights and clips

Metres of the body (Blender axes) are used throughout; SIZE takes them to the board's units, where the acolyte stands 1.25 tall.
"""
import io, json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from folk_glb import Skeleton, spring, write, euler, quat, GL
from folk_hair import HAIR
from folk_mesh import BONES, IX, read, smooth
from folk_pose import BASE, E, Rig, unit

TMP = os.environ.get('FOLK_TMP') or os.path.join(os.environ.get('TEMP', '/tmp'), 'folk'); SIZE, FPS, GRIP = 1.25 / 1.705, 30, 1.1
V = lambda *a: np.array(a, float)
io_ = lambda t: t * t * (3 - 2 * t); EASE = dict(io=io_, acc=lambda t: t ** 2.2, dec=lambda t: 1 - (1 - t) ** 2.4, lin=lambda t: t)


class Actor:
    """Turns poses into frames. A pose may bring, besides folk_pose's keys, `staff`: place of the fist and direction of the haft."""
    def __init__(s, who, D):
        s.J = json.load(open(os.path.join(TMP, who + '_joints.json')))['joints']; s.waist = who != 'acolyte'; s.lean, s.grip = V(0, 0, 1), GRIP; s.rig = Rig(s.J, s.waist, False); P = {b: D['keep_P'][i] for i, b in enumerate(BONES) if '_0' not in b}; R = {b: D['keep_R'][i] for i, b in enumerate(BONES) if '_0' not in b}
        more = {}; s.floor = float(D['keep_floor'])
        if 'keep_fistR' in D.files: P['WeaponR'], P['WeaponL'] = D['keep_fistR'], D['keep_fistL']
        if 'keep_hang' in D.files: more['Lantern'] = ('WeaponR', D['keep_hang'])
        if s.waist: more['Waist'] = ('Pelvis', P['Waist'])
        s.skel = Skeleton(P, R, SIZE, s.floor, more); s.boff = {S: s.rig.at['Toes' + S] - s.rig.at['Foot' + S] for S in 'RL'}; s.fist = {S: R['Hand' + S].T @ (P['Weapon' + S] - P['Hand' + S]) for S in 'RL'} if 'keep_fistR' in D.files else None
        if s.waist: s.skel.parent['Spine'] = 'Waist'; s.skel.order = []; s._order()
    def _order(s):
        k = s.skel
        def go(b): k.order.append(b); [go(c) for c, q in k.parent.items() if q == b]
        go('Pelvis'); k.ix = {b: i for i, b in enumerate(k.order)}

    def foot(s, S, x, y, lift=0., pitch=0., yaw=0., roll=0., toes=None):
        """Ankle and turn of a foot that would stand flat at x, y: raised on its ball or on its heel it stays where it touches."""
        a = s.rig.ankle[S]; off = s.boff[S] if pitch >= 0 else V(0, .055, -a); flat = E((0, yaw, 0)) @ off; now = E((pitch, yaw, roll)) @ off; q = S.lower(); return {q + 'f': (x + flat[0] - now[0], y + flat[1] - now[1], flat[2] - now[2] + lift), q + 't': (pitch, yaw, roll, max(pitch, 0) * .8 if toes is None else toes)}
    def haft(s, w): z = V(0, -1, 0); z = unit(z - w * (z @ w)); return np.stack([np.cross(w, z), -z, w], 1)
    def planted(s, b, f):
        """Haft standing on the ground at b (x, y) and held over f (x, y)."""
        d = V(f[0] - b[0], f[1] - b[1]); z = np.sqrt(max(s.grip ** 2 - d @ d, .01)); F = V(f[0], f[1], z); return (*F, *unit(F - V(b[0], b[1], 0)))
    def hold(s, S, at, f, n, frame='C'):
        """The hand closed on a place: fingers toward f, palm toward n."""
        q = S.lower(); f = unit(f); n = unit(V(*n) - f * (f @ V(*n))); return {q + 'h': (frame, *(V(*at) - f * .083 - n * .031)), q + 'p': (tuple(f), tuple(n))}

    def frame(s, A, B, t):
        X = {}
        if 'staff' in A:
            st = V(*A['staff']) * (1 - t) + V(*B['staff']) * t; w = unit(st[3:]); fd = unit(V(*A.get('fd', (.35, -.9, .1))) * (1 - t) + V(*B.get('fd', (.35, -.9, .1))) * t); f = unit(fd - w * (fd @ w)); n = -np.cross(f, w); own = dict(rh=('W', *(st[:3] - f * .083 - n * .031)), rp=(tuple(f), tuple(n))); A, B = {**A, **own}, {**B, **own}; X['WeaponR'] = ('world', GL @ s.haft(w) @ s.haft(s.lean).T @ GL.T)
        R, P = s.rig.solve(A, B, t); return R, P, X

    def clip(s, name, frames, loop, wind=0., sway=1.):
        """frames: [(A, B, t)] → times, tracks. Skirt, mantle, hair and lantern follow what the body does."""
        k = s.skel; out, pel, anchor = [], [], []
        for A, B, t in frames: R, P, X = s.frame(A, B, t); G = k.world(R, P, X); out.append((R, P, X)); x = k.places(G, P['Pelvis']); anchor.append((x['Cape'], x.get('Lantern', x['Cape']), x['Skirt'], G['Chest'], G['Pelvis']))
        def push(i):  # acceleration of an anchor as a lean, in degrees
            x = np.array([a[i] for a in anchor]); n = len(x) - 1; v = np.zeros_like(x)
            if loop: v[:-1] = (np.roll(x[:-1], -1, 0) - np.roll(x[:-1], 1, 0)) * FPS / 2; v[-1] = v[0]; a = np.zeros_like(x); a[:-1] = (np.roll(v[:-1], -1, 0) - np.roll(v[:-1], 1, 0)) * FPS / 2; a[-1] = a[0]
            else: v = np.gradient(x, 1 / FPS, axis=0); a = np.gradient(v, 1 / FPS, axis=0)
            return np.degrees(np.arctan2(np.stack([a[:, 2], -a[:, 0]], 1), 9.8)).clip(-28, 28)
        lamp = spring(push(1) * 1.1, FPS, 62, 2.6, loop); cape = spring(push(0) * .5 * sway, FPS, 90, 8, loop); skirt = spring(push(2) * .25 * sway, FPS, 120, 10, loop); hem = spring(cape * .8, FPS, 70, 6, loop); T = np.arange(len(frames)) / FPS; Q = {b: [] for b in k.order}; flap = lambda i, f, p: wind * (.5 + .5 * np.sin(2 * np.pi * (f * i / max(len(frames) - 1, 1) + p)))
        for i, (R, P, X) in enumerate(out):
            lean = np.degrees(np.arctan2(anchor[i][3][2, 1], anchor[i][3][1, 1])); up = min(max(lean, 0) * .75, 40)  # bent forward, the mantle hangs from the back
            X = {**X, 'Cape': euler((cape[i][0] + wind * .8 + flap(i, 2, 0) * .3 - up * .0, 0, cape[i][1])), 'Hem': euler((hem[i][0] + wind * .7 + flap(i, 2, -.2) * .6, 0, hem[i][1])), 'Skirt': euler((skirt[i][0] + wind * .2, 0, skirt[i][1])), 'Hair': np.eye(3), 'Locks': np.eye(3)}
            if 'Lantern' in k.parent: X['Lantern'] = ('world', euler((lamp[i][0], 0, lamp[i][1])))
            G = k.world(R, P, X); L = k.local(G); [Q[b].append(quat(L[b])) for b in k.order]; pel.append(GL @ (P['Pelvis'] - V(0, 0, s.floor)) * SIZE)
        still = [b for b in k.order if np.ptp(np.array(Q[b]), axis=0).max() < 1e-5 and np.allclose(np.abs(Q[b][0]), (0, 0, 0, 1), atol=1e-5)]; return T, {b: q for b, q in Q.items() if b not in still}, pel
    def keys(s, name, dur, *ks, loop=False, layer=None, **o):
        """ks: (second, pose, ease into it)."""
        n = round(dur * FPS); fr = []
        for i in range(n + 1):
            t = i / FPS; j = max([q for q in range(len(ks)) if ks[q][0] <= t + 1e-9]); a = ks[j]; b = ks[min(j + 1, len(ks) - 1)]; u = 0. if a is b else EASE[b[2]]((t - a[0]) / (b[0] - a[0])); f = layer or (lambda p, t: p); fr.append((f(a[1], t), f(b[1], t), u))
        return s.clip(name, fr, loop, **o)


def plus(p, **o):
    """The pose with small changes added to its numbers."""
    q = dict(p)
    for k, v in o.items():
        old = p[k]
        q[k] = (old[0], *(np.array(old[1:], float) + v)) if isinstance(old[0], str) else tuple(np.array(old, float) + np.pad(np.array(v, float), (0, len(old) - len(v))))
    return q
wave = lambda t, period, phase=0.: np.sin(2 * np.pi * (t / period + phase))


def acolyte_clips(s):
    strap = s.hold('L', (.035, -.185, .085), (-.62, -.12, .76), (.12, 1, .1)); C = {}
    idle = {**BASE, **s.foot('R', -.115, .035, yaw=-16), **s.foot('L', .115, -.06, yaw=10), **strap, 'pelvis': (-.022, .012, -.026), 'hips': (2, -5, -3), 'spine': (12, 3, 5), 'look': (7, -3, 3), 're': (-.8, .7, -.4), 'le': (.9, .5, -.5), 'rs': (3, 5), 'ls': (4, 8), 'rk': (-.2, -1, 0), 'lk': (.16, -1, 0), 'staff': s.planted((-.35, -.33), (-.29, -.29))}
    def breathe(p, t, T=5., deep=1.): b = wave(t, T / 2) * deep; return plus(p, spine=(-1.1 * b, .4 * wave(t, T), .3 * wave(t, T)), rs=(1.2 * b, .6 * b), ls=(1.2 * b, .6 * b), pelvis=(.004 * wave(t, T, .1), .003 * wave(t, T), -.003 + .003 * b), look=(.5 * b, 0, 0))
    left, right = plus(idle, look=(-6, 34, -3), spine=(-3, 8, -1), hips=(0, 3, 0)), plus(idle, look=(-3, -44, 2), spine=(-2, -11, 0), hips=(0, -3, 0), pelvis=(.012, 0, 0)); low = plus(idle, look=(13, 6, 2), spine=(4, 0, 0), pelvis=(0, .004, -.01))
    C['idle'] = s.keys('idle', 5., (0, idle), (.55, idle, 'io'), (1.05, left, 'io'), (1.95, plus(left, look=(2, 5, 0)), 'io'), (2.55, right, 'dec'), (3.3, plus(right, look=(1, -4, 0)), 'io'), (3.95, low, 'io'), (4.4, low, 'io'), (5., idle, 'io'), loop=True, layer=breathe)

    def gait(name, dur, speed, hold, lift, strike, off, drop, bob, sway, turn, lean, wide, look, arms, staff, run=False, wind=0.):
        v = speed / SIZE; travel = v * dur; L = travel * hold; n = round(dur * FPS); dur = n / FPS; y0 = -.03; fr = []
        def leg(S, p):
            k = -1 if S == 'R' else 1; p %= 1
            if p < hold: u = p / hold; y = y0 - L / 2 + L * u; pitch = -strike * (1 - smooth(0, .2, u)) + off * smooth(.55, 1.02, u) ** 1.3; z = 0.
            else: u = (p - hold) / (1 - hold); m = travel * (1 - hold); a, b = y0 + L / 2, y0 - L / 2; y = a * (1 + 2 * u) * (1 - u) ** 2 + m * u * (1 - u) ** 2 + b * u * u * (3 - 2 * u) + m * u * u * (u - 1); pitch = off * .97 + (-strike - off) * smooth(.06, .92, u) + (12 if run else 5) * np.sin(np.pi * u) ** 2 * (1 - u); z = lift * np.sin(np.pi * u ** .82) ** 1.4
            return s.foot(S, k * wide, y, z, float(pitch), k * 6)
        for i in range(n + 1):
            t = i / n; c, s1 = np.cos(2 * np.pi * (t - hold / 2)), np.sin(2 * np.pi * (t - hold / 2)); yaw = turn * np.cos(2 * np.pi * t); b2 = np.cos(4 * np.pi * (t - hold / 2)) * (-1 if run else 1); p = {**BASE, **leg('R', t), **leg('L', t + .5), 'pelvis': (-sway * c, .01, -drop + bob * b2), 'hips': (3 + (4 if run else 0), yaw, 2.6 * c), 'spine': (lean + 1.2 * b2, -2.1 * yaw, -3.2 * c), 'look': (look[0] + .8 * b2, look[1] + look[2] * np.sin(2 * np.pi * t), 1.5 * c), 'rk': (-.1, -1, 0), 'lk': (.1, -1, 0), 're': (-.8, .8, -.4), 'le': (.9, .6, -.4), 'rs': (3, 4), 'ls': (4, 6)}; p.update(arms(t)); p['staff'] = staff(t); fr.append((p, p, 0.))
        s.gaits[name] = dict(dur=dur, speed=travel * SIZE / dur, hold=hold); return s.clip(name, fr, True, wind=wind, sway=.8)
    s.gaits = {}
    def cane(t, v=1. / SIZE, hold=.58):  # set down with the left foot, passed by, lifted, swung ahead
        p = (t + .5 + .02) % 1; L = v * hold; u = (p - hold) / (1 - hold); by = -.30 - L / 2 + L * p / hold if p < hold else -.30 + L / 2 - L * io_(u); up = .07 * np.sin(np.pi * u) if p > hold else 0.; f = (-.285, -.235 - .055 * np.cos(2 * np.pi * (p - .06)), 0); q = list(s.planted((-.36 + .02 * (p > hold) * np.sin(np.pi * max(u, 0)), by), f)); q[2] += up; return tuple(q)
    C['walk'] = gait('walk', 1., 1., .6, .085, 17, 38, .042, .016, .024, 5, 5, .085, (0, 0, 5), lambda t: plus({**strap}, lh=(0, 0, .004 * np.sin(4 * np.pi * t))), cane, wind=3)
    def carried(t): b = np.sin(4 * np.pi * (t - .1)); a = np.cos(2 * np.pi * t); w = unit(V(-.10, -.70, .70)); return (-.315, -.10 - .07 * a, .93 + .02 * b, *(w + V(0, .05 * b, .03 * a)))
    def pump(t): a = np.cos(2 * np.pi * t); return {**s.hold('L', (.215 - .03 * a, -.20 + .16 * a * -1 * -1, -.09 - .05 * a), (-.25, -.9, .35), (-1, .1, -.2)), 'le': (.7, 1, -.1)}
    C['run'] = gait('run', 19 / 30, 2.6, .34, .2, 6, 48, .062, .026, .012, 9, 20, .06, (3, 0, 4), pump, carried, True, 15)

    cower = {**idle, **s.foot('R', -.14, .2, pitch=24, yaw=-26), **s.foot('L', .12, -.05, yaw=8), 'pelvis': (-.01, .12, -.21), 'hips': (8, -16, 2), 'spine': (30, -12, 5), 'look': (6, 6, -7), 'rs': (12, 16), 'ls': (13, 14), 'lh': ('C', .02, -.33, .30), 'lp': ((-.45, -.1, .9), (.1, -1, .15)), 'le': (.9, .1, -.5), 'staff': (-.17, -.36, .98, .26, -.06, .96), 'fd': (.75, -.6, .1)}
    jolt = plus(cower, pelvis=(0, .03, .10), spine=(-26, 4, 0), look=(-10, 0, 0), lh=(.06, .04, -.02)); shake = lambda p, t: plus(breathe(p, t, 1.1, 1.3), lh=(.004 * wave(t, .14), .003 * wave(t, .17), .004 * wave(t, .12)), look=(.7 * wave(t, .15), .8 * wave(t, .19), 0)) if .3 < t < 1.9 else p
    C['afraid'] = s.keys('afraid', 2.7, (0, idle), (.17, jolt, 'dec'), (.45, cower, 'io'), (1.0, plus(cower, look=(-4, 14, 3), spine=(-3, 4, 0)), 'io'), (1.6, plus(cower, look=(2, -12, 2), pelvis=(0, 0, .02)), 'io'), (1.95, plus(cower, look=(-6, 0, 0), pelvis=(0, -.02, .05), spine=(-6, 0, 0)), 'io'), (2.7, idle, 'io'), layer=shake)

    kneel = {**idle, **s.foot('R', -.15, -.38, yaw=-10), 'pelvis': (0, -.03, -.435), 'hips': (10, -4, 0), 'spine': (27, 10, 0), 'look': (38, 10, 4), 'rs': (6, 8), 'ls': (3, 16), 'lf': (.125, .375, .045), 'lt': (72, 6, 0, 62), 'lk': (.12, -1, -.55), 'rk': (-.22, -1, .2), 'le': (.9, .5, -.3), 'staff': s.planted((-.40, -.36), (-.37, -.33)), 'lh': ('W', .10, -.56, .46), 'lp': ((-.25, -.9, -.35), (-.15, .3, -1)), 'fd': (.45, -.8, .1)}
    half = {**kneel, **s.foot('R', -.14, -.30, yaw=-12), 'pelvis': (-.01, -.02, -.22), 'spine': (26, 6, 0), 'look': (30, 6, 3), 'lf': (.12, .32, .03), 'lt': (48, 8, 0, 42), 'lh': ('W', .16, -.34, .72), 'staff': s.planted((-.40, -.36), (-.33, -.33))}
    step = plus({**idle, **s.foot('R', -.14, -.14, lift=.07, pitch=6, yaw=-14), 'staff': s.planted((-.40, -.36), (-.32, -.31))}, pelvis=(.05, 0, -.03), spine=(6, 0, 0), look=(10, 0, 0))
    tend = lambda p, t: plus(breathe(p, t, 3.2, 1.2), lh=(.018 * wave(t, 1.6), .012 * wave(t, 1.6, .25), .006 * wave(t, .8)), lp=((0, 0, 0), (0, 0, 0))) if 'lp' in p else p
    tend = lambda p, t: plus(breathe(p, t, 3.2, 1.2), lh=(.022 * wave(t, 1.6), .014 * wave(t, 1.6, .25), .008 * wave(t, .8)), look=(1.5 * wave(t, 3.2), 2 * wave(t, 3.2, .3), 0))
    C['help_start'] = s.keys('help_start', 1.2, (0, idle), (.35, step, 'io'), (.75, half, 'io'), (1.2, tend(kneel, 0), 'dec')); C['help'] = s.keys('help', 3.2, (0, kneel), (1.2, kneel, 'io'), (1.6, plus(kneel, look=(-26, 3, -2), spine=(-5, 0, 0)), 'io'), (2.3, plus(kneel, look=(-25, 5, -1), spine=(-5, 0, 0)), 'io'), (2.8, kneel, 'io'), (3.2, kneel, 'io'), loop=True, layer=tend)
    C['help_end'] = s.keys('help_end', 1.35, (0, tend(kneel, 0)), (.25, plus(kneel, spine=(8, 0, 0), pelvis=(0, -.04, .01), look=(-14, 0, 0)), 'io'), (.7, half, 'io'), (1.05, step, 'io'), (1.35, idle, 'io'))
    heart = {**idle, **s.hold('L', (.045, -.165, .13), (-.9, -.12, .32), (.05, 1, 0)), 'hips': (3, 6, -2), 'spine': (10, 14, 0), 'look': (2, 30, 0)}; bow = plus(heart, spine=(17, 0, 0), look=(24, -2, 0), pelvis=(0, .03, -.02), hips=(4, 0, 0)); offer = {**heart, 'lh': ('C', .30, -.36, -.02), 'lp': ((.25, -.9, .1), (-.35, -.1, 1)), 'le': (.8, .6, -.6), 'look': (-3, 32, 4), 'spine': (9, 18, 0)}
    C['hand_over'] = s.keys('hand_over', 2.8, (0, idle), (.5, heart, 'io'), (1.0, bow, 'io'), (1.25, bow, 'io'), (1.75, offer, 'io'), (2.15, plus(offer, look=(4, -2, 0)), 'io'), (2.8, idle, 'io'), layer=lambda p, t: p)
    reach = {**idle, 'pelvis': (.01, -.04, -.09), 'hips': (8, -8, 2), 'spine': (26, -12, 2), 'look': (28, 2, 0), 'lh': ('W', .06, -.56, .86), 'lp': ((-.1, -1, -.12), (-.5, .1, -.85)), 'le': (.9, .5, -.4)}
    C['interact'] = s.keys('interact', 1.6, (0, idle), (.5, reach, 'io'), (.8, plus(reach, lh=(-.03, -.03, -.03), spine=(3, 0, 0)), 'io'), (1.05, plus(reach, lh=(.02, .03, .03)), 'io'), (1.6, idle, 'io')); return C


def wounded(s, rest, aid, layer, T, *rise):
    """The three clips every wounded has. aid is reached from rest by the blend between clips, so it only moves within itself."""
    return dict(rest=s.keys('rest', T, *[(t, plus(rest, **o), 'io') for t, o in ((0, {}), (T * .45, {}), (T * .56, dict(look=(5, 7, -3), spine=(3, 1, 0))), (T * .72, dict(look=(3, 5, -2), spine=(1, 0, 0))), (T, {}))], loop=True, layer=lambda p, t: layer(p, t, T)),
        aid=s.keys('aid', 3.2, (0, aid), (1.1, plus(aid, look=(4, -7, 2)), 'io'), (2.1, plus(aid, look=(-3, 3, -1), spine=(-2, 0, 0)), 'io'), (3.2, aid, 'io'), loop=True, layer=lambda p, t: layer(p, t, 3.2)), recover=s.keys('recover', rise[-1][0], (0, rest), *rise))
def breath(deep):
    def f(p, t, T): b = wave(t, T / 2) * deep; return plus(p, spine=(-1.5 * b, .3 * wave(t, T), 0), rs=(1.8 * b, .6 * b), ls=(1.8 * b, .6 * b), look=(-.8 * b, .6 * wave(t, T, .2), 0))
    return f


def cleric_a_clips(s):
    from folk_dress import SEAT_A
    # seen from above an elbow in the air reads as a man at ease: both hands on the wound and the head down; the second man hides his face over the raised knee
    seat = {**BASE, **SEAT_A}; rest = {**seat, 'spine': (36, -5, 9), 'look': (30, -4, 9), 're': (-.55, .55, -.9), 'le': (.45, -.1, -1), 'ls': (0, 14), **s.hold('L', (-.07, -.165, -.10), (-1, -.12, -.2), (-.1, 1, .05))}
    bowed = {**seat, 'spine': (40, 12, -4), 'look': (46, 16, -6), 're': (-.5, .3, -1), 'le': (.75, -.35, -.55), **s.hold('L', (-.07, -.05, .05), (-1, -.05, -.1), (0, .25, -1), 'L'), **s.hold('R', (.06, -.10, .03), (.9, -.35, -.1), (-.1, .2, -1), 'L')}
    aid = {**plus(rest, spine=(-9, 6, -3), look=(-27, -6, -6), rs=(2, 0), hips=(3, 0, 0))}; knee = {k: rest[k] for k in ('lh', 'lp')}; flat = lambda R, L: {**s.foot('R', *R, yaw=-12), **s.foot('L', *L, yaw=12), 'rk': (-.2, -1, .3), 'lk': (.22, -1, .3)}
    fold = {**rest, **flat((-.16, -.46), (.19, -.42)), 'pelvis': (0, -.05, -.76), 'hips': (8, 2, 0), 'spine': (34, -4, 4), 'look': (18, 6, 4)}; crouch = {**fold, 'pelvis': (.01, -.27, -.44), 'hips': (28, 4, 0), 'spine': (28, -4, 5), 'look': (10, 4, 4)}; up = {**crouch, 'pelvis': (.01, -.30, -.33), 'hips': (25, 4, -1), 'spine': (20, -4, 6), 'look': (-6, 6, 4)}; stand = {**up, 'pelvis': (.01, -.31, -.27), 'hips': (22, 3, -1), 'spine': (14, -6, 6), 'look': (-14, 8, 4)}
    return wounded(s, rest, aid, breath(1.), 4.8, (.35, plus(rest, spine=(6, 0, 0), look=(8, 0, 0)), 'io'), (.9, fold, 'io'), (1.55, crouch, 'io'), (2.25, up, 'io'), (3., stand, 'io')) | dict(rest_b=s.keys('rest_b', 5.6, (0, bowed), (2.4, plus(bowed, spine=(2, 0, 0), look=(4, -3, 0)), 'io'), (3.3, plus(bowed, spine=(2, 1, 0), look=(1, 4, 0)), 'io'), (5.6, bowed, 'io'), loop=True, layer=lambda p, t: breath(1.2)(p, t, 5.6)))


def cleric_c_clips(s):
    from folk_dress import F_C, SEAT_C, W_C
    s.lean, s.grip = W_C, float(F_C[2] / W_C[2]); base = V(F_C[0] - W_C[0] * s.grip, F_C[1] - W_C[1] * s.grip); rest = {**BASE, **SEAT_C, 'staff': (*F_C, *W_C), 'fd': (.5, -.86, 0.)}; aid = {**plus(rest, spine=(-10, 6, 3), look=(-24, 24, -7), hips=(2, 0, 0), ls=(2, 2)), 'staff': s.planted(base, F_C[:2] + V(.0, .03))}
    lean = {**plus(rest, pelvis=(0, -.07, .015), hips=(16, 0, 0), spine=(4, 0, 0), look=(4, 0, 0)), **s.foot('R', -.2, -.34, yaw=-14)}; half = {**lean, **s.foot('L', .16, -.60, lift=.02, pitch=-6, yaw=12), 'pelvis': (-.04, -.24, -.26), 'hips': (27, -4, 3), 'spine': (24, 4, 2), 'look': (6, 4, 0), 'rk': (-.2, -1, .2), 'lk': (.18, -1, .2), 'staff': s.planted(base, F_C[:2] + V(.0, .0)), 'lh': ('L', -.02, -.13, .10)}
    stand = {**half, **s.foot('L', .15, -.44, yaw=12), 'pelvis': (-.05, -.29, -.165), 'hips': (18, -5, 4), 'spine': (15, 4, 4), 'look': (-8, 16, 3), 'staff': s.planted(base, F_C[:2] + V(-.01, -.01)), 'rs': (14, 8)}
    return wounded(s, rest, aid, breath(.9), 5.2, (.6, lean, 'io'), (1.4, half, 'io'), (1.7, plus(half, pelvis=(0, 0, .02)), 'io'), (2.5, stand, 'io'), (2.8, plus(stand, spine=(-2, 0, 0)), 'io'))


def cleric_b_clips(s):
    from folk_dress import CZ, LIE_B
    rest = {**BASE, **LIE_B}; aid = {**plus(rest, spine=(7, 0, 0), look=(17, 0, 0, 12)), 'lh': ('W', .33, -.20, CZ + .17), 'lp': ((-.1, -.85, .5), (-.75, .1, .5))}; push = {'rh': ('W', -.33, .06, CZ + .055), 'rp': ((-.25, -1, -.05), (0, 0, -1)), 'lh': ('W', .33, .08, CZ + .055), 'lp': ((.25, -1, -.05), (0, 0, -1))}
    lift = {**plus(rest, spine=(18, 0, 0), look=(30, 0, 0, -6), hips=(10, 0, 0)), **push}; half = {**lift, 'hips': (-42, 0, 1, 0), 'spine': (36, 4, 0, 0), 'look': (-16, 4, 3, 6), 'pelvis': (-.01, -.03, rest['pelvis'][2] + .008)}; sit = {**half, 'hips': (-14, 0, 0, 0), 'spine': (30, 6, -3, 0), 'look': (0, 14, 4, 6), 'pelvis': (-.01, -.05, rest['pelvis'][2] + .012), 'rh': ('C', -.03, -.21, .02), 'rp': ((.9, -.12, .25), (.05, 1, 0)), 'lh': ('W', .30, .10, CZ + .055)}
    return wounded(s, rest, aid, breath(1.2), 4.4, (.55, lift, 'io'), (1.4, half, 'io'), (2.2, sit, 'io'), (2.8, plus(sit, spine=(-4, 0, 0), look=(-5, 0, 0)), 'io'))


def hero_weights(p, skel, B_mid):
    """From the body's bones to the ones this skeleton has; the back of a mantle hangs from Cape and Hem, a skirt's rest from Skirt."""
    W = np.zeros((len(p.co), len(skel.order))); I = skel.ix
    for i, b in enumerate(BONES):
        w = p.W[:, i]
        if not w.any(): continue
        if '_0' in b: W[:, I['Hand' + b[-1].upper()]] += w
        elif b in I: W[:, I[b]] += w
        elif b == 'Waist': W[:, I['Pelvis']] += w * .5; W[:, I['Spine']] += w * .5
    if p.name in ('mantle', 'blanket') and 'v' in p.at:
        v = p.at['v']; back = smooth(-.02, .09, p.co[:, 1] - B_mid[1]) * smooth(.24, .10, abs(p.co[:, 0])); c = W[:, I['Chest']].copy(); k = back * smooth(.35, .7, v) * c; h = smooth(.72, 1., v); W[:, I['Chest']] -= k; W[:, I['Cape']] += k * (1 - h * .8); W[:, I['Hem']] += k * h * .8
    if p.name == 'skirt': v = p.at['v']; k = W[:, I['Pelvis']] * smooth(.12, .5, v); W[:, I['Pelvis']] -= k; W[:, I['Skirt']] += k
    if p.name.split('_')[0] == 'staff': W[:] = 0; W[:, I['WeaponR']] = 1
    if p.name.split('_')[0] in ('lamp', 'flame', 'horn'): W[:] = 0; W[:, I['Lantern']] = 1
    return W / W.sum(1, keepdims=True)


def srgb(c): c = np.asarray(c, float); return np.where(c < .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
SLOT = dict(strands=(0, 768), brows=(776, 320), lashes=(1104, 288), eyes=(1400, 256), flame=(1720, 60), glass=(1800, 120))
def atlas(who, size=2048):
    """The baked maps with the pictures of hair, brows, lashes, eyes and flame in their strip at the bottom."""
    k = size / 2048; band = round(256 * k); im = json.load(open(os.path.join(TMP, who + '_joints.json')))['images']; col = np.dstack([np.asarray(Image.open(os.path.join(TMP, who + '_color.png')).convert('RGB').resize((size, size), Image.LANCZOS)), np.full((size, size), 255, np.uint8)]).astype(np.uint8); orm = np.array(Image.open(os.path.join(TMP, who + '_orm.png')).convert('RGB').resize((size // 2,) * 2, Image.BOX)); nor = np.array(Image.open(os.path.join(TMP, who + '_normal.png')).convert('RGB').resize((size,) * 2, Image.LANCZOS)); col[-band:] = (60, 45, 32, 0); nor[-band:] = (128, 128, 255); orm[:, :, 0] = 255; orm[-band // 2:] = (255, 160, 0)
    def put(slot, a, rough=None): x, w = (round(v * k) for v in SLOT[slot]); col[-band:, x:x + w] = a; orm[-band // 2:, x // 2:(x + w) // 2, 1] = orm[-band // 2:, x // 2:(x + w) // 2, 1] if rough is None else round(rough * 255)
    fit = lambda i, slot: np.asarray(i.resize((round(SLOT[slot][1] * k), band), Image.LANCZOS)).astype(float)
    s = fit(Image.open(os.path.join(TMP, 'strands.png')), 'strands'); g = np.clip((s[..., 0] / 255 - .1) / .75, 0, 1)[..., None]; dark, lit = (np.array(c) for c in HAIR[who]); q = np.arange(s.shape[1]) * 6 // s.shape[1]; tone = np.array([.8, 1.1, .92, 1.22, .7, 1.])[q][None, :, None]; put('strands', np.dstack([srgb((dark * (1 - g) + lit * g) * tone).clip(0, 1) * 255, s[..., 1]]), .66)
    b = Image.open(im['brows']).convert('RGBA'); b = fit(b.crop((0, round(b.height * .4), b.width, b.height)), 'brows'); put('brows', np.dstack([np.broadcast_to(srgb(dark * .8 + lit * dict(a=.35, b=.4).get(who, .15)) * (np.array([270., 252, 218]) if who == 'a' else 255), b.shape[:2] + (3,)), (b[..., 3] * (1.35 if who == 'c' else 1.)).clip(0, 255)]), .7)
    b = fit(Image.open(im['lashes']).convert('RGBA'), 'lashes'); put('lashes', np.dstack([np.broadcast_to((52., 38, 30), b.shape[:2] + (3,)), (b[..., 3] * .8).clip(0, 255)]), .6)
    b = fit(Image.open(im['eyes']).convert('RGB'), 'eyes'); put('eyes', np.dstack([b * (.8, .8, .78) if who != 'acolyte' else b * (.76, .84, .8), np.full(b.shape[:2], 255.)]), .22)
    v = np.linspace(1, 0, band)[:, None]; mixc = lambda a, c, t: (np.array(a) * (1 - t[..., None]) + np.array(c) * t[..., None]); fl = mixc((1., .42, .06), (1., .9, .5), np.repeat(np.clip(v * 1.4, 0, 1), round(60 * k), 1)); gl = mixc((.34, .15, .035), (.98, .6, .2), np.repeat(np.exp(-((v - .55) / .3) ** 2), round(120 * k), 1))
    put('flame', np.dstack([srgb(fl) * 255, np.full(fl.shape[:2], 255.)])); put('glass', np.dstack([srgb(gl) * 255, np.full(gl.shape[:2], 255.)])); out = []
    for a in (col, orm, nor): f = io.BytesIO(); Image.fromarray(a.astype(np.uint8)).save(f, 'PNG', compress_level=3); out.append(f.getvalue())
    return out
def bleed(who, ps, png):
    """Stains where the wound soaked through, placed on the seated body and painted into the baked colour: (part, centre, radius)."""
    im = Image.open(io.BytesIO(png)); base = np.asarray(im).astype(float); a = base.copy(); n = len(a); waves = [(np.random.default_rng(i).normal(size=3) * 26 * 1.32 ** i, 2.4 * i, .86 ** i) for i in range(14)]; wob = lambda q: sum(np.sin(q @ d + f) * k for d, f, k in waves) / 2.2
    for p in ps:
        spots = [(V(*c), r) for name, c, r in STAINS.get(who, ()) if name == p.name]
        if not spots and p.name not in WORN: continue
        k = 0
        for f in p.F:
            for q in ((0, 1, 2), (0, 2, 3)) if len(f) == 4 else ((0, 1, 2),):
                P = p.co[[f[i] for i in q]]; mid = P.mean(0)
                if p.name not in WORN and all(np.linalg.norm(mid - c) > r * 1.6 + .05 for c, r in spots): continue
                T = p.uv[[k + i for i in q]] * (n, -n) + (0, n); lo, hi = np.floor(T.min(0)).astype(int) - 1, np.ceil(T.max(0)).astype(int) + 2; x, y = np.meshgrid(np.arange(max(lo[0], 0), min(hi[0], n)), np.arange(max(lo[1], 0), min(hi[1], n))); M = np.array([T[1] - T[0], T[2] - T[0]]).T
                if abs(np.linalg.det(M)) < 1e-6 or not x.size: continue
                w = np.linalg.solve(M, np.stack([x + .5 - T[0, 0], y + .5 - T[0, 1]]).reshape(2, -1)).T.reshape(*x.shape, 2); inside = (w[..., 0] > -.06) & (w[..., 1] > -.06) & (w.sum(-1) < 1.06); at = P[0] + w[..., :1] * (P[1] - P[0]) + w[..., 1:] * (P[2] - P[0]); t = np.zeros(x.shape)
                for c, r in spots: d = np.linalg.norm(at - c, axis=-1) / r + .26 * wob(at); t = np.maximum(t, np.clip((1.05 - d) / .85, 0, 1))
                t = (t * inside)[..., None]; s = base[y, x, :3] * WORN.get(p.name, 1.); q_ = .88 * t ** .7; a[y, x, :3] = np.where(inside[..., None], s * (1 - q_) + (V(104, 26, 16) * (1 - t) + V(46, 9, 6) * t) * q_, a[y, x, :3])
            k += len(f)
    out = io.BytesIO(); Image.fromarray(a.round().astype(np.uint8)).save(out, 'PNG', compress_level=3); return out.getvalue()
WORN = dict(skirt=V(.8, .76, .68), roll=V(.8, .76, .68))  # days on the road: beside the bandages the habit must not look like a clean sheet
STAINS = dict(a=(('skirt', (-.13, -.18, .33), .12), ('skirt', (-.15, -.27, .31), .065), ('skirt', (-.16, -.34, .28), .04), ('wrapR', (-.18, -.60, .16), .05), ('mantle', (.10, .17, .50), .035)))


def paste(p):
    """UVs of a pasted piece inside the strip."""
    k = p.o['mat']; uv = p.uv.copy(); x, w = SLOT[k]
    if k == 'brows': uv[:, 1] = uv[:, 1] / .6
    if k in ('flame', 'glass'): z = p.co[[i for f in p.F for i in f], 2]; uv = np.stack([np.full(len(uv), .5), (z - z.min()) / np.ptp(z)], 1)
    m = 0 if k == 'strands' else 2; uv = uv.clip(0, 1); return np.stack([(x + m + uv[:, 0] * (w - 2 * m)) / 2048, (6 + uv[:, 1] * 242) / 2048], 1)


def gather(p, share=.62, k=12):
    """Tips of neighbouring locks drawn together: from afar each lock's point is a spike, together they are the edge of a beard."""
    L = np.array([i for f in p.F for i in f]); v = np.ones(len(p.co)); v[L] = p.uv[:, 1]; tip = np.flatnonzero(v < .02); T = p.co[tip]; new = np.array([T[np.argsort(((T - t) ** 2).sum(1))[:k]].mean(0) for t in T]) - T; S = p.co
    move = np.zeros_like(S); move[tip] = new * share
    for f in p.F:  # what a tip moves, the row above it follows by a third
        f = np.array(f); t = v[f] < .02
        if t.any() and not t.all(): move[f[~t]] = move[f[t]].mean(0) / 3
    p.co = S + move


def lie_over(out, under, gap=.012, reach=.09):
    """Seen from behind, the reduced mantle keeps clear of what it lies on: the full meshes did, their decimation does not."""
    def back(p, q):
        T = np.array([t for f in p.F for t in ([f] if len(f) == 3 else [(f[0], f[1], f[2]), (f[0], f[2], f[3])])]); a, b, c = (p.co[T[:, k]] for k in range(3)); d = (b[:, 2] - c[:, 2]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 2] - c[:, 2]); d = np.where(abs(d) < 1e-10, 1e-10, d); x, z = q[:, None, 0], q[:, None, 2]
        u = ((b[:, 2] - c[:, 2]) * (x - c[:, 0]) + (c[:, 0] - b[:, 0]) * (z - c[:, 2])) / d; v = ((c[:, 2] - a[:, 2]) * (x - c[:, 0]) + (a[:, 0] - c[:, 0]) * (z - c[:, 2])) / d; return np.where((u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6), u * a[:, 1] + v * b[:, 1] + (1 - u - v) * c[:, 1], -9.).max(1)
    for _ in range(3):
        h = back(out, under.co); y = under.co[:, 1]; k = (h > 0) & (y > h - gap) & (y < h + reach); under.co[k, 1] = h[k] - gap
        h = back(under, out.co); y = out.co[:, 1]; k = (h > 0) & (y > back(out, out.co) - 1e-4) & (y < h + gap) & (y > h - reach); out.co[k, 1] = h[k] + gap


def soup(p, uv, W, floor):
    """Triangles with a vertex per different corner."""
    T, U, k = [], [], 0
    for f in p.F:
        for q in ((0, 1, 2), (0, 2, 3)) if len(f) == 4 else ((0, 1, 2),): T += [f[i] for i in q]; U += [k + i for i in q]
        k += len(f)
    T, U = np.array(T), uv[np.array(U)]; key = np.column_stack([T, np.round(U * 16384).astype(int)]); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); N = p.o.get('nor'); N = p.normals if N is None else N; at = T[first]
    return dict(pos=(p.co[at] - V(0, 0, floor)) @ GL.T * SIZE, nor=N[at] @ GL.T, uv=np.column_stack([U[first][:, 0], 1 - U[first][:, 1]]), tri=inv.reshape(-1, 3), W=W[at])
def join(ps): n = np.cumsum([0] + [len(p['pos']) for p in ps]); return {**{k: np.concatenate([p[k] for p in ps]) for k in ('pos', 'nor', 'uv', 'W')}, 'tri': np.concatenate([p['tri'] + o for p, o in zip(ps, n)])}


FLAT = dict(cowl=(.36, .22, .08), mail=(.3, .3, .31), braid=(.2, .08, .04), rope=(.3, .22, .12), skin=(.5, .33, .25), habit=(.42, .36, .26), mantle=(.36, .22, .08), leather=(.15, .07, .035), stitched=(.17, .08, .036), leatherdark=(.075, .042, .024), boot=(.12, .07, .04), wraps=(.42, .37, .28), strands=(.06, .04, .025), brows=(.05, .03, .02), lashes=(.02, .02, .02), eyes=(.6, .6, .58), wood=(.2, .125, .066), iron=(.12, .12, .12), brass=(.45, .3, .1), wax=(.6, .5, .3), waxred=(.3, .02, .012), pages=(.5, .42, .28), flame=(1, .8, .4), glass=(.8, .5, .2), linen=(.55, .49, .38), bandage=(.6, .55, .45), stole=(.215, .05, .032), rough=(.17, .13, .095))
def main(who, raw=False):
    ps, D = read(os.path.join(TMP, who + ('_dressed.npz' if raw else '_low.npz'))); D0 = np.load(os.path.join(TMP, who + '_dressed.npz')); s = Actor(who, D0); mid = D0['keep_P'][IX['Chest']]; hairy = ('strands', 'brows', 'lashes'); lit = ('flame', 'glass'); G = {}; by = {p.name: p for p in ps}
    if not raw and who == 'a':
        for n in ('roll', 'skirt'): lie_over(by['mantle'], by[n])
        gather(by['hair']); by['trunk'].push(-.012)  # the skin under the shirt stays under it whatever the pose
    for p in ps:
        m = p.o['mat']; k = m if raw else 'hair' if m in hairy else 'light' if m in lit else 'body'; G.setdefault(k, []).append(soup(p, paste(p) if m in SLOT else p.uv, hero_weights(p, s.skel, mid), s.floor))
    if raw: mats = [dict(name=k, doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=[*FLAT[k], 1], metallicFactor=0, roughnessFactor=.8)) for k in G]; images = []
    else:
        images = atlas(who); images[0] = bleed(who, ps, images[0]); tex = dict(baseColorTexture=dict(index=0), metallicRoughnessTexture=dict(index=1)); M = dict(body=dict(pbrMetallicRoughness=tex, normalTexture=dict(index=2), doubleSided=True), hair=dict(pbrMetallicRoughness=tex, alphaMode='MASK', alphaCutoff=.28, doubleSided=True), light=dict(pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0, roughnessFactor=1), emissiveTexture=dict(index=0), emissiveFactor=[1, 1, 1])); mats = [dict(name='folk_' + k, **M[k]) for k in G]
    prims = [dict(join(v), mat=i) for i, v in enumerate(G.values())]; C = globals()[('acolyte' if who == 'acolyte' else 'cleric_' + who) + '_clips'](s); write(os.path.join(TMP, who + '_raw.glb'), who, s.skel, prims, mats, images, C); print('GLB', who, 'triangles', sum(len(p['tri']) for p in prims), {k: round(float(t[-1]), 3) for k, (t, *_) in C.items()}, getattr(s, 'gaits', ''))


if __name__ == '__main__': main(sys.argv[1], 'raw' in sys.argv)
