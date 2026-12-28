"""Small faults of single figures, each found by eye in the game and mended on the exported file (as limb_seams.py does).

    python art/scripts/hero_mends.py kael [torvald ...]     # rewrites apps/web/public/assets/models/characters/<hero>.glb
    python art/scripts/hero_mends.py --to <folder> kael     # writes a copy to look at instead

Running it twice changes nothing.
"""
import io, os, sys, tempfile
import numpy as np
from PIL import Image
from limb_seams import File, MODELS, compress, paint, rest, store


class Skin:
    def __init__(self, f):
        self.f = f; self.pr = pr = max((p for m in f.j['meshes'] for p in m['primitives'] if 'JOINTS_0' in p['attributes']), key=lambda p: f.j['accessors'][p['attributes']['POSITION']]['count']); at = pr['attributes']
        self.names = [f.j['nodes'][n]['name'] for n in f.j['skins'][0]['joints']]; self.D = {k: f.read(at[k]).astype(float) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0') if k in at}; self.P = P = self.D['POSITION']; self.I = f.read(pr['indices']).reshape(-1, 3).astype(int); n = len(P)
        self.W = np.zeros((n, len(self.names))); np.add.at(self.W, (np.repeat(np.arange(n), 4), f.read(at['JOINTS_0']).astype(int).ravel()), f.read(at['WEIGHTS_0']).ravel()); self.W /= self.W.sum(1, keepdims=True)
        self.w = np.unique(np.round(P, 5), axis=0, return_inverse=True)[1].ravel(); t = self.w[self.I]; e = np.unique(np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0); self.e = e[e[:, 0] != e[:, 1]]; self.J = rest(f)
    def __getitem__(self, bones): return self.W[:, [self.names.index(b) for b in bones.split()]].sum(1)
    def bones(self, **share): v = np.zeros(len(self.names)); v[[self.names.index(b) for b in share]] = list(share.values()); return v / v.sum()
    def blend(self, m, target): m = np.asarray(m, float)[:, None]; self.W = self.W * (1 - m) + target * m
    def save(self): self.W /= self.W.sum(1, keepdims=True); store(self.f, self.pr, self.D, self.W, self.I)
    def draw_in(self, loose, keep=.1):
        """A tail of cloth drawn back into the seam it hangs from: what is left is a frayed end, and the skin stays whole."""
        on = np.zeros(self.w.max() + 1, bool); on[self.w[loose]] = True; e = self.e[on[self.e].sum(1) == 1]; root = np.unique(np.where(on[e[:, 0]], e[:, 1], e[:, 0])); at = np.zeros((len(on), 3)); at[self.w] = self.P; m = on[self.w]
        c = at[root]; p = self.P[m]; near = c[np.argmin(np.linalg.norm(p[:, None] - c[None], axis=2), 1)]; self.P[m] = near + (p - near) * keep
        r = np.zeros((len(on), self.W.shape[1])); r[self.w] = self.W; self.W[m] = r[root][np.argmin(np.linalg.norm(p[:, None] - c[None], axis=2), 1)]; return int(m.sum())


    def even(self, m, on, turns):
        """Shares the pull out over `m`: every point takes the mean of its neighbours of the same cloth, and the rest hold it."""
        k = self.w.max() + 1; free, cloth = np.zeros(k, bool), np.zeros(k, bool); free[self.w[m]] = True; cloth[self.w[on]] = True; e = self.e[cloth[self.e].all(1)]; W = np.zeros((k, self.W.shape[1])); W[self.w] = self.W; deg = np.bincount(e.ravel(), minlength=k); free &= deg > 0
        for _ in range(turns): q = np.zeros_like(W); np.add.at(q, e[:, 0], W[e[:, 1]]); np.add.at(q, e[:, 1], W[e[:, 0]]); W[free] = W[free] * .3 + .7 * q[free] / deg[free, None]
        m = m & free[self.w]; self.W[m] = W[self.w[m]]; return int(free.sum())  # only here: elsewhere two lips of a cut lie on one point


    def shot(self, bone, turn):
        """Every point with the arm turned at the shoulder, which is all it takes to see what tears."""
        i = [k for k, b in enumerate(self.names) if b.endswith(bone[-1]) and b[:-1] in ('Arm', 'Forearm', 'Hand', 'Weapon', 'Fingers', 'Tips', 'Thumb')]; w = self.W[:, i].sum(1)[:, None]; o = self.J[bone]; return self.P * (1 - w) + ((self.P - o) @ np.asarray(turn).T + o) * w
    def cut(self, m, poses, reach, times):
        """Takes away the triangles of `m` that a raised arm pulls into ribbons, and the crumbs that leaves loose."""
        t = self.I; e = [(0, 1), (1, 2), (2, 0)]; long = lambda P: np.stack([np.linalg.norm(P[t[:, a]] - P[t[:, b]], axis=1) for a, b in e], 1); was = long(self.P); torn = np.zeros(len(t), bool)
        for P in poses: now = long(P); torn |= ((now > reach) & (now > times * was)).any(1)
        torn &= m[t].any(1); self.I = t[~torn]; p = np.arange(self.w.max() + 1); q = self.w[self.I]
        while True:
            low = p[q].min(1); r = p.copy()
            for k in range(3): np.minimum.at(r, q[:, k], low)
            r = r[r]
            if (r == p).all(): break
            p = r
        home, size = np.unique(p[q[:, 0]], return_counts=True); small = np.zeros(len(p), int); small[home] = size; crumb = (small[p[q[:, 0]]] < 60) & m[self.I].any(1); self.I = self.I[~crumb]; return int(torn.sum()), int(crumb.sum())
    def repaint(self, m, bad, shift, name):
        """Paints the triangles of `m` whose picture is `bad` with the picture `shift` further along the same piece."""
        j = self.f.j; image = next(i for i in j['images'] if i['name'] == name); v = j['bufferViews'][image['bufferView']]; o = v.get('byteOffset', 0); A = np.asarray(Image.open(io.BytesIO(bytes(self.f.b[o:o + v['byteLength']]))).convert('RGB')).copy(); size = np.array(A.shape[1::-1]); px, at = [], []
        for t in self.I[m[self.I].all(1)]:
            c = self.D['TEXCOORD_0'][t] * size - .5; lo, hi = np.floor(c.min(0) - 1.5).astype(int), np.ceil(c.max(0) + 1.5).astype(int)
            if (hi - lo).max() > 400: continue
            g = np.stack(np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)), -1).reshape(-1, 2); M = np.array([c[1] - c[0], c[2] - c[0]]).T
            if abs(np.linalg.det(M)) < 1e-6: continue
            k = (g - c[0]) @ np.linalg.inv(M).T; k = np.column_stack([1 - k.sum(1), k]); ok = (k > -.35).all(1); px.append(g[ok]); at.append(k[ok].clip(0) @ self.P[t])
        px, at = np.concatenate(px) % size, np.concatenate(at); _, one = np.unique(px[:, 1] * size[0] + px[:, 0], return_index=True); px, at = px[one], at[one]; c = A[px[:, 1], px[:, 0]].astype(float); ill = bad(*c.T); well = at[~ill].astype(np.float32); sq = (well ** 2).sum(1); i = np.concatenate([np.argmin(sq - 2 * (q @ well.T), 1) for q in np.array_split((at[ill] + shift).astype(np.float32), max(1, ill.sum() // 400))]); A[px[ill, 1], px[ill, 0]] = c[~ill][i]
        out = io.BytesIO(); Image.fromarray(A).save(out, 'WEBP', quality=84, method=6); raw = out.getvalue(); b = self.f.b; b += b'\0' * (-len(b) % 4); j['bufferViews'].append(dict(buffer=0, byteOffset=len(b), byteLength=len(raw))); b += raw; image['bufferView'] = len(j['bufferViews']) - 1; image['mimeType'] = 'image/webp'; return int(ill.sum()), len(px)


def shoulders(s):
    """The round of the oracle's shoulders stayed on the chest when the arm went down, like a stump with its sleeve: outside the joint it goes with the arm."""
    x, y, z = s.P.T; c = paint(s.f, s.pr, s.D['TEXCOORD_0']); weed = np.ptp(c, axis=1) > .45 * c.max(1); n = 0; m = np.zeros(len(x), bool)
    for side, k in (('L', 1), ('R', -1)):
        a, d = s.J['Arm' + side], s.J['Forearm' + side] - s.J['Arm' + side]; q = s.P - a; t = q @ d / (d @ d); near = (np.linalg.norm(q - np.clip(t, 0, 1)[:, None] * d, axis=1) < .15) & (t < .45) & (s['Weapon' + side] + s['Head'] < .05) & ~weed
        w = near * smooth(.1, .185, x * k); s.blend(w * (s['Forearm' + side] < .02), s.bones(**{'Arm' + side: 1})); m |= near; n += int((w > .5).sum())
    return n, s.even(m, np.ones(len(x), bool), 12)
def lining(s, name, ink, y1=.3):
    """The inside of a robe closed under the feet, which no picture of the figure showed, is black: it gets the colour of its cloth in shadow."""
    j = s.f.j; image = next(i for i in j['images'] if i['name'] == name); v = j['bufferViews'][image['bufferView']]; o = v.get('byteOffset', 0); A = np.asarray(Image.open(io.BytesIO(bytes(s.f.b[o:o + v['byteLength']]))).convert('RGB')).astype(float); size = np.array(A.shape[1::-1]); n = 0
    a, b, c = (s.P[s.I[:, k]] for k in range(3)); up = np.cross(b - a, c - a); up = up[:, 1] / np.maximum(np.linalg.norm(up, axis=1), 1e-12); dark = paint(s.f, s.pr, s.D['TEXCOORD_0']).max(1)[s.I].mean(1) < 40; on = (up < -.25) & dark & (np.stack([a, b, c]).max(0)[:, 1] < y1 + s.P[:, 1].min()); mask = np.zeros(A.shape[:2], bool)
    for t in s.I[on]:
        q = s.D['TEXCOORD_0'][t] * size - .5; lo, hi = np.floor(q.min(0) - 1.5).astype(int), np.ceil(q.max(0) + 1.5).astype(int); M = np.array([q[1] - q[0], q[2] - q[0]]).T
        if (hi - lo).max() > 600 or abs(np.linalg.det(M)) < 1e-6: continue
        g = np.stack(np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)), -1).reshape(-1, 2); k = (g - q[0]) @ np.linalg.inv(M).T; ok = (np.column_stack([1 - k.sum(1), k]) > -.25).all(1); g = g[ok] % size; mask[g[:, 1], g[:, 0]] = True
    A[mask] = np.maximum(A[mask], np.array(ink) * (.8 + .4 * (A[mask].mean(1, keepdims=True) / 40).clip(0, 1))); out = io.BytesIO(); Image.fromarray(A.clip(0, 255).astype(np.uint8)).save(out, 'WEBP', quality=80, method=6); raw = out.getvalue()
    b = s.f.b; b += b'\0' * (-len(b) % 4); j['bufferViews'].append(dict(buffer=0, byteOffset=len(b), byteLength=len(raw))); b += raw; image['bufferView'] = len(j['bufferViews']) - 1; image['mimeType'] = 'image/webp'; return int(on.sum()), int(mask.sum())
def turn(axis, degrees): a = np.radians(degrees); c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]]) if axis == 'x' else np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def kael(s):
    """The end of the drape over his right shoulder hung beside the arm like another arm, and a thread stood out of the cloak."""
    x, y, z = s.P.T; cloth = s['Cape Hem'] > .5; tail = cloth & (y < .985) & (y > .66) & (x < np.interp(y, [.68, .8, .97], [-.262, -.25, -.236]))
    thread = cloth & (y > .65) & (y < .74) & (z < -.082)
    n = s.draw_in(tail, .06), s.draw_in(thread, .06); r, g, _ = paint(s.f, s.pr, s.D['TEXCOORD_0']).T; s.blend(tail, s.bones(ArmR=1)); red = (r > 2.2 * g) & (s['ForearmR HandR'] < .3) | tail
    # the drape and the cloak are one cloth: what the arm lifts, it lifts little by little
    x, y, z = s.P.T; n = *n, s.even(red & (x < -.1) & (x > -.235) & (y > .8) & (y < 1.06), red, 60)
    return *n, s.cut(red & (x < -.12) & (y > .7), [s.shot('ArmR', turn('z', -120)), s.shot('ArmR', turn('x', -130)), s.shot('ArmR', turn('x', 60))], .075, 2.2)
