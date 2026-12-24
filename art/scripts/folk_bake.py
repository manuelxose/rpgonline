"""The people of Saradyn, stage 3, inside Blender: paints the dressed figure, thins it for the game and bakes one texture set.

    pnpm blender art/scripts/folk_bake.py <acolyte|a|b|c> show [clay]      renders of the full figure (FOLK_TMP)
    pnpm blender art/scripts/folk_bake.py <acolyte|a|b|c> bake [--size N]  <who>_low.npz and <who>_{color,normal,orm}.png; art/blender/caravana/ (acolyte.blend, wounded_cleric_<who>.blend)

Hair, brows, lashes and eyes are not baked: folk_rig.py lays their own pictures in the strip of the atlas left free below BAND.
"""
import bpy, os, sys, math, time, numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__))
from folk_mesh import read, save, nearest, Piece
from folk_paint import material, face
from folk_people import PAINTS, VIEWS
from folk_body import TMP, ROOT, shots, studio

WHO, STAGE = sys.argv[1], sys.argv[2]; SIZE = int(sys.argv[sys.argv.index('--size') + 1]) if '--size' in sys.argv else 2048
PASTED = ('strands', 'brows', 'lashes', 'eyes', 'flame', 'glass'); BAND = .125
scene = bpy.context.scene


def thing(p):
    me = bpy.data.meshes.new(p.name); me.from_pydata(p.co.tolist(), [], p.F); me.uv_layers.new(name='UVMap').data.foreach_set('uv', p.uv.astype(np.float32).ravel())
    for k, v in p.at.items(): me.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(v, np.float32))
    me.update(); me.shade_smooth(); o = bpy.data.objects.new(p.name, me); scene.collection.objects.link(o); return o
def only(*os_):
    for o in scene.objects: o.select_set(o in os_)
    bpy.context.view_layer.objects.active = os_[0]


def gpu():
    c = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try: c.compute_device_type = kind
        except TypeError: continue
        c.get_devices()
        for d in c.devices: d.use = d.type == kind
        if any(d.use for d in c.devices): scene.cycles.device = 'GPU'; return print('BAKE ON', kind)


bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; t0 = time.time()
pieces, D = read(os.path.join(TMP, WHO + '_dressed.npz')); mats = {}; paints = PAINTS(WHO, TMP, D); high = []
for p in pieces:
    o = thing(p); k = p.o['mat']
    if STAGE == 'bake' and k in PASTED: bpy.data.objects.remove(o); continue
    if k not in mats: mats[k] = paints[k](k) if k in PASTED else material(k, paints[k])
    o.data.materials.append(mats[k]); high.append((o, p))
print('LOADED', len(pieces), 'pieces', sum(len(p.F) for p in pieces), 'faces', round(time.time() - t0, 1), 's')

if STAGE == 'show':
    full, close = VIEWS(WHO, D)
    if 'clay' in sys.argv:
        m = bpy.data.materials.new('clay'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.42, .4, .38, 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .7
        for o, p in high:
            if p.o['mat'] not in PASTED: o.data.materials[0] = m
    tag = 'clay' if 'clay' in sys.argv else 'paint'; shots(os.path.join(TMP, f'{WHO}_{tag}.jpg'), full); shots(os.path.join(TMP, f'{WHO}_{tag}_close.jpg'), close, (640, 720)); print('SHOWN', round(time.time() - t0, 1)); sys.exit()

low = []
for i, (o, p) in enumerate(high):
    k = o.copy(); k.data = o.data.copy(); scene.collection.objects.link(k); k.data.materials.clear(); only(k); m = k.modifiers.new('t', 'TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); n = len(k.data.polygons)
    if p.o['tris'] and n > p.o['tris']: m = k.modifiers.new('d', 'DECIMATE'); m.ratio = p.o['tris'] / n; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    me = k.data; co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); T = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', T); T = T.reshape(-1, 3); uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2)
    A = np.linalg.norm(np.cross(co[T[:, 1]] - co[T[:, 0]], co[T[:, 2]] - co[T[:, 0]]), axis=1).sum(); e, f = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; B = np.abs(e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]).sum(); uv = uv * math.sqrt(A / max(B, 1e-9)) * p.o['dens'] * .1 + [i * .37, 0]; me.uv_layers[0].data.foreach_set('uv', uv.astype(np.float32).ravel())
    for a in list(me.attributes):
        if a.name in p.at: me.attributes.remove(a)
    k.name = 'low_' + p.name; low.append(k); print('LOW', p.name, p.o['mat'], n, '->', len(me.polygons))
