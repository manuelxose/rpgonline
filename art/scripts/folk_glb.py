"""Skeleton, clips and GLB of the people of Saradyn. Plain numpy: the rest pose of the heroes' rig (clip_rig.py) is written straight into the file."""
import json, struct
import numpy as np
from clip_rig import OFF, PARENT, euler, quat, rot as turn_axis, turn
from folk_pose import unit

GL = np.array([[1., 0, 0], [0, 0, 1], [0, -1, 0]])  # Blender → glTF axes
HERO = {**PARENT, 'Nock': 'WeaponL', 'Arrow': 'Nock'}
V = lambda *a: np.array(a, float)


class Skeleton:
    """`P`, `R`: joints and turns of the pose the mesh was dressed in (folk_pose), which is the bind pose here. `more`: {bone: (parent, place)}."""
    def __init__(s, P, R, size, floor=0., more=None, drop=()):
        s.size, s.floor, s.R0 = size, floor, R; s.parent = {b: p for b, p in HERO.items() if b not in drop}; at = dict(P); n, h, p = P['Neck'], P['Head'], P['Pelvis']
        at.update(Skirt=p - V(0, 0, .02), Cape=n + V(0, .085, -.05), Hem=n + V(0, .14, -.27), Hair=h + V(0, .03, .1), Locks=h + V(0, .09, .0)); at.setdefault('WeaponL', P['HandL']); at.setdefault('WeaponR', P['HandR']); at['Nock'] = at['Arrow'] = at['WeaponL']
        for b, (q, x) in (more or {}).items(): s.parent[b] = q; at[b] = x
        s.at = {b: GL @ (np.asarray(at[b]) - V(0, 0, floor)) * size for b in s.parent}; s.rest = {b: np.eye(3) for b in s.parent}
        for S in 'RL':
            for b, c in {'Clavicle': 'Arm', 'Arm': 'Forearm', 'Forearm': 'Hand', 'Thigh': 'Shin', 'Shin': 'Foot'}.items(): s.rest[b + S] = turn(unit(OFF[c + S]), unit(s.at[c + S] - s.at[b + S]))
            s.rest['Hand' + S] = s.rest['Forearm' + S]
        s.order = []
        def go(b): s.order.append(b); [go(c) for c, q in s.parent.items() if q == b]
        go('Pelvis'); s.ix = {b: i for i, b in enumerate(s.order)}
    def world(s, R, P, extra=None):
        """Turns of every bone in glTF axes, from a solved pose. extra: {bone: turn in its parent's frame, or ('world', turn)}."""
        G = {}
        for b in s.order:
            e = (extra or {}).get(b); q = s.parent[b]
            if isinstance(e, tuple): G[b] = e[1]
            elif e is not None: G[b] = G[q] @ e
            elif b in R: G[b] = GL @ R[b] @ s.R0[b].T @ GL.T @ s.rest[b]
            else: G[b] = G[q] @ s.rest[q].T @ s.rest[b]
        return G
    def places(s, G, pelvis):
        X = {}
        for b in s.order: q = s.parent[b]; X[b] = GL @ (pelvis - V(0, 0, s.floor)) * s.size if q is None else X[q] + G[q] @ s.rest[q].T @ (s.at[b] - s.at[q])
        return X
    def local(s, G): return {b: G[b] if s.parent[b] is None else G[s.parent[b]].T @ G[b] for b in s.order}


def spring(target, fps, stiff=60., damp=7., loop=True):
    """Follows `target` (frames × n) late and with a bounce, as cloth and lanterns do."""
    x = target[0].copy() * 1.; v = x * 0; out = []; n = len(target) - (1 if loop else 0); sub = 4; h = 1 / fps / sub
    for r in range(4 if loop else 1):
        out = []
        for i in range(n):
            out.append(x.copy())
            for _ in range(sub): v += ((target[i] - x) * stiff - v * damp) * h; x = x + v * h
    return np.array(out + ([out[0]] if loop else []))


