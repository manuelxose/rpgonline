"""Pose language for the people of Saradyn: hands, feet and gaze are placed, the joints are solved. Only numpy, so it runs anywhere.

Metres of the MPFB body, Blender axes: the figure looks down -Y, +X is its left, +Z up. A pose is a dict over BASE:
  pelvis        offset of the hips                     hips, spine, look   (forward, left turn, left lean[, own turn]) in degrees; look is the head against the world
  rh, lh        (frame, x, y, z) of the wrist          re, le   where the elbow points     rp, lp   ((fingers), (palm)) directions in the same frame, or None
  rf, lf        (x, y, z) of the ankle                 rk, lk   where the knee points      rt, lt   (pitch, yaw, roll) of the foot, bend of the toes
  rs, ls        shoulder: up, forward (degrees)        rc, lc   fingers: curl of the three joints, thumb, spread
Frames: W the world, C the chest, P the hips, H the head, R and L the knees (each turns with its bone).
"""
import numpy as np

SPINE = ('Waist', 'Spine', 'Chest')
PARENT = {'Pelvis': None, 'Waist': 'Pelvis', 'Spine': 'Waist', 'Chest': 'Spine', 'Neck': 'Chest', 'Head': 'Neck'}
MPFB = {'pelvis': 'Pelvis', 'spine_01': 'Waist', 'spine_02': 'Spine', 'spine_03': 'Chest', 'neck_01': 'Neck', 'head': 'Head'}
FINGERS = ('index', 'middle', 'ring', 'pinky', 'thumb')
for s, S in (('l', 'L'), ('r', 'R')):
    PARENT.update({'Clavicle' + S: 'Chest', 'Arm' + S: 'Clavicle' + S, 'Forearm' + S: 'Arm' + S, 'Hand' + S: 'Forearm' + S, 'Thigh' + S: 'Pelvis', 'Shin' + S: 'Thigh' + S, 'Foot' + S: 'Shin' + S, 'Toes' + S: 'Foot' + S})
    MPFB.update({f'clavicle_{s}': 'Clavicle' + S, f'upperarm_{s}': 'Arm' + S, f'lowerarm_{s}': 'Forearm' + S, f'hand_{s}': 'Hand' + S, f'thigh_{s}': 'Thigh' + S, f'calf_{s}': 'Shin' + S, f'foot_{s}': 'Foot' + S, f'ball_{s}': 'Toes' + S})
    for f in FINGERS:
        for n in (1, 2, 3): b = f'{f}_0{n}_{s}'; MPFB[b] = b; PARENT[b] = 'Hand' + S if n == 1 else f'{f}_0{n - 1}_{s}'
SIDES = (('R', -1), ('L', 1))
V = lambda *a: np.array(a, float)
unit = lambda v: np.asarray(v, float) / max(np.linalg.norm(v), 1e-9)
RELAXED, GRIP, FIST, FLAT, CLAW = (14, 24, 16, 8, 2), (52, 74, 42, 34, 0), (72, 88, 52, 40, 0), (4, 6, 4, 0, 4), (24, 40, 26, 18, 5)

BASE = dict(pelvis=(0, 0, 0), hips=(0, 0, 0), spine=(0, 0, 0), look=(0, 0, 0), rh=('C', -.27, -.05, -.42), lh=('C', .27, -.05, -.42), re=(-.5, 1, -.2), le=(.5, 1, -.2), rp=None, lp=None,
            rf=(-.1, 0, 0), lf=(.1, 0, 0), rk=(-.12, -1, 0), lk=(.12, -1, 0), rt=(0, -8, 0, 0), lt=(0, 8, 0, 0), rs=(0, 0), ls=(0, 0), rc=RELAXED, lc=RELAXED)


def rot(axis, deg):
    a = np.radians(deg); x, y, z = unit(axis); c, s = np.cos(a), np.sin(a); K = V([0, -z, y], [z, 0, -x], [-y, x, 0]); return np.eye(3) + s * K + (1 - c) * K @ K
def E(e): R = rot((0, 0, 1), e[1]) @ rot((1, 0, 0), e[0]) @ rot((0, 1, 0), e[2]); return R @ rot((0, 0, 1), e[3]) if len(e) > 3 else R  # e[3]: a turn about the part's own height, for those who lie down
def _mix(a, b, t): n = max(len(a), len(b)); a, b = (np.array([*v, *[0.] * (n - len(v))], float) for v in (a, b)); return a * (1 - t) + b * t
def frame(a, b): a = unit(a); b = unit(np.asarray(b, float) - a * (a @ b)); return np.stack([a, b, np.cross(a, b)], 1)
def log(R):
    c = np.clip((np.trace(R) - 1) / 2, -1, 1); a = np.arccos(c); w = V(R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1])
    return w * 0 if a < 1e-6 else unit(w) * np.degrees(a) if np.linalg.norm(w) > 1e-6 else V(np.degrees(a), 0, 0)
