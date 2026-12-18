"""Validate generated GLB in Blender 4.5 and optionally save native editable scenes."""
from pathlib import Path
import sys
import bpy

ROOT = Path(__file__).resolve().parents[2]


def check(path, save=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    assert bpy.ops.import_scene.gltf(filepath=str(path),bone_heuristic='BLENDER')=={'FINISHED'}
    rig, = (obj for obj in bpy.context.scene.objects if obj.type=='ARMATURE')
    assert all(rig.data.bones.get(name) for name in ('Root','Chest','Head','WeaponL','WeaponR'))
    assert len(bpy.data.actions)>=20
    # Blender adds an unskinned icosphere as the bone widget on import.
    widgets = {bone.custom_shape for bone in rig.pose.bones}
    meshes = [obj for obj in bpy.context.scene.objects if obj.type=='MESH' and obj not in widgets]
    assert meshes
    for mesh in meshes:
        assert mesh.find_armature()==rig
        assert mesh.data.materials and all(mesh.data.materials)
        assert not mesh.data.validate()
        assert all(v.normal.length>.95 for v in mesh.data.vertices)
    print(path.name,len(rig.data.bones),'bones,',len(bpy.data.actions),'actions')
    if save:
        dest=ROOT/'art/blender/characters'/f'{path.stem}.blend'
        dest.parent.mkdir(parents=True,exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True)


if __name__=='__main__':
    files = sorted((ROOT/'apps/web/public/assets/models/characters').glob('*.glb'))
    assert len(files)==11 and len(set(p.read_bytes() for p in files))==11
    for path in files:
        check(path, '--save' in sys.argv)
