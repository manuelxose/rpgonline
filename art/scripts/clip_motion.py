"""From a few authored poses to motion with weight, for the hero clips (hero_moves.py). Pure NumPy: Blender only stores and exports the result.

What the older `sample` did not do, and this does:
  * every channel has keys of its own and one continuous curve through them, so the body never stops at a pose: a channel that a key does
    not name keeps moving;
  * the blow travels through the body: hips first, then chest, then hand, and the weapon last, which arrives exactly at the hit;
  * hands swing in arcs round the shoulder, weapons turn on quaternions and lead with the edge;
  * feet are planted, not placed: a change of plant is a step (heel peels, foot swings, heel strikes, sole rolls down) and a planted foot
    pivots on its ball;
  * the hips never rise past what the legs reach.

A move is a list of keys (seconds, {channel: value}). Channels are those of clip_rig, plus, in capitals, the same in the axes of the
floor instead of those of the chest (the poser thinks of the target, not of the ribs):
  R, L    hands, from the base of the chest      W, E    haft and edge of the right weapon      A, F    axis and face of the left piece
  fr, fl  plants (x, z, yaw[, heel]): heel in degrees off the floor; `step` (seconds) in the same key sets how long the step takes
  rev     1: the left hand takes the haft the other way round, thumb to thumb, as a bar is lifted
  tag     'hold' stops there, 'hit' goes through at full speed
"""
import math
import numpy as np
import clip_rig as R_
from clip_rig import ANKLE, I, OFF, V, euler, rot, turn, two_bone, unit

RATE = 240  # solved in between, then thinned to the clip's frames
PALM = {'R': V(-.029, -.055, .005), 'L': V(.029, -.055, .005)}  # where a fist closes, from the wrist
BALL, HEEL = V(0, -ANKLE, .105), V(0, -ANKLE, -.045)  # what a sole turns on, from the ankle
# seconds each part of the body runs ahead of the hand
LEAD = dict(p=.030, pr=.050, s=.026, look=.035, nod=.02)
VEC = ('r', 'l', 'er', 'el')
SMALL = ('g', 'go', 'k', 'draw', 'wind', 'nod', 'rev')
smooth = lambda u: (lambda c: c * c * (3 - 2 * c))(np.clip(u, 0, 1))
sm5 = lambda u: (lambda c: c ** 3 * (c * (c * 6 - 15) + 10))(np.clip(u, 0, 1))


# ---------------------------------------------------------------- curves
def curve(ts, vs, tags, x, joined):
    """Hermite curve through the keys. `joined`: the components are one vector, so its direction turns evenly; else each one stops at its own extremes."""
    ts, vs = np.array(ts, float), np.array(vs, float); n = len(ts)
    if n == 1: return np.repeat(vs, len(x), 0)
    h = np.diff(ts)[:, None]; d = np.diff(vs, axis=0) / h; m = np.zeros_like(vs)
    for i in range(1, n - 1):
        a, b = d[i - 1], d[i]
        if tags[i] == 'hold': continue
        if joined:
            na, nb = np.linalg.norm(a), np.linalg.norm(b)
            if na < 1e-9 or nb < 1e-9: continue
            c = (a @ b) / (na * nb); way = a / na + b / nb
            if np.linalg.norm(way) < 1e-6: continue
            speed = min(na * 1.3, nb * 2.8) if tags[i] == 'hit' else 2 * na * nb / (na + nb) * math.sqrt(max(0, (1 + c) / 2))
            m[i] = unit(way) * speed
        else:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; same = a * b > 1e-12
            m[i] = np.where(same, (w1 + w2) / (w1 / np.where(same, a, 1) + w2 / np.where(same, b, 1)), 0)
            if tags[i] == 'hit': m[i] = np.where(same, np.sign(a) * np.minimum(abs(a) * 1.25, abs(b) * 2.8), 0)
    i = np.clip(np.searchsorted(ts, x, 'right') - 1, 0, n - 2); u = np.clip((x - ts[i]) / (ts[i + 1] - ts[i]), 0, 1)[:, None]; hh = h[i]
    return (2*u**3 - 3*u**2 + 1) * vs[i] + (u**3 - 2*u**2 + u) * hh * m[i] + (3*u**2 - 2*u**3) * vs[i + 1] + (u**3 - u**2) * hh * m[i + 1]


def soften(y, sigma):
    """Rounds the corners the curves leave in the acceleration; both ends stay where they are."""
    k = int(sigma * RATE * 3)
    if k < 1: return y
    w = np.exp(-.5 * (np.arange(-k, k + 1) / (sigma * RATE)) ** 2); w /= w.sum()
    pad = np.concatenate([2 * y[:1] - y[k:0:-1], y, 2 * y[-1:] - y[-2:-k - 2:-1]]) if len(y) > k + 1 else np.pad(y, ((k, k), (0, 0)), 'edge')
    return np.stack([np.convolve(pad[:, j], w, 'valid') for j in range(y.shape[1])], 1)


def basis(axis, second):
    """Rotation whose Y is `axis` and whose X (right weapon) lies toward `second`."""
    y = unit(np.array(axis, float)); e = np.array(second, float); e = e - y * (e @ y)
    if np.linalg.norm(e) < .08: e = np.cross(V(0, 1, .3), y)
    e = unit(e); return np.stack([e, y, np.cross(e, y)], 1)
def faced(axis, face):
    """Rotation whose Y is `axis` and whose Z (left piece) lies toward `face`."""
    y = unit(np.array(axis, float)); z = np.array(face, float); z = z - y * (z @ y)
    if np.linalg.norm(z) < .08: z = np.cross(V(1, 0, 0), y)
    z = unit(z); return np.stack([np.cross(y, z), y, z], 1)
