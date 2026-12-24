"""The goblin archer: the approved mesh on joints measured on it, a bow that bends, an arrow that comes from the quiver, and its own clips.

    python -B art/scripts/goblin_archer.py extract <plain.glb>   # once: mesh and texture of the first figure → art/blender/caravana/goblin_archer_src.*
    python -B art/scripts/goblin_archer.py build [out.glb] [--raw]
    pnpm blender art/scripts/beast_blend.py -- <glb> art/blender/caravana/goblin_archer.blend   # editable copy

The clips are in goblin_motion.py; the pose language, in beast_motion.py. glTF axes: +Y up, +Z forward, +X its left.
"""
import os, sys, subprocess, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from beast_sdf import V, unit
from beast_paint import noise, encode, write_glb
from goblin_motion import JOINTS, BOW, GAITS, J, clips, bow_frame

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); SRC = os.path.join(ROOT, 'art/blender/caravana/goblin_archer_src')
BONES = list(JOINTS); at = {b: i for i, b in enumerate(BONES)}
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
mix = lambda a, b, t: a + (b - a) * np.asarray(t)[..., None]


def skin(P, T):
    """Weights by capsules along the bones, smoothed over the surface; what hangs from the back stays with the back."""
    cap = dict(Pelvis=(J['Pelvis'] + V(0, -.05, 0), J['Spine'], .085), Spine=(J['Spine'], J['Chest'], .09), Chest=(J['Chest'], J['Neck'] + V(0, -.03, 0), .10), Neck=(J['Neck'] + V(0, -.01, 0), J['Head'], .055), Head=(J['Head'] + V(0, .01, 0), J['Head'] + V(0, .11, .01), .09))
    for s, k in (('L', 1), ('R', -1)):
        cap.update({'Clavicle' + s: (J['Clavicle' + s], J['Arm' + s], .05), 'Arm' + s: (J['Arm' + s], J['Forearm' + s], .030), 'Forearm' + s: (J['Forearm' + s], J['Hand' + s], .028), 'Hand' + s: (J['Hand' + s], J['Fingers' + s], .024), 'Fingers' + s: (J['Fingers' + s], J['Fingers' + s] + V(k * .004, -.07, 0), .018),
                    'Thigh' + s: (J['Thigh' + s], J['Shin' + s], .062), 'Shin' + s: (J['Shin' + s], J['Foot' + s], .036), 'Foot' + s: (J['Foot' + s], J['Toes' + s], .034), 'Toes' + s: (J['Toes' + s], J['Toes' + s] + V(k * .01, 0, .05), .03)})
    W = np.zeros((len(P), len(BONES)), np.float32)
    for b, (a, e, r) in cap.items():
        u = np.clip((P - a) @ (e - a) / ((e - a) @ (e - a)), 0, 1); d = np.linalg.norm(P - a - u[:, None] * (e - a), axis=1) - r
        side = 0 if b[-1] not in 'LR' or b == 'Pelvis' else 1 if b[-1] == 'L' else -1; W[:, at[b]] = np.where(side * P[:, 0] < -.012, 0, np.exp(-np.maximum(d, -.02) / .014)) if side else np.exp(-np.maximum(d, -.02) / .014)
    arm = [at[n + s] for n in ('Arm', 'Forearm', 'Hand', 'Fingers') for s in 'LR']; ax = np.abs(P[:, 0]); y = P[:, 1]
    inner = ax < np.interp(y, [.35, .47, .567, .66, .72], [.205, .200, .150, .108, .090]); W[np.ix_(inner, arm)] = 0          # pouches and jerkin beside a hanging arm
    outer = (ax > np.interp(y, [.35, .47, .567, .64, .68], [.215, .210, .160, .125, .20])) & (y < .68); body = [at[n] for n in ('Pelvis', 'Spine', 'Chest', 'ClavicleL', 'ClavicleR', 'ThighL', 'ThighR')]; W[np.ix_(outer, body)] = 0
    W[np.ix_(y > .79, arm)] = 0; W[np.ix_(y < .80, [at['Head']])] = 0
    # welded copies of a point must move together
    _, first, inv = np.unique(np.round(P * 20000).astype(int), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); w = np.zeros((len(first), len(BONES)), np.float32); np.add.at(w, inv, W); w /= np.maximum(w.sum(1, keepdims=True), 1e-9); f = inv[T]; e = np.unique(np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1), axis=0)
    for _ in range(5): s, n = w.copy(), np.ones(len(w), np.float32); np.add.at(s, e[:, 0], w[e[:, 1]]); np.add.at(s, e[:, 1], w[e[:, 0]]); np.add.at(n, e[:, 0], 1); np.add.at(n, e[:, 1], 1); w = s / n[:, None]
    W = w[inv]; quiver = (P[:, 2] < -.062) & (P[:, 0] < .02) & (P[:, 1] > .56) & (P[:, 1] < .90) & (P[:, 0] > -.23); W[quiver] = 0; W[quiver, at['Chest']] = 1
    return W


