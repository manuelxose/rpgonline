"""Frees the arms of a figure that was sculpted as one skin: where a sleeve, a glove or an elbow is fused to the coat below the armpit,
the skin between the two was shared by both and tore into long shreds as soon as the arm rose. It is cut along the line where the arm
stops being arm, each lip follows its own side, and near the armpit the cut closes little by little. Bare fingers resting on the coat go
back to their hand. What the two had never shown, the flank of the coat and the underside of the sleeve, is closed with cloth of its own,
which takes its picture from the skin beside it, mirrored at the lip.

    python art/scripts/limb_seams.py eldric [kael …]     # rewrites apps/web/public/assets/models/characters/<hero>.glb
    python art/scripts/limb_seams.py --check eldric      # only counts the shreds
    python art/scripts/limb_seams.py --to <folder> kael  # writes a copy to look at instead

It works on the exported file because the meshes Tripo returned are not kept in the repository. Running it twice changes nothing.
"""
import io, json, os, struct, subprocess, sys, tempfile
import numpy as np
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); MODELS = os.path.join(ROOT, 'apps/web/public/assets/models/characters')
TYPE = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; SIZE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
COLS = ('POSITION', 'NORMAL', 'TEXCOORD_0')


def compress(*a): subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), *a], check=True, stdout=subprocess.DEVNULL)


class File:
    def __init__(self, path):
        raw = open(path, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; self.j, self.b = json.loads(raw[20:20 + n]), bytearray(raw[28 + n:])
    def read(self, i):
        a = self.j['accessors'][i]; v = self.j['bufferViews'][a['bufferView']]; t = TYPE[a['componentType']]; c = SIZE[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0) or t().nbytes * c
        r = np.lib.stride_tricks.as_strided(np.frombuffer(self.b, np.uint8, offset=o), (a['count'], t().nbytes * c), (st, 1)).copy().reshape(-1).view(t).reshape(-1, c)
        return r / np.iinfo(t).max if a.get('normalized') else r
    def add(self, x, kind, code):
        x = np.ascontiguousarray(x, TYPE[code]); self.b += b'\0' * (-len(self.b) % 4); j = self.j
        j['bufferViews'].append(dict(buffer=0, byteOffset=len(self.b), byteLength=x.nbytes)); self.b += x.tobytes()
        a = dict(bufferView=len(j['bufferViews']) - 1, componentType=code, count=len(x), type=kind)
        if kind == 'VEC3': a.update(min=x.min(0).tolist(), max=x.max(0).tolist())
        j['accessors'].append(a); return len(j['accessors']) - 1
    def write(self, path):
        self.b += b'\0' * (-len(self.b) % 4); self.j['buffers'][0]['byteLength'] = len(self.b); s = json.dumps(self.j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4)
        open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(self.b)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(self.b), b'BIN\0') + self.b)


