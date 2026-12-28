"""Frees the arms of a figure that was sculpted as one skin: where a sleeve, a glove or an elbow is fused to the coat below the armpit,
the skin between the two was shared by both and tore into long shreds as soon as the arm rose. It is cut along the line where the arm
stops being arm, each lip follows its own side, and near the armpit the cut closes little by little. Bare fingers resting on the coat go
back to their hand.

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
        top4 = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, top4, 1); w4 /= w4.sum(1, keepdims=True); top4[w4 == 0] = 0
        for key, x in D.items(): at[key] = f.add(x, 'VEC2' if key == 'TEXCOORD_0' else 'VEC3', 5126)
        at['JOINTS_0'] = f.add(top4, 'VEC4', 5121); at['WEIGHTS_0'] = f.add(w4, 'VEC4', 5126); pr['indices'] = f.add(I.reshape(-1, 1), 'SCALAR', 5125)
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
        if '--check' in sys.argv: print(hero, 'shreds', was)
        elif was < 30: print(hero, 'has nothing to free', was)
        else: n = free(f); f.write(tmp); out = os.path.join(to, hero + '.glb'); compress(tmp, out); print(hero, 'shreds', was, '->', shreds(f), 'new vertices', n, os.path.getsize(out))
        os.remove(tmp)
