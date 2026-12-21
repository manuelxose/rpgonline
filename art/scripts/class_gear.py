"""Class weapons as separate pieces, so any hero can carry any of them: grip at the origin, haft along +Z, face to -Y (game: +Y, +Z).

    pnpm blender art/scripts/class_gear.py      # art/blender/heroes/class_gear.blend and assets/models/gear/class-gear.glb

Six pieces come from the figures that already carried them (legacy_gear.py, Maelis's Tripo props); the other eight are modelled here
with the same material names and vertex colours, which character-paint.ts turns into metal, leather and glow.
"""
import bpy, bmesh, os, sys, math, subprocess, numpy as np, mathutils
sys.path.insert(0, os.path.dirname(__file__))
import legacy_gear
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SURFACE = dict(Burnished=(.85, .38), Hide=(0, .8), Velour=(0, .9), Bisque=(0, .6), Lumen=(0, .4))


def material(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF')
    if b and not m.get('ready'):
        b.inputs['Metallic'].default_value, b.inputs['Roughness'].default_value = SURFACE[name]
        c = m.node_tree.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Color'; m.node_tree.links.new(c.outputs[0], b.inputs['Base Color'])
        if name == 'Lumen': m.node_tree.links.new(c.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.6
        m['ready'] = 1
    return m


class Piece:
    def __init__(s, name): s.name, s.parts = name, []
    def mesh(s, verts, faces, mat, color, smooth=True):
        me = bpy.data.meshes.new('p'); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate(); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        rgb = [(((c >> k) & 255) / 255) ** 2.2 for c in (color,) for k in (16, 8, 0)]; at = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        for i, v in enumerate(me.vertices): g = .86 + .14 * math.sin(v.co.x * 90 + v.co.z * 47 + v.co.y * 61); at.data[i].color = (*[c * g for c in rgb], 1)
        for p in me.polygons: p.use_smooth = smooth
        me.materials.append(material(mat)); o = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(o); s.parts.append(o); return o
    def tube(s, path, radii, mat, color, n=10):
        path = [mathutils.Vector(p) for p in path]; radii = radii if hasattr(radii, '__len__') else [radii] * len(path); vs, fs = [], []; ref = mathutils.Vector((0, 1, 0))
        for i, p in enumerate(path):
            d = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized(); a = (ref - d * ref.dot(d)); a = a.normalized() if a.length > 1e-3 else mathutils.Vector((1, 0, 0)); ref = a; b = d.cross(a)
            vs += [p + (a * math.cos(math.tau * k / n) + b * math.sin(math.tau * k / n)) * radii[i] for k in range(n)]
        for i in range(len(path) - 1): fs += [(i*n+k, i*n+(k+1) % n, (i+1)*n+(k+1) % n, (i+1)*n+k) for k in range(n)]
        fs += [tuple(range(n))[::-1], tuple(range(len(vs) - n, len(vs)))]; return s.mesh(vs, fs, mat, color)
    def lathe(s, rows, mat, color, n=14, at=(0, 0, 0)):  # rows of (z, radius)
        return s.tube([(at[0], at[1], at[2] + z) for z, _ in rows], [r for _, r in rows], mat, color, n)
    def blade(s, outline, thick, mat, color, inset=.72):  # sharp plate in the XZ plane, ground towards its outline
        c = np.mean(outline, 0); o = [np.array(p) for p in outline]; m = len(o); vs = [(p[0], 0, p[1]) for p in o]
        for y in (-thick, thick): vs += [(c[0] + (p[0] - c[0]) * inset, y, c[1] + (p[1] - c[1]) * inset) for p in o]
        fs = [(k, (k+1) % m, m + (k+1) % m, m + k) for k in range(m)] + [(k, 2*m + k, 2*m + (k+1) % m, (k+1) % m) for k in range(m)] + [tuple(range(m, 2*m)), tuple(range(2*m, 3*m))[::-1]]; return s.mesh(vs, fs, mat, color, False)
    def box(s, size, at, mat, color, bevel=.008):
        x, y, z = [v / 2 for v in size]; o = s.mesh([(a*x+at[0], b*y+at[1], c*z+at[2]) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)], [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)], mat, color, False)
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES'); bm.to_mesh(o.data); bm.free(); return o
    def gem(s, r, at, color, tall=1.4, n=6):
        return s.mesh([(at[0], at[1], at[2] + r*tall), (at[0], at[1], at[2] - r*tall)] + [(at[0] + r*math.cos(math.tau*k/n), at[1] + r*math.sin(math.tau*k/n), at[2] + (k % 2) * r*.2) for k in range(n)], [(0, 2+k, 2+(k+1) % n) for k in range(n)] + [(1, 2+(k+1) % n, 2+k) for k in range(n)], 'Lumen', color, False)
    def done(s):
        return join(s.parts, s.name)


