"""What a siege leaves about: engines, wrecks, the armoury's furniture, the weavers' nests. One node per piece, two materials.

    pnpm blender art/scripts/siege_kit.py [--preview] [--no-optimize]

Placed from data (MapDef.decor, any map) by apps/web/src/app/render/art/siege.ts. Built with the castle kit's tools: every
timber and plate is its own worn block, occlusion ray cast into the vertex colour. `oak` carries the tower's oak textures,
`plain` only its vertex colour (iron, cloth, bone, silk). Writes models/environment/siege_kit.glb and siege_kit.blend.
Axes (runtime): x right, y up, +z the front; origin at the middle of the footprint, on the floor.
"""
import math, subprocess, sys
from pathlib import Path

import bmesh, bpy
from mathutils import Matrix, Vector, noise

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fortress_kit as fk
from fortress_kit import P, Piece

ROOT = fk.ROOT
GLB = ROOT / 'apps/web/public/assets/models/environment/siege_kit.glb'
BLEND = ROOT / 'art/blender/environment/siege_kit.blend'
IRON, RUST, ROPE, CLOTH, RED, BLUE, BONE, SILK, FLESH, BRONZE, STRAW, LEATHER = ((.20, .21, .23), (.30, .19, .13), (.46, .37, .24), (.62, .57, .47), (.42, .07, .06),
    (.10, .17, .30), (.66, .61, .50), (.42, .44, .42), (.30, .27, .24), (.36, .26, .11), (.55, .44, .22), (.26, .16, .10))
rot = lambda ax, deg: Matrix.Rotation(math.radians(deg), 4, {'x': 'X', 'y': 'Z', 'z': 'Y'}[ax])


class Prop(Piece):
    def __init__(self, name): super().__init__(name, 'oak')

    def paint(self, faces, colour):
        for f in faces:
            f.material_index = 1; k = self.r.uniform(.86, 1.14)
            for l in f.loops: t = l[self.tone][0]; l[self.tone] = (colour[0] * k * t, colour[1] * k * t, colour[2] * k * t, 1)

    def wood(self, a, b, w=.08, h=None, tone=None):
        """A timber from a to b (runtime coordinates), w across, h deep."""
        a, b = Vector(a), Vector(b); L = (b - a).length; h = h or w; c = (a + b) / 2; d = P(*(b - a)).normalized()
        return self.block(c.x - w / 2, c.x + w / 2, c.y - h / 2, c.y + h / 2, c.z - L / 2, c.z + L / 2, .012, .25, .004, tone=tone or self.r.uniform(.7, 1.05), turn=((c.x, c.y, c.z), P(0, 0, 1).rotation_difference(d).to_matrix().to_4x4()))

    def bar(self, a, b, r, colour=IRON, n=6, r1=None):
        a, b = P(*a), P(*b); d = (b - a); q = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
        made = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=n, radius1=r, radius2=r if r1 is None else r1, depth=d.length, matrix=Matrix.Translation((a + b) / 2) @ q)
        fs = list({f for v in made['verts'] for f in v.link_faces}); self.finish_faces(fs, tone=1)
        if colour: self.paint(fs, colour)
        return fs

    def wheel(self, c, r, w=.07, axis='x', tilt=0.):
        c = Vector(c); n = 10; M = rot('z', tilt) if axis == 'x' else rot('y', 90)
        at = lambda a, rr, off=0: c + (lambda v: Vector((v.x, v.z, -v.y)))(M @ P(off, math.sin(a) * rr, math.cos(a) * rr))
        for i in range(n):
            a = i * 2 * math.pi / n; self.wood(at(a - .32, r), at(a + .32, r), w, .06)
            if i % 2: self.wood(at(a, .03), at(a, r * .96), .035)
        self.bar(at(0, 0, -.07), at(0, 0, .07), .055, IRON, 8)

    def sheet(self, fn, nu=8, nv=8, colour=CLOTH, holes=0.):
        """Cloth: fn(u, v) in 0..1 to a runtime point; both sides, torn here and there."""
        g = [[self.bm.verts.new(P(*fn(i / nu, j / nv))) for i in range(nu + 1)] for j in range(nv + 1)]; made = []
        for j in range(nv):
            for i in range(nu):
                if holes and self.r.random() < holes * (j / nv) ** 2: continue
                q = (g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]); made.append(self.bm.faces.new(q))
        back = [self.bm.faces.new([self.bm.verts.new(v.co - f.normal * .012) for v in reversed(f.verts)]) for f in made if f.normal_update() is None]
        self.finish_faces(made + back, tone=1); self.paint(made + back, colour)

    def lump(self, c, s, colour, rough=.12, sub=2, seed=0):
        r = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=1); c, off = P(*c), Vector((seed * 3.1, seed, 7))
        for v in r['verts']: v.co = Vector((v.co.x * s[0], v.co.y * s[2], v.co.z * s[1])) * (1 + noise.noise(v.co * 2.2 + off) * rough * 2) + c
        fs = list({f for v in r['verts'] for f in v.link_faces}); self.finish_faces(fs, tone=1); self.paint(fs, colour)

    def thread(self, a, b, w=.007, sag=0., n=1, colour=SILK):
        """A strand of silk or rope: three-sided, sagging."""
        a, b = Vector(a), Vector(b); pt = lambda t: a.lerp(b, t) - Vector((0, sag * 4 * t * (1 - t), 0))
        for i in range(n): self.bar(pt(i / n), pt((i + 1) / n), w, colour, 3)