def paint(f, pr, uv):
    """The colour of every vertex."""
    j = f.j; t = j['textures'][j['materials'][pr['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]; v = j['bufferViews'][j['images'][t.get('source', t.get('extensions', {}).get('EXT_texture_webp', {}).get('source'))]['bufferView']]
    o = v.get('byteOffset', 0); m = np.asarray(Image.open(io.BytesIO(bytes(f.b[o:o + v['byteLength']]))).convert('RGB')).astype(float); h, w = m.shape[:2]; return m[(uv[:, 1] * h).astype(int) % h, (uv[:, 0] * w).astype(int) % w]
def fingers(P, colour, J, s, tall):
    """Bare fingers resting on the coat, which its weights took for coat."""
    a, b = J['Hand' + s], J['Weapon' + s]; d = (b - a) * 1.9; u = np.clip((P - a) @ d / (d @ d), 0, 1); near = np.linalg.norm(P - a - u[:, None] * d, axis=1) < .082 * tall
    r, g, b = colour.T; return near & (r > 95) & (r - g > 9) & (r - g < 95) & (g - b > -3) & (g - b < 48) & (np.abs(P[:, 0]) > abs(J['Hand' + s][0]) - .035 * tall)
def welded(P, A):
    """One number per point of the skin. The two lips of a seam that was already open stay two."""
    p = np.unique(np.round(P, 5), axis=0, return_inverse=True)[1].ravel(); lo, hi = np.full(p.max() + 1, 9.), np.zeros(p.max() + 1); np.minimum.at(lo, p, A); np.maximum.at(hi, p, A)
    return np.unique(p * 2 + ((hi - lo)[p] > .25) * (A > (hi + lo)[p] / 2), return_inverse=True)[1].ravel()
def rest(f):
    """Where every bone is in the rest pose."""
    sk = f.j['skins'][0]; m = np.linalg.inv(f.read(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)); return {f.j['nodes'][n]['name']: m[i][:3, 3] for i, n in enumerate(sk['joints'])}


def free(f):
    J = rest(f); names = [f.j['nodes'][n]['name'] for n in f.j['skins'][0]['joints']]; tall = J['Head'][1] / .87; cut = 0
    for pr in [p for m in f.j['meshes'] for p in m['primitives'] if 'JOINTS_0' in p['attributes']]:
        at = pr['attributes']; D = {k: f.read(at[k]).astype(float) for k in COLS if k in at}; I = f.read(pr['indices']).reshape(-1, 3).astype(int); n = len(D['POSITION'])
        W = np.zeros((n, len(names))); np.add.at(W, (np.repeat(np.arange(n), 4), f.read(at['JOINTS_0']).astype(int).ravel()), f.read(at['WEIGHTS_0']).ravel()); W /= W.sum(1, keepdims=True)
        for s in 'RL':
            own = np.array([b in ('Arm' + s, 'Forearm' + s, 'Hand' + s, 'Weapon' + s) for b in names]); P = D['POSITION']; A = W[:, own].sum(1); n = len(P)
            # the same border, without the teeth the four-weights-a-vertex limit left in it
            w = welded(P, A); m = w.max() + 1; e = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); e = np.unique(np.sort(w[e], 1), axis=0); e = e[e[:, 0] != e[:, 1]]; deg = np.bincount(e.ravel(), minlength=m).clip(1)
            a = np.zeros(m); a[w] = A
            hand = fingers(P, paint(f, pr, D['TEXCOORD_0']), J, s, tall)
            for _ in range(6): q = np.zeros(m); np.add.at(q, e[:, 0], a[e[:, 1]]); np.add.at(q, e[:, 1], a[e[:, 0]]); a = a * .4 + q / deg * .6
            a = np.where(np.abs(a - .5) < .004, .504, a)  # never exactly on the border
            # the bare hand is found from the palm outwards, without leaving the skin and over the seams already open
            t = np.unique(np.round(P, 5), axis=0, return_inverse=True)[1].ravel(); f3 = t[I]; got = np.zeros(t.max() + 1, bool); skin = got.copy(); skin[t[hand]] = True; got[t[(A > .85) & (W[:, names.index('Hand' + s)] > .4)]] = True; got &= skin; was = 0
            while got.sum() > was: was = got.sum(); got[f3[got[f3].any(1)].ravel()] = True; got &= skin
            held = np.zeros(m, bool); held[w[hand & got[t]]] = True; near = held.copy(); near[e[held[e].any(1)].ravel()] = True
            a = islands(a, e, m); a[near] = np.maximum(a[near], .8); g = a[w]
            loose = near[w] & (g > .5) & (A < .999); bare = loose & (A < .15); W[loose & ~bare] *= own; W[bare] = np.eye(len(names))[names.index('Hand' + s)]; W[loose] /= W[loose].sum(1, keepdims=True)
            top = J['Arm' + s][1] - .05 * tall; low = lambda y: np.clip((top - y) / (.06 * tall), 0, 1)  # 0 at the armpit and above, where the sleeve belongs to both
            k = low(P[:, 1]); I, D, W, side = split(I, D, W, g, k); cut += len(D['POSITION']) - n
            k = low(D['POSITION'][:, 1]); k = (k * k * (3 - 2 * k))[:, None]; mine = side[:, None] & own | ~side[:, None] & ~own
            X = W * mine; t = X.sum(1, keepdims=True); far = t[:, 0] < 1e-3; X = np.where(far[:, None], W, X / np.maximum(t, 1e-9)); W = W * (1 - k) + X * k
        store(f, pr, D, W, I)
    return cut


def islands(a, e, m, least=60):
    """A few loose vertices of one side in the middle of the other are not a sleeve: they go with what surrounds them."""
    for on in (True, False):
        ok = (a > .5) == on; r = np.arange(m); k = e[ok[e].all(1)]
        while True:
            lo = np.minimum(r[k[:, 0]], r[k[:, 1]]); q = r.copy(); np.minimum.at(q, k[:, 0], lo); np.minimum.at(q, k[:, 1], lo); q = q[q]
            if (q == r).all(): break
            r = q
        size = np.bincount(r, minlength=m)[r]; a = np.where(ok & (size < least), .496 if on else .504, a)
    return a


def split(I, D, W, g, k):
    """Cuts every triangle the border runs through, below the armpit. Returns the new skin and which lip each vertex is on."""
    S = g > .5; mixed = (S[I].any(1) & ~S[I].all(1)) & (k[I] > 0).any(1); keep = [I[~mixed]]; new = {c: [] for c in D}; nw, lip, base = [], [], len(g); made = {}
    def point(a, b, side):
        key = (min(a, b), max(a, b), side)
        if key not in made:
            t = (.5 - g[a]) / (g[b] - g[a]); made[key] = base + len(lip); lip.append(side); nw.append(W[a] * (1 - t) + W[b] * t)
            for c in D: new[c].append(D[c][a] * (1 - t) + D[c][b] * t)
        return made[key]
    tri = []
    for t in I[mixed]:
        r = next(i for i in range(3) if S[t[i]] != S[t[i - 1]] and S[t[i]] != S[t[(i + 1) % 3]]); a, b, c = t[r], t[(r + 1) % 3], t[(r + 2) % 3]; one, two = bool(S[a]), bool(S[b])
        tri += [(a, point(a, b, one), point(a, c, one)), (point(a, b, two), b, c), (point(a, b, two), c, point(a, c, two))]
    if tri: keep.append(np.array(tri)); D = {c: np.concatenate([D[c], new[c]]) for c in D}; W = np.concatenate([W, nw])
    # a triangle the border crosses higher up stays whole, and its corners blend
    return np.concatenate(keep), D, W, np.concatenate([S, np.array(lip, bool)])


# cloaks sculpted onto the heels: how far from the bones of the leg the boot ends, and whether the cloth is told by its red
HEELS = dict(kael=(.075, True))
# bare arms over a vest: nothing opens there, and cloth would show through the skin
BARE = {'dorrin', 'jarek', 'kerra', 'torvald'}
def heels(f, radius, red):
    """The end of a cloak that was one skin with the boot stayed under the foot when the cloak lifted: it goes back to the cloak. Says how many points."""
    J = rest(f); names = [f.j['nodes'][n]['name'] for n in f.j['skins'][0]['joints']]; back = 0; hem = np.eye(len(names))[names.index('Hem')]; cape = np.array([b in ('Cape', 'Hem') for b in names])
    def far(P, a, b): d = b - a; return np.linalg.norm(P - a - np.clip((P - a) @ d / (d @ d), 0, 1)[:, None] * d, axis=1)
    for pr in [p for m in f.j['meshes'] for p in m['primitives'] if 'JOINTS_0' in p['attributes']]:
        at = pr['attributes']; D = {k: f.read(at[k]).astype(float) for k in COLS if k in at}; I = f.read(pr['indices']).reshape(-1, 3).astype(int); n = len(D['POSITION'])
        W = np.zeros((n, len(names))); np.add.at(W, (np.repeat(np.arange(n), 4), f.read(at['JOINTS_0']).astype(int).ravel()), f.read(at['WEIGHTS_0']).ravel()); W /= W.sum(1, keepdims=True)
        for s in 'RL':
            P = D['POSITION']; own = np.array([b in ('Shin' + s, 'Foot' + s, 'Toes' + s) for b in names]); knee, heel, toe = (J[b + s] for b in ('Shin', 'Foot', 'Toes')); leg = W[:, own].sum(1) > .2; low = P[:, 1] < knee[1] * .85
            r, g, _ = paint(f, pr, D['TEXCOORD_0']).T; stuck = leg & low & (np.minimum(np.minimum(far(P, knee, heel), far(P, heel, toe)), far(P, toe, toe + (toe - heel) * V101)) > radius) & (P[:, 2] < heel[2] + .02) & ((r > 2.2 * g) | (not red))
            if not stuck.any(): continue
            back += int(stuck.sum()); w = np.unique(np.round(P, 5), axis=0, return_inverse=True)[1].ravel(); m = w.max() + 1; e = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); e = np.unique(np.sort(w[e], 1), axis=0); deg = np.bincount(e.ravel(), minlength=m).clip(1)
            a = np.ones(m); a[w[stuck | (W[:, cape].sum(1) > .5)]] = 0
            for _ in range(3): q = np.zeros(m); np.add.at(q, e[:, 0], a[e[:, 1]]); np.add.at(q, e[:, 1], a[e[:, 0]]); a = a * .5 + q / deg * .5
            a = np.where(np.abs(a - .5) < .004, .504, a); I, D, W, side = split(I, D, W, a[w], (leg & low).astype(float)); mine = W[:, own].sum(1); cloth_ = ~side & (mine > 0); boot = side & (mine > .2) & (D['POSITION'][:, 1] < knee[1] * .85)
            W[cloth_] = W[cloth_] * ~own + mine[cloth_][:, None] * hem; W[boot] *= ~cape; W /= W.sum(1, keepdims=True)
        store(f, pr, D, W, I)
    f.j['asset'].setdefault('extras', {})['heels'] = True; return back
V101 = np.array([1., 0, 1]) * .6


def lips(P, I, A):
    """The open edges a cut left on the side of the arm, one after another: from one side of the armpit down and up to the other."""
    pos = np.unique(np.round(P, 5), axis=0, return_inverse=True)[1].ravel(); m = pos.max() + 1; lo, hi = np.full(m, 9.), np.zeros(m); np.minimum.at(lo, pos, A); np.maximum.at(hi, pos, A)
    two = (hi - lo)[pos] > .02; mine = two & (A > (hi + lo)[pos] / 2); w = np.unique(pos * 2 + mine, return_inverse=True)[1].ravel()
    e = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); _, inv, c = np.unique(np.sort(w[e], 1), axis=0, return_inverse=True, return_counts=True); e = e[(c[inv.ravel()] == 1) & mine[e].all(1)]; e = e[w[e[:, 0]] != w[e[:, 1]]]
    after = {}; runs, used = [], set()
    for a, b in e: after.setdefault(w[a], (a, b))
    for st in [x for x in after if x not in {w[b] for b in e[:, 1]}] + list(after):
        run, x = [], st
        while x in after and x not in used: used.add(x); a, b = after[x]; run += [a, b] if not run else [b]; x = w[b]
        if len(run) > 4: runs.append(run)
    if not runs: return None
    runs.sort(key=len); line = runs.pop()
    while runs:
        d = [(np.linalg.norm(P[r[0]] - P[line[-1]]), i, True) for i, r in enumerate(runs)] + [(np.linalg.norm(P[r[-1]] - P[line[0]]), i, False) for i, r in enumerate(runs)]; near, i, on = min(d); r = runs.pop(i)
        if near < .03: line = line + r if on else r + line
    other = {}
    for v in np.flatnonzero(two & ~mine): other.setdefault(pos[v], v)
    return [(v, other[pos[v]]) for v in line if pos[v] in other]
