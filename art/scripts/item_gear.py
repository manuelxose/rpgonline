"""One light piece for every weapon, shield and focus of the market, held in the game: grip at the origin, haft along +Z, face to -Y, edge to +X.

    pnpm blender art/scripts/item_gear.py            # rebuilds them inside art/blender/heroes/class_gear.blend and class-gear.glb
    pnpm blender art/scripts/item_gear.py --sheet    # only test-results/item-gear.jpg, to look at them

The shapes follow the card pictures. Same materials and vertex colours as class_gear.py, which owns the pieces of the classes.
Crossbows and firearms: the barrel is the haft (+Z) and their top is the edge (+X).
"""
import bpy, os, sys, math, random, subprocess, numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(__file__))
from class_gear import Piece, ROOT
R = random.Random(3)
METAL, SKIN, CLOTH, BONE, GLOW = 'Burnished', 'Hide', 'Velour', 'Bisque', 'Lumen'
IRON, STONE, BRASS, GOLD, OLD = 0x6f6a66, 0x8b867d, 0xb98a45, 0xdcae58, 0x9a8f7c
WOOD, DARK, CHAR, BARK, REED = 0x6b442a, 0x35241c, 0x3a2a26, 0x5f4a2c, 0xa58d4c
IVORY, HORN, VERD, VIOLET, VEIL = 0xdcc79d, 0x3b3230, 0x6f9a8d, 0x6a5688, 0x3d2c4c
ICE, GLASS, EMBER, SUN, MOSS = 0xa9d8f2, 0xc8d3e4, 0xff6a1e, 0xffc760, 0x6f7f2c
RED, LINEN, THONG, ASH = 0x74302a, 0xcdb994, 0x4d2f20, 0x77736f


