"""Clips of the goblin archer: hands, bow, string and arrow are placed, the joints are solved. Names and contacts as the board expects (DUR in miniatures.ts).

    python -B art/scripts/goblin_motion.py        # lengths, contacts, gait speeds and the worst miss of a hand or a foot

A pose, on top of beast_motion.REST's idea (degrees, + pitch = forward):
  p, pr  pelvis offset, euler        s  torso euler (spine and chest)        look  head pitch, yaw, roll against the ground
  l, r   wrists, in the rest figure's space; they ride the chest unless lw / rw = 1 (fixed to the ground, for aiming)
  el, er elbow poles                 lu, ru  where the thumb side points: the axis of what the fist holds        cl, cr  closing of the fingers
  fl, fr feet: x, lift, z, pitch (+ heel up), yaw                              ear  lift of the ears
  draw   0..1 the string follows the right hand      vib  metres the string overshoots after the shot
  av, an, ad   arrow: visible, 0 in the fist .. 1 on the bow, direction while in the fist        lay  1: the bow lies on the ground
"""
import math, numpy as np
from beast_sdf import V, unit, euler
from beast_motion import Beast, act as _act, merged, pchip, quat, frame
from barghest_motion import DUR

FPS = 30; TAU = math.tau
UP0 = np.array([0, 0, 1.])                                              # thumb side of a hanging hand
J = dict(Root=(0, 0, 0), Pelvis=(0, .47, .005), Spine=(0, .54, .005), Chest=(.002, .63, .005), Neck=(.010, .80, -.003), Head=(.012, .845, .005), ClavicleL=(.045, .735, -.010), ArmL=(.112, .708, -.022), ForearmL=(.188, .567, -.032), HandL=(.233, .472, -.034), FingersL=(.257, .417, -.030),
         ThighL=(.066, .46, .0), ShinL=(.094, .267, .012), FootL=(.094, .078, -.020), ToesL=(.111, .028, .045), EarL=(.115, .885, .015), ClavicleR=(-.040, .735, -.010), ArmR=(-.122, .708, -.022), ForearmR=(-.184, .567, -.032), HandR=(-.232, .472, -.034), FingersR=(-.262, .417, -.030), ThighR=(-.060, .46, .0), ShinR=(-.117, .267, .012), FootR=(-.123, .078, -.020), ToesR=(-.135, .028, .045), EarR=(-.092, .885, .015), Arrow=(0, .45, .12))
J = {k: np.array(v, float) for k, v in J.items()}
FING = {s: unit(J['Fingers' + s] - J['Hand' + s]) for s in 'LR'}; FING = {s: unit(f - UP0 * (f @ UP0)) for s, f in FING.items()}
PALM = {'L': np.cross(FING['L'], UP0), 'R': np.cross(UP0, FING['R'])}; PALM = {s: v * (1 if (v[0] < 0) == (s == 'L') else -1) for s, v in PALM.items()}
for s in 'LR': J['Weapon' + s] = J['Hand' + s] + FING[s] * .052 + PALM[s] * .016
BOW = dict(y=[0, .05, .12, .20, .27, .305, .325], z=[.012, .014, .006, -.024, -.060, -.070, -.058], p1=.045, p2=.17, arrow=.40)
def bow_frame(): return np.stack([np.cross(UP0, FING['L']), UP0, FING['L']], 1)                                   # side, up, forward
RB = bow_frame(); bz = lambda y: np.interp(y, BOW['y'], BOW['z'])
for n, k in (('U', 1), ('D', -1)): J[f'Bow{n}1'] = J['WeaponL'] + RB @ V(0, k * BOW['p1'], bz(BOW['p1'])); J[f'Bow{n}2'] = J['WeaponL'] + RB @ V(0, k * BOW['p2'], bz(BOW['p2']))
J['Nock'] = J['WeaponL'] + RB @ V(0, 0, BOW['z'][-2])
PAR = dict(Root=None, Pelvis='Root', Spine='Pelvis', Chest='Spine', Neck='Chest', Head='Neck', Arrow='Root', BowU1='WeaponL', BowU2='BowU1', BowD1='WeaponL', BowD2='BowD1', Nock='WeaponL')
for s in 'LR': PAR.update({'Ear' + s: 'Head', 'Clavicle' + s: 'Chest', 'Arm' + s: 'Clavicle' + s, 'Forearm' + s: 'Arm' + s, 'Hand' + s: 'Forearm' + s, 'Fingers' + s: 'Hand' + s, 'Weapon' + s: 'Hand' + s, 'Thigh' + s: 'Pelvis', 'Shin' + s: 'Thigh' + s, 'Foot' + s: 'Shin' + s, 'Toes' + s: 'Foot' + s})
JOINTS = {}
while len(JOINTS) < len(PAR):
    for k, p in PAR.items():
        if k not in JOINTS and (p is None or p in JOINTS): JOINTS[k] = (p, J[k].astype(np.float32))
GAITS = {}


