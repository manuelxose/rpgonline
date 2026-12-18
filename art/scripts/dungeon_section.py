"""Ossuary wall: original modular dungeon section for the Crypt entrance (north wall, cells x=4..6, y=11).

    pnpm blender art/scripts/dungeon_section.py            # build, bake, export, self-check
    pnpm blender art/scripts/dungeon_section.py --preview  # also renders test-results/dungeon/*.png
    ... --no-optimize                                     # keep Blender's WebP GLB (skip tools/optimize-glb.mjs)

Writes the editable source art/blender/environment/ossuary_wall.blend (baked images packed inside) and the
runtime asset apps/web/public/assets/models/environment/ossuary_wall.glb (nodes LOD0 and LOD1).
Units: 1 Blender unit = 1 game cell. Origin = west end of the wall's inner face, at floor level.
Blender +X = game +x, Blender -Y = game +z (into the room), +Z = up. Game walls are 1.25 tall and opaque,
so every part sits in front of the wall face (y <= 0) and below the crown (z < 1.25).
"""
import math, random, subprocess, sys, time
from pathlib import Path

import bmesh, bpy, numpy as np
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
BLEND = ROOT / 'art/blender/environment/ossuary_wall.blend'
GLB = ROOT / 'apps/web/public/assets/models/environment/ossuary_wall.glb'
PREVIEW = ROOT / 'test-results/dungeon'
TEX = 1024
rng = random.Random(1311)  # deterministic: same script, same asset

# ------------------------------------------------------------------ geometry helpers
def mesh_obj(name, bm, mat):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def block(bm, x0, x1, y0, y1, z0, z1, bevel=0.006, seg=2):
    """Axis-aligned stone block with chamfered edges (the edges catch light and baked wear)."""
    geom = bmesh.ops.create_cube(bm, size=1)['verts']
    for v in geom:
        v.co = Vector(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0)))
    if bevel:
        edges = list({e for v in geom for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=min(bevel, (x1 - x0) / 3, (z1 - z0) / 3), segments=seg, affect='EDGES', profile=0.6)


def wedge(bm, a0, a1, r0, r1, cx, cz, y0, y1):
    """Voussoir: the ring sector between angles a0..a1 and radii r0..r1 of an arch centred at (cx, cz)."""
    pts = [(r * math.cos(a), r * math.sin(a)) for r, a in ((r0, a0), (r1, a0), (r1, a1), (r0, a1))]
    vs = [bm.verts.new((cx + px, y, cz + pz)) for y in (y0, y1) for px, pz in pts]
    for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
        bm.faces.new([vs[i] for i in f])
    bmesh.ops.bevel(bm, geom=[e for e in bm.edges if all(v in vs for v in e.verts)], offset=0.004, segments=1, affect='EDGES')


def template(name, build):
    bm = bmesh.new(); build(bm)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return me


def sphere(bm, r, loc, scale=(1, 1, 1), seg=12, rings=8):
    m = Matrix.Translation(loc) @ Matrix.Diagonal((*scale, 1))
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r, matrix=m)


def skull_mesh():
    """Cranium with sockets, nasal cavity, cheekbones and jaw, facing -Y. About 9 cm long (1 cell = ~2 m)."""
    def build(bm):
        sphere(bm, 0.042, (0, 0.006, 0.008), (0.84, 1.08, 0.92), 12, 8)      # cranium, narrow at the temples
        sphere(bm, 0.011, (0, -0.031, 0.013), (2.6, 0.75, 0.45), 10, 6)      # brow ridge
        for x in (-0.024, 0.024):
            sphere(bm, 0.008, (x, -0.03, -0.011), (1.0, 1.2, 0.7), 8, 6)       # cheekbones
        sphere(bm, 0.03, (0, -0.022, -0.016), (1.05, 0.8, 0.75), 8, 6)       # face / maxilla
        block(bm, -0.016, 0.016, -0.038, -0.012, -0.047, -0.035, 0.003)       # jaw
    me = template('skull', build)
    ob = bpy.data.objects.new('skull_tmp', me); bpy.context.scene.collection.objects.link(ob)
    cut = bmesh.new()
    for x in (-0.016, 0.016):
        sphere(cut, 0.0125, (x, -0.04, 0.0), (1, 1, 0.9), 10, 7)              # eye sockets
    sphere(cut, 0.007, (0, -0.048, -0.016), (0.8, 1, 1.3), 8, 6)              # nasal cavity
    block(cut, -0.017, 0.017, -0.05, -0.03, -0.0345, -0.0325, 0)               # tooth line between jaw and maxilla
    cutter = bpy.data.objects.new('cutter', bpy.data.meshes.new('cutter')); cut.to_mesh(cutter.data); cut.free()
    bpy.context.scene.collection.objects.link(cutter)
    # The shells overlap: fuse them into one closed surface first, or the boolean drops the spheres.
    fuse = ob.modifiers.new('fuse', 'REMESH'); fuse.mode = 'VOXEL'; fuse.voxel_size = 0.0035; fuse.use_smooth_shade = True
    mod = ob.modifiers.new('sockets', 'BOOLEAN'); mod.operation = 'DIFFERENCE'; mod.object = cutter; mod.solver = 'EXACT'
    dec = ob.modifiers.new('budget', 'DECIMATE'); dec.ratio = 0.07  # remesh is dense: ~400 tris per skull
    out = applied(ob, 'skull')
    for o in (ob, cutter): bpy.data.objects.remove(o)
    return out


