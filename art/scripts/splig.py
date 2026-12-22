"""Rebuild Splig from the four orthographic views. Run pnpm blender art/scripts/splig.py."""
from math import sin, cos, pi, exp
from pathlib import Path
import subprocess

import bpy
import bmesh
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'art/blender/splig'
GLB = ROOT / 'apps/web/public/assets/models/characters/splig.glb'
COMPRESS = ROOT / 'tools/compress-character.mjs'
S = 1.24 / 851


def point(x, depth, row):
    # Reference pixels relative to the midline, sole at row 869, +Y towards the cape.
    return Vector((x * S, depth * S, (869 - row) * S))


def skeleton():
    tmp = OUT / 'skeleton.glb'
    subprocess.run(['node', COMPRESS, '--decode', ROOT / 'art/legacy/kael-procedural.glb', tmp], check=True)
    bpy.ops.import_scene.gltf(filepath=str(tmp))
    tmp.unlink()
    rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH':
            bpy.data.objects.remove(o, do_unlink=True)
    joints = dict(Pelvis=(0, 0, 604), Spine=(0, 0, 516), Chest=(0, 0, 399),
                  Neck=(0, -11, 315), Head=(0, -33, 278), Cape=(0, 123, 302),
                  Hem=(0, 143, 415), Skirt=(0, 0, 552))
    for k, side in [(-1, 'R'), (1, 'L')]:
        for name, x, d, z in [
            ('Thigh', 85, 0, 604), ('Shin', 96, -16, 728), ('Foot', 104, 0, 810),
            ('Toes', 116, -68, 847), ('Clavicle', 55, 0, 325), ('Arm', 144, 0, 354),
            ('Forearm', 191, -13, 460), ('Hand', 204, -48, 540), ('Weapon', 204, -71, 578),
        ]:
            joints[name + side] = k*x, d, z
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    delta = {}
    for b in sorted(rig.data.edit_bones, key=lambda b: len(b.parent_recursive)):
        delta[b.name] = (rig.matrix_world.inverted() @ point(*joints[b.name]) - b.head
                         if b.name in joints else delta.get(b.parent.name if b.parent else '', Vector()))
    for b in rig.data.edit_bones:
        b.head += delta[b.name]
        b.tail += delta[b.name]
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.animation_data.action = None
    for bone in rig.pose.bones:
        bone.matrix_basis.identity()
    rig.name = 'SpligRig'
    return rig


def material(name, color, rough, metal=0, atlas=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    bs = tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*color, 1)
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = metal
    if atlas:
        tex = tree.nodes.new('ShaderNodeTexImage')
        tex.image = sheet
        tree.links.new(tex.outputs['Color'], bs.inputs['Base Color'])
    return m


def blend(row, chain):
    if isinstance(chain, str):
        return {chain: 1.0}
    for (a, first), (b, last) in zip(chain, chain[1:]):
        if row <= b:
            w = max(0, (row-a)/(b-a))
            return {first: 1-w, last: w} if first != last else {first: 1}
    return {chain[-1][1]: 1}


def atlas_interior():
    # Keep UV samples inside the silhouette, including a margin for mip filtering.
    rgba = np.empty(W*H*4, dtype=np.float32)
    sheet.pixels.foreach_get(rgba)
    inside = rgba.reshape(H, W, 4)[::-1, :, :3].min(axis=2) < .57
    for _ in range(5):
        inside = (inside & np.roll(inside, 1, 0) & np.roll(inside, -1, 0)
                  & np.roll(inside, 1, 1) & np.roll(inside, -1, 1))
    return inside


def project(x, y):
    a, b = int(x), int(y)
    if not interior[b, a]:
        i, j = max(0, b-40), max(0, a-40)
        ys, xs = np.nonzero(interior[i:b+41, j:a+41])
        idx = ((xs+j-x)**2 + (ys+i-y)**2).argmin()
        x, y = xs[idx]+j+.5, ys[idx]+i+.5
    return x/W, 1-y/H