def unquat(q):
    x, y, z, w = unit(q); return np.array([[1 - 2*(y*y + z*z), 2*(x*y - z*w), 2*(x*z + y*w)], [2*(x*y + z*w), 1 - 2*(x*x + z*z), 2*(y*z - x*w)], [2*(x*z - y*w), 2*(y*z + x*w), 1 - 2*(x*x + y*y)]])


# ---------------------------------------------------------------- feet
def ankle(ball, pitch, yaw):
    """Ankle of a foot whose ball (heel raised) or heel (toes raised) stays where it would be if the sole were flat."""
    G = euler((pitch, yaw, 0)); flat = euler((0, yaw, 0)); on = BALL if pitch >= 0 else HEEL
    return ball + flat @ (on - BALL) - G @ on

def feet(plants, x):
    """plants: [(landing time, x, z, yaw, heel, seconds of the step)] → per instant (x, z, lift, pitch, yaw, toe bend)."""
    out = np.zeros((len(x), 6)); flat = lambda p: V(p[1], ANKLE, p[2]) + euler((0, p[3], 0)) @ BALL
    for n, t in enumerate(x):
        i = max(j for j, p in enumerate(plants) if j == 0 or t >= p[0] - p[5]); b = plants[i]; ball, pitch, yaw = flat(b), b[4], b[3]; lift = 0; bend = 1
        if i and t < b[0] + .07:
            a = plants[i - 1]; go = np.hypot(b[1] - a[1], b[2] - a[2]); u = np.clip((t - b[0] + b[5]) / b[5], 0, 1)
            if go < .025 and abs(b[3] - a[3]) < 60:  # stays down: turns on its ball
                k = smooth(u); pitch = a[4] + (b[4] - a[4]) * k + (6 * math.sin(math.pi * u) if abs(b[3] - a[3]) > 8 else 0); yaw = a[3] + (b[3] - a[3]) * k; ball = flat(a) + (flat(b) - flat(a)) * k
            else:
                peel = smooth(u / .22); k = sm5((u - .08) / .86); yaw = a[3] + (b[3] - a[3]) * smooth((u - .1) / .7); y = math.radians(b[3]); ahead = np.clip(((b[1] - a[1]) * math.sin(y) + (b[2] - a[2]) * math.cos(y)) / go, -1, 1)
                fore, back = (1 + ahead) / 2, (1 - ahead) / 2; pitch = a[4] + (30 * fore + 9 * back - a[4]) * peel; pitch += (-13 * fore + 13 * back - pitch) * smooth((u - .3) / .5)  # forward: off the toes, onto the heel; back: low, onto the ball
                pitch += (b[4] - pitch) * smooth((t - b[0] + .015) / .075) if t > b[0] - .015 else 0
                lift = (.024 + .16 * go * fore + .05 * go * back) * math.sin(math.pi * np.clip((u - .05) / .93, 0, 1)) ** 1.15; bend = 1 - .65 * math.sin(math.pi * u); ball = flat(a) + (flat(b) - flat(a)) * k
                ball[1] += lift
        q = ankle(ball, pitch, yaw); out[n] = (q[0], q[2], q[1] - ANKLE, pitch, yaw, max(pitch, 0) * .92 * bend)
    return out


# ---------------------------------------------------------------- body
def torso(p, pr, s):
    """Base of the chest and its rotation."""
    G = euler(pr); S = euler(np.array(s) * .4); o = OFF['Pelvis'] + p + G @ OFF['Spine'] + G @ S @ OFF['Chest']
    return o, G @ S @ euler(np.array(s) * .6)

def elbow(hand, k):
    """Where an elbow falls by itself for a hand there (chest axes): down and out; out and forward once the hand is over the head."""
    d = hand - (OFF['ClavicleL'] + OFF['ArmL']) * V(k, 1, 1); n = unit(d); up = np.clip(n[1] * 1.2, 0, 1); over = np.clip(-n[0] * k * 1.3, 0, 1); back = np.clip(-n[2], 0, 1)
    return V(k * .62, -.75, -.38) + up * V(k * .5, .85, .30) + over * V(k * .25, .35, -.1) + back * V(k * .3, .45, .1)

LIMB = np.linalg.norm(OFF['ForearmL']) + np.linalg.norm(OFF['HandL'])
LEG = np.linalg.norm(OFF['ShinL']) + np.linalg.norm(OFF['FootL'])
def eased(d, whole, share=.9):
    """A limb that is asked for more than it has straightens little by little, not at once."""
    a = whole * share; b = whole * .992 - a; return d if d < a else a + b * (1 - math.exp(-(d - a) / b))

def arm(sd, T, pole):
    """Shoulder blade, upper arm, forearm and wrist of a hand asked to be at T, everything in the axes of the chest."""
    k = -1 if sd == 'R' else 1; C, U = OFF['Clavicle' + sd], OFF['Arm' + sd]; d = T - C - U; far = np.linalg.norm(d) / LIMB; n = unit(d)
    up = np.clip((n[1] + .1) * 24, 0, 24) * min(1, far * 1.3); fwd = np.clip(n[2] * 15, -9, 15) * min(1, far * 1.2); cl = rot((0, 0, 1), k * up) @ rot((0, 1, 0), -k * fwd); S = C + cl @ U
    over = np.linalg.norm(T - S) - LIMB * .9
    if over > 0: cl = turn(unit(S - C), unit(T - C), min(22, 150 * over)) @ cl; S = C + cl @ U
    to = S + unit(T - S) * eased(np.linalg.norm(T - S), LIMB); A, F, H = two_bone(S, to, OFF['Forearm' + sd], OFF['Hand' + sd], pole, -1)
    return cl, S, A, F, H
