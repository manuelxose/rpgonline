"""Mission intro cinematic: a camera flight over an outdoor board, ending on the game's own opening view.

    node art/scripts/board-to-glb.mjs "El reposo de Rellegar" test-results/rellegar-intro     (dev server running)
    pnpm blender art/scripts/mission_intro.py test-results/rellegar-intro [--still F ...] [--fast]

The animation is encoded with FFmpeg (VP9, no sound) to apps/web/public/assets/intros/<mapId>.webm, which ui/mission-intro.ts
plays over the board's first view; --still renders single frames for a look, --fast a quarter-size draft.

Reads <dir>/board.glb and <dir>/board.json written by board-to-glb.mjs: the board as the game draws it, its camera and its
environment (sun, sky, fog). Shader parts of the game (water, sky, fog, particles) do not travel in glTF; the world shader,
the sun and a mist volume redraw them here. Game axes (x, up, z) become Blender (x, -z, up). Frames go to <dir>/frames/.
"""
import json
import math
import subprocess
import sys
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

args = sys.argv[1:]
DIR = Path(args[0]).resolve()
STILLS = [int(args[i + 1]) for i, a in enumerate(args) if a == '--still']
FAST = '--fast' in args
info = json.loads((DIR / 'board.json').read_text('utf-8'))
env = info['environment']
W, H = info['width'], info['height']
FPS, SECONDS = 24, 10
END = FPS * SECONDS


def g2b(x, y, z):
    """Game (x, up, z) to Blender (x, -z, up)."""
    return Vector((x, -z, y))


def hexcol(h, a=None):
    h = h.lstrip('#')
    c = tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    lin = tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)
    return (*lin, 1.0) if a is None else (*lin, a)


# ---- scene: only the board
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(DIR / 'board.glb'))
for o in list(scene.objects):
    if o.type in {'LIGHT', 'CAMERA'}:
        bpy.data.objects.remove(o, do_unlink=True)

# ---- light: the map's sun (azimuth 0 = north = game -z, 90 = east = +x)
az, el = math.radians(env['sun']['azimuth']), math.radians(env['sun']['elevation'])
to_sun = g2b(math.sin(az) * math.cos(el), math.sin(el), -math.cos(az) * math.cos(el))
sun_data = bpy.data.lights.new('Sun', 'SUN')
sun_data.energy = env['sun']['intensity'] * math.pi  # three.js lights skip the 1/pi that Blender's irradiance carries
sun_data.color = hexcol(env['sun']['color'])[:3]
sun_data.angle = math.radians(2.5)
sun = bpy.data.objects.new('Sun', sun_data)
scene.collection.objects.link(sun)
sun.rotation_euler = to_sun.to_track_quat('Z', 'Y').to_euler()

# ---- the painted backdrop, as render/art/outdoors.ts buildBackdrop draws it: the sky panorama above (azimuth repeated
# twice, v from .17 at the horizon to 1 at the zenith), the painting of the land lying flat 110 under the board, haze between
PUBLIC = Path(__file__).resolve().parents[2] / 'apps/web/public'
bd = env.get('backdrop') or {}
haze = hexcol(env['fog']['color'])


def image(rel):
    img = bpy.data.images.load(str(PUBLIC / rel.lstrip('/')))
    img.colorspace_settings.name = 'sRGB'
    return img


world = bpy.data.worlds.new('Sky')
scene.world = world
world.use_nodes = True
nt = world.node_tree
nt.nodes.clear()
N, L = nt.nodes.new, nt.links.new
out, bg = N('ShaderNodeOutputWorld'), N('ShaderNodeBackground')
coord, sep = N('ShaderNodeTexCoord'), N('ShaderNodeSeparateXYZ')
L(coord.outputs['Generated'], sep.inputs[0])  # on the world: the view direction, Blender axes


def math_node(op, a, b=None):
    n = N('ShaderNodeMath')
    n.operation = op
    for i, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            L(v, n.inputs[i])
    return n.outputs[0]


# game az = atan(dir.x, -dir.z) = atan2(bx, by); u = (az / 2pi + .5) * 2
az_ = math_node('ARCTAN2', sep.outputs['X'], sep.outputs['Y'])
u = math_node('MULTIPLY', math_node('ADD', math_node('DIVIDE', az_, 6.28318), 0.5 + (bd.get('rotation', 0) / 360)), 2.0)
up = math_node('MAXIMUM', math_node('ARCSINE', sep.outputs['Z']), 0.0)
v = math_node('ADD', math_node('MULTIPLY', math_node('DIVIDE', up, 1.5708), 0.83), 0.17)
uv = N('ShaderNodeCombineXYZ')
L(u, uv.inputs['X'])
L(v, uv.inputs['Y'])
sky_tex = N('ShaderNodeTexImage')
sky_tex.extension = 'MIRROR'
if bd.get('sky'):
    sky_tex.image = image(bd['sky'])