def tube(pts, rad, sides, u0, u1, v0, v1, flat=1., side=(1, 0, 0)):
    pts = np.array(pts, float); n = len(pts); t = unit(np.gradient(pts, axis=0)); e = np.array(side, float); P, N, U = [], [], []
    for i in range(n):
        e = unit(e - t[i] * (e @ t[i])); g = np.cross(t[i], e)
        for k in range(sides + 1): a = 2 * np.pi * k / sides; d = e * np.cos(a) * flat + g * np.sin(a); P.append(pts[i] + d * rad[i]); N.append(unit(e * np.cos(a) / flat + g * np.sin(a))); U.append((u0 + (u1 - u0) * k / sides, v0 + (v1 - v0) * i / (n - 1)))
    T = np.array([q for i in range(n - 1) for k in range(sides) for a, b in ((i * (sides + 1) + k, (i + 1) * (sides + 1) + k),) for q in ((a, a + 1, b), (a + 1, b + 1, b))]); P, N = np.array(P), np.array(N); a = P[T]; f = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
    if (f * N[T[:, 0]]).sum() < 0: T = T[:, ::-1]
    return dict(P=P, N=N, UV=np.array(U), T=T)


def gear():
    """Bow, string and arrow at rest. The gear texture runs in columns: wood, hide wrap, bone, string, shaft, iron, feather."""
    parts = []; C = dict(wood=(0, .30), hide=(.31, .45), bone=(.46, .56), string=(.57, .62), shaft=(.63, .70), iron=(.71, .82), feather=(.83, 1)); O, R = J['WeaponL'], bow_frame()          # R: columns side, up, forward of the bow
    def put(g, w): g['P'] = g['P'] if w.get('world') else O + g['P'] @ R.T; g['N'] = g['N'] if w.get('world') else g['N'] @ R.T; W = np.zeros((len(g['P']), len(BONES)), np.float32); w = {k: v for k, v in w.items() if k != 'world'}; [W.__setitem__((slice(None), at[b]), v) for b, v in w.items()]; g['W'] = W / W.sum(1, keepdims=True); parts.append(g)
    for k, (a, b) in ((1, ('BowU1', 'BowU2')), (-1, ('BowD1', 'BowD2'))):
        s = np.linspace(0, 1, 15); y = np.interp(s, np.linspace(0, 1, len(BOW['y'])), BOW['y']); z = np.interp(y, BOW['y'], BOW['z']); z = np.convolve(np.pad(z, 1, 'edge'), [.25, .5, .25], 'valid'); knots = .0012 * np.sin(s * 37 + k) + .0008 * np.sin(s * 61)
        g = tube(np.stack([knots, k * y, z], 1), np.interp(s, [0, .12, .5, .9, 1], [.0125, .0135, .0105, .0062, .0045]) + knots * .5, 7, *C['wood'], .02, .98, .72, (0, 0, 1)); h = np.repeat(y, 8); one, two = np.clip((h - .025) / .04, 0, 1), np.clip((h - BOW['p2'] + .03) / .06, 0, 1); put(g, {'WeaponL': 1 - one, a: one * (1 - two), b: one * two})
        tip = np.array([0, k * BOW['y'][-2], BOW['z'][-2]]); put(tube([tip + (0, -k * .006, .001), tip + (0, k * .006, -.001)], [.0085, .0085], 6, *C['hide'], .1, .3), {b: 1})
        nk = V(0, 0, BOW['z'][-2]); st = tube([tip, nk], [.0013, .0013], 4, *C['string'], 0, 1); w = np.repeat([0., 1.], 5); put(st, {b: 1 - w, 'Nock': w})
    put(tube([(0, -.034, BOW['z'][0]), (0, -.012, BOW['z'][0]), (0, .012, BOW['z'][0]), (0, .034, BOW['z'][0])], [.0145, .0165, .0165, .0145], 8, *C['hide'], 0, 1), {'WeaponL': 1})
    for i, (dx, L) in enumerate(((.006, .055), (-.008, .040))): put(tube([(dx, -.036, .006), (dx * 1.6, -.036 - L * .5, .012), (dx * 1.8, -.036 - L, .008)], [.0035, .0052, .0015], 5, *(C['bone'] if i else C['feather']), 0, 1, .5), {'WeaponL': 1})       # a fang and a feather hung from the grip
    A = J['Arrow']; L = BOW['arrow']; w = dict(Arrow=1, world=1); put(tube([A + V(0, 0, z) for z in (0, L * .5, L - .03)], [.0034] * 3, 5, *C['shaft'], 0, 1), dict(w))
    put(tube([A + V(0, 0, L + d) for d in (-.045, -.034, -.020, .012)], [.0042, .0135, .0105, .0003], 6, *C['iron'], 0, 1, .28), dict(w))
    for i in range(3):
        a = i * 2.0944 + .5; d = V(np.cos(a), np.sin(a), 0); n = np.cross(d, V(0, 0, 1)); q = np.array([A + d * .003 + V(0, 0, .012), A + d * .019 + V(0, 0, .004), A + d * .016 + V(0, 0, .058), A + d * .003 + V(0, 0, .078)]); u0, u1 = C['feather']; uv = np.array([(u0 + .01, 0), (u1, .05), (u1, .8), (u0 + .01, 1)])
        for m in (1, -1): put(dict(P=q.copy(), N=np.tile(n * m, (4, 1)), UV=uv.copy(), T=np.array([(0, 1, 2), (0, 2, 3)])[:, ::m]), dict(w))
    n = np.cumsum([0] + [len(p['P']) for p in parts]); g = {k: np.concatenate([p[k] for p in parts]) for k in ('P', 'N', 'UV', 'W')}; g['T'] = np.concatenate([p['T'] + o for p, o in zip(parts, n)]); return g


