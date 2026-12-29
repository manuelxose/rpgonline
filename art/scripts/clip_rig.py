"""Pose language for the shared hero clips (hero_clips.py): hands, weapons and feet are placed, the joints are solved.

glTF axes: +Y up, +Z forward, +X the figure's left. Every rest rotation of the hero rig is the identity, so one set of
local rotations plays on all sixteen heroes. Lengths are metres of the reference rig (Kael).
A pose is a dict; `r`, `l`, `w`, `v` are given in the frame of the chest, as if the torso stood upright:
  p, pr   pelvis offset and euler (pitch, yaw, roll in degrees)      s     torso euler, shared by Spine and Chest
  look    head pitch and yaw against the root                        nod   head roll
  r, l    hand positions                                             er,el elbow poles
  w, ws   right weapon: haft direction and edge (+X of the piece)    v, vz left piece: axis (+Y) and face (+Z)
  g, go   0..1 left hand on the right weapon's haft, at go metres    k     1: the left piece is a shield strapped on the arm
  fr, fl  feet: x, z, lift, pitch, yaw                               draw  0..1 bowstring and arrow follow the right hand
"""
import numpy as np

PARENT = dict(Pelvis=None, Skirt='Pelvis', Spine='Pelvis', Chest='Spine', Cape='Chest', Hem='Cape', Neck='Chest', Head='Neck', Hair='Head', Locks='Hair')
for s in 'LR':
    PARENT.update({'Clavicle'+s: 'Chest', 'Arm'+s: 'Clavicle'+s, 'Forearm'+s: 'Arm'+s, 'Hand'+s: 'Forearm'+s, 'Weapon'+s: 'Hand'+s,
                   'Thigh'+s: 'Pelvis', 'Shin'+s: 'Thigh'+s, 'Foot'+s: 'Shin'+s, 'Toes'+s: 'Foot'+s})
OFF = dict(Pelvis=(0, .651, 0), Spine=(0, .072, 0), Chest=(0, .147, 0), Neck=(0, .299, 0), Head=(0, .06, .01),
           ClavicleL=(.067, .139, 0), ArmL=(.086, .08, 0), ForearmL=(.073, -.19, -.02), HandL=(.058, -.11, .01),
           ClavicleR=(-.067, .139, 0), ArmR=(-.086, .08, 0), ForearmR=(-.073, -.19, -.02), HandR=(-.058, -.11, .01),
           ThighL=(.1, -.001, 0), ShinL=(.04, -.291, .088), FootL=(.018, -.218, -.02), ThighR=(-.1, -.001, 0), ShinR=(-.036, -.291, -.024), FootR=(-.026, -.218, -.044))
OFF = {k: np.array(v, float) for k, v in OFF.items()}
I = np.eye(3)
ANKLE = .141
V = lambda *a: np.array(a, float)
unit = lambda v: v / max(np.linalg.norm(v), 1e-9)


def rot(axis, deg):
    a = np.radians(deg); x, y, z = unit(np.array(axis, float)); c, s = np.cos(a), np.sin(a); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return I + s * K + (1 - c) * K @ K
def euler(e): return rot((0, 1, 0), e[1]) @ rot((1, 0, 0), e[0]) @ rot((0, 0, 1), e[2])
def frame(a, h):  # columns: a, h made square to a, their cross
    a = unit(a); h = unit(h - a * (h @ a)); return np.stack([a, h, np.cross(a, h)], 1)
def turn(a, b, limit=180):
    ax = np.cross(a, b); n = np.linalg.norm(ax)
    if n < 1e-6: return I
    return rot(ax, min(np.degrees(np.arctan2(n, a @ b)), limit))
def quat(m):
    t = np.trace(m)
    if t > 0:
        s = np.sqrt(t + 1) * 2; return np.array([(m[2,1]-m[1,2])/s, (m[0,2]-m[2,0])/s, (m[1,0]-m[0,1])/s, s/4])
    i = int(np.argmax(np.diag(m))); j, k = (i+1) % 3, (i+2) % 3
    s = np.sqrt(max(1 + m[i,i] - m[j,j] - m[k,k], 1e-9)) * 2; q = np.zeros(4)
    q[i] = s/4; q[j] = (m[j,i]+m[i,j])/s; q[k] = (m[k,i]+m[i,k])/s; q[3] = (m[k,j]-m[j,k])/s
    return q


