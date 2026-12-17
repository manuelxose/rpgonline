"""Shared keyed movement, in the coordinates of the sculpt."""
from collections import defaultdict
from math import radians
from mathutils import Euler,Vector as V


def animate(model):
    clips={}
    def motion(name,duration,poses):
        tracks=defaultdict(list)
        names=set().union(*(row.keys() for t,row in poses))
        for t,pose in poses:
            for bone in sorted(names):
                key=bone.strip('@!')
                if key not in model.bones:
                    continue
                parent,pivot=model.bones[key]
                if bone.startswith('@'):
                    kind='translation'
                    vector=pivot-model.bones[parent][1]+V(pose.get(bone,(0,0,0)))*model.scale
                elif bone.startswith('!'):
                    kind='scale'
                    vector=[pose.get(bone,1)]*3
                else:
                    kind='rotation'
                    x,y,z=pose.get(bone,(0,0,0))
                    q=Euler(tuple(map(radians,(x,y,z)))).to_quaternion()
                    vector=[q.x,q.y,q.z,q.w]
                tracks[key,kind].append((t*duration,list(vector)))
        clips[name]=tracks

    heavy=model.heavy
    boss=model.boss
    levitate=model.kind=='seradyn'
    mage=model.robes
    rise=32 if levitate else 5 if heavy else 8
    rest={'Chest':(0,-5,0),'Head':(-3,6,0),'WeaponR':(7,0,13 if heavy else 5),
          'WeaponL':(0,7,-4),'ForearmR':(-5,0,0),'!Arrow':.001}
    ready={**rest,'Chest':(-3,2,1),'Head':(-5,-4,1),'@Pelvis':(0,rise,0),
           'ArmR':(-4,0,-1),'Hair':(3,-4,0),'Cape':(5,0,-3),'Hem':(4,4,0)}
    motion('idle',3.65 if heavy else 3.05,[(0,rest),(.46,ready),(1,rest)])
    return clips
