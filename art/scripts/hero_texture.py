"""Sharper texture for a Tripo hero: the front illustration projected onto the full mesh, baked onto a decimated one with clean UVs
and extra room for the head. Tripo's own texture stays wherever the front view does not reach.

    pnpm blender art/scripts/hero_texture.py -- <hero> render   → test-results/hero-texture/<hero>-render.png (the mesh as Tripo painted it)
    uv run --no-project --with opencv-python-headless --with numpy python -B art/scripts/hero_texture_align.py <hero> (before and after render) → how far the mesh is from the painting
    pnpm blender art/scripts/hero_texture.py -- <hero> bake     → docs/art/<hero>/title/<hero>-hd.glb, the input of hero_tripo.py
"""
import bpy, bmesh, os, sys, numpy as np, mathutils
from mathutils.bvhtree import BVHTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
NAME, STAGE = sys.argv[sys.argv.index('--') + 1:][:2] if '--' in sys.argv else sys.argv[1:3]
SRC = f'{ROOT}/docs/art/{NAME}/title/{NAME}-tripo.glb'
WORK = f'{ROOT}/test-results/hero-texture/'; os.makedirs(WORK, exist_ok=True)
W, H = 1792, 2400
TRIS, SIZE, HEAD = 45000, 3072, 2.2  # HEAD: linear UV scale of the head against the rest
CHIN = {'dorrin': .76, 'nilo': .79, 'vesna': .82, 'inigo': .825}.get(NAME, .845)  # where the head starts, as a fraction of the height

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
hi = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
bpy.context.view_layer.objects.active = hi; hi.select_set(True)
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
co = np.array([v.co for v in hi.data.vertices]); lo, top = co.min(0), co.max(0)
if NAME == 'kerra':  # Tripo stood her on a floor disc, a finger below the soles
    bm = bmesh.new(); bm.from_mesh(hi.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < lo[2] + .01 * (top[2] - lo[2])], context='VERTS'); bm.to_mesh(hi.data); bm.free()
    co = np.array([v.co for v in hi.data.vertices]); lo, top = co.min(0), co.max(0)
print('HI', len(hi.data.polygons), 'faces', lo, top)
# the figure faces +x; the picture shows raw +y on its right. Framing: the figure's box in the illustration (see hero_texture_align.py)
box = np.load(WORK + NAME + '-box.npy') if os.path.exists(WORK + NAME + '-box.npy') else np.array([350, 74, 1440, 2358])
px = (box[3] - box[1]) / (top[2] - lo[2])
cy = (lo[1] + top[1]) / 2; cu = (box[0] + box[2]) / 2
z0 = top[2]
pixel = lambda p: ((p[..., 1] - cy) * px + cu, (z0 - p[..., 2]) * px + box[1])

mat = hi.data.materials[0]; tree = mat.node_tree
bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
tex = next(n for n in tree.nodes if n.type == 'TEX_IMAGE' and n.outputs[0].links and n.outputs[0].links[0].to_socket.name == 'Base Color')
emit = tree.nodes.new('ShaderNodeEmission'); out = next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL')
tree.links.new(tex.outputs[0], emit.inputs[0]); tree.links.new(emit.outputs[0], out.inputs[0])
sc = bpy.context.scene; sc.view_settings.view_transform = 'Standard'

if STAGE == 'render':
    sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.world = bpy.data.worlds.new('w'); sc.render.film_transparent = True
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = H / px
    cam.location = (5, cy + (W / 2 - cu) / px, top[2] - (H / 2 - box[1]) / px)
    cam.rotation_euler = mathutils.Vector((-1, 0, 0)).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = WORK + NAME + '-render.png'; bpy.ops.render.render(write_still=True)
