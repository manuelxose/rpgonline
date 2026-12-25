"""Laying the banks' stones and timbers: a Piece gathers them, writes the GLB the game loads and its copy for the master file.

Units are cells. Blender axes: +x to the right, front -y (game +z), up +z; the origin is the middle of the cell's floor.
"""
import json
import math
import struct
from pathlib import Path

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

from sculpt import BLENDS, ROOT

MODELS = ROOT / 'apps/web/public/assets/models/environment'
NOMINAL = {}
_bank = {}


def load_banks():
    """Every light stone as arrays: a vertex per different corner, so hard edges and UV seams survive."""
    for file, slot in (('stones', 'stone'), ('timber', 'wood')):
        with bpy.data.libraries.load(str(BLENDS / f'{file}.blend')) as (src, dst):
            dst.objects = [o for o in src.objects if o.startswith('LO-')]
        for o in dst.objects:
            me = o.data
            me.calc_loop_triangles()
            n = len(me.loops)
            vi, co, no, uv = np.empty(n, np.int32), np.empty(len(me.vertices) * 3, np.float32), np.empty(n * 3, np.float32), np.empty(n * 2, np.float32)
            me.loops.foreach_get('vertex_index', vi); me.vertices.foreach_get('co', co)
            me.corner_normals.foreach_get('vector', no); me.uv_layers.active.data.foreach_get('uv', uv)
            tri = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', tri)
            full = np.hstack([co.reshape(-1, 3)[vi], no.reshape(-1, 3), uv.reshape(-1, 2)])
            _, first, inv = np.unique(full.round(5), axis=0, return_index=True, return_inverse=True)
            f = full[first]
            name = o.name[3:].split('.')[0]
            _bank[name] = (f[:, :3], f[:, 3:6], f[:, 6:8], inv.reshape(-1)[tri].reshape(-1, 3), slot)
            NOMINAL[name] = np.ptp(f[:, :3], axis=0)


WALL = np.array((0.84, 0.92, 1.02))  # the walls are of a colder quarry than what dresses them