def two_bone(S, T, u0, f0, pole, flex):
    """Global rotations of both bones; `flex` is the side the joint folds to about +X at rest (-1 elbow, +1 knee)."""
    a, b = np.linalg.norm(u0), np.linalg.norm(f0)
    d = T - S; L = np.clip(np.linalg.norm(d), abs(a - b) + .01, (a + b) * .995); n = unit(d)
    x = (a*a - b*b + L*L) / (2*L); y = np.sqrt(max(a*a - x*x, 0))
    side = unit(pole - n * (pole @ n)); E = S + n*x + side*y; H = S + n*L
    u, f = E - S, H - E
    h = flex * np.cross(u, f)
    X = V(1, 0, 0)
    return frame(u, h) @ frame(u0, X).T, frame(f, h) @ frame(f0, X).T, H


GRIP = False  # the bestiary sets it: Kael's own clips keep the solution they were approved with
def solve(P, ref):
    """Pose → {bone: local matrix}, pelvis position, extras."""
    L = {}
    L['Pelvis'] = euler(P['pr']); pel = OFF['Pelvis'] + P['p']
    s = np.array(P['s'], float)
    L['Spine'] = euler(s * .4); L['Chest'] = euler(s * .6)
    GP = L['Pelvis']; GC = GP @ L['Spine'] @ L['Chest']
    want = euler((P['look'][0], P['look'][1], P['nod'])); rel = GC.T @ want
    ang = np.degrees(np.arccos(np.clip((np.trace(rel) - 1) / 2, -1, 1))); part = min(1, 70 / max(ang, 1e-6))
    axis = V(rel[2,1]-rel[1,2], rel[0,2]-rel[2,0], rel[1,0]-rel[0,1])
    half = rot(axis, ang * part / 2) if np.linalg.norm(axis) > 1e-6 else I
    L['Neck'] = L['Head'] = half
    tips = {}
    hand = {'R': np.array(P['r'], float), 'L': np.array(P['l'], float)}
    w = unit(np.array(P['w'], float))
    if P['g'] > 0: hand['L'] = hand['L'] * (1 - P['g']) + (hand['R'] + w * P['go']) * P['g']
    fist = {}
    for sd, k in (('R', -1), ('L', 1)):
        T = hand[sd]
        for turn_ in range(6 if GRIP and sd == 'L' and P['g'] > .5 else 1):  # the second fist is brought onto the haft itself, not beside it
            C = OFF['Clavicle' + sd]; S = C + OFF['Arm' + sd]; reach = np.linalg.norm(OFF['Forearm'+sd]) + np.linalg.norm(OFF['Hand'+sd])
            cl = I
            if np.linalg.norm(T - S) > reach * .92: cl = turn(unit(S - C), unit(T - C), min(26, 160 * (np.linalg.norm(T - S) - reach * .92)))
            S = C + cl @ OFF['Arm' + sd]
            pole = np.array(P['er' if sd == 'R' else 'el'], float)
            A, F, H = two_bone(S, T, OFF['Forearm'+sd], OFF['Hand'+sd], pole, -1)
            ax = w if sd == 'R' else unit(np.array(P['v'], float))
            gripped = 0 if sd == 'L' and P['k'] > .5 else 1
            if sd == 'L' and P['g'] > .5: ax = w
            f = unit(F @ OFF['Hand'+sd]); z = F @ V(0, 0, 1); z = unit(z - f * (z @ f)); q = ax - f * (ax @ f)
            tw = 0
            if gripped and np.linalg.norm(q) > .15: q = unit(q); tw = np.degrees(np.arctan2(np.cross(z, q) @ f, z @ q)); tw = np.clip(tw, -95, 95)
            F2 = rot(f, tw * .45) @ F; Hd = rot(f, tw) @ F
            if gripped: Hd = turn(unit(Hd @ V(0, 0, 1)), ax, 38) @ Hd
            if sd == 'R': palm = H + Hd @ OFF.get('WeaponR', V(0, 0, 0))
            elif GRIP and P['g'] > .5: T = T + (palm + w * P['go'] - H - Hd @ OFF['WeaponL']) * P['g']
        if sd == 'R':
            e = np.array(P['ws'], float); e = e - ax * (e @ ax); e = unit(e) if np.linalg.norm(e) > .1 else unit(np.cross(V(0, 1, .3), ax)); W = np.stack([e, ax, np.cross(e, ax)], 1)
        else:
            y = unit(np.array(P['v'], float)); zf = np.array(P['vz'], float); zf = zf - y * (zf @ y); zf = unit(zf) if np.linalg.norm(zf) > .1 else unit(np.cross(V(1, 0, 0), y)); W = np.stack([np.cross(y, zf), y, zf], 1)
        L['Clavicle'+sd] = cl; L['Arm'+sd] = cl.T @ A; L['Forearm'+sd] = A.T @ F2; L['Hand'+sd] = F2.T @ Hd; L['Weapon'+sd] = Hd.T @ W
        fist[sd] = (H, W); tips[sd] = np.linalg.norm(H - T)
    for sd, k in (('R', -1), ('L', 1)):
        x, zf, lift, pitch, yaw = P['f' + sd.lower()]
        S = pel + GP @ OFF['Thigh'+sd]; T = V(x, ANKLE + lift, zf)
        pole = V(k * .12 + np.sin(np.radians(yaw)), .1, 1)
        A, F, H = two_bone(S, T, OFF['Shin'+sd], OFF['Foot'+sd], pole, 1)
        G = euler((pitch, yaw, 0))
        L['Thigh'+sd] = GP.T @ A; L['Shin'+sd] = A.T @ F; L['Foot'+sd] = F.T @ G; L['Toes'+sd] = rot((1, 0, 0), -min(pitch, 0) * 0 - max(pitch, 0) * .6)
        tips['f'+sd] = np.linalg.norm(H - T)
    nock = None
    if P['draw'] > .01:
        H, W = fist['L']; nock = W.T @ (fist['R'][0] - H) * P['draw']
    return L, pel, nock, tips, GC