def roll(F, sd, ax):
    """How far the forearm has to turn for the fist to close on a haft along `ax`: degrees, how much that matters, and how far the haft leans to the elbow line (1 ahead, -1 back)."""
    f = unit(F @ OFF['Hand' + sd]); z = F @ V(0, 0, 1); z = unit(z - f * (z @ f)); q = ax - f * (ax @ f); return np.degrees(np.arctan2(np.cross(z, q) @ f, z @ q)), min(1, max(0, np.linalg.norm(q) - .08) / .3), ax @ f, f

def solve(P, _=None):
    """clip_rig.solve with shoulder blades, soft reach, fists that close on the haft itself and toes that stay on the floor."""
    L = {}; pel = OFF['Pelvis'] + P['p']; s = np.array(P['s'], float)
    L['Pelvis'] = euler(P['pr']); L['Spine'] = euler(s * .4); L['Chest'] = euler(s * .6); GP = L['Pelvis']; GC = GP @ L['Spine'] @ L['Chest']
    rel = GC.T @ euler((P['look'][0], P['look'][1], P['nod'])); ang = np.degrees(np.arccos(np.clip((np.trace(rel) - 1) / 2, -1, 1))); part = min(1, 78 / max(ang, 1e-6))
    axis = V(rel[2,1] - rel[1,2], rel[0,2] - rel[2,0], rel[1,0] - rel[0,1]); L['Neck'] = rot(axis, ang * part * .45) if np.linalg.norm(axis) > 1e-6 else I
    L['Head'] = rot(axis, ang * part * .55) if np.linalg.norm(axis) > 1e-6 else I
    tips = {}; fist = {}; w = unit(np.array(P['w'], float)); g = P['g']; hand = {'R': np.array(P['r'], float), 'L': np.array(P['l'], float)}; grip = 0
    if g > 0: hand['L'] = hand['L'] * (1 - g) + (hand['R'] + w * P['go']) * g
    for sd, k in (('R', -1), ('L', 1)):
        T = hand[sd]
        for _ in range(7 if sd == 'L' and g > .02 else 1):
            cl, S, A, F, H = arm(sd, T, np.array(P['er' if sd == 'R' else 'el'], float))
            ax = w if sd == 'R' else w * (-1 if P.get('rev', 0) > .5 else 1) if g > .5 else unit(np.array(P['v'], float)); gripped = not (sd == 'L' and P['k'] > .5); *raw, _, f = roll(F, sd, ax); tw = 0
            if gripped: tips['tw' + sd] = raw; tw = np.clip(P['tw' + sd] if 'tw' + sd in P else raw[0] * raw[1], -118, 118)
            F2 = rot(f, tw * .5) @ F; Hd = rot(f, tw) @ F
            if gripped: Hd = turn(unit(Hd @ V(0, 0, 1)), ax, 52) @ Hd
            if 'hd' + sd in P: Hd = P['hd' + sd]
            tips['hd' + sd] = Hd
            if sd == 'R': palm = H + Hd @ PALM['R']
            elif g > .02: goal = (palm + w * P['go']) * g + (np.array(P['l'], float) + Hd @ PALM['L']) * (1 - g); T = T + goal - H - Hd @ PALM['L']
        if gripped: grip = max(grip, np.degrees(np.arccos(np.clip(Hd @ V(0, 0, 1) @ ax, -1, 1))) if sd == 'R' or g > .5 else 0)
        W = basis(w, P['ws']) if sd == 'R' else faced(P['v'], P['vz'])
        L['Clavicle'+sd] = cl; L['Arm'+sd] = cl.T @ A; L['Forearm'+sd] = A.T @ F2; L['Hand'+sd] = F2.T @ Hd; L['Weapon'+sd] = Hd.T @ W
        fist[sd] = (H + Hd @ PALM[sd], W); tips[sd] = np.linalg.norm(H - T) if sd == 'R' or g <= .02 else np.linalg.norm(goal - H - Hd @ PALM['L'])
    for sd, k in (('R', -1), ('L', 1)):
        x, zf, lift, pitch, yaw, *toe = P['f' + sd.lower()]; S = pel + GP @ OFF['Thigh'+sd]; T = V(x, ANKLE + lift, zf)
        A, F, H = two_bone(S, T, OFF['Shin'+sd], OFF['Foot'+sd], V(k * .14 + 1.1 * np.sin(np.radians(yaw)), .1, 1), 1)
        L['Thigh'+sd] = GP.T @ A; L['Shin'+sd] = A.T @ F; L['Foot'+sd] = F.T @ euler((pitch, yaw, 0)); L['Toes'+sd] = rot((1, 0, 0), -(toe[0] if toe else max(pitch, 0) * .92)); tips['f'+sd] = np.linalg.norm(H - T)
    nock = None
    if P['draw'] > .01: H, W = fist['L']; nock = W.T @ (fist['R'][0] - H) * P['draw']
    tips['grip'] = grip; tips['fist'] = fist; tips['chest'] = (torso(P['p'], P['pr'], P['s'])[0], GC)
    return L, pel, nock, tips, GC


SWING = np.arange(-120, 121, 15.)
def paced(y, most):
    """No faster than `most` per frame, running early and late in equal parts."""
    a, b = np.array(y, float), np.array(y, float)
    for i in range(1, len(y)): a[i] = a[i - 1] + np.clip(y[i] - a[i - 1], -most, most)
    for i in range(len(y) - 2, -1, -1): b[i] = b[i + 1] + np.clip(y[i] - b[i + 1], -most, most)
    return (a + b) / 2