else:
    img = bpy.data.images.load(WORK + NAME + '-aligned.png')  # alpha: how far the picture is trusted
    alpha = np.array(img.pixels[:], np.float32).reshape(H, W, 4)[::-1, :, 3]
    me = hi.data
    flow = np.load(WORK + NAME + '-flow.npy'); x, y = pixel(co)
    f = flow[np.clip(y, 0, H - 1).astype(int), np.clip(x, 0, W - 1).astype(int)]
    co[:, 1] += f[:, 0] / px; co[:, 2] -= f[:, 1] / px; co[:, 2] = np.maximum(co[:, 2], lo[2])
    me.vertices.foreach_set('co', co.astype(np.float32).ravel()); me.update()
    tree_bvh = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons])
    x, y = pixel(co)
    no = np.array([n.vector for n in me.vertex_normals])
    skull = co[co[:, 2] > lo[2] + .88 * (top[2] - lo[2])][:, 0]; ahead = (co[:, 0] > skull.min() + .62 * np.ptp(skull)) | (co[:, 2] < lo[2] + .832 * (top[2] - lo[2]))  # in front of the ears, or the neck
    flakes = (NAME == 'manveth') & ahead & (co[:, 2] > lo[2] + .78 * (top[2] - lo[2])) & (np.abs(co[:, 1]) < .047)  # Tripo left thin flakes on his temple and neck: painted whichever way they face
    w = np.clip((no[:, 0] - np.where(flakes, -.5, .3)) / .35, 0, 1) * alpha[np.clip(y, 0, H - 1).astype(int), np.clip(x, 0, W - 1).astype(int)]
    ray = mathutils.Vector((1, 0, 0)); size = top[2] - lo[2]
    for i in np.flatnonzero(w > 0):
        hit = tree_bvh.ray_cast(mathutils.Vector(co[i]) + ray * size * .004, ray)
        if hit[0] and not (flakes[i] and hit[3] < size * .015): w[i] = 0
    att = me.attributes.new('front', 'FLOAT', 'POINT'); att.data.foreach_set('value', w.astype(np.float32))
    uv = me.uv_layers.new(name='front_uv')
    loops = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', loops)
    uv.data.foreach_set('uv', np.stack([x / W, 1 - y / H], 1)[loops].astype(np.float32).ravel())
    n = tree.nodes
    pic, m, a, mix = n.new('ShaderNodeTexImage'), n.new('ShaderNodeUVMap'), n.new('ShaderNodeAttribute'), n.new('ShaderNodeMix')
    pic.image, m.uv_map, a.attribute_name, mix.data_type = img, 'front_uv', 'front', 'RGBA'
    base = n.new('ShaderNodeUVMap'); base.uv_map = me.uv_layers[0].name; tree.links.new(base.outputs[0], tex.inputs[0])
    tree.links.new(m.outputs[0], pic.inputs[0]); tree.links.new(a.outputs['Fac'], mix.inputs['Factor'])
    tree.links.new(tex.outputs[0], mix.inputs[6]); tree.links.new(pic.outputs[0], mix.inputs[7]); 
    # hair: background grey the generator left between the curls (bright, colourless) goes dark
    cx = np.median(co[(co[:, 2] > lo[2] + .45 * size) & (co[:, 2] < lo[2] + .7 * size)][:, 0]); z = (co[:, 2] - lo[2]) / size
    hair = (NAME in ('silvia', 'dorrin')) & (z > .6) & ((co[:, 0] < cx) | (z > .8)) & ((np.abs(co[:, 1] - cy) > .06) | (co[:, 0] < cx))
    if NAME == 'liss': hair = (z > .845) & (z < .93) & (np.abs(co[:, 1] + .006) > .04) & (np.abs(co[:, 1] + .006) < .075)  # loose locks painted as skin
    me.attributes.new('hair', 'FLOAT', 'POINT').data.foreach_set('value', hair.astype(np.float32))
    def math_(op, x, y):
        q = n.new('ShaderNodeMath'); q.operation = op
        for s, v in zip(q.inputs, (x, y)):
            if isinstance(v, (int, float)): s.default_value = v
            else: tree.links.new(v, s)
        return q.outputs[0]
    hsv, h, dark = n.new('ShaderNodeSeparateColor'), n.new('ShaderNodeAttribute'), n.new('ShaderNodeMix')
    hsv.mode, h.attribute_name, dark.data_type = 'HSV', 'hair', 'RGBA'; tree.links.new(mix.outputs[2], hsv.inputs[0])
    tree.links.new(math_('MULTIPLY', h.outputs['Fac'], math_('MULTIPLY', math_('LESS_THAN', hsv.outputs[1], 1.1 if NAME == 'liss' else .35), math_('GREATER_THAN', hsv.outputs[2], .1))), dark.inputs['Factor'])
    tree.links.new(mix.outputs[2], dark.inputs[6]); dark.inputs[7].default_value = (.012, .012, .016, 1); tree.links.new(dark.outputs[2], emit.inputs[0])
    if NAME == 'inigo':  # the hat ribbon, clean all the way round: a ring tilted backwards, measured on the mesh in fractions of its height, half as wide again as painted: the board is seen from afar
        dx, dy = co[:, 0] + .0046 * size, co[:, 1] + .0049 * size; up = (z - .9295 - .165 * dx / size) / .032; turn = np.arctan2(dy, dx) / (np.pi / 2)
        near = np.clip((.078 - np.hypot(dx, dy) / size) / .006, 0, 1)
        first = np.empty(len(me.polygons), int); me.polygons.foreach_get('loop_start', first); count = np.empty(len(first), int); me.polygons.foreach_get('loop_total', count)
        t = turn[loops]; t0 = np.repeat(t[first], count); t = t - 4 * np.round((t - t0) / 4)  # no jump inside a face behind the head
        wrap = me.uv_layers.new(name='ribbon_uv'); wrap.data.foreach_set('uv', np.stack([t + .5, up[loops]], 1).astype(np.float32).ravel())
        me.attributes.new('ribbon', 'FLOAT', 'POINT').data.foreach_set('value', near.astype(np.float32))
        band, bm_, ba, over, sep = n.new('ShaderNodeTexImage'), n.new('ShaderNodeUVMap'), n.new('ShaderNodeAttribute'), n.new('ShaderNodeMix'), n.new('ShaderNodeSeparateXYZ')
        band.image = bpy.data.images.load(f'{ROOT}/docs/art/{NAME}/title/{NAME}-ribbon.png'); bm_.uv_map, ba.attribute_name, over.data_type = 'ribbon_uv', 'ribbon', 'RGBA'
        tree.links.new(bm_.outputs[0], band.inputs[0]); tree.links.new(bm_.outputs[0], sep.inputs[0])
        inside = math_('MULTIPLY', math_('GREATER_THAN', sep.outputs[1], 0), math_('LESS_THAN', sep.outputs[1], 1))
        tree.links.new(math_('MULTIPLY', inside, math_('GREATER_THAN', ba.outputs['Fac'], .5)), over.inputs['Factor'])
        straw = (up > 0) | ((np.hypot(dx, dy) > .078 * size) & (z > .88)); me.attributes.new('straw', 'FLOAT', 'POINT').data.foreach_set('value', straw.astype(np.float32))
        sa, tan = n.new('ShaderNodeAttribute'), n.new('ShaderNodeMix'); sa.attribute_name, tan.data_type, tan.blend_type = 'straw', 'RGBA', 'MULTIPLY'  # pale straw burns to white under the board's light
        tree.links.new(sa.outputs['Fac'], tan.inputs['Factor']); tree.links.new(dark.outputs[2], tan.inputs[6]); tan.inputs[7].default_value = (.5, .4, .24, 1)
        tree.links.new(tan.outputs[2], over.inputs[6]); tree.links.new(band.outputs[0], over.inputs[7]); tree.links.new(over.outputs[2], emit.inputs[0])

    if NAME == 'martino':  # the broken circle of his cape, stamped on what is seen from behind
        seen = no[:, 0] < -.2
        for i in np.flatnonzero(seen): seen[i] = not tree_bvh.ray_cast(mathutils.Vector(co[i]) - ray * size * .001, -ray)[0]
        me.uv_layers.new(name='sigil_uv').data.foreach_set('uv', np.stack([.5 - (co[:, 1] - cy) / (.207 * size), .5 + (z - .645) / .207], 1)[loops].astype(np.float32).ravel())
        me.attributes.new('sigil', 'FLOAT', 'POINT').data.foreach_set('value', seen.astype(np.float32))
        stamp, sm, sa, over = n.new('ShaderNodeTexImage'), n.new('ShaderNodeUVMap'), n.new('ShaderNodeAttribute'), n.new('ShaderNodeMix')
        stamp.image = bpy.data.images.load(f'{ROOT}/docs/art/{NAME}/title/{NAME}-sigil.png'); stamp.extension = 'CLIP'; sm.uv_map, sa.attribute_name, over.data_type = 'sigil_uv', 'sigil', 'RGBA'
        tree.links.new(sm.outputs[0], stamp.inputs[0]); tree.links.new(math_('MULTIPLY', stamp.outputs[1], sa.outputs['Fac']), over.inputs['Factor'])
        tree.links.new(dark.outputs[2], over.inputs[6]); tree.links.new(stamp.outputs[0], over.inputs[7]); tree.links.new(over.outputs[2], emit.inputs[0])

    low = hi.copy(); low.data = hi.data.copy(); sc.collection.objects.link(low)
    for o in (hi, low): o.select_set(o == low)
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
    while low.data.uv_layers: low.data.uv_layers.remove(low.data.uv_layers[0])
    d = low.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, TRIS / len(low.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
    low.data.uv_layers.new(name='UVMap')
    if NAME == 'martino':  # cape and backplate face the same way and would share texels: what is seen from behind becomes a piece of its own
        lb = BVHTree.FromPolygons([v.co for v in low.data.vertices], [p.vertices for p in low.data.polygons]); back = mathutils.Vector((-1, 0, 0))
        for e in low.data.edges: e.select = False
        for v in low.data.vertices: v.select = False
        for p in low.data.polygons: p.select = p.normal.x < 0 and not lb.ray_cast(p.center + back * size * .0005, back)[0]
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.mesh.split(); bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    # the face (front of the head) gets its texels: scale its islands, then pack again
    uvs = low.data.uv_layers[0].data; head = lo[2] + CHIN * size; front = np.quantile(co[co[:, 2] > head][:, 0], .5)
    for p in low.data.polygons:
        if p.center.z > head and (p.center.x > front or NAME == 'inigo' and p.center.z > lo[2] + .87 * size):  # the hat is read from every side
            for l in p.loop_indices: uvs[l].uv = uvs[l].uv * HEAD
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, margin=.0015); bpy.ops.object.mode_set(mode='OBJECT')
    if NAME == 'martino':
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-6); bpy.ops.object.mode_set(mode='OBJECT')
    target = bpy.data.images.new(NAME + '_color', SIZE, SIZE)
    lm = bpy.data.materials.new(NAME + 'HD'); lm.use_nodes = True
    ln = lm.node_tree.nodes.new('ShaderNodeTexImage'); ln.image = target; lm.node_tree.nodes.active = ln
    low.data.materials.clear(); low.data.materials.append(lm)
    for p in low.data.polygons: p.material_index = 0
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 4; sc.cycles.device = 'CPU'
    hi.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active = low
    bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=size * .008, max_ray_distance=size * .02, margin=8)
    b = lm.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .85; b.inputs['Metallic'].default_value = 0
    lm.node_tree.links.new(ln.outputs[0], b.inputs['Base Color'])
    target.filepath_raw = WORK + NAME + '-color.png'; target.file_format = 'PNG'; target.save()
    hi.select_set(False)
    for name in [x.name for x in low.data.attributes if x.name in ('front', 'hair', 'sigil')]: low.data.attributes.remove(low.data.attributes[name])
    bpy.ops.export_scene.gltf(filepath=f'{ROOT}/docs/art/{NAME}/title/{NAME}-hd.glb', use_selection=True, export_format='GLB', export_yup=True)
    print('LOW', len(low.data.polygons), 'faces, projected', f'{(w > .5).mean():.0%} of the vertices')