def join(objs, name):
    for o in bpy.context.scene.objects: o.select_set(o in objs)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = objs[0]; o.name = o.data.name = name; o.vertex_groups.clear(); return o
def wrap(p, z0, z1, r, color, turns): p.tube([(r*math.cos(a), r*math.sin(a), z0 + (z1-z0)*a/(math.tau*turns)) for a in np.linspace(0, math.tau*turns, int(turns*9))], .0042, 'Hide', color, 5)
def arc(cx, cz, r, a0, a1, n): return [(cx + r*math.cos(math.radians(a)), cz + r*math.sin(math.radians(a))) for a in np.linspace(a0, a1, n)]
WOOD, DARK, STEEL, BRASS, GILT = 0x6b442a, 0x35241c, 0xaeb9c6, 0xb98a45, 0xe0b45c


def model():
    P = Piece('twin_axe'); P.tube([(0, 0, z) for z in np.linspace(-.3, .5, 9)], [.017, .015, .0145, .015, .0155, .015, .0145, .015, .014], 'Hide', WOOD); wrap(P, -.24, .06, .0165, 0x2b1a14, 11)
    P.lathe([(-.335, .008), (-.325, .021), (-.305, .024), (-.29, .016)], 'Burnished', BRASS)
    for k in (1, -1):
        out = arc(.02, .4, .185, -58, 58, 11); P.blade([(k*x, z) for x, z in [(.012, .355), *out, (.012, .445), (.07, .4)][:-1]], .011, 'Burnished', STEEL, .6)
        P.tube([(k*x, .0125, z) for x, z in arc(.02, .4, .128, -48, 48, 9)], .0028, 'Burnished', GILT, 5); P.tube([(k*x, -.0125, z) for x, z in arc(.02, .4, .128, -48, 48, 9)], .0028, 'Burnished', GILT, 5)
    P.box((.052, .05, .13), (0, 0, .4), 'Burnished', 0x59616c); P.lathe([(.465, .017), (.49, .021), (.52, .012), (.585, .002)], 'Burnished', STEEL, 8); P.done()

    P = Piece('twin_daggers'); P.blade([(0, .31), (.02, .235), (.022, .1), (.017, .03), (-.017, .03), (-.022, .1), (-.02, .235)], .006, 'Burnished', 0xc5d0dc, .45); P.tube([(-.055, 0, .012), (-.03, 0, .028), (0, 0, .024), (.03, 0, .028), (.055, 0, .012)], [.004, .009, .011, .009, .004], 'Burnished', BRASS, 8)
    P.lathe([(-.085, .011), (-.05, .013), (0, .012), (.02, .011)], 'Hide', 0x3a1f1c); wrap(P, -.08, .015, .0125, 0x8a2e28, 6); P.lathe([(-.108, .004), (-.1, .014), (-.086, .012)], 'Burnished', BRASS); P.done()

    P = Piece('frost_rod'); P.tube([(.01*math.sin(z*7), .008*math.cos(z*9), z) for z in np.linspace(-.6, .44, 15)], [.012 + .003*math.sin(i*1.9) for i in range(15)], 'Hide', 0x8d9aa3, 9)
    for k in range(4): a = math.tau*k/4 + .4; P.tube([(.012*math.cos(a), .012*math.sin(a), .4), (.05*math.cos(a), .05*math.sin(a), .455), (.054*math.cos(a), .054*math.sin(a), .52), (.028*math.cos(a), .028*math.sin(a), .575)], [.008, .007, .006, .002], 'Burnished', 0xc8d6e4, 7)
    for r, x, y, z, t in ((.031, 0, 0, .53, 3.1), (.017, .032, .008, .49, 2.6), (.015, -.03, .012, .485, 2.5), (.014, .004, -.03, .48, 2.6)): P.gem(r, (x, y, z), 0x9fe4ff, t)
    wrap(P, -.08, .1, .0165, 0x2f3f52, 7); P.lathe([(-.63, .003), (-.6, .014), (-.57, .013)], 'Burnished', 0xc8d6e4); P.done()

    P = Piece('light_mace'); P.lathe([(-.14, .012), (-.1, .0135), (.05, .0125), (.3, .012)], 'Hide', DARK); wrap(P, -.12, .04, .0145, 0x7a2f22, 7); P.lathe([(-.17, .004), (-.16, .019), (-.142, .015)], 'Burnished', BRASS); P.lathe([(.26, .016), (.28, .022), (.4, .022), (.42, .015), (.46, .002)], 'Burnished', 0x7d8590)
    for k in range(6):
        o = P.blade([(.014, .285), (.05, .3), (.062, .345), (.05, .39), (.014, .405)], .006, 'Burnished', GILT if k % 2 else STEEL, .6); o.data.transform(mathutils.Matrix.Rotation(math.tau*k/6, 4, 'Z'))
    P.done()

    P = Piece('votive_hammer'); P.tube([(0, 0, z) for z in np.linspace(-.32, .4, 8)], [.017, .0155, .015, .0155, .0155, .015, .0155, .017], 'Hide', 0x4c3021); wrap(P, -.26, .04, .0168, 0xc7a064, 10); P.lathe([(-.36, .005), (-.348, .023), (-.325, .02)], 'Burnished', BRASS)
    P.box((.2, .1, .1), (0, 0, .43), 'Burnished', 0x8f98a3, .014)
    for x in (-.1, .1): P.box((.035, .122, .122), (x, 0, .43), 'Burnished', BRASS, .01)
    for y in (-.052, .052): P.gem(.022, (0, y, .43), 0xffc560, 1.1, 8)
    P.lathe([(.48, .022), (.5, .024), (.53, .01), (.55, .002)], 'Burnished', GILT); P.done()

    P = Piece('storm_rod'); P.tube([(0, 0, z) for z in np.linspace(-.52, .42, 11)], [.012, .013, .0125, .013, .0135, .013, .0125, .013, .0125, .013, .014], 'Hide', 0x2e2a33); P.tube([(.0165*math.cos(z*34), .0165*math.sin(z*34), z) for z in np.linspace(.08, .42, 60)], .0035, 'Burnished', 0xd07a45, 5); wrap(P, -.1, .06, .0145, 0x1f6f73, 6)
    for k in (-1, 1): P.tube([(0, 0, .4), (k*.055, 0, .44), (k*.03, 0, .5), (k*.08, 0, .53), (k*.05, 0, .62)], [.012, .01, .009, .007, .0015], 'Burnished', 0xd98a52, 7)
    P.gem(.03, (0, 0, .5), 0xa9e6ff, 1.25, 8); P.lathe([(-.56, .002), (-.52, .015), (-.49, .014)], 'Burnished', 0xd07a45); P.done()

    P = Piece('crow_crook'); hook = [(.075 - .075*math.cos(a) * (1 - a*.09), 0, .45 + .085*math.sin(a)) for a in np.linspace(0, 4.3, 13)]
    P.tube([(.006*math.sin(z*8), .006*math.cos(z*6), z) for z in np.linspace(-.62, .42, 13)] + hook, [.0135 + .0025*math.sin(i*2.1) for i in range(13)] + list(np.linspace(.0135, .007, 13)), 'Hide', 0x70513a, 9); wrap(P, -.08, .1, .0165, 0xa33a2c, 7)
    for i, (x, a) in enumerate(((-.012, 14), (.0, 0), (.012, -12))): o = P.blade([(0, 0), (.014, -.05), (.012, -.12), (0, -.16), (-.012, -.12), (-.014, -.05)], .002, 'Velour', 0x1b2032 if i != 1 else 0x2c3658, .5); o.data.transform(mathutils.Matrix.Translation((x, -.018, .4)) @ mathutils.Matrix.Rotation(math.radians(a), 4, 'Y'))
    for z in (.4, .415): P.lathe([(z - .006, .017), (z, .019), (z + .006, .017)], 'Bisque', 0xd8c9a6)
    P.done()

    P = Piece('road_hatchet'); P.tube([(.012*math.sin((z+.12)*5), 0, z) for z in np.linspace(-.13, .3, 9)], [.015, .0125, .012, .0125, .013, .0125, .012, .0125, .012], 'Hide', 0x7a4a2a); wrap(P, -.1, .03, .0135, 0x8f2f2a, 6)
    P.blade([(.0, .3), (.06, .305), (.125, .335), (.132, .27), (.118, .19), (.06, .235), (.0, .235), (-.05, .25), (-.055, .285)], .009, 'Burnished', 0x9aa5b1, .62); P.box((.04, .034, .07), (.008, 0, .268), 'Burnished', 0x474d56, .006); P.done()