def cloth(P, N, W, line, rows=14, cols=5):
    """Two sheets across the opening, for the sleeve and for the coat, from one arm of the line to the other: places, the way they face, normals and weights of both ends."""
    q = P[[a for a, _ in line]]; u = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); u /= u[-1]; t = np.linspace(0, .5, rows + 1); x = np.linspace(0, 1, cols + 1)[None, :, None]
    for side in (0, 1):
        v = [a[side] for a in line]; at = lambda t, X: np.array([np.interp(t, u, X[v, c]) for c in range(X.shape[1])]).T; L, R = at(t, P), at(1 - t, P); G = L[:, None] * (1 - x) + R[:, None] * x
        face = np.cross(np.gradient(G, axis=1), np.gradient(G, axis=0)).sum((0, 1)); yield side, G, face / np.linalg.norm(face), np.linalg.norm(R - L, axis=1)[:, None, None], x, at(t, N), at(1 - t, N), at(t, W), at(1 - t, W)
def close(f):
    """Cloth over what the cut left open. Says how many triangles it took."""
    J = rest(f); names = [f.j['nodes'][n]['name'] for n in f.j['skins'][0]['joints']]; made = 0
    for pr in [p for m in f.j['meshes'] for p in m['primitives'] if 'JOINTS_0' in p['attributes']]:
        at = pr['attributes']; D = {k: f.read(at[k]).astype(float) for k in COLS if k in at}; I = f.read(pr['indices']).reshape(-1, 3).astype(int); P, N, UV = (D[c] for c in COLS); n = len(P); more = {c: [] for c in COLS}; mw = []
        W = np.zeros((n, len(names))); np.add.at(W, (np.repeat(np.arange(n), 4), f.read(at['JOINTS_0']).astype(int).ravel()), f.read(at['WEIGHTS_0']).ravel()); W /= W.sum(1, keepdims=True); tiny = np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1) < 3e-5; seen = paint(f, pr, UV[I].mean(1))
        for s in 'RL':
            own = np.array([b in ('Arm' + s, 'Forearm' + s, 'Hand' + s, 'Weapon' + s) for b in names]); A = W[:, own].sum(1); line = lips(P, I, A)
            if not line or len(line) < 12: continue
            toward = np.sign(J['Arm' + s][0]) * np.array([1., 0, 0])
            for side, G, face, wide, x, nL, nR, wL, wR in cloth(P, N, W, line):
                out = toward if side else -toward; face = face * np.sign(face @ out) if abs(face @ out) > .05 else out  # the coat looks at the arm and the sleeve at the coat
                G = G - face * np.minimum(wide * .12, .012) * (4 * x * (1 - x)); C = nL[:, None] * (1 - x) + nR[:, None] * x; C = C * (1 - 4 * x * (1 - x) * .8) + face * 4 * x * (1 - x) * .8; C /= np.linalg.norm(C, axis=2, keepdims=True); w = wL[:, None] * (1 - x) + wR[:, None] * x
                skin = np.flatnonzero(((A[I].mean(1) > .5) == (side == 0)) & ~tiny); mid = P[I[skin]].mean(1); r, c = G.shape[:2]
                pool = skin[np.argsort(np.linalg.norm(mid[:, None] - G.reshape(-1, 3)[None, ::7], axis=2).min(1))[:500]]; hue = seen[pool]; mid = P[I[pool]].mean(1); d = np.linalg.norm(hue[:, None] - hue[None], axis=2); light = hue.mean(1); cloth_ = hue[np.argmin(np.sort(d, 1)[:, :120].mean(1) + np.maximum(32 - light, 0) * 4)]; off = np.linalg.norm(hue - cloth_, axis=1)  # what most of it is made of
                for i in range(r - 1):
                    for k in range(c - 1):
                        for t in (((i, k), (i + 1, k), (i + 1, k + 1)), ((i, k), (i + 1, k + 1), (i, k + 1))):
                            g = np.array([G[a] for a in t]); up = np.cross(g[1] - g[0], g[2] - g[0]); area = np.linalg.norm(up)
                            if area < 1e-7: continue
                            if up @ face < 0: t = t[::-1]; g = g[::-1]
                            half = (k + .5) / (c - 1) < .5; edge = 0 if half else -1; m = np.array([2 * G[a[0], edge] - G[a] for a in t]); T = I[pool[np.argmin(np.linalg.norm(mid - m.mean(0), axis=1) * 300 + off)]]
                            e1, e2 = P[T[1]] - P[T[0]], P[T[2]] - P[T[0]]; M = np.array([[e1 @ e1, e1 @ e2], [e1 @ e2, e2 @ e2]]); b = np.linalg.solve(M + np.eye(2) * 1e-12, np.array([(m - P[T[0]]) @ e1, (m - P[T[0]]) @ e2])); b -= b.mean(1, keepdims=True); b = 1 / 3 + b * min(1, .3 / max(np.abs(b).max(), 1e-6))  # inside that piece of the picture, and never flat: the relief is read from it
                            more['POSITION'].append(g); more['NORMAL'].append([C[a] for a in t]); more['TEXCOORD_0'].append(UV[T[0]] + b[0][:, None] * (UV[T[1]] - UV[T[0]]) + b[1][:, None] * (UV[T[2]] - UV[T[0]])); mw.append([w[a] for a in t])
        if not mw: continue
        made += len(mw); D = {c: np.concatenate([D[c], np.concatenate(more[c])]) for c in COLS}; W = np.concatenate([W, np.concatenate(mw)]); I = np.concatenate([I, np.arange(n, len(W)).reshape(-1, 3)]); store(f, pr, D, W, I)
    f.j['asset'].setdefault('extras', {})['closed'] = True; return made