L(uv.outputs[0], sky_tex.inputs['Vector'])
# at and below the horizon the haze takes over (the land painting is a real plane, below)
fade = N('ShaderNodeMapRange')
fade.interpolation_type = 'SMOOTHSTEP'
fade.inputs['From Min'].default_value, fade.inputs['From Max'].default_value = -0.02, 0.14
L(sep.outputs['Z'], fade.inputs['Value'])
mix = N('ShaderNodeMix')
mix.data_type = 'RGBA'
L(fade.outputs['Result'], mix.inputs['Factor'])
mix.inputs['A'].default_value = haze
L(sky_tex.outputs['Color'], mix.inputs['B'])
L(mix.outputs['Result'], bg.inputs['Color'])
bg.inputs['Strength'].default_value = 1.0
# what lights the board is the game's hemisphere light (ambient sky over ground), not the painting the camera sees
hemi = N('ShaderNodeMix')
hemi.data_type = 'RGBA'
hf = N('ShaderNodeMapRange')
hf.inputs['From Min'].default_value, hf.inputs['From Max'].default_value = -1, 1
L(sep.outputs['Z'], hf.inputs['Value'])
L(hf.outputs['Result'], hemi.inputs['Factor'])
hemi.inputs['A'].default_value = hexcol(env['ambient']['ground'])
hemi.inputs['B'].default_value = hexcol(env['ambient']['sky'])
amb = N('ShaderNodeBackground')
L(hemi.outputs['Result'], amb.inputs['Color'])
amb.inputs['Strength'].default_value = env['ambient']['intensity']
ray = N('ShaderNodeLightPath')
pick = N('ShaderNodeMixShader')
L(ray.outputs['Is Camera Ray'], pick.inputs['Fac'])
L(amb.outputs['Background'], pick.inputs[1])
L(bg.outputs['Background'], pick.inputs[2])
L(pick.outputs['Shader'], out.inputs['Surface'])

if bd.get('below'):
    SIZE, DEPTH = 480 * bd.get('scale', 1), 110
    bpy.ops.mesh.primitive_plane_add(size=SIZE * 5, location=g2b(W / 2, -6 - DEPTH, H / 2))
    land = bpy.context.active_object
    land.name = 'Land'
    land.rotation_euler.z = math.radians(bd.get('rotation', 0))
    for loop in land.data.uv_layers.active.data:  # the painting repeats mirrored past its edge, five across
        loop.uv = (loop.uv - Vector((0.5, 0.5))) * 5 + Vector((0.5, 0.5))
    lm = bpy.data.materials.new('Land')
    lm.use_nodes = True
    ln = lm.node_tree
    ln.nodes.clear()
    tex = ln.nodes.new('ShaderNodeTexImage')
    tex.image, tex.extension = image(bd['below']), 'MIRROR'
    tint = ln.nodes.new('ShaderNodeMix')
    tint.data_type, tint.blend_type = 'RGBA', 'MULTIPLY'
    tint.inputs['Factor'].default_value = 1.0
    sc = hexcol(env['sun']['color'])
    tint.inputs['B'].default_value = tuple(c * 0.4 + 0.6 for c in sc[:3]) + (1,)
    ln.links.new(tex.outputs['Color'], tint.inputs['A'])
    em = ln.nodes.new('ShaderNodeEmission')  # a painting: lit as painted, not by the sun
    ln.links.new(tint.outputs['Result'], em.inputs['Color'])
    lo = ln.nodes.new('ShaderNodeOutputMaterial')
    ln.links.new(em.outputs['Emission'], lo.inputs['Surface'])
    land.data.materials.append(lm)

# ---- haze between the islet and the land: a thin volume under the board, so the painting melts into distance
bpy.ops.mesh.primitive_cube_add(size=1, location=g2b(W / 2, -60, H / 2))
mist = bpy.context.active_object
mist.name = 'Mist'
mist.scale = (W + 900, H + 900, 112)
mat = bpy.data.materials.new('Mist')
mat.use_nodes = True
mn = mat.node_tree
mn.nodes.clear()
vol = mn.nodes.new('ShaderNodeVolumePrincipled')
vol.inputs['Color'].default_value = hexcol(env['heightFog']['color'])
vol.inputs['Density'].default_value = 0.0035
mo = mn.nodes.new('ShaderNodeOutputMaterial')
mn.links.new(vol.outputs['Volume'], mo.inputs['Volume'])
mist.data.materials.append(mat)