def boots(s):
    """The boots were shared out as far as the hips and the cloak that brushes them, and tore under the heel: they belong to the foot, and to the shin from the ankle up."""
    x, y, z = s.P.T; n = 0
    for side, on in (('R', x < 0), ('L', x >= 0)):
        foot, toes = s.J['Foot' + side], s.J['Toes' + side]; shin = smooth(-.02, .05, y - foot[1])[:, None]; t = (smooth(-.015, .02, z - toes[2]) * (y < foot[1]))[:, None]
        own = s.bones(**{'Shin' + side: 1}) * shin + (s.bones(**{'Toes' + side: 1}) * t + s.bones(**{'Foot' + side: 1}) * (1 - t)) * (1 - shin); m = on * (1 - smooth(.035, .075, y - foot[1])) * ((y < foot[1] + .02) | (s['Cape Hem'] < .5)); s.blend(m, own); n += int((m > .5).sum())
    return n
def shoes(s, top=.045, wide=.058):
    """Her shoes hung a fifth from the skirt above them and came apart at every step: up to `top` over the ankle they are of the foot, and the hem round them shares out the pull."""
    x, y, z = s.P.T; n = 0; firm = np.zeros(len(s.P))
    for side, on in (('R', x < 0), ('L', x >= 0)):
        foot, toes = s.J['Foot' + side], s.J['Toes' + side]; shin = smooth(-.01, .05, y - foot[1])[:, None]; t = (smooth(-.015, .02, z - toes[2]) * (y < foot[1]))[:, None]
        own = s.bones(**{'Shin' + side: 1}) * shin + (s.bones(**{'Toes' + side: 1}) * t + s.bones(**{'Foot' + side: 1}) * (1 - t)) * (1 - shin)
        a, d = foot * [1, 0, 1] - [0, 0, .02], (toes - foot) * [1, 0, 1] + [0, 0, .06]; u = np.clip(((s.P - a) @ d) / (d @ d), 0, 1) * (y < foot[1] + .01); q = s.P - a - u[:, None] * d; near = 1 - smooth(wide * .85, wide, np.hypot(q[:, 0], q[:, 2]))
        m = on * near * (1 - smooth(top * .6, top, y - foot[1])); s.blend(m, own); firm = np.maximum(firm, m); n += int((m > .5).sum())
    low = min(s.J['FootL'][1], s.J['FootR'][1]); return n, s.even((firm < .5) & (y < low + .16), np.ones(len(y), bool), 40)
