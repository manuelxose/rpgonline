"""Build the eleven processional miniatures. Y up, +Z forward, character right at -X."""
import subprocess
import sys
from pathlib import Path
from math import sin,cos,tau,pi

from character_mesh import Sculpture, V
from character_motion import animate

ROOT=Path(__file__).resolve().parents[2]
# Scale, enamel, accent, burnished armour, light, skin
PALETTE={
    'kael':(1.34,'c9a1532','cde3543','m91aabe','effbd5a','sc6865c'),
    'sylra':(1.31,'c126447','c55b387','l8f4527','e57ffb8','sf4ae82'),
    'eldric':(1.35,'c123277','c4689c3','m5076af','e40ccff','sc78e73'),
    'maelis':(1.34,'ce0d4ae','cf8eece','meddfbc','effd65f','se6a37e'),
    'hollow_guard':(1.15,'c682727','c923920','m8e6140','eff5223','scdb493'),
    'grave_archer':(1.19,'c39334d','c86615b','l604230','efbb94f','scdb493'),
    'ashen_cultist':(1.24,'c51162c','cb72a46','ma47341','eff5b32','sa87965'),
    'crypt_brute':(1.51,'c5c2318','cab471c','m735745','eff703a','s996158'),
    'varkhul':(1.97,'c531026','cbe1f20','m495367','eff561b','s7b706c'),
    'brannoc':(1.90,'c603225','cbb5012','m635854','eff850d','s99685a'),
    'seradyn':(1.94,'c402976','c976cdb','ma6b3e1','eca70ff','sc1b6ee'),
}
GOLD='me8b058'
BRASS='mbb7938'
IRON='m40404c'
BLACK='l231824'
HIDE='l613422'
BONE='sd9c5a1'
STEEL='mb5d4e4'
SIDES=((-1,'R'),(1,'L'))


