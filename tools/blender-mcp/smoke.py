"""Real MCP round-trip against interactive Blender: model, PBR material, viewport screenshot, render, GLB export.

Run with the MCP server's own Python (it ships the `mcp` client):
    & "$(uv tool dir)/blender-mcp/Scripts/python.exe" tools/blender-mcp/smoke.py
Starts its own Blender with the MCP add-on on localhost:9877 and closes it at the end; a Blender on 9876 is never touched.
Outputs go to test-results/blender-mcp/ (ignored by git).
"""
import asyncio, base64, glob, json, os, socket, subprocess, sys, time
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'test-results' / 'blender-mcp'
BLENDER = os.environ.get('BLENDER_EXE') or sorted(glob.glob('C:/Program Files/Blender Foundation/*/blender.exe'))[-1]

MODEL = r'''
import bpy, bmesh
bpy.ops.wm.read_homefile(use_empty=True)
mesh = bpy.data.meshes.new('smoke_pillar'); obj = bpy.data.objects.new('smoke_pillar', mesh)
bpy.context.scene.collection.objects.link(obj)
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.3, radius2=0.24, depth=2.0)
bmesh.ops.bevel(bm, geom=[e for e in bm.edges], offset=0.02, segments=2, affect='EDGES'); bm.to_mesh(mesh); bm.free()
mat = bpy.data.materials.new('smoke_stone'); mat.use_nodes = True
bsdf = mat.node_tree.nodes['Principled BSDF']
bsdf.inputs['Base Color'].default_value = (0.42, 0.39, 0.35, 1); bsdf.inputs['Roughness'].default_value = 0.85
obj.data.materials.append(mat)
scene = bpy.context.scene
cam = bpy.data.objects.new('smoke_cam', bpy.data.cameras.new('smoke_cam'))
cam.location = (3.2, -3.2, 2.2); cam.rotation_euler = (1.1, 0, 0.785); scene.collection.objects.link(cam); scene.camera = cam
sun = bpy.data.objects.new('smoke_sun', bpy.data.lights.new('smoke_sun', 'SUN')); sun.location = (2, -2, 4)
scene.collection.objects.link(sun)
for area in bpy.context.window_manager.windows[0].screen.areas:  # no context.screen inside the add-on's timer
    if area.type == 'VIEW_3D':
        area.spaces.active.shading.type = 'MATERIAL'
print(len(mesh.polygons), 'faces')
'''
EDIT = "import bpy;b=bpy.data.materials['smoke_stone'].node_tree.nodes['Principled BSDF'];b.inputs['Metallic'].default_value=0.1;print(tuple(round(v,2) for v in b.inputs['Base Color'].default_value), b.inputs['Roughness'].default_value)"


PORT = 9877  # own Blender instance: never drive (and wipe) a Blender someone has open on 9876
# The add-on refuses to start without online access; --online-mode grants it for this launch only.
START = ("import bpy,addon_utils;addon_utils.enable('bl_ext.user_default.mcp');"
         "from bl_ext.user_default.mcp import mcp_to_blender_server as s,execute_interactive as e;"
         f"s.start('localhost',{PORT});bpy.app.timers.register(e.run,first_interval=0.1,persistent=True)")


def listening():
    with socket.socket() as s:
        return s.connect_ex(('localhost', PORT)) == 0


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    assert not listening(), f'port {PORT} busy'
    blender = subprocess.Popen([BLENDER, '--online-mode', '--python-expr', START])
    try:
        for _ in range(120):
            if listening(): break
            time.sleep(1)
        else:
            sys.exit(f'Blender MCP add-on is not listening on localhost:{PORT}')
        await session()
    finally:
        blender.terminate()


async def session():
    server = StdioServerParameters(command='blender-mcp', env={**os.environ, 'BLENDER_PATH': BLENDER, 'BLENDER_MCP_PORT': str(PORT)})
    async with stdio_client(server) as (r, w), ClientSession(r, w) as mcp:
        await mcp.initialize()
        tools = {t.name for t in (await mcp.list_tools()).tools}
        report = {'tools': len(tools)}

        async def call(name, **args):
            res = await mcp.call_tool(name, args)
            assert not res.isError, (name, res.content)
            # Python errors inside Blender come back as a normal result with status "error".
            for c in res.content:
                if getattr(c, 'type', '') == 'text' and c.text.lstrip().startswith('{'):
                    assert json.loads(c.text).get('status') == 'ok', (name, c.text[-600:])
            return res.content

        def text(content):
            return ' '.join(c.text for c in content if getattr(c, 'type', '') == 'text')

        report['create'] = text(await call('execute_blender_code', code=MODEL))[-200:]
        report['material'] = text(await call('execute_blender_code', code=EDIT))[-200:]
        report['objects'] = text(await call('get_objects_summary'))[:300]
        shot = next(c for c in await call('get_screenshot_of_area_as_image', area_ui_type='VIEW_3D') if c.type == 'image')
        (OUT / 'viewport.png').write_bytes(base64.b64decode(shot.data))
        render = OUT / 'render.png'
        # The tool renders into Blender's temp dir (deleted on quit) and returns that path.
        done = text(await call('render_viewport_to_path', output_path='render.png'))
        render.write_bytes(Path(json.loads(done)['result']['filepath']).read_bytes())
        glb = OUT / 'smoke_pillar.glb'
        await call('execute_blender_code', code=f"import bpy;bpy.ops.export_scene.gltf(filepath={str(glb)!r},export_format='GLB',use_selection=False)")
        for p in (OUT / 'viewport.png', render, glb):
            assert p.exists() and p.stat().st_size > 1000, p
            report[p.name] = p.stat().st_size
    print(json.dumps(report, indent=1))


asyncio.run(main())