def write(path, name, skel, prims, materials, images, clips):
    """prims: [dict(pos, nor, uv, tri, W (over skel.order), mat)] · materials: glTF dicts · images: [bytes, …] png · clips: {name: (times, {bone: [quat]}, [pelvis])}."""
    B = bytearray(); views, acc = [], []
    def put(a, kind, comp, target=None, bounds=False):
        a = np.ascontiguousarray(a); B.extend(b'\0' * (-len(B) % 4)); v = dict(buffer=0, byteOffset=len(B), byteLength=a.nbytes); B.extend(a.tobytes())
        if target: v['target'] = target
        views.append(v); d = dict(bufferView=len(views) - 1, componentType=comp, count=len(a), type=kind)
        if bounds: d['min'], d['max'] = np.atleast_1d(a.min(0)).tolist(), np.atleast_1d(a.max(0)).tolist()
        acc.append(d); return len(acc) - 1
    nodes = []
    for b in skel.order: q = skel.parent[b]; r = skel.rest[b] if q is None else skel.rest[q].T @ skel.rest[b]; t = skel.at[b] if q is None else skel.rest[q].T @ (skel.at[b] - skel.at[q]); nodes.append(dict(name=b, rotation=[float(x) for x in quat(r)], translation=[float(x) for x in t]))
    for b in skel.order:
        c = [skel.ix[k] for k in skel.order if skel.parent[k] == b]
        if c: nodes[skel.ix[b]]['children'] = c
    ibm = []
    for b in skel.order: m = np.eye(4); m[:3, :3] = skel.rest[b].T; m[:3, 3] = -skel.rest[b].T @ skel.at[b]; ibm.append(m.T)
    skin = dict(joints=list(range(len(skel.order))), inverseBindMatrices=put(np.array(ibm, np.float32), 'MAT4', 5126), skeleton=0); P = []
    for p in prims:
        W = np.asarray(p['W'], float); top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w /= w.sum(1, keepdims=True); q = np.round(w * 65535).astype(int); q[:, 0] += 65535 - q.sum(1); top = np.where(q > 0, top, 0)
        P.append(dict(attributes=dict(POSITION=put(p['pos'].astype(np.float32), 'VEC3', 5126, 34962, True), NORMAL=put(p['nor'].astype(np.float32), 'VEC3', 5126, 34962), TEXCOORD_0=put(p['uv'].astype(np.float32), 'VEC2', 5126, 34962), JOINTS_0=put(top.astype(np.uint8), 'VEC4', 5121, 34962), WEIGHTS_0=put(q.astype(np.uint16), 'VEC4', 5123, 34962)), indices=put(p['tri'].astype(np.uint32).ravel(), 'SCALAR', 5125, 34963), material=p['mat']))
        for k in ('WEIGHTS_0',): acc[P[-1]['attributes'][k]]['normalized'] = True
    nodes.append(dict(name=name, mesh=0, skin=0)); nodes.append(dict(name=name + 'Rig', children=[0])); anim = []
    for n, (t, Q, pel) in clips.items():
        ti = put(np.asarray(t, np.float32), 'SCALAR', 5126, None, True); S, H = [], []
        for b, q in Q.items():
            q = np.array(q)
            for i in range(1, len(q)):
                if q[i] @ q[i - 1] < 0: q[i] = -q[i]
            S.append(dict(input=ti, output=put(q.astype(np.float32), 'VEC4', 5126), interpolation='LINEAR')); H.append(dict(sampler=len(S) - 1, target=dict(node=skel.ix[b], path='rotation')))
        S.append(dict(input=ti, output=put(np.asarray(pel, np.float32), 'VEC3', 5126), interpolation='LINEAR')); H.append(dict(sampler=len(S) - 1, target=dict(node=0, path='translation'))); anim.append(dict(name=n, samplers=S, channels=H))
    I = []
    for d in images: B.extend(b'\0' * (-len(B) % 4)); views.append(dict(buffer=0, byteOffset=len(B), byteLength=len(d))); B.extend(d); I.append(dict(bufferView=len(views) - 1, mimeType='image/png'))
    J = dict(asset=dict(version='2.0', generator='ASHES folk_rig.py'), scene=0, scenes=[dict(name=name, nodes=[len(nodes) - 2, len(nodes) - 1])], nodes=nodes, meshes=[dict(name=name, primitives=P)], skins=[skin], materials=materials, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(B))])
    if anim: J['animations'] = anim
    if I: J.update(images=I, samplers=[dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)], textures=[dict(source=i, sampler=0) for i in range(len(I))])
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); B.extend(b'\0' * (-len(B) % 4))
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(B)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B))