def carried():
    """Pieces already in the game, back to their grip."""
    taken = {}
    for hero, bones in (('kael', {'WeaponR': 'guard_blade', 'WeaponL': 'guard_shield'}), ('sylra', {'WeaponL': 'forest_bow', 'Arrow': 'arrow'}), ('eldric', {'WeaponR': 'ember_staff'}), ('maelis', {'WeaponR': 'dawn_scepter', 'WeaponL': 'solar_relic'})):
        before = set(bpy.context.scene.objects); src = os.path.join(ROOT, f'art/legacy/{hero}-procedural.glb') if hero != 'maelis' else os.path.join(ROOT, 'apps/web/public/assets/models/characters/maelis.glb')
        if hero == 'maelis':  # her mace and shield only live in the shipped figure: keep a copy the rig script will not overwrite
            keep = os.path.join(ROOT, 'art/legacy/maelis-tripo-gear.glb')
            if not os.path.exists(keep): open(keep, 'wb').write(open(src, 'rb').read())
            src = keep
        tmp = os.path.join(ROOT, f'test-results/.gear-{hero}.glb'); os.makedirs(os.path.dirname(tmp), exist_ok=True); subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), '--decode', src, tmp], check=True, shell=os.name == 'nt')
        bpy.ops.import_scene.gltf(filepath=tmp); os.remove(tmp); new = [o for o in bpy.context.scene.objects if o not in before]; arm = next(o for o in new if o.type == 'ARMATURE'); heads = legacy_gear.rest_heads(arm)
        for o in [o for o in new if o.type == 'MESH']:
            names = [g.name for g in o.vertex_groups]; mw = o.matrix_world.copy(); lead = [names[max(v.groups, key=lambda g: g.weight).group] if v.groups else '' for v in o.data.vertices]; lead = ['WeaponR' if n == 'Orrery' else n for n in lead]
            for bone, item in bones.items():
                if bone not in lead: continue
                d = o.copy(); d.data = o.data.copy(); bpy.context.scene.collection.objects.link(d); d.parent = None; d.modifiers.clear(); bm = bmesh.new(); bm.from_mesh(d.data); bm.verts.ensure_lookup_table()
                bmesh.ops.delete(bm, geom=[v for v in bm.verts if lead[v.index] != bone], context='VERTS'); bm.to_mesh(d.data); bm.free(); d.data.transform(mathutils.Matrix.Translation(-heads[bone]) @ mw); d.matrix_world = mathutils.Matrix(); used = {p.material_index for p in d.data.polygons}
                for i in reversed(range(len(d.data.materials))):
                    if i not in used: d.data.materials.pop(index=i)
                taken.setdefault(item, []).append(d)
        for o in new: bpy.data.objects.remove(o)
        for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    for item, objs in taken.items(): join(objs, item)