def elbows(frames, fps):
    """An elbow goes where it eases the wrist: out and up when the blade points down across the body, in when it points up. Every frame is
    tried with the elbow all round the arm, and the path that strains least is kept."""
    for sd, k, key, own in (('R', -1, 'er', 'r'), ('L', 1, 'el', 'l')):
        cost = []; axes = []
        for P in frames:
            g = sd == 'L' and P['g'] > .5; w = unit(P['w']); T = np.array(P[own], float) if sd == 'R' else np.array(P['l'], float) * (1 - P['g']) + (np.array(P['r'], float) + w * P['go']) * P['g']; ax = w if sd == 'R' else w * (-1 if P.get('rev', 0) > .5 else 1) if g else unit(P['v']); bare = sd == 'L' and P['k'] > .5
            n = unit(T - (OFF['ClavicleL'] + OFF['ArmL']) * V(k, 1, 1)); p0 = np.array(P[key], float); p0 = elbow(T, k) if g else p0; p0 = unit(p0 - n * (p0 @ n) if np.linalg.norm(np.cross(p0, n)) > .05 else p0); row = []; axes.append((n, p0))
            for al in SWING:
                p = rot(n, al) @ p0; cl, S_, A, F, H = arm(sd, T, p); E = S_ + A @ OFF['Forearm' + sd]; a, hw, along, _ = roll(F, sd, ax); bend = np.degrees(np.arcsin(np.clip(along, -1, 1)))
                c = .5 * (al / 60) ** 2 + (max(0, .155 - np.hypot(E[0], E[2] * 1.2)) / .035) ** 2 * (E[1] < .2) + 3 * max(0, E[1] - max(S_[1], H[1]) - .02) / .1
                if not bare: c += (max(0, abs(a) - 70) / 28) ** 2 * hw + (max(0, bend - 48) / 16) ** 2 + (max(0, -bend - 28) / 16) ** 2
                row.append(c)
            cost.append(row)
        cost = np.array(cost); n = len(frames)
        if n > 1: cost[0] += abs(SWING); cost[-1] += abs(SWING)  # in and out as the stance has it
        jump = ((SWING[:, None] - SWING[None]) / 15) ** 2 * .035 * fps / 60; run = cost[0]; came = []
        for i in range(1, n): s = run[:, None] + jump; came.append(s.argmin(0)); run = s.min(0) + cost[i]
        j = int(run.argmin()); pick = [j]
        for c in came[::-1]: j = c[j]; pick.append(j)
        al = SWING[pick[::-1]]; q = round(.12 * fps); g = np.exp(-.5 * (np.arange(-q, q + 1) / (.045 * fps)) ** 2); al = np.convolve(np.pad(paced(al, 700 / fps), q, 'edge'), g / g.sum(), 'valid')
        poles = [rot(n_, x) @ p0 for x, (n_, p0) in zip(al, axes)]
        if n > 1:  # as an angle to one frame carried along the arm, so that no pole of the default elbow makes it jump
            e = poles[0]; at = []; carried = []
            for (n_, _), p in zip(axes, poles):
                e = e - n_ * (e @ n_); e = unit(e) if np.linalg.norm(e) > .05 else p; a = np.degrees(np.arctan2(np.cross(e, p) @ n_, e @ p)); at.append(a if not at else at[-1] + (a - at[-1] + 180) % 360 - 180); carried.append(e)
            at = np.convolve(np.pad(paced(at, 620 / fps), q, 'edge'), g / g.sum(), 'valid'); at[0] = 0; poles = [rot(n_, a) @ e for (n_, _), a, e in zip(axes, at, carried)]
        for P, p in zip(frames, poles): P[key] = p
    return frames

def settle(frames, fps, loop=False, bare=False):
    """How far each forearm is rolled, chosen for the whole clip: with the haft in line with the forearm the roll has no answer of its own, and
    frame by frame it flips. The cheapest way through is kept, then smoothed.
    `bare`: the left hand holds nothing, and turns at its ease."""
    raw = [solve(q)[3] for q in frames]; n = len(frames); turns = V(-360, 0, 360)
    for sd in 'RL':
        a = np.array([r.get('tw' + sd, (0, 0)) for r in raw]); x = a[:, :1] + turns; pain = np.minimum((np.maximum(abs(x) - 105, 0) / 25) ** 2, 1.2 + abs(x) / 900) * (a[:, 1:] + .05); cost = pain[0] + [999, 0, 999]; came = []
        for i in range(1, n):
            step = cost[:, None] + ((x[i][None] - x[i - 1][:, None]) / 40) ** 2 * (.03 + min(a[i, 1], a[i - 1, 1])); came.append(step.argmin(0)); cost = step.min(0) + pain[i]
        j = 1; pick = [1]
        for c in came[::-1]: j = c[j]; pick.append(j)
        t = x[np.arange(n), pick[::-1]]; w = a[:, 1] + .02; wide = .07 if bare and sd == 'L' else .03; k = max(1, round(wide * 2.7 * fps)); g = np.exp(-.5 * (np.arange(-k, k + 1) / (wide * fps)) ** 2); mode = 'wrap' if loop else 'edge'
        pad = lambda y: np.pad(y[:-1] if loop else y, k, mode); num, den = np.convolve(pad(t * w), g, 'valid'), np.convolve(pad(w), g, 'valid'); t = num / den
        if loop: t = np.append(t, t[0])
        else: t = paced(np.clip(t, -118, 118), 1500 / fps); t = np.convolve(np.pad(t, 2, 'edge'), V(1, 2, 3, 2, 1) / 9, 'valid')
        for q, v in zip(frames, t): q['tw' + sd] = float(v)
    raw = [solve(q)[3] for q in frames]
    for sd in 'RL':
        for q, m in zip(frames, eased_turns([r['hd' + sd] for r in raw], (26 if bare and sd == 'L' else 36) / fps, loop)): q['hd' + sd] = m
    return frames