def rot(ax, deg):
    x, y, z = unit(np.array(ax, float)); a = np.radians(deg); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def turn(a, b, limit=180.):
    c = np.cross(a, b); n = np.linalg.norm(c); return np.eye(3) if n < 1e-7 else rot(c, min(np.degrees(np.arctan2(n, a @ b)), limit))
def flex(nock, k):
    """Bend of a limb whose string still reaches the nock. nock: up, forward in the bow's frame."""
    s0 = np.hypot(BOW['y'][-2], 0); P1, P2, T = (np.array([BOW['p1'], bz(BOW['p1'])]), np.array([BOW['p2'], bz(BOW['p2'])]), np.array([BOW['y'][-2], BOW['z'][-2]])); R = lambda a: np.array([[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]]); q = np.array([nock[0] * k, nock[1]])
    gap = lambda a: np.linalg.norm(P1 + R(a) @ (P2 - P1 + R(a * .9) @ (T - P2)) - q) - s0
    lo, hi = -.25, 1.25
    if gap(lo) < 0: return lo
    for _ in range(24): m = (lo + hi) / 2; lo, hi = (m, hi) if gap(m) > 0 else (lo, m)
    return (lo + hi) / 2


class Archer(Beast):
    def limb(s, S, H, u0, f0, h0, pole):
        a, b = np.linalg.norm(u0), np.linalg.norm(f0); d = H - S; L = np.clip(np.linalg.norm(d), abs(a - b) + .012, (a + b) * .994); n = unit(d); x = (a * a - b * b + L * L) / (2 * L); y = np.sqrt(max(a * a - x * x, 0)); side = unit(pole - n * (pole @ n)); E = S + n * x + side * y; W = S + n * L; h = np.cross(E - S, W - E)
        return frame(E - S, h) @ frame(u0, h0).T, frame(W - E, h) @ frame(f0, h0).T, W

    def solve(s, P):
        L = {n: np.eye(3) for n in s.names}; G, X = {'Root': np.eye(3)}, {'Root': np.zeros(3)}; T = {}; miss = 0
        def put(n, m): L[n] = m; q = s.parent[n]; G[n] = G[q] @ m; X[n] = X[q] + G[q] @ s.off[n]
        L['Pelvis'] = G['Pelvis'] = euler(*P['pr']).astype(float); X['Pelvis'] = s.J['Pelvis'] + P['p']; q = np.array(P['s'], float); put('Spine', euler(*(q * .45))); put('Chest', euler(*(q * .55))); C, XC = G['Chest'], X['Chest']
        want = euler(*P['look']).astype(float); D = C.T @ want; a = np.degrees(np.arccos(np.clip((np.trace(D) - 1) / 2, -1, 1))); k = min(1, 82 / max(a, 1e-6)); put('Neck', C.T @ s.mid(C, want, k * .45)); put('Head', G['Neck'].T @ s.mid(C, want, k)); put('EarL', rot((0, 0, 1), P['ear'])); put('EarR', rot((0, 0, 1), -P['ear']))
        for sd, m, t, w, pole, u, curl in (('L', 1, P['l'], P['lw'], P['el'], P['lu'], P['cl']), ('R', -1, P['r'], P['rw'], P['er'], P['ru'], P['cr'])):
            mixv = lambda v: C @ np.array(v, float) * (1 - w) + np.array(v, float) * w; H = (XC + C @ (np.array(t, float) - s.J['Chest'])) * (1 - w) + np.array(t, float) * w; c, a = 'Clavicle' + sd, 'Arm' + sd; S = XC + C @ (s.J[a] - s.J['Chest']); X0 = XC + C @ (s.J[c] - s.J['Chest'])
            reach = np.linalg.norm(s.off['Forearm' + sd]) + np.linalg.norm(s.off['Hand' + sd]); over = np.linalg.norm(H - S) / reach; up = np.clip((H[1] - S[1]) / reach, 0, 1); tw = turn(unit(S - X0), unit(H - X0), max(0, 24 * min(1, max(0, over - .8) * 4)) + 12 * up); put(c, C.T @ tw @ C)
            S = X[c] + G[c] @ s.off[a]; A, F, W = s.limb(S, H, s.off['Forearm' + sd], s.off['Hand' + sd], np.array([-1., 0, 0]), mixv(pole)); miss = max(miss, np.linalg.norm(H - W)); f = unit(F @ s.off['Hand' + sd]); U = mixv(u); Up = U - f * (U @ f); z = F @ UP0; z = unit(z - f * (z @ f)); ang = 0
            if np.linalg.norm(Up) > .12: Up = unit(Up); ang = np.degrees(np.arctan2(np.cross(z, Up) @ f, z @ Up)); ang = (ang + 180 + m * 60) % 360 - 180 - m * 60
            F2 = rot(f, ang * .5) @ F; Hd = rot(f, ang) @ F; Hd = turn(unit(Hd @ UP0), unit(U), 40) @ Hd
            put(a, G[c].T @ A); put('Forearm' + sd, A.T @ F2); put('Hand' + sd, F2.T @ Hd); put('Fingers' + sd, rot((0, 0, 1), -m * 78 * curl)); put('Weapon' + sd, np.eye(3))
        for sd, m in (('L', 1), ('R', -1)):
            x, lift, z, pitch, yaw = P['f' + sd.lower()]; R = euler(pitch, yaw, 0).astype(float); foot, toe = s.J['Foot' + sd], s.J['Toes' + sd]; piv = toe if pitch > 0 else foot + V(0, -.072, -.03); A0 = piv + (x, lift, z) + R @ (foot - piv); put('Thigh' + sd, np.eye(3)); S = X['Thigh' + sd]; A, F, W = s.limb(S, A0, s.off['Shin' + sd], s.off['Foot' + sd], np.array([1., 0, 0]), V(m * .16 + np.sin(np.radians(yaw)) * .8, .15, 1)); miss = max(miss, np.linalg.norm(A0 - W))
            put('Thigh' + sd, G['Pelvis'].T @ A); put('Shin' + sd, A.T @ F); put('Foot' + sd, F.T @ R); put('Toes' + sd, euler(-max(pitch, 0) * .9, 0, 0))
        pos = {'Pelvis': X['Pelvis']}; lay = P['lay']; off = s.off['WeaponL'].copy()
        if lay > 0: Gb = euler(0, 78, 0).astype(float) @ np.stack([V(0, 1, 0), V(1, 0, 0), V(0, 0, -1)], 1) @ RB.T; Xb = V(.27, .016, .05); GW = s.mid(G['WeaponL'], Gb, lay); XW = X['WeaponL'] * (1 - lay) + Xb * lay; L['WeaponL'] = G['HandL'].T @ GW; off = G['HandL'].T @ (XW - X['HandL']); G['WeaponL'], X['WeaponL'] = GW, XW
        pos['WeaponL'] = off; Gw, Xw = G['WeaponL'], X['WeaponL']; tip = X['WeaponR'] + G['HandR'] @ (FING['R'] * -.004); rest = V(0, 0, BOW['z'][-2]) + V(0, 0, P['vib']); nock = rest * (1 - P['draw']) + (RB.T @ Gw.T @ (tip - Xw)) * P['draw']; pos['Nock'] = RB @ nock
        for n, k in (('U', 1), ('D', -1)): a = np.degrees(flex(nock[1:], k)); L[f'Bow{n}1'] = rot(RB[:, 0], -k * a); L[f'Bow{n}2'] = rot(RB[:, 0], -k * a * .9)
        NW = Xw + Gw @ RB @ nock; notch = Xw + Gw @ RB @ V(.014, .026, .004); on = unit(notch - NW); hold = unit(np.array(P['ad'], float)); hold = unit(C @ hold * (1 - P['rw']) + hold * P['rw']); d = unit(hold * (1 - P['an']) + on * P['an']); L['Arrow'] = turn(UP0, d); pos['Arrow'] = (tip - hold * .03) * (1 - P['an']) + (NW - on * .006) * P['an']
        return L, pos, miss


