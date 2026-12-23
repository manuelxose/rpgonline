"""Items modelled instead of painted: the picture of the card comes from the model (docs/art/objetos-backlog.md). Too heavy to be held in the game.

    pnpm blender art/scripts/item_model.py siege_arbalest [--draft]   # art/items/source/<id>.render.png

Same axes as class_gear.py: grip at the origin, up +Z, forward -Y (game: +Y, +Z). Metres.
The picture is lit and grounded like the painted sheets; item_paint.py then gives it their brushwork and writes the card.
"""
import bpy, bmesh, math, os, sys
from mathutils import Euler, Matrix, Vector, noise
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PARTS = []  # (object, matter)


# ------------------------------------------------------------------ shapes
def keep(bm, matter):
    me = bpy.data.meshes.new(matter); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(matter, me); bpy.context.scene.collection.objects.link(o); PARTS.append((o, matter)); return o


def box(size, at, matter, turn=(0, 0, 0), bevel=.006, taper=1.):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: k = taper if v.co.y < 0 else 1.; v.co = Vector((v.co.x * size[0] * k, v.co.y * size[1], v.co.z * size[2] * k))
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES')
    bmesh.ops.transform(bm, matrix=Matrix.Translation(at) @ Euler([math.radians(a) for a in turn]).to_matrix().to_4x4(), verts=bm.verts); return keep(bm, matter)


def smooth(points, steps=6):
    """Catmull-Rom through the points; each one may carry extra numbers (sizes), eased the same way."""
    p = [Vector(q) if len(q) < 4 else q for q in points]; p = [tuple(q) for q in p]; out = []
    for i in range(len(p) - 1):
        a, b, c, d = p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, len(p) - 1)]
        for s in range(steps):
            t = s / steps; out.append(tuple(.5 * (2*q1 + (q2-q0)*t + (2*q0-5*q1+4*q2-q3)*t*t + (3*q1-q0-3*q2+q3)*t**3) for q0, q1, q2, q3 in zip(a, b, c, d)))
    return out + [p[-1]]


def sweep(points, matter, side, steps=6, ring=None):
    """A bar along (x, y, z, across, along `side`): rectangular, or round with `ring` corners."""
    rows = smooth(points, steps); bm = bmesh.new(); rings = []; side = Vector(side)
    for i, r in enumerate(rows):
        at = Vector(r[:3]); d = (Vector(rows[min(i+1, len(rows)-1)][:3]) - Vector(rows[max(i-1, 0)][:3])).normalized(); n = d.cross(side).normalized(); s = n.cross(d); w, h = r[3] / 2, r[4] / 2
        shape = [(w*math.cos(math.tau*k/ring), h*math.sin(math.tau*k/ring)) for k in range(ring)] if ring else [(-w, -h*.72), (-w*.72, -h), (w*.72, -h), (w, -h*.72), (w, h*.72), (w*.72, h), (-w*.72, h), (-w, h*.72)]
        rings.append([bm.verts.new(at + n*a + s*b) for a, b in shape])
    m = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for k in range(m): bm.faces.new((a[k], a[(k+1) % m], b[(k+1) % m], b[k]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1]); return keep(bm, matter)


def rope(points, r, matter='hemp', turns=60, strands=3):
    rows = [Vector(p) for p in smooth([(*p,) for p in points], 24)]
    for s in range(strands):
        path = []
        for i, p in enumerate(rows):
            d = (rows[min(i+1, len(rows)-1)] - rows[max(i-1, 0)]).normalized(); a = d.orthogonal() if abs(d.z) > .95 else d.cross(Vector((0, 0, 1))).normalized(); b = d.cross(a)
            t = math.tau * (turns * i / len(rows) + s / strands); path.append((*(p + (a*math.cos(t) + b*math.sin(t)) * r * .52), r*1.15, r*1.15))
        sweep(path, matter, (0, 0, 1), 2, 6)


def rivet(at, out, r=.0075, matter='brass'):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=6, radius=r); q = Vector((0, 0, 1)).rotation_difference(Vector(out))
    bmesh.ops.transform(bm, matrix=Matrix.Translation(at) @ q.to_matrix().to_4x4() @ Matrix.Diagonal((1, 1, .62, 1)), verts=bm.verts); keep(bm, matter)


def rod(a, b, r0, r1, matter, n=12):
    sweep([(*a, r0*2, r0*2), (*b, r1*2, r1*2)], matter, (0, 0, 1) if abs((Vector(b)-Vector(a)).normalized().z) < .9 else (1, 0, 0), 1, n)