def eased_turns(turns, most, loop=False):
    """A hand never turns more than `most` radians in a frame: it sets off earlier and arrives later instead."""
    Q = np.array([R_.quat(m) for m in turns]); n = len(Q)
    for i in range(1, n): Q[i] *= 1 if Q[i] @ Q[i - 1] >= 0 else -1
    far = lambda a, b: 2 * math.acos(min(1, abs(a @ b)))
    if loop or max(far(a, b) for a, b in zip(Q, Q[1:])) <= most: return turns
    def go(a, b):
        w = far(a, b)
        if w <= most: return b
        c = a @ b; b = b if c >= 0 else -b; h = w / 2; k = most / w; return unit(math.sin(h * (1 - k)) * a + math.sin(h * k) * b)
    A, B = Q.copy(), Q.copy()
    for i in range(1, n): A[i] = go(A[i - 1], Q[i])
    for i in range(n - 2, -1, -1): B[i] = go(B[i + 1], Q[i])
    out = np.array([unit(a + (b if a @ b >= 0 else -b)) for a, b in zip(A, B)])
    for i in range(1, n): out[i] *= 1 if out[i] @ out[i - 1] >= 0 else -1
    busy = np.array([max(far(a, q), far(b, q)) for a, b, q in zip(A, B, Q)]) > 1e-4; g = V(1, 3, 4, 3, 1) / 12; soft = np.stack([np.convolve(np.pad(out[:, c], 2, 'edge'), g, 'valid') for c in range(4)], 1); wide = np.convolve(np.pad(busy.astype(float), 2, 'edge'), np.ones(5), 'valid') > 0
    return [unquat(b if w else a) for a, b, w in zip(out, soft, wide)]


def stand(pose):
    """The pose with its feet as plants too (`FR`, `FL`: x, z, yaw, heel), and the ankles where those plants put them."""
    q = dict(pose)
    for f, F in (('fr', 'FR'), ('fl', 'FL')):
        x, z, _, pitch, yaw = q[f][:5]; q[F] = q.get(F) or (x, z, yaw, pitch); v = q[F]; q[f] = tuple(float(c) for c in feet([(0, *v, .01)], [0])[0][:5])
    return q

def grounded(out, rate, loop=False):
    """Lowers the hips where a leg would not reach its foot, and gives way in time rather than when the leg is already straight."""
    P, R, n = out['p'], out['pr'], len(out['p']); sink = np.zeros(n)
    for i in range(n):
        G = euler(R[i]); top = 9
        for f, sd in (('fr', 'R'), ('fl', 'L')):
            o = G @ OFF['Thigh' + sd]; a = out[f][i]; flat = math.hypot(P[i][0] + o[0] - a[0], P[i][2] + o[2] - a[1]); top = min(top, ANKLE + a[2] + math.sqrt(max(.01, (LEG * .985) ** 2 - flat ** 2)) - o[1] - OFF['Pelvis'][1])
        sink[i] = max(0, P[i][1] - top)
    if sink.max() <= 0: return
    k = max(1, round((.03 if loop else .05) * rate)); y = np.concatenate([sink[:-1]] * 3) if loop else sink; wide = np.array([y[max(0, i - k):i + k + 1].max() for i in range(len(y))]); g = np.exp(-.5 * (np.arange(-2 * k, 2 * k + 1) / (.55 * k)) ** 2)
    y = np.convolve(np.pad(wide, 2 * k, 'edge'), g / g.sum(), 'valid'); P[:, 1] -= np.append(y[n - 1:2 * n - 2], y[n - 1]) if loop else y


def driven(out, base):
    """The back foot takes part: as the hips go to the target its heel leaves the floor and the foot turns on its ball after them."""
    n = len(out['p'])
    for f, k in (('fr', 1), ('fl', -1)):
        a = out[f]; ball = np.array([V(q[0], ANKLE + q[2], q[1]) + euler((q[3], q[4], 0)) @ (BALL if q[3] >= 0 else HEEL) for q in a])
        go = np.linalg.norm(np.diff(ball, axis=0, prepend=ball[:1]), axis=1) * RATE; w = round(.05 * RATE); calm = np.array([1. if go[max(0, i - w):i + w + 1].max() < .05 else 0. for i in range(n)]); g = np.exp(-.5 * (np.arange(-w, w + 1) / (.5 * w)) ** 2); still = np.convolve(np.pad(calm, w, 'edge'), g / g.sum(), 'valid')
        for i in range(n):
            behind = smooth((out['p'][i][2] - a[i][1] - .16) / .14) * still[i]; drive = smooth((out['p'][i][2] - .05) / .17) * behind; turn_ = np.clip((out['pr'][i][1] - base['pr'][1]) * k * .6, 0, 34) * k * behind * smooth(out['p'][i][2] / .08)
            if drive < .01 and abs(turn_) < .3 or a[i][3] < -1: continue
            pitch, yaw = max(a[i][3], 26 * drive), a[i][4] + turn_; q = ankle(ball[i], pitch, yaw); a[i] = (q[0], q[2], q[1] - ANKLE, pitch, yaw, max(a[i][5], pitch * .92))


