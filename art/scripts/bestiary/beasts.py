"""The game's clips for whatever does not walk on two legs: beasts of four, six or eight, winged ones, things with tentacles, and swarms.

A module with PLAN = 'beast' gives, besides BONES and J:
  LEGS   [(hip, knee, foot, phase)]   three bones a leg; phase is when it leaves the ground, 0..1 of a cycle
  NECK, TAIL, WINGS, LASH             chains of bones, root first; WINGS and LASH are lists of chains
STYLE: step (seconds of a walk cycle), lunge (reach of a bite), rear (degrees it rises on its hind legs), sway, jaw, neck (rest pitch), lie (hip height once dead),
roll (side it falls on, degrees), hop (gallops when it runs), hover (it flies: height of the beat), fold (wing angle at rest, degrees).
Feet stay where they are planted while the body moves; joints are solved.
"""
import math
import numpy as np
from clip_rig import V, EASE, euler, quat, unit
from motion import DUR

TAU = math.tau; sin, cos = math.sin, math.cos
N = dict(p=(0, 0, 0), pr=(0, 0, 0), c=(0, 0, 0), n=(0, 0, 0), h=(0, 0, 0), jaw=.06, t=(0, 0, 0), w=(0, 0, 0), l=(0, 0, 0), limp=0, curl=0)


def frame3(a, n): a = unit(a); n = unit(n - a * (n @ a)); return np.stack([a, n, np.cross(a, n)], 1)


def leg(S, T, u0, f0, pole):
    """Global turns of thigh and shin that bring the foot to T, the knee on the side of pole."""
    a, b = np.linalg.norm(u0), np.linalg.norm(f0); d = T - S; L = np.clip(np.linalg.norm(d), abs(a - b) + .01, (a + b) * .998); n = unit(d); x = (a * a - b * b + L * L) / (2 * L); y = math.sqrt(max(a * a - x * x, 0)); side = pole - n * (pole @ n)
    E = S + n * x + unit(side) * y; H = S + n * L; u, f = E - S, H - E; k0 = np.cross(u0, f0); k = np.cross(u, f)
    return frame3(u, k) @ frame3(u0, k0).T, frame3(f, k) @ frame3(f0, k0).T


def blend(a, b, t): return {k: (np.asarray(a[k], float) * (1 - t) + np.asarray(b[k], float) * t) for k in a}