def engines():
    out = []
    p = Prop('catapult')  # an onager, its arm snapped and one wheel gone
    for x in (-.42, .42): p.wood((x, .26, -.95), (x, .2 if x > 0 else .30, .95), .13, .16)
    for z in (-.8, -.1, .72): p.wood((-.5, .27, z), (.5, .25, z), .1, .12)
    for x in (-.42, .42): p.wood((x, .3, -.15), (x * .94, 1.18, .02), .11); p.wood((x, .3, .62), (x * .94, 1.12, .06), .08)
    p.wood((-.5, 1.18, .02), (.5, 1.16, .02), .12)
    p.bar((-.5, .42, -.12), (.5, .42, -.12), .10, ROPE, 9)
    for i in range(5): p.bar((-.2 + i * .1, .42, -.12), (-.16 + i * .1, .42, -.12), .125, ROPE, 9)
    p.wood((0, .42, -.12), (.03, .98, .34), .1); p.wood((.22, .06, 1.0), (-.28, .1, 1.62), .09); p.lump((-.36, .13, 1.72), (.14, .06, .14), LEATHER)
    for c, t in (((-.56, .28, -.72), 0), ((.56, .28, -.72), 0), ((-.56, .28, .66), 6)): p.wheel(c, .27, tilt=t)
    p.wheel((.74, .06, 1.1), .27, axis='y'); 
    for x, z in ((-.7, 1.2), (-.9, 1.0), (-.62, .98)): p.lump((x, .1, z), (.12, .11, .12), (.42, .42, .41), .1)
    out.append(p)

    p = Prop('ram')  # a covered ram, half its roof burnt away
    for x in (-.46, .46): p.wood((x, .3, -1.35), (x, .3, 1.35), .12, .14)
    for z in (-1.25, -.4, .45, 1.2):
        p.wood((-.5, .3, z), (.5, .3, z), .1)
        if z < 1: p.wood((-.46, .34, z), (-.03, 1.36, z), .09); p.wood((.46, .34, z), (.03, 1.36, z), .09)
    p.wood((0, 1.38, -1.35), (.02, 1.34, .62), .1)
    for s in (-1, 1):
        for k in range(6):
            if s > 0 and k in (4,): continue
            t = k / 6 + .06; L = .55 - (p.r.uniform(0, .7) if s > 0 else p.r.uniform(0, .18))
            p.wood((s * .52 * (1 - t), .38 + t * 1.0, -1.38), (s * .52 * (1 - t), .38 + t * 1.0, L), .03, .165, tone=p.r.uniform(.45, .9))
    p.bar((0, .72, -1.5), (0, .70, 1.42), .115, None, 9); p.bar((0, .70, 1.34), (0, .70, 1.62), .14, IRON, 8, .07)
    for z in (-1.1, 1.0): p.bar((0, .72, z), (0, .72, z + .09), .13, IRON, 9)
    for z in (-.4, .45): p.thread((-.05, 1.3, z), (-.1, .7, z), .016, colour=ROPE); p.thread((.05, 1.3, z), (.1, .7, z), .016, colour=ROPE)
    for x in (-.6, .6):
        for z in (-.95, .9): p.wheel((x, .26, z), .25)
    p.sheet(lambda u, v: (-.56 + .1 * math.sin(u * 9) * v * .3 + .45 * (1 - v), 1.42 - v * .75 + (1 - v) * -.0, -1.2 + u * 1.2), 9, 6, LEATHER, .5)
    out.append(p)

    p = Prop('ballista')  # still in service, on the battlements
    for a in (0, 120, 240): c, s = math.cos(math.radians(a + 90)), math.sin(math.radians(a + 90)); p.wood((0, .5, 0), (c * .36, .03, s * .36), .07)
    p.wood((0, .3, 0), (0, .72, 0), .1); p.wood((0, .78, -.5), (0, .84, .52), .09, .1)
    for s in (-1, 1):
        p.wood((s * .12, .64, .36), (s * .12, 1.04, .36), .07); p.bar((s * .12, .68, .36), (s * .12, 1.0, .36), .055, ROPE, 7)
        p.wood((s * .12, .84, .36), (s * .55, .86, .2), .045); p.thread((s * .55, .86, .2), (0, .86, -.24), .009, colour=ROPE)
    for y in (.63, 1.05): p.wood((-.2, y, .36), (.2, y, .36), .06)
    p.bar((0, .88, -.24), (0, .9, .66), .014, None, 5); p.bar((0, .9, .64), (0, .9, .78), .03, IRON, 4, 0); p.bar((-.13, .8, -.44), (.13, .8, -.44), .03, IRON, 6)
    out.append(p)

    p = Prop('mantlet')  # a rolling shield, stuck with arrows
    for k in range(7): x = -.42 + k * .14; p.wood((x, .1, .1), (x, 1.12 - p.r.uniform(0, .16), -.06), .13, .04)
    for y in (.3, .85): p.wood((-.48, y, .02 - y * .1), (.48, y, .02 - y * .1), .07)
    for s in (-.36, .36): p.wood((s, .8, -.06), (s, .08, -.46), .06); p.wheel((s * 1.25, .13, .04), .13, .045)
    for i in range(6): x, y = p.r.uniform(-.35, .35), p.r.uniform(.35, .95); p.bar((x, y, .08), (x + p.r.uniform(-.05, .05), y + .1, .42), .008, STRAW, 4); p.bar((x, y + .085, .36), (x, y + .1, .43), .024, BONE, 3)
    out.append(p)

    p = Prop('stakes')  # sharpened trunks lashed to a rail
    p.wood((-.5, .34, 0), (.5, .3, 0), .1)
    for i in range(6): x = -.42 + i * .17; s = 1 if i % 2 else -1; p.bar((x, .02, -s * .34), (x + p.r.uniform(-.03, .03), .72, s * .36), .045, None, 6); p.bar((x, .7, s * .345), (x, .86, s * .435), .045, None, 6, .004)
    out.append(p)

    p = Prop('siege_ladder')  # leans on a wall behind it (-z), five units tall
    for s in (-.2, .2): p.wood((s, 0, .5), (s, 4.9, -.42), .06)
    for i in range(15): t = .04 + i * .064; (i in (6, 11)) or p.wood((-.23, 4.9 * t, .5 - .92 * t), (.23, 4.9 * t + p.r.uniform(-.02, .02), .5 - .92 * t), .035)
    for s in (-.2, .2): p.bar((s, 4.85, -.41), (s, 4.95, -.62), .02, IRON, 5)
    out.append(p)

    p = Prop('wreck')  # timbers, a wheel, a shield: what is left of something
    for i in range(9): a = p.r.uniform(0, 3.14); x, z, y = p.r.uniform(-.25, .25), p.r.uniform(-.25, .25), .05 + i * .028; L = p.r.uniform(.25, .52); p.wood((x - math.cos(a) * L, y, z - math.sin(a) * L), (x + math.cos(a) * L, y + p.r.uniform(-.02, .2), z + math.sin(a) * L), p.r.uniform(.05, .1), tone=p.r.uniform(.3, .9))
    p.wheel((.2, .3, .1), .26, tilt=38); p.lump((-.3, .1, .3), (.2, .05, .2), RED, .03)
    out.append(p)
    return out