# ---------------------------------------------------------------- a move
def perform(base, dur, keys, fps, hits=(), home=None, end=None, soft=.010, jolt=0, edge=None, lead=1, calm=True, bare=False, haft=None):
    """Poses of every frame. `home`: when the body is back in the stance (each part a little apart from the others), `jolt`: how hard a blow
    comes back through the arms and the chest, `edge`: (from, to) seconds in which the blade leads with its edge, `haft`: how much of the weapon
    is behind the hand and before it, when it is long enough to run into its owner."""
    x = np.arange(round(dur * RATE) + 1) / RATE; end = end or base; keys = sorted(keys, key=lambda k: k[0])
    win = lambda t: smooth(t / .14) * smooth((dur - t) / .22)
    at = lambda name: [(0, base[name], 'hold')] + [(t, k[name], k.get('tag')) for t, k in keys if name in k]
    back = dict(p=-.05, pr=-.03, s=0, look=-.06, r=.03, l=.05, w=.05, v=.05)
    def close(name, tr):
        last = tr[-1][0]; h = (home or dur) + back.get(name, 0)
        if h > last + .04 and h < dur - .04: tr.append((h, end[name], 'hold'))
        if tr[-1][0] < dur - .01: tr.append((dur, end[name], 'hold'))
        return tr
    out = {}
    for name in ('p', 'pr', 's', 'look') + SMALL:
        tr = close(name, at(name)); t = x + LEAD.get(name, 0) * lead * win(x)
        out[name] = soften(curve([a[0] for a in tr], [np.atleast_1d(np.array(a[1], float)) for a in tr], [a[2] for a in tr], np.clip(t, 0, dur), False), soft * (1.6 if name in ('p', 'pr', 's') else 1))
    if calm: br = np.sin(math.tau * x / 1.9) * win(x); out['s'][:, 0] += .9 * br; out['p'][:, 1] -= .0025 * br
    for h in hits if jolt else ():
        u = np.maximum(x - h, 0); ring = np.exp(-u / .085) * np.sin(u * math.tau / .15) * (x > h) * jolt; out['s'][:, 0] -= 5 * ring; out['s'][:, 1] -= 4 * ring; out['p'][:, 2] -= .012 * ring; out['look'][:, 0] += 3 * ring
    # feet, and hips within their reach
    for f in ('fr', 'fl'):
        pl = [(0, *base[f.upper()], .01)]
        for t, k in keys:
            if f in k: v = k[f]; q = pl[-1]; pl.append((t, v[0], v[1], v[2], v[3] if len(v) > 3 else 0, k.get('step', .15 + .22 * np.hypot(v[0] - q[1], v[1] - q[2]))))
        e = end[f.upper()]; go = np.hypot(pl[-1][1] - e[0], pl[-1][2] - e[1])
        if go + abs(pl[-1][3] - e[2]) * .01 + abs(pl[-1][4] - e[3]) * .01 > .02: pl.append(((home or dur) - .12 * smooth((go - .15) / .15) * (f == 'fl'), *e, .15 + .3 * go))  # out of a lunge the front foot is drawn back under the body, not left behind on a straight leg
        out[f] = feet(pl, x)
    driven(out, base)
    grounded(out, RATE)
    # hands and weapons, brought from the axes of the floor to those of the chest as it stands at that instant
    body = [torso(out['p'][n], out['pr'][n], out['s'][n])[1] for n in range(len(x))]; C = lambda t: body[min(len(x) - 1, round(t * RATE))]
    def hands(edges=None):
        ks = []
        for t, k in keys:
            k = dict(k); G = C(t)
            for cap, low in dict(R='r', L='l', W='w', E='ws', A='v', F='vz').items():
                if cap in k: k[low] = tuple(G.T @ np.array(k[cap], float))
            if edges and t in edges: k['ws'] = edges[t]
            for name, q in (('r', -1), ('l', 1)):  # asked for more than the arm has: as far as it goes that way
                if name in k: at_ = (OFF['ClavicleL'] + OFF['ArmL']) * V(q, 1, 1); d = np.array(k[name], float) - at_; k[name] = tuple(at_ + d * min(1, LIMB * 1.02 / max(np.linalg.norm(d), 1e-6)))
            ks.append((t, k))
        tracks = {}
        for name, k in (('r', -1), ('l', 1)):
            tr = close(name, [(0, base[name], 'hold')] + [(t, q[name], q.get('tag')) for t, q in ks if name in q]); S = (OFF['ClavicleL'] + OFF['ArmL']) * V(k, 1, 1)
            v = np.array([a[1] for a in tr], float) - S; T, G = [a[0] for a in tr], [a[2] for a in tr]; line = curve(T, v, G, x, True); far = curve(T, np.linalg.norm(v, axis=1)[:, None], G, x, False)
            here = np.maximum(np.linalg.norm(line, axis=1)[:, None], 1e-3); tracks[name] = soften(S + line / here * (here + (far - here) * np.clip(here / .12, 0, 1)), soft)  # arcs round the shoulder
        for name, a, b, make in (('w', 'w', 'ws', basis), ('v', 'v', 'vz', faced)):
            cur = {a: base[a], b: base[b]}; tr = [(0, make(base[a], base[b]), 'hold')]
            for t, q in ks:
                if a in q or b in q: cur = {a: q.get(a, cur[a]), b: q.get(b, cur[b])}; tr.append((t, make(cur[a], cur[b]), q.get('tag')))
            h = (home or dur) + back[name]
            if h > tr[-1][0] + .04 and h < dur - .04: tr.append((h, make(end[a], end[b]), 'hold'))
            if tr[-1][0] < dur - .01: tr.append((dur, make(end[a], end[b]), 'hold'))
            qs = [R_.quat(m) for _, m, _ in tr]
            for i in range(1, len(qs)): qs[i] = qs[i] if qs[i] @ qs[i - 1] >= 0 else -qs[i]
            tracks[name + 'q'] = soften(curve([q[0] for q in tr], qs, [q[2] for q in tr], x, True), soft * .8)
        for name, own, k in (('er', 'r', -1), ('el', 'l', 1)):
            tr = [(0, base[name], 'hold')] + [(t, q[name] if name in q else elbow(np.array(q[own]), k), None) for t, q in ks if own in q or name in q]; tr.append((dur, end[name], 'hold')) if tr[-1][0] < dur - .01 else None
            tracks[name] = soften(curve([a[0] for a in tr], [np.array(a[1], float) for a in tr], [a[2] for a in tr], x, True), .02)
        return tracks
    h = hands()
    if edge:  # the way each point of the haft moves decides how the blade is turned
        ts = [t for t, k in keys if edge[0] <= t <= edge[1] and ('W' in k or 'w' in k) and 'E' not in k and 'ws' not in k]; E = {}
        def tip(n): o, G = torso(out['p'][n], out['pr'][n], out['s'][n]); return o + G @ (h['r'][n] + unquat(h['wq'][n])[:, 1] * .5)
        for t in ts:
            n = min(len(x) - 3, max(2, round(t * RATE))); way = C(t).T @ (tip(n + 2) - tip(n - 2)); E[t] = tuple(way)
        h = hands(E)
    n = round(dur * fps); pick = np.round(np.arange(n + 1) * dur / n * RATE).astype(int); frames = []
    for i in pick:
        i = min(i, len(x) - 1); W, B = unquat(h['wq'][i]), unquat(h['vq'][i]); q = {k: out[k][i] for k in ('p', 'pr', 's', 'look', 'fr', 'fl')}; q.update({k: float(out[k][i][0]) for k in SMALL})
        q.update(r=h['r'][i], l=h['l'][i], er=h['er'][i], el=h['el'][i], w=W[:, 1], ws=W[:, 0], v=B[:, 1], vz=B[:, 2]); q['k'] = 1. if q['k'] > .5 else 0.; frames.append(q)
    if haft: clear(frames, fps, *haft)
    return settle(elbows(frames, fps), fps, bare=bare)

