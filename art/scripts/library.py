"""ASHES art library: CC0/own PBR materials catalogued in art/library/manifest.json.

System Python (no bpy needed):
    python -B art/scripts/library.py list [--category materials/metals] [--license "CC0 1.0"] [--tag rust]
    python -B art/scripts/library.py check          # every map of every asset is on disk
    python -B art/scripts/library.py sync           # download only the assets whose maps are missing (sha256 verified)

Inside Blender (pnpm blender ...): import library; mat = library.pbr_material('steel', 'acg-metal038', tint=(.6,.6,.6), scale=1.2)
The texture files are not committed (.gitignore); `sync` restores them from the manifest's download URLs.
"""
import hashlib, io, json, sys, urllib.request, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT / 'art/library/manifest.json'


def load():
    return json.loads(MANIFEST.read_text(encoding='utf-8'))


def assets(category=None, license=None, tag=None):
    for a in load()['assets']:
        if category and not a['category'].startswith(category): continue
        if license and a['license'] != license: continue
        if tag and tag not in a['tags']: continue
        yield a


def find(asset_id):
    for a in load()['assets']:
        if a['id'] == asset_id: return a
    raise KeyError(f'{asset_id} is not in {MANIFEST}')


def missing(a):
    return [m for m in a['maps'].values() if not (ROOT / a['path'] / m).exists()]


def sync(a):
    if not missing(a): return False
    data = urllib.request.urlopen(urllib.request.Request(a['download_url'], headers={'User-Agent': 'ashes-art-pipeline'}), timeout=300).read()
    if hashlib.sha256(data).hexdigest() != a['archive_sha256']: raise RuntimeError(f'{a["id"]}: sha256 mismatch, download rejected')
    dest = ROOT / a['path']; dest.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        for n in z.namelist():
            base = Path(n).name
            if base in a['maps'].values(): (dest / base).write_bytes(z.read(n))
    return True


# ---------------------------------------------------------------- Blender side
def pbr_material(name, asset_id, tint=None, scale=1.0, rough=(1.0, 0.0), metal=None, normal=1.0, alpha=True):
    """Principled BSDF fed by the asset's maps through the mesh UVs (1 UV unit = `scale` metres of texture).
    tint multiplies Base Color; rough is (multiply, add) on the roughness map; metal overrides the Metalness map;
    opacity maps become alpha clip when `alpha`. Colour maps are sRGB, every other map Non-Color."""
    import bpy
    a = find(asset_id)
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs[0], out.inputs[0])
    uv = nt.nodes.new('ShaderNodeTexCoord')
    mapping = nt.nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (1 / scale, 1 / scale, 1)
    nt.links.new(uv.outputs['UV'], mapping.inputs['Vector'])

    def tex(key, colour=False):
        f = a['maps'].get(key)
        if not f: return None
        img = bpy.data.images.get(f) or bpy.data.images.load(str(ROOT / a['path'] / f), check_existing=True)
        img.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = img; n.extension = 'REPEAT'
        nt.links.new(mapping.outputs[0], n.inputs['Vector'])
        return n

    col = tex('color', True)
    if col:
        src = col.outputs['Color']
        if tint:
            mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1
            nt.links.new(src, mix.inputs['A']); mix.inputs['B'].default_value = (*tint, 1); src = mix.outputs['Result']
        nt.links.new(src, bsdf.inputs['Base Color'])
    r = tex('roughness')
    if r:
        mr = nt.nodes.new('ShaderNodeMath'); mr.operation = 'MULTIPLY_ADD'; mr.inputs[1].default_value, mr.inputs[2].default_value = rough
        mr.use_clamp = True
        nt.links.new(r.outputs['Color'], mr.inputs[0]); nt.links.new(mr.outputs[0], bsdf.inputs['Roughness'])
    if metal is not None: bsdf.inputs['Metallic'].default_value = metal
    else:
        mt = tex('metalness')
        if mt: nt.links.new(mt.outputs['Color'], bsdf.inputs['Metallic'])
    n = tex('normal')
    if n:
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = normal
        nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    o = tex('opacity')
    if o and alpha:
        nt.links.new(o.outputs['Color'], bsdf.inputs['Alpha'])
        m.surface_render_method = 'DITHERED'
    m['ashes_asset'] = asset_id
    return m


def unwrap_world(ob, seam_angle=66.0):
    """Smart-project UVs scaled so that one UV unit is one metre of surface: tiling textures keep their
    physical size on every piece, whatever its bounding box. The mesh is unwrapped on its base geometry."""
    import bpy, bmesh, math
    me = ob.data
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(seam_angle), island_margin=.003, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    bm = bmesh.new(); bm.from_mesh(me); uvl = bm.loops.layers.uv.active
    a3 = sum(f.calc_area() for f in bm.faces)
    a2 = 0.
    for f in bm.faces:
        pts = [l[uvl].uv for l in f.loops]
        a2 += abs(sum(pts[i].x * pts[(i + 1) % len(pts)].y - pts[(i + 1) % len(pts)].x * pts[i].y for i in range(len(pts)))) / 2
    s = math.sqrt(a3 / a2) if a2 > 0 else 1
    for f in bm.faces:
        for l in f.loops: l[uvl].uv *= s
    bm.to_mesh(me); bm.free()
    return s


if __name__ == '__main__':
    args = sys.argv[1:]
    cmd = args[0] if args else 'list'
    opt = {args[i]: args[i + 1] for i in range(1, len(args) - 1, 2)}
    if cmd == 'list':
        for a in assets(opt.get('--category'), opt.get('--license'), opt.get('--tag')):
            print(f"{a['id']:22s} {a['category']:20s} {a['license']:9s} {a['resolution']}px  {a['name']}  [{', '.join(a['maps'])}]  {'OK' if not missing(a) else 'FALTAN ' + ','.join(missing(a))}")
    elif cmd == 'check':
        bad = [(a['id'], missing(a)) for a in assets() if missing(a)]
        for i, m in bad: print(i, 'faltan', m)
        print(f'{len(load()["assets"]) - len(bad)} completos, {len(bad)} incompletos'); sys.exit(1 if bad else 0)
    elif cmd == 'sync':
        n = sum(sync(a) for a in assets()); print(f'{n} activos descargados')
    else:
        print(__doc__); sys.exit(2)