# ---- camera: the flight ends exactly on the game's opening view
cam_data = bpy.data.cameras.new('Camera')
cam_data.sensor_fit = 'VERTICAL'
cam_data.angle_y = math.radians(info['camera']['fov'])
cam_data.clip_end = 2000
cam = bpy.data.objects.new('Camera', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
px, py, pz = info['camera']['position']
qx, qy, qz, qw = info['camera']['quaternion']
end_pos = g2b(px, py, pz)
end_rot = Quaternion((1, 0, 0), math.radians(90)) @ Quaternion((qw, qx, qy, qz))
# what the game camera looks at, on the board's ground
fwd = end_rot @ Vector((0, 0, -1))
t = (end_pos.z - 1.0) / max(1e-3, -fwd.z)
end_look = end_pos + fwd * t

target = bpy.data.objects.new('Look', None)
scene.collection.objects.link(target)
track = cam.constraints.new('TRACK_TO')
track.target, track.track_axis, track.up_axis = target, 'TRACK_NEGATIVE_Z', 'UP_Y'

# keys in game coordinates (x, up, z): far out in the haze, round the south cliff, up to the party by the fire
centre = (W / 2, 0, H / 2)
KEYS = [
    (1, (-46, -6, H + 44), centre),
    (int(END * 0.42), (-10, 6, H + 30), (W / 2, -1, H * 0.62)),
    (int(END * 0.78), None, None),  # filled below: on the line into the game view
    (END, (px, py, pz), None),
]
approach = end_pos + (end_pos - end_look).normalized() * 9
for f, pos, look in KEYS:
    scene.frame_set(f)
    cam.location = end_pos if f == END else approach if pos is None else g2b(*pos)
    target.location = end_look if look is None else g2b(*look)
    cam.keyframe_insert('location', frame=f)
    target.keyframe_insert('location', frame=f)
for o in (cam, target):
    for fc in o.animation_data.action.fcurves if hasattr(o.animation_data.action, 'fcurves') else []:
        for k in fc.keyframe_points:
            k.interpolation = 'BEZIER'
            k.easing = 'AUTO'
# the last second holds still, so the board takes over without a jump
cam.keyframe_insert('location', frame=END + FPS)
target.keyframe_insert('location', frame=END + FPS)

# ---- render
scene.frame_start, scene.frame_end = 1, END + FPS
scene.render.fps = FPS
for engine in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
    try:
        scene.render.engine = engine
        break
    except TypeError:
        continue
scene.render.resolution_x, scene.render.resolution_y = (960, 540) if FAST else (1280, 720)
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in [i.identifier for i in scene.view_settings.bl_rna.properties['look'].enum_items] else 'None'
ee = scene.eevee
for prop, value in (('taa_render_samples', 16 if FAST else 32), ('use_shadows', True), ('use_raytracing', not FAST),
                    ('volumetric_tile_size', '8' if FAST else '4'), ('volumetric_end', 600.0)):
    if hasattr(ee, prop):
        setattr(ee, prop, value)
cam_data.dof.use_dof = True
cam_data.dof.aperture_fstop = 5.6
cam_data.dof.focus_object = target
scene.render.image_settings.file_format = 'PNG'
frames = DIR / 'frames'
frames.mkdir(exist_ok=True)
print('camera end', tuple(round(v, 2) for v in end_pos), 'look', tuple(round(v, 2) for v in end_look))
if STILLS:
    for f in STILLS:
        scene.frame_set(f)
        scene.render.filepath = str(DIR / f'still_{f:04d}.png')
        bpy.ops.render.render(write_still=True)
else:
    scene.render.filepath = str(frames / 'f_')
    bpy.ops.render.render(animation=True)
    if not FAST:
        video = PUBLIC / 'assets/intros' / f"{info['mapId']}.webm"
        video.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-framerate', str(FPS), '-i', str(frames / 'f_%04d.png'), '-c:v', 'libvpx-vp9',
                        '-crf', '34', '-b:v', '0', '-row-mt', '1', '-pix_fmt', 'yuv420p', '-an', str(video)], check=True)
        print('video', video, video.stat().st_size // 1024, 'KB')
bpy.ops.wm.save_as_mainfile(filepath=str(DIR / 'intro.blend'))
