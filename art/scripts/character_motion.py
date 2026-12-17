"""Shared keyed movement, in the coordinates of the sculpt."""
from collections import defaultdict
from math import radians,cos,sin,tau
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
    levitate=model.kind=='seradyn'
    rise=32 if levitate else 5 if heavy else 8
    rest={'Chest':(0,-5,0),'Head':(-3,6,0),'WeaponR':(7,0,13 if heavy else 5),
          'WeaponL':(0,7,-4),'ForearmR':(-5,0,0),'!Arrow':.001}
    ready={**rest,'Chest':(-3,2,1),'Head':(-5,-4,1),'@Pelvis':(0,rise,0),
           'ArmR':(-4,0,-1),'Hair':(3,-4,0),'Cape':(5,0,-3),'Hem':(4,4,0)}
    motion('idle',3.65 if heavy else 3.05,[(0,rest),(.46,ready),(1,rest)])
    for mode,duration,stride in [('walk',.84,19),('run',.59,29)]:
        poses=[]
        for i in range(9):
            phase=tau*i/8
            f=sin(phase)
            body={**rest,'Chest':(6 if mode=='run' else 1,9*f,2*f),
                  '@Pelvis':(8*f,7-10*cos(2*phase),0),'Cape':(stride*.73,5*f,0),
                  'Hem':(stride*.5+7*cos(2*phase),0,9*f),'Hair':(6,0,-6*f)}
            for sign,side in [(-1,'R'),(1,'L')]:
                swing=f*sign
                bend=8+stride*max(0,cos(phase)*sign)
                body.update({'Thigh'+side:(stride*swing-bend/2,0,0),
                             'Shin'+side:(bend,0,0),'Foot'+side:(-bend/2-stride*swing,0,0),
                             'Arm'+side:(-stride*.48*swing,0,sign*3)})
            poses.append((i/8,body))
        motion(mode,duration,poses)

    def gesture(name,dur,beat,prepare,action,recoil=None):
        wind={**rest,**prepare}
        strike={**rest,**action}
        follow={**strike,'Hair':(10,6,-6),'Hem':(13,-6,9),**(recoil or {})}
        motion(name,dur,[(0,rest),(.67*beat,wind),(beat,strike),
                         (beat+(1-beat)*.29,follow),(1,rest)])
    for name,dur,beat,tilt in [('melee',.85,.42,0),('critical',.96,.48,18),
                               ('heavy',1.12,.55,-24)]:
        gesture(name,dur,beat,
            {'Chest':(-8,-34,-10),'ArmR':(-79,0,-39),'WeaponR':(-33,0,tilt),'Cape':(7,-8,-6)},
            {'Chest':(18,33,8),'ArmR':(-20,25,-20),'WeaponR':(83,0,tilt),
             'ArmL':(27,0,8),'Head':(-12,-26,0),'@Pelvis':(0,-24,36),'Cape':(19,0,-16)},
            {'Chest':(22,39,12),'WeaponR':(96,0,tilt)})
    aim={'Chest':(0,-21,0),'ArmL':(-48,0,0),'ForearmL':(29,0,0),'WeaponL':(17,21,0),
         'Head':(3,28,0),'ArmR':(-12,39,-32),'ForearmR':(-18,20,7),
         '@Nock':(0,0,-223),'!Arrow':1}
    release={**aim,'@Nock':(0,0,2),'ArmR':(15,0,-60),'ForearmR':(-39,0,0)}
    motion('ranged',1,[(0,rest),(.2,{**aim,'@Nock':(0,0,0)}),(.56,aim),(.62,release),
                       (.64,{**release,'!Arrow':.001}),(.77,{**release,'!Arrow':.001}),(1,rest)])
    reach={'ArmL':(-48,0,11),'ForearmL':(24,0,0),'Chest':(9,-12,1),'Head':(-7,12,0)}
    high={'ArmR':(-68,0,-31),'WeaponR':(42,0,0),'Head':(-14,0,0),'Chest':(-8,0,0)}
    cast={**reach,'ArmR':(-15,0,-10),'WeaponR':(35,0,0),'Cape':(22,0,-12),'Orrery':(0,78,0)}
    gesture('cast',1,.55,high,cast,{'Orrery':(0,127,0)})
    gesture('heal',.9,.5,{'Chest':(9,5,0)},{**high,**reach,'Orrery':(0,80,0)})
    guard={'ArmL':(-21,-32,7),'ForearmL':(19,-22,0),'WeaponL':(0,42,0),'Chest':(6,-16,0)}
    gesture('block',.6,.25,guard,{**guard,'@Pelvis':(0,-24,-27),'Chest':(-6,-19,0)})
    for key,dur,beat,depth in [('hit',.45,.1,19),('stagger',.66,.13,38),('knockback',.8,.22,86)]:
        gesture(key,dur,beat,{}, {'Chest':(-19,-8,6),'Head':(-8,0,0),'@Pelvis':(0,-22,-depth),
                                  'Hair':(-13,6,0)}, {'Chest':(-11,5,7),'Head':(12,0,0)})
    gesture('dodge',.55,.2,{}, {'Chest':(-11,30,-21),'@Pelvis':(62,-15,-24),'Cape':(6,8,7)})
    for name,dur,beat,dip in [('interact',.8,.45,10),('lever',.72,.47,17),
                              ('door',.78,.44,5),('chest',.9,.5,29)]:
        gesture(name,dur,beat,{'Chest':(6,6,0)}, {**reach,'Chest':(dip,-16,2),'Head':(dip*.4,9,0),
                 'ArmL':(dip-52,0,0),'@Pelvis':(0,-dip,0)}, {'ForearmL':(-11,0,0)})
    gesture('potion',.94,.6,{}, {'Head':(-17,0,0),'ArmL':(-18,-35,0),'ForearmL':(-57,-38,0)})
    gesture('select',.45,.2,{}, {'Chest':(-3,4,0),'Head':(10,5,0)})
    victory={**high,'ArmL':(-68,0,30),'ArmR':(-59,0,-35),'Cape':(21,8,0)}
    for i,(name,dur,beat) in enumerate([('roar',1.5,.5),('phase',1.45,.53),('entrance',1.6,.6),
                                          ('victory',1.4,.4)]):
        gesture(name,dur,beat,{'Head':(14,0,0),'Chest':(15,-7,0),'@Pelvis':(0,-32,0)},
                {**victory,'ArmL':(-22-i*10,0,56-i*6),'Head':(-23+i*3,0,0),
                 '@Pelvis':(0,65 if levitate else 8,0)}, {'Head':(-8,21,0),'Cape':(19,8,0)})
    kneel={'ThighR':(-62,0,0),'ThighL':(-54,0,3),'ShinR':(115,0,0),'ShinL':(112,0,0),
           'Chest':(24,16,0),'Head':(16,0,0),'@Pelvis':(0,-210,0),'!Arrow':.001}
    fallen={**rest,'Pelvis':(-88,0,3),'@Pelvis':(0,-306,31),'ArmR':(0,0,-20),
            'ArmL':(0,0,20),'Cape':(0,0,0),'Hair':(0,0,0)}
    motion('death',1.2,[(0,rest),(.24,kneel),(.49,{**kneel,'Chest':(-46,0,0)}),(.81,fallen),(1,fallen)])
    motion('revive',1,[(0,fallen),(.38,kneel),(.8,high),(1,rest)])
    return clips
