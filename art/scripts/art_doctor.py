"""Audit of the local art environment. Idempotent and read-only; prints one line per component and exits 1 if
anything REQUIRED is missing.

    pnpm blender art/scripts/art_doctor.py [--json out.json]

States: INSTALLED_AND_WORKING, INSTALLED_BUT_NOT_CONFIGURED, INSTALLED_BUT_NOT_WORKING, MISSING, OPTIONAL.
MakeHuman asset packs live outside the repository (MPFB user data); the material library's textures are restored
with `python -B art/scripts/library.py sync`.
"""
import json, os, shutil, subprocess, sys
from pathlib import Path
import addon_utils, bpy

ROOT = Path(__file__).resolve().parents[2]
rows = []


def row(name, state, detail='', required=False):
    rows.append({'component': name, 'state': state, 'detail': detail, 'required': required})


v = bpy.app.version
row('Blender', 'INSTALLED_AND_WORKING' if v >= (5, 3, 0) else 'INCOMPATIBLE', bpy.app.version_string, True)
try:
    p = bpy.context.preferences.addons['cycles'].preferences; p.get_devices()
    gpus = [d.name for d in p.devices if d.type in ('CUDA', 'OPTIX', 'HIP', 'ONEAPI', 'METAL')]
    row('GPU render (Cycles)', 'INSTALLED_AND_WORKING' if gpus else 'OPTIONAL', ', '.join(sorted(set(gpus))) or 'solo CPU')
except Exception as e:
    row('GPU render (Cycles)', 'INSTALLED_BUT_NOT_WORKING', str(e))
mods = {m.__name__: m for m in addon_utils.modules()}


def addon(key, label, required=False, optional=False):
    m = mods.get(key)
    if not m:
        row(label, 'OPTIONAL' if optional else 'MISSING', key, required); return False
    ver = '.'.join(map(str, addon_utils.module_bl_info(m).get('version') or ()))
    try:
        addon_utils.enable(key, default_set=False)
        row(label, 'INSTALLED_AND_WORKING', ver, required); return True
    except Exception as e:
        row(label, 'INSTALLED_BUT_NOT_WORKING', f'{ver}: {e}', required); return False


if addon('bl_ext.blender_org.mpfb', 'MPFB 2 (anatomía humana)', required=True):
    from bl_ext.blender_org.mpfb.services.locationservice import LocationService
    data = Path(LocationService.get_user_data())
    packs = {k: len(os.listdir(data / k)) if (data / k).exists() else 0 for k in ('skins', 'eyes', 'hair', 'clothes')}
    row('MakeHuman asset packs (CC0)', 'INSTALLED_AND_WORKING' if packs['skins'] else 'INSTALLED_BUT_NOT_CONFIGURED',
        f'{data}: ' + ', '.join(f'{k} {n}' for k, n in packs.items()), True)
addon('io_scene_gltf2', 'Exportador glTF 2.0', required=True)
addon('rigify', 'Rigify', optional=True)
addon('node_wrangler', 'Node Wrangler', optional=True)
addon('bl_ext.blender_org.looptools', 'LoopTools', optional=True)
addon('bl_ext.blender_org.blenderkit', 'BlenderKit', optional=True)
m = mods.get('bl_ext.user_default.mcp')
row('Blender MCP (Blender Lab)', 'INSTALLED_BUT_NOT_CONFIGURED' if m else 'OPTIONAL',
    'extensión instalada; el pipeline va por scripts sin interfaz, sin cliente MCP configurado' if m else 'no instalada')
import numpy; row('NumPy (Python de Blender)', 'INSTALLED_AND_WORKING', numpy.__version__, True)
try:
    out = subprocess.run(['python', '-c', 'import numpy, PIL; print(numpy.__version__, PIL.__version__)'],
                         capture_output=True, text=True, timeout=60)
    row('Python del sistema + NumPy + Pillow', 'INSTALLED_AND_WORKING' if out.returncode == 0 else 'MISSING', out.stdout.strip() or out.stderr.strip()[-120:], True)
except Exception as e:
    row('Python del sistema + NumPy + Pillow', 'MISSING', str(e), True)
for tool in ('node', 'pnpm', 'ffmpeg', 'git'):
    row(tool, 'INSTALLED_AND_WORKING' if shutil.which(tool) else 'MISSING', shutil.which(tool) or '', tool in ('node', 'pnpm'))
row('Git LFS para .blend', 'INSTALLED_AND_WORKING' if shutil.which('git-lfs') else 'MISSING', '', False)
sys.path.insert(0, str(Path(__file__).parent))
import library
bad = [a['id'] for a in library.assets() if library.missing(a)]
n = len(library.load()['assets'])
row('Biblioteca de materiales PBR', 'INSTALLED_AND_WORKING' if not bad else 'INSTALLED_BUT_NOT_CONFIGURED',
    f'{n - len(bad)}/{n} activos con mapas en disco' + (f'; faltan {bad}: python -B art/scripts/library.py sync' if bad else ''), True)
for name, path in [('Maestro Kael puerta B', 'art/blender/kael/kael_base.blend'), ('Maestro Kael puerta C', 'art/blender/kael/kael_head.blend'),
                   ('Maestro Kael puerta D', 'art/blender/kael/kael_gear.blend'), ('Maestro Kael puerta E', 'art/blender/kael/kael_pbr.blend')]:
    row(name, 'INSTALLED_AND_WORKING' if (ROOT / path).exists() else 'MISSING', path + ' (regenerable con los scripts kael_*.py)')

w = max(len(r['component']) for r in rows)
for r in rows:
    print(f"{r['component']:{w}s}  {r['state']:30s} {r['detail']}")
if '--json' in sys.argv:
    Path(sys.argv[sys.argv.index('--json') + 1]).write_text(json.dumps(rows, indent=1, ensure_ascii=False), encoding='utf-8')
failed = [r for r in rows if r['required'] and r['state'] in ('MISSING', 'INSTALLED_BUT_NOT_WORKING', 'INCOMPATIBLE', 'INSTALLED_BUT_NOT_CONFIGURED')]
print(f"\n{len(failed)} componentes obligatorios con problemas" if failed else "\nEntorno artístico completo")
sys.exit(1 if failed else 0)