class Item(Piece):
    """Piece, with the few shapes the market needs."""
    def edge(s, path, wide, thick, mat, color, lean=.5):
        """A blade along a path of the XZ plane: diamond section, `wide` across at each point, `lean` of it on the +X side."""
        pts = [Vector((x, 0, z)) for x, z in path]; n = len(pts); wide = wide if hasattr(wide, '__len__') else [wide] * n; vs, fs = [], []
        for i, q in enumerate(pts):
            d = (pts[min(i+1, n-1)] - pts[max(i-1, 0)]).normalized(); a = Vector((d.z, 0, -d.x)); w = max(wide[i], .0012); t = thick * min(1, w / max(wide) * 1.6)
            vs += [q + a * w * lean, q + Vector((0, t, 0)), q - a * w * (1 - lean), q - Vector((0, t, 0))]
        for i in range(n - 1): fs += [(i*4+k, i*4+(k+1) % 4, i*4+4+(k+1) % 4, i*4+4+k) for k in range(4)]
        return s.mesh(vs, fs + [(0, 1, 2, 3), tuple(range(n*4-4, n*4))], mat, color, False)
    def haft(s, z0, z1, r, color, crook=0., n=11, mat=SKIN, sides=8):
        zs = np.linspace(z0, z1, n); s.tube([(crook*math.sin(z*11), crook*math.cos(z*8), z) for z in zs], [r*(1 + .12*math.sin(i*1.9)) for i in range(n)], mat, color, sides)
    def spike(s, at, to, r, mat, color, n=5): a = Vector(at); s.tube([a, a.lerp(Vector(to), .5), to], [r, r*.55, .0008], mat, color, n)
    def hook(s, pts, r, mat, color, n=6): s.tube(pts, list(np.linspace(r, .001, len(pts))), mat, color, n)
    def ring(s, at, r, wire, mat, color, plane='xz', a0=0, a1=360, n=14):
        u, v = {'xz': ((1,0,0), (0,0,1)), 'xy': ((1,0,0), (0,1,0)), 'yz': ((0,1,0), (0,0,1))}[plane]; u, v, at = Vector(u), Vector(v), Vector(at)
        s.tube([at + (u*math.cos(math.radians(a)) + v*math.sin(math.radians(a))) * r for a in np.linspace(a0, a1, n)], wire, mat, color, 6)
    def ball(s, at, r, mat, color, squash=(1, 1, 1), rough=0., n=10):
        vs, fs, m = [], [], max(5, n*2//3)
        for i in range(m + 1):
            for k in range(n): a, b = math.pi*i/m, math.tau*k/n; j = r*(1 + rough*R.uniform(-1, 1)*(0 < i < m)); vs.append((at[0]+j*squash[0]*math.sin(a)*math.cos(b), at[1]+j*squash[1]*math.sin(a)*math.sin(b), at[2]+j*squash[2]*math.cos(a)))
        for i in range(m): fs += [(i*n+k, i*n+(k+1) % n, (i+1)*n+(k+1) % n, (i+1)*n+k) for k in range(n)]
        s.mesh(vs, fs, mat, color, not rough)
    def rag(s, at, length, wide, color, drift=(.05, .02), mat=CLOTH):
        """A torn strip that hangs from `at`."""
        n, vs = 7, []; x, y, z = at
        for i in range(n):
            t = i/(n-1); w = wide*(1 - .5*t)*(1 + .35*math.sin(i*2.7)); c = Vector((x + drift[0]*t**1.4 + .012*math.sin(t*9), y + drift[1]*t + .010*math.cos(t*7), z - length*t)); vs += [c + Vector((w/2, .004*(-1)**i, 0)), c - Vector((w/2, .004*(-1)**i, .012*(i == n-1)))]
        s.mesh(vs, [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(n-1)], mat, color)
    def moss(s, at, r, color=MOSS):
        for _ in range(3): s.ball([c + R.uniform(-r, r)*.7 for c in at], r*R.uniform(.5, .8), CLOTH, color, rough=.35, n=6)
    def cap(s, at, r):  # a bracket fungus
        s.lathe([(-.3*r, r*.4), (0, r), (.25*r, r*.8), (.45*r, r*.1)], BONE, 0xb98a5c, 7, at)
    def chain(s, pts, r, color, mat=METAL):
        pts = [Vector(p) for p in pts]; total = sum((b-a).length for a, b in zip(pts, pts[1:])); m = max(2, round(total / (r*2.3))); i, gone = 0, 0.
        for k in range(m):
            want = total*(k+.5)/m
            while want > gone + (pts[i+1]-pts[i]).length and i < len(pts) - 2: gone += (pts[i+1]-pts[i]).length; i += 1
            d = (pts[i+1]-pts[i]).normalized(); c = pts[i] + d*(want-gone); side = d.orthogonal().normalized(); side = side if k % 2 else d.cross(side)
            s.tube([c + d*r*1.35*math.cos(a) + side*r*.8*math.sin(a) for a in np.linspace(0, math.tau, 8)], r*.27, mat, color, 4)
    def bind(s, z0, z1, r, color, turns=6): s.tube([(r*math.cos(a), r*math.sin(a), z0 + (z1-z0)*a/(math.tau*turns)) for a in np.linspace(0, math.tau*turns, int(turns*6))], .0045, SKIN, color, 4)
    def band(s, z, r, color, h=.016, mat=METAL): s.lathe([(z-h/2, r), (z-h*.3, r*1.14), (z+h*.3, r*1.14), (z+h/2, r)], mat, color, 10)
    def grip(s, color, wrapping, pommel, z0=-.115, z1=.03, r=.0135):
        s.haft(z0, z1, r, color, n=5); s.bind(z0+.01, z1-.005, r*1.1, wrapping, 7); s.lathe([(z0-.035, .004), (z0-.024, r*1.5), (z0-.008, r*1.6), (z0+.004, r*.9)], *pommel, 9)
    def guard(s, half, droop, r, mat, color, z=.035): s.tube([(-half, 0, z-droop), (-half*.55, 0, z), (0, 0, z+.004), (half*.55, 0, z), (half, 0, z-droop)], [r*.75, r, r*1.35, r, r*.75], mat, color, 7)
    def sword(s, length, wide, mat, color, chip=0., n=12, thick=.007):
        zs = np.linspace(.04, length, n); s.edge([(0, z) for z in zs], [wide*(1 - .28*i/(n-1))*(1 + chip*R.uniform(-1, 1)) if i < n-2 else wide*(.42 if i == n-2 else 0) for i in range(n)], thick, mat, color)
    def bow(s, half, r, mat, color):
        """`half`: (y, z) of the upper limb from the grip to the tip; the lower one mirrors it. The tips are the highest and lowest points: the string looks for them there."""
        path = [(0, y, -z) for y, z in reversed(half)] + [(0, y, z) for y, z in half[1:]]; k = len(half) - 1
        s.tube(path, [r*(1 - .62*(abs(i-k)/k)**1.3) for i in range(len(path))], mat, color, 8)
    def crossbow(s, tail, nose, span, wood, metal, trim, tall=.05, wide=.042):
        """Stock along +Z, its top to +X; the arms open in Y and pull back towards us."""
        s.box((tall, wide, nose-tail), (-.004, 0, (nose+tail)/2), SKIN, wood, .008); s.box((.012, wide*.6, nose*.86), (tall/2, 0, nose*.52), METAL, trim, .003)
        z = nose - .035; arms = [(.03, y, z - .30*abs(y)**1.35*1.6) for y in np.linspace(-span, span, 9)]; s.tube(arms, [.0065, .009, .011, .0125, .014, .0125, .011, .009, .0065], METAL, metal, 6)
        back = z - .3*span**1.35*1.6 - span*.55
        for k in (1, -1): s.tube([(.032, k*span, arms[0][2]), (.034, 0, back)], .0028, SKIN, 0xc9b48a, 4); s.box((.03, .012, .05), (.022, k*wide*.55, z-.005), METAL, trim, .003)
        s.tube([(.036, 0, back), (.036, 0, nose+.03)], .0055, SKIN, WOOD, 5); s.spike((.036, 0, nose+.02), (.036, 0, nose+.085), .011, METAL, IRON, 4)
        s.tube([(-.03, 0, .035), (-.052, 0, .02), (-.058, 0, -.005)], .0045, METAL, trim, 5)
    def dome(s, r, bulge, mat, color, outline=None, rings=4, n=20, y=0., dent=0.):
        """A shield plate facing -Y; `outline(angle)` scales its border."""
        f = outline or (lambda a: 1); vs = [(0, y-bulge, 0)]; fs = []
        for i in range(1, rings+1):
            t = i/rings
            for k in range(n): a = math.tau*k/n; q = r*t*f(a); vs.append((q*math.cos(a), y - bulge*(1-t*t)*(1+dent*R.uniform(-1, 1)), q*math.sin(a)))
        fs += [(0, 1+k, 1+(k+1) % n) for k in range(n)]
        for i in range(rings-1): fs += [(1+i*n+k, 1+(i+1)*n+k, 1+(i+1)*n+(k+1) % n, 1+i*n+(k+1) % n) for k in range(n)]
        b = len(vs); vs += [(x*.97, y+.014, z*.97) for x, _, z in vs[-n:]]; fs += [(b-n+k, b+k, b+(k+1) % n, b-n+(k+1) % n) for k in range(n)] + [tuple(range(b, b+n))]
        s.mesh(vs, fs, mat, color, not dent)
    def rim(s, r, wire, mat, color, outline=None, y=0., n=28): f = outline or (lambda a: 1); s.tube([(r*f(a)*math.cos(a), y, r*f(a)*math.sin(a)) for a in np.linspace(0, math.tau, n+1)], wire, mat, color, 6)


def heater(a):
    """Border of a pointed shield, by angle: flat top, long point below."""
    c, q = math.cos(a), math.sin(a); return min(.80/max(abs(c), 1e-3), .86/q) if q > 0 else 1/(abs(c)/.80 + abs(q)/1.62)**1 if q > -.35 else 1/(abs(c)/.92 + abs(q)/1.36)


def bell(p, at, r, color=GOLD): p.lathe([(-1.5*r, r), (-1.25*r, r*.86), (-.5*r, r*.6), (0, r*.42), (.15*r, .001)], METAL, color, 7, at)
def shards(p, at, n, r, tall, mat, color, spread=.5):
    for k in range(n): a = math.tau*k/n + .3; q = 0 if not k else 1; p.gem(r*(1-.35*q*R.random()), (at[0]+q*spread*r*2*math.cos(a), at[1]+q*spread*r*2*math.sin(a), at[2]-q*r*tall*.35), color, tall*(1-.3*q))
    if mat != GLOW: [o.data.materials.clear() or o.data.materials.append(bpy.data.materials.get(mat) or o.data.materials[0]) for o in p.parts[-n:] if bpy.data.materials.get(mat)]


# ------------------------------------------------------------------ blades
def doorway_blade(p): p.sword(.50, .078, METAL, STONE, .06); p.guard(.085, .02, .011, METAL, IRON); p.grip(DARK, 0x57402f, (METAL, STONE)); p.tube([(0, -.008, .06), (0, -.008, .3)], .0035, METAL, 0x55504a, 4)
def gravesilver_saber(p):
    a = [(-.002, .04), (.012, .12), (.016, .22), (.008, .33), (-.016, .44), (-.055, .54), (-.10, .61)]; p.edge(a, [.05, .054, .058, .06, .052, .034, .001], .007, BONE, IVORY, .62)
    p.grip(DARK, RED, (BONE, IVORY)); p.guard(.06, -.012, .012, BONE, 0xc2ad84)
    for k in (1, -1): p.hook([(k*.03, 0, .035), (k*.055, 0, .06), (k*.05, 0, .1)], .01, BONE, IVORY)
    p.hook([(0, 0, -.14), (.03, 0, -.175), (.075, 0, -.17)], .014, BONE, 0xc8b48c); p.rag((-.03, 0, .02), .14, .018, RED)
def long_vigil_sword(p):
    p.sword(.72, .05, METAL, 0xcdb27a); p.guard(.11, -.03, .010, METAL, GOLD); p.grip(DARK, GOLD, (METAL, GOLD))
    for x in np.linspace(-.09, .09, 7): p.spike((x, 0, .035 + abs(x)*.2), (x, 0, .062 + abs(x)*.3), .005, METAL, GOLD, 4)
    p.tube([(0, -.0085, .07), (0, -.0085, .52)], .0028, GLOW, 0xffdc92, 4); p.tube([(0, .0085, .07), (0, .0085, .52)], .0028, GLOW, 0xffdc92, 4)
def mute_regent_sword(p): p.sword(.70, .046, METAL, 0x9b978f, .05); p.guard(.085, .028, .013, METAL, STONE); p.grip(DARK, 0x4a4642, (METAL, STONE)); [p.gem(.014, (k*.085, 0, .01), 0x6d6963, 1.1) or p.parts[-1].data.materials.clear() or p.parts[-1].data.materials.append(bpy.data.materials['Burnished']) for k in (1, -1)]
def vesper_blade(p):
    p.sword(.70, .044, METAL, 0xd2a86c); p.tube([(0, -.008, .06), (0, -.008, .56)], .004, GLOW, 0xffb860, 4); p.tube([(0, .008, .06), (0, .008, .56)], .004, GLOW, 0xffb860, 4); p.grip(DARK, 0x8a5a34, (METAL, BRASS))
    p.hook([(0, 0, .04), (.05, 0, .055), (.08, 0, .09)], .011, METAL, GOLD); p.hook([(0, 0, .04), (-.05, 0, .055), (-.08, 0, .09)], .011, METAL, GOLD); p.rag((.02, 0, -.12), .3, .03, LINEN, (.09, .03)); p.rag((-.01, 0, -.12), .22, .022, LINEN, (-.05, .03))
def bellfounder_greatsword(p):
    p.sword(.92, .125, METAL, 0x5f534c, .16, 15, .013); p.edge([(.006*math.sin(z*40), z) for z in np.linspace(.12, .8, 10)], [.03*(1+.4*math.sin(i*2.1)) for i in range(10)], .0155, METAL, GOLD); p.tube([(.018*math.sin(z*33), -.014, z) for z in np.linspace(.34, .84, 12)], .0045, GLOW, EMBER, 4)
    p.grip(DARK, RED, (METAL, BRASS), -.24, .03, .016); p.guard(.11, .03, .016, METAL, BRASS); p.lathe([(.05, .034), (.07, .046), (.11, .044), (.125, .03)], METAL, BRASS, 10)
def undertow_greatsword(p):
    p.sword(.92, .098, METAL, VERD, .12, 14, .011); p.grip(DARK, REED, (METAL, 0x7a6a45), -.24, .03, .015); p.guard(.10, .012, .014, METAL, 0x7f7350)
    for x, l in ((-.07, .26), (-.03, .34), (.02, .4), (.06, .28), (.085, .2)): p.rag((x, -.012 if x > 0 else .012, .07), l*.8, .012, REED, (.03, 0)); p.tube([(x, 0, .05), (x*.6, -.014, .12), (x*.9, -.01, .1+l*.6)], .003, CLOTH, 0x8d7c3f, 4)
def fishwife_knife(p): p.edge([(0, .03), (.004, .1), (.004, .2), (-.004, .28), (-.02, .345)], [.045, .05, .046, .03, .001], .006, METAL, VERD, .6); p.grip(DARK, REED, (SKIN, DARK)); p.band(.028, .019, 0x8d7c4f); p.rag((.01, 0, -.1), .12, .014, REED); p.rag((-.012, 0, .02), .1, .01, REED)
def glass_stiletto(p): p.edge([(0, .035), (0, .09), (0, .2), (0, .37)], [.03, .056, .03, .001], .012, METAL, GLASS); p.gem(.012, (0, -.012, .1), 0xfff2cf, 1.3); p.guard(.05, -.02, .009, METAL, 0xa8a294); p.grip(0x6f6a62, 0x9a917e, (METAL, 0xa8a294)); p.gem(.022, (0, 0, -.165), GLASS, 1.4)
def shadow_kris(p): p.edge([(.022*math.sin(z*40)*(1-z*.9), z) for z in np.linspace(.035, .42, 18)], list(np.linspace(.042, .02, 17)) + [.001], .006, METAL, VIOLET); p.guard(.055, .018, .009, METAL, 0x4c4058); p.grip(0x2a2030, 0x46345a, (METAL, 0x4c4058)); p.rag((.02, 0, .02), .26, .03, VEIL); p.rag((-.03, 0, .02), .2, .024, VEIL, (-.05, .03))
def bone_awl(p): p.tube([(0, 0, .02), (.004, 0, .12), (0, 0, .24), (-.006, 0, .36)], [.021, .016, .009, .0008], BONE, IVORY, 7); p.grip(DARK, RED, (BONE, IVORY)); p.hook([(0, 0, -.14), (.02, 0, -.18), (.06, 0, -.19)], .015, BONE, HORN); p.rag((.015, 0, .02), .13, .012, RED)
def twin_fang(p): p.edge([(0, .03), (.026, .11), (.03, .2), (.008, .29), (-.045, .37)], [.05, .05, .044, .03, .001], .009, BONE, IVORY, .6); p.grip(DARK, RED, (BONE, IVORY)); [p.hook([(0, 0, .03), (k*.04, 0, .03), (k*.06, 0, .07)], .012, BONE, 0xc8b48c) for k in (1, -1)]; p.hook([(0, 0, -.14), (-.03, 0, -.17), (-.06, 0, -.16)], .013, BONE, IVORY)


# ------------------------------------------------------------------ axes, picks, hammers, maces
def head(p, z, reach, tall, color, thick=.012, back=.05, mat=METAL, sweep=.35):
    """An axe bit towards +X: it leaves the haft narrow and opens in a crescent."""
    top, low = z + tall*.5, z - tall*(.5+sweep*.5); p.blade([(-back, z+.022), (.0, z+.03), (reach*.5, z+tall*.24), (reach*.86, top), (reach, z+tall*.18), (reach*1.02, z-tall*.16), (reach*.84, low), (reach*.55, z-tall*.2), (.0, z-.03), (-back, z-.022)], thick, mat, color, .66)
def lit(p, z, reach, tall, color, r=.006, sweep=.35): p.tube([(reach*.9, 0, z+tall*.44), (reach*.985, 0, z+tall*.18), (reach*1.0, 0, z-tall*.16), (reach*.85, 0, z-tall*(.42+sweep*.5))], [r*.5, r, r, r*.4], GLOW, color, 5)
def charcoal_axe(p): p.haft(-.16, .40, .0155, CHAR, .004); p.bind(-.13, .05, .017, RED, 8); head(p, .345, .17, .2, 0x4b3f3b); lit(p, .345, .17, .2, EMBER, .008); p.box((.05, .042, .075), (0, 0, .345), METAL, 0x37302d, .008); p.tube([(.03, -.0125, .35), (.09, -.0125, .33), (.14, -.0125, .37)], .003, GLOW, EMBER, 4)
def winter_cleaver(p): p.haft(-.16, .42, .0165, 0x767c80, .004); p.bind(-.12, .04, .018, 0x9aa6ad, 7); head(p, .35, .18, .22, ICE); lit(p, .35, .18, .22, 0xbfeaff, .005); p.box((.055, .045, .08), (0, 0, .35), METAL, 0x8a98a2, .008); p.moss((0, 0, .1), .03, 0xc9ced0); [p.spike((x, 0, .26-x*.1), (x, 0, .19-x*.2), .006, METAL, ICE, 4) for x in (.07, .1, .135)]
def cinderjaw_axe(p): p.haft(-.32, .5, .0165, CHAR, .004, 13); p.bind(-.24, .1, .018, RED, 12); head(p, .41, .23, .3, 0x4b3f3b, .015, 0); lit(p, .41, .23, .3, EMBER, .01); p.edge([(-.02, .43), (-.08, .455), (-.15, .43), (-.19, .36)], [.07, .075, .05, .001], .012, METAL, 0x4b3f3b); p.box((.06, .055, .13), (0, 0, .41), METAL, 0x37302d, .01); p.spike((0, 0, .47), (.01, 0, .58), .016, METAL, 0x4b3f3b)
def pick(p, z, metal, reach): p.edge([(-.0, z), (reach*.45, z+.012), (reach*.8, z-.03), (reach, z-.085)], [.05, .042, .028, .001], .016, METAL, metal); p.box((.11, .06, .064), (-.045, 0, z), METAL, metal, .01); p.box((.05, .055, .085), (0, 0, z), METAL, 0x4e4a46, .008)
def sapper_pick(p): p.haft(-.16, .36, .0165, 0x6b5a45, .003); p.bind(-.12, .05, .018, 0x57402f, 7); p.band(.22, .017, IRON); pick(p, .34, STONE, .19)
def sealbreaker(p): p.haft(-.32, .47, .0175, 0x5b3527, .003, 13); p.bind(-.24, .08, .019, RED, 11); [p.band(z, .018, 0x9a5b33) for z in (.16, .28)]; pick(p, .45, 0x8b5438, .23); p.box((.05, .085, .09), (-.105, 0, .45), METAL, 0x7a4a33, .012); p.tube([(-.05, -.032, .45), (.03, -.032, .462), (.1, -.02, .45)], .0035, GLOW, EMBER, 4)
def maul(p, size, metal, band):
    p.haft(-.34, .42, .0175, WOOD, .003, 13); p.bind(-.26, .08, .019, 0x7a4632, 11); x, y, z = size; vs = [(a*x/2*R.uniform(.86, 1.05), b*y/2*R.uniform(.86, 1.05), .47 + c*z/2*R.uniform(.86, 1.05)) for a in (-1, -.35, .35, 1) for b, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    p.mesh(vs, [(i*4+k, i*4+(k+1) % 4, i*4+4+(k+1) % 4, i*4+4+k) for i in range(3) for k in range(4)] + [(0, 1, 2, 3), (12, 13, 14, 15)], METAL, metal, False); p.box((x*.24, y*1.08, z*1.08), (0, 0, .47), METAL, band, .008); p.lathe([(-.365, .008), (-.355, .022), (-.33, .02)], METAL, band)
def quarry_maul(p): maul(p, (.22, .13, .14), STONE, IRON)
def hollow_mountain_hammer(p): maul(p, (.28, .16, .18), 0x7f7b74, 0x5a5550); p.gem(.02, (0, -.09, .47), 0xffb050, 1.1)
def spiked(p, at, r, metal, spike, n=12):
    p.ball(at, r, METAL, metal, rough=.05)
    for k in range(n): a = math.acos(1 - 2*(k+.5)/n); b = k*2.4; d = Vector((math.sin(a)*math.cos(b), math.sin(a)*math.sin(b), math.cos(a))); p.spike(Vector(at)+d*r*.9, Vector(at)+d*r*1.7, r*.2, METAL, spike, 4)
def toll_mace(p): p.haft(-.16, .36, .013, 0x3f3a38); p.bind(-.13, .05, .0145, RED, 7); [p.band(z, .0145, GOLD) for z in (-.15, .1, .22, .34)]; spiked(p, (0, 0, .42), .05, IRON, BRASS, 14); p.ring((0, 0, .42), .052, .008, METAL, GOLD, 'xy')
def knell_mace(p):
    p.haft(-.16, .34, .0155, 0x57504c, .003); p.bind(-.13, .06, .017, 0x6a4a3c, 8); p.ball((0, 0, .42), .036, GLOW, 0xff7a34)
    for k in range(6): a = math.tau*k/6; c, q = math.cos(a), math.sin(a); p.tube([(.014*c, .014*q, .31), (.05*c, .05*q, .37), (.058*c, .058*q, .43), (.03*c, .03*q, .49), (0, 0, .5)], [.012, .013, .013, .011, .006], METAL, ASH, 5); p.spike((.055*c, .055*q, .42), (.1*c, .1*q, .44), .011, METAL, ASH, 4)
def fairground_cudgel(p): p.tube([(0, 0, -.16), (.006, 0, 0), (-.004, .004, .16), (.004, 0, .27), (0, 0, .36), (.006, 0, .43), (0, 0, .465)], [.016, .015, .019, .03, .05, .047, .02], SKIN, BARK, 8); p.bind(-.13, .04, .017, THONG, 6); [p.moss(a, .024) for a in ((.03, -.03, .4), (-.035, .01, .43), (0, .03, .36))]; [p.cap(a, .022) for a in ((.055, 0, .35), (-.03, -.045, .37))]
def tether_flail(p):
    p.haft(-.16, .28, .014, 0x4a3028); p.bind(-.13, .08, .0155, RED, 9); [p.band(z, .0155, BRASS) for z in (-.15, .13, .26)]; p.ring((0, 0, .3), .018, .004, METAL, BRASS)
    for x, y, z in ((.15, 0, .16), (.09, -.09, .12), (.1, .08, .2)): p.chain([(0, 0, .305), (x*.6, y*.6, .31), (x*.95, y, z+.05)], .0085, 0x837d76); spiked(p, (x, y, z), .027, IRON, 0x8f8a84, 8)
def iron_rosary(p):
    p.haft(-.16, .26, .0135, 0x7b5b32, mat=METAL); [p.band(z, .0145, GOLD) for z in (-.15, -.05, .06, .2, .25)]; path = [Vector(q) for q in ((0, 0, .28), (.05, 0, .33), (.11, 0, .3), (.13, 0, .22), (.1, -.03, .14))]
    for a, b in zip(path, path[1:]): [p.ball(a.lerp(b, t), .0095, METAL, 0xa07a42, n=6) for t in (0, .25, .5, .75)]
    p.ball((.1, -.03, .09), .04, METAL, BRASS); p.ring((.1, -.03, .09), .041, .004, METAL, GOLD, 'xy'); p.rag((-.012, 0, .02), .2, .028, LINEN, (-.04, .02))


# ------------------------------------------------------------------ long hafts
def roots(p, z0, z1, r, color=BARK, k=3):
    for j in range(k): p.tube([(r*.8*math.cos(z*13+j*2.1), r*.8*math.sin(z*13+j*2.1), z) for z in np.linspace(z0, z1, 22)], r*.62, SKIN, color, 5)
def boar_spear(p): roots(p, -.62, .46, .016); p.edge([(0, .46), (0, .53), (0, .62), (0, .76)], [.03, .062, .05, .001], .011, METAL, 0x98938b); p.lathe([(.42, .02), (.45, .022), (.49, .012)], METAL, IRON); [p.hook([(0, 0, .45), (k*.05, 0, .455), (k*.075, 0, .43)], .010, METAL, IRON) for k in (1, -1)]; p.bind(-.05, .12, .023, THONG, 8); [p.moss((.016, 0, z), .017) for z in (-.45, -.25, .3)]; p.cap((.02, -.01, -.36), .02)
def blackthorn_spear(p):
    roots(p, -.62, .5, .0155, 0x4c3a2a); p.edge([(0, .5), (0, .57), (0, .74)], [.028, .044, .001], .012, METAL, 0x8d8780); p.bind(-.05, .12, .022, THONG, 8)
    for i, z in enumerate(np.linspace(-.5, .46, 13)):
        if -.08 < z < .28: continue
        a = i*2.3; p.spike((.018*math.cos(a), .018*math.sin(a), z), (.065*math.cos(a), .065*math.sin(a), z+.02), .0055, SKIN, 0x3a2b20, 4)
    p.moss((.012, 0, -.4), .015); p.ball((.03, -.02, .44), .011, CLOTH, 0xe6e0cc, n=6)
def bridge_halberd(p): p.haft(-.62, .56, .0145, 0x3d3532, n=13); [p.band(z, .0155, BRASS) for z in (-.55, -.3, .2, .34, .46)]; p.bind(-.06, .14, .016, RED, 9); head(p, .5, .15, .2, 0xa09681, .011, 0); p.hook([(0, 0, .5), (-.06, 0, .52), (-.1, 0, .48), (-.115, 0, .42)], .015, METAL, 0xa09681); p.edge([(0, .54), (0, .6), (0, .78)], [.022, .034, .001], .009, METAL, 0xb3a98f)
def broken_oath_halberd(p): p.haft(-.62, .56, .0145, 0x3a2f44, .003, 13); p.bind(-.06, .14, .016, 0x55406c, 9); head(p, .5, .14, .21, VIOLET, .011, 0); p.edge([(0, .54), (.004, .62), (-.004, .7), (0, .79)], [.02, .03, .016, .001], .009, METAL, VIOLET); [p.spike((0, 0, z), (-.075, 0, z+.03), .011, METAL, VIOLET) for z in (.47, .52)]; p.rag((.012, 0, .38), .36, .04, VEIL, (.07, .03)); p.rag((-.012, 0, .36), .26, .03, VEIL, (-.06, .02))
def scythe(p, metal, z=.56): p.edge([(-.02, z), (.08, z+.055), (.2, z+.06), (.32, z+.0), (.41, z-.10)], [.055, .06, .05, .034, .001], .009, METAL, metal, .35)
def reed_reaper(p): p.haft(-.58, .58, .0165, BARK, .006, 13); p.bind(-.06, .12, .019, REED, 8); scythe(p, VERD); [p.rag((x, y, .57), l, .013, REED, (d, 0)) for x, y, l, d in ((.02, .014, .3, .03), (-.01, -.016, .24, -.02), (.05, 0, .2, .02), (.09, .008, .15, .01))]; p.bind(.5, .58, .02, REED, 5)
def low_moon_scythe(p):
    p.haft(-.58, .58, .0145, 0x9b7a45, mat=METAL, n=13); [p.band(z, .0155, GOLD) for z in (-.55, -.2, .2, .4, .56)]; p.bind(-.08, .12, .016, 0x6a4630, 8); scythe(p, 0xc9ad74); p.hook([(0, 0, .56), (-.05, 0, .6), (-.09, 0, .57)], .012, METAL, GOLD)
    p.chain([(-.085, 0, .57), (-.09, 0, .49)], .007, GOLD); p.lathe([(-.05, .012), (-.04, .022), (0, .02), (.018, .004)], METAL, BRASS, 6, (-.09, 0, .46)); p.ball((-.09, 0, .44), .017, GLOW, SUN, n=6); p.rag((.014, 0, .4), .34, .045, LINEN, (.06, .03)); p.rag((-.014, 0, .22), .22, .03, LINEN, (-.05, .02))
def root_hook(p): roots(p, -.18, .38, .0145); p.bind(-.12, .06, .02, THONG, 7); p.edge([(0, .37), (.02, .45), (.075, .49), (.13, .46), (.15, .39), (.14, .33)], [.03, .036, .036, .03, .018, .001], .01, METAL, 0xa39a86, .5); [p.moss((.012, 0, z), .015) for z in (-.15, .2, .32)]; p.cap((-.02, 0, .13), .018)
def mourner_sickle(p): p.haft(-.13, .14, .0135, 0x6a3a30); p.bind(-.11, .06, .015, 0x8a3b30, 7); p.edge([(0, .12), (-.035, .2), (-.03, .30), (.03, .37), (.10, .36), (.15, .30)], [.022, .04, .046, .044, .028, .001], .008, METAL, 0x747c86, .5); p.lathe([(-.155, .005), (-.145, .016), (-.13, .014)], METAL, 0xa9a49a); [p.rag((x, 0, .35), .1, .006, RED, (0, .01)) for x in (.02, .05, .08)]
def throwing_hatchets(p): roots(p, -.12, .24, .011); p.bind(-.09, .02, .0155, THONG, 5); head(p, .225, .095, .13, 0x8d8780, .009, .03); p.bind(.195, .25, .017, REED, 4); p.moss((-.012, 0, .12), .013)
def returning_javelin(p): p.haft(-.5, .5, .0095, 0x9b7a45, mat=METAL, n=11); p.bind(-.06, .1, .0115, 0x6a4630, 8); [p.band(z, .0105, GOLD) for z in (-.48, .2, .46)]; p.edge([(0, .48), (.0, .53), (0, .57), (0, .72)], [.02, .062, .042, .001], .009, METAL, 0xcfae72); p.rag((.01, 0, .18), .32, .028, LINEN, (.08, .04)); p.rag((-.01, 0, -.08), .2, .024, LINEN, (-.06, .02))


# ------------------------------------------------------------------ scepters, wands, staves
def root_scepter(p):
    roots(p, -.18, .32, .0135); p.bind(-.12, .05, .019, THONG, 6); p.ball((0, 0, .405), .03, GLOW, 0xff9440, rough=.1)
    for k in range(5): a = math.tau*k/5; c, q = math.cos(a), math.sin(a); p.hook([(.012*c, .012*q, .3), (.055*c, .055*q, .35), (.062*c, .062*q, .42), (.03*c, .03*q, .475), (-.01*c, -.01*q, .48)], .014, SKIN, BARK, 5)
    p.moss((.04, 0, .34), .02); p.moss((-.012, 0, .15), .014); p.cap((.022, 0, .08), .017)
def choir_scepter(p):
    p.haft(-.18, .33, .0125, 0x9b7a45, mat=METAL); [p.band(z, .0135, GOLD) for z in (-.17, .06, .3)]; p.bind(-.13, .04, .014, LINEN, 6); p.ball((0, 0, .41), .036, GLOW, 0xffcf7a); p.ring((0, 0, .41), .075, .0045, METAL, GOLD, n=22)
    for k in range(8): a = math.tau*k/8; p.spike((.075*math.cos(a), 0, .41+.075*math.sin(a)), (.105*math.cos(a), 0, .41+.105*math.sin(a)), .005, METAL, GOLD, 4)
    for k in range(6): a = math.tau*k/6; p.tube([(.02*math.cos(a), .02*math.sin(a), .345), (.042*math.cos(a), .042*math.sin(a), .4), (.024*math.cos(a), .024*math.sin(a), .465)], .0035, METAL, GOLD, 4)
    [p.spike((x, y, .36), (x*1.2, y*1.2, .27), .007, BONE, 0xe9dfc8, 5) for x, y in ((.03, 0), (-.02, .025), (-.015, -.028))]; p.rag((.012, 0, .28), .3, .05, LINEN, (.05, .03))
def cinder_wand(p): p.haft(-.12, .3, .011, CHAR, .006); p.bind(-.09, .03, .014, RED, 6); p.tube([(.006*math.sin(z*30), -.011, z) for z in np.linspace(.08, .3, 9)], .0035, GLOW, EMBER, 4); p.edge([(0, .29), (.012, .33), (-.008, .38), (.004, .45)], [.018, .022, .016, .001], .008, GLOW, EMBER); p.rag((.012, 0, .02), .12, .014, RED)
def dusk_wand(p): p.haft(-.13, .3, .0115, 0x2f2836, .004); p.bind(-.1, .06, .013, 0x4a3a5c, 8); p.ball((0, 0, .36), .034, GLOW, 0x7a4fd0, n=12); p.ring((0, 0, .36), .046, .005, METAL, 0x5c5068, a0=-70, a1=250, n=16); p.spike((.03, 0, .395), (.06, 0, .45), .007, METAL, 0x5c5068); p.rag((.012, 0, .24), .18, .02, VEIL)
def reed_staff(p): roots(p, -.62, .46, .0135, 0x5e6a4a); p.bind(-.06, .1, .02, REED, 8); [p.hook([(0, 0, .42), (a*.3, b*.3, .56), (a, b, .66), (a*1.7, b*1.7, .66), (a*2.1, b*2.1, .6)], .009, SKIN, c, 5) for a, b, c in ((.05, 0, REED), (-.04, .02, 0x7d8a52), (.02, -.05, REED), (-.01, .045, 0x7d8a52))]; [p.rag((.012, 0, z), .2, .012, REED) for z in (.44, .3)]
def bent_lightning_rod(p): p.haft(-.6, .42, .0125, 0x9b7a45, mat=METAL, n=12); p.bind(-.08, .1, .014, 0x6a4630, 8); [p.band(z, .0135, GOLD) for z in (-.57, .16, .4)]; p.ball((0, 0, .44), .022, METAL, GOLD, n=8); p.tube([(0, 0, .44), (.02, 0, .56), (.1, 0, .54), (.09, 0, .66), (.16, 0, .69)], [.0085, .008, .007, .006, .0015], METAL, GOLD, 6); p.gem(.01, (.1, 0, .54), 0xfff0b8, 1.2); p.rag((.012, 0, .36), .32, .035, LINEN, (.06, .03)); p.rag((-.012, 0, .34), .2, .026, LINEN, (-.05, .02))
def bell_staff(p):
    p.haft(-.6, .66, .0125, 0x9b7a45, mat=METAL, n=13); p.bind(-.08, .1, .014, 0x6a4630, 8); [p.band(z, .0135, GOLD) for z in (-.57, .18, .3, .44, .58)]; p.gem(.017, (0, 0, .69), 0xffdf9a, 1.3)
    for z, w in ((.34, .12), (.46, .095), (.57, .065)):
        for k in (1, -1): p.tube([(0, 0, z), (k*w*.5, 0, z+.035), (k*w, 0, z+.012)], .005, METAL, GOLD, 5); bell(p, (k*w, 0, z+.006), .019); bell(p, (k*w*.5, -.012, z+.026), .015)
def topped(p, wood, wrapc, claw, rock, light, rag): p.haft(-.62, .5, .0145, wood, .004, 13); p.bind(-.08, .1, .017, wrapc, 8); [p.tube([(.012*math.cos(a), .012*math.sin(a), .46), (.05*math.cos(a), .05*math.sin(a), .53), (.048*math.cos(a), .048*math.sin(a), .6), (.028*math.cos(a), .028*math.sin(a), .67)], [.012, .011, .008, .0012], METAL, claw, 5) for a in np.linspace(0, math.tau, 5)[:4]]; p.gem(.036, (0, 0, .6), light, 2.1); [p.gem(.017, (x, y, .56), rock, 2.4) for x, y in ((.03, .012), (-.026, .018), (0, -.032))]; p.rag((.014, 0, .44), .3, .036, rag, (.07, .03)); p.rag((-.014, 0, .42), .22, .028, rag, (-.05, .02))
def pyre_staff(p): topped(p, CHAR, RED, 0x453733, 0xff9a3c, EMBER, RED); p.tube([(.016*math.cos(z*9), .016*math.sin(z*9), z) for z in np.linspace(.14, .46, 14)], .003, GLOW, EMBER, 4)
def glacier_rod(p): topped(p, 0x7f8a92, 0xa7b4bc, 0x9fb1bd, 0xa8dcf8, 0x58b0ea, 0xb9c6cd); [p.spike((x, y, .47), (x*1.1, y*1.1, .38), .006, METAL, ICE, 4) for x, y in ((.03, 0), (-.02, .02), (0, -.03))]


# ------------------------------------------------------------------ bows
LONG = [(.0, 0), (-.012, .12), (-.012, .26), (.02, .42), (.075, .55), (.135, .66)]
SHORT = [(.0, 0), (-.014, .1), (-.012, .22), (.02, .34), (.07, .44), (.125, .52)]
CURVE = [(.0, 0), (.02, .08), (-.02, .19), (-.03, .3), (.02, .4), (.085, .47), (.105, .52), (.085, .57)]
def both(fn): [fn(k) for k in (1, -1)]
def hedge_bow(p): p.bow(SHORT, .0165, SKIN, 0x8a5c38); p.bind(-.07, .07, .019, 0xa8794c, 9); both(lambda k: (p.hook([(0, -.01, k*.2), (0, -.05, k*.25), (0, -.06, k*.32)], .008, SKIN, 0x8a5c38), p.moss((0, -.055, k*.3), .016, 0x6f9a34), p.hook([(0, .01, k*.36), (.03, -.02, k*.41)], .006, SKIN, 0x8a5c38), p.moss((.03, -.02, k*.41), .013, 0x6f9a34)))
def antler_bow(p):
    p.bow(SHORT, .0165, SKIN, 0x55432c); p.bind(-.06, .06, .019, MOSS, 8)
    def tines(k):
        p.tube([(0, .0, k*.31), (0, .03, k*.37), (0, .085, k*.455)], [.0155, .014, .0095], BONE, IVORY, 6)
        for y, z in ((.004, .33), (.03, .385), (.06, .425)): p.hook([(0, y, k*z), (0, y-.055, k*(z+.02)), (0, y-.075, k*(z+.055))], .0095, BONE, IVORY, 5)
    both(tines); p.moss((.012, 0, .16), .014); p.moss((-.012, 0, -.2), .014)
def heron_bow(p): p.bow(LONG, .0155, SKIN, 0x7c6a3e); p.bind(-.08, .08, .018, REED, 10); both(lambda k: (p.tube([(0, .03, k*.45), (0, .08, k*.56), (0, .135, k*.664)], [.0125, .010, .006], METAL, VERD, 6), p.bind(k*.2, k*.24, .017, REED, 3))); p.hook([(0, .13, .655), (0, .08, .66), (0, .0, .64)], .008, METAL, VERD); [p.rag((.01, 0, z), .13, .014, REED) for z in (.3, .24)]; p.rag((.0, .0, -.22), .14, .034, 0xb9ccd6, (.01, .01))
def widow_longbow(p): p.bow(LONG, .0155, SKIN, 0x57486e); p.bind(-.08, .08, .018, 0x3a2c48, 10); both(lambda k: [p.spike((0, y, k*z), (0, y-.05, k*(z+.03)), .0075, METAL, VIOLET, 4) for y, z in ((-.012, .24), (.005, .36), (.05, .49))]); p.rag((0, .01, .3), .34, .05, VEIL, (.03, .03)); p.rag((0, .06, .5), .22, .035, VEIL, (-.02, .02)); p.ring((0, .03, -.02), .014, .003, METAL, GOLD)
def laminated_bow(p): p.bow(CURVE, .0175, BONE, 0xc9ab7c); p.bind(-.06, .06, .02, RED, 8); both(lambda k: ([p.lathe([(k*z-.014, .0165), (k*z, .0185), (k*z+.014, .0165)], SKIN, 0x7c2e26, 8, (0, y, 0)) for y, z in ((.0, .13), (-.028, .25), (-.006, .35))], p.tube([(0, .06, k*.445), (0, .102, k*.52), (0, .085, k*.572)], [.0105, .008, .002], BONE, HORN, 6))); [p.ball((.02, .02, -.05-.022*i), .008, BONE, IVORY, n=6) for i in range(5)]
def storm_recurve(p): p.bow(CURVE, .0165, METAL, GOLD); p.bind(-.06, .06, .019, RED, 8); both(lambda k: (p.spike((0, -.03, k*.3), (0, -.085, k*.35), .009, METAL, GOLD), p.band(k*.12, .018, BRASS), p.tube([(0, -.028, k*.14), (0, -.045, k*.28), (0, .0, k*.4)], .0028, GLOW, 0xfff0b8, 4))); p.rag((0, .0, .1), .24, .034, LINEN, (.03, .04)); p.rag((0, .0, .16), .18, .026, LINEN, (-.03, .03))
def whistling_bow(p): p.bow(SHORT, .0155, SKIN, 0x7a3f2c); p.bind(-.06, .06, .018, THONG, 8); both(lambda k: (p.tube([(0, -.012, k*.13), (0, -.013, k*.24)], [.0195, .0165], BONE, IVORY, 7), [p.hook([(0, y, k*z), (0, y-.045, k*(z+.012)), (0, y-.06, k*(z+.045))], .0085, BONE, IVORY, 5) for y, z in ((.0, .3), (.03, .37), (.06, .43))], p.tube([(0, .09, k*.47), (0, .126, k*.523)], [.010, .003], BONE, HORN, 6))); p.ball((0, -.03, .02), .012, BONE, 0xf0e6cf, (1, 1.6, 1))
def mist_bow(p): p.bow(CURVE, .0165, METAL, VERD); p.bind(-.06, .06, .019, REED, 8); both(lambda k: [p.hook([(0, y, k*z), (0, y-.05, k*(z+.005)), (0, y-.07, k*(z+.04))], .009, METAL, VERD, 5) for y, z in ((-.03, .25), (-.012, .34), (.03, .41))]); p.rag((0, .0, .28), .24, .04, 0xaebfb6, (.03, .05)); p.rag((0, .02, .12), .22, .034, 0xaebfb6, (-.03, .05)); p.rag((.01, 0, -.1), .14, .013, REED)


# ------------------------------------------------------------------ crossbows and firearms
def gate_crossbow(p): p.crossbow(-.24, .32, .2, DARK, IRON, 0x8a837a); p.box((.075, .04, .1), (-.014, 0, -.2), SKIN, 0x4a3324, .01); p.bind(-.12, -.03, .032, RED, 5); p.tube([(-.02, -.03, .32), (-.02, -.035, .38), (-.02, .035, .38), (-.02, .03, .32)], .006, METAL, IRON, 5); p.ring((.02, 0, .285), .038, .004, SKIN, THONG, 'xy')
def siege_arbalest(p): p.crossbow(-.26, .36, .235, 0x4b3a30, 0x7d766c, BRASS, .062, .05); p.box((.09, .046, .09), (-.02, 0, -.215), SKIN, 0x4b3a30, .01); p.hook([(-.03, 0, -.24), (-.075, 0, -.27), (-.09, 0, -.22)], .012, METAL, BRASS); p.tube([(-.02, -.034, .36), (-.02, -.045, .43), (-.02, .045, .43), (-.02, .034, .36)], .0075, METAL, BRASS, 5); [p.ring((0, k*.036, .02), .026, .005, METAL, BRASS) or p.tube([(0, k*.04, .02), (.05, k*.05, .0)], .005, METAL, BRASS, 5) for k in (1, -1)]; [p.box((.075, .062, .018), (0, 0, z), METAL, BRASS, .004) for z in (-.1, .14, .27)]
def pistol(p, wood, wraps, trim): p.box((.105, .034, .04), (-.055, 0, -.03), SKIN, wood, .01); p.tube([(-.02-.012*i, .019*math.cos(i*1.6), -.03+.022*math.sin(i*1.6)) for i in range(7)], .004, SKIN, wraps, 4); p.box((.014, .04, .046), (-.112, 0, -.03), METAL, trim, .004)
def sleeve_crossbow(p): p.crossbow(-.09, .24, .145, 0x2f2836, VIOLET, 0x8a744a, .036, .034); pistol(p, 0x2f2836, 0x4a3a5c, 0x5c5068); [p.spike((.03, k*.11, .165), (.03, k*.15, .215), .006, METAL, VIOLET, 4) for k in (1, -1)]; p.rag((-.02, .02, .1), .001, .001, VEIL)
def double_handbow(p): p.crossbow(-.09, .23, .15, 0x4a3a30, 0x7d766c, BRASS, .046, .04); p.crossbow(-.02, .2, .12, 0x4a3a30, 0x7d766c, BRASS, .03, .03); [o.data.transform(Matrix.Translation((.034, 0, 0))) for o in p.parts[-12:]]; pistol(p, 0x4a3324, 0x9a6a44, BRASS); p.hook([(.03, 0, -.08), (.06, 0, -.11), (.095, 0, -.1)], .009, METAL, BRASS)
def barrel(p, rows, x, mat, color): p.lathe(rows, mat, color, 12, (x, 0, 0))
def lock(p, x, y, trim): p.box((.03, .01, .09), (x, y, .045), METAL, trim, .003); p.tube([(x, y*1.2, .03), (x+.04, y*1.3, .015), (x+.055, y*1.3, .04)], .006, METAL, 0x8d8780, 5); p.tube([(-.02, 0, .06), (-.05, 0, .045), (-.05, 0, .005), (-.022, 0, -.01)], .004, METAL, trim, 5)
def gallery_blunderbuss(p): p.tube([(-.055, 0, -.25), (-.04, 0, -.16), (-.012, 0, -.05), (0, 0, .08), (.0, 0, .2)], [.042, .034, .022, .026, .02], SKIN, 0x5b3a28, 8); p.box((.09, .05, .014), (-.058, 0, -.25), METAL, BRASS, .004); barrel(p, [(.0, .024), (.1, .024), (.24, .026), (.32, .036), (.39, .062), (.395, .064), (.39, .052), (.3, .026)], .026, METAL, 0x5a5552); [barrel(p, [(z-.011, .027), (z, .031), (z+.011, .027)], .026, METAL, BRASS) for z in (.05, .15, .25)]; barrel(p, [(.375, .058), (.392, .067), (.4, .058)], .026, METAL, BRASS); lock(p, .02, -.03, BRASS); p.tube([(-.0, 0, .2), (-.07, 0, .2)], [.012, .015], SKIN, 0x5b3a28, 7); p.bind(-.14, -.06, .028, RED, 4)
def ash_musket(p): p.tube([(-.07, 0, -.28), (-.05, 0, -.18), (-.016, 0, -.05), (0, 0, .08), (.004, 0, .42)], [.04, .032, .02, .024, .016], SKIN, 0x5c5652, 8); barrel(p, [(.0, .017), (.3, .015), (.62, .0135), (.64, .017), (.655, .016), (.65, .009)], .024, METAL, 0x6a6764); [barrel(p, [(z-.012, .021), (z, .024), (z+.012, .021)], .016, METAL, 0xa39c92) for z in (.16, .3, .42)]; lock(p, .02, -.026, 0x8d8780); p.tube([(-.04, -.03, -.2), (-.05, -.034, -.17), (-.035, -.03, -.13), (-.03, -.026, -.09)], .0045, GLOW, EMBER, 4); p.tube([(-.04, .03, -.2), (-.05, .034, -.17), (-.035, .03, -.13)], .0045, GLOW, EMBER, 4); p.gem(.009, (.05, -.03, .05), EMBER, 1); [p.tube([(-.012, 0, z), (-.05, .008, z+.01), (-.1, 0, z-.01)], [.011, .008, .001], CLOTH, 0x8f867a, 4) for z in (.2, .27, .36)]


# ------------------------------------------------------------------ slings, net, harpoon: they hang from the hand (their haft points down)
def cords(p, r, color, mat=SKIN): p.haft(-.03, .05, r*2.2, color, n=4); p.ring((0, 0, -.045), .016, r*.9, mat, color, n=10); [p.tube([(0, 0, .03), (k*.03, .004*k, .14), (k*.045, 0, .26), (k*.04, 0, .34), (0, 0, .375)], [r, r, r, r*1.5, r*1.8], mat, color, 5) for k in (1, -1)]
def shepherd_sling(p): cords(p, .005, 0xa07c4c); p.bind(-.025, .04, .013, RED, 5); p.edge([(-.038, .32), (-.02, .37), (.02, .37), (.038, .32)], [.02, .045, .045, .02], .02, SKIN, 0x7a5636); p.ball((0, 0, .345), .034, METAL, 0x9b9890, rough=.12)
def comet_sling(p): cords(p, .0065, 0x5a302a, CLOTH); p.bind(-.025, .04, .015, 0x8a3b30, 5); p.edge([(-.038, .32), (-.02, .37), (.02, .37), (.038, .32)], [.02, .05, .05, .02], .022, CLOTH, 0x5a302a); p.ball((0, 0, .345), .032, METAL, 0x4b3f3b, rough=.12); p.ball((0, 0, .345), .0315, GLOW, EMBER, rough=.1); [p.tube([(k*.045, 0, .24), (k*.08, .01, .3), (k*.075, 0, .37)], [.007, .006, .001], CLOTH, 0x8a3324, 4) for k in (1, -1)]
def fowler_net(p):
    p.haft(-.08, .06, .011, 0xa07c4c, .003, 5); p.bind(-.06, .05, .013, THONG, 6); n, m = 10, 5; at = lambda i, j: (lambda a, r: (r*math.cos(a), r*.62*math.sin(a), .05+.075*j))(math.tau*(i+j*.5)/n, .012+.034*j)
    for i in range(n):
        for d in (0, -1): p.tube([at(i+d*j*1., j) if d else at(i, j) for j in range(m+1)], .0027, SKIN, 0xa07c4c, 3)
        p.ball(at(i, m), .013, METAL, 0x6f6d6c, (.8, .8, 1.2), n=6)
    p.ring((0, 0, .05), .014, .005, SKIN, THONG, 'xy')
def chain_harpoon(p):
    p.haft(-.42, .4, .0135, 0x5f5a3c, .003, 11); p.bind(-.07, .1, .016, REED, 8); p.edge([(0, .38), (0, .45), (0, .5), (0, .68)], [.026, .05, .036, .001], .011, METAL, VERD); [p.hook([(0, 0, .5), (k*.05, 0, .46), (k*.075, 0, .39)], .012, METAL, VERD) for k in (1, -1)]
    p.chain([(.012, 0, .32), (.07, 0, .18), (.09, 0, -.05), (.06, 0, -.27), (.0, 0, -.4)], .011, VERD); p.band(.33, .016, VERD); p.band(-.4, .016, VERD)


# ------------------------------------------------------------------ what the other hand holds: shields face -Y, the rest stands on the palm
def frost_lens(p): p.haft(-.12, .07, .0125, 0x767c80); p.bind(-.1, .05, .014, 0x57504c, 6); p.ring((0, -.02, .165), .082, .011, METAL, 0x8d9aa3, n=20); p.ball((0, -.02, .165), .078, METAL, 0xc4e4f6, (1, .16, 1), n=14); [p.gem(.013, (.085*math.cos(a), -.02, .165+.085*math.sin(a)), 0xd6f1ff, 2) for a in (.2, .9, 2.6, 4.2)]
def ash_censer(p): p.lathe([(-.09, .034), (-.08, .036), (-.065, .012), (-.045, .014), (-.02, .05), (.02, .062), (.035, .058)], METAL, ASH, 12, (0, -.05, 0)); p.lathe([(.05, .06), (.07, .046), (.1, .03), (.12, .012), (.135, .003)], METAL, ASH, 12, (0, -.05, 0)); p.ball((0, -.05, .04), .05, GLOW, 0xff7a34, (1, 1, .4)); p.chain([(0, -.05, .13), (0, -.02, .19), (0, .0, .2)], .009, 0x8f8a84); p.chain([(.055, -.05, .05), (.07, -.05, -.03), (.06, -.05, -.1)], .008, 0x8f8a84); p.rag((-.05, -.05, .03), .13, .03, RED, (-.03, .01))
def blood_inkwell(p): p.ball((0, -.05, .0), .055, GLOW, 0xb01822, (1, 1, .95), n=12); p.lathe([(-.075, .05), (-.06, .062), (-.045, .05)], BONE, IVORY, 9, (0, -.05, 0)); [p.tube([(.05*math.cos(a), -.05+.05*math.sin(a), -.06), (.066*math.cos(a), -.05+.066*math.sin(a), 0), (.03*math.cos(a), -.05+.03*math.sin(a), .06)], [.012, .010, .012], BONE, IVORY, 5) for a in np.linspace(0, math.tau, 6)[:5]]; p.lathe([(.055, .024), (.09, .02), (.1, .026)], BONE, 0xb9a17a, 9, (0, -.05, 0)); p.tube([(0, -.05, .1), (0, -.05, .14)], [.012, .02], BONE, IVORY, 6); [p.hook([(k*.05, -.05, -.02), (k*.095, -.05, .02), (k*.085, -.05, .1)], .014, BONE, 0x8a7a62) for k in (1, -1)]; p.ring((0, -.05, .045), .045, .005, SKIN, RED, 'xy')
def saint_bone(p): p.tube([(0, 0, -.13), (.004, 0, -.05), (0, 0, .06), (0, 0, .16)], [.02, .0145, .0145, .021], BONE, IVORY, 8); [p.ball((k*.018, 0, z), .024, BONE, IVORY, n=8) for k in (1, -1) for z in (-.145, .18)]; p.bind(-.06, .07, .017, RED, 6); p.rag((.012, 0, .07), .2, .03, LINEN); bell(p, (.03, -.01, .07), .012)
def book(p, cover, trim, page, mat=SKIN): p.box((.15, .012, .2), (0, -.075, .04), mat, cover, .005); p.box((.15, .012, .2), (0, -.025, .04), mat, cover, .005); p.box((.138, .042, .186), (.004, -.05, .04), CLOTH, page, .002); p.box((.014, .06, .2), (-.073, -.05, .04), mat, cover, .006); [p.box((.022, .064, .022), (.066, -.05, .04+k*.09), METAL, trim, .003) for k in (1, -1)]; p.box((.03, .066, .018), (.07, -.05, .04), METAL, trim, .003)
def salt_grimoire(p): book(p, 0x3c3a34, VERD, 0xcfc4a4); [p.tube([(x, -.084, -.062), (x+.006, -.086, .04), (x, -.084, .142)], .0045, SKIN, REED, 4) for x in (-.03, -.015, .02)]; p.moss((.04, -.075, -.055), .016, 0xe3e2dc); p.moss((.0, -.08, -.06), .012, 0xe3e2dc)
def void_codex(p): book(p, 0x2b2430, 0x6a5688, 0xb9a883); p.gem(.02, (0, -.082, .04), 0xa06ae0, 1.9); [p.spike((0, -.082, .04), (.05*math.cos(a), -.083, .04+.06*math.sin(a)), .006, METAL, VIOLET, 4) for a in np.linspace(.4, math.tau+.4, 7)[:6]]; p.rag((.03, -.05, -.06), .13, .03, VEIL); p.rag((-.03, -.05, -.06), .1, .024, VEIL, (-.03, .01))
def quicksilver_orb(p): p.ball((0, -.06, .085), .062, METAL, 0xdfe5ee, n=16); p.lathe([(-.06, .05), (-.05, .052), (-.035, .02), (-.005, .022), (.02, .045)], METAL, 0x6a5c48, 10, (0, -.06, 0)); [p.hook([(.04*math.cos(a), -.06+.04*math.sin(a), .01), (.066*math.cos(a), -.06+.066*math.sin(a), .05), (.06*math.cos(a), -.06+.06*math.sin(a), .11)], .009, METAL, 0x9a8058) for a in np.linspace(0, math.tau, 5)[:4]]
def prism_heart(p): p.gem(.064, (0, -.06, .05), 0xe6ecfa, 1.1, 8); p.ball((0, -.06, .05), .062, METAL, GLASS, rough=.08, n=9); [p.hook([(.02*math.cos(a), -.06+.02*math.sin(a), -.05), (.066*math.cos(a), -.06+.066*math.sin(a), -.01), (.072*math.cos(a+.3), -.06+.072*math.sin(a+.3), .06), (.045*math.cos(a+.5), -.06+.045*math.sin(a+.5), .115)], .0105, METAL, GOLD) for a in np.linspace(0, math.tau, 6)[:5]]
def ebb_orb(p): p.ball((0, -.06, .05), .06, METAL, 0x9fbcc4, n=14); [p.ring((0, -.06, .05), .066, .009, SKIN, c, pl, n=16) for c, pl in ((BARK, 'xz'), (REED, 'xy'), (BARK, 'yz'))]; p.tube([(.066*math.cos(a)*math.cos(a*.4), -.06+.066*math.sin(a*.4), .05+.066*math.sin(a)*math.cos(a*.4)) for a in np.linspace(0, 5.5, 18)], .007, METAL, VERD, 5)
def seal_of_names(p): p.ball((0, -.045, .02), .06, SKIN, 0x3a3230, (1, .7, 1), .1, 10); p.lathe([(-.008, .036), (0, .042), (.008, .036), (.009, .001)], CLOTH, 0x6a3f86, 12); p.parts[-1].data.transform(Matrix.Translation((0, -.088, .02)) @ Matrix.Rotation(math.pi/2, 4, 'X')); p.ring((0, -.045, .1), .024, .008, SKIN, 0x3a3230); p.rag((.015, -.085, -.01), .11, .026, 0x57356e); p.rag((-.015, -.085, -.01), .09, .022, 0x57356e, (-.03, 0))
def warden_seal(p): p.lathe([(-.07, .044), (-.06, .05), (-.035, .05), (-.02, .03), (.03, .017), (.07, .024), (.09, .034), (.11, .03), (.115, .002)], METAL, 0x5a5552, 12, (0, -.04, 0)); [p.lathe([(z-.008, r), (z, r*1.08), (z+.008, r)], METAL, BRASS, 12, (0, -.04, 0)) for z, r in ((-.062, .05), (-.028, .044), (.095, .034))]; p.lathe([(-.078, .001), (-.077, .042), (-.07, .044)], METAL, GOLD, 12, (0, -.04, 0))
def gravedigger_rune(p): p.ring((0, -.03, .08), .058, .010, BONE, IVORY, n=18); p.tube([(0, -.03, -.13), (0, -.03, -.05), (0, -.03, .08), (0, -.03, .17)], [.002, .012, .009, .013], BONE, IVORY, 6); p.tube([(-.055, -.03, .08), (.055, -.03, .08)], .009, BONE, IVORY, 6); [p.hook([(k*.05, -.03, .1), (k*.085, -.03, .13), (k*.07, -.03, .19)], .012, BONE, 0xb9a17a) for k in (1, -1)]; [p.bind(z, z+.02, .013, RED, 3) for z in (-.02,)]; [p.rag((k*.055, -.03, .07), .1, .012, RED, (k*.01, 0)) for k in (1, -1)]
def postern_rune(p): p.edge([(0, -.1), (.004, -.03), (0, .06), (-.01, .13), (.01, .2)], [.02, .09, .105, .075, .001], .036, METAL, GLASS); p.parts[-1].data.transform(Matrix.Translation((0, -.05, 0))); p.box((.026, .012, .06), (0, -.085, .04), GLOW, 0xfff0c4, .005); [p.hook([(k*.045, -.05, z), (k*.056, -.065, z+.03), (k*.03, -.085, z+.055)], .008, METAL, GOLD) for k in (1, -1) for z in (-.05, .05)]
def lantern(p, cage, light, cloth, tall): p.lathe([(-.09, .05), (-.08, .056), (-.065, .044)], METAL, cage, 6, (0, -.06, 0)); p.ball((0, -.06, -.065+tall/2), .038, GLOW, light, (1, 1, tall/.09), n=8); [p.tube([(.048*math.cos(a), -.06+.048*math.sin(a), -.07), (.05*math.cos(a), -.06+.05*math.sin(a), -.065+tall)], .005, METAL, cage, 4) for a in np.linspace(0, math.tau, 7)[:6]]; z = -.065+tall; p.lathe([(z, .058), (z+.01, .058), (z+.035, .03), (z+.05, .012), (z+.052, .001)], METAL, cage, 6, (0, -.06, 0)); p.ring((0, -.06, z+.075), .024, .005, METAL, cage); p.rag((-.05, -.06, z+.01), .13, .04, cloth, (-.02, .01)); p.rag((.05, -.055, z+.01), .1, .035, cloth, (.02, .01))
def moths(p, zs): [p.mesh([(x, y, z), (x+.016, y-.006, z+.012), (x+.014, y-.004, z-.008), (x-.016, y-.006, z+.012), (x-.014, y-.004, z-.008)], [(0, 1, 2), (0, 4, 3)], GLOW, 0xffe0a0) for x, y, z in zs]
def moth_lantern(p): lantern(p, 0x4a4048, 0xd8662c, 0x3a3034, .1); moths(p, ((.0, -.115, -.02), (.04, -.105, .0), (-.06, -.09, .06)))
def swarm_lantern(p): lantern(p, 0x57493f, 0xf0963c, VEIL, .15); moths(p, ((.0, -.115, .02), (.03, -.11, -.03), (-.03, -.11, .05), (-.02, -.112, -.02)))
def wicker_buckler(p): p.dome(.17, .035, SKIN, 0x5b4630); [p.rim(r, .010, SKIN, c, y=-.035*(1-(r/.17)**2)-.004, n=20) for r, c in ((.17, 0x8a6a3e), (.13, 0x75582f), (.095, 0x8a6a3e), (.062, 0x75582f))]; [p.tube([(.05*math.cos(a), -.036, .05*math.sin(a)), (.11*math.cos(a+.1), -.032, .11*math.sin(a+.1)), (.17*math.cos(a+.2), -.006, .17*math.sin(a+.2))], .008, SKIN, 0x8a6a3e, 5) for a in np.linspace(0, math.tau, 13)[:12]]; p.ball((0, -.035, 0), .042, METAL, IRON, (1, .6, 1)); [p.moss(a, .018) for a in ((.09, -.035, .09), (-.1, -.03, .05), (.05, -.035, -.11))]; p.cap((-.11, -.03, -.07), .018)
def bramble_buckler(p):
    p.dome(.17, .03, SKIN, 0x57452e, dent=.15); p.rim(.17, .012, SKIN, BARK); p.ball((.03, -.032, .0), .036, METAL, IRON, (1, .6, 1))
    for j in range(4): a0 = j*1.6; q = [(r*math.cos(a0+r*9), -.036+r*.14, r*math.sin(a0+r*9)) for r in np.linspace(.035, .185, 9)]; p.tube(q, .0075, SKIN, 0x6b5232, 5); [p.spike(q[i], Vector(q[i])*1.02+Vector((0, -.032, .008)), .005, SKIN, 0x3a2b20, 4) for i in (2, 4, 6)]; p.moss(q[-1], .012, 0x6f9a34)
    p.cap((-.09, -.028, -.02), .017); p.cap((.07, -.028, -.1), .017)
def oak_kite(p): p.dome(.22, .04, SKIN, 0x6b5233, heater, dent=.12); p.rim(.22, .011, SKIN, BARK, heater); p.tube([(.02, -.045, .17), (-.008, -.05, .09), (.018, -.05, .0), (-.01, -.045, -.1), (.004, -.03, -.2)], [.003, .008, .009, .007, .002], SKIN, 0x1e150f, 5); [p.tube([(x, -.037, .15), (x*1.05, -.044, .0), (x*.6, -.03, -.17)], .004, SKIN, 0x4d3a22, 4) for x in (-.1, -.05, .06, .11)]; [p.moss(a, .022) for a in ((-.1, -.035, .13), (-.09, -.03, -.05), (.06, -.03, -.13))]; [p.cap(a, .02) for a in ((.13, -.025, .06), (.11, -.025, -.03))]
def spiked_targe(p):
    p.dome(.205, .035, METAL, 0x57524e, dent=.12); p.rim(.205, .011, METAL, BRASS); p.ball((0, -.036, 0), .05, METAL, BRASS, (1, .7, 1)); p.rim(.075, .006, METAL, BRASS, y=-.034)
    for k in range(8): a = math.tau*k/8 + .2; c, q = math.cos(a), math.sin(a); p.spike((.165*c, -.018, .165*q), (.235*c, -.07, .235*q), .014, METAL, 0xc09a5c, 5); p.ball((.12*c, -.028, .12*q), .008, METAL, GOLD, n=5)
def mirror_shield(p): p.dome(.215, .03, METAL, 0xdbe2ec, heater, dent=.07); p.rim(.22, .014, METAL, 0x8d8780, heater); p.gem(.017, (0, -.034, .03), 0xfff3d2, .8, 8); [p.gem(.016, a, 0xa39c92, 1.7) or p.parts[-1].data.materials.clear() or p.parts[-1].data.materials.append(bpy.data.materials['Burnished']) for a in ((.175, -.008, .16), (-.175, -.008, .16), (0, -.01, .2), (0, -.008, -.29))]
def portable_gate(p):
    p.dome(.225, .03, METAL, 0x57524e, dent=.08); p.rim(.225, .014, METAL, BRASS); [p.box(s, a, METAL, BRASS, .005) for s, a in (((.03, .02, .1), (0, -.026, .165)), ((.03, .02, .07), (0, -.026, -.17)), ((.1, .02, .03), (.15, -.026, .0)), ((.1, .02, .03), (-.15, -.026, 0)))]
    p.tube([(-.062, -.04, -.11), (-.062, -.044, .03), (-.045, -.044, .085), (0, -.044, .11), (.045, -.044, .085), (.062, -.044, .03), (.062, -.04, -.11), (-.062, -.04, -.11)], .0105, METAL, GOLD, 6); p.box((.105, .008, .15), (0, -.034, -.03), GLOW, 0xc9b682, .003); p.ball((0, -.033, .045), .052, GLOW, 0xe0cd98, (1, .12, 1), n=12); [p.ball((.19*math.cos(a), -.014, .19*math.sin(a)), .011, METAL, GOLD, n=6) for a in np.linspace(.78, math.tau+.78, 5)[:4]]


ITEMS = [n for n, f in list(globals().items()) if callable(f) and getattr(f, '__code__', None) and f.__code__.co_varnames[:1] == ('p',) and f.__code__.co_argcount == 1]


def build():
    from class_gear import material
    [material(m) for m in (METAL, SKIN, CLOTH, BONE, GLOW)]; made = []
    for n in ITEMS:
        p = Item(n); globals()[n](p); o = p.done(); co = np.array([v.co for v in o.data.vertices]); assert np.isfinite(co).all() and np.ptp(co, 0).max() < 1.6, n; made.append(o); print('ITEM', n, len(o.data.vertices), co.min(0).round(2), co.max(0).round(2))
    print('TOTAL', len(made), sum(len(o.data.vertices) for o in made)); return made


def sheet(objs, out, cols=14, gap=(.62, 1.55)):
    sc = bpy.context.scene
    for o in sc.objects: o.hide_render = o not in objs
    for i, o in enumerate(objs): o.location = (i % cols * gap[0], 0, -(i // cols) * gap[1]); o.rotation_euler = (0, 0, .5 if 'bow' not in o.name and 'arbalest' not in o.name else 1.1)
    sc.render.engine = 'BLENDER_EEVEE'; rows = -(-len(objs) // cols); W, H = cols*gap[0], rows*gap[1]; sc.render.resolution_x, sc.render.resolution_y = 1960, round(1960*H/W); w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .36, .4, 1)
    L = bpy.data.objects.new('L', bpy.data.lights.new('L', 'SUN')); L.data.energy = 4; L.rotation_euler = (.9, 0, .5); sc.collection.objects.link(L)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(W, H); cam.location = ((cols-1)*gap[0]/2, -6, -(rows-1)*gap[1]/2); cam.rotation_euler = (math.pi/2, 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    os.makedirs(os.path.dirname(out), exist_ok=True); sc.render.image_settings.file_format = 'JPEG'; sc.render.filepath = out; bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    look = os.path.join(ROOT, 'test-results/item-gear.jpg')
    if '--sheet' in sys.argv: bpy.ops.wm.read_factory_settings(use_empty=True); sheet(build(), look)
    else:
        blend = os.path.join(ROOT, 'art/blender/heroes/class_gear.blend'); bpy.ops.wm.open_mainfile(filepath=blend)
        for o in list(bpy.context.scene.objects):
            if o.name in ITEMS: bpy.data.objects.remove(o)
        bpy.ops.outliner.orphans_purge(do_recursive=True); made = build(); bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
        out = os.path.join(ROOT, 'apps/web/public/assets/models/gear/class-gear.glb')
        bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='WEBP', export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True); subprocess.run(['node', os.path.join(ROOT, 'tools/compress-character.mjs'), out], check=True, shell=os.name == 'nt')
        sheet(made, look)