BASE = dict(p=(0, 0, 0), pr=(0, 0, 0), s=(0, 0, 0), look=(0, 0, 0), l=(.21, .48, .03), r=(-.21, .48, .03), lw=0, rw=0, el=(.7, -.3, -.8), er=(-.7, -.3, -.8), lu=(0, .2, 1), ru=(0, .1, 1), cl=1, cr=.35, fl=(0, 0, 0, 0, 0), fr=(0, 0, 0, 0, 0), ear=0, draw=0, vib=0, av=0, an=0, ad=(0, 0, 1), lay=0)
# ready: knees bent, hunched, the left side toward the enemy, the bow held low across the thigh
S = merged(BASE, p=(0, -.052, -.005), pr=(5, -30, 0), s=(17, 8, 0), look=(3, 0, 0), l=(.165, .515, .125), lu=(-.42, .72, .55), r=(-.175, .505, .085), er=(-.9, -.2, -.7), ru=(.2, .5, .9), fl=(.028, 0, .075, 0, 2), fr=(-.034, 0, -.065, 0, -38))
AIM = merged(S, p=(.030, -.048, -.008), pr=(1, -52, 0), s=(1, -24, 2), look=(2, -3, 5), l=(-.030, .752, .318), lw=1, lu=(.10, 1, .05), el=(.55, -.85, -.1), r=(-.058, .785, -.045), rw=1, ru=(-.1, 1, .1), er=(-.55, .12, -1), cr=.8, fl=(.030, 0, .095, 0, -14), fr=(-.040, 0, -.085, 0, -62), ear=-8)
ADD = lambda a, *b: tuple(np.array(a, float) + b)


