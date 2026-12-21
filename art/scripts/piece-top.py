# Top-down orthographic render of every squared piece in a folder (north up, east right), to read its orientation.
#   pnpm blender art/scripts/piece-top.py -- <dir of .glb> <out dir>
import sys, os, bpy, math
d, out = sys.argv[sys.argv.index('--') + 1:][:2]
os.makedirs(out, exist_ok=True)
for f in sorted(os.listdir(d)):
    if not f.endswith('.glb'): continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=os.path.join(d, f))
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.5; s.world = w
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.05
    cam.location = (0, 0, 5); s.collection.objects.link(cam); s.camera = cam; cam.data.clip_end = 100
    s.render.engine = 'BLENDER_EEVEE'; s.render.resolution_x = s.render.resolution_y = 256
    s.render.filepath = os.path.join(out, f[:-4] + '.png'); bpy.ops.render.render(write_still=True)