TRIM = np.arange(0, .37, .01)
def clear(frames, fps, butt, long, gap=.012):
    """Keeps the haft out of its owner. Behind the hand it is swung aside about the head of the weapon, which goes where it was going; what is
    before the hand gives about the hand. A haft that already lies across is brought forward instead. The side is chosen once for as long as it is needed, and it comes and goes without a jerk."""
    n = len(frames); ts = np.concatenate([np.linspace(-butt, -.08, 12), np.linspace(.1, long, 12)]); rear = ts < 0; S = (OFF['ClavicleL'] + OFF['ArmL']) * V(-1, 1, 1); fade = np.minimum(1, np.minimum(np.arange(n) / .1, np.arange(n)[::-1] / .22) / fps)
    lies = np.array([smooth((abs(unit(np.array(q['w'], float))[0]) - .5) / .3) for q in frames]); near = np.exp(-.5 * (np.arange(-6, 7) / (.045 * fps)) ** 2); lies = np.convolve(np.pad(lies, 6, 'edge'), near / near.sum(), 'valid')  # a haft that whips round does not whip its hand from one side to the front
    def ways(f):  # to either side, or forward the more the haft lies across
        return np.array([unit(V(k, 0, 0) * (1 - f) + V(0, 0, 1) * f) for k in (-1, 1)])
    solids = []
    for q in frames:
        L, pel, _, tips, G = solve(q); o = tips['chest'][0]; inn = lambda p: G.T @ (p - o); GP = L['Pelvis']; hc = OFF['Neck'] + L['Neck'] @ OFF['Head'] + L['Neck'] @ L['Head'] @ V(0, .08, .01); row = [(V(0, -.02, 0), V(0, .17, 0), .14), (inn(pel), V(0, 0, 0), .135), (hc, hc + V(0, .01, 0), .1)]
        for sd in 'RL':
            hip = pel + GP @ OFF['Thigh' + sd]; kn = hip + GP @ L['Thigh' + sd] @ OFF['Shin' + sd]; an = kn + GP @ L['Thigh' + sd] @ L['Shin' + sd] @ OFF['Foot' + sd]; row += [(inn(hip), inn(kn), .068), (inn(kn), inn(an), .05)]
        solids.append(row)
    spare = [9.] * len(solids[0])  # what the stance itself carries that close is left as it is
    for q, row in ((frames[0], solids[0]), (frames[-1], solids[-1])):
        P = np.array(q['r'], float) + ts[:, None] * unit(np.array(q['w'], float))
        for k, (a, b, _) in enumerate(row): d = b - a; u = np.clip((P - a) @ d / (d @ d), 0, 1); spare[k] = min(spare[k], np.linalg.norm(P - a - u[:, None] * d, axis=1).min() - gap - .002)
    solids = [[(a, b, min(thick, max(.02, spare[k]))) for k, (a, b, thick) in enumerate(row)] for row in solids]
    for _ in range(3):
        need = np.zeros((2, 2, n))  # behind or before the hand, side, frame
        for i, q in enumerate(frames):
            r, w = np.array(q['r'], float), unit(np.array(q['w'], float)); P = r + ts[:, None] * w; D = ways(lies[i])
            for a, b, thick in solids[i]:
                d = b - a; u = np.clip((P - a) @ d / (d @ d), 0, 1); off = P - a - u[:, None] * d; hit = np.linalg.norm(off, axis=1) < thick
                if not hit.any(): continue
                go = P[hit][:, None, None] + TRIM[:, None] * D[:, None]; v = np.clip((go - a) @ d / (d @ d), 0, 1); out = np.linalg.norm(go - a - v[..., None] * d, axis=-1) >= thick + gap
                much = np.where(out.any(-1), TRIM[out.argmax(-1)], .37) / np.where(rear[hit], (long - ts[hit]) / (long + butt), ts[hit] / long)[:, None]
                for part, of in ((0, rear[hit]), (1, ~rear[hit])):
                    if of.any(): need[part, :, i] = np.maximum(need[part, :, i], much[of].max(0))
        if need.max() == 0: break
        for part in (0, 1):
            on = np.flatnonzero(need[part].max(0) > 0)
            if not len(on): continue
            spans = np.split(on, np.flatnonzero(np.diff(on) > .15 * fps) + 1); push = np.zeros((2, n))  # to either side: where one push gives way to the other they cancel, they do not swap
            for sp in spans:
                k = int(need[part, 1, sp].sum() < need[part, 0, sp].sum()); wide = max(2, round(.085 * fps)); y = np.zeros(n); y[sp] = need[part, k, sp]; y = np.array([y[max(0, i - wide):i + wide + 1].max() for i in range(n)])
                g = np.exp(-.5 * (np.arange(-wide, wide + 1) / (.5 * wide)) ** 2); y = np.convolve(np.pad(y, wide, 'edge'), g / g.sum(), 'valid'); push[k] = np.maximum(push[k], y)
            for q, m, f in zip(frames, (np.minimum(push, .34) * fade).T, lies):
                r, w = np.array(q['r'], float), unit(np.array(q['w'], float)); end = r + w * long; D = m @ ways(f)
                if part: q['w'] = unit(end + D - r)
                else: q['r'] = r + D * long / (long + butt); d = q['r'] - S; q['r'] = S + d * min(1, max(LIMB, np.linalg.norm(r - S)) / np.linalg.norm(d)); q['w'] = unit(end - q['r'])  # no farther than the arm goes
    return frames