def act(base, dur, keys, feet=(), end=None):
    """beast_motion.act, plus steps of the feet: [(l or r, from second, to second, (x, z, yaw), height)]."""
    from beast_motion import LEGS; n = max(2, round(dur * FPS)); q = np.linspace(0, dur, n + 1); ks = [(0, dict(base))]
    for t, o in keys: ks.append((t, dict(base) if o is None else {**ks[-1][1], **o}))
    if ks[-1][0] < dur - 1e-6: ks.append((dur, dict(end or base)))
    T = [k[0] for k in ks]; tr = {f: pchip(T, [np.atleast_1d(np.array(k[1][f], float)) for k in ks], q) for f in base}
    for f in 'lr':
        mine = [z for z in feet if z[0] == f]
        if not mine: continue
        cur = np.array(base['f' + f], float); w = np.tile(cur, (n + 1, 1))
        for _, t0, t1, to, high in mine:
            u = np.clip((q - t0) / (t1 - t0), 0, 1); e = (u * u * (3 - 2 * u))[:, None]; a = (u > 0) & (u < 1); on = u > 0; goal = np.array([to[0], 0, to[1], 0, to[2]]); w[on] = cur + (goal - cur) * e[on]; w[a, 1] = high * np.sin(np.pi * u[a]); w[a, 3] = 26 * np.sin(np.pi * np.minimum(1, u[a] * 1.5)); cur = goal
        tr['f' + f] = w
    return [{f: (tr[f][i] if np.ndim(base[f]) else float(tr[f][i][0])) for f in base} for i in range(n + 1)]


def loop(dur, fn): n = round(dur * FPS); return [merged(S, **fn(i / n)) for i in range(n + 1)]
def idle(f):
    a = TAU * f; b = math.sin(2 * a); w = math.sin(a); dart = lambda c, k: 1 / (1 + math.exp(-(f - c) * k)); yaw = 24 * (dart(.18, 90) - dart(.42, 80)) - 28 * (dart(.55, 90) - dart(.80, 70))        # it never stops watching: quick turns of the head, held
    return dict(p=ADD(S['p'], .010 * w, -.004 * b, .004 * math.cos(a)), pr=ADD(S['pr'], .4 * b, 1.5 * w, 1.2 * w), s=ADD(S['s'], 1.5 * b, 1.8 * w + yaw * .16, -1.2 * w), look=(3 + 2 * math.sin(2 * a + 1), yaw, 4 * math.sin(a + .8)), l=ADD(S['l'], 0, .006 * b, .004 * w), r=ADD(S['r'], .003 * w, .006 * b, .006 * math.sin(3 * a)), cr=.4 + .25 * max(0, math.sin(3 * a)), ear=5 * b + 10 * math.exp(-((f - .5) / .02) ** 2))
def loot(f):
    """Down on its haunches over an open bale: two handfuls, one to the light and into the pouch, a look over the shoulder."""
    a = TAU * f; g = lambda c, w: math.exp(-(((f - c + .5) % 1 - .5) / w) ** 2); dig = 1 - min(1, 1.25 * g(.60, .15)); h1, h2 = math.sin(4 * a), math.sin(4 * a + 2.2); show, stow, peek = g(.52, .055), g(.66, .05), g(.80, .075)
    r = V(-.075 + .030 * h2 * dig, .245 + .055 * h1 * dig, .275 + .03 * h2 * dig) * (1 - show) * (1 - stow) + V(-.05, .50, .24) * show + V(-.115, .36, .13) * stow
    return dict(p=(.006 * h2 * dig, -.235 + .008 * h1 * dig + .012 * show, -.045), pr=(20, 4 * h2 * dig, 0), s=(38 + 3 * h1 * dig - 8 * show - 8 * peek, 6 * h2 * dig + 8 * peek, 3 * h1 * dig), look=(44 - 26 * show - 34 * peek, 6 * h2 * dig + 66 * peek - 6 * show, 6 * h1 * dig), l=tuple(V(.070 - .028 * h2 * dig, .245 - .05 * h1 * dig, .270 - .03 * h2 * dig)), lw=1, rw=1, r=tuple(r), el=(.9, .15, -.3), er=(-.9, .15, -.3), lu=(.2, .5, .8), ru=(-.2, .5, .8), cl=.55 + .4 * h1 * dig, cr=.6 + .35 * h2 * dig + .3 * show, fl=(.035, 0, .055, 0, 18), fr=(-.040, 0, -.020, 34, -20), ear=6 * h1 * dig + 16 * peek, lay=1)


def gait(name, dur, stride, duty, lift, crouch, lean, arm):
    n = round(dur * FPS * 2); half = stride * duty / 2; out = []; GAITS[name] = (dur, round(stride / dur, 2))
    def foot(u, k):
        u %= 1
        if u < duty: t = u / duty; heel = max(0, (t - .62) / .38); return (k * -.028, 0, half - 2 * half * t, 38 * heel ** 1.6 - 13 * max(0, 1 - t / .14), k * 5)
        t = (u - duty) / (1 - duty); m = -stride * (1 - duty) * .5; z = (2 * t ** 3 - 3 * t ** 2 + 1) * -half + (t ** 3 - 2 * t ** 2 + t) * m + (-2 * t ** 3 + 3 * t ** 2) * half + (t ** 3 - t ** 2) * m; return (k * -.028, lift * math.sin(math.pi * t ** .8) + .0, z, 38 * (1 - t) ** 2 + 24 * math.sin(math.pi * t) * (1 - t) - 13 * t ** 4, k * 5)
    for i in range(n + 1):
        f = i / n; a = TAU * f; c = math.cos(a - .25); b = math.cos(2 * a - .9)
        out.append(merged(S, p=(-.012 * math.sin(a + .4), -crouch - lift * .16 * b, 0), pr=(lean * .35, 13 * c, 3 * math.sin(a)), s=(lean * .8 + 2 * b, -24 * c, -3 * math.sin(a)), look=(4 + 2 * b, 0, 1.5 * math.sin(a)), l=(.175, .535 + .012 * b, .115 + .030 * arm * c), lu=(-.35, .35, .9), r=(-.170, .52 + .035 * abs(c), .055 - .115 * arm * c), er=(-.8, -.2, -.9), ru=(.3, .3, .9), cr=.55, fr=foot(f, -1), fl=foot(f + .5, 1), ear=-6 - 6 * b))
    return out, n / dur