def part(R, k, limit=360): w = log(R); n = np.linalg.norm(w); return np.eye(3) if n < 1e-6 else rot(w, min(n, limit) * k)


class Rig:
    """Rest joints. `R[b]` below is how far a bone has turned from this rest, in world axes."""
    def __init__(self, joints, waist=True, fingers=True):
        J = joints; self.at = {h: V(*J[m]) for m, h in MPFB.items() if m in J and (waist or h != 'Waist') and (fingers or '_0' not in h)}; self.parent = {b: PARENT[b] for b in self.at}
        if not waist: self.parent['Spine'] = 'Pelvis'
        self.order = []
        def go(b):
            self.order.append(b); [go(c) for c, p in self.parent.items() if p == b]
        go('Pelvis'); self.spine = [b for b in SPINE if b in self.at]; self.floor = J.get('floor', 0.); self.hand = {}
        for s, S in (('r', 'R'), ('l', 'L')):
            f = unit(V(*J[f'middle_01_{s}']) - V(*J[f'hand_{s}'])); r = V(*J[f'index_01_{s}']) - V(*J[f'pinky_01_{s}']); r = unit(r - f * (r @ f)); self.hand[S] = (f, np.cross(f, r) * (1 if S == 'L' else -1), r)
        self.ankle = {S: self.at['Foot' + S][2] - self.floor for S in 'RL'}

    def limb(self, a, b, c, S, T, pole, rest_pole):
        u0, f0 = self.at[b] - self.at[a], self.at[c] - self.at[b]; la, lb = np.linalg.norm(u0), np.linalg.norm(f0); d = T - S; L = np.clip(np.linalg.norm(d), abs(la - lb) + .01, (la + lb) * .998); n = unit(d)
        x = (la * la - lb * lb + L * L) / (2 * L); y = np.sqrt(max(la * la - x * x, 0)); side = unit(np.asarray(pole, float) - n * (n @ pole)); E_ = S + n * x + side * y; H = S + n * L
        side0 = V(*rest_pole); return frame(E_ - S, side) @ frame(u0, side0).T, frame(H - E_, side) @ frame(f0, side0).T, E_, H

    def solve(self, A, B=None, t=0.):
        """→ (R, positions). With B, the pose a share `t` of the way from A to B: the places are blended, not the angles."""
        B = B or A; mix = lambda k: _mix(A[k], B[k], t); R, P = {}, {}
        R['Pelvis'] = E(mix('hips')); P['Pelvis'] = self.at['Pelvis'] + mix('pelvis')
        def hang(b): p = self.parent[b]; P[b] = P[p] + R[p] @ (self.at[b] - self.at[p])
        s = mix('spine') / len(self.spine)
        for b in self.spine: hang(b); R[b] = R[self.parent[b]] @ E(s)
        want = E(mix('look')); hang('Neck'); R['Neck'] = part(want @ R['Chest'].T, .5, 80) @ R['Chest']; hang('Head'); R['Head'] = part(want @ R['Neck'].T, 1., 50) @ R['Neck']
        for S, k in SIDES:
            q = S.lower(); hang('Thigh' + S); f = mix(q + 'f'); T = V(f[0], f[1], f[2] + self.floor + self.ankle[S]); a, b, _, H = self.limb('Thigh' + S, 'Shin' + S, 'Foot' + S, P['Thigh' + S], T, mix(q + 'k'), (0, -1, 0)); R['Thigh' + S], R['Shin' + S] = a, b
            hang('Shin' + S); hang('Foot' + S); foot = mix(q + 't'); R['Foot' + S] = E(foot[:3]); hang('Toes' + S); R['Toes' + S] = R['Foot' + S] @ rot((1, 0, 0), -foot[3])
        def place(key, X):
            f, *p = X[key]; p = V(*p)
            if f == 'W': return p + V(0, 0, self.floor), np.eye(3)
            b = {'C': 'Chest', 'P': 'Pelvis', 'H': 'Head', 'R': 'ShinR', 'L': 'ShinL'}[f]; r = {'R': 'ThighR', 'L': 'ThighL'}.get(f, b); return P[b] + R[r] @ p, R[r]
        for S, k in SIDES:
            q = S.lower(); up, fwd = mix(q + 's'); (Ta, Fa), (Tb, Fb) = place(q + 'h', A), place(q + 'h', B); T = Ta * (1 - t) + Tb * t
            hang('Clavicle' + S); C = R['Chest']; cl = rot(C @ V(0, 1, 0), -up * k) @ rot(C @ V(0, 0, 1), -fwd * k); R['Clavicle' + S] = cl @ C; hang('Arm' + S)
            reach = np.linalg.norm(self.at['Forearm' + S] - self.at['Arm' + S]) + np.linalg.norm(self.at['Hand' + S] - self.at['Forearm' + S]); far = np.linalg.norm(T - P['Arm' + S]) - reach * .93
            if far > 0: c0 = unit(P['Arm' + S] - P['Clavicle' + S]); ax = np.cross(c0, unit(T - P['Clavicle' + S])); R['Clavicle' + S] = rot(ax, min(24, 170 * far)) @ R['Clavicle' + S] if np.linalg.norm(ax) > 1e-6 else R['Clavicle' + S]; hang('Arm' + S)
            pole = C @ mix(q + 'e'); a, b, _, _ = self.limb('Arm' + S, 'Forearm' + S, 'Hand' + S, P['Arm' + S], T, pole, (0, 1, 0)); R['Arm' + S], R['Forearm' + S] = a, b
            f0, n0, _ = self.hand[S]; free = R['Forearm' + S]
            def palm(X, F): p = X[q + 'p']; return free if p is None else frame(F @ V(*p[0]), F @ V(*p[1])) @ frame(f0, n0).T
            HA, HB = palm(A, Fa), palm(B, Fb); Hd = HA @ part(HA.T @ HB, t)
            ax = unit(self.at['Hand' + S] - self.at['Forearm' + S]); w = log(R['Forearm' + S].T @ Hd); tw = np.clip(w @ ax, -150, 150); R['Forearm' + S] = R['Forearm' + S] @ rot(ax, tw * .5); hang('Forearm' + S); hang('Hand' + S); R['Hand' + S] = Hd
            if f'index_01_{q}' in self.at:
                c = mix(q + 'c'); f0, n0, r0 = self.hand[S]
                for i, name in enumerate(FINGERS):
                    for n in (1, 2, 3):
                        b_ = f'{name}_0{n}_{q}'; hang(b_); p = self.parent[b_]
                        if name == 'thumb': d = unit(self.at[f'thumb_02_{q}'] - self.at[f'thumb_01_{q}']); R[b_] = R[p] @ (rot(np.cross(d, n0), c[3] * (.9, .7, .6)[n - 1]) @ (rot(f0, c[3] * .5 * (1 if S == 'L' else -1) * -1) if n == 1 else np.eye(3)))
                        else: ext = self.at[b_] - self.at[p] if n > 1 else f0; ax = np.cross(f0, n0); R[b_] = R[p] @ (rot(n0, (1.5 - i) * c[4] * (1 if n == 1 else 0) * (-1 if S == 'L' else 1)) @ rot(ax, c[n - 1] * (.86, 1., 1.08, 1.16)[i]))
        return R, P