# ------------------------------------------------------------------ models
def siege_arbalest():
    """Black iron throughout, brass where a hand or a strain goes. Cocked, a quarrel in the groove, the crank hook on the string."""
    box((.104, .66, .112), (0, .0, 0), 'iron', bevel=.013, taper=.92)                                    # tiller
    for x in (-1, 1):
        box((.016, .25, .084), (x*.056, .085, .002), 'iron', bevel=.005)                                  # cheek plates
        for y in (.0, .165): rivet((x*.066, y, .024), (x, 0, 0), .0105); rivet((x*.066, y, -.022), (x, 0, 0), .0105)
        box((.024, .44, .028), (x*.032, -.12, .066), 'iron', bevel=.006)                                  # rails of the groove
    for y, w in ((-.115, .056), (.295, .064)):                                                            # bands
        box((.128, w, .134), (0, y, .003), 'brass', bevel=.009)
        for x in (-1, 1):
            for z in (-.04, .042): rivet((x*.065, y, z), (x, 0, 0), .011, 'iron')
        for x in (-.038, .038): rivet((x, y, .071), (0, 0, 1), .011, 'iron')
    # the bow: one bar, swept back by the string, hooked at the tips
    for x in (-1, 1):
        sweep([(x*.0, -.30, .004, .058, .112), (x*.10, -.30, .004, .056, .11), (x*.20, -.283, .004, .048, .098), (x*.295, -.235, .004, .040, .084), (x*.37, -.16, .004, .034, .072), (x*.41, -.10, .004, .03, .064), (x*.442, -.082, .004, .026, .056), (x*.47, -.112, .004, .012, .044)], 'iron', (0, 0, 1))
        box((.064, .098, .142), (x*.105, -.302, .004), 'iron', (0, 0, x*3), .011)                         # clamp blocks
        for z in (-.044, .052): rivet((x*.105, -.25, z), (0, 1, 0), .012, 'brass')
        rivet((x*.105, -.302, .077), (0, 0, 1), .014, 'brass')
        box((.044, .060, .084), (x*.393, -.128, .004), 'brass', (0, 0, x*-55), .008)                      # tip collars
    box((.084, .13, .166), (0, -.30, .008), 'brass', bevel=.015); rivet((0, -.30, .093), (0, 0, 1), .018, 'iron')  # saddle
    for x in (-1, 1): rivet((x*.024, -.234, .05), (0, 1, 0), .011, 'iron')
    sweep([(-.042, -.35, -.012, .028, .034), (-.076, -.41, -.018, .028, .034), (-.062, -.475, -.022, .028, .036), (0, -.50, -.024, .03, .038), (.062, -.475, -.022, .028, .036), (.076, -.41, -.018, .028, .034), (.042, -.35, -.012, .028, .034)], 'iron', (0, 0, 1))  # stirrup
    # lock: arch, nut, trigger, crank hook
    sweep([(-.068, .10, -.02, .036, .062), (-.07, .10, .06, .032, .062), (-.05, .10, .118, .032, .062), (0, .10, .134, .032, .062), (.05, .10, .118, .032, .062), (.07, .10, .06, .032, .062), (.068, .10, -.02, .036, .062)], 'brass', (0, 1, 0))
    rod((-.03, .05, .074), (.03, .05, .074), .028, .028, 'brass', 16)
    sweep([(0, .13, .084, .032, .046), (0, .19, .112, .032, .046), (0, .26, .112, .032, .046), (0, .325, .082, .032, .044), (0, .365, .026, .031, .042), (0, .408, .008, .031, .042), (0, .440, .040, .03, .042), (0, .436, .09, .02, .036)], 'brass', (1, 0, 0))
    sweep([(0, .12, -.045, .02, .028), (0, .105, -.105, .019, .028), (0, .13, -.155, .018, .028), (0, .175, -.165, .013, .026)], 'brass', (1, 0, 0))
    # grip: an iron strut and a brass post, shod together
    sweep([(0, .165, -.03, .066, .062), (0, .205, -.15, .058, .058), (0, .255, -.285, .062, .06)], 'iron', (1, 0, 0))
    sweep([(0, .305, -.04, .046, .066), (0, .315, -.16, .042, .062), (0, .312, -.285, .048, .064)], 'brass', (1, 0, 0))
    box((.082, .145, .056), (0, .284, -.305), 'iron', (-4, 0, 0), .009)
    for x in (-1, 1): rivet((x*.043, .25, -.305), (x, 0, 0), .012); rivet((x*.043, .318, -.305), (x, 0, 0), .012)
    # quarrel and string
    rod((0, .035, .088), (0, -.40, .088), .0125, .0125, 'ash'); rod((0, -.385, .088), (0, -.41, .088), .017, .027, 'iron', 4); rod((0, -.41, .088), (0, -.51, .088), .027, .005, 'iron', 4)
    for a in (55, 180, -55):
        v = Vector((math.sin(math.radians(a)), 0, math.cos(math.radians(a)))); o = Vector((0, 0, .088)); sweep([(*(o + v*.026 + Vector((0, .03, 0))), .005, .042), (*(o + v*.026 + Vector((0, -.02, 0))), .005, .044), (*(o + v*.017 + Vector((0, -.09, 0))), .005, .014)], 'hide', v, 2)
    for x in (-1, 1): rope([(x*.418, -.086, .008), (x*.215, .0, .042), (x*.024, .046, .078)], .0125, turns=34)