def gear_texture(w=256, h=256):
    v, u = np.mgrid[0:h, 0:w]; u, v = u / w, v / h; nz = lambda a, b, s=0: noise(np.stack([u * a, v * b, u * 0 + s * 7.3], -1).reshape(-1, 3), s).reshape(u.shape); c = np.zeros((h, w, 3), np.float32)
    def fill(a, b, col): m = (u >= a - .004) & (u < b + .004); c[m] = col[m]
    fill(0, .30, mix(rgb('#2a1a10'), rgb('#7a5433'), .65 * nz(70, 9) + .35 * nz(160, 40, 1)) * (.75 + .35 * nz(12, 7, 2))[..., None]); fill(.305, .455, mix(rgb('#2b1d14'), rgb('#6d4a2e'), nz(60, 60, 3)) * (.55 + .45 * np.abs(np.sin(v * 40 + u * 20)))[..., None]); fill(.455, .565, mix(rgb('#8a7550'), rgb('#d8c79c'), nz(60, 20, 4)))
    fill(.565, .625, mix(rgb('#8d8064'), rgb('#c9bd9d'), nz(300, 90, 5))); fill(.625, .705, mix(rgb('#4b3420'), rgb('#8f6d45'), nz(120, 12, 6))); fill(.705, .825, mix(rgb('#33302d'), rgb('#8b8781'), nz(80, 50, 7)) * (.7 + .5 * nz(20, 20, 8))[..., None]); fill(.825, 1.01, mix(rgb('#4a3f33'), rgb('#cdbfa3'), .5 * nz(30, 160, 9) + .5 * (v % .33 < .22)))
    return c