def quarters():
    out = []
    p = Prop('rack')  # spears, swords and shields against a wall
    for s in (-.44, .44): p.wood((s, 0, .02), (s, 1.12, -.1), .07); p.wood((s, .03, -.16), (s, .03, .24), .07)
    for y in (.32, .98): p.wood((-.48, y, .0 - y * .06), (.48, y, .0 - y * .06), .06)
    for i in range(4): x = -.36 + i * .13; p.bar((x, .05, .12), (x + .01, 1.5, -.1), .014, None, 5); p.bar((x + .01, 1.48, -.1), (x + .01, 1.72, -.13), .035, IRON, 4, 0)
    for i in range(3): x = .18 + i * .12; p.bar((x, .2, .1), (x, .86, .0), .022, IRON, 4, .03); p.bar((x - .07, .88, 0), (x + .07, .88, 0), .014, BRONZE, 4); p.bar((x, .88, 0), (x, 1.02, -.02), .017, LEATHER, 5)
    p.bar((.3, .34, .18), (.3, .37, .23), .2, BLUE, 12); p.bar((.3, .37, .225), (.3, .385, .26), .05, IRON, 8)
    out.append(p)

    p = Prop('stand')  # a harness on its post
    p.wood((0, 0, 0), (0, 1.25, 0), .06); p.wood((-.22, .03, 0), (.22, .03, 0), .07); p.wood((0, .03, -.22), (0, .03, .22), .07); p.wood((-.26, 1.0, 0), (.26, 1.0, 0), .05)
    p.lump((0, .86, .01), (.21, .25, .15), IRON, .05, 3); p.lump((0, .58, .0), (.19, .12, .14), LEATHER, .1)
    for s in (-1, 1): p.lump((s * .24, 1.0, 0), (.11, .08, .11), IRON, .06); p.bar((s * .26, .94, 0), (s * .3, .62, .04), .055, IRON, 7, .045)
    p.lump((0, 1.3, .01), (.11, .14, .125), IRON, .03, 3); p.bar((-.07, 1.31, .13), (.07, 1.31, .13), .012, (.02, .02, .02), 4)
    for i in range(6): p.bar((-.17 + i * .068, .52, .09), (-.19 + i * .076, .34, .11), .04, RUST, 4)
    out.append(p)

    p = Prop('surgeon')  # the armoury's table, put to other use
    for x in (-.62, .62):
        for z in (-.24, .24): p.wood((x, 0, z), (x, .56, z), .09)
    for k in range(4): p.wood((-.8, .6, -.25 + k * .165), (.8, .6 + p.r.uniform(-.006, .006), -.25 + k * .165), .155, .06)
    p.sheet(lambda u, v: (-.55 + u * 1.05, .645 + .02 * math.sin(u * 14 + v * 5) - max(0, v - .8) * 1.3, -.3 + min(v, .82) * .75 + max(0, v - .8) * .1), 12, 9, CLOTH)
    p.sheet(lambda u, v: (-.2 + u * .5, .668 + .01 * math.sin(u * 9), -.18 + v * .3), 5, 4, RED)
    p.lump((-.62, .69, 0), (.13, .06, .2), CLOTH, .1); p.bar((.62, .63, .1), (.62, .72, .1), .1, BRONZE, 10, .13)
    for i in range(4): p.bar((.4 + i * .06, .66, -.2), (.42 + i * .06, .66, .0), .009, IRON, 4)
    out.append(p)

    p = Prop('cot')
    for x in (-.24, .24): p.wood((x, .22, -.72), (x, .22, .72), .06)
    for z in (-.7, .7): p.wood((-.28, .16, z), (.28, .16, z), .06); p.wood((-.24, 0, z), (-.24, .3, z), .06); p.wood((.24, 0, z), (.24, .3, z), .06)
    p.sheet(lambda u, v: (-.25 + u * .5, .25 - .05 * math.sin(u * math.pi) + .012 * math.sin(v * 21 + u * 4), -.68 + v * 1.36), 6, 14, CLOTH); p.lump((0, .27, -.54), (.18, .06, .12), CLOTH, .1)
    p.sheet(lambda u, v: (-.29 + u * .58, .275 + .02 * math.sin(v * 13 + u * 6) - (abs(u - .5) > .42) * .1, -.05 + v * .66), 8, 9, BLUE)
    out.append(p)

    p = Prop('supplies')  # crates, a barrel, sheaves of arrows
    for (x, y, z), s in (((-.2, .2, -.12), .38), ((.22, .16, .12), .3), ((-.16, .53, -.1), .28)):
        h = s / 2
        for k in range(3):
            o = -h + s / 6 + k * s / 3
            for q in (-h, h): p.wood((x - h, y + o, z + q), (x + h, y + o, z + q), .03, s / 3.1); p.wood((x + q, y + o, z - h), (x + q, y + o, z + h), .03, s / 3.1)
            p.block(x - h, x + h, y + h - .03, y + h, z + o - s / 6.3, z + o + s / 6.3, .008, .1, .003, tone=p.r.uniform(.7, 1))
        for q in (-h, h): p.wood((x + q, y - h, z + h), (x + q, y + h, z + h), .05)
    for i in range(12): a = i * .52; p.bar((.24 + math.cos(a) * .035, .31, -.22 + math.sin(a) * .035), (.24 + math.cos(a) * .08, .86, -.22 + math.sin(a) * .08), .007, STRAW, 3); p.bar((.24 + math.cos(a) * .075, .76, -.22 + math.sin(a) * .075), (.24 + math.cos(a) * .082, .87, -.22 + math.sin(a) * .082), .02, BONE, 3)
    p.bar((.24, .0, -.22), (.24, .36, -.22), .13, None, 10, .12)
    for y in (.06, .28): p.bar((.24, y, -.22), (.24, y + .03, -.22), .136, IRON, 10)
    out.append(p)

    p = Prop('windlass')  # the drum a gate's chain winds on
    for s in (-.36, .36): p.wood((s, 0, 0), (s, .82, 0), .11, .13); p.wood((s, .06, -.3), (s, .06, .3), .1); p.wood((s, .1, .26), (s, .5, .03), .06)
    p.bar((-.44, .62, 0), (.44, .62, 0), .1, None, 9)
    for i in range(9): p.bar((-.24 + i * .055, .62, 0), (-.205 + i * .055, .62, 0), .13, IRON, 9)
    for a in (20, 110): c, s = math.cos(math.radians(a)) * .34, math.sin(math.radians(a)) * .34; p.wood((.5, .62 - s, -c), (.5, .62 + s, c), .04)
    p.bar((.42, .62, 0), (.56, .62, 0), .04, IRON, 7); p.bar((-.04, .62, -.12), (-.04, .02, -.2), .022, IRON, 5)
    out.append(p)

    p = Prop('standard')  # a torn banner on a pole
    p.bar((0, 0, 0), (0, 2.5, 0), .026, None, 6); p.wood((-.36, 2.32, .02), (.36, 2.32, .02), .04); p.bar((0, 2.48, 0), (0, 2.72, 0), .045, BRONZE, 4, 0)
    p.sheet(lambda u, v: (-.32 + u * .64 + .02 * math.sin(v * 7), 2.3 - v * (1.3 - .28 * abs(math.sin(u * 7.5))), .05 + .05 * math.sin(u * 8 + v * 3) * (.3 + v)), 9, 12, RED, .55)
    p.sheet(lambda u, v: (-.09 + u * .18, 1.98 - v * .5, .085 + .05 * math.sin((.36 + u * .28) * 8 + v * 1.2)), 3, 4, BONE)
    for a in range(3): p.lump((math.cos(a * 2.1) * .11, .06, math.sin(a * 2.1) * .11), (.1, .08, .1), (.40, .40, .39))
    out.append(p)

    p = Prop('great_bell')  # the tower's alarm: cracked, still hung
    for s in (-.62, .62): p.wood((s, 0, -.3), (s * .9, 1.7, 0), .12); p.wood((s, 0, .3), (s * .9, 1.7, 0), .12); p.wood((s * .97, .5, -.24), (s * .97, .5, .24), .08)
    p.wood((-.72, 1.72, 0), (.72, 1.7, 0), .15, .17)
    prof = [(.10, 1.52), (.20, 1.48), (.25, 1.32), (.28, 1.05), (.34, .82), (.43, .68), (.44, .62)]
    for (r0, y0), (r1, y1) in zip(prof, prof[1:]):
        ring = [[p.bm.verts.new(P(math.cos(a * math.pi / 10) * r, y, math.sin(a * math.pi / 10) * r)) for a in range(20)] for r, y in ((r0, y0), (r1, y1))]
        fs = [p.bm.faces.new((ring[0][i], ring[0][(i + 1) % 20], ring[1][(i + 1) % 20], ring[1][i])) for i in range(20) if not (i == 4 and y1 < .9)]; p.finish_faces(fs, tone=1); p.paint(fs, BRONZE)
    p.bar((0, 1.4, 0), (.03, .62, .02), .025, IRON, 5); p.lump((.03, .6, .02), (.07, .08, .07), IRON); p.bar((0, 1.5, 0), (0, 1.66, 0), .05, IRON, 6)
    out.append(p)
    return out