def sylra(s):
    """Her quiver bent with the hair it touches; it is stiff and hangs from the back."""
    r, g, b = paint(s.f, s.pr, s.D['TEXCOORD_0']).T; a, c = np.array([-.150, 1.255, 0]), np.array([.02, .86, 0]); d = c - a; d_ = d / np.linalg.norm(d); u = np.clip(((s.P - a) @ d) / (d @ d), -.1, 1.1); off = s.P - a - u[:, None] * d; near = np.hypot(off[:, 0], off[:, 1]) < .062
    back = s.P[:, 2] < s.J['Chest'][2] - .06; hide = (g < r * 1.08) | (u < .22); m = near & back & hide; s.blend(m * (1 - smooth(.86, 1.05, u)), s.bones(Chest=1))
    # and the fold of her cloak that touches the inside of the right arm went with the forearm, and stood out behind the elbow like a horn when she draws
    a, b = s.J['ArmR'], s.J['ForearmR']; x, y, z = s.P.T; axis = a[0] + (b[0] - a[0]) * np.clip((a[1] - y) / (a[1] - b[1]), 0, 1.7); fold = (s['ArmR ForearmR'] > .5) & (x > axis + .004) & (y < a[1] - .07) & (z < .02) & (g > r * 1.02)
    s.I = s.I[fold[s.I].sum(1) < 2]
    return int(m.sum()), int(fold.sum()), s.repaint(m & (u > .02) & (u < .8), lambda r, g, b: ((r * .3 + g * .6 + b * .1 < 62) | (g > r)) , d_ * .075, 'sylra-color')