class Piece:
    def __init__(self, name, seed=0, tone=(1, 1, 1)):
        self.name, self.rnd, self.tone = name, np.random.default_rng(seed), np.array(tone, float)
        self.parts = {}

    def add(self, slot, pos, nrm, uv, tri, col):
        self.parts.setdefault(slot, []).append((np.asarray(pos, np.float32), np.asarray(nrm, np.float32), np.asarray(uv, np.float32), np.asarray(tri, np.int32), np.asarray(col, np.float32)))

    def put(self, stone, at, size=None, turn=0.0, tilt=(0, 0), tint=1.0, jitter=0.01, bend=None, slot=None, basis=None, vary=1.0, shade=None):
        """One stone: `size` its full extents once laid, `turn` about the vertical, `tilt` about x and y, `bend(p)` shapes it last. `vary`: how far its tone may stray, `shade(p)` how it runs over it."""
        p, n, uv, tri, own = _bank[stone]
        r = self.rnd
        k = np.ones(3) if size is None else np.array(size, float) / NOMINAL[stone]
        m = np.array(basis) if basis is not None else np.array(Euler((tilt[0] + r.normal(0, jitter), tilt[1] + r.normal(0, jitter), turn + r.normal(0, jitter)), 'XYZ').to_matrix())
        q, nn = p * k, n / k
        if bend is not None:  # local shaping before it is turned into place
            q = bend(q)
        q, nn = q @ m.T, nn @ m.T
        nn /= np.linalg.norm(nn, axis=1)[:, None]
        t = (np.array(tint) if np.ndim(tint) else np.full(3, tint)) * self.tone * (1 + r.normal(0, 0.075) * vary) * (1 + r.normal(0, 0.018, 3) * vary)
        self.add(slot or own, q + np.array(at), nn, uv, tri, np.tile(t, (len(q), 1)) * (1 if shade is None else shade(p * k)[:, None]))

    def pick(self, w):
        kind, n = ('short', 3) if w < 0.4 else ('mid', 4) if w < 0.62 else ('long', 3)
        return f'{kind}_{self.rnd.integers(n)}'

    def box(self, at, size, col, slot='plain', turn=0.0):
        """Plain filling that no one looks at: mortar cores, dark hollows, light behind a grille."""
        s = np.array(size) / 2
        pos, nrm, tri = [], [], []
        for a in range(3):
            for sg in (-1, 1):
                d = np.zeros(3); d[a] = sg
                u, v = np.roll([1.0, 0, 0], a + 1), np.roll([1.0, 0, 0], a + 2)
                b = len(pos)
                for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1)): pos.append((d + u * su + v * sv) * s); nrm.append(d)
                f = [(b, b + 1, b + 2), (b, b + 2, b + 3)]
                tri += f if sg > 0 else [t[::-1] for t in f]
        c, sn = math.cos(turn), math.sin(turn); m = np.array([[c, -sn, 0], [sn, c, 0], [0, 0, 1]])
        pos, nrm = np.array(pos) @ m.T, np.array(nrm) @ m.T
        self.add(slot, pos + np.array(at), nrm, np.zeros((24, 2)), tri, np.tile(col, (24, 1)))

    def sheet(self, quad, uvs, slot, col=(1, 1, 1), n=1, shape=None):
        """A patch between four corners (counter-clockwise from the front), cut n x n; `shape(u, v)` pushes it along its normal."""
        a, b, c, d = (np.array(v, float) for v in quad)
        g = np.linspace(0, 1, n + 1); u, v = (w.ravel() for w in np.meshgrid(g, g))
        mix = lambda p, q, r, s: p[None] * ((1 - u) * (1 - v))[:, None] + q[None] * (u * (1 - v))[:, None] + r[None] * (u * v)[:, None] + s[None] * ((1 - u) * v)[:, None]
        pos = mix(a, b, c, d); face = np.cross(b - a, d - a); face /= np.linalg.norm(face)
        nrm = np.tile(face, (len(u), 1))
        if shape is not None:
            h = shape(u, v); pos += face * h[:, None]
            e = 0.02; du = (shape(u + e, v) - shape(u - e, v)) / (2 * e * np.linalg.norm(b - a)); dv = (shape(u, v + e) - shape(u, v - e)) / (2 * e * np.linalg.norm(d - a))
            nrm = nrm - ((b - a) / np.linalg.norm(b - a))[None] * du[:, None] - ((d - a) / np.linalg.norm(d - a))[None] * dv[:, None]
            nrm /= np.linalg.norm(nrm, axis=1)[:, None]
        i = np.arange((n + 1) ** 2).reshape(n + 1, n + 1)
        q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
        self.add(slot, pos, nrm, mix(*(np.array(w, float) for w in uvs)), np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]), np.tile(col, (len(u), 1)))

    # -------------------------------------------------------------- walls
    def leaf(self, x0, x1, z0, z1, face, depth=0.2, turn=0.0, hole=None, course=0.262, tooth=0.17, top=None, tint=1.0, centre=(0, 0), flush=False):
        """Bonded ashlar in the plane y = face, seen from -y. Odd courses overrun to the right by `tooth` (unless `flush`), and the
        next piece leaves them the room: joints never line up at a cell's edge. `hole(z)` is the half width of an opening about x = hole_at;
        `top(x)` the broken height of a ruined stretch. `turn` swings the whole leaf about `centre`."""
        r, tint = self.rnd, np.array(tint) * WALL
        rows = max(1, round((z1 - z0) / course)); h = (z1 - z0) / rows
        cs, sn = math.cos(turn), math.sin(turn)
        for k in range(rows):
            shift = tooth * (0, 1, 0.3, 0.75, 0.05, 0.55, 0.9)[k % 7]  # no two courses alike: a wall that ends shows broken teeth, not a comb
            a, end, cuts = x0 + shift, x1 + (0 if flush else shift), [x0 + shift]
            while end - a > 0.78:
                a += r.choice((0.32, 0.42, 0.5, 0.58, 0.68)) * r.uniform(0.92, 1.08)
                if end - a < 0.26: a = end - 0.3
                cuts.append(a)
            if end - a > 0.6 and r.random() < 0.75: cuts.append(a + (end - a) * r.uniform(0.38, 0.62))
            cuts.append(end)
            zc = z0 + (k + 0.5) * h
            for p, q in zip(cuts, cuts[1:]):
                spans = [(p, q)]
                if hole:
                    c, w = hole(z0 + k * h, z0 + (k + 1) * h)
                    if w > 0: spans = [(p, min(q, c - w)), (max(p, c + w), q)]
                for u, v in spans:
                    if v - u < 0.07: continue
                    if top is not None and zc > top((u + v) / 2) + r.uniform(-0.12, 0.12): continue
                    x, y = (u + v) / 2, face + depth / 2 + r.normal(0, 0.008)
                    x, y = centre[0] + (x - centre[0]) * cs - (y - centre[1]) * sn, centre[1] + (x - centre[0]) * sn + (y - centre[1]) * cs
                    self.put(self.pick(v - u), (x, y, zc), (v - u - 0.008, depth, h - 0.006), turn=turn, tint=tint)

    def row(self, stone, x0, x1, z, y, depth, height, turn=0.0, tint=1.0, length=0.6, flip=False, centre=(0, 0)):
        """A moulding or a coping run: the same stone laid end to end."""
        n = max(1, round((x1 - x0) / length)); w = (x1 - x0) / n
        cs, sn = math.cos(turn), math.sin(turn)
        for i in range(n):
            s = stone if isinstance(stone, str) else stone[self.rnd.integers(len(stone))]
            x, yy = x0 + (i + 0.5) * w - centre[0], y - centre[1]
            self.put(s, (centre[0] + x * cs - yy * sn, centre[1] + x * sn + yy * cs, z), (w - 0.004, depth, height), turn=turn, tint=tint, jitter=0.004)

    def arch(self, cx, z, r, thick, face, depth, tint=1.0, start=0.0, end=math.pi, pointed=0.0, count=None):
        """Voussoirs about (cx, z): inner radius r, `thick` the ring. `pointed` > 0 moves the two centres apart (a gothic arch)."""
        for side in ((0,) if not pointed else (-1, 1)):
            rr, c = r + pointed, cx - side * pointed
            a0, a1 = (start, end) if not side else ((0, math.acos(pointed / rr)) if side > 0 else (math.pi - math.acos(pointed / rr), math.pi))
            n = count or max(3, round((a1 - a0) * (rr + thick / 2) / 0.2))
            for i in range(n):
                a = a0 + (i + 0.5) * (a1 - a0) / n
                w = (rr + thick / 2) * (a1 - a0) / n
                keep = lambda q, w=w: np.column_stack([q[:, 0] * (1 + q[:, 2] / (rr + thick / 2)), q[:, 1], q[:, 2]])
                m = Matrix.Rotation(-(a - math.pi / 2), 3, 'Y')
                self.put(f'wedge_{self.rnd.integers(2)}', (c + math.cos(a) * (rr + thick / 2), face + depth / 2 + self.rnd.normal(0, 0.005), z + math.sin(a) * (rr + thick / 2)), (w + 0.012, depth, thick), basis=np.array(m), bend=keep, tint=tint)

    def shaftwork(self, x, y, z0, z1, w, tint=1.0, course=0.33):
        """A square pier in courses of one or two stones, turned at each course."""
        tint = np.array(tint) * WALL
        self.box((x, y, (z0 + z1) / 2), (w * 0.84, w * 0.84, z1 - z0 - 0.02), (0.10, 0.085, 0.07))  # its core, dark in the joints
        n = max(1, round((z1 - z0) / course)); h = (z1 - z0) / n
        for i in range(n):
            z = z0 + (i + 0.5) * h
            if i % 3 == 0: self.put('block', (x, y, z), (w, w, h - 0.006), turn=self.rnd.integers(4) * math.pi / 2, tint=tint, jitter=0.006)
            else:
                t = (i % 2) * math.pi / 2; c, s = math.cos(t), math.sin(t); k = self.rnd.uniform(-0.04, 0.04) * w
                for sg in (-1, 1):
                    l = w / 2 + sg * k; o = sg * (w / 2 - l / 2)
                    self.put(self.pick(w), (x - s * o, y + c * o, z), (w, l - 0.006, h - 0.006), turn=t, tint=tint, jitter=0.006)

    def collar(self, stone, x, y, z, w, depth, height, tint=1.0):
        """A moulding round a square pier of width w: one stone to a side, its front out."""
        for i in range(4):
            t = i * math.pi / 2; o = w / 2 + depth / 2
            self.put(stone, (x + math.sin(t) * o, y - math.cos(t) * o, z), (w + depth * 2 - 0.006 * (i % 2), depth, height), turn=t, tint=tint, jitter=0.003,
                     bend=lambda q, d=depth, ww=w: np.column_stack([q[:, 0] * (1 - np.clip((q[:, 1] / d + 0.5), 0, 1) * 2 * d / (ww + 2 * d)), q[:, 1], q[:, 2]]))

    # -------------------------------------------------------------- output
    def arrays(self):
        for slot, ps in self.parts.items():
            base, tri = 0, []
            for p in ps: tri.append(p[3] + base); base += len(p[0])
            yield slot, np.concatenate([p[0] for p in ps]), np.concatenate([p[1] for p in ps]), np.concatenate([p[2] for p in ps]), np.concatenate(tri), np.concatenate([p[4] for p in ps])

    def shade(self, by):
        """The whole piece's stone nudged in colour."""
        if by and 'stone' in self.parts: self.parts['stone'] = [(*q[:4], q[4] * np.float32(by)) for q in self.parts['stone']]

    def triangles(self): return sum(len(t) for _, _, _, _, t, _ in self.arrays())

    def write(self):
        buf, views, acc, prims, mats = bytearray(), [], [], [], []
        def data(a, kind, ctype, **kw):
            views.append(dict(buffer=0, byteOffset=len(buf), byteLength=a.nbytes)); buf.extend(a.tobytes()); buf.extend(bytes(-len(buf) % 4))
            acc.append(dict(bufferView=len(views) - 1, count=len(a), type=kind, componentType=ctype, **kw)); return len(acc) - 1
        for slot, p, n, uv, tri, col in self.arrays():
            p, n = (np.column_stack([a[:, 0], a[:, 2], -a[:, 1]]).astype('<f4') for a in (p, n))
            # tints go past 1: stored at half
            c = np.column_stack([np.clip(col * 127.5, 0, 255), np.full(len(col), 255)]).round().astype('u1')
            at = dict(POSITION=data(p, 'VEC3', 5126, min=p.min(0).tolist(), max=p.max(0).tolist()), NORMAL=data(n, 'VEC3', 5126), COLOR_0=data(c, 'VEC4', 5121, normalized=True))
            if slot not in ('plain', 'glow', 'cave', 'brass', 'blood'): at['TEXCOORD_0'] = data(np.column_stack([uv[:, 0], 1 - uv[:, 1]]).astype('<f4'), 'VEC2', 5126)
            prims.append(dict(attributes=at, indices=data(tri.astype('<u4').ravel(), 'SCALAR', 5125), material=len(mats)))
            mats.append(dict(name=slot))
        doc = dict(asset=dict(version='2.0', generator='ashes masonry'), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, name=self.name)], meshes=[dict(primitives=prims)], materials=mats, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(buf))])
        js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
        path = MODELS / f'{self.name}.glb'
        path.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(buf)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(buf), b'BIN\0') + bytes(buf))
        return path

    def to_blender(self, mats, at=(0, 0, 0), collection=None):
        """The piece as an object of the master file, a material per slot."""
        pos, nrm, uvs, tris, cols, idx, names, base = [], [], [], [], [], [], [], 0
        for i, (slot, p, n, uv, tri, col) in enumerate(self.arrays()):
            pos.append(p); nrm.append(n); uvs.append(uv); tris.append(tri + base); cols.append(col); idx += [i] * len(tri); names.append(slot); base += len(p)
        me = bpy.data.meshes.new(self.name)
        p, t = np.concatenate(pos), np.concatenate(tris)
        me.vertices.add(len(p)); me.vertices.foreach_set('co', p.ravel())
        me.loops.add(len(t) * 3); me.loops.foreach_set('vertex_index', t.ravel())
        me.polygons.add(len(t)); me.polygons.foreach_set('loop_start', np.arange(len(t)) * 3); me.polygons.foreach_set('material_index', idx)
        me.update(calc_edges=True)
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.concatenate(uvs)[t.ravel()].ravel())
        me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.column_stack([np.concatenate(cols), np.ones(len(p))]).astype(np.float32).ravel())
        me.normals_split_custom_set_from_vertices(np.concatenate(nrm))
        for s in names: me.materials.append(mats[s])
        o = bpy.data.objects.new(self.name, me); o.location = at
        (collection or bpy.context.scene.collection).objects.link(o)
        return o