only(*low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=.0035, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
for k in low:
    d = k.data.uv_layers[0].data; uv = np.empty(len(d) * 2, np.float32); d.foreach_get('uv', uv); uv = uv.reshape(-1, 2); uv[:, 1] = BAND + .003 + uv[:, 1] * (1 - BAND - .003); d.foreach_set('uv', uv.ravel())
print('TRIANGLES', sum(len(k.data.polygons) for k in low), round(time.time() - t0, 1), 's')

mat = bpy.data.materials.new(WHO + 'Baked'); mat.use_nodes = True; t = mat.node_tree; P = t.nodes['Principled BSDF']; scene.render.engine = 'CYCLES'; gpu(); scene.cycles.use_denoising = False; bk = scene.render.bake; bk.use_selected_to_active = True; bk.margin = 8; bk.use_clear = False; made = {}
for k in low: k.data.materials.append(mat)
for i, ((o, p), k) in enumerate(zip(high, low)): o.location.x = k.location.x = 3. * i
for o, p in high: o.hide_render = True
for kind, size in (('color', SIZE), ('orm', SIZE // 2), ('normal', SIZE)):
    im = bpy.data.images.new(f'{WHO}_{kind}', size, size, alpha=False); im.colorspace_settings.name = 'sRGB' if kind == 'color' else 'Non-Color'; im.generated_color = {'color': (.2, .15, .1, 1), 'orm': (1, .8, 0, 1), 'normal': (.5, .5, 1, 1)}[kind]; n = t.nodes.new('ShaderNodeTexImage'); n.image = im; t.nodes.active = n; made[kind] = n
    for m in mats.values(): face(m, kind)
    scene.cycles.samples = 4 if kind != 'normal' else 2
    for (o, p), k in zip(high, low): o.hide_render = False; d = p.o.get('dens', 1); thin = p.o.get('thin') or len(p.co) < 1500; bk.cage_extrusion = .003 if thin else .012; bk.max_ray_distance = .006 if thin else .03; only(k, o); bpy.ops.object.bake(type='NORMAL' if kind == 'normal' else 'EMIT'); o.hide_render = True
    im.filepath_raw = os.path.join(TMP, f'{WHO}_{kind}.png'); im.file_format = 'PNG'; im.save(); print('BAKED', kind, round(time.time() - t0, 1), 's')
out = []
for (o, p), k in zip(high, low):
    me = k.data; k.location.x = 0; o.location.x = 0; co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); T = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', T); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); nor = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('normal', nor)
    out.append(Piece(p.name, co, T.reshape(-1, 3), uv.reshape(-1, 2), p.W[nearest(co, p.co)], {a: v[nearest(co, p.co)] for a, v in p.at.items() if a in ('v', 'slv')}, mat=p.o['mat'], nor=nor.reshape(-1, 3)))
save(os.path.join(TMP, WHO + '_low.npz'), out + [p for p in pieces if p.o['mat'] in PASTED], **{k: D[k] for k in D.files if k.startswith('keep_')})
for a, b in (('color', 'Base Color'),): t.links.new(made[a].outputs[0], P.inputs[b])
s = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(made['orm'].outputs[0], s.inputs[0]); t.links.new(s.outputs[1], P.inputs['Roughness']); t.links.new(s.outputs[2], P.inputs['Metallic']); q = t.nodes.new('ShaderNodeNormalMap'); t.links.new(made['normal'].outputs[0], q.inputs['Color']); t.links.new(q.outputs[0], P.inputs['Normal'])
for m in mats.values(): face(m, 'show')
for k in low: k.hide_render = k.hide_viewport = True
for o, p in high: o.hide_render = False
bd = os.path.join(ROOT, 'art/blender/caravana'); os.makedirs(bd, exist_ok=True); [n.image.pack() for n in made.values()]; bpy.ops.wm.save_as_mainfile(filepath=os.path.join(bd, (WHO if WHO == 'acolyte' else 'wounded_cleric_' + WHO) + '.blend'), compress=True); print('DONE', round(time.time() - t0, 1), 's')