def beast(cr, fps):
    y = {**dict(step=.9, lunge=.3, rear=24, sway=1., jaw=26, neck=0, lie=.16, roll=78, hop=True, hover=0, fold=62, lift=.1, stoop=0), **cr.STYLE}; J = {k: np.array(v[1], float) for k, v in cr.BONES.items()}; par = {k: v[0] for k, v in cr.BONES.items()}
    LEGS = getattr(cr, 'LEGS', []); NECK, TAIL = getattr(cr, 'NECK', ['Neck']), getattr(cr, 'TAIL', []); WINGS, LASH = getattr(cr, 'WINGS', []), getattr(cr, 'LASH', []); order = list(cr.BONES); high = J['Pelvis'][1]; out = {}; nl = len(LEGS); zero = np.zeros((max(nl, 1), 4))
    front = np.array([J[l[0]][2] > J['Pelvis'][2] + .02 for l in LEGS] or [False]); side = np.array([np.sign(J[l[0]][0]) or 1 for l in LEGS] or [1.]); base = {**N, 'legs': zero, 'n': (y['neck'], 0, 0), 'h': (-y['neck'] * .8, 0, 0), 'c': (y['stoop'], 0, 0), **getattr(cr, 'POSE', {})}

    def solve(q, f, dur, loop):
        L = {b: np.eye(3) for b in order}; L['Pelvis'] = euler(q['pr']); pel = J['Pelvis'] + q['p']; wave = f if loop else f * max(1, round(dur))
        if 'Chest' in L: L['Chest'] = euler(q['c'])
        for i, b in enumerate(NECK): L[b] = euler(np.asarray(q['n']) / len(NECK))
        L['Head'] = euler(q['h'])
        if 'Jaw' in L: L['Jaw'] = euler((float(q['jaw']) * y['jaw'], 0, 0))
        for i, b in enumerate(TAIL): k = (i + 1) / len(TAIL); L[b] = euler((q['t'][0] * (1 - .5 * k) / len(TAIL) * 2 + 2.2 * sin(TAU * wave * 2 - i * .8), q['t'][1] / len(TAIL) * 1.3 + 5.5 * y['sway'] * sin(TAU * wave - i * .75), 0))
        for ch in WINGS:
            s = 1 if ch[0].endswith('L') or 'L' in ch[0][-2:] else -1; open_, flap, sweep = q['w']; shut = 1 - np.clip(open_, 0, 1.3)
            for i, b in enumerate(ch): beat = flap * (1, .55, .45, .3)[min(i, 3)]; L[b] = euler((0, s * shut * y['fold'] * (1., -1.75, 1.35, .3)[min(i, 3)] + s * sweep * (i == 0), s * (beat + shut * (24, -10, 0, 0)[min(i, 3)])))
        for c, ch in enumerate(LASH):
            lift, reach, coil = np.asarray(q['l'], float) * y.get('lash', 1); s = np.sign(J[ch[0]][0]) or 1
            for i, b in enumerate(ch): k = i / max(len(ch) - 1, 1); L[b] = euler((-lift * (1 - k * .8) / len(ch) * 2 + reach * k / len(ch) * 2 + 7 * sin(TAU * wave - i * .9 + c * 1.9), 6 * y['sway'] * sin(TAU * wave * 1 - i * .7 + c * 2.4) * (1 - abs(reach) / 140), s * coil / len(ch)))
        G, P = {}, {}; legs = np.asarray(q['legs'], float); own = {b: i for i, l in enumerate(LEGS) for b in l[:3]}
        for b in order:
            a = par[b]
            if a is None: G[b], P[b] = np.eye(3), J[b]; continue
            P[b] = pel if b == 'Pelvis' else P[a] + G[a] @ (J[b] - J[a])
            if b not in own: G[b] = G[a] @ L[b]; continue
            i = own[b]; h, k, e = LEGS[i][:3]
            if b != h: continue
            rest = J[e]; body = G[a]; loose = P[b] + body @ ((rest - J[h]) * V(1 - .62 * q['curl'], 1 - .35 * q['curl'], 1 - .62 * q['curl'])); plant = rest + legs[i, :3]; T = plant * (1 - q['limp']) + loose * q['limp']; T[1] = max(T[1], rest[1] * .8)
            u0, f0 = J[k] - J[h], rest - J[k]; line = unit(rest - J[h]); pole = u0 - line * (u0 @ line); A, B = leg(P[b], T, u0, f0, (body if q['limp'] > .3 else euler((0, q['pr'][1], 0))) @ pole + 1e-6); G[h], G[k] = A, B; P[k] = P[b] + A @ u0; P[e] = P[k] + B @ f0
            G[e] = body if q['limp'] > .6 else euler((legs[i, 3], q['pr'][1] * .3, 0)); L[h] = G[a].T @ A; L[k] = A.T @ B; L[e] = B.T @ G[e]
        return {**{b: quat(L[b]) for b in order if par[b] is not None}, '@Pelvis': pel - J['Pelvis']}

    beat = lambda f, up=1.: (y['hover'] * -cos(TAU * f) * up)
    def keep(name, qs, loop): out[name] = [solve(q, i / max(len(qs) - 1, 1), DUR.get(name, (1,))[0], loop) for i, q in enumerate(qs)]
    def act(name, *keys, end=None, start=None):
        ks = [(0, start or base, 'io')]
        for f, o, e in keys: ks.append((f, dict(base) if o is None else {**ks[-1][1], **o}, e))
        if ks[-1][0] < 1: ks.append((1, end or base, 'io'))
        n = max(2, round(DUR[name][0] * fps)); qs = []
        for i in range(n + 1):
            f = i / n
            for (t0, a, _), (t1, b, e) in zip(ks, ks[1:]):
                if f <= t1 + 1e-9: q = blend(a, b, EASE[e](float(np.clip((f - t0) / (t1 - t0), 0, 1)))); break
            if y['hover'] and q['limp'] < .5: u = f * max(1, round(DUR[name][0] / .32)); q['w'] = q['w'] + V(1 if name != 'death' else 0, 34 * sin(TAU * u), 0) * (1 - q['limp'] * 2); q['p'] = q['p'] + V(0, beat(u, .6), 0)
            qs.append(q)
        keep(name, qs, False)
    def cycle(name, dur, fn): n = round(dur * fps); keep(name, [{k: np.asarray(v, float) for k, v in fn(i / n).items()} for i in range(n + 1)], True)
    add = lambda a, *b: tuple(np.asarray(a, float) + b); s = y['sway']; H = high

    def idle(f):
        br, sw = sin(TAU * f * 2), sin(TAU * f); q = {**base, 'p': (.010 * sw * s * H, -.012 * H - .012 * H * br, 0), 'pr': (.5 * br, .8 * sw * s, .8 * sw * s), 'c': add(base['c'], 1.1 * br, -1.2 * sw * s, 0), 'n': add(base['n'], 2 * br, 8 * sin(TAU * f + 1) * s, 0), 'h': add(base['h'], -1.5 * br, 7 * sin(TAU * f + .6) * s, 3 * sin(TAU * f + 2) * s), 'jaw': .12 + .1 * br, 'l': add(base['l'], 5 * br, 4 * sw, 0), 'w': (.03 + .03 * br, 0, 0)}
        if y['hover']: u = f * 12; q['w'] = (1, 32 * sin(TAU * u), 0); q['p'] = (.02 * sw, beat(u), .012 * cos(TAU * f))
        return q
    cycle('idle', 4, idle)

    def gait(name, dur, speed, hold, lift, bob, pitch):
        half = speed * dur * hold / 2; run = name == 'run'; gallop = run and y['hop'] and nl == 4
        def fn(f):
            legs = np.zeros_like(zero)
            for i, l in enumerate(LEGS):
                ph = (.5 if front[i] else 0) + (.1 if side[i] > 0 else 0) if gallop else l[3]; u = (f + ph) % 1
                if u < hold: k = u / hold; legs[i] = (0, 0, half - 2 * half * k, 16 * max(0, (k - .7) / .3))
                else: k = (u - hold) / (1 - hold); e = k * k * (3 - 2 * k); legs[i] = (0, lift * sin(math.pi * k ** .8), -half + 2 * half * e, 24 * (1 - k) ** 2 - 12 * k ** 3)
            c, sn = cos(TAU * f), sin(TAU * f); many = nl > 4; q = {**base, 'legs': legs, 'jaw': .5 if run else .15, 'l': add(base['l'], 6 * sn, -14 if run else -6, 0), 'w': (.12 if run else .04, 4 * sn, 0)}
            q['p'] = (.014 * sn * s * H * (not many), -bob * H * (1 + cos(TAU * f * (1 if gallop else 2) + .6)) * .5 - .03 * H, .02 * H * sn * gallop); q['pr'] = (pitch * (sn if gallop else .3 * cos(TAU * f * 2)), 2.6 * c * s * (not many), 1.8 * sn * s); q['c'] = add(base['c'], -pitch * 1.4 * sn * gallop, -5 * c * s * (not many), 0); q['n'] = add(base['n'], (6 if run else 2) - pitch * .5 * sn * gallop, 2 * c * s, 0); q['h'] = add(base['h'], -4 if run else -1, 2 * c * s, 0); q['t'] = (12 if run else 4, 0, 0)
            if y['hover']: n = 3 if run else 2; q['w'] = (1, 36 * sin(TAU * f * n), 0); q['p'] = (0, beat(f * n), 0); q['pr'] = (18 if run else 9, 0, 0)
            return q
        cycle(name, dur, fn)
    t = y['step']; gait('walk', t, 1.1, .66, y['lift'], .035, 3); gait('run', t * .62, 2.1, .42, y['lift'] * 1.7, .07, 8)

    R, Z = y['rear'], y['lunge']; up = np.zeros_like(zero); up[front] = (0, .55 * H, .16 * H, 30); reach = np.zeros_like(zero); reach[front] = (0, .06 * H, Z * .55, -8); one = np.zeros_like(zero); fr = np.flatnonzero(front)
    if len(fr): one[fr[np.argmin(side[fr] * 2 - np.array([J[LEGS[i][0]][2] for i in fr]))]] = (0, .5 * H, .3 * H, 20)
    nk = np.asarray(base['n'], float); hd = np.asarray(base['h'], float); low = lambda *a: tuple(nk + a); hh = lambda *a: tuple(hd + a)
    coil = dict(p=(0, -.12 * H, -Z * .55), pr=(4, 0, 0), c=(-6, 4, 0), n=low(-20, 0, 0), h=hh(14, 0, 0), jaw=.55, t=(18, 0, 0), w=(.25, 14, 0), l=(70, -30, 0)); bite = dict(p=(0, -.06 * H, Z), pr=(3, 0, 0), c=(8, 0, 0), n=low(14, 0, 0), h=hh(-14, 0, 0), jaw=1, t=(-10, 0, 0), w=(.2, -10, 0), l=(-10, 90, 0), legs=reach); shut = dict(jaw=.02, h=hh(-4, 0, 9), n=low(18, 0, 0))
    high_ = dict(p=(0, .20 * H, -Z * .25), pr=(-R, 0, 0), c=(-R * .35, 0, 0), n=low(-6, 0, 0), h=hh(R * .9, 0, 0), jaw=.9, t=(26, 0, 0), w=(1, 40, 0), l=(110, -40, 0), legs=up); slam = dict(p=(0, -.2 * H, Z * .8), pr=(9, 0, 0), c=(8, 0, 0), n=low(22, 0, 0), h=hh(-18, 0, 0), jaw=1, t=(-14, 0, 0), w=(.8, -40, 0), l=(-20, 110, 0), legs=reach)
    for name, a, b, c in (('melee', coil, bite, shut), ('heavy', high_, slam, dict(p=(0, -.24 * H, Z * .8), jaw=.4)), ('critical', {**coil, 'p': (0, -.22 * H, -Z * .8), 'pr': (6, 14, 0), 'c': (-4, 12, 0)}, {**bite, 'p': (0, .02 * H, Z * 1.35), 'c': (6, -10, 0), 'n': low(12, -14, 0), 'h': hh(-12, -8, 14)}, {**shut, 'h': hh(-4, 10, -20), 'n': low(16, 16, 0)})):
        hit = DUR[name][1]; act(name, (hit * .55, a, 'dec'), (hit * .74, {}, 'lin'), (hit, b, 'acc'), (hit + .06, c, 'lin'), (hit + .22, {}, 'lin'), (1, None, 'io'))
    spit = dict(p=(0, .02 * H, -Z * .4), pr=(-R * .4, 0, 0), c=(-R * .4, 0, 0), n=low(-26, 0, 0), h=hh(R * .5 + 8, 0, 0), jaw=.2, t=(16, 0, 0), w=(.8, 24, 0), l=(80, -40, 0)); blow = dict(p=(0, -.08 * H, Z * .45), pr=(3, 0, 0), c=(6, 0, 0), n=low(16, 0, 0), h=hh(-16, 0, 0), jaw=1, w=(1, -14, 0), l=(0, 90, 0), legs=reach * .5)
    act('ranged', (.42, spit, 'io'), (.52, {}, 'lin'), (.62, blow, 'acc'), (.8, dict(n=low(18, 6, 0)), 'lin'), (1, None, 'io')); act('cast', (.38, spit, 'io'), (.46, {}, 'lin'), (.55, {**blow, 'n': low(12, -12, 0)}, 'acc'), (.82, dict(n=low(16, 14, 0)), 'lin'), (1, None, 'io'))
    act('hit', (.1, dict(p=(.05 * H, -.05 * H, -.1 * H), pr=(-4, 5, 5), c=(-6, 8, 0), n=low(-16, 14, 0), h=hh(-8, 10, 12), jaw=.9, l=(50, -30, 0)), 'dec'), (.45, dict(n=low(6, 2, 0), jaw=.3, pr=(1, 1, 0)), 'io'))
    back = np.zeros_like(zero); back[:, 2] = -.12 * H; act('stagger', (.13, dict(p=(.08 * H, -.14 * H, -.16 * H), pr=(-7, 9, 9), c=(-8, 12, 0), n=low(-20, 22, 0), h=hh(-10, 14, 16), jaw=1, l=(70, -40, 0), w=(.6, 20, 0)), 'dec'), (.42, dict(p=(-.02 * H, -.2 * H, -.2 * H), pr=(5, 3, -4), n=low(20, 4, 0), h=hh(8, 0, -6), jaw=.5, legs=back), 'io'), (.75, dict(p=(0, -.05 * H, -.06 * H), legs=back * .4), 'io'))
    act('knockback', (.22, dict(p=(0, -.02 * H, -.24 * H), pr=(-R * .7, 0, 4), c=(-8, 0, 0), n=low(-10, 0, 0), h=hh(R * .4, 0, 8), jaw=1, legs=up * .6, l=(90, -40, 0), w=(1, 34, 0)), 'dec'), (.5, dict(p=(0, -.26 * H, -.2 * H), pr=(6, 0, 0), n=low(24, 0, 0), h=hh(6, 0, 0), legs=back, jaw=.4, w=(.4, -10, 0)), 'io'))
    act('block', (.25, dict(p=(0, -.2 * H, -.06 * H), pr=(5, -8, 0), c=(6, -8, 0), n=low(26, -14, 0), h=hh(14, -10, 0), jaw=0, w=(.7, -24, 26), l=(40, 40, 60), legs=one * (.6 if nl > 4 else .15)), 'dec'), (.62, dict(p=(0, -.22 * H, -.09 * H)), 'lin'))
    hop = np.zeros_like(zero); hop[:, 0] = -.3 * H; hop2 = hop.copy(); hop2[:, 1] = .12 * H; act('dodge', (.2, dict(p=(-.26 * H, .03 * H, -.05 * H), pr=(0, 8, 11), n=low(4, 10, 0), legs=hop2, w=(.5, 20, 0)), 'dec'), (.42, dict(p=(-.3 * H, -.12 * H, -.04 * H), pr=(0, 5, 3), legs=hop), 'io'), (.7, dict(p=(-.14 * H, .0, 0), legs=hop2 * .5), 'io'))
    act('heal', (.35, dict(p=(0, -.26 * H, 0), pr=(4, 0, 0), n=low(30, 26, 0), h=hh(10, 14, 0), jaw=0, t=(-10, 60, 0)), 'io'), (.7, dict(n=low(26, 34, 0), jaw=.4), 'io'))
    for name in ('interact', 'door', 'chest', 'lever', 'potion'): hit = DUR[name][1]; act(name, (hit * .7, dict(p=(0, -.06 * H, 0), n=low(12, 0, 0), h=hh(6, 0, 0), jaw=.4, legs=one, l=(30, 20, 0)), 'io'), (hit, dict(p=(0, -.1 * H, Z * .5), n=low(18, 0, 0), jaw=.05, l=(0, 80, 0)), 'acc'), (hit + .2, {}, 'lin'))
    roar = dict(p=(0, -.05 * H, .05 * H), pr=(3, 0, 0), c=(4, 0, 0), n=low(4, 0, 0), h=hh(-16, 0, 0), jaw=1, t=(24, 0, 0), w=(1, 26, 0), l=(100, -50, 0))
    act('roar', (.26, dict(p=(0, -.12 * H, -.12 * H), n=low(20, 0, 0), h=hh(14, 0, 0), jaw=.05), 'io'), (.5, roar, 'acc'), (.6, dict(h=hh(-18, 8, 5)), 'io'), (.72, dict(h=hh(-16, -8, -5)), 'io'), (.8, dict(h=hh(-14, 0, 0)), 'io'))
    act('phase', (.3, dict(p=(0, -.34 * H, 0), pr=(0, 0, 0), n=low(34, 0, 0), h=hh(18, 0, 0), jaw=0, w=(0, 0, 0), l=(-20, 50, 80)), 'io'), (.42, {}, 'lin'), (.53, {**high_, 'jaw': 1}, 'acc'), (.78, dict(h=hh(R * .6, 0, 0)), 'lin'))
    curled = dict(p=(0, -.42 * H, 0), n=(nk + (40, 0, 0)), h=(hd + (24, 0, 0)), jaw=0); act('entrance', (.3, dict(p=(0, -.3 * H, 0)), 'lin'), (.6, {**roar, 'p': (0, .02 * H, .06 * H)}, 'io'), (.78, dict(jaw=.6), 'lin'), start={**base, **curled})
    act('victory', (.24, dict(p=(0, -.1 * H, 0), n=low(16, 0, 0), jaw=0), 'io'), (.4, {**roar, 'n': low(-26, 0, 0), 'h': hh(-8, 0, 0)}, 'dec'), (.75, dict(jaw=.8), 'lin')); act('select', (.2, dict(p=(0, .02 * H, 0), n=low(-10, 0, 0), h=hh(4, 0, 0), jaw=.35), 'dec'))
    dead = dict(p=(.0, y['lie'] - H, .0), pr=(0, 6, y['roll']), c=(4, 0, 0), n=low(14, 10, 0), h=hh(10, 6, 8), jaw=.5, t=(-6, 24, 0), w=(.45, -30, 0), l=(0, 30, 60), limp=1, curl=1 if nl > 4 else .35, legs=zero); buckle = dict(p=(0, -.45 * H, .04 * H), pr=(8, 4, 8), n=low(-10, 12, 0), h=hh(-14, 8, 8), jaw=1, limp=.15, l=(40, 0, 20), w=(.8, 10, 0))
    if y['hover']: buckle['p'] = (0, -.35 * H, 0)
    act('death', (.14, dict(p=(0, -.05 * H, -.12 * H), pr=(-6, 5, 4), n=low(-20, 10, 0), jaw=1, w=(.8, 30, 0)), 'dec'), (.5, buckle, 'io'), (.6, {}, 'lin'), (.84, dead, 'acc'), (.9, dict(p=(0, y['lie'] - H + .025 * H, 0)), 'dec'), (1, dead, 'io')); act('revive', (.42, buckle, 'io'), (.8, dict(p=(0, -.08 * H, 0), pr=(0, 0, 0), n=tuple(nk), h=tuple(hd), limp=0, curl=0, w=(.2, 0, 0), l=(0, 0, 0)), 'io'), start={**base, **dead})
    return out