def nests():
    out = []
    p = Prop('nest'); r = p.r  # a mound of silk over old bones, eggs in its lap
    p.lump((0, .16, 0), (.46, .24, .42), SILK, .22, 3, 2)
    for i in range(9): a, d = r.uniform(0, 6.28), r.uniform(.05, .3); p.lump((math.cos(a) * d, .36 - d * .35, math.sin(a) * d + .06), (.09, .11, .09), (.50, .46, .34), .05)
    for i in range(6): a = r.uniform(0, 6.28); p.bar((math.cos(a) * .3, .1, math.sin(a) * .3), (math.cos(a + .5) * .52, .05 + r.uniform(0, .16), math.sin(a + .5) * .52), .022, BONE, 5)
    for i in range(16): a = i * .39; p.thread((math.cos(a) * .3, .3, math.sin(a) * .28), (math.cos(a) * r.uniform(.55, .85), .01, math.sin(a) * r.uniform(.55, .85)), .009, .05, 3)
    out.append(p)

    p = Prop('cocoon')  # somebody, wrapped and hung against the rock: feet, hips, shoulders and head show through the silk
    prof = [(.05, .035), (.12, .075), (.24, .095), (.44, .12), (.60, .155), (.74, .15), (.90, .185), (1.02, .205), (1.10, .16), (1.16, .10), (1.23, .115), (1.31, .11), (1.38, .06), (1.41, .01)]
    def girth(y):
        for (y0, r0), (y1, r1) in zip(prof, prof[1:]):
            if y <= y1: k = max(0, (y - y0) / (y1 - y0)); return r0 + (r1 - r0) * k * k * (3 - 2 * k)
        return .01
    def skin(a, y, out=1.):  # wider across the shoulders than deep, leaning back on the wall, ridged by the winding
        k = girth(y) * out * (1 + .05 * math.sin(y * 74 + a * 2 + math.sin(a * 3)) + .16 * noise.noise(Vector((math.cos(a) * 1.4, y * 3.4, math.sin(a) * 1.4))))
        return (math.cos(a) * k * 1.14, y, math.sin(a) * k * .84 - .02 - y * .13)
    N, M = 22, 58
    g = [[p.bm.verts.new(P(*skin(i * 2 * math.pi / N, .05 + j * 1.36 / M))) for i in range(N)] for j in range(M + 1)]
    fs = [p.bm.faces.new((g[j][i], g[j][(i + 1) % N], g[j + 1][(i + 1) % N], g[j + 1][i])) for j in range(M) for i in range(N)]; p.finish_faces(fs, tone=1)
    for f in fs:  # old silk: grey, damp and dirty towards the feet, paler where the last turns went
        f.material_index = 1; f.smooth = True
        for l in f.loops:
            x, z, y = l.vert.co.x, -l.vert.co.y, l.vert.co.z; n = noise.noise(Vector((x * 9, y * 5, z * 9))); k = (.55 + .45 * min(1, y / .8)) * (1 + n * .45) * (.72 + .28 * math.sin(y * 74 + math.atan2(z, x) * 2) ** 2)
            l[p.tone] = (.40 * k, .37 * k, .30 * k, 1)
    for i in range(7):  # the last turns, lying on the skin
        a, y, up = r.uniform(0, 6.28), .12 + i * .17, r.uniform(-.05, .16); pts = [skin(a + s * .42, min(1.36, max(.08, y + up * math.sin(s * .42 * .5 + i))), 1.03) for s in range(16)]
        for u, v in zip(pts, pts[1:]): p.bar(u, v, .0065, (.50, .47, .39), 3)
    for i in range(18):  # guy lines, from the body out to the rock and the floor
        s = -1 if i % 2 else 1; y = .22 + (i // 2) * .135; a = skin(0 if s > 0 else math.pi, y, .9); low = y < .45
        p.thread(a, (s * r.uniform(.42, .72), .01 if low else y + r.uniform(.1, .55), -.12 if low else -.48), .005, .035, 3, (.46, .44, .38))
    hand = skin(1.25, .62, 1.); p.bar(hand, (hand[0] + .015, hand[1] - .07, hand[2] + .035), .02, FLESH, 6, .024)  # one hand never got covered
    for k in range(4): p.bar((hand[0] - .006 + k * .012, hand[1] - .065, hand[2] + .035), (hand[0] - .012 + k * .016, hand[1] - .135, hand[2] + .045), .0065, FLESH, 4)
    out.append(p)

    p = Prop('web')  # an orb web across a passage, two units wide, its middle at head height
    hub = Vector((.06, 1.15, 0)); ends = []
    for i in range(14):
        a = i * 2 * math.pi / 14 + p.r.uniform(-.08, .08); k = 1 / max(abs(math.cos(a)) / 1.02, abs(math.sin(a)) / 1.12); e = Vector((math.cos(a) * k, 1.15 + math.sin(a) * k, p.r.uniform(-.06, .06))); ends.append(e); p.thread(hub, e, .006, .02, 2)
    for ring in range(1, 9):
        t = ring / 9.5
        for i in range(14):
            if p.r.random() < .12 + (ring > 6) * .2: continue
            p.thread(hub.lerp(ends[i], t), hub.lerp(ends[(i + 1) % 14], t), .0042, .035 * t, 2)
    out.append(p)
    return out


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene
    oak = fk.material('oak'); plain = bpy.data.materials.new('plain'); plain.use_nodes = True
    n, l = plain.node_tree.nodes, plain.node_tree.links; vc = n.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'; l.new(vc.outputs[0], n['Principled BSDF'].inputs['Base Color']); n['Principled BSDF'].inputs['Roughness'].default_value = .62
    obs = []
    for cname, pieces in (('Siege', engines()), ('Quarters', quarters()), ('Nests', nests())):
        coll = bpy.data.collections.new(cname); scene.collection.children.link(coll)
        for p in pieces: o = p.object(coll, oak); o.data.materials.append(plain); obs.append(o)
    bare = [bpy.data.materials.new('oak_'), bpy.data.materials.new('plain_')]; bare[1].use_nodes = True; next(n for n in bare[1].node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Roughness'].default_value = .7  # unlike, or the optimizer makes them one
    for o in obs: o.data.materials[0], o.data.materials[1] = bare
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(GLB), export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    for o in obs: o.data.materials[0], o.data.materials[1] = oak, plain
    for i, o in enumerate(obs):
        o.location = ((i % 6) * 2.3, (i // 6) * 3.2, 0); t = sum(len(p.vertices) - 2 for p in o.data.polygons); print(f'SIEGE {o.name:14} {t:5} tris', flush=True)
        assert t < 6500, (o.name, t)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
    if '--preview' in sys.argv:
        g = bpy.data.objects.new('GROUND', bpy.data.meshes.new('GROUND')); g.data.from_pydata([(-9, -9, 0), (30, -9, 0), (30, 30, 0), (-9, 30, 0)], [], [(0, 1, 2, 3)]); scene.collection.objects.link(g)
        fk.SHOTS = ROOT / 'test-results/siege_kit'; fk.preview(scene)
        c = scene.camera; c.location = (5.8, -8.6, 8.6); c.rotation_euler = (math.radians(52), 0, 0); c.data.lens = 34; bpy.ops.render.render(write_still=True)
    if '--no-optimize' not in sys.argv: subprocess.run(['node', 'tools/optimize-glb.mjs', str(GLB)], cwd=ROOT, check=True)
    print('SIEGE bytes', GLB.stat().st_size)


if __name__ == '__main__': main()
