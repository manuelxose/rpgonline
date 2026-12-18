"""Compact indexed glTF with a single armature and per-vertex miniature paint."""
import json
import struct
import numpy as np
from mathutils.bvhtree import BVHTree


def bake_crevices(points, normals, faces, colors):
    """Local occlusion in bind space. Short rays keep independent moving parts readable."""
    tree = BVHTree.FromPolygons(points.tolist(),[tri for part in faces.values() for tri in part],
                               all_triangles=True)
    i = np.arange(30)
    z = 2*(i+.5)/len(i)-1
    r = np.sqrt(1-z*z)
    phi = 2.39996323*i
    directions = np.stack((r*np.cos(phi), r*np.sin(phi), z),axis=1)
    rays = directions.tolist()
    weights = np.maximum(0,normals @ directions.T)
    origins = (points+.001*normals).tolist()
    for index,(origin,row) in enumerate(zip(origins,weights)):
        shade = 0.
        for j in np.nonzero(row)[0]:
            dist = tree.ray_cast(origin,rays[j],.14)[3]
            if dist is not None:
                shade += row[j]*(1.-dist/.14)
        value = (1.-.84*shade/row.sum())**1.54
        colors[index][:3] = [round(component*value) for component in colors[index][:3]]


def write_glb(path, vertices, faces, colors, joints, weights, bones, clips, glow):
    binary = bytearray()
    accessors, views, animations = [], [], []

    def data(rows, kind, dtype='<f4', normalized=False):
        array = np.asarray(rows, dtype=dtype)
        assert array.size and np.isfinite(array).all()
        index = len(views)
        views.append(dict(buffer=0, byteLength=array.nbytes, byteOffset=len(binary)))
        binary.extend(array.tobytes())
        binary.extend(bytes(-len(binary) % 4))
        accessor = dict(bufferView=index, count=len(array), type=kind,
                        componentType={'<f4':5126,'<u2':5123,'u1':5121}[dtype])
        if kind in ('VEC3', 'SCALAR'):
            accessor.update(min=array.min(0).reshape(-1).tolist(), max=array.max(0).reshape(-1).tolist())
        if normalized:
            accessor['normalized'] = True
        accessors.append(accessor)
        return index

    points = np.array(vertices)
    assert len(points)<65536 and len(bones)<256
    assert np.allclose(np.sum(weights, axis=1), 255)
    assert points[:,1].min()>-.01 and 1 < points[:,1].max() < 3.2
    normals = np.zeros_like(points)
    for indices in faces.values():
        sub = points[indices]
        face_normals = np.cross(sub[:,1]-sub[:,0],sub[:,2]-sub[:,0])
        assert (np.linalg.norm(face_normals,axis=1)>1e-12).all()
        for col in range(3):
            np.add.at(normals, np.asarray(indices)[:,col], face_normals)
    lengths = np.linalg.norm(normals, axis=1)
    assert lengths.min()>0
    normals /= lengths[:,None]
    bake_crevices(points,normals,faces,colors)
    attributes = dict(POSITION=data(points,'VEC3'), NORMAL=data(normals,'VEC3'),
                      COLOR_0=data(colors,'VEC4','u1',True), JOINTS_0=data(joints,'VEC4','u1'),
                      WEIGHTS_0=data(weights,'VEC4','u1',True))
    primitives, materials = [], []
    for material, indices in faces.items():
        name, metalness, roughness = material
        materials.append(dict(name=name,pbrMetallicRoughness=dict(
            metallicFactor=metalness,roughnessFactor=roughness),
            emissiveFactor=glow if name=='Lumen' else [0,0,0]))
        primitives.append(dict(attributes=attributes,indices=data(np.ravel(indices),'SCALAR','<u2'),
                               material=len(primitives)))

    nodes, inverse = [], []
    ids = {name:i for i,name in enumerate(bones)}
    for name,(parent,position) in bones.items():
        offset = position-bones[parent][1] if parent else position
        nodes.append(dict(name=name,translation=list(offset)))
        if parent:
            nodes[ids[parent]].setdefault('children',[]).append(ids[name])
        matrix = np.identity(4)
        matrix[3,:3] = -np.array(position)
        inverse.append(matrix.ravel())
    nodes.append(dict(name=path.stem,mesh=0,skin=0))
    for name,tracks in clips.items():
        channels,samplers,times = [],[],{}
        for (bone,kind), keys in tracks.items():
            time = tuple(t for t,value in keys)
            assert all(a<b for a,b in zip(time,time[1:]))
            if time not in times:
                times[time]=data(time,'SCALAR')
            outputs = [value for t,value in keys]
            channels.append(dict(sampler=len(samplers),target=dict(node=ids[bone],path=kind)))
            samplers.append(dict(input=times[time],output=data(outputs,'VEC4' if kind=='rotation' else 'VEC3')))
        animations.append(dict(name=name,channels=channels,samplers=samplers))

    skin = dict(joints=list(ids.values()),skeleton=0,inverseBindMatrices=data(inverse,'MAT4'))
    document = dict(asset=dict(version='2.0',generator='Ashes of the Hollow • M03B'),
                    scene=0,scenes=[dict(nodes=[0,len(bones)])],nodes=nodes,
                    meshes=[dict(primitives=primitives)],materials=materials,
                    accessors=accessors,bufferViews=views,buffers=[dict(byteLength=len(binary))],
                    skins=[skin],animations=animations)
    header = json.dumps(document,separators=(',',':')).encode()
    header += b' '*(-len(header)%4)
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(binary),len(header),b'JSON')
                     + header + struct.pack('<I4s',len(binary),b'BIN\0') + binary)
    print(path.stem, len(bones),'joints,',len(clips),'clips,',sum(map(len,faces.values())),
          'triangles,',path.stat().st_size,'bytes',flush=True)