class Figure(Sculpture):
    def __init__(self,kind):
        self.kind=kind
        scale,self.cloth,self.trim,self.plate,self.light,self.skin=PALETTE[kind]
        super().__init__(scale/1000,self.light)
        self.boss=kind in ('varkhul','brannoc','seradyn')
        self.bow=kind in ('sylra','grave_archer')
        self.bare=kind in ('hollow_guard','grave_archer')
        self.robes=kind in ('eldric','maelis','ashen_cultist','seradyn')
        self.heavy=kind in ('crypt_brute','varkhul','brannoc','kael')
        self.brute=kind=='crypt_brute'
        self.fine=kind in ('sylra','maelis','seradyn')
        self.width=1.38 if self.brute else 1.14 if self.heavy else .91 if self.fine else 1
        self.gold=BRASS if self.bare or self.brute else GOLD
        self.rig()
        self.plinth()
        self.legs()
        self.body()
        self.mantle()
        self.arms()
        self.head()
        self.weapons()

    def rig(self):
        for name,parent,y in [('Pelvis','Root',486),('Spine','Pelvis',540),('Chest','Spine',650),
                              ('Neck','Chest',795),('Head','Neck',834)]:
            self.bone(name,parent,(0,y,0))
        for name,parent,y,z in [('Cape','Chest',776,-90),('Hem','Cape',472,-150),
                                ('Hair','Head',933,-80),('Locks','Hair',810,-85),
                                ('Skirt','Pelvis',465,0)]:
            self.bone(name,parent,(0,y,z))
        self.hands={}
        for s,t in SIDES:
            hip=(s*74*self.width,485,0)
            knee=(s*(106 if s==1 else 99)*self.width,268,s*42+24)
            foot=(s*118*self.width,105,s*51)
            shoulder=(s*162*self.width,743,0)
            elbow=(s*219*self.width,589,21*s+14)
            hand=(s*217*self.width,556+s*39,172+s*24)
            if self.bow and s<0:
                elbow=(-260,628,-52)
                hand=(-153,613,124)
            self.hands[t]=V(hand)
            for name,parent,pivot in [
                ('Thigh','Pelvis',hip),('Shin','Thigh'+t,knee),('Foot','Shin'+t,foot),
                ('Toes','Foot'+t,(foot[0],76,foot[2]+43)),('Clavicle','Chest',(s*50,754,0)),
                ('Arm','Clavicle'+t,shoulder),('Forearm','Arm'+t,elbow),('Hand','Forearm'+t,hand),
                ('Weapon','Hand'+t,hand)]:
                self.bone(name+t,parent,pivot)
            for j in range(5):
                self.bone('Finger'+str(j)+t,'Hand'+t,V(hand)+V((s*13,23-12*j,16)))

    def pivot(self,name):
        return self.bones[name][1]/self.scale

    def plinth(self):
        r=round((.59 if self.boss else .46 if self.brute else .409)/self.scale)
        for mat,levels in [(BLACK,[(0,.96),(6,1),(29,.98),(39,.94)]),
                           (self.gold,[(8,1),(13,1),(14,.982)]),
                           (self.trim,[(22,.99),(27,.99),(28,.98)]),
                           ('s54473c' if self.kind!='maelis' else 's796862',[(35,.94),(42,.94),(48,.91)])]:
            self.form(mat,[(y,r*k,r*k) for y,k in levels],48)
        self.roundel(self.gold,(0,48,0),r*.85,3,44,False)
        for j in range(67):
            a=tau*self.rng.random()
            rad=r*self.rng.uniform(.39,.91)
            self.orb(self.rng.choice(['s493c36','s786c61','s3c322e','s928679']),
                     (rad*cos(a),48,rad*sin(a)),(self.rng.uniform(3,14),self.rng.uniform(2,8),8),5)
        for j in range(13):
            a=tau*j/13
            p=V((r*.73*cos(a),48,r*.73*sin(a)))
            d=V((cos(a),0,sin(a)))
            t=V((-sin(a),0,cos(a)))
            if self.kind=='sylra':
                self.stroke(HIDE,[p-t*34,p+d*18+V((0,6,0)),p+t*50],[5,11,3])
                self.stroke(self.trim,[p,p+t*19-d*13+V((0,14,0)),p+t*42],[2,12,1],5,flat=.38)
                self.orb('c657533',p-d*19,(23,9,18),6)
            elif self.kind in ('maelis','eldric','seradyn'):
                self.stroke(self.gold,[p-t*18,p-d*24,p+t*18,p+d*12,p-t*18],3,4)
                if self.kind!='maelis' and j%2==0:
                    self.stroke(self.light,[p,p+d*6+V((0,13,0)),p+d*13+V((0,38,0))],[11,12,1],5)
            else:
                self.orb(self.cloth if j%4==0 else 's827771',p,(22,8+j%3*6,17),6)
                if j%3==0:
                    self.stroke(self.gold if self.kind=='kael' else BONE,[p-t*30,p+t*13+V((0,15,0))],6)
        for s,t in SIDES:
            x,y,z=self.pivot('Foot'+t)
            self.orb('l40322f',(x,48,z+23),(77,3,114),12)

    def legs(self):
        for s,t in SIDES:
            a,b,c=(self.pivot(bone+t) for bone in ('Thigh','Shin','Foot'))
            leg='Thigh'+t
            shin='Shin'+t
            self.joint=leg
            if self.bare:
                for u,v in [(a,b),(b,c)]:
                    self.stroke(self.skin,[u,u.lerp(v,.14),u.lerp(v,.62),u.lerp(v,.9),v],
                                [30,18,14,22,27],9)
                    self.orb(BONE,v,27)
                    self.joint=shin
                self.stroke(self.skin,[b+V((21*s,0,0)),c+V((15*s,0,0))],9)
            else:
                self.stroke(self.cloth if self.robes else 'l462e30',[a,a.lerp(b,.35),a.lerp(b,.8),b],
                            [68*self.width,67*self.width,44,40],14,binds=[('Pelvis',leg,.6),leg,leg,(leg,shin,.36)])
                self.joint=shin
                self.stroke(HIDE,[b,b.lerp(c,.34),b.lerp(c,.79),c],[49,53,35,39],12)
                for u,v,m in [(.11,.77,self.plate),(.08,.14,self.gold),(.71,.76,BRASS),(.82,.93,BLACK)]:
                    self.stroke(m,[b.lerp(c,u),b.lerp(c,(u+v)/2),b.lerp(c,v)],
                                [62-24*u,65-12*(u+v),62-24*v],12)
                if not self.robes:
                    self.orb(self.plate,b+V((0,0,38)),(49,54,30),10)
                    self.orb(self.gold,b+V((0,0,67)),(13,20,6),6)
            self.joint='Foot'+t
            x,y,z=c
            for m,steps in [(BLACK,[(48,53,93,26),(59,58,98,25),(65,56,95,24)]),
                            (HIDE,[(64,55,96,24),(88,56,85,18),(112,45,54,0),(131,39,42,0)])]:
                self.form(m,[(h,w,l,x+s*off*.26,z+off) for h,w,l,off in steps],12)
            self.joint='Toes'+t
            for j in range(3):
                self.orb(self.plate,(x+8*s,74+8*j,z+85-19*j),(54-j*2,22,33),8)

    def sun(self,p,r,n=10):
        p=V(p)
        self.roundel(self.gold,p,r*.61,r*.095)
        for j in range(n):
            t=tau*j/n
            d=V((cos(t),sin(t),0))
            self.stroke(self.gold,[p+d*r*.55,p+d*r*.76,p+d*r*(1.15 if j%2==0 else .96)],
                        [r*.09,r*.12,1],5)
        self.orb(self.light,p,(r*.36,r*.47,r*.21),8)

    def body(self):
        self.joint='Chest'
        w=self.width
        if self.bare:
            self.stroke(BONE,[(0,442,-8),(0,690,-39),(0,858,5)],19,9)
            for j in range(14):
                self.orb(self.skin,(0,490+23*j,min(-12,-44+abs(j-8)*4)),(26,9,28),7)
            for s,t in SIDES:
                self.orb(BONE,(s*56,485,1),(55,48,52),7)
                for j in range(7):
                    y=604+22*j
                    r=112-abs(j-4)*8
                    self.stroke(BONE,[(0,y+23,-42),(s*r*.88,y+7,-70),(s*r,y-20,14),
                                      (s*r*.68,y-24,65),(s*(33 if j<2 else 4),y-6,86)],
                                [11,12,10,9,8])
                self.stroke(self.skin,[(0,745,68),(s*77,754,42),(s*168,744,2)],14)
            self.stroke(BONE,[(0,640,86),(0,745,81)],[12,21])
        else:
            self.form(self.skin if self.brute else self.cloth,
                      [(432,124*w,86),(514,103*w,78),(606,107*w,85),(708,159*w,112),
                       (755,172*w,89),(790,77,66)],20,binds=['Pelvis','Pelvis','Spine','Chest','Chest','Chest'])
            if self.brute:
                for s,t in SIDES:
                    self.orb(self.skin,(s*99,704,61),(107,76,68),14)
                    for j in range(3):
                        self.orb(self.skin,(s*44,565+j*34,74),(49,26,34))
                    for j in range(3):
                        self.stroke('s582c26',[(44,655+j*18,111),(94,685+j*16,131),(146,729+j*11,116)],[1,5,1])
            else:
                for j in range(4):
                    self.form(self.plate,[(522+j*31,(116+j*9)*w,92+j*6),
                              (554+j*31,(124+j*9)*w,101+j*6),(575+j*31,(119+j*9)*w,98+j*6)],16)
                self.form(self.plate,[(611,86*w,96),(674,159*w,136),(731,168*w,121),
                                      (769,156*w,94),(791,101,87)],24)
                for s,t in SIDES:
                    self.stroke(self.gold,[(0,620,104),(s*79*w,670,123),(s*148*w,743,67),(s*113,776,54)],6)
                    self.stroke(self.gold,[(0,735,120),(s*61,749,105),(s*115,784,58)],5)
                self.sun((0,696,136),46,8)
        self.stroke(self.skin,[(0,744,0),(0,851,0)],[63,53],12,binds=['Chest','Neck'])
        self.joint='Pelvis'
        for y,h,m,r in [(488,45,HIDE,138),(487,6,BRASS,140),(530,6,BRASS,140)]:
            self.form(m,[(y,r*w,103),(y+h,r*w,103)],18)
        self.orb(self.gold,(0,512,103),(43,38,15),8)
        self.orb(self.light,(0,512,118),(15,19,7),7)
        for s,t in SIDES:
            x=s*104*w
            self.form(HIDE,[(405,32,28,x,83),(422,48,37,x,83),(483,44,31,x,83),(499,41,21,x,83)],8)
            self.orb('l915433',(x,476,107),(46,24,16),8)
            self.orb(self.gold,(x,468,123),8,6)
            if self.bow:
                self.stroke(STEEL,[(x,470,-61),(x+s*67,339,-114),(x+s*86,267,-118)],[22,14,1],5)
                self.stroke(HIDE,[(x,470,-61),(x-s*40,551,-66)],11)
            if self.kind in ('eldric','ashen_cultist'):
                self.stroke(BONE,[(x,397,-81),(x+s*40,574,-60)],24,12)
                self.stroke(BRASS,[(x+s*18,468,-73),(x+s*22,498,-69)],28,12)
        self.joint='Skirt'
        hem=92 if self.robes else 346 if self.bare else 312
        r=247 if self.robes else 184
        def fold(u,v,edge=0):
            a=tau*u
            wav=1+(.09*sin(a*12+v*5)+.043*sin(a*19+v*2))*(1-v*.67)
            y=hem+(503-hem)*v+11*cos(a*7)*(1-v)
            x=((r*(1-v)+125*v)*w+edge)*cos(a)*wav
            z=(r*.88*(1-v)+96*v+edge)*sin(a)*wav + 18*sin(v*pi)
            return (x,y,z)
        steps=[0,.03,.08,.14,.23,.36,.51,.63,.74,.85,.96,1]
        self.loft(self.cloth,[[fold(j/72,v) for j in range(72)] for v in steps],
                  [('Skirt','Pelvis',v**3) for v in steps])
        for v in [.026,.084]:
            self.loft(self.gold,[[fold(j/72,t,3) for j in range(72)] for t in (v,v+.018)],capped=False)
        self.form(self.trim,[(hem-25,35,r*.07,0,r*.95),(hem,58,r*.09,0,r*.97),
                             (hem+63,64,23,0,r*.93),(457,58,21,0,142),(496,49,12,0,103)],14)
        for s,t in SIDES:
            self.stroke(self.gold,[(s*33,hem-23,r*.96),(s*57,hem,r*.98),(s*62,hem+63,r*.94),
                        (s*58,457,147),(s*48,496,108)],3,5)
        if self.kind=='brannoc':
            # Scorched leather smith's apron over the skirt, in place of the knightly sun on the hem.
            self.stroke(HIDE,[(0,525,130),(0,420,168),(0,330,208),(0,170,222)],[96,112,122,128],8,binds=['Pelvis','Skirt','Skirt','Skirt'],flat=.16)
            def front(y):  # apron's outer face at height y (centre line plus half its flattened thickness)
                for (y0,z0),(y1,z1) in zip([(525,130),(420,168),(330,208)],[(420,168),(330,208),(170,222)]):
                    if y>=y1:
                        return z1+(z0-z1)*(y-y1)/(y0-y1)+19
                return 241
            for y in (470,300):
                self.stroke(BRASS,[(-104,y,front(y)),(104,y,front(y))],5,5)
            for j in range(9):
                y=self.rng.uniform(200,420)
                self.orb(self.light,(self.rng.uniform(-80,80),y,front(y)+1),(5,4,2),6)
            return
        self.sun((0,hem+47,r*.95+23),26,6)

    def mantle(self):
        w=self.width
        self.joint='Cape'
        # Fluted, swept-back hem with a woven metallic border and uneven torn points.
        def point(u,v):
            x=(u-.5)*(309*w+v*155)+40*v*v
            z=-95-184*v+(20+v*21)*sin(u*tau*6+.85*v)+79*(u*2-1)**2
            y=781-v*(619+39*sin(u*pi)+13*sin(tau*u*6))
            if self.bare or self.brute or self.kind=='varkhul':
                y+=v**3*(92+47*sin(u*49))
            return V((x,y,z))
        steps=[1,.98,.89,.73,.53,.26,.08,0]
        binds=['Hem','Hem','Hem','Hem',('Cape','Hem',.5),'Cape','Cape','Chest']
        rings=[]
        for v in steps:
            row=[point(j/36,v) for j in range(37)]
            rings.append(row+[p+V((0,0,9)) for p in reversed(row)])
        self.loft(self.cloth,rings,binds)
        for u in [.01,.99,.04,.96]:
            self.stroke(self.gold if u in [.01,.99] else self.trim,[point(u,v) for v in steps],5,6,binds)
        self.joint='Hem'
        self.stroke(self.gold,[point(j/36,.96)-V((0,0,4)) for j in range(37)],5)
        self.joint='Chest'
        for i in range(3):
            self.form(self.trim if i==1 else self.cloth,[(746+i*19,171*w-i*23,128-i*12),
                      (767+i*19,164*w-i*25,135-i*12),(785+i*19,95,89)],30,7)
        for s,t in SIDES:
            self.orb(self.gold,(s*107,765,101),(27,28,11))
            self.orb(self.light,(s*107,765,111),(13,14,8),8)
        if self.kind in ('sylra','varkhul','crypt_brute'):
            self.pelt()
        if self.bare or self.boss or self.brute or self.kind=='ashen_cultist':
            for j in range(19):
                a=j/18*2-1
                self.roundel(self.gold,(a*111,722+a*a*45,133-a*a*31),10,3.8,9,j%2==0)

    def pelt(self):
        pale=self.kind=='sylra'
        palette=['sa88762','sc3a887','s81654a','sd7bc9a'] if pale else ['s423339','s2d252e','s675052']
        for i in range(108):
            u=(i%36)/35
            a=pi*(.18+u*1.64)
            row=i//36
            y=802-row*24+12*self.rng.random()
            x=(178+row*18)*self.width*cos(a)
            z=(140+row*15)*sin(a)
            p=V((x,y,z))
            span=self.rng.uniform(29,78)
            sway=V((cos(a)*.58,-1,sin(a)*.55))
            tangent=V((sin(a),0,-cos(a)))
            self.stroke(self.rng.choice(palette),[p,p+sway*span*.37+tangent*9,
                        p+sway*span*.73+tangent*7,p+sway*span-tangent*8],[12,21,13,1],6,flat=.78)

    def arms(self):
        for s,t in SIDES:
            arm='Arm'+t
            fore='Forearm'+t
            hand='Hand'+t
            a,b,c=self.pivot(arm),self.pivot(fore),self.hands[t]
            self.joint=arm
            w=self.width
            if self.bare:
                self.stroke(BONE,[a,a.lerp(b,.19),a.lerp(b,.8),b],[31,19,14,23])
            else:
                self.stroke(self.skin if self.brute else self.cloth,[a,a.lerp(b,.38),a.lerp(b,.73),b],
                            [61*w,64*w,54*w,39*w],12,binds=[('Chest',arm,.7),arm,arm,(arm,fore,.24)])
            if not ((self.bare or self.brute) and s<0):
                r=(94 if self.heavy else 66)*w
                x,y,z=a
                for j in range(3 if self.heavy else 2):
                    at=x+s*(27-j*9)
                    y=670+j*33
                    size=r*(.9+.062*j)
                    self.form(self.plate,[(y,size,size*.94,at,0),(y+28,size*.98,size,at,0),
                              (y+64,size*.8,size*.81,at,0),(y+84,size*.48,size*.51,at,0),
                              (y+92,size*.14,size*.14,at,0)],14)
                    self.form(self.gold,[(y,size+2,size*.94+3,at,0),(y+9,size+4,size*.99+2,at,0)],14)
                for j in range(5):
                    a0=(j+1)*pi/6
                    self.orb(self.gold,(at+r*cos(a0),y+19,r*sin(a0)),7,6)
                if self.boss or self.brute:
                    for j in range(3):
                        h=51+39*(j==1)
                        p=V((at+s*56,y+67,(j-1)*60))
                        self.stroke(self.gold,[p,p+V((s*28,35,0)),p+V((s*50,h,0))],[27,21,2],7)
            self.joint=fore
            self.orb(BONE if self.bare else self.plate,b,46 if not self.bare else 24)
            if self.bare:
                for u in [-1,1]:
                    self.stroke(BONE,[b,b.lerp(c,.43)+V((u*14,0,0)),c],[14,11,14])
            else:
                for u,v,mat in [(0,1,HIDE),(.15,.83,self.plate),(.16,.23,self.gold),(.77,.83,self.gold)]:
                    self.stroke(mat,[b.lerp(c,u),b.lerp(c,v)],[(58-18*u)*w,(59-18*v)*w],11)
            if self.kind=='seradyn':
                # Bell sleeves that swallow the forearm; only the hand leaves the cloth.
                self.stroke(self.cloth,[b,b.lerp(c,.45),b.lerp(c,.8)],[50,62,80],12)
            self.joint=hand
            m=BONE if self.bare else self.plate if self.heavy else HIDE
            self.orb(m,c,(38,45,36),10)
            for j in range(5):
                self.joint='Finger'+str(j)+t
                p=c+V((s*25,23-14*j,12))
                if j==4:
                    self.stroke(m,[c+V((-s*23,28,2)),c+V((-s*31,12,23)),c+V((-s*16,6,36))],[15,13,9])
                else:
                    self.stroke(m,[p,p+V((-s*5,0,21)),p+V((-s*27,1,26)),p+V((-s*37,2,15))],[11,10,9,7],6)

    def head(self):
        self.joint='Head'
        if self.kind=='brannoc':
            # Flat-topped forge helm with a single glowing slit and a riveted brim: a smith, not a knight.
            self.form(self.plate,[(805,86,92,0,26),(848,114,116,0,14),(905,118,120,0,6),
                                 (972,116,118),(996,110,112),(1001,70,72),(1003,1,1)],24)
            self.form(IRON,[(842,122,124,0,14),(856,123,125,0,14)],24)
            for j in range(14):
                a=tau*j/14
                self.orb(BRASS,(123*cos(a),849,14+125*sin(a)),7,6)
            slit=[(118*sin(a),905,6+121*cos(a)) for a in [i*.11-.77 for i in range(15)]]
            self.stroke(BLACK,slit,11,6)
            self.stroke(self.light,[(x,y,z+6) for x,y,z in slit],[2]+[6]*13+[2],6)
            for s,t in SIDES:
                for j in range(3):
                    x=s*(115+j*44)
                    self.stroke(IRON,[(x,739,-66),(x,932-j*38,-66)],30,9)
                    self.stroke(BRASS,[(x,913-j*38,-66),(x,943-j*38,-66)],37,9)
                    self.orb(self.light,(x,943-j*38,-66),(27,5,27))
            return
        if self.kind=='kael':
            self.form(self.plate,[(807,72,81,0,29),(854,102,105,0,18),(938,111,113),
                                 (982,91,93),(1006,52,55),(1014,21,21)],24)
            self.form(BLACK,[(881,115,132),(921,117,127)],20)
            for s,t in SIDES:
                self.stroke(self.light,[(s*5,887,136),(s*46,899,126),(s*93,908,79)],[5,7,3])
                self.stroke(GOLD,[(0,914,141),(s*68,929,112),(s*118,940,0),(s*92,944,-62)],10)
                self.stroke(self.plate,[(0,830,125),(s*66,852,101),(s*97,885,56)],[32,35,29],9)
                for j in range(4):
                    p=V((s*(19+j*14),862+6*j,142-5*j))
                    self.stroke(BLACK,[p,p+V((-s*4,-25,-7))],3,5)
            self.stroke(GOLD,[(0,815,137),(0,912,148),(0,980,83),(0,1017,0),(0,970,-89)],[8,14,10,11,5])
            for j in range(12):
                x=(j-5.5)*5
                self.stroke(self.trim if j%3==1 else self.cloth,[(x,1008,14),(x,1086,7),
                      (x,1091+18*sin(j),-77),(x,1054,-153),(x,973+j*6,-181),(x,936+j*6,-186)],[10,17,28,25,11,1])
            return
        skull=self.bare or self.kind=='varkhul'
        void=self.kind=='seradyn'  # open hood over an empty face: only the eyes burn
        mask=self.kind=='ashen_cultist' or void
        mat=BLACK if void else BRASS if mask else self.skin
        if skull or mask:
            self.form(mat,[(800,39,45,0,44),(819,61,64,0,31),(858,76,80,0,22),(890,92,96,0,9),
                      (918,92,91,0,3),(956,95,103),(987,75,73),(1003,41,43)],20)
        else:
            self.visage(mat)
        hair='sd3d3cc' if self.kind=='eldric' else 'la24522' if self.kind=='sylra' else 'l5e3028'
        if not (skull or mask):
            self.orb(hair,(0,943,-23),(105,83,115),18)
        for s,t in SIDES:
            if skull or mask:
                self.orb(mat,(s*50,875,68),(35,21,28))
            self.orb(mat,(s*87,880,-2),(18,32,14))
            if skull or mask:
                self.orb(BLACK,(s*42,902,91),(35,29,17))
                self.orb(self.light,(s*41,901,109),(13,9,5),8)
                self.stroke(mat,[(s*8,923,109),(s*54,944,93),(s*90,931,48)],[14,17,10])
                if not void:
                    for j in range(4):
                        self.orb(BONE,(s*(6+j*11),837,102-j*3),(6,11,7),7)
            else:
                self.orb('sf4dec6',(s*35,895,94),(17,7,7),14)
                self.orb('s253e3c',(s*34,895,101),(6,6,2),10)
                self.orb('s191421',(s*34,895,103),(3,4,1),8)
                self.orb('sfffad8',(s*32,897,104),1.6,6)
                self.stroke('s391924',[(s*17,893,101),(s*30,901,103),(s*44,901,100),(s*56,899,93)],[.8,2,2.4,.7])
                self.stroke(hair,[(s*16,911,106),(s*37,916,103),(s*48,918,96),(s*65,914,80)],[2.5,4,3,1])
                for j in range(14):
                    x=s*(22+j*4.9)
                    shade=hair
                    if self.kind=='sylra':
                        shade=self.rng.choice(['l9b371b','lcb5620','ld87937','l722c18','la74520'])
                    elif self.kind=='eldric':
                        shade=self.rng.choice(['sbcbdbd','se2d8c6','sb5b6b9'])
                    self.stroke(shade,[(x*.22,1004,38-j*3),(x,977+9*sin(j),96-j*6),
                                (x+s*29,943,85-j*4),(s*(83+sin(j)*9),883,63-j*9),
                                (s*(93+sin(j)*12),850,57-j*9),(s*(99+sin(j)*18),800,53-j*14),
                                (s*(111+cos(j)*15),724-j*9,8-j*9)],
                                [15,18,16,14,12,10,1],7,
                                ['Head','Head','Head','Head',('Head','Hair',.58),'Hair','Locks'])
        if skull or mask:
            self.stroke(BLACK if skull else mat,[(0,918,96),(0,866,117),(0,858,102)],[8,14,14],8)
        else:
            self.form(mat,[(859,7,8,0,105),(865,12,10,0,110),(871,10,10,0,110),
                           (895,7,8,0,103),(912,9,6,0,99)],14)
            for s,t in SIDES:
                self.orb(mat,(s*9,865,107),(6,4,6),10)
                self.orb('s723c33',(s*8,862,112),(3,1.3,1.7),8)
            self.orb('sa14b4b',(0,841,102),(21,4,3),14)
            self.stroke('s853536',[(-24,846,98),(-8,847,104),(0,846,105),(8,847,104),(24,846,98)],[1,3,2,3,1])
            self.stroke('s3b2026',[(-24,846,99),(0,844,106),(24,846,99)],[.6,1.4,.6])
        if self.kind in ('grave_archer','ashen_cultist','seradyn'):
            # Framed hood with an open, deeply shadowed cowl; Seradyn's rises to a tall point.
            k=1.22 if void else 1
            self.orb(self.cloth,(0,917,-65),(128*k,139*k,112*k),18)
            if void:
                self.stroke(self.cloth,[(0,1010,-60),(0,1110,-95),(0,1190,-150),(0,1215,-185)],[118,92,48,4],12)
            for s,t in SIDES:
                path=[(0,1008,112),(s*66,1001,93),(s*114,948,74),(s*124,829,56),(s*139,773,48)]
                path=[(x*k,y+(y-900)*(k-1),z*k) for x,y,z in path]
                self.stroke(self.cloth,[V(p)+V((0,0,-66)) for p in path],[56,63,59,46,74],10,flat=1.6)
                self.stroke(self.trim,path,[19,22,18,18,27],9)
                self.stroke(self.gold,[V(p)+V((0,0,17)) for p in path],4)
        if self.fine and not void:
            for i in range(3):
                path=[]
                for j in range(24):
                    u=j/23
                    a=i*tau/3+u*tau*2.7
                    path.append((91+14*cos(a)-22*sin(u*pi),886-242*u,61+123*u+10*sin(a)))
                self.stroke(hair if i!=1 else 'lc05426' if self.kind=='sylra' else 'l773824',
                            path,[12]*21+[10,8,2],7,['Head']*4+['Hair']*5+['Locks']*15)
            self.joint='Locks'
            self.orb(GOLD,(91,673,171),(23,9,23),8)
        if self.kind=='sylra':
            for i in range(31):
                u=(i-15)/15
                self.stroke(self.rng.choice(['l9b371b','lcb5620','ld87937','l722c18','la74520']),
                    [(66*u,1013,0),(98*u,985,-72),(91*u+12,911,-108),(95*u,819,-134),
                     (99*u-55,728,-185),(122*u-63,654,-202),(131*u-123,564+46*sin(i),-254)],
                    [11,21,20,20,18,11,1],7,['Head','Head','Hair','Hair','Locks','Locks','Locks'])
            self.joint='Head'
            for s,t in SIDES:
                self.stroke(BRASS,[(0,924,110),(s*56,937,91),(s*101,964,43)],5)
            self.orb(self.light,(0,926,112),(11,18,8),8)
        self.joint='Head'
        if self.kind=='eldric':
            for j in range(-7,8):
                x=j*10
                self.stroke('sf1e8d1' if j%2==0 else 'sb3b4b1',
                            [(x,821+abs(x)*.63,81),(x,795,106),(x*.71,744,137),(x*.46-13,645+abs(x),182)],
                            [18,23,19,2],8,['Head','Head','Head','Locks'])
            for s,t in SIDES:
                self.stroke('sf1e9d8',[(0,850,113),(s*35,841,121),(s*60,798,128)],[9,14,3])
        if self.kind in ('maelis','eldric'):
            self.roundel(GOLD,(0,957,0),109,10,24,False)
            self.orb(self.light,(0,950,112),(16,24,11),8)
            if self.kind=='maelis':
                self.sun((0,943,-151),194,16)
        if self.kind=='varkhul':
            # Obsidian war-helm over the skull, two horns swept back: no crown, nothing shared with the heroes.
            self.form(self.plate,[(925,99,104),(960,104,108),(995,86,90),(1022,48,50),(1032,8,8)],20)
            self.form(GOLD,[(922,101,106),(934,102,107)],20)
            self.orb(self.light,(0,946,104),(14,20,9),8)
            for s,t in SIDES:
                horn=[(s*84,968,-4),(s*150,1012,-26),(s*208,1088,-62),(s*224,1178,-118),(s*198,1252,-176)]
                self.stroke('s1f1a1d',horn,[36,31,24,14,2],9)
                self.stroke(GOLD,[horn[0],V(horn[0]).lerp(V(horn[1]),.3)],[39,37],9)
        if void:
            # Broken halo: dark shards hanging in a ring behind the hood, each tipped with void light.
            c=V((0,980,-170))
            for j in range(9):
                a=tau*j/9+.2
                d=V((cos(a),sin(a),0))
                p=c+d*232
                self.stroke('m2e2240',[p-d*58,p,p+d*84],[7,27,1],5)
                self.orb(self.light,p+d*92,(12,12,8),6)

    def visage(self,mat):
        from math import exp
        rings=[]
        for y,rx,rz,z in [(799,18,24,54),(804,31,34,52),(812,43,42,49),
                          (823,55,53,42),(839,65,66,33),(854,71,77,24),(864,77,84,17),
                          (876,81,91,10),(885,83,94,6),(895,86,94,5),(904,86,95,4),
                          (914,86,98,4),(927,85,99,3),(953,87,98,1),(980,77,76,0),(1001,44,44,0)]:
            ring=[]
            for j in range(48):
                a=tau*j/48
                x=rx*cos(a)
                f=sin(a)
                depth=z+rz*f
                if f>0:
                    u=abs(x)
                    depth+=f**2*(10*exp(-((u-48)/25)**2-((y-876)/16)**2)
                                    -4*exp(-((u-35)/17)**2-((y-895)/9)**2)
                                    +6*exp(-((u-34)/24)**2-((y-913)/9)**2)
                                    +5*exp(-((u-15)/16)**2-((y-844)/12)**2))
                ring.append((x,y,depth))
            rings.append(ring)
        self.loft(mat,rings)

    def weapons(self):
        p=self.hands['R']
        self.joint='WeaponR'
        if self.bow:
            self.joint='Chest'
            self.stroke(HIDE,[(-45,485,-175),(-198,840,-134)],[46,68],12)
            self.stroke(BRASS,[(-191,820,-135),(-201,846,-134)],71,12)
            for j in range(7):
                q=V((-186+j*11,820,-140+19*sin(j)))
                self.stroke('lbd8255',[q,q+V((-96,168+22*sin(j),-10))],4,5)
                self.stroke(BONE,[q+V((-64,122,-6)),q+V((-96,168+22*sin(j),-10))],[10,7],5)
            self.joint='WeaponR'
            arrow=p+V((0,0,9))
            self.stroke('lb5894c',[arrow+V((53,-147,-81)),arrow+V((-99,265,90))],4,6)
            self.stroke(STEEL,[arrow+V((-98,261,87)),arrow+V((-117,307,98))],[14,1],5)
            self.joint='WeaponL'
            p=self.hands['L']
            self.bone('Nock','WeaponL',p+V((0,0,-103)))
            for s,t in SIDES:
                path=[p+V(q) for q in [(0,0,0),(0,s*92,6),(-12*s,s*193,23),(-23*s,s*324,-7),
                                       (-37*s,s*403,-113),(-41*s,s*449,-103)]]
                self.stroke(HIDE,path,[16,19,17,13,9,4],9)
                self.stroke(self.gold,[q+V((0,0,10)) for q in path],[6,9,7,5,4,2])
                self.stroke(BONE,[path[-1],self.pivot('Nock')],2.2,5,['WeaponL','Nock'])
            self.bone('Arrow','Nock',self.pivot('Nock'))
            self.joint='Arrow'
            q=self.pivot('Nock')
            self.stroke(HIDE,[q,q+V((0,0,452))],4,5)
            self.stroke(STEEL,[q+V((0,0,427)),q+V((0,0,481))],[15,1],5)
            return
        if self.kind=='varkhul':
            # Long-gripped greatsword with an ember fuller; the off hand holds living fire instead of a shield.
            self.stroke(HIDE,[p+V((0,-170,0)),p+V((0,112,0))],19,10)
            self.orb(GOLD,p+V((0,-170,0)),30)
            for s,t in SIDES:
                self.stroke(GOLD,[p+V((0,96,0)),p+V((s*92,84,0)),p+V((s*146,58,0)),p+V((s*162,24,0))],[24,17,10,3],6)
            length,r=790,72
            self.form(IRON,[(p.y+96,r*.5,18,p.x,p.z),(p.y+170,r,16,p.x,p.z),(p.y+length*.72,r*.94,14,p.x,p.z),
                            (p.y+length-90,r*.8,13,p.x,p.z),(p.y+length,1,1,p.x,p.z)],4)
            self.stroke(self.light,[p+V((0,130,15)),p+V((0,400,17)),p+V((0,length-110,12))],[11,8,1],6)
            self.joint='WeaponL'
            q=self.hands['L']+V((0,52,24))
            self.orb(self.light,q,(36,30,36),10)
            for j in range(7):
                a=tau*j/7
                d=V((cos(a)*28,0,sin(a)*28))
                self.stroke(self.light,[q+d,q+d*1.3+V((0,58+22*(j%3),0)),q+d*.4+V((0,112+31*(j%2),0))],[15,9,1],5)
            return
        if self.kind in ('kael','hollow_guard'):
            self.stroke(HIDE,[p+V((0,-97,0)),p+V((0,112,0))],17,10)
            self.orb(GOLD,p+V((0,-97,0)),26)
            length=553 if not self.bare else 421
            r=38
            for s,t in SIDES:
                self.stroke(self.gold,[p+V((0,91,0)),p+V((s*76,78,0)),p+V((s*112,115,0))],[22,14,7],6)
            self.form(IRON if self.boss else STEEL,[(p.y+h,w,d,p.x,p.z) for h,w,d in
                      [(89,r,12),(146,r*1.14,17),(188,r,19),(length-86,r*.72,12),(length,1,1)]],4)
            self.stroke(self.light if self.boss else IRON,[p+V((0,118,17)),p+V((0,189,19)),p+V((0,length-56,11))],[9,6,1],6)
            for j in range(5):
                self.stroke(IRON,[p+V((-r*.86,219+25*j,4)),p+V((-r*.47,228+25*j,12))],[2,1],4)
            self.joint='WeaponL'
            p=self.hands['L']+V((-30,0,65))
            for s,t in SIDES:
                self.stroke(HIDE,[p+V((s*62,-63,0)),p+V((s*46,0,-87)),p+V((s*62,46,0))],14)
            for m,k,d in [(IRON,1,0),(self.gold,.97,17),(self.cloth,.87,26)]:
                self.form(m,[(p.y+h*k,r*k,depth,p.x,p.z+d) for h,r,depth in
                          [(-301,9,6),(-155,121,26),(47,173,42),(164,164,34),(193,9,13)]],14)
            self.sun(p+V((0,12,71)),112,12)
            if self.kind=='kael':
                for s,t in SIDES:
                    self.orb(GOLD,p+V((s*27,45,91)),(14,15,12))
                    self.orb(IRON,p+V((s*18,23,96)),(9,5,7))
                    self.stroke(GOLD,[p+V((s*23,8,90)),p+V((s*14,-12,92)),p+V((0,-20,92))],[17,14,6])
                self.orb(BLACK,p+V((0,5,106)),(12,9,7))
            for s,t in SIDES:
                for j in range(6):
                    self.orb(GOLD,p+V((s*(124-6*j),137-53*j,44)),8,6)
        elif self.kind in ('crypt_brute','brannoc'):
            self.stroke(HIDE,[p+V((0,-239,0)),p+V((0,449,0))],26)
            for j in range(6):
                q=p+V((0,65+j*52,0))
                self.stroke(BRASS,[q,q+V((0,15,0))],31)
            q=p+V((0,327,0))
            self.stroke(self.plate,[q+V((0,0,j)) for j in (-153,-126,-83,83,126,153)],
                        [127,136,104,104,136,127],8)
            for j in (-1,1):
                self.stroke(BRASS,[q+V((0,0,118*j)),q+V((0,0,136*j))],140,8)
                self.orb(self.light,q+V((0,0,154*j)),(74,74,7),8)
            if self.kind=='crypt_brute':
                self.sun(q+V((0,0,167)),99)
                return
            # The chain-smith's chain: alternating links from the off hand down past the plinth, ending in a hook.
            self.joint='WeaponL'
            top=self.hands['L']+V((10,-30,10))
            links=13
            for j in range(links):
                u=j/(links-1)
                c=top+V((28*u*u,-430*u,22*sin(u*pi)))
                self.roundel(IRON,c,21,6,12,j%2==0)
            end=top+V((28,-430,0))
            self.stroke(BRASS,[end+V((0,-20,0)),end+V((0,-62,0)),end+V((0,-92,30)),end+V((0,-70,58)),end+V((0,-44,52))],[11,12,11,9,2],7)
        else:
            long=self.kind!='maelis'
            self.stroke(HIDE,[p+V((0,-466 if long else -106,0)),p+V((0,385,0))],[12,21],11)
            for j in range(6):
                q=p+V((0,222+j*21,0))
                self.stroke(GOLD,[q,q+V((0,9,0))],23+j*3)
            q=p+V((0,452,0))
            self.bone('Orrery','WeaponR',q)
            self.joint='Orrery'
            radius=109 if self.kind=='maelis' else 117 if self.kind=='eldric' else 134
            if self.kind=='seradyn':
                # A dark sphere caged by two crossed rings: the void the Voice speaks for.
                self.orb('m2e2240',q,58,14)
                self.roundel(self.light,q,radius*.78,4,32,False)
                self.roundel(self.light,q,radius*.86,3,32)
                for s,t in SIDES:
                    self.stroke('m2e2240',[q+V((0,-62,0)),q+V((s*48,-118,0)),q+V((s*30,-170,0))],[16,11,3],5)
                    self.orb(self.light,q+V((s*radius*.86,0,0)),9,6)
                return
            if self.kind=='maelis':
                self.sun(q,radius,12)
            else:
                for s,t in SIDES:
                    self.stroke(self.gold,[q+V((0,-97,0)),q+V((s*76,-53,0)),
                                q+V((s*86,39,0)),q+V((s*59,100,0)),q+V((s*20,129,0))],[17,18,12,6,1],7)
            self.roundel(self.gold,q,radius*.73,5,24,False)
            self.roundel(self.gold,q,radius*.83,4,24)
            self.stroke(self.light,[q+V((0,i,0)) for i in (-72,16,85)],[1,47,1],7)
            if self.kind=='maelis':
                self.joint='WeaponL'
                self.sun(self.hands['L']+V((0,39,39)),75,9)
            if self.kind=='ashen_cultist':
                self.joint='ArmL'
                for j in range(3):
                    q=V((150+j*33,796,35))
                    tip=q+V((0,74-j*17,0))
                    self.stroke(BONE,[q,tip],14)
                    self.stroke(self.light,[tip,tip+V((0,8,0)),tip+V((3,26,0))],[6,9,1])


if __name__=='__main__':
    for kind in sys.argv[1:] or PALETTE:
        model=Figure(kind)
        path=ROOT/'apps/web/public/assets/models/characters'/f'{kind}.glb'
        model.save(path,animate(model))
        subprocess.run(['node','tools/compress-character.mjs',str(path)],cwd=ROOT,check=True)  # browser copy: meshopt