def store(f, pr, D, W, I):
    at = pr['attributes']; top4 = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, top4, 1); w4 /= w4.sum(1, keepdims=True); top4[w4 == 0] = 0
    for key, x in D.items(): at[key] = f.add(x, 'VEC2' if key == 'TEXCOORD_0' else 'VEC3', 5126)
    at['JOINTS_0'] = f.add(top4, 'VEC4', 5121); at['WEIGHTS_0'] = f.add(w4, 'VEC4', 5126); pr['indices'] = f.add(I.reshape(-1, 1), 'SCALAR', 5125)


def shreds(f):
    """Edges between skin of the arm and skin of anything else, below the armpit."""
    J = rest(f); names = [f.j['nodes'][n]['name'] for n in f.j['skins'][0]['joints']]; tall = J['Head'][1] / .87; bad = 0
    for pr in [p for m in f.j['meshes'] for p in m['primitives'] if 'JOINTS_0' in p['attributes']]:
        at = pr['attributes']; P = f.read(at['POSITION']); I = f.read(pr['indices']).reshape(-1, 3).astype(int); j, w = f.read(at['JOINTS_0']).astype(int), f.read(at['WEIGHTS_0']).astype(float)
        for s in 'RL': A = (w * np.array([b in ('Arm' + s, 'Forearm' + s, 'Hand' + s, 'Weapon' + s) for b in names])[j]).sum(1); bad += int(((np.ptp(A[I], 1) > .15) & (P[I, 1].max(1) < J['Arm' + s][1] - .11 * tall)).sum())
    return bad


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if a != '--check']; to = args.pop(args.index('--to') + 1) if '--to' in args else MODELS; args = [a for a in args if a != '--to']
    for hero in args:
        path = os.path.join(MODELS, hero + '.glb'); tmp = os.path.join(tempfile.gettempdir(), f'{hero}-seams.glb'); compress('--decode', path, tmp); f = File(tmp); was = shreds(f)
        done = hero in BARE or f.j['asset'].get('extras', {}).get('closed')
        if '--check' in sys.argv: print(hero, 'shreds', was, 'closed' if done else 'open')
        elif was < 30 and done and (hero not in HEELS or f.j['asset']['extras'].get('heels')): print(hero, 'has nothing to free', was)
        else:
            n = free(f) if was >= 30 else 0; c = 0 if done else close(f); b = heels(f, *HEELS[hero]) if hero in HEELS and not f.j['asset']['extras'].get('heels') else 0; f.write(tmp); out = os.path.join(to, hero + '.glb'); compress(tmp, out); print(hero, 'shreds', was, '->', shreds(f), 'new vertices', n, 'cloth', c, 'heels', b, os.path.getsize(out))
        os.remove(tmp)