def blows():
    F = {}; h = .62; fl, fr = S['fl'], S['fr']; ql, qr = AIM['fl'], AIM['fr']; step = lambda t: [('l', t, t + .12, (ql[0], ql[2], ql[4]), .03), ('r', t + .05, t + .19, (qr[0], qr[2], qr[4]), .03)]; home = lambda t: [('l', t, t + .12, (fl[0], fl[2], fl[4]), .03), ('r', t + .06, t + .18, (fr[0], fr[2], fr[4]), .03)]
    back = dict(r=(-.165, .800, -.055), rw=0, er=(-1, .75, .15), ru=(.35, -.2, -.9), cr=.2)        # the hand at the mouth of the quiver
    # reaches over its shoulder, nocks, draws to the cheek, looses, and only then breathes
    F['ranged'] = act(S, 1.0, [(.13, dict(back, p=(.012, -.042, -.004), pr=(3, -38, 0), s=(8, -4, -5), look=(2, -4, -4), l=(.10, .60, .20), lu=(-.25, .95, .2), av=0, ad=(.35, -.9, .1))), (.17, dict(cr=1, r=(-.160, .795, -.050))), (.24, dict(r=(-.10, .86, .03), av=1, ad=(.35, .1, .9), ru=(0, .7, .5), s=(4, -12, -2), pr=(2, -46, 0))), (.33, dict(AIM, r=(-.045, .758, .125), an=0, draw=0, av=1, ad=(-.12, .02, 1), l=(-.030, .745, .185), er=(-.8, -.1, -.6))), (.345, dict(draw=1)), (.40, dict(r=(-.050, .775, .075), an=1, l=(-.030, .752, .285))),
        (.50, dict(AIM, av=1, an=1, draw=1)), (h - .012, dict(r=(-.060, .787, -.052), l=(-.030, .754, .319), look=(2, -3, 7))), (h + .035, dict(r=(-.105, .775, -.115), cr=.15, s=(0, -31, 1), l=(-.032, .748, .326), draw=0, lu=(.10, 1, .22), look=(1, -2, 3))), (.74, dict(r=(-.12, .755, -.115), l=(-.028, .735, .322))), (.86, dict(S, l=(.12, .60, .19), s=(12, 0, 0), pr=(4, -38, 0), p=(.01, -.045, -.006)))], step(.12) + home(.80))
    # held like a dagger, one of its own arrows
    h = .85 * .42; F['melee'] = act(S, .85, [(.12, dict(back, cr=.9, s=(4, -20, -6), pr=(2, -40, 0), l=(.14, .56, .17), av=0, ad=(.2, -1, .3))), (.21, dict(r=(-.21, .84, .02), av=1, er=(-1, .2, -.6), ad=(.15, -.45, .9), ru=(0, .4, -.9), s=(-2, -30, -6), p=(0, -.035, -.03), look=(4, -2, 0), ear=-14, cr=1)), (h - .05, dict(p=(.0, -.06, .06), pr=(6, -10, 0), r=(-.13, .82, .15), s=(12, 4, 0))), (h, dict(p=(.0, -.085, .105), pr=(9, 14, 0), s=(24, 26, 4), r=(-.03, .640, .255), ad=(.05, .42, 1), er=(-1, .1, -.3), look=(8, 0, 0), l=(.21, .55, -.02))), (h + .09, dict(p=(0, -.09, .10), s=(27, 30, 4), r=(-.01, .60, .245))), (h + .24, dict(p=(0, -.06, .03), pr=(5, -14, 0), s=(16, 4, 0), r=(-.15, .60, .12), l=S['l'], av=1, look=(3, 0, 0))), (h + .33, dict(back, cr=.9, av=0, s=(10, 0, 0), p=S['p'], pr=(5, -26, 0)))], [('l', .22, h, (.028, .190, 2), .05), ('l', .56, .72, (fl[0], fl[2], fl[4]), .03)])
    F['hit'] = act(S, .45, [(.05, dict(p=(-.01, -.060, -.045), pr=(-4, -36, -4), s=(-9, -4, -10), look=(-16, -12, -14), l=(.215, .60, .10), r=(-.24, .62, .06), cr=.0, ear=22)), (.17, dict(p=(-.01, -.080, -.045), pr=(6, -36, -2), s=(24, 2, -4), look=(16, -10, -4), l=(.15, .55, .13), r=(-.07, .56, .13), cr=.7, ear=-10)), (.31, dict(p=(0, -.06, -.015), s=(19, 6, 0), look=(5, -2, 0)))])
    F['stagger'] = act(S, .66, [(.085, dict(p=(-.03, -.055, -.07), pr=(-9, -42, -8), s=(-18, -8, -14), look=(-24, -20, -18), l=(.26, .68, .05), r=(-.28, .68, .02), cr=0, cl=1, ear=30)), (.24, dict(p=(-.03, -.115, -.085), pr=(12, -40, -4), s=(34, 0, -4), look=(30, -10, -6), l=(.17, .52, .15), r=(-.05, .54, .15), cr=.8, ear=-12)), (.44, dict(p=(-.01, -.085, -.04), pr=(8, -32, 0), s=(24, 6, 0), look=(10, 0, 0)))], [('r', .05, .19, (-.085, -.16, -48), .05), ('r', .44, .60, (fr[0], fr[2], fr[4]), .03)])
    F['knockback'] = act(S, .8, [(.09, dict(p=(0, -.06, -.08), pr=(-16, -24, 0), s=(8, 0, 0), look=(14, 0, 0), l=(.20, .64, .20), r=(-.20, .66, .20), cr=0, ear=30)), (.176, dict(p=(0, -.115, -.13), pr=(-14, -22, 0), s=(26, 0, 0), look=(22, 0, 0))), (.36, dict(p=(0, -.17, -.12), pr=(8, -26, 0), s=(38, 0, 0), look=(26, 0, 0), l=(.20, .47, .12), r=(-.17, .40, .14), ear=-12)), (.58, dict(p=(0, -.10, -.05), pr=(6, -30, 0), s=(26, 6, 0), look=(8, 0, 0)))], [('l', .03, .15, (.05, -.06, 6), .05), ('r', .06, .20, (-.055, -.19, -40), .06), ('l', .46, .60, (fl[0], fl[2], fl[4]), .03), ('r', .56, .70, (fr[0], fr[2], fr[4]), .03)])
    F['block'] = act(S, .6, [(.13, dict(p=(0, -.10, -.02), pr=(2, -20, 0), s=(22, 6, 0), look=(14, 0, 0), l=(.060, .70, .205), lu=(-.85, .5, .1), el=(.9, -.5, 0), r=(-.10, .68, .17), er=(-.9, -.4, 0), cr=.6, ear=-16)), (.21, dict(p=(0, -.125, -.05), s=(30, 4, 2), l=(.055, .69, .185))), (.38, dict(p=(0, -.09, -.02), s=(22, 6, 0)))])
    F['dodge'] = act(S, .55, [(.06, dict(p=(.02, -.10, 0), s=(24, 6, 6))), (.15, dict(p=(-.12, -.035, -.02), pr=(2, -34, 14), s=(12, 10, 12), look=(4, 4, 10), l=(.22, .60, .12), r=(-.26, .60, .06), ear=20)), (.25, dict(p=(-.15, -.11, -.02), pr=(6, -30, 4), s=(26, 6, 4), look=(6, 2, 2), ear=-8)), (.40, dict(p=(-.06, -.07, -.01), pr=(5, -30, -3), s=(18, 8, -3)))], [('r', .02, .15, (-.20, -.06, -40), .06), ('l', .05, .20, (-.12, .08, 0), .07), ('l', .27, .41, (fl[0], fl[2], fl[4]), .04), ('r', .33, .48, (fr[0], fr[2], fr[4]), .04)])
    F['select'] = act(S, .45, [(.09, dict(p=(0, -.018, .005), s=(6, 10, 0), look=(-6, 6, 6), ear=20)), (.22, dict(p=(0, -.030, .005), s=(9, 10, 0), look=(-3, 8, -4), ear=8, l=(.13, .60, .17), lu=(-.2, .95, .3)))])
    F['roar'] = act(S, 1.5, [(.30, dict(p=(0, -.09, -.04), s=(28, 0, 0), look=(20, 0, 0), l=(.13, .55, .12), r=(-.12, .56, .12), ear=-18)), (.62, dict(p=(0, -.02, .03), pr=(6, -14, 0), s=(4, 0, 0), look=(-12, 0, 0), l=(.26, .86, .06), lu=(-.2, 1, .1), r=(-.27, .80, .06), cr=.05, ear=26, el=(1, -.3, -.3), er=(-1, -.3, -.3))), (.75, dict(look=(-16, 6, 6), l=(.26, .90, .06))), (.90, dict(look=(-14, -7, -6), l=(.26, .85, .06))), (1.05, dict(look=(-14, 5, 5), l=(.26, .89, .06))), (1.25, dict(p=(0, -.045, 0), s=(12, 4, 0), look=(0, 0, 0), ear=4))])
    F['victory'] = act(S, 1.4, [(.16, dict(p=(0, -.12, 0), s=(24, 0, 0), look=(6, 0, 0))), (.36, dict(p=(0, .045, 0), pr=(0, -8, 0), s=(-4, 0, 0), look=(-14, 0, 0), l=(.17, .96, .06), lu=(-.5, .8, .1), el=(1, 0, -.2), r=(-.22, .86, .08), er=(-1, 0, -.2), cr=1, ear=24, fl=(.03, .07, .04, 24, 6), fr=(-.03, .06, -.03, 30, -12))), (.56, dict(p=(0, -.10, 0), s=(12, 0, 0), look=(-4, 0, 0), fl=(.03, 0, .04, 0, 6), fr=(-.03, 0, -.03, 0, -12))), (.80, dict(p=(0, -.03, 0), s=(0, 8, 6), look=(-10, 10, 8), l=(.17, .93, .06))), (1.02, dict(s=(2, -8, -6), look=(-8, -10, -8), l=(.17, .96, .06)))])
    F['interact'] = act(S, .8, [(.18, dict(p=(0, -.08, .02), s=(26, 14, 0), look=(20, 0, 0), r=(-.09, .56, .20), cr=.1)), (.36, dict(p=(0, -.10, .05), s=(34, 26, 0), look=(26, 0, 0), r=(-.02, .50, .270), er=(-1, -.3, 0), cr=.2)), (.46, dict(cr=1)), (.60, dict(p=(0, -.07, .0), s=(20, 8, 0), look=(12, 0, 0), r=(-.12, .54, .14), cr=1))])
    F['heal'] = act(S, .9, [(.16, dict(r=(-.13, .47, .10), cr=1, s=(20, 4, 0), look=(20, -10, 0))), (.38, dict(r=(-.035, .775, .145), er=(-1, -.2, .1), ru=(.4, .8, .2), s=(-2, 2, 0), look=(-26, 0, 0), p=(0, -.03, -.01), ear=14)), (.62, dict(r=(-.035, .79, .140), look=(-30, 0, 4))), (.76, dict(r=(-.14, .58, .13), s=(12, 6, 0), look=(4, 0, 0), ear=-6))])
    down = merged(S, p=(-.02, -.395, -.12), pr=(-80, 24, 0), s=(-4, 14, -10), look=(-66, 52, 8), l=(.30, .58, -.02), lu=(0, .1, 1), el=(.6, -.4, -.6), r=(-.27, .035, -.34), rw=1, er=(-.8, .3, -.5), ru=(-.6, .1, .5), cr=.3, cl=.3, fl=(.055, .01, .07, 42, 30), fr=(-.060, .0, .055, 12, -46), ear=-20, lay=1)
    F['death'] = act(S, 1.2, [(.07, dict(p=(0, -.05, -.05), pr=(-6, -36, -4), s=(-18, -4, -8), look=(-26, -10, -10), l=(.24, .66, .10), r=(-.10, .66, .13), cr=1, ear=30, cl=1)), (.30, dict(p=(.0, -.17, -.05), pr=(8, -26, 0), s=(24, 2, 0), look=(24, 0, 0), r=(-.05, .60, .13), l=(.20, .46, .12), lay=.0, cl=.4, ear=-14, fl=(.03, 0, .075, 20, 6), fr=(-.034, 0, -.065, 20, -36))), (.48, dict(p=(-.01, -.255, -.09), pr=(-24, -4, 4), s=(22, 6, -4), look=(4, 10, 0), l=(.27, .48, .06), lay=.8)), (.66, dict({k: v for k, v in down.items() if k not in ('look', 's')}, look=(-34, 34, 4), s=(14, 10, -8), p=(-.02, -.375, -.12), pr=(-74, 20, 0))), (.78, dict(down, look=(-74, 44, 6), pr=(-84, 24, 0))), (.88, dict(down, look=(-62, 54, 8))), (1.0, dict(down)), (1.2, dict(down))], end=down)
    F['revive'] = act(down, 1.0, [(.22, dict(look=(-20, 20, 0), s=(24, 10, 0), pr=(-66, 12, 0), p=(-.01, -.375, -.11), lay=1)), (.50, dict(p=(0, -.27, -.07), pr=(-8, -12, 0), s=(38, 4, 0), look=(14, 0, 0), l=(.22, .42, .10), r=(-.18, .40, .08), rw=0, er=S['er'], ru=S['ru'], fl=(.03, 0, .075, 10, 6), fr=(-.034, 0, -.065, 26, -36), lay=.6)), (.70, dict(p=(0, -.12, -.02), pr=(6, -26, 0), s=(28, 6, 0), look=(8, 0, 0), lay=0, l=S['l'], r=S['r'], cl=1, fl=S['fl'], fr=S['fr'])), (.82, dict(S, p=(0, -.035, 0), s=(8, 8, 0), look=(-4, 0, 0), ear=16))], end=S)
    return F