def blend(a, b, t):
    return {k: (np.array(a[k], float) * (1 - t) + np.array(b[k], float) * t) for k in a}
EASE = dict(io=lambda t: t*t*(3-2*t), acc=lambda t: t**2.2, dec=lambda t: 1-(1-t)**2.4, lin=lambda t: t)


def sample(keys, dur, fps):
    """keys: [(fraction, pose, ease into it)], hands trailing the hips by a frame or so."""
    out = []; n = max(2, round(dur * fps))
    def at(f):
        for (t0, a, _), (t1, b, e) in zip(keys, keys[1:]):
            if f <= t1 + 1e-9: return blend(a, b, EASE[e](np.clip((f - t0) / (t1 - t0), 0, 1)))
        return blend(keys[-1][1], keys[-1][1], 0)
    lead = .028 / dur
    for i in range(n + 1):
        f = i / n; q = at(f); early = at(min(1, f + lead)) if 0 < i < n else q
        for k in ('p', 'pr', 's'): q[k] = early[k]
        out.append(q)
    return out


def bake(frames, loop, fps, robe=1.0, solve=solve):
    """Solve every frame, then let cape, hem and hair trail behind the chest on damped springs."""
    solved = [solve(P, None) for P in frames]; n = len(frames)
    chest = [s[4] for s in solved]; pos = [s[1] for s in solved]
    order = list(range(n - 1)) * 3 + list(range(n)) if loop else [0] * round(fps / 3) + list(range(n))
    st = {k: np.zeros(3) for k in ('Cape', 'Hem', 'Hair', 'Skirt')}; ve = {k: np.zeros(3) for k in st}; tail = {}
    prev = chest[order[0]]; pp = pos[order[0]]; dt = 1 / fps
    for c, i in enumerate(order):
        G = chest[i]; d = prev.T @ G; om = V(d[2,1]-d[1,2], d[0,2]-d[2,0], d[1,0]-d[0,1]) / 2 / dt; vel = (pos[i] - pp) / dt; prev, pp = G, pos[i]
        if loop and i == 0 and c: om = om
        up = np.degrees(np.arctan2(G[2,1], G[1,1])); roll = np.degrees(np.arcsin(np.clip(G[0,1], -1, 1)))
        wind = frames[i].get('wind', 0)
        goal = {'Cape': V(-min(up, 0) * .8 - max(up, 0) * .35 + wind, 0, roll * .6) - np.degrees(om) * V(.05, .09, .05) + V(vel[2] * 9, 0, vel[0] * 9)}
        goal['Cape'][0] = max(goal['Cape'][0], -4)
        goal['Hem'] = goal['Cape'] * .5 - ve['Cape'] * .03
        goal['Hair'] = V(6 * min(1, wind / 12), 0, 0) - np.degrees(om) * V(.05, .06, .04)
        goal['Skirt'] = goal['Cape'] * .15
        for k, (wn, z) in dict(Cape=(10, .55), Hem=(8, .45), Hair=(13, .4), Skirt=(12, .7)).items():
            g = np.clip(goal[k], -26, 26)
            for _ in range(2): ve[k] += (wn*wn * (g - st[k]) - 2*z*wn * ve[k]) * dt/2; st[k] = st[k] + ve[k] * dt/2
        if c >= len(order) - n: tail[i] = {k: v.copy() for k, v in st.items()}
    if loop: tail[n - 1] = tail[0]
    out = []
    for i, (L, pel, nock, tips, _) in enumerate(solved):
        for k in ('Cape', 'Hem', 'Hair', 'Skirt'): L[k] = euler(tail[i][k])
        out.append((L, pel, nock, tips))
    return out