def bone_mesh():
    """Long bone end-on: shaft running back into the niche, femur head and condyle facing the viewer."""
    def build(bm):
        bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.0085, radius2=0.0105, depth=0.085,
                              matrix=Matrix.Translation((0, -0.035, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
        sphere(bm, 0.0135, (-0.006, -0.078, 0.002), (1, 0.85, 0.95), 7, 5)
        sphere(bm, 0.011, (0.008, -0.075, -0.003), (1, 0.8, 0.9), 6, 4)
    return template('bone', build)


def applied(ob, name):
    """Mesh with modifiers applied, via the evaluated depsgraph (no operator context needed)."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    me.name = name
    return me


def scatter(mesh, mat, name, placements):
    """One object holding jittered copies of a template mesh (merged: one draw per material in game)."""
    bm = bmesh.new()
    for loc, rz, rx, s in placements:
        m = Matrix.Translation(loc) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Scale(s, 4)
        tmp = mesh.copy(); tmp.transform(m); bm.from_mesh(tmp); bpy.data.meshes.remove(tmp)
    return mesh_obj(name, bm, mat)


# ------------------------------------------------------------------ materials (procedural, baked later)
def node_mat(name):
    mat = bpy.data.materials.new(name); mat.use_nodes = True
    return mat, mat.node_tree.nodes, mat.node_tree.links, mat.node_tree.nodes['Principled BSDF']


def weathered(name, dark, light, rough, scale, wear):
    """Stone/bone look: value noise, darker crevices, worn pale edges (Cycles pointiness) and pitted bump."""
    mat, n, l, bsdf = node_mat(name)
    coord = n.new('ShaderNodeTexCoord')
    noise = n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = scale; noise.inputs['Detail'].default_value = 9
    l.new(coord.outputs['Object'], noise.inputs['Vector'])
    vor = n.new('ShaderNodeTexVoronoi'); vor.inputs['Scale'].default_value = scale * 3.5
    l.new(coord.outputs['Object'], vor.inputs['Vector'])
    ramp = n.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*dark, 1); ramp.color_ramp.elements[1].color = (*light, 1)
    l.new(noise.outputs['Fac'], ramp.inputs['Fac'])
    geo = n.new('ShaderNodeNewGeometry')
    edge = n.new('ShaderNodeMapRange'); edge.inputs['From Min'].default_value = 0.55; edge.inputs['From Max'].default_value = 0.65
    edge.inputs['To Max'].default_value = 0.5  # only sharp convex edges wear; pointiness sits above 0.5 on most bevelled faces
    l.new(geo.outputs['Pointiness'], edge.inputs['Value'])
    worn = n.new('ShaderNodeMix'); worn.data_type = 'RGBA'; worn.blend_type = 'SCREEN'
    l.new(edge.outputs['Result'], worn.inputs['Factor']); worn.inputs['Factor'].default_value = 0
    l.new(ramp.outputs['Color'], worn.inputs['A']); worn.inputs['B'].default_value = (wear * 0.8, wear * 0.66, wear * 0.48, 1)  # warm dust, like the Crypt's limestone
    ao = n.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 0.03; ao.samples = 16
    grime = n.new('ShaderNodeMix'); grime.data_type = 'RGBA'; grime.blend_type = 'MULTIPLY'
    l.new(worn.outputs['Result'], grime.inputs['A']); l.new(ao.outputs['AO'], grime.inputs['B'])
    grime.inputs['Factor'].default_value = 0.65
    l.new(grime.outputs['Result'], bsdf.inputs['Base Color'])
    rr = n.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = rough - 0.08; rr.inputs['To Max'].default_value = min(1, rough + 0.08)
    l.new(noise.outputs['Fac'], rr.inputs['Value']); l.new(rr.outputs['Result'], bsdf.inputs['Roughness'])
    bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.55; bump.inputs['Distance'].default_value = 0.006
    pits = n.new('ShaderNodeMath'); pits.operation = 'MULTIPLY_ADD'
    l.new(vor.outputs['Distance'], pits.inputs[0]); pits.inputs[1].default_value = 0.6; l.new(noise.outputs['Fac'], pits.inputs[2])
    l.new(pits.outputs['Value'], bump.inputs['Height']); l.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def flat(name, color, rough, emission=None, strength=0.0):
    mat, n, l, bsdf = node_mat(name)
    bsdf.inputs['Base Color'].default_value = (*color, 1); bsdf.inputs['Roughness'].default_value = rough
    if emission:
        bsdf.inputs['Emission Color'].default_value = (*emission, 1); bsdf.inputs['Emission Strength'].default_value = strength
    return mat


# ------------------------------------------------------------------ the section
FACE = 0.0          # wall face
BAYS = (0.5, 1.5, 2.5)
PILASTERS = (0.11, 1.0, 2.0, 2.89)  # abacus (±0.11) stays inside the 3 cells
SILL, SPRING, R_IN, R_OUT, HALF = 0.16, 0.6, 0.27, 0.355, 0.27


def half_width(z):
    """Half width of a niche opening at height z (straight jambs, round arch above SPRING)."""
    return HALF if z <= SPRING else math.sqrt(max(0.0, R_IN ** 2 - (z - SPRING) ** 2))


def ashlar(bm, x0, x1, z0, z1, course=0.118, joint=0.008):
    """Coursed cut stone in running bond; skips what the niches and pilasters hide."""
    z, row = z0, 0
    while z < z1 - 0.02:
        h = min(course, z1 - z)
        x = x0 - (rng.uniform(0.06, 0.14) if row % 2 else 0)
        while x < x1:
            w = rng.uniform(0.17, 0.31)
            a, b = max(x, x0), min(x + w, x1)
            mid = (a + b) / 2
            hidden = any(abs(mid - cx) < HALF - 0.02 and z + h < SPRING + R_IN for cx in BAYS) or any(abs(mid - p) < 0.06 for p in PILASTERS)
            if b - a > 0.03 and not hidden:
                block(bm, a + joint / 2, b - joint / 2, -0.024 + rng.uniform(0, 0.006), FACE, z + joint / 2, z + h - joint / 2, 0.007, 1)
            x += w
        z += h; row += 1


def build(stone, bone, wax, flame):
    bm = bmesh.new()
    block(bm, 0, 3, -0.19, FACE + 0.01, 0, 0.1, 0.01)                    # plinth
    block(bm, 0.01, 2.99, -0.165, FACE, 0.1, 0.13, 0.006)                # plinth moulding
    block(bm, 0, 3, -0.008, FACE + 0.01, 0.13, 1.08, 0)                  # mortar bed over the wall face
    ashlar(bm, 0, 3, 0.13, 1.07)
    for x in PILASTERS:
        block(bm, x - 0.1, x + 0.1, -0.17, -0.01, 0.13, 0.21)            # base
        for i, (dx, w) in enumerate(((-0.07, 0.045), (-0.0225, 0.045), (0.0225, 0.045))):
            block(bm, x + dx, x + dx + w - 0.006, -0.14 + 0.012 * (i == 1), -0.01, 0.21, 0.97, 0.004)  # fluted shaft
        block(bm, x - 0.095, x + 0.095, -0.16, -0.01, 0.97, 1.03)        # capital
        block(bm, x - 0.11, x + 0.11, -0.18, -0.01, 1.03, 1.07, 0.005)   # abacus
    for cx in BAYS:
        block(bm, cx - HALF - 0.02, cx + HALF + 0.02, -0.15, -0.02, 0.13, SILL, 0.005)  # sill
        for s in (-1, 1):                                                # jambs, two courses each
            for z0, z1 in ((SILL, 0.39), (0.39, SPRING)):
                block(bm, cx + s * HALF if s > 0 else cx - R_OUT, cx + R_OUT if s > 0 else cx - HALF, -0.12, -0.02, z0, z1, 0.005)
        n = 9
        for i in range(n):                                               # voussoirs, keystone proud
            a0, a1 = math.pi * i / n + 0.006, math.pi * (i + 1) / n - 0.006
            key = i == n // 2
            wedge(bm, a0, a1, R_IN, R_OUT + (0.05 if key else 0), cx, SPRING, -0.14 if key else -0.12, -0.02)
        block(bm, cx - HALF, cx + HALF, -0.025, -0.019, SILL, SPRING + R_IN, 0)  # niche back
    block(bm, 0, 3, -0.15, -0.01, 1.07, 1.13, 0.006)                     # architrave
    x = 0.03
    while x < 2.97:                                                      # dentils
        block(bm, x, x + 0.034, -0.17, -0.12, 1.13, 1.16, 0.003); x += 0.07
    block(bm, 0, 3, -0.2, -0.01, 1.16, 1.21, 0.008)                      # cornice crown
    arch = mesh_obj('GEO-stone', bm, stone)

    skull, bones = skull_mesh(), bone_mesh()
    sk, bn = [], []
    for cx in BAYS:
        def row_bones(z0, rows):
            for r in range(rows):
                z = z0 + 0.017 + r * 0.03
                for k in range(11):
                    x = cx - 0.25 + k * 0.05 + (0.025 if r % 2 else 0)
                    if abs(x - cx) < half_width(z + 0.017) - 0.02:
                        bn.append(((x, -0.022, z), rng.uniform(-0.25, 0.25), rng.uniform(-0.1, 0.1), rng.uniform(1.15, 1.35)))
        def row_skulls(z, count, spread, scale=1.5):
            for k in range(count):
                x = cx + (k - (count - 1) / 2) * spread
                sk.append(((x, -0.072, z), rng.uniform(-0.25, 0.25), rng.uniform(-0.1, 0.06), scale * rng.uniform(0.95, 1.05)))
        row_bones(SILL, 3); row_skulls(0.32, 4, 0.13); row_bones(0.39, 3); row_skulls(0.55, 4, 0.13)
        row_bones(0.615, 2); row_skulls(0.745, 3, 0.13); row_skulls(0.825, 1, 0, 1.2)
    scatter(skull, bone, 'GEO-skulls', sk)
    scatter(bones, bone, 'GEO-bones', bn)

    wbm, fbm = bmesh.new(), bmesh.new()
    for cx in BAYS:                                                      # candle clusters on the plinth
        for dx, h, r in ((-0.17, 0.085, 0.015), (-0.02, 0.06, 0.017), (0.16, 0.05, 0.013)):
            x, y = cx + dx, -0.132 + rng.uniform(-0.008, 0.008)
            bmesh.ops.create_cone(wbm, cap_ends=True, segments=10, radius1=r, radius2=r * 0.92, depth=h,
                                  matrix=Matrix.Translation((x, y, SILL + h / 2)))
            for _ in range(3):                                           # wax runs
                a = rng.uniform(0, 6.28)
                sphere(wbm, r * 0.35, (x + math.cos(a) * r, y + math.sin(a) * r, SILL + h * rng.uniform(0.3, 0.9)), (0.7, 0.7, 2.2), 6, 4)
            sphere(fbm, 0.009, (x, y, SILL + h + 0.015), (0.75, 0.75, 1.9), 8, 6)
    mesh_obj('GEO-wax', wbm, wax)
    mesh_obj('GEO-flame', fbm, flame)
    return arch


# ------------------------------------------------------------------ baking
def deselect():
    bpy.context.view_layer.update()
    for o in bpy.context.scene.objects: o.select_set(False)


def unwrap(ob):
    deselect()
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.003)
    bpy.ops.object.mode_set(mode='OBJECT')


def use_gpu():
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA'):
            prefs.compute_device_type = kind; prefs.get_devices()
            if any(d.type == kind for d in prefs.devices):
                for d in prefs.devices: d.use = d.type == kind
                bpy.context.scene.cycles.device = 'GPU'; return kind
    except Exception as ex:
        print('GPU bake unavailable:', ex)
    return 'CPU'


def bake(ob, kind, samples, **extra):
    img = bpy.data.images.new(f'{ob.name}-{kind.lower()}', TEX, TEX, float_buffer=kind == 'NORMAL')
    img.colorspace_settings.name = 'sRGB' if kind == 'DIFFUSE' else 'Non-Color'
    for mat in ob.data.materials:
        node = mat.node_tree.nodes.new('ShaderNodeTexImage'); node.image = img; mat.node_tree.nodes.active = node
    bpy.context.scene.cycles.samples = samples
    deselect()
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    t = time.time(); bpy.ops.object.bake(type=kind, margin=6, **extra)
    print(f'bake {ob.name} {kind}: {time.time() - t:.0f} s', flush=True)
    return img


def pixels(img):
    a = np.empty(len(img.pixels), np.float32); img.pixels.foreach_get(a)
    return a.reshape(TEX, TEX, 4)


def baked_material(name, color, orm, normal):
    mat, n, l, bsdf = node_mat(name)
    def tex(img, socket=None):
        t = n.new('ShaderNodeTexImage'); t.image = img
        if socket: l.new(t.outputs['Color'], socket)
        return t
    tex(color, bsdf.inputs['Base Color'])
    o = tex(orm); sep = n.new('ShaderNodeSeparateColor'); l.new(o.outputs['Color'], sep.inputs['Color'])
    l.new(sep.outputs['Green'], bsdf.inputs['Roughness']); l.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
    # The glTF exporter reads occlusion from a group called "glTF Material Output".
    group = bpy.data.node_groups.get('glTF Material Output') or bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    if not group.interface.items_tree:
        group.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    out = n.new('ShaderNodeGroup'); out.node_tree = group; l.new(sep.outputs['Red'], out.inputs['Occlusion'])
    nm = n.new('ShaderNodeNormalMap'); l.new(tex(normal).outputs['Color'], nm.inputs['Color']); l.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def bake_set(ob, name):
    """Bake the procedural look into an atlas: colour (with crevice grime), roughness, AO and tangent normals."""
    unwrap(ob)
    color = bake(ob, 'DIFFUSE', 1, pass_filter={'COLOR'})
    rough = bake(ob, 'ROUGHNESS', 1)
    ao = bake(ob, 'AO', 24)
    normal = bake(ob, 'NORMAL', 4, normal_space='TANGENT')
    orm_img = bpy.data.images.new(f'{name}-orm', TEX, TEX); orm_img.colorspace_settings.name = 'Non-Color'
    p = np.ones((TEX, TEX, 4), np.float32)
    p[..., 0] = pixels(ao)[..., 0]; p[..., 1] = pixels(rough)[..., 0]; p[..., 2] = 0
    orm_img.pixels.foreach_set(p.ravel())
    for img in (color, normal, orm_img): img.pack()
    final = baked_material(name, color, orm_img, normal)
    ob.data.materials.clear(); ob.data.materials.append(final)
    return final


# ------------------------------------------------------------------ main
def tris(objs):
    return sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    world = bpy.data.worlds.new('World'); scene.world = world
    world.light_settings.distance = 0.06                                 # AO reach for baking
    device = use_gpu(); print('bake device', device, flush=True)
    stone = weathered('MAT-stone-src', (0.05, 0.038, 0.028), (0.15, 0.115, 0.082), 0.86, 16, 0.42)
    bone = weathered('MAT-bone-src', (0.13, 0.095, 0.058), (0.36, 0.29, 0.19), 0.62, 45, 0.72)
    wax = flat('MAT-wax', (0.78, 0.72, 0.6), 0.42)
    flame = flat('MAT-flame', (0, 0, 0), 1, (1.0, 0.52, 0.16), 8.0)
    build(stone, bone, wax, flame)

    # Skulls and bones share one baked atlas: join them first.
    sk, bn = bpy.data.objects['GEO-skulls'], bpy.data.objects['GEO-bones']
    deselect()
    sk.select_set(True); bn.select_set(True); bpy.context.view_layer.objects.active = sk
    bpy.ops.object.join(); sk.name = sk.data.name = 'GEO-ossuary'
    bake_set(bpy.data.objects['GEO-stone'], 'MAT-stone')
    bake_set(bpy.data.objects['GEO-ossuary'], 'MAT-bone')
    for m in (stone, bone): bpy.data.materials.remove(m)

    lod0 = bpy.data.objects.new('LOD0', None); lod1 = bpy.data.objects.new('LOD1', None)
    for e in (lod0, lod1): scene.collection.objects.link(e)
    parts = [bpy.data.objects[n] for n in ('GEO-stone', 'GEO-ossuary', 'GEO-wax', 'GEO-flame')]
    low = []
    for o in parts:
        o.parent = lod0
        c = o.copy(); c.data = o.data.copy(); c.name = o.name + '-lod1'; scene.collection.objects.link(c); c.parent = lod1
        if o.name != 'GEO-flame':
            d = c.modifiers.new('lod', 'DECIMATE'); d.ratio = 0.3 if o.name == 'GEO-ossuary' else 0.5; d.use_collapse_triangulate = True
            me = applied(c, c.name); c.modifiers.clear(); c.data = me
        low.append(c)
    print(f'bake device {device}; LOD0 {tris(parts)} tris, LOD1 {tris(low)} tris')

    GLB.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(GLB), export_format='GLB', export_image_format='WEBP', export_image_quality=88,
                              export_yup=True, export_apply=True, export_tangents=False, export_cameras=False, export_lights=False)
    if '--preview' in sys.argv: preview(scene)
    BLEND.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
    check()
    if '--no-optimize' not in sys.argv:  # browser copy: KTX2 + meshopt, LOD nodes kept
        subprocess.run(['node', 'tools/optimize-glb.mjs', str(GLB)], cwd=ROOT, check=True)


def preview(scene):
    """Neutral studio light first (judges form and materials), then the candle-lit look."""
    PREVIEW.mkdir(parents=True, exist_ok=True)
    cam = bpy.data.objects.new('CAM-board', bpy.data.cameras.new('CAM-board')); scene.collection.objects.link(cam)
    cam.location = (1.5, -3.6, 2.6); cam.rotation_euler = (math.radians(58), 0, 0); cam.data.lens = 40; scene.camera = cam
    key = bpy.data.objects.new('LGT-key', bpy.data.lights.new('LGT-key', 'AREA')); scene.collection.objects.link(key)
    key.data.energy, key.data.size = 55, 3; key.location = (0.5, -2.5, 2.5); key.rotation_euler = (math.radians(45), 0, math.radians(-15))
    scene.world.use_nodes = True; scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.35
    scene.render.resolution_x, scene.render.resolution_y = 1600, 900; scene.cycles.samples = 64
    for o in bpy.data.objects: o.hide_render = o.name.endswith('-lod1')
    scene.render.filepath = str(PREVIEW / 'ossuary_studio.png'); bpy.ops.render.render(write_still=True)
    key.data.energy = 6; scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.02
    for i, cx in enumerate(BAYS):
        l = bpy.data.objects.new(f'LGT-candle{i}', bpy.data.lights.new(f'LGT-candle{i}', 'POINT')); scene.collection.objects.link(l)
        l.data.energy, l.data.color, l.data.shadow_soft_size = 2.5, (1, 0.6, 0.3), 0.02; l.location = (cx, -0.15, SILL + 0.11)
    scene.render.filepath = str(PREVIEW / 'ossuary_candles.png'); bpy.ops.render.render(write_still=True)


def check():
    """Re-import the GLB and assert the runtime contract (bounds in cells, LOD nodes, PBR textures)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    assert bpy.ops.import_scene.gltf(filepath=str(GLB)) == {'FINISHED'}
    names = {o.name for o in bpy.data.objects}
    assert {'LOD0', 'LOD1'} <= names, names
    lo, hi = Vector((9, 9, 9)), Vector((-9, -9, -9))
    for o in bpy.data.objects:
        if o.type != 'MESH': continue
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c); lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
    assert lo.x >= -0.01 and hi.x <= 3.01 and lo.y >= -0.21 and hi.y <= 0.011 and lo.z >= -0.001 and hi.z < 1.25, (lo, hi)
    for name in ('MAT-stone', 'MAT-bone'):
        mat = bpy.data.materials[name]
        imgs = [n.image for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE']
        assert len(imgs) >= 3 and all(i.size[0] == TEX for i in imgs), (name, [i.name for i in imgs])
    print(f'ossuary_wall.glb ok: {GLB.stat().st_size} bytes, bounds {tuple(round(v, 3) for v in lo)} .. {tuple(round(v, 3) for v in hi)}')


if __name__ == '__main__':
    main()