def bake(ar, frames, looped, fps, skin=None, lie=False):
    n = len(frames); order = list(range(n - 1)) * 3 + list(range(n)) if looped else [0] * 10 + list(range(n)); x = v = 0.; ears = {}; look = np.array([f['look'][0] + f['p'][1] * 260 for f in frames])
    for c, i in enumerate(order):
        goal = frames[i]['ear'] + np.clip((look[i] - look[order[max(c - 1, 0)]]) * fps * .07, -26, 26)
        for _ in range(3): v += (330 * (goal - x) - 13 * v) / fps / 3; x += v / fps / 3
        ears[i] = x
    if looped: ears[n - 1] = ears[0]
    Q = {b: [] for b in ar.names}; pos = {k: [] for k in ('Pelvis', 'WeaponL', 'Nock', 'Arrow')}; worst = 0
    for i, f in enumerate(frames):
        L, p, miss = ar.solve({**f, 'ear': float(ears[i])}); worst = max(worst, miss)
        for b in ar.names: q = quat(L[b]); Q[b].append(q if not Q[b] or q @ Q[b][-1] >= 0 else -q)
        for k in pos: pos[k].append(p[k])
    pos = {k: np.array(v) for k, v in pos.items()}
    if skin is not None and lie:   # the fallen body rests on the ground
        P, J_, W = skin; bind = np.array([ar.J[b] for b in ar.names])
        for i in range(n):
            G, X = ar.world({b: _mat(Q[b][i]) for b in ar.names}, pos['Pelvis'][i]); R = np.array([G[b] for b in ar.names]); T = np.array([X[b] for b in ar.names]) - np.einsum('nij,nj->ni', R, bind); y = sum(W[:, k] * (np.einsum('nj,nj->n', R[J_[:, k], 1], P) + T[J_[:, k], 1]) for k in range(4)); pos['Pelvis'][i, 1] -= min(0, y.min()) if frames[i]['pr'][0] > -40 else y.min()
    rot_ = {b: np.array(q) for b, q in Q.items() if np.abs(np.array(q) - [0, 0, 0, 1]).max() > 1e-6}; off = {k: ar.J[k] - (ar.J[ar.parent[k]] if ar.parent[k] else 0) for k in pos}; pos = {k: v for k, v in pos.items() if k in ('Pelvis', 'Arrow') or np.abs(v - off[k]).max() > 1e-6}
    return np.arange(n) / fps, rot_, pos, worst