MODELS = {'siege_arbalest': siege_arbalest}


# ------------------------------------------------------------------ wear
def weather(o, matter, voxel):
    """Even mesh, then the forge: iron comes off in flakes, brass keeps the dents of the hammer."""
    bpy.context.view_layer.objects.active = o; m = o.modifiers.new('v', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.use_smooth_shade = True
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.modifier_apply(modifier='v'); me = o.data; moved, tone = [], []
    for v in me.vertices:
        p = v.co + Vector((3.1, 1.7, 5.3)); warp = noise.noise_vector(p * 34) * .011
        if matter == 'iron':
            h = noise.fractal((p + warp * .5) * 17, 1.1, 2.2, 4); layers = sum(min(1, max(0, (h - t) / .05)) for t in (-.02, .30)); tone.append(1 - layers / 2); d = -.0026 * layers - .0007 * noise.noise(p * 48)
        else:
            f = noise.voronoi((p + warp * .5) * 34)[0][0]; d = -.0052 * max(0, .55 - f) - .0010 * noise.noise(p * 60)
        moved.extend(v.co + v.normal * d)
    # written at the end: any write makes Blender work out every normal again
    me.vertices.foreach_set('co', moved)
    if tone: me.attributes.new('tone', 'FLOAT', 'POINT').data.foreach_set('value', tone)
    me.update()


def shader(matter):
    m = bpy.data.materials.new(matter); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; b = N['Principled BSDF']
    def node(kind, **values):
        n = N.new(kind)
        for k, v in values.items(): n.inputs[k].default_value = v
        return n
    def ramp(source, *stops):
        r = N.new('ShaderNodeValToRGB'); L.new(source, r.inputs[0]); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for s, (at, c) in zip(e, stops): s.position = at; s.color = (*(c if hasattr(c, '__len__') else (c,) * 3), 1)
        return r.outputs[0]
    def mix(f, a, c, how='MIX'):
        x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = how; L.new(f, x.inputs['Factor']) if not isinstance(f, float) else setattr(x.inputs['Factor'], 'default_value', f)
        for k, v in (('A', a), ('B', c)):
            i = next(i for i in x.inputs if i.name == k and i.type == 'RGBA'); L.new(v, i) if not isinstance(v, tuple) else setattr(i, 'default_value', (*v, 1))
        return next(o for o in x.outputs if o.type == 'RGBA')
    geo = N.new('ShaderNodeNewGeometry'); at = N.new('ShaderNodeTexCoord').outputs['Object']
    def kept(name): n = N.new('ShaderNodeAttribute'); n.attribute_name = name; return n.outputs['Fac']
    def grain(scale, detail=6.): n = node('ShaderNodeTexNoise', Scale=scale, Detail=detail); L.new(at, n.inputs['Vector']); return n.outputs['Fac' if 'Fac' in n.outputs else 0]
    edge = geo.outputs['Pointiness']
    if matter == 'iron':
        c = ramp(grain(16), (.3, (.050, .044, .047)), (.55, (.105, .092, .094)), (.8, (.18, .155, .152)))
        c = mix(1., c, ramp(kept('tone'), (0., .75), (.5, 1.), (1., 1.4)), 'MULTIPLY')
        c = mix(ramp(grain(23, 9.), (.60, 0.), (.72, .7)), c, (.19, .075, .032)); c = mix(ramp(edge, (.506, 0.), (.54, 1.)), c, (.66, .56, .48)); rough, metal, bump = ramp(grain(40), (.3, .30), (.8, .52)), .86, .3
    elif matter == 'brass':
        c = ramp(grain(17, 8.), (.30, (.085, .046, .022)), (.44, (.25, .14, .064)), (.72, (.50, .29, .14)))
        c = mix(ramp(edge, (.45, 1.), (.498, 0.)), c, (.022, .010, .005)); c = mix(ramp(edge, (.508, 0.), (.56, 1.)), c, (.95, .70, .42)); rough, metal, bump = ramp(grain(36), (.3, .30), (.8, .58)), .92, .3
    else:
        tone = {'hemp': ((.16, .085, .035), (.46, .29, .15)), 'ash': ((.05, .03, .018), (.17, .10, .055)), 'hide': ((.07, .018, .011), (.17, .05, .027))}[matter]
        c = ramp(grain(60), (.3, tone[0]), (.75, tone[1])); rough, metal, bump = .82, 0., .3
    L.new(c, b.inputs['Base Color']); b.inputs['Metallic'].default_value = metal
    if isinstance(rough, float): b.inputs['Roughness'].default_value = rough
    else: L.new(rough, b.inputs['Roughness'])
    k = node('ShaderNodeBump', Strength=bump, Distance=.003); L.new(grain(110), k.inputs['Height']); L.new(k.outputs[0], b.inputs['Normal']); return m


# ------------------------------------------------------------------ the picture
def stage(parts, draft):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try: p.compute_device_type = kind; p.get_devices(); break
        except TypeError: continue
    for d in p.devices: d.use = d.type != 'CPU'
    sc.cycles.device = 'GPU' if any(d.use for d in p.devices) else 'CPU'; sc.cycles.samples = 64 if draft else 256; sc.cycles.use_denoising = True
    sc.render.resolution_x = sc.render.resolution_y = 640 if draft else 1254; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    pose = bpy.data.objects.new('pose', None); sc.collection.objects.link(pose)
    for o, _ in parts: o.parent = pose
    pose.rotation_euler = Euler((math.radians(-20), math.radians(5), 0)); bpy.context.view_layer.update()
    at = [o.matrix_world @ Vector(c) for o, _ in parts for c in o.bound_box]; mid = (Vector([min(v[i] for v in at) for i in range(3)]) + Vector([max(v[i] for v in at) for i in range(3)])) / 2
    turn, lift = -60, 27; away = Vector((math.sin(math.radians(turn)) * math.cos(math.radians(lift)), math.cos(math.radians(turn)) * math.cos(math.radians(lift)), math.sin(math.radians(lift))))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 85; cam.location = mid + away * 3.1; cam.rotation_euler = (-away).to_track_quat('-Z', 'Y').to_euler(); bpy.context.view_layer.update()
    # fit: slide and step back until every corner of every part is inside, with a little air
    flat = cam.matrix_world.inverted(); pts = [flat @ (o.matrix_world @ v.co) for o, _ in parts for v in o.data.vertices[:][::7]]; u = [q.x / -q.z for q in pts]; w = [q.y / -q.z for q in pts]; half = 18 / 85
    grow = max(max(u) - min(u), max(w) - min(w)) / 2 / (half * .92); right, up = cam.matrix_world.to_3x3().col[0], cam.matrix_world.to_3x3().col[1]
    cam.location = mid + away * 3.1 * grow + right * (max(u) + min(u)) / 2 * 3.1 + up * (max(w) + min(w)) / 2 * 3.1; bpy.context.view_layer.update()
    def lamp(x, y, z, size, power, color):  # placed as the camera sees it: right, up, towards it
        l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); l.data.size = size; l.data.energy = power; l.data.color = color; sc.collection.objects.link(l); l.location = mid + right*x + up*y + away*z; l.rotation_euler = (mid - l.location).to_track_quat('-Z', 'Y').to_euler(); return l
    lamp(-1.3, 1.2, .75, .6, 34, (1, .80, .60)); lamp(-.3, 1.5, -1.0, .7, 13, (1, .66, .40)); lamp(1.7, .2, .7, 1.2, 8, (.74, .78, 1)); lamp(-.5, -.3, 2., 1.8, 19, (1, .82, .68))
    # only the shadow is caught here: item_paint.py lays the brushed umber ground of the sheets under it
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=6); g = bpy.data.objects.new('ground', bpy.data.meshes.new('ground')); bm.to_mesh(g.data); bm.free(); sc.collection.objects.link(g)
    low = min((o.matrix_world @ Vector(c)).z for o, _ in parts for c in o.bound_box); g.location = (0, 0, low - .02); g.is_shadow_catcher = True; sc.render.film_transparent = True
    w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.20, .15, .12, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .3


if __name__ == '__main__':
    item = sys.argv[1]; draft = '--draft' in sys.argv
    noise.seed_set(1)  # otherwise noise_vector starts from the clock and the wear changes on every run
    bpy.ops.wm.read_factory_settings(use_empty=True); MODELS[item]()
    skins = {m: shader(m) for m in {m for _, m in PARTS}}
    for o, m in PARTS:
        if m in ('iron', 'brass'): weather(o, m, .0032 if draft else .0021)
        else:
            for f in o.data.polygons: f.use_smooth = m != 'hide'
        o.data.materials.clear(); o.data.materials.append(skins[m])
    stage(PARTS, draft); sc = bpy.context.scene; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.render.filepath = os.path.join(ROOT, 'test-results', f'{item}.png') if draft else os.path.join(ROOT, 'art/items/source', f'{item}.render.png'); bpy.ops.render.render(write_still=True)
    print('ITEM', item, len(PARTS), 'piezas', sum(len(o.data.polygons) for o, _ in PARTS), 'caras', sc.cycles.device, sc.render.filepath)