def swarm(cr, fps):
    """Many small bodies: each one scurries in its own time inside the block. BODIES: [(bone, head bone or None)], the first is the biggest and leads."""
    J = {k: np.array(v[1], float) for k, v in cr.BONES.items()}; rng = np.random.default_rng(19); B = cr.BODIES; n = len(B); ph, sp, ang = rng.random(n), rng.integers(1, 3, n), rng.uniform(-1, 1, n); c = np.mean([J[b] for b, _ in B], 0); out = {}
    def shot(f, dur, reach=0., rise=0., flip=0., fright=0., busy=1., jaw=0., run=0.):
        q = {}; loops = max(1, round(dur * 1.4))
        for i, (b, h) in enumerate(B):
            u = TAU * (f * loops * sp[i] + ph[i]); away = J[b] - c; away[1] = 0; far = np.linalg.norm(away); lead = np.clip(.5 + J[b][2], 0, 1.4); k = busy * (.6 + .4 * abs(ang[i]))
            pos = V(.022 * sin(u) * k, abs(sin(u * 1.5)) * .02 * k * (1 + run), .03 * cos(u * .5 * 2) * k) + V(-J[b][0] * .35 * max(reach, 0), 0, 1) * reach * (.4 + .6 * lead) + away * fright * (1 + ang[i] * .3) + V(0, rise * (1.1 - min(far * 1.6, 1)) * (.7 + .3 * ang[i]), 0)
            pos += -away * min(1.1 * max(rise, 0), .40); pos[1] = max(pos[1] - flip * max(J[b][1] - .06, 0) * 1.0, -(J[b][1] - .045)); q['@' + b] = pos; fall = np.clip(flip * 1.4 - ph[i] * .4, 0, 1)
            q[b] = quat(euler((-22 * rise * 4 * (1 - fall) + (9 + 8 * run) * sin(u * 1.5 + 1) * k - 18 * max(reach, 0) * 2, 14 * sin(u) * k + 60 * fright * ang[i], fall * (150 + 40 * ang[i]) * (1 if ang[i] > 0 else -1) + 6 * sin(u + 2) * k)))
            if h: q[h] = quat(euler((-10 * sin(u * 1.5) * k - 16 * jaw, 16 * sin(u * .5 * 2 + 1) * k, 0)))
        down = []
        for b, _ in sorted(B, key=lambda e: J[e[0]][1] + q['@' + e[0]][1]):  # none hangs in the air: each stands on the floor or on another's back
            p = J[b] + q['@' + b]; top = max([.055] + [o[1] + .095 - 1.3 * max(np.hypot(p[0] - o[0], p[2] - o[2]) - .11, 0) for o in down]); q['@' + b][1] += min(top - p[1], 0); down.append(J[b] + q['@' + b])
        for b in ('Pelvis', 'Chest', 'Head'):
            if b in cr.BONES and b not in q: q[b] = quat(np.eye(3))
        for t in getattr(cr, 'TAILS', []):
            for i, b in enumerate(t): q[b] = quat(euler((6 * sin(TAU * f * loops * 2 - i), 24 * sin(TAU * f * loops + i * .9 + len(b)), 0)))
        return q
    def cyc(name, dur, **k): m = round(dur * fps); out[name] = [shot(i / m, dur, **k) for i in range(m + 1)]
    def act(name, *keys):
        dur = DUR[name][0]; m = max(2, round(dur * fps)); ks = [(0, {}, 'io'), *keys]; ks += [(1, {}, 'io')] if ks[-1][0] < 1 else []; names = sorted({k for _, o, _ in ks for k in o}); full = []; prev = {k: dict(busy=1.).get(k, 0.) for k in names}
        for t, o, e in ks: full.append((t, {**{k: dict(busy=1.).get(k, 0.) for k in names}, **o}, e))
        fr = []
        for i in range(m + 1):
            f = i / m
            for (t0, a, _), (t1, b, e) in zip(full, full[1:]):
                if f <= t1 + 1e-9: w = EASE[e](float(np.clip((f - t0) / (t1 - t0), 0, 1))); fr.append(shot(f, dur, **{k: a[k] * (1 - w) + b[k] * w for k in names})); break
        out[name] = fr
    cyc('idle', 4); cyc('walk', .8, busy=1.5, run=.5); cyc('run', .5, busy=1.8, run=1.)
    for name in ('melee', 'heavy', 'critical', 'ranged', 'cast', 'door', 'chest', 'lever', 'interact', 'potion', 'heal'):
        h = DUR[name][1]; big = 1.5 if name in ('heavy', 'critical') else .6 if name in ('potion', 'heal', 'interact') else 1.; act(name, (h * .6, dict(reach=-.08 * big, rise=.16 * big, jaw=.6), 'dec'), (h, dict(reach=.26 * big, rise=.20 * big, jaw=1., busy=1.6), 'acc'), (h + .2, dict(reach=.24 * big, rise=.05, jaw=.4, busy=2.), 'io'), (1, {}, 'io'))
    act('hit', (.15, dict(fright=.22, busy=2.), 'dec')); act('stagger', (.2, dict(fright=.42, busy=2.4, rise=.05), 'dec'), (.6, dict(fright=.2), 'io')); act('knockback', (.22, dict(fright=.5, reach=-.12, rise=.1, busy=2.4), 'dec'), (.6, dict(fright=.2), 'io')); act('block', (.25, dict(fright=-.24, rise=.12), 'dec'), (.6, dict(fright=-.24, rise=.12), 'lin')); act('dodge', (.25, dict(fright=.45, busy=2.2), 'dec'))
    act('roar', (.4, dict(fright=-.2, rise=.34, jaw=1., busy=1.6), 'io'), (.75, dict(fright=-.2, rise=.32, jaw=1., busy=1.8), 'lin')); act('phase', (.34, dict(fright=.3, busy=2.), 'io'), (.53, dict(fright=-.25, rise=.42, jaw=1.), 'acc'), (.8, dict(fright=-.2, rise=.36, jaw=1.), 'lin')); act('entrance', (.6, dict(rise=.3, fright=-.1, jaw=1., busy=2.), 'io')); act('victory', (.4, dict(rise=.26, busy=2.2), 'io'), (.7, dict(rise=.24, busy=2.2), 'lin')); act('select', (.3, dict(rise=.07, jaw=.5), 'dec'))
    act('death', (.2, dict(fright=.35, busy=2.4, rise=.08), 'dec'), (.8, dict(fright=.5, flip=1., busy=.1), 'io'), (1, dict(fright=.5, flip=1., busy=0.), 'lin')); out['revive'] = out['death'][::-1]
    return out


def clips(cr, fps): return swarm(cr, fps) if cr.PLAN == 'swarm' else beast(cr, fps)