def surface(name, coords, faces, uvs, weights, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([point(*p) for p in coords], [], faces)
    mesh.materials.append(mat)
    if uvs:
        layer = mesh.uv_layers.new(name='Atlas')
        for f, loops in zip(mesh.polygons, uvs):
            for i, (x, y) in zip(f.loop_indices, loops):
                layer.data[i].uv = project(x, y)
            f.use_smooth = True
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    groups = {}
    for i, skin in enumerate(weights):
        for bone, w in skin.items():
            if w > 0:
                if bone not in groups:
                    groups[bone] = obj.vertex_groups.new(name=bone)
                groups[bone].add([i], w, 'REPLACE')
    parts.append(obj)
    return obj


def loft(name, rows, bones, mat=None, n=40, deform=None, uv=None, side=0):
    """Intervals measured on front and profile (row, centre X, half-width, front, back).
    Each chart gets separate loop UVs across its seam. End caps are recessed into overlaps.
    """
    coords, params, faces, uvs, weights = [], [], [], [], []
    for row, cx, width, front, back in rows:
        for i in range(n):
            angle = 2*pi*i/n
            s, c = sin(angle), cos(angle)
            x, d = cx + width*s, (front+back - (back-front)*c)/2
            pos = deform(x, d, row, s, c, angle) if deform else (x, d, row)
            coords.append(pos)
            params.append((s, c, row, cx, width))
            weights.append(blend(row, bones))
    def face(indices, chart):
        faces.append(indices)
        loops = []
        for j in indices:
            x, d, y = coords[j]
            s, c, row, cx, width = params[j]
            if chart == 'side' and name in ('Cap', 'Riveted rim', 'Wolf mantle', 'Cape', 'Cuirass',
                                            'Doublet', 'Belt', 'Skirt', 'Goblin', 'Pinna'):
                # Depth-dependent profile charts avoid a pinched seam at the silhouette.
                u, v = 700 + d*.86, y
                if name == 'Cap':
                    u = 706 + d*.82 + max(0, 130-row)*.47
                    v = max(36, y)
                elif name == 'Riveted rim':
                    v = 179 + (row-161)*.76 - c*14
                elif name == 'Wolf mantle':
                    u, v = 712 + d*.70, 276 + (y-274)*.53
                elif name == 'Cape':
                    u = 811 + (d-107)*.52
                elif name == 'Goblin':
                    # Keep the corner of the smile in the front chart only.
                    u = 706 + d*.94 + 21*exp(-((y-249)/22)**2)
                elif name == 'Pinna':
                    u, v = 714 + (abs(x)-112)*.63 + (d+25)*.36, 216+(y-216)*.72
                elif name in ('Cuirass', 'Doublet'):
                    u = 588 + (d+78)*.46
                elif name in ('Belt', 'Skirt'):
                    u = 749 + d*.28
                xy = (u, v)
            elif uv:
                xy = uv(chart, x, d, y, s, c, row, cx, width)
            elif chart == 'side':
                xy = (701 + d*.86, y)
            elif chart == 'back':
                xy = (1138 - x*.955, y)
            else:
                xy = (250 + x*.96, y)
            loops.append(xy)
        uvs.append(loops)
    for k in range(len(rows)-1):
        for i in range(n):
            a, b = k*n+i, k*n+(i+1)%n
            c = cos(2*pi*(i+.5)/n)
            span = {'Cap': .46, 'Riveted rim': .49, 'Wolf mantle': .46, 'Cape': .56,
                    'Goblin': .54, 'Pinna': .51, 'Cuirass': .41, 'Doublet': .35,
                    'Belt': .38, 'Skirt': .35}.get(name, side)
            face([a, a+n, b+n, b], 'side' if abs(c)<span else 'front' if c>0 else 'back')
    face(list(range(n)), 'front')
    face(list(range(len(coords)-1, len(coords)-n-1, -1)), 'back')
    return surface(name, coords, faces, uvs, weights, mat or cloth)


def face_relief(x, d, y, s, c, angle):
    # Cheeks, orbital recesses, long hooked nose, smile, lip and double chin.
    def mound(x0, y0, w, h):
        return exp(-((abs(x)-x0)/w)**2 - ((y-y0)/h)**2)
    if c > 0:
        d -= c * (14*mound(42, 226, 18, 14) - 9*mound(32, 205, 18, 7)
                  + 13*mound(31, 194, 27, 8) + 23*mound(0, 222, 19, 12)
                  + 13*mound(0, 209, 11, 21) + 9*mound(18, 226, 8, 6)
                  - 4*mound(0, 249, 35, 7) + 5*mound(0, 262, 32, 6)
                  + 14*mound(0, 288, 33, 17) - 6*mound(0, 307, 30, 7))
    return x, d, y


def head():
    profile = [(151, 70, -100, 50), (179, 87, -118, 71), (204, 91, -119, 76),
               (229, 94, -124, 77), (253, 94, -124, 74), (275, 97, -127, 70),
               (292, 92, -126, 67), (313, 81, -108, 61), (329, 55, -78, 44), (339, 26, -48, 24)]
    rows = []
    for a, b in zip(profile, profile[1:]):
        for i in range(5):
            y, w, f, r = [v+(t-v)*i/5 for v, t in zip(a, b)]
            rows.append((y, 0, w, f, r))
    loft('Goblin', rows, 'Head', n=88, deform=face_relief, side=.37)
    for k in [-1, 1]:
        def ear(x, d, y, s, c, angle):
            return x, d + 18*max(0, c)**5 + (abs(x)-95)*.32, y
        loft('Pinna', [(190, k*151, 5, -31, -22), (194, k*137, 16, -35, -16),
                       (202, k*119, 26, -43, -11), (211, k*105, 30, -45, 0),
                       (224, k*102, 24, -45, 0), (239, k*98, 16, -38, -3),
                       (250, k*93, 7, -27, -10)], 'Head', n=24, deform=ear,
             uv=lambda chart,x,d,y,*_: (250 + x*.965, y+1))
    # Crown and overhanging hammered rim. A separate curved seam follows the drooping tip.
    loft('Cap', [(19, 31, 6, -31, -19), (27, 25, 20, -44, -3), (42, 21, 33, -56, 6),
                 (55, 13, 37, -64, 15), (78, 5, 43, -73, 23), (94, 3, 54, -85, 32),
                 (105, 3, 56, -92, 40), (123, 1, 67, -102, 49), (148, 0, 77, -113, 56),
                 (173, 0, 84, -118, 66), (182, 0, 81, -113, 62)], 'Head',
         uv=lambda chart,x,d,y,s,c,row,cx,w: ((250+x*.86 if chart=='front' else 1138+x*.83), max(30,y)))
    loft('Fold', [(24, 37, 8, -31, -18), (37, 46, 22, -50, 0), (52, 59, 23, -52, -2),
                  (69, 69, 20, -47, -1), (89, 80, 16, -43, -6), (107, 91, 13, -38, -11),
                  (119, 104, 15, -40, -7), (128, 118, 19, -40, -6), (139, 128, 15, -37, -12),
                  (149, 136, 8, -31, -14), (164, 132, 5, -29, -17), (176, 128, 1, -25, -22)],
         'Head', n=28, uv=lambda chart,x,d,y,s,c,row,cx,w: (250+cx+s*w*.62, min(169,max(32,y))))
    loft('Riveted rim', [(142, 0, 79, -117, 60), (146, 0, 85, -123, 67),
                         (176, 0, 95, -132, 77), (181, 0, 96, -135, 80), (185, 0, 88, -122, 72)],
         'Head', iron, n=64, deform=lambda x,d,y,s,c,a:(x,d,y+30*(1-c)),
         uv=lambda chart,x,d,y,s,c,row,cx,w: (250+x*.94,y) if chart=='front' else (1138-x*.91,row+38+4*(-c)))


def costume():
    spine = [(391, 'Chest'), (511, 'Spine'), (585, 'Pelvis')]
    loft('Doublet', [(294, 0, 83, -69, 86), (327, 0, 123, -95, 98),
                     (385, 0, 132, -120, 115), (437, 0, 133, -141, 118),
                     (461, 0, 140, -156, 119), (482, 0, 146, -169, 122),
                     (510, 0, 151, -177, 123), (534, 0, 146, -172, 124),
                     (562, 0, 132, -155, 115), (594, 0, 125, -125, 97)], spine, n=64,
         deform=lambda x,d,y,s,c,a:(x,d+6*exp(-(x/9)**2-((y-511)/7)**2)*max(0,c),y))
    for i in range(2):
        def plate(x,d,y,s,c,a):
            return x,d,y+(35 if i else 18)*s*s
        loft('Cuirass', [(308+58*i,0,110,-94-28*i,97), (333+48*i,0,132,-111-26*i,111),
                         (356+50*i,0,141,-130-19*i,118), (394+54*i,0,151,-148-17*i,120),
                         (402+54*i,0,153,-152-17*i,121), (405+54*i,0,141,-139-17*i,117)],
             spine, iron, n=56, deform=plate)
    def fur(x,d,y,s,c,a):
        r = (sin(31*a+y*.03)+sin(43*a))*(2+3*(y-233)/90)
        return x+r*s,d-r*c,y+60*max(0,c)**2 + (y-233)*.76*max(0,-c)**3 + r
    loft('Wolf mantle', [(233,0,79,-67,90),(242,0,105,-86,107),(253,0,142,-99,129),
                         (274,0,173,-113,144),(298,0,196,-113,152),(311,0,201,-109,143),
                         (327,0,176,-94,124),(334,0,128,-87,114)], 'Chest', n=136, deform=fur,
         uv=lambda chart,x,d,y,s,c,*_: (250+x*.9, max(266,min(351,y))) if chart=='front'
         else (1138-x*.91, max(246,min(390,y))))
    loft('Cape', [(290,0,127,-9,131),(327,0,136,35,147),(392,0,141,74,153),
                  (465,0,150,87,152),(490,0,153,95,156),(494,0,146,101,149)],
         spine, n=96, deform=lambda x,d,y,s,c,a:(x,d+7*cos(19*a),y+(sin(17*a)*13+sin(31*a)*7) if y>480 else y),
         uv=lambda chart,x,d,y,*_: (1138-x*.89,min(y,480)))
    loft('Skirt', [(548,0,130,-156,114),(573,0,148,-157,124),(602,0,157,-158,130),
                   (626,0,164,-159,137),(658,0,171,-163,145),(663,0,162,-151,134)], 'Pelvis',
         n=112, deform=lambda x,d,y,s,c,a:(x,d+4*cos(a*15),y+(sin(19*a)*13+sin(31*a)*9+42*max(0,c)**60) if y>650 else y),
         uv=lambda chart,x,d,y,s,c,*_: (250+x*.96,min(y,645+33*max(0,c)**96)) if chart=='front'
         else (1138-x*.93,min(y,646)))
    loft('Belt', [(506,0,142,-173,124),(510,0,151,-179,131),(548,0,153,-179,130),
                  (553,0,152,-178,130),(558,0,143,-166,122)], 'Pelvis', n=64,
         deform=lambda x,d,y,s,c,a:(x,d,y+41*max(0,c)**2),
         uv=lambda chart,x,d,y,s,c,*_: (250+x*.95,y+5) if chart=='front' else (1138-x*.95,y))
    loft('Crowned buckle', [(526,0,3,-189,-168),(542,0,26,-199,-165),(554,0,51,-202,-162),
                            (575,0,76,-212,-151),(592,0,68,-210,-151),(601,0,40,-205,-159),
                            (621,0,21,-199,-164),(629,0,4,-185,-170)], 'Pelvis', iron,
         uv=lambda chart,x,d,y,*_: (250+x,y))


def limbs(k, end):
    arm = [(424,'Arm'+end),(482,'Forearm'+end),(517,'Forearm'+end),(552,'Hand'+end)]
    leg = [(675,'Thigh'+end),(747,'Shin'+end),(783,'Shin'+end),(821,'Foot'+end)]
    def mirror(rows):
        return [(y,k*x,w,f,b) for y,x,w,f,b in rows]
    def charts(chart,x,d,y,s,c,row,cx,w):
        if chart=='side':
            return (701+d*.91 if k<0 else 1577-d*.91,y)
        return (250+cx+s*w*.82,y) if chart=='front' else (1138-cx-s*w*.79,y)
    loft('Sleeve', mirror([(344,143,41,-57,44),(380,159,47,-62,45),(409,172,40,-59,41),
                           (430,181,38,-55,36),(451,192,37,-49,36),(465,196,40,-58,30),
                           (480,199,41,-66,21),(508,206,34,-74,1),(546,205,27,-81,-21),
                           (564,205,26,-91,-35)]), arm, n=32, side=.62, uv=charts)
    for i in range(2):
        y = 282+i*53
        loft('Pauldron',mirror([(y,139+i*25,33,-40,42),(y+20,146+i*23,51,-67,61),
                                (y+47,151+i*19,61-i*9,-78,69),(y+59,151+i*20,60-i*10,-82,74),
                                (y+62,151+i*20,56-i*10,-72,70)]),'Arm'+end,iron,side=.6,
             deform=lambda x,d,y,s,c,a:(x,d,y+28*s*s), uv=charts)
    for y,cx,d,w in [(473,201,-25,41),(498,207,-36,35),(521,206,-45,35)]:
        loft('Cuff',mirror([(y,cx,w-4,d-w,d+w),(y+3,cx,w,d-w-4,d+w+2),
                            (y+19,cx,w-2,d-w-8,d+w-6),(y+22,cx,w-6,d-w-6,d+w-11)]),
             'Forearm'+end, n=28, uv=charts, side=.6,
             deform=lambda x,d,y,s,c,a:(x,d,y-8*s*k))
    loft('Fist',mirror([(534,205,24,-79,-25),(548,204,33,-98,-27),(575,202,38,-114,-30),
                         (590,201,40,-116,-35),(604,204,34,-109,-42),(615,207,21,-98,-54),
                         (620,207,10,-86,-67)]),'Hand'+end, n=40, side=.54,
         uv=lambda chart,x,d,y,s,c,row,cx,w:charts(chart,x,d,min(y,605),s,c,row,cx,w),
         deform=lambda x,d,y,s,c,a:(x,d+2*sin(17*a)*exp(-((y-600)/14)**2),y))
    loft('Thumb',mirror([(552,185,12,-99,-72),(568,176,15,-113,-78),
                          (586,177,16,-121,-84),(596,187,9,-117,-94)]),
         'Hand'+end,n=20,uv=lambda chart,x,d,y,*_:(250+x,y))
    loft('Breeches',mirror([(572,76,59,-91,75),(623,83,69,-105,85),
                            (663,85,72,-97,84),(695,91,62,-88,71),
                            (708,92,57,-86,65),(718,94,47,-76,54),
                            (732,96,44,-70,43),(755,99,42,-61,47)]),
         leg, uv=charts, side=.47)
    loft('Greave',mirror([(720,96,43,-70,47),(732,97,51,-75,53),
                           (754,99,49,-69,55),(763,99,44,-60,47),
                           (786,103,39,-50,41),(794,104,43,-53,43),
                           (803,105,42,-59,47),(827,107,39,-54,44)]),
         leg, uv=charts,side=.5)
    loft('Boot',mirror([(801,105,37,-53,40),(813,106,43,-84,44),(820,113,48,-119,46),
                         (831,118,53,-136,48),(846,119,55,-142,49),(852,119,54,-140,51),
                         (855,119,57,-144,53),(866,119,57,-145,53),(869,119,54,-142,51)]),
         'Foot'+end, side=.52, uv=lambda chart,x,d,y,s,c,*_:(
             (701+d*.87 if k<0 else 1577-d*.87,min(858,y)) if chart=='side'
             else ((250 if chart=='front' else 1138)+(1 if chart=='front' else -1)*k*(111+42*s*k),min(859,y))),
         deform=lambda x,d,y,s,c,a:(x+11*k*c,d,y))


def mace():
    # Axial coordinates along the grip, with the head angled away from the torso.
    axis = Vector((-.46, -.79, -.41)).normalized()
    right = axis.cross(Vector((0,0,1))).normalized()
    up = right.cross(axis)
    def place(u,v,w):
        return Vector((-204,-71,578)) + u*axis + v*up + w*right

    def turn(name, profile, mat, n=16):
        p = [place(u,r*cos(i*2*pi/n),r*sin(i*2*pi/n)) for u,r in profile for i in range(n)]
        faces = [list(range(n)), list(range(len(p)-n,len(p)))]
        for a in range(len(p)-n):
            b = a-a%n+(a+1)%n
            faces.append([a,b,b+n,a+n])
        surface(name,p,faces,None,[{'WeaponR':1}]*len(p),mat)

    turn('Haft',[(-106,9),(-89,15),(-77,11),(84,12),(165,17),(225,13)],leather)
    turn('Pommel',[(-109,6),(-98,19),(-89,21),(-80,13),(-77,14)],gold)
    for u in (-72,-59,52,66,80):
        turn('Binding',[(u,12),(u+3,14),(u+6,14),(u+7,12)],steel)
    turn('Collar',[(87,14),(90,18),(100,18),(104,14),(156,19),(161,25),(174,22)],gold)
    turn('Socket',[(106,15),(114,17),(146,19),(153,18)],steel)
    turn('Mace core',[(171,18),(185,34),(216,42),(254,33),(278,17)],steel)
    turn('Crown',[(268,20),(277,24),(282,24),(285,14),(303,4)],gold)
    for i in range(8):
        a = i*pi/4
        profile = [(170,17),(207,64),(226,76),(266,60),(280,18),(255,12),(194,12)]
        p = [place(u,r*cos(a)-w*sin(a),r*sin(a)+w*cos(a)) for w in (-6,6) for u,r in profile]
        n = len(profile)
        faces = [list(range(n)), list(range(n,2*n))]
        for j in range(n):
            k = (j+1)%n
            faces.append([j,k,k+n,j+n])
        obj = surface('Flange',p,faces,None,[{'WeaponR':1}]*len(p),steel)
        obj.data.materials.append(edge)
        bpy.context.view_layer.objects.active = obj
        m = obj.modifiers.new('Hammered edge','BEVEL')
        m.width, m.segments, m.material = S*3, 2, 1
        bpy.ops.object.modifier_apply(modifier=m.name)


def export():
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    body = bpy.context.object
    body.name = body.data.name = 'Splig'
    body.parent = rig
    body.modifiers.new('Armature','ARMATURE').object = rig
    rig.select_set(True)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'splig.blend'))
    bpy.ops.export_scene.gltf(filepath=str(GLB), use_selection=True, export_format='GLB', export_image_format='WEBP',
                              export_animations=True, export_animation_mode='ACTIONS', export_optimize_animation_size=False,
                              export_force_sampling=True, export_frame_step=1, export_skins=True, export_yup=True)
    subprocess.run(['node',COMPRESS,GLB],check=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
rig = skeleton()
sheet = bpy.data.images.load(str(OUT/'views.png'))
W,H = sheet.size
interior = atlas_interior()
parts = []
cloth = material('Splig', (1,1,1), .79, atlas=True)
iron = material('Oxidized iron', (1,1,1), .56, .19, True)
steel = material('Black steel', (.15,.145,.14),.48,.63)
edge = material('Honed steel', (.52,.5,.45),.34,.57)
gold = material('Brass', (.64,.32,.075),.42,.51)
leather = material('Grip', (.13,.04,.021),.81)
head()
costume()
limbs(-1,'R')
limbs(1,'L')
mace()
export()