def _mat(q): x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def clips(skin=None, log=lambda *a: print(*a, flush=True)):
    ar = Archer(JOINTS); ar.J = {k: v.astype(float) for k, v in J.items()}; ar.off = {k: ar.J[k] - (ar.J[p] if p else 0) for k, p in ar.parent.items()}; out, made = [], {}
    see = dict(ranged=[(0, 0), (.175, 1), (.62, 0)], melee=[(0, 0), (.155, 1), (.69, 0)])                    # the arrow leaves the quiver, and leaves the bow on the very frame of the release
    def add(name, frames, looped=False, fps=FPS):
        t, r, p, worst = bake(ar, frames, looped, fps, skin, name in ('death', 'revive'))
        if name == 'ranged':                                                                               # the string snaps back within a frame and trembles
            from numpy import interp; n0 = ar.J['Nock'] - ar.J['WeaponL']; f = RB @ V(0, 0, 1); i = np.searchsorted(t, .62); p.setdefault('Nock', np.tile(n0, (len(t), 1)))
            for k in range(i, len(t)): p['Nock'][k] = n0 + f * (.020 * np.exp(-(k - i) * .55) * np.cos((k - i) * 2.6))
        k = see.get(name, [(0, 0)]); ts, vs = [], []
        for (a, on) in k:
            if a: ts += [a - .001]; vs += [vs[-1]]
            ts += [a]; vs += [[1, 1, 1] if on else [.001] * 3]
        ts += [t[-1]]; vs += [vs[-1]]; sc = {'Arrow': (np.array(ts), np.array(vs))}; made[name] = (t, r, p, sc); out.append((name, t, r, p, sc)); log(f'{name:10} {t[-1]:.2f} s  {"contact %.0f%%" % (DUR[name][1] * 100) if name in DUR else "loop"}  miss {worst * 1000:.1f} mm')
    add('idle', loop(3.6, idle), True); add('loot', loop(3.2, loot), True)
    for name, k in dict(walk=(.66, .56, .60, .055, .055, 15, .8), run=(.42, 1.10, .34, .11, .030, 38, 1.25)).items(): fr, fps = gait(name, *k); add(name, fr, True, fps)
    for name, fr in blows().items(): add(name, fr, fps=(len(fr) - 1) / DUR[name][0])
    for name, src in dict(cast='roar', phase='roar', entrance='roar', heavy='melee', critical='melee', potion='heal', door='interact', chest='interact', lever='interact').items():
        t, r, p, sc = made[src]; d, c0, c1 = DUR[name][0], DUR[src][1], DUR[name][1]; re = lambda t: d * np.where(t / DUR[src][0] < c0, t / DUR[src][0] * c1 / c0, c1 + (t / DUR[src][0] - c0) * (1 - c1) / (1 - c0)); out.append((name, re(t), r, p, {k: (re(a), v) for k, (a, v) in sc.items()}))
    log('gaits', GAITS); return out


if __name__ == '__main__': clips()
