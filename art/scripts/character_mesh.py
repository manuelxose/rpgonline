"""Tools for lofts, swept profiles and ring-weighted sculpting in Blender units."""
from collections import defaultdict
from math import sin, cos, pi, tau
from random import Random

import bpy
from mathutils import Vector as V

from character_glb import write_glb

SURFACES = {
    'm': ('Burnished',.58,.36),
    'l': ('Hide',.07,.59),
    'c': ('Velour',0,.86),
    's': ('Bisque',0,.62),
    'e': ('Lumen',.22,.19),
}


def color(code):
    return [((int(code[i:i+2],16)/255+.055)/1.055)**2.4 for i in (1,3,5)]


class Sculpture:
    def __init__(self, scale, glow):
        self.scale = scale
        self.glow = color(glow)
        self.vertices, self.faces, self.paint = [], defaultdict(list), []
        self.bones, self.joints, self.weights = {}, [], []
        self.rng = Random(82)
        self.bone('Root',None,(0,0,0))
        self.joint = 'Root'

    def bone(self, name, parent, pivot):
        self.bones[name] = (parent,V(pivot)*self.scale)

    def save(self,path,clips):
        write_glb(path,self.vertices,self.faces,self.paint,self.joints,self.weights,
                  self.bones,clips,self.glow)

    def loft(self, mat, rings, binds=None, capped=True):
        count, n = len(rings), len(rings[0])
        base = len(self.vertices)
        palette = color(mat)
        faces = self.faces[SURFACES[mat[0]]]
        ids = list(self.bones)
        for i,ring in enumerate(rings):
            assert len(ring)==n
            joint = binds[i] if binds else self.joint
            a,b,w = (joint,joint,0) if isinstance(joint,str) else joint
            bone = (ids.index(a),ids.index(b),0,0)
            blend = round(w*255)
            for j,pos in enumerate(ring):
                self.joints.append(bone)
                self.weights.append((255-blend,blend,0,0))
                self.vertices.append(tuple(V(pos)*self.scale))
                # Painted occlusion, edge wear, subtle colour variation at the brush scale.
                wash = (.72+.33*i/(count-1)) * self.rng.uniform(.88,1.10)
                if i==count-1 and mat[0]=='m':
                    wash *= 1.24
                self.paint.append([min(255,round(value*wash*255)) for value in palette]+[255])
                if i:
                    p = base+(i-1)*n
                    x,y = p+j,p+(j+1)%n
                    faces.extend([(x,x+n,y),(y,x+n,y+n)])
        if capped:
            last = base+(count-1)*n
            for j in range(1,n-1):
                faces.extend([(base,base+j,base+j+1),(last,last+j+1,last+j)])

    def form(self, mat, levels, n=14, pleats=0, binds=None):
        rings = []
        for y,rx,rz,*offset in levels:
            x,z = offset or (0,0)
            ring=[]
            for j in range(n):
                t = tau*j/n
                k = 1+.08*sin(pleats*t+1) if pleats else 1
                ring.append((x+rx*k*cos(t),y,z+rz*k*sin(t)))
            rings.append(ring)
        self.loft(mat,rings,binds)

    def orb(self, mat, p, radius, n=10):
        x,y,z = p
        rx,ry,rz = radius if isinstance(radius,tuple) else (radius,)*3
        cuts = max(3,n//2)
        levels = []
        for i in range(cuts+1):
            t = (i/cuts-.5)*(pi-.14)
            levels.append((y+ry*sin(t),rx*cos(t),rz*cos(t),x,z))
        self.form(mat,levels,n)

    def stroke(self, mat, path, width, n=7, binds=None, flat=1):
        p = list(map(V,path))
        radii = width if isinstance(width,list) else [width]*len(p)
        rings=[]
        # A horizontal loop needs a vertical reference to avoid collapsing at right angles.
        side = V((0,1,0)) if all(q.y == p[0].y for q in p) else V((1,0,0))
        for i,(center,r) in enumerate(zip(p,radii,strict=True)):
            tangent = (p[min(i+1,len(p)-1)]-p[max(i-1,0)]).normalized()
            if abs(side.dot(tangent))>.999:
                side = tangent.orthogonal().normalized()
            front = side.cross(tangent).normalized()
            side = tangent.cross(front)
            rings.append([center + r*(side*cos(tau*j/n)+front*flat*sin(tau*j/n)) for j in range(n)])
        self.loft(mat,rings,binds)

    def roundel(self,mat,p,r,w,n=20,vertical=True):
        path = [V(p)+V((r*cos(t),r*sin(t),0) if vertical else (r*cos(t),0,r*sin(t)))
                for t in (tau*i/n for i in range(n+1))]
        self.stroke(mat,path,w,5)