def manveth(s):
    """The steel cap of his left shoulder stretched like cloth: it turns in one piece between the collarbone and the arm, and its lames with the arm."""
    x, y, _ = s.P.T; cap = smooth(.085, .11, x) * smooth(1.085, 1.105, y) * (s['Head Neck Hair'] < .2); s.blend(cap, s.bones(ClavicleL=.6, ArmL=.4)); lames = smooth(.15, .165, x) * smooth(.95, .985, y) * (1 - smooth(1.08, 1.1, y)) * (s['ArmL ClavicleL'] > .3); s.blend(lames, s.bones(ArmL=1)); return int((cap > .5).sum()), int((lames > .5).sum())
def bowstring(s, bow='WeaponL', bottom=(0, -.415, -.169), middle=(0, 0, -.176), top=(0, .425, -.167), thick=.0021, sides=6, rings=13):
    """The cord of the bow was thinner than the mesh could hold and came out in crumbs: a whole one, tied to a bone of its own that the drawing hand takes with it."""
    j = s.f.j; sk = j['skins'][0]; B = s.f.read(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float); i = s.names.index(bow); M = np.linalg.inv(B[i]); q = (np.c_[s.P, np.ones(len(s.P))] @ B[i].T)[:, :3]
    crumb = (s.W[:, i] > .5) & (np.abs(q[:, 0]) < .004) & (q[:, 2] < -.166) & (np.abs(q[:, 1]) < .4); uv = np.median(s.D['TEXCOORD_0'][crumb], 0); uv = s.D['TEXCOORD_0'][crumb][np.argmin(np.linalg.norm(s.D['TEXCOORD_0'][crumb] - uv, axis=1))]
    s.I = s.I[~crumb[s.I].all(1)]; lo, mid, hi = map(np.array, (bottom, middle, top)); u = np.linspace(-1, 1, rings); a = np.arange(sides) * 2 * np.pi / sides
    line = np.where(u[:, None] < 0, mid + (lo - mid) * -u[:, None], mid + (hi - mid) * u[:, None]); round_ = np.c_[np.cos(a), np.zeros(sides), np.sin(a)]; p = (line[:, None] + round_ * thick).reshape(-1, 3); n0 = len(s.P)
    s.D['POSITION'] = s.P = np.r_[s.P, p @ M[:3, :3].T + M[:3, 3]]; s.D['NORMAL'] = np.r_[s.D['NORMAL'], np.tile(round_, (rings, 1)) @ M[:3, :3].T]; s.D['TEXCOORD_0'] = np.r_[s.D['TEXCOORD_0'], np.tile(uv, (len(p), 1))]
    k = np.arange(rings - 1)[:, None] * sides + np.arange(sides); r = np.arange(rings - 1)[:, None] * sides + (np.arange(sides) + 1) % sides; s.I = np.r_[s.I, n0 + np.stack([k, k + sides, r, r, k + sides, r + sides], -1).reshape(-1, 3)]
    near = np.repeat(1 - np.abs(u), sides); s.W = np.c_[np.r_[s.W, np.zeros((len(p), s.W.shape[1]))], np.zeros(n0 + len(p))]; s.W[n0:, i] = 1 - near; s.W[n0:, -1] = near
    N = M.copy(); N[:3, 3] = M[:3, :3] @ mid + M[:3, 3]; j['nodes'].append(dict(name='Nock', translation=[float(x) for x in mid])); node = len(j['nodes']) - 1; j['nodes'][sk['joints'][i]].setdefault('children', []).append(node); sk['joints'].append(node); s.names.append('Nock')
    sk['inverseBindMatrices'] = s.f.add(np.linalg.inv(np.concatenate([np.linalg.inv(B), N[None]])).transpose(0, 2, 1).reshape(-1, 16), 'MAT4', 5126); return int(crumb.sum()), len(p)
MENDS = dict(tide_oracle=shoulders, ossuary_archer=bowstring, kael=kael, torvald=boots, dorrin=boots, sylra=sylra, manveth=manveth, sabeth=shoes, ismere=lambda s: shoes(s, .012, .05), maelis=lambda s: shoes(s, .03, .05), eldric=lambda s: (shoes(s, .03, .055), lining(s, 'eldric-color', (26, 44, 120))))


if __name__ == '__main__':
    args = sys.argv[1:]; to = args.pop(args.index('--to') + 1) if '--to' in args else MODELS; args = [a for a in args if a != '--to']
    for hero in args:
        path = os.path.join(MODELS, hero + '.glb'); tmp = os.path.join(tempfile.gettempdir(), f'{hero}-mends.glb'); compress('--decode', path, tmp); f = File(tmp); x = f.j['asset'].setdefault('extras', {})
        if x.get('mended'): print(hero, 'is mended already')
        else: s = Skin(f); n = MENDS[hero](s); s.save(); x['mended'] = True; f.write(tmp); compress(tmp, os.path.join(to, hero + '.glb')); print(hero, 'mended', n)
        os.remove(tmp)