# ---------------------------------------------------------------- what a reviewer would measure
def apart(p, q, a, b):
    """Least distance between two segments."""
    best = 9.
    for u in np.linspace(0, 1, 7):
        x = p + (q - p) * u; ab = b - a; best = min(best, np.linalg.norm(x - a - ab * np.clip((x - a) @ ab / max(ab @ ab, 1e-9), 0, 1)))
    return best

def report(frames, fps, hits, long, short=.1, shield=False, held='R', butt=0):
    """Reach, contact and what the weapon goes through: a clip is not done while one of these is wrong."""
    sol = [solve(q) for q in frames]; tip = []; near = dict(head=9., trunk=9., legs=9., shield=9., floor=9.); when = {}
    for n, (L, pel, nock, tips, GC) in enumerate(sol):
        H, W = tips['fist'][held]; o, G = tips['chest']; pos = lambda v: o + G @ v; t = pos(H) + G @ W[:, 1] * long; tip.append(t); a = pos(H) + G @ W[:, 1] * short; neck = pos(OFF['Neck']); gn = G @ L['Neck']; head = neck + gn @ OFF['Head'] + gn @ L['Head'] @ V(0, .1, .01)
        end = pos(H) - G @ W[:, 1] * max(short, butt)
        d = dict(head=np.linalg.norm(a + (t - a) * np.clip((head - a) @ (t - a) / ((t - a) @ (t - a)), 0, 1) - head) - .105, trunk=min(apart(a, t, pel, neck - V(0, .05, 0)), apart(pos(H) - G @ W[:, 1] * short, end, pel, neck - V(0, .05, 0)) if butt else 9) - .125, floor=min(t[1], end[1]))
        for sd in 'LR':
            hip = pel + L['Pelvis'] @ OFF['Thigh' + sd]; kn = hip + L['Pelvis'] @ L['Thigh' + sd] @ OFF['Shin' + sd]; an = kn + L['Pelvis'] @ L['Thigh' + sd] @ L['Shin' + sd] @ OFF['Foot' + sd]; d['legs'] = min(d.get('legs', 9), apart(a, t, hip, kn) - .075, apart(a, t, kn, an) - .06)
        if shield:
            H2, W2 = tips['fist']['L']; c = pos(H2); Y, Z = G @ W2[:, 1], G @ W2[:, 2]; d['shield'] = min((abs((a + (t - a) * u - c) @ Z - .02) if abs((a + (t - a) * u - c) @ Y + .05) < .3 and np.linalg.norm(np.cross(Y, Z) @ (a + (t - a) * u - c)) < .2 else 9) for u in np.linspace(0, 1, 9))
        for k, v in d.items():
            if v < near[k]: near[k], when[k] = v, n / fps
    tip = np.array(tip); sp = np.linalg.norm(np.diff(tip, axis=0), axis=1) * fps; miss = {k: max(s[3][k] for s in sol) for k in ('R', 'L', 'fR', 'fL')}
    row = [f"{k} {near[k]:.2f}@{when[k]:.2f}" for k in near if k in when and near[k] < dict(floor=.03).get(k, .02)]
    if any(v > .025 for v in miss.values()): row.append('miss ' + ' '.join(f'{k}={v:.2f}' for k, v in miss.items() if v > .025))
    for sd in 'RL':  # a wrist or an elbow that snaps
        G = [s[4] @ s[0]['Clavicle' + sd] @ s[0]['Arm' + sd] @ s[0]['Forearm' + sd] for s in sol]; H = [a @ s[0]['Hand' + sd] for a, s in zip(G, sol)]; palm = np.array([s[3]['chest'][0] + s[4] @ s[3]['fist'][sd][0] for s in sol])
        for what, seq in (('forearm', G), ('hand', H)):
            w = np.array([np.arccos(np.clip((np.trace(a.T @ b) - 1) / 2, -1, 1)) for a, b in zip(seq, seq[1:])]) * fps
            if w.max() > 42: row.append(f'{what}{sd} {w.max():.0f} rad/s@{int(w.argmax()) / fps:.2f}')
    g = [s[3]['grip'] for s in sol]
    if max(g) > 38: row.append(f'grip {max(g):.0f}@{int(np.argmax(g)) / fps:.2f}')
    at = [(round(h * fps), h) for h in hits]
    return dict(tip=[tuple(float(round(x, 2)) for x in tip[i]) for i, _ in at], speed=[round(float(sp[max(0, min(len(sp) - 1, i - 1))]), 1) for i, _ in at], peak=round(float(sp.max()), 1), bad=row)