def equip(arm, item):
    """For contact sheets: the piece rigid on the hand of a posed figure."""
    with bpy.data.libraries.load(os.path.join(ROOT, 'art/blender/heroes/class_gear.blend')) as (src, dst): dst.objects = [n for n in src.objects if n in HOLD.get(item, (item,))]
    for o in dst.objects:
        for sock in HOLD_AT.get(o.name, ('WeaponR',)):
            c = o.copy(); bpy.context.scene.collection.objects.link(c); c.location = arm.matrix_world @ arm.data.bones[sock].head_local; m = c.modifiers.new('a', 'ARMATURE'); m.object = arm; c.data = c.data.copy(); c.data.transform(mathutils.Matrix.Translation(c.location)); c.location = (0, 0, 0)
            c.vertex_groups.clear(); c.vertex_groups.new(name=sock).add(range(len(c.data.vertices)), 1, 'REPLACE')
HOLD = {'guard': ('guard_blade', 'guard_shield'), 'mace': ('dawn_scepter', 'solar_relic'), 'light': ('light_mace', 'solar_relic'), 'forest_bow': ('forest_bow', 'arrow')}
HOLD_AT = {'guard_shield': ('WeaponL',), 'solar_relic': ('WeaponL',), 'forest_bow': ('WeaponL',), 'twin_daggers': ('WeaponR', 'WeaponL'), 'arrow': ('Arrow',)}


if __name__ == '__main__' and 'class_gear' in ' '.join(sys.argv):
    bpy.ops.wm.read_factory_settings(use_empty=True); model(); carried()
    for o in bpy.context.scene.objects: co = np.array([v.co for v in o.data.vertices]); print('GEAR', o.name, len(o.data.polygons), co.min(0).round(2), co.max(0).round(2), [m.name[:12] for m in o.data.materials])
    os.makedirs(os.path.join(ROOT, 'art/blender/heroes'), exist_ok=True); bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'art/blender/heroes/class_gear.blend'), compress=True)
    out = os.path.join(ROOT, 'apps/web/public/assets/models/gear/class-gear.glb'); os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='WEBP', export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True); subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), out], check=True, shell=os.name == 'nt')
    sc = bpy.context.scene
    for i, o in enumerate(sorted(sc.objects, key=lambda o: o.name)): o.location = (i * .42, 0, 0)
    sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x, sc.render.resolution_y = 1900, 460; w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .36, .4, 1)
    L = bpy.data.objects.new('L', bpy.data.lights.new('L', 'SUN')); L.data.energy = 4; L.rotation_euler = (.9, 0, .5); sc.collection.objects.link(L)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 6.3; cam.location = (2.94, -6, .0); cam.rotation_euler = (math.pi/2, 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.image_settings.file_format = 'JPEG'; sc.render.filepath = os.path.join(ROOT, 'test-results/gear.jpg'); bpy.ops.render.render(write_still=True)