def materials():
    """The slots as Blender materials, from the maps the game uses."""
    from stones import from_maps
    out = {}
    for slot, bank in (('stone', 'stone'), ('wood', 'wood')):
        m = bpy.data.materials.new(slot); m.use_nodes = True; m['tinted'] = 1; from_maps(m, bank); out[slot] = m
    def simple(name, image=None, glow=0.0):
        m = bpy.data.materials.new(name); m.use_nodes = True
        n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; b.inputs['Roughness'].default_value = 0.85
        c = n.new('ShaderNodeVertexColor'); c.layer_name = 'Color'; col = c.outputs[0]
        if image:
            t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(str(ROOT / f'apps/web/public/assets/textures/masonry/{image}.webp'), check_existing=True)
            x = n.new('ShaderNodeMix'); x.data_type, x.blend_type = 'RGBA', 'MULTIPLY'; x.inputs[0].default_value = 1
            l.new(t.outputs[0], x.inputs[6]); l.new(col, x.inputs[7]); col = x.outputs[2]
        l.new(col, b.inputs['Base Color'])
        if glow: l.new(col, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = glow
        out[name] = m
    simple('plain'); simple('glow', glow=6.0); simple('cloth', 'cloth'); simple('ceremonial', 'pave-ceremonial-color'); simple('rock', 'rock'); simple('cave', 'rock'); simple('brass'); simple('blood')
    for name, metal, rough in (('brass', 0.9, 0.35), ('blood', 0.0, 0.12)): b = out[name].node_tree.nodes['Principled BSDF']; b.inputs['Metallic'].default_value, b.inputs['Roughness'].default_value = metal, rough
    def like(name, of, **kw):  # the crucible pact's: cast iron, copper gone green, blown glass and what bubbles in it
        m = out[of].copy(); m.name = name; b = m.node_tree.nodes['Principled BSDF']; out[name] = m
        for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    like('iron', 'brass', Metallic=0.55, Roughness=0.42); like('copper', 'brass', Metallic=0.55, Roughness=0.42); like('glass', 'brass', Metallic=0, Roughness=0.05, Transmission_Weight=1, IOR=1.12); like('fluid', 'glow', Emission_Strength=0.9)
    return out