def extract(path):
    """Mesh in the world pose of its old rig, centred, with nothing of the old bow or bones."""
    import json, struct; b = open(path, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]; j = json.loads(b[20:20 + n]); o = 28 + n; ct = {5121: 'u1', 5123: 'u2', 5125: 'u4', 5126: 'f4', 5120: 'i1', 5122: 'i2'}; nc = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(ct[a['componentType']]); c = nc[a['type']]; st = v.get('byteStride', t.itemsize * c); off = o + v.get('byteOffset', 0) + a.get('byteOffset', 0); x = np.lib.stride_tricks.as_strided(np.frombuffer(b, 'u1', offset=off), (a['count'], t.itemsize * c), (st, 1)).copy().view(t).reshape(-1, c); return x.astype('f4') / np.iinfo(t).max if a.get('normalized') else x
    par = {c: i for i, d in enumerate(j['nodes']) for c in d.get('children', [])}
    def mat(d): x, y, z, w = d.get('rotation', [0, 0, 0, 1]); M = np.eye(4); M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(d.get('scale', [1, 1, 1])); M[:3, 3] = d.get('translation', [0, 0, 0]); return M
    world = lambda i: (world(par[i]) if i in par else np.eye(4)) @ mat(j['nodes'][i]); sk = j['skins'][0]; IB = acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); JM = np.array([world(i) @ m for i, m in zip(sk['joints'], IB)]); p = j['meshes'][0]['primitives'][0]; a = p['attributes']
    P, N = acc(a['POSITION']), acc(a['NORMAL']); M = np.einsum('nk,nkij->nij', acc(a['WEIGHTS_0']), JM[acc(a['JOINTS_0']).astype(int)]); P = np.einsum('nij,nj->ni', M[:, :3, :3], P) + M[:, :3, 3]; N = unit(np.einsum('nij,nj->ni', M[:, :3, :3], N)); P = P - [.034, P[:, 1].min(), .015]
    np.savez_compressed(SRC + '.npz', P=P.astype('f4'), N=N.astype('f4'), T=acc(p['indices']).reshape(-1, 3).astype('u2'), UV=acc(a['TEXCOORD_0'])); v = j['bufferViews'][j['images'][0]['bufferView']]; q = o + v.get('byteOffset', 0); open(SRC + '.webp', 'wb').write(b[q:q + v['byteLength']]); print(len(P), 'vertices,', os.path.getsize(SRC + '.npz'), 'bytes')


def main(cmd, *rest):
    if cmd == 'extract': return extract(rest[0])
    d = np.load(SRC + '.npz'); P, T = d['P'].astype(float), d['T'].astype(int); W = skin(P, T); body = dict(P=P, N=d['N'], UV=d['UV'] * [1, -1] + [0, 1], T=T, W=W, material=0); g = dict(gear(), material=1)
    for p in (body, g): j = np.argsort(-p['W'], 1)[:, :4]; w = np.take_along_axis(p['W'], j, 1); w[w < .02] = 0; p['J'], p['W'] = j, w / w.sum(1, keepdims=True)
    mats = [dict(name='GoblinHide', doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), roughnessFactor=.88, metallicFactor=0)), dict(name='GoblinBow', pbrMetallicRoughness=dict(baseColorTexture=dict(index=1), roughnessFactor=.7, metallicFactor=0))]
    out = next((r for r in rest if r.endswith('.glb')), os.path.join(ROOT, 'apps/web/public/assets/models/characters/goblin_archer.glb')); write_glb(out, JOINTS, [body, g], [open(SRC + '.webp', 'rb').read(), encode(gear_texture(), 86)[0]], mats, clips((body['P'], body['J'], body['W'])), {n: v for n, (_, v) in GAITS.items()}); print('TRIS', len(T), len(g['T']))
    if '--raw' not in rest: subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), out], check=True, shell=os.name == 'nt', stderr=subprocess.DEVNULL)
    print(out, os.path.getsize(out))


if __name__ == '__main__': main(*sys.argv[1:])