def skin(co, W, names, rig, R, P, dual=False):
    """The vertices `co` in the pose; W: weights over `names`. `dual`: bends without losing volume (for sculpting, the game does the plain one)."""
    if not dual:
        out = np.zeros_like(co)
        for i, n in enumerate(names):
            w = W[:, i]
            if w.any(): m = w > 0; out[m] += w[m, None] * ((co[m] - rig.at[n]) @ R[n].T + P[n])
        return out
    Q = np.zeros((len(co), 4)); D = np.zeros((len(co), 4)); q0 = quat(R['Pelvis'])
    for i, n in enumerate(names):
        w = W[:, i]
        if not w.any(): continue
        q = quat(R[n]); q = q if q @ q0 >= 0 else -q; T = P[n] - R[n] @ rig.at[n]; d = .5 * mul(np.append(T, 0.), q); Q += w[:, None] * q; D += w[:, None] * d
    n = np.linalg.norm(Q, axis=1, keepdims=True); Q /= n; D /= n; u, s = Q[:, :3], Q[:, 3:]; r = co + 2 * np.cross(u, np.cross(u, co) + s * co); return r + 2 * (s * D[:, :3] - D[:, 3:] * u + np.cross(u, D[:, :3]))


def quat(m):  # x y z w
    t = np.trace(m)
    if t > 0: s = np.sqrt(t + 1) * 2; return V((m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4)
    i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3; s = np.sqrt(max(1 + m[i, i] - m[j, j] - m[k, k], 1e-9)) * 2; q = np.zeros(4); q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s; q[3] = (m[k, j] - m[j, k]) / s; return q
def mul(a, b): return np.append(a[3] * b[:3] + b[3] * a[:3] + np.cross(a[:3], b[:3]), a[3] * b[3] - a[:3] @ b[:3])
