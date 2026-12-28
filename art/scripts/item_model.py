"""Items modelled instead of painted: the picture of the card comes from the model (docs/art/objetos-backlog.md). Too heavy to be held in the game.

    pnpm blender art/scripts/item_model.py siege_arbalest [--draft]   # art/items/source/<id>.render.png; a relic's other side is <id>.hollow

Same axes as class_gear.py: grip at the origin, up +Z, forward -Y (game: +Y, +Z). Everything is about a metre across, a sling
as much as a longbow, and thicker than it would be: the lamps stay where they are and the card is seen 118 pixels wide.
The picture is lit and grounded like the painted sheets; item_paint.py then gives it their brushwork and writes the card.
"""
import bpy, bmesh, math, os, random, sys
from mathutils import Euler, Matrix, Vector, noise
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PARTS = []  # (object, matter)
DOWN = Vector((0, 0, -1))  # where things hang to in the picture, as the model sees it
R = random.Random(7)


# ------------------------------------------------------------------ shapes
def keep(bm, matter):
    if not bm.verts.layers.float.get('tone'):  # how high the grain stands; limb and rag know, the rest is even
        t = bm.verts.layers.float.new('tone')
        for v in bm.verts: v[t] = .5
    me = bpy.data.meshes.new(matter); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(matter, me); bpy.context.scene.collection.objects.link(o); PARTS.append((o, matter)); return o


def box(size, at, matter, turn=(0, 0, 0), bevel=.006, taper=1.):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: k = taper if v.co.y < 0 else 1.; v.co = Vector((v.co.x * size[0] * k, v.co.y * size[1], v.co.z * size[2] * k))
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES')
    bmesh.ops.transform(bm, matrix=Matrix.Translation(at) @ Euler([math.radians(a) for a in turn]).to_matrix().to_4x4(), verts=bm.verts); return keep(bm, matter)


def smooth(points, steps=6):
    """Catmull-Rom through the points; each one may carry extra numbers (sizes), eased the same way."""
    p = [Vector(q) if len(q) < 4 else q for q in points]; p = [tuple(q) for q in p]; out = []
    for i in range(len(p) - 1):
        a, b, c, d = p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, len(p) - 1)]
        for s in range(steps):
            t = s / steps; out.append(tuple(.5 * (2*q1 + (q2-q0)*t + (2*q0-5*q1+4*q2-q3)*t*t + (3*q1-q0-3*q2+q3)*t**3) for q0, q1, q2, q3 in zip(a, b, c, d)))
    return out + [p[-1]]


def sweep(points, matter, side, steps=6, ring=None):
    """A bar along (x, y, z, across, along `side`): rectangular, or round with `ring` corners."""
    rows = smooth(points, steps); bm = bmesh.new(); rings = []; side = Vector(side)
    for i, r in enumerate(rows):
        at = Vector(r[:3]); d = (Vector(rows[min(i+1, len(rows)-1)][:3]) - Vector(rows[max(i-1, 0)][:3])).normalized(); n = d.cross(side).normalized(); s = n.cross(d); w, h = r[3] / 2, r[4] / 2
        shape = [(w*math.cos(math.tau*k/ring), h*math.sin(math.tau*k/ring)) for k in range(ring)] if ring else [(-w, -h*.72), (-w*.72, -h), (w*.72, -h), (w, -h*.72), (w, h*.72), (w*.72, h), (-w*.72, h), (-w, h*.72)]
        rings.append([bm.verts.new(at + n*a + s*b) for a, b in shape])
    m = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for k in range(m): bm.faces.new((a[k], a[(k+1) % m], b[(k+1) % m], b[k]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1]); return keep(bm, matter)


def rope(points, r, matter='hemp', turns=60, strands=3):
    rows = [Vector(p) for p in smooth([(*p,) for p in points], 24)]
    for s in range(strands):
        path = []
        for i, p in enumerate(rows):
            d = (rows[min(i+1, len(rows)-1)] - rows[max(i-1, 0)]).normalized(); a = d.orthogonal() if abs(d.z) > .95 else d.cross(Vector((0, 0, 1))).normalized(); b = d.cross(a)
            t = math.tau * (turns * i / len(rows) + s / strands); path.append((*(p + (a*math.cos(t) + b*math.sin(t)) * r * .52), r*1.15, r*1.15))
        sweep(path, matter, (0, 0, 1), 2, 6)


def rivet(at, out, r=.0075, matter='brass'):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=6, radius=r); q = Vector((0, 0, 1)).rotation_difference(Vector(out))
    bmesh.ops.transform(bm, matrix=Matrix.Translation(at) @ q.to_matrix().to_4x4() @ Matrix.Diagonal((1, 1, .62, 1)), verts=bm.verts); keep(bm, matter)


def rod(a, b, r0, r1, matter, n=12):
    sweep([(*a, r0*2, r0*2), (*b, r1*2, r1*2)], matter, (0, 0, 1) if abs((Vector(b)-Vector(a)).normalized().z) < .9 else (1, 0, 0), 1, n)


def frames(rows, side=(1, 0, 0), sides=None):
    """(point, across, side, half across, half side) along a path, turning with it and never flipping."""
    out, s = [], Vector(side)
    for i, q in enumerate(rows):
        d = (Vector(rows[min(i+1, len(rows)-1)][:3]) - Vector(rows[max(i-1, 0)][:3])).normalized(); s = Vector(sides[i]) if sides else s
        s = (s - d * s.dot(d)).normalized(); out.append((Vector(q[:3]), d.cross(s), s, q[3] / 2, q[4] / 2))
    return out


def limb(points, matter, side=(1, 0, 0), steps=8, ring=20, rough=0., grain=(2.2, 6.), sides=None, square=1., bm=None):
    """A round bar along (x, y, z, across, along side) with the grain running down it. With `bm`, one more of the same bundle."""
    rows = smooth(points, steps) if steps > 1 else points; F = frames(rows, side, sides); own = bm is None; bm = bm or bmesh.new()
    t = bm.verts.layers.float.get('tone') or bm.verts.layers.float.new('tone'); rings = []; along = R.random() * 50
    for i, (at, n, s, w, h) in enumerate(F):
        along += (at - F[i-1][0]).length if i else 0; loop = []
        for k in range(ring):
            a = math.tau * k / ring; q = Vector((math.cos(a) * grain[0], math.sin(a) * grain[0], along * grain[1])); f = noise.noise(q) + .5 * noise.noise(q * 2.3) if rough else 0
            c, e = (math.copysign(abs(q) ** square, q) for q in (math.cos(a), math.sin(a))); v = bm.verts.new(at + (n * c * w + s * e * h) * (1 + rough * f)); v[t] = .5 + f * .8; loop.append(v)
        rings.append(loop)
    for a, b in zip(rings, rings[1:]):
        for k in range(ring): bm.faces.new((a[k], a[(k+1) % ring], b[(k+1) % ring], b[k]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    if own: keep(bm, matter)
    return F


def coil(F, a, b, turns, thick, wide, matter, phase=0., rough=0., taper=0., lift=.35):
    """A strip, a cord or a vine wound round a limb, from one fraction of its length to another."""
    rows, sides, n = [], [], int(abs(turns) * 16) + 2
    for i in range(n):
        t = i / (n - 1); u = (a + (b - a) * t) * (len(F) - 1); j = min(int(u), len(F) - 2); e = u - j
        at, x, s, w, h = [p.lerp(q, e) if isinstance(p, Vector) else p + (q - p) * e for p, q in zip(F[j], F[j+1])]
        g = phase + math.tau * turns * t; k = 1 - taper * abs(2 * t - 1) ** 3; out = x * math.cos(g) + s * math.sin(g)
        rows.append((*(at + x * math.cos(g) * (w + lift * thick) + s * math.sin(g) * (h + lift * thick)), wide * k, thick * k)); sides.append(out)
    return limb(rows, matter, steps=1, ring=10, rough=rough, sides=sides)


def strap(F, a, b, wide, matter, thick=.008): return coil(F, a, b, sum((F[i+1][0] - F[i][0]).length for i in range(int(a*(len(F)-1)), int(b*(len(F)-1)))) / wide / .82, thick, wide, matter, rough=.12)


def blob(at, size, matter, rough=.2, grain=3., detail=4):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1); t = bm.verts.layers.float.new('tone'); o = Vector((R.random() * 9, R.random() * 9, 0))
    for v in bm.verts: f = noise.noise(v.co * grain + o) + .5 * noise.noise(v.co * grain * 2.4 + o); v[t] = .5 + f * .8; c = v.co * (1 + rough * f); v.co = Vector(at) + Vector((c.x * size[0], c.y * size[1], c.z * size[2]))
    keep(bm, matter)


def wisps(at, n, length, matter, thick=.008, out=(0, 0, 0), spread=.7, droop=1., near=.02):
    """Reeds, threads, moss: they start every way and end hanging."""
    bm = bmesh.new(); rnd = lambda k: Vector([R.uniform(-k, k) for _ in range(3)])
    for _ in range(n):
        d = Vector(out) + rnd(spread); l = length * R.uniform(.55, 1.1); a = Vector(at) + rnd(near); b = a + d * l * .35; c = b + (d * .3 + DOWN * droop) * l * .4; e = c + (DOWN * droop + rnd(.35)) * l * .35; w = thick * R.uniform(.6, 1.2)
        limb([(*a, w, w), (*b, w, w * .8), (*c, w * .8, w * .6), (*e, w * .2, w * .2)], matter, steps=4, ring=5, bm=bm)
    t = bm.verts.layers.float['tone']
    for v in bm.verts: v[t] = .5 + .7 * noise.noise(v.co * 40)
    keep(bm, matter)


def moss(at, r):
    blob(at, (r, r * 1.1, r * .8), 'moss', .45, 4.); wisps(at, 90, r * 1.7, 'moss', .0055, spread=1., droop=.35, near=r * .7); wisps(at, 9, r * 4.5, 'moss', .005, spread=.35, near=r * .6)


def shelf(at, r, out):
    """A bracket fungus."""
    out = Vector(out).normalized(); a = Vector(at); limb([(*(a - DOWN * r * .32), r * .3, r * .3), (*(a - DOWN * r * .26), r * 1.5, r * 1.3), (*(a - DOWN * r * .05), r * 2.1, r * 1.8), (*(a + DOWN * r * .06), r * 1.9, r * 1.6), (*(a + DOWN * r * .1), r * .5, r * .5)], 'cap', side=out, steps=4, ring=18, rough=.1)


def rag(at, wide, length, matter, along=(0, 1, 0), out=(0, 0, 0), wave=.03):
    """Torn cloth: it leaves along `out` and falls; every thread ends where it likes."""
    bm = bmesh.new(); t = bm.verts.layers.float.new('tone'); cols, rows = 26, 44; o = R.random() * 60; A = Vector(along).normalized(); N = A.cross(DOWN).normalized(); grid = {}
    for i in range(cols + 1):
        u = i / cols; end = .62 + .75 * noise.noise(Vector((u * 5.5, o, 0))) + .25 * noise.noise(Vector((u * 17, o, 3)))
        for j in range(rows + 1):
            v = j / rows
            if v > max(.3, end): break
            fold = math.sin(u * 11 + o + v * 2.2) * (.35 + v) + 1.2 * noise.noise(Vector((u * 3, v * 4, o))); pinch = 1 - .45 * math.sin(math.pi * min(1, v * 1.4)) * .5
            c = Vector(at) + A * ((u - .5) * wide * pinch + .10 * length * noise.noise(Vector((o, v * 2.4, 1)))) + Vector(out) * length * (1 - (1 - v) ** 2) * .5 + DOWN * length * v + N * fold * wave
            q = grid[i, j] = bm.verts.new(c); q[t] = .5 + fold * .42
    for i, j in list(grid):
        if all(k in grid for k in ((i+1, j), (i+1, j+1), (i, j+1))): bm.faces.new([grid[k] for k in ((i, j), (i+1, j), (i+1, j+1), (i, j+1))])
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); keep(bm, matter)


def fog(at, wide, tall):
    """A bank of mist facing us, thinning out to nothing: `tone` is how much of it there is."""
    bm = bmesh.new(); t = bm.verts.layers.float.new('tone'); n = 48; o = R.random() * 40; grid = []; A = DOWN.cross(Vector((1, 0, 0))).normalized()
    for i in range(n + 1):
        for j in range(n + 1):
            u, v = i / n, j / n; q = bm.verts.new(Vector(at) + A * (u - .5) * wide + DOWN * (v - .5) * tall); w = noise.noise(Vector((u * 2, v * 2, o + 5))); f = noise.noise(Vector((u * 1.7 + w * .8, v * 3.4 + w * 1.6, o))) + .35 * noise.noise(Vector((u * 5 + w * 2, v * 8 + w * 2, o))); q[t] = (math.sin(math.pi * u) * math.sin(math.pi * v)) ** 1.3 * max(0, .62 + 1.1 * f); grid.append(q)
    for i in range(n):
        for j in range(n): bm.faces.new((grid[i*(n+1)+j], grid[(i+1)*(n+1)+j], grid[(i+1)*(n+1)+j+1], grid[i*(n+1)+j+1]))
    keep(bm, 'mist')


def link(at, along, flat, long, wide, r, matter):
    """One closed ring, stretched along."""
    bm = bmesh.new(); L, N = Vector(along).normalized(), Vector(flat); N = (N - L * N.dot(L)).normalized(); W = N.cross(L); rings = []; n = 28
    for i in range(n):
        a = math.tau * i / n; c = Vector(at) + L * math.cos(a) * long / 2 + W * math.sin(a) * wide / 2; o = (L * math.cos(a) * wide + W * math.sin(a) * long).normalized()
        rings.append([bm.verts.new(c + (o * math.cos(b) + N * math.sin(b)) * r) for b in (math.tau * k / 10 for k in range(10))])
    for i in range(n):
        for k in range(10): bm.faces.new((rings[i][k], rings[i][(k+1) % 10], rings[(i+1) % n][(k+1) % 10], rings[(i+1) % n][k]))
    keep(bm, matter)


def chain(points, long, r, matter):
    rows = [Vector(q) for q in smooth([(*p, 0.) for p in points], 40) for q in [q[:3]]]; step = long * .70; run = 0.; k = 0
    for a, b in zip(rows, rows[1:]):
        run += (b - a).length
        if run >= step: d = (b - a).normalized(); s = Vector((1, 0, 0)); link(b, d, s if k % 2 else d.cross(s), long, long * .62, r, matter); run = 0.; k += 1


def arrow(tail, tip, r=.009, head='iron', vane='hide', wood='ash'):
    a, b = Vector(tail), Vector(tip); d = (b - a).normalized(); limb([(*a, r*2, r*2), (*b, r*2, r*2)], wood, steps=6, ring=10); o = d.orthogonal().normalized(); p = d.cross(o)
    if head: rod(b - d*.01, b + d*.02, r*1.4, r*2.6, head, 4); rod(b + d*.02, b + d*.11, r*2.6, .001, head, 4)
    for g in (.4, 2.5, 4.6):
        v = o * math.cos(g) + p * math.sin(g); sweep([(*(a + d*.015 + v*r*2.4), .004, r*3.6), (*(a + d*.07 + v*r*2.6), .004, r*4), (*(a + d*.15 + v*r*1.6), .004, r*1.2)], vane, v, 3)


def turned(profile, matter, at=(0, 0, 0), n=56, facets=None):
    """Turned on a lathe, from (radius, height) bottom to top; closed at both ends. With `facets`, a prism of that many sides."""
    bm = bmesh.new(); n = facets or n; rings = [[bm.verts.new(Vector(at) + Vector((r * math.cos(math.tau * k / n), r * math.sin(math.tau * k / n), z))) for k in range(n)] for r, z in (profile if facets else [q[:2] for q in smooth([(*q, 0.) for q in profile], 4)])]
    for a, b in zip(rings, rings[1:]):
        for k in range(n): bm.faces.new((a[k], a[(k+1) % n], b[(k+1) % n], b[k]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1]); return keep(bm, matter)


def spot(right, near, up): return Vector((-.5 * right - .866 * near, -.866 * right + .5 * near, up))  # for what stands on the ground: right and near as the camera sees them


def arch(half, matter, shift=0., **how):
    """Both limbs of a bow from the upper one: (y, z, across, along x) from the grip to the tip. `shift` moves it towards the string."""
    up = [(0, y, z, w, h) for y, z, w, h in half]; path = [(x, y, -z, w, h) for x, y, z, w, h in reversed(up[1:])] + up
    if shift: rows = smooth(path, 8); path = [(*(at - n * shift), w * 2, h * 2) for at, n, s, w, h in frames(rows)]; how['steps'] = 1
    return limb(path, matter, **how)


def string(a, b, r=.006, matter='hemp'): rope([a, [(p + q) / 2 for p, q in zip(a, b)], b], r, matter, turns=90)


# ------------------------------------------------------------------ models
def siege_arbalest():
    """Black iron throughout, brass where a hand or a strain goes. Cocked, a quarrel in the groove, the crank hook on the string."""
    box((.104, .66, .112), (0, .0, 0), 'iron', bevel=.013, taper=.92)                                    # tiller
    for x in (-1, 1):
        box((.016, .25, .084), (x*.056, .085, .002), 'iron', bevel=.005)                                  # cheek plates
        for y in (.0, .165): rivet((x*.066, y, .024), (x, 0, 0), .0105); rivet((x*.066, y, -.022), (x, 0, 0), .0105)
        box((.024, .44, .028), (x*.032, -.12, .066), 'iron', bevel=.006)                                  # rails of the groove
    for y, w in ((-.115, .056), (.295, .064)):                                                            # bands
        box((.128, w, .134), (0, y, .003), 'brass', bevel=.009)
        for x in (-1, 1):
            for z in (-.04, .042): rivet((x*.065, y, z), (x, 0, 0), .011, 'iron')
        for x in (-.038, .038): rivet((x, y, .071), (0, 0, 1), .011, 'iron')
    # the bow: one bar, swept back by the string, hooked at the tips
    for x in (-1, 1):
        sweep([(x*.0, -.30, .004, .058, .112), (x*.10, -.30, .004, .056, .11), (x*.20, -.283, .004, .048, .098), (x*.295, -.235, .004, .040, .084), (x*.37, -.16, .004, .034, .072), (x*.41, -.10, .004, .03, .064), (x*.442, -.082, .004, .026, .056), (x*.47, -.112, .004, .012, .044)], 'iron', (0, 0, 1))
        box((.064, .098, .142), (x*.105, -.302, .004), 'iron', (0, 0, x*3), .011)                         # clamp blocks
        for z in (-.044, .052): rivet((x*.105, -.25, z), (0, 1, 0), .012, 'brass')
        rivet((x*.105, -.302, .077), (0, 0, 1), .014, 'brass')
        box((.044, .060, .084), (x*.393, -.128, .004), 'brass', (0, 0, x*-55), .008)                      # tip collars
    box((.084, .13, .166), (0, -.30, .008), 'brass', bevel=.015); rivet((0, -.30, .093), (0, 0, 1), .018, 'iron')  # saddle
    for x in (-1, 1): rivet((x*.024, -.234, .05), (0, 1, 0), .011, 'iron')
    sweep([(-.042, -.35, -.012, .028, .034), (-.076, -.41, -.018, .028, .034), (-.062, -.475, -.022, .028, .036), (0, -.50, -.024, .03, .038), (.062, -.475, -.022, .028, .036), (.076, -.41, -.018, .028, .034), (.042, -.35, -.012, .028, .034)], 'iron', (0, 0, 1))  # stirrup
    # lock: arch, nut, trigger, crank hook
    sweep([(-.068, .10, -.02, .036, .062), (-.07, .10, .06, .032, .062), (-.05, .10, .118, .032, .062), (0, .10, .134, .032, .062), (.05, .10, .118, .032, .062), (.07, .10, .06, .032, .062), (.068, .10, -.02, .036, .062)], 'brass', (0, 1, 0))
    rod((-.03, .05, .074), (.03, .05, .074), .028, .028, 'brass', 16)
    sweep([(0, .13, .084, .032, .046), (0, .19, .112, .032, .046), (0, .26, .112, .032, .046), (0, .325, .082, .032, .044), (0, .365, .026, .031, .042), (0, .408, .008, .031, .042), (0, .440, .040, .03, .042), (0, .436, .09, .02, .036)], 'brass', (1, 0, 0))
    sweep([(0, .12, -.045, .02, .028), (0, .105, -.105, .019, .028), (0, .13, -.155, .018, .028), (0, .175, -.165, .013, .026)], 'brass', (1, 0, 0))
    # grip: an iron strut and a brass post, shod together
    sweep([(0, .165, -.03, .066, .062), (0, .205, -.15, .058, .058), (0, .255, -.285, .062, .06)], 'iron', (1, 0, 0))
    sweep([(0, .305, -.04, .046, .066), (0, .315, -.16, .042, .062), (0, .312, -.285, .048, .064)], 'brass', (1, 0, 0))
    box((.082, .145, .056), (0, .284, -.305), 'iron', (-4, 0, 0), .009)
    for x in (-1, 1): rivet((x*.043, .25, -.305), (x, 0, 0), .012); rivet((x*.043, .318, -.305), (x, 0, 0), .012)
    # quarrel and string
    rod((0, .035, .088), (0, -.40, .088), .0125, .0125, 'ash'); rod((0, -.385, .088), (0, -.41, .088), .017, .027, 'iron', 4); rod((0, -.41, .088), (0, -.51, .088), .027, .005, 'iron', 4)
    for a in (55, 180, -55):
        v = Vector((math.sin(math.radians(a)), 0, math.cos(math.radians(a)))); o = Vector((0, 0, .088)); sweep([(*(o + v*.026 + Vector((0, .03, 0))), .005, .042), (*(o + v*.026 + Vector((0, -.02, 0))), .005, .044), (*(o + v*.017 + Vector((0, -.09, 0))), .005, .014)], 'hide', v, 2)
    for x in (-1, 1): rope([(x*.418, -.086, .008), (x*.215, .0, .042), (x*.024, .046, .078)], .0125, turns=34)


# ------------------------------------------------------------------ wear
def hedge_bow():
    """A branch out of the hedge, twigs left on, tied with whatever there was."""
    F = limb([(0, .19, -.50, .022, .022), (.02, .08, -.41, .040, .038), (-.01, -.005, -.28, .056, .052), (.012, .012, -.13, .062, .058), (0, -.028, .02, .070, .066), (-.012, -.002, .15, .060, .056), (.016, .035, .29, .056, .050), (0, .115, .41, .040, .036), (0, .235, .50, .020, .020)], 'bark', rough=.34, grain=(1.9, 5.))
    coil(F, .10, .93, 3.2, .020, .024, 'bark', rough=.4, taper=.5); coil(F, .30, .88, -2.1, .014, .016, 'bark', phase=1.4, rough=.4, taper=.6)
    for at, size in (((0, .0, -.27), .040), ((0, .03, .28), .038)): blob(at, (size, size, size), 'bark', .4)
    for a, b, c, w in (((0, .0, -.27), (.02, -.10, -.31), (.03, -.17, -.27), .020), ((0, .03, .29), (0, -.05, .37), (.02, -.09, .46), .020), ((0, -.02, .12), (-.02, -.10, .15), (-.03, -.15, .13), .015), ((0, .07, -.40), (.02, .0, -.46), (.02, -.03, -.53), .014)):
        limb([(*a, w * 1.4, w * 1.4), (*b, w, w), (*c, w * .3, w * .3)], 'bark', rough=.25, ring=10); m = [(p + q) / 2 for p, q in zip(b, c)]; limb([(*m, w * .7, w * .7), (m[0], m[1] - .035, m[2] + .045, w * .2, w * .2)], 'bark', ring=8)
        for k in range(3): e = Vector(c) + Vector((R.uniform(-.02, .02), R.uniform(-.03, .01), R.uniform(-.03, .03))); limb([(*c, .004, .004), (*((Vector(c) + e) / 2 + DOWN * .01), .026, .005), (*(e + (e - Vector(c)) * .5 + DOWN * .03), .002, .002)], 'moss', steps=5, ring=8)
    strap([(at, n, s, w * 1.22, h * 1.22) for at, n, s, w, h in F], .43, .61, .024, 'thong', .010); wisps(F[int(.43 * len(F))][0], 4, .16, 'hemp', .007, spread=.4); moss((0, -.035, -.20), .036); moss((0, .02, .345), .030)
    string((0, .185, -.485), (0, .23, .485), .0075)


def heron_bow():
    """Bog oak and reed; the upper tip is the bird, looking down at the water."""
    F = arch([(-.03, 0, .062, .056), (-.03, .14, .056, .050), (.0, .32, .047, .042), (.075, .49, .036, .032), (.15, .60, .026, .024)], 'oak', rough=.26, grain=(2., 3.))
    limb([(0, .115, .54, .046, .044), (0, .165, .62, .040, .038), (0, .175, .70, .032, .030), (0, .125, .755, .030, .028), (0, .085, .80, .050, .042), (0, .045, .815, .076, .058), (0, -.005, .795, .062, .048), (0, -.055, .765, .034, .026), (0, -.135, .712, .023, .018), (0, -.235, .642, .004, .004)], 'verdigris', ring=16)
    for z, y in ((.0, .0), (.022, .0)): limb([(0, .06, .825 - z, .014, .020), (0, .13, .835 - z * 2, .012, .014), (0, .205, .80 - z * 3, .003, .004)], 'verdigris', ring=10)
    for x in (-1, 1): blob((x * .021, .035, .823), (.007, .009, .009), 'gold', 0, detail=2)
    limb([(0, .115, -.54, .046, .044), (0, .165, -.62, .036, .034), (0, .175, -.69, .026, .024), (0, .13, -.735, .018, .018), (0, .085, -.715, .005, .005)], 'verdigris', ring=16)
    for a, b in ((.21, .235), (.765, .79)): coil(F, a, b, 1.02, .014, .034, 'verdigris')
    for a, b in ((.40, .60),): strap(F, a, b, .026, 'thong', .010)
    for f, n in ((.385, 9), (.615, 9), (.27, 5), (.73, 6)): coil(F, f - .018, f + .018, 3.5, .010, .012, 'reed'); wisps(F[int(f * len(F))][0], n, .24, 'reed', .010, spread=.5)
    for k, (y, l) in enumerate(((-.045, .25), (-.03, .30), (-.012, .22))):
        a = Vector((.045, y, -.11)); b = a + DOWN * .05; rod(a, b, .003, .003, 'hemp', 6); c = b + DOWN * l + Vector((0, -.05 + .035 * k, 0)); limb([(*b, .006, .004), (*(b * .8 + c * .2), .034, .006), (*(b * .4 + c * .6), .046, .006), (*c, .004, .003)], 'plume', steps=10, ring=12, rough=.12, grain=(4., 30.)); limb([(*(b + Vector((.004, 0, 0))), .005, .008), (*(c + Vector((.004, 0, 0))), .002, .003)], 'bone', steps=6, ring=6)
    string((0, .155, -.675), (0, .165, .66), .0062)


def laminated_bow():
    """Horn, yew and sinew, one over the other, tied down; bone at the ears."""
    half = [(.035, 0, .024, .066), (.010, .09, .024, .068), (-.045, .20, .023, .066), (-.020, .33, .022, .060), (.065, .44, .020, .050), (.135, .51, .016, .042)]
    F = arch(half, 'yew', rough=.10, grain=(1.2, 3.)); arch(half, 'horn', .025, rough=.12, grain=(1.5, 2.)); arch(half, 'bone', -.023, rough=.16, grain=(3., 2.))
    for z in (-1, 1): limb([(0, .095, z * .465, .040, .040), (0, .165, z * .535, .052, .044), (0, .195, z * .61, .042, .034), (0, .165, z * .685, .028, .024), (0, .095, z * .735, .006, .008)], 'horn', rough=.14); limb([(0, .17, z * .575, .012, .012), (0, .225, z * .600, .015, .014), (0, .25, z * .575, .004, .004)], 'bone', ring=10)
    fat = [(at, n, s, w * 3.3, h * 1.04) for at, n, s, w, h in F]
    strap(fat, .425, .575, .026, 'thong', .010)
    for f in (.08, .19, .31, .41, .59, .69, .81, .92): coil(fat, f - .016, f + .016, 4.5, .010, .012, 'sinew')
    for f, n in ((.41, 6), (.59, 5), (.19, 4), (.81, 4)): wisps(fat[int(f * len(fat))][0] + Vector((.03, 0, 0)), n, .20, 'sinew', .007, spread=.35)
    string((0, .215, -.60), (0, .215, .60), .0065)
    # beads of bone on a thread, one for each day it took
    a = fat[int(.41 * len(fat))][0] + Vector((.045, -.02, 0))
    for k in range(4): blob(a + DOWN * (.055 + .034 * k), (.014, .014, .015), 'bone', .15, detail=3)
    rod(a, a + DOWN * .17, .003, .003, 'sinew', 6)


def whistling_bow():
    """Two ribs and a knuckle; the arrow carries a hollow bone behind the point."""
    F = arch([(-.02, 0, .062, .056), (-.03, .10, .046, .046), (-.02, .24, .052, .042), (.04, .40, .046, .036), (.13, .53, .034, .028), (.215, .60, .016, .016)], 'bone', rough=.22, grain=(1.6, 5.))
    for z in (-1, 1):
        blob((0, -.03, z * .115), (.042, .044, .036), 'bone', .28); blob((0, -.055, z * .135), (.026, .028, .026), 'bone', .25)
        for q, l in ((.27, .075), (.36, .06)): limb([(0, -.03 + (q - .27) * .5, z * q, .026, .024), (0, -.03 - l * .7 + (q - .27) * .5, z * (q + l * .45), .016, .016), (0, -.03 - l + (q - .27) * .5, z * (q + l), .003, .003)], 'bone', ring=10, rough=.12)
        limb([(0, .155, z * .545, .034, .032), (0, .225, z * .605, .028, .026), (0, .24, z * .665, .017, .016), (0, .20, z * .71, .003, .003)], 'horn', rough=.12)
    strap(F, .415, .585, .024, 'thong', .010)
    for f, n in ((.395, 7), (.605, 7), (.14, 4), (.86, 4)): coil(F, f - .02, f + .02, 4.5, .011, .013, 'sinew'); wisps(F[int(f * len(F))][0], n, .21, 'sinew', .0075, spread=.4)
    string((0, .20, -.585), (0, .20, .585), .0065)
    arrow((.045, .27, -.05), (.045, -.50, .05), .0105, 'steel', 'hide', 'yew'); a, b = Vector((.045, -.30, .024)), Vector((.045, -.46, .045)); limb([(*a, .026, .026), (*(a * .75 + b * .25), .070, .068), (*(a * .35 + b * .65), .074, .072), (*b, .030, .030)], 'bone', side=(1, 0, 0), rough=.10, ring=24)
    for u, e in ((.35, .02), (.62, -.012)): c = a.lerp(b, u); blob(c + Vector((.033, e * .5, e)), (.008, .013, .010), 'horn', 0, detail=2)
    coil(frames([(*a, .03, .03), (*(a + (a - b) * .25), .024, .024)]), 0, 1, 4, .007, .010, 'sinew')


def antler_bow():
    """The grip grew; the limbs were shed."""
    F = limb([(.01, .055, -.40, .038, .036), (-.01, .0, -.27, .058, .052), (.01, -.035, -.12, .064, .060), (0, -.03, .02, .066, .062), (-.01, -.04, .14, .062, .058), (.01, .0, .28, .056, .050), (0, .055, .40, .038, .036)], 'bark', rough=.34, grain=(1.9, 5.))
    coil(F, .0, 1., 3.4, .024, .028, 'bark', rough=.4, taper=.4); coil(F, .0, 1., 3.4, .016, .018, 'bark', phase=2.4, rough=.4, taper=.4); coil(F, .1, .9, -2.4, .012, .014, 'bark', phase=1., rough=.4, taper=.6)
    for z in (-1, 1):  # beam, then its tines
        beam = [(.055, .37, .056, .050), (.125, .47, .056, .048), (.215, .545, .050, .044), (.30, .565, .040, .036), (.375, .53, .024, .022), (.41, .47, .006, .006)]
        limb([(0, y, z * q, w, h) for y, q, w, h in beam], 'bone', rough=.18, grain=(2.2, 2.))
        for (y, q), (y1, q1), (y2, q2), w in (((.075, .40), (-.035, .455), (-.085, .565), .036), ((.135, .48), (.055, .58), (.06, .70), .036), ((.215, .545), (.165, .65), (.195, .755), .032), ((.30, .56), (.30, .645), (.345, .715), .026)):
            limb([(0, y, z * q, w * 1.1, w), (.015, y1, z * q1, w * .8, w * .75), (.02, y2, z * q2, .004, .004)], 'bone', rough=.14, ring=14)
        blob((0, .058, z * .385), (.040, .042, .034), 'bone', .45, 5.); moss((0, .015, z * .335), .034)
    moss((0, -.045, -.17), .036); moss((0, -.05, .17), .030); strap(F, .44, .57, .026, 'thong', .010)
    for at, r_ in (((.02, -.075, -.225), .034), ((.0, -.080, -.165), .027), ((.02, -.070, .235), .026)): shelf(at, r_, (.2, -1, 0))
    string((0, .345, -.545), (0, .345, .545), .0075)


def widow_longbow():
    """Mourning, worn on a weapon. A wedding ring is tied to the grip."""
    F = arch([(-.03, 0, .056, .052), (-.03, .14, .050, .046), (-.01, .30, .044, .040), (.05, .48, .034, .030)], 'leather', rough=.08); strap(F, .03, .97, .032, 'leather', .009)
    for z in (-1, 1):
        limb([(0, -.045, z * .285, .010, .012), (0, -.028, z * .335, .074, .036), (0, .010, z * .42, .054, .032), (0, .062, z * .52, .046, .028), (0, .13, z * .62, .036, .024), (0, .205, z * .70, .024, .020), (0, .255, z * .73, .012, .014)], 'violet', ring=14)
        limb([(0, -.03, z * .345, .024, .020), (0, -.085, z * .385, .017, .015), (0, -.115, z * .455, .003, .003)], 'violet', ring=10); limb([(0, .012, z * .43, .020, .018), (0, -.032, z * .485, .013, .012), (0, -.042, z * .55, .003, .003)], 'violet', ring=10)
    for f in (.415, .585): coil(F, f - .012, f + .012, 1.02, .016, .030, 'violet')
    rag((.025, .005, .17), .17, .46, 'veil', (0, .2, 1), (0, .25, 0)); rag((-.02, .005, -.10), .15, .34, 'veil', (0, .2, 1), (0, .25, 0)); rag((.0, .215, .69), .08, .34, 'veil', (0, 1, .4), (0, .05, 0), .02)
    a = Vector((.05, .02, .02)); rod(a, a + DOWN * .13, .003, .003, 'hemp', 6); link(a + DOWN * .155, DOWN, (1, .5, 0), .056, .056, .009, 'gold')
    string((0, .235, -.715), (0, .235, .715), .0055, 'grey')


def storm_recurve():
    """Worn gold leaf; the string is already lit."""
    F = arch([(-.02, 0, .056, .052), (-.02, .13, .050, .046), (-.01, .22, .046, .042)], 'yew', rough=.12, grain=(1.4, 3.)); strap(F, .20, .80, .028, 'thong', .010)
    for z in (-1, 1):
        limb([(0, -.02, z * .17, .040, .040), (0, -.045, z * .215, .080, .056), (0, -.030, z * .28, .062, .046), (0, .015, z * .38, .092, .042), (0, .095, z * .49, .074, .036), (0, .185, z * .56, .050, .030), (0, .27, z * .585, .036, .026), (0, .335, z * .60, .030, .024), (0, .365, z * .645, .026, .022), (0, .335, z * .68, .018, .018), (0, .300, z * .665, .006, .008)], 'gold', ring=16)
        limb([(0, -.045, z * .225, .030, .026), (0, -.105, z * .265, .024, .020), (0, -.125, z * .345, .004, .004)], 'gold', ring=10); limb([(0, .0, z * .385, .030, .022), (0, -.040, z * .455, .022, .016), (0, -.030, z * .54, .004, .004)], 'gold', ring=10); limb([(0, .055, z * .395, .020, .018), (0, .085, z * .345, .015, .014), (0, .075, z * .285, .003, .003)], 'gold', ring=10)
    for f in (.24, .76): coil(F, f - .02, f + .02, 1.02, .018, .034, 'gold')
    rag((.02, .005, .15), .13, .40, 'linen', (0, .2, 1), (0, .25, 0)); rag((-.02, .005, -.09), .12, .30, 'linen', (0, .2, 1), (0, .25, 0))
    limb([(0, .335, -.60, .009, .009), (0, .335, .60, .009, .009)], 'glow', steps=6, ring=8)
    for g in range(4):  # it hums: small forks off the string
        z, u = -.42 + .26 * g + R.uniform(-.03, .03), R.choice((-1, 1)); q = [Vector((0, .335, z))]
        for k in range(5): q.append(q[-1] + Vector((R.uniform(-.01, .01), u * R.uniform(-.004, .032), .028 + R.uniform(-.012, .012))))
        limb([(*v, .0055 - .0008 * k, .0055 - .0008 * k) for k, v in enumerate(q)], 'glow', steps=1, ring=6)


def mist_bow():
    """Drowned bronze and reed. What hangs from it is not quite cloth."""
    F = arch([(-.02, 0, .058, .054), (-.03, .14, .052, .048), (-.01, .26, .046, .042)], 'oak', rough=.3, grain=(2., 4.)); strap(F, .33, .67, .028, 'leather', .010)
    for z in (-1, 1):
        limb([(0, -.030, z * .20, .036, .036), (0, -.040, z * .26, .076, .050), (0, .0, z * .35, .058, .042), (0, .055, z * .45, .072, .036), (0, .145, z * .55, .052, .032), (0, .235, z * .605, .036, .028), (0, .30, z * .655, .030, .024), (0, .305, z * .72, .026, .022), (0, .255, z * .745, .020, .018), (0, .225, z * .705, .006, .008)], 'verdigris', ring=16)
        for a, b, c, w in (((-.045, .27), (-.115, .32), (-.125, .42), .030), ((.02, .42), (-.030, .50), (-.015, .60), .028), ((.13, .54), (.090, .62), (.125, .70), .022)): limb([(0, a[0], z * a[1], w, w * .8), (0, b[0], z * b[1], w * .7, w * .6), (0, c[0], z * c[1], .003, .003)], 'verdigris', ring=10)
    for f, n in ((.20, 10), (.80, 12), (.34, 7), (.66, 7)): coil(F, f - .03, f + .03, 4, .011, .014, 'reed'); wisps(F[int(f * len(F))][0], n, .28, 'reed', .010, spread=.6)
    rag((.02, .005, .15), .15, .42, 'grey', (0, .2, 1), (0, .25, 0)); rag((-.02, .005, -.10), .13, .30, 'grey', (0, .2, 1), (0, .25, 0)); rag((0, .24, .62), .10, .30, 'grey', (0, 1, .4), (0, -.05, 0), .02)
    for x, y, z, w, t in ((-.12, .10, .10, 1.1, .50), (.10, .06, -.42, 1.0, .36), (-.12, .28, .50, .8, .34), (.10, .22, -.12, .9, .30)): fog((x, y, z), w, t)
    string((0, .275, -.645), (0, .275, .645), .0055, 'grey')


def prod(y, z, span, w, h, matter, back=.16, hook=.03):
    """The bow of a crossbow, bent back by its string; gives where the string is tied, at the right."""
    for x in (-1, 1): sweep([(0, y, z, w, h), (x*span*.30, y + back*.04, z, w*.96, h*.96), (x*span*.62, y + back*.32, z, w*.8, h*.8), (x*span*.87, y + back*.78, z, w*.64, h*.64), (x*span, y + back, z, w*.5, h*.52), (x*(span + hook), y + back - hook*.8, z, w*.2, h*.34)], matter, (0, 0, 1))
    return Vector((span * .985, y + back + w * .3, z))


def drawn(tip, nut, r, matter='hemp'):
    for x in (-1, 1): rope([(x*tip.x, tip.y, tip.z), (x*(tip.x + nut[0]) / 2, (tip.y + nut[1]) / 2, (tip.z + nut[2]) / 2), (x*nut[0], nut[1], nut[2])], r, matter, turns=26)


def gate_crossbow():
    """The gatekeeper's: old oak, a plain iron bow, brass only where it wears. One long lever does it all."""
    limb([(0, .56, -.105, .165, .072), (0, .47, -.075, .150, .076), (0, .34, -.022, .100, .078), (0, .20, .0, .096, .084), (0, .0, .0, .096, .088), (0, -.20, .0, .092, .086), (0, -.34, .0, .080, .080)], 'oak', rough=.10, grain=(1.4, 2.4), square=.45, ring=28)
    box((.090, .030, .185), (0, .565, -.108), 'iron', (-18, 0, 0), .008)
    for y, w in ((-.255, .070), (-.02, .034), (.245, .034)):
        box((.108, w, .112), (0, y, .0), 'brass' if y < .2 else 'iron', bevel=.007)
        for x in (-1, 1): rivet((x*.055, y, .026), (x, 0, 0), .009, 'iron'); rivet((x*.055, y, -.026), (x, 0, 0), .009, 'iron')
    for x in (-1, 1): box((.016, .30, .020), (x*.026, -.13, .054), 'iron', bevel=.004); box((.014, .16, .050), (x*.046, .10, .012), 'iron', bevel=.005); rivet((x*.054, .055, .012), (x, 0, 0), .010); rivet((x*.054, .145, .012), (x, 0, 0), .010)
    tip = prod(-.335, .012, .40, .044, .080, 'iron', .20); drawn(tip, (.020, .055, .066), .0115)
    for x in (-1, 1):
        box((.030, .10, .100), (x*.062, -.325, .010), 'iron', (0, 0, x*6), .007); rivet((x*.062, -.272, .040), (0, 1, 0), .010); rivet((x*.062, -.272, -.018), (0, 1, 0), .010)
    sweep([(-.034, -.35, -.010, .022, .028), (-.066, -.42, -.014, .022, .028), (-.050, -.50, -.018, .022, .030), (0, -.525, -.020, .024, .032), (.050, -.50, -.018, .022, .030), (.066, -.42, -.014, .022, .028), (.034, -.35, -.010, .022, .028)], 'iron', (0, 0, 1))
    rod((-.028, .06, .058), (.028, .06, .058), .026, .026, 'brass', 16); sweep([(0, .10, -.040, .020, .024), (0, .14, -.095, .020, .024), (0, .27, -.125, .018, .024), (0, .42, -.175, .018, .026), (0, .50, -.225, .014, .030)], 'iron', (1, 0, 0))
    arrow((0, .045, .078), (0, -.46, .078), .012); F = frames([(0, .30, -.012, .124, .102), (0, .36, -.030, .134, .100), (0, .42, -.055, .158, .098)]); strap(F, .0, 1., .026, 'thong', .009)


def sleeve_crossbow():
    """Two buckles hold it under the forearm. The other hand waves."""
    limb([(0, .30, -.004, .050, .050), (0, .22, .0, .082, .066), (0, .05, .0, .078, .064), (0, -.16, .0, .070, .060), (0, -.33, .0, .058, .060)], 'violet', square=.5, ring=24)
    for x in (-1, 1): box((.014, .36, .020), (x*.022, -.12, .042), 'violet', bevel=.004); limb([(x*.030, .22, .020, .020, .012), (x*.040, .10, .030, .030, .012), (x*.040, -.02, .010, .034, .012), (x*.036, -.16, .020, .022, .012), (x*.030, -.26, .004, .004, .008)], 'gold', side=(1, 0, 0), ring=10)
    tip = prod(-.32, .006, .36, .036, .062, 'violet', .17, .055); drawn(tip, (.014, .085, .048), .0085, 'grey')
    for x in (-1, 1): limb([(x*.13, -.325, .0, .026, .022), (x*.17, -.385, .004, .018, .016), (x*.235, -.41, .010, .003, .003)], 'violet', ring=10)
    limb([(0, -.33, .0, .050, .050), (0, -.40, .0, .062, .056), (0, -.45, -.010, .030, .030), (0, -.485, -.035, .006, .008)], 'violet', ring=14); rod((-.020, .09, .044), (.020, .09, .044), .020, .020, 'gold', 16)
    arrow((0, .070, .060), (0, -.42, .060), .0095, 'steel', 'veil', 'leather')
    limb([(0, .165, -.030, .056, .046), (0, .195, -.110, .056, .048), (0, .245, -.205, .064, .050), (0, .275, -.250, .070, .054)], 'leather'); F = frames(smooth([(0, .175, -.050, .058, .048), (0, .200, -.120, .058, .050), (0, .245, -.205, .066, .052)])); strap(F, 0, 1, .026, 'leather', .010); blob((0, .285, -.268), (.040, .044, .032), 'violet', 0, detail=3)
    sweep([(0, .125, -.030, .012, .018), (0, .115, -.080, .012, .018), (0, .135, -.120, .010, .016)], 'gold', (1, 0, 0))
    for y in (-.08, -.235):  # the straps, empty and still round
        limb([(0 + .092 * math.sin(a), y, -.100 - .092 * math.cos(a), .012, .040) for a in (math.tau * k / 14 for k in range(15))], 'leather', side=(0, 1, 0), steps=2, ring=10, rough=.08); box((.050, .054, .016), (.0, y, -.196), 'gold', bevel=.004); box((.028, .032, .022), (.0, y, -.196), 'leather', bevel=.003)
    rag((.0, -.10, -.195), .07, .24, 'veil', (0, 1, 0), (.1, .1, 0), .018); rag((.0, .265, -.265), .05, .20, 'veil', (0, 1, 0), (.1, .1, 0), .014)


def double_handbow():
    """Two bows, one above the other, two strings, and a single trigger."""
    box((.082, .52, .150), (0, -.045, .0), 'iron', bevel=.012, taper=.94); box((.094, .10, .162), (0, .175, .0), 'brass', bevel=.010)
    for x in (-1, 1):
        box((.012, .24, .070), (x*.045, .0, .0), 'brass', bevel=.005)
        for y in (-.09, .09): rivet((x*.052, y, .0), (x, 0, 0), .012, 'iron')
        for z in (.052, -.052): rivet((x*.049, .175, z), (x, 0, 0), .011, 'iron')
        for z in (.082, -.082): box((.016, .34, .022), (x*.026, -.13, z), 'iron', bevel=.004)
    for z, y, span in ((.066, -.30, .40), (-.066, -.235, .33)):
        up = 1 if z > 0 else -1; tip = prod(y, z, span, .042, .064, 'iron', .17); drawn(tip, (.016, .075 if up > 0 else .05, up * .094), .0095); box((.110, .070, .082), (0, y + .004, z), 'brass', bevel=.009)
        for x in (-1, 1): rivet((x*.040, y - .034, z), (0, -1, 0), .010, 'iron'); box((.030, .040, .066), (x*span*.93, y + .145, z), 'brass', (0, 0, x*-50), .006)
        rod((-.022, .08 if up > 0 else .055, up * .088), (.022, .08 if up > 0 else .055, up * .088), .020, .020, 'brass', 16); arrow((0, .06 if up > 0 else .04, up * .106), (0, y - .115, up * .106), .0105)
    sweep([(0, .10, .115, .020, .028), (0, .16, .165, .020, .028), (0, .235, .155, .022, .030), (0, .30, .100, .018, .034)], 'brass', (1, 0, 0))
    limb([(0, .185, -.055, .088, .062), (0, .215, -.150, .078, .062), (0, .275, -.270, .086, .064), (0, .305, -.335, .096, .066)], 'char', rough=.10, square=.7); F = frames(smooth([(0, .200, -.105, .080, .062), (0, .235, -.190, .080, .063), (0, .275, -.270, .086, .065)])); strap(F, 0, 1, .028, 'thong', .010); box((.078, .112, .034), (0, .312, -.345), 'brass', (24, 0, 0), .009)
    sweep([(0, .125, -.075, .014, .020), (0, .115, -.125, .014, .020), (0, .140, -.165, .010, .018)], 'brass', (1, 0, 0)); sweep([(0, .045, -.075, .012, .022), (0, .040, -.150, .012, .022), (0, .100, -.205, .012, .022), (0, .185, -.195, .012, .022)], 'iron', (1, 0, 0))


def mourner_sickle():
    """The threads are what it has just cut."""
    F = limb([(0, .015, -.50, .062, .056), (0, .0, -.44, .050, .046), (0, -.012, -.28, .056, .050), (0, .005, -.10, .050, .046), (0, .0, .06, .054, .048), (0, .0, .13, .050, .046)], 'char', rough=.24, grain=(2., 4.)); strap(F, .20, .60, .028, 'rust', .010)
    limb([(0, .0, .055, .064, .058), (0, .0, .085, .074, .066), (0, .0, .150, .066, .060), (0, .012, .190, .056, .046)], 'steel', ring=16); coil(F, .02, .09, 2.6, .012, .022, 'steel')
    limb([(0, .008, .150, .050, .034), (0, .055, .235, .078, .030), (0, .090, .350, .108, .027), (0, .060, .480, .122, .025), (0, -.050, .580, .116, .023), (0, -.190, .610, .094, .021), (0, -.320, .560, .066, .018), (0, -.415, .465, .036, .014), (0, -.455, .385, .005, .006)], 'steel', steps=10, ring=24)
    limb([(0, .055, .225, .030, .024), (0, .125, .245, .024, .020), (0, .165, .310, .004, .005)], 'steel', ring=10)
    for q in ([(.006, .046), (-.004, .012), (.008, -.018), (-.002, -.056), (.007, -.088)], [(.008, -.018), (.018, -.036)]): limb([(.0245, y, z, .011 - .0015 * k, .012) for k, (y, z) in enumerate(q)], 'ember', steps=3, ring=8, rough=.35)
    for y, z, n, l in ((-.10, .545, 5, .30), (-.215, .560, 5, .36), (-.31, .515, 4, .28), (.02, .475, 3, .22)): wisps((.012, y, z), n, l, 'sinew', .0065, spread=.25, droop=1.2, near=.028)
    rag((-.02, .012, -.10), .11, .36, 'rust', (0, .2, 1), (0, .28, 0)); wisps((0, .0, -.05), 4, .22, 'sinew', .007, spread=.3)


def shepherd_sling():
    """Braided at home. The stones are from the same field."""
    limb([(0, -.40, -.10, .018, .045), (0, -.420, -.20, .020, .120), (0, -.395, -.33, .022, .200), (0, -.300, -.435, .024, .235), (0, -.180, -.440, .024, .235), (0, -.085, -.345, .022, .200), (0, -.060, -.21, .020, .120), (0, -.080, -.10, .018, .045)], 'thong', ring=18, rough=.10, grain=(1.5, 9.))
    blob((0, -.240, -.265), (.135, .142, .128), 'stone', .16, 1.5, 5)
    rope([(0, -.400, -.11), (.0, -.375, .10), (.0, -.245, .33), (.0, -.045, .455), (.01, .110, .470)], .0175, 'hemp', turns=22); rope([(0, -.080, -.11), (.02, -.070, .08), (.02, -.010, .27), (.02, .060, .41), (.02, .125, .470)], .0175, 'hemp', turns=16)
    rope([(.01, .115, .470), (.0, .270, .440), (-.01, .385, .300), (.0, .420, .110), (.0, .395, -.040)], .0175, 'hemp', turns=20); rope([(.02, .125, .465), (.045, .235, .355), (.05, .275, .200), (.045, .255, .060)], .0165, 'hemp', turns=14)
    F = frames(smooth([(.01, .045, .470, .055, .060), (.01, .110, .478, .060, .066), (.01, .180, .468, .055, .060)])); strap(F, 0, 1, .024, 'thong', .012); link((.0, .385, -.115), DOWN, (1, .2, 0), .150, .105, .014, 'thong')
    for at in ((0, -.400, -.105), (0, -.080, -.105), (.0, .395, -.030)): F = frames([(at[0], at[1], at[2] - .025, .036, .036), (at[0], at[1], at[2] + .03, .036, .036)]); coil(F, 0, 1, 4, .010, .013, 'sinew')
    wisps((.045, .255, .065), 26, .16, 'hemp', .008, spread=.45); wisps((.03, .11, .455), 6, .22, 'sinew', .009, spread=.5); moss((.02, .165, .470), .026)
    for y, z, k in ((.120, -.395, .068), (.255, -.430, .052), (.215, -.345, .043)): blob((.02, y, z), (k, k * 1.15, k * .82), 'stone', .16, 1.6)


def fowler_net():
    """Half of it, spread as it falls: the near side only, or the meshes would drown each other."""
    rows, cols, bm = 9, 14, bmesh.new(); node = {}
    for i in range(rows + 1):
        for j in range(cols + 1 - i % 2):
            v = i / rows; a = math.radians(-98 + 196 * (j + .5 * (i % 2)) / cols); q = .045 + .52 * v ** 1.1; q *= 1 + .13 * v * math.sin(a * 6 + .6) + .05 * noise.noise(Vector((a, v * 3, 2)))
            node[i, j] = Vector((q * math.cos(a) * .8, q * math.sin(a), .43 - .80 * v ** .92 + .045 * v * math.sin(a * 6 + 2.2)))
    for (i, j), a in node.items():
        for k in ((i + 1, j - 1 + (i % 2)), (i + 1, j + (i % 2))):
            if k in node: b = node[k]; m = (a + b) / 2 + DOWN * .006; limb([(*a, .012, .012), (*m, .010, .010), (*b, .012, .012)], 'hemp', steps=3, ring=6, bm=bm)
    keep(bm, 'hemp')
    for (i, j), a in node.items():
        if 0 < i < rows: blob(a, (.0105, .0105, .0105), 'hemp', .2, detail=2)
    rim = [node[rows, j] for j in range(cols + 1 - rows % 2)]; rope(rim, .0105, 'thong', turns=60)
    for a in rim: limb([(*(a - DOWN * .012), .016, .016), (*(a + DOWN * .014), .046, .046), (*(a + DOWN * .046), .054, .054), (*(a + DOWN * .072), .020, .020)], 'lead', side=(1, .1, 0), steps=5, ring=14, rough=.12)
    link((.0, 0, .435), (0, 1, 0), (0, .15, 1), .125, .110, .016, 'verdigris'); F = frames([(0, 0, .425, .080, .080), (0, 0, .505, .056, .056)]); limb([(0, 0, .40, .084, .084), (0, 0, .47, .066, .066), (0, 0, .53, .050, .050)], 'oak', rough=.2); coil(F, .25, 1, 4, .013, .018, 'reed')
    rope([(0, 0, .52), (0, .03, .60), (0, .12, .655), (0, .235, .625), (0, .285, .52), (0, .245, .41), (.10, .275, .28)], .0135, 'hemp', turns=34)
    wisps((.05, .0, .455), 16, .26, 'reed', .011, spread=.8); wisps(node[5, 3] + Vector((.01, 0, 0)), 5, .18, 'reed', .010, spread=.5); wisps(node[6, 9] + Vector((.01, 0, 0)), 5, .18, 'reed', .010, spread=.5)


def chain_harpoon():
    """Drowned bronze on bog oak; the chain comes back with whatever it bit."""
    F = limb([(0, .012, -.66, .052, .050), (0, -.006, -.45, .056, .052), (0, .008, -.20, .058, .054), (0, -.004, .06, .056, .052), (0, .0, .30, .054, .050)], 'oak', rough=.30, grain=(2., 3.4))
    limb([(0, 0, .245, .064, .060), (0, 0, .275, .082, .074), (0, 0, .33, .070, .064), (0, 0, .42, .056, .050), (0, 0, .52, .078, .040), (0, 0, .60, .098, .034), (0, 0, .70, .066, .028), (0, 0, .82, .005, .006)], 'verdigris', ring=20)
    for y in (-1, 1):
        limb([(0, y*.025, .64, .044, .030), (0, y*.095, .565, .040, .026), (0, y*.150, .470, .028, .020), (0, y*.165, .375, .004, .005)], 'verdigris', ring=12); limb([(0, y*.015, .455, .034, .028), (0, y*.072, .400, .028, .022), (0, y*.098, .320, .004, .005)], 'verdigris', ring=12)
    for f in (.03, .33, .64): coil(F, f, f + .025, 1.02, .016, .036, 'verdigris')
    limb([(0, .012, -.70, .030, .030), (0, .012, -.685, .070, .066), (0, .012, -.65, .066, .062), (0, .010, -.60, .060, .056)], 'verdigris', ring=16)
    for f, n in ((.42, 8), (.72, 9), (.14, 6)): coil(F, f - .03, f + .03, 5, .011, .014, 'reed'); wisps(F[int(f * len(F))][0] + Vector((.02, 0, 0)), n, .22, 'reed', .010, spread=.45)
    strap(F, .47, .62, .028, 'thong', .010); link((.0, .055, .300), (0, 1, .2), (1, 0, 0), .075, .060, .011, 'verdigris'); link((.0, .055, -.560), (0, 1, -.2), (1, 0, 0), .075, .060, .011, 'verdigris')
    chain([(0, .080, .30), (.01, .200, .17), (.02, .275, -.02), (.02, .280, -.22), (.01, .200, -.42), (0, .080, -.555)], .082, .0115, 'verdigris')


def ash_musket():
    """Something in the stock never went out. We see its left side; the muzzle points right."""
    limb([(0, .655, -.200, .150, .070), (0, .600, -.180, .185, .076), (0, .480, -.130, .160, .076), (0, .360, -.070, .105, .068), (0, .270, -.032, .088, .066), (0, .150, -.012, .104, .074), (0, -.050, .0, .096, .070), (0, -.300, .008, .082, .062), (0, -.470, .012, .066, .056)], 'char', rough=.20, grain=(1.9, 2.6), square=.7, ring=28)
    limb([(0, .190, .050, .074, .070), (0, .165, .050, .078, .074), (0, .0, .054, .068, .066), (0, -.400, .058, .058, .056), (0, -.700, .060, .054, .052), (0, -.735, .060, .070, .068), (0, -.775, .060, .074, .072), (0, -.785, .060, .050, .050)], 'iron', ring=18); limb([(0, -.7855, .060, .046, .046), (0, -.790, .060, .040, .040)], 'ember', steps=1, ring=14)
    for y, w in ((-.115, .030), (-.290, .026), (-.450, .034)): limb([(0, y + w, .030, .128, .086), (0, y + w*.5, .030, .136, .092), (0, y - w*.5, .030, .136, .092), (0, y - w, .030, .128, .086)], 'steel', steps=3, square=.8)
    rod((0, -.12, -.050), (0, -.575, -.022), .0085, .0085, 'ash')
    x = -.040; box((.016, .230, .066), (x, .150, .020), 'steel', bevel=.006)
    for y in (.065, .240): rivet((x - .008, y, .014), (-1, 0, 0), .010, 'brass')
    sweep([(x - .012, .205, .030, .034, .020), (x - .014, .225, .085, .028, .018), (x - .014, .205, .130, .026, .018), (x - .014, .155, .150, .030, .020), (x - .014, .120, .128, .026, .018)], 'steel', (1, 0, 0)); sweep([(x - .014, .200, .125, .018, .014), (x - .014, .250, .160, .014, .012), (x - .014, .275, .150, .006, .008)], 'steel', (1, 0, 0)); box((.030, .050, .024), (x - .012, .085, .062), 'steel', (-14, 0, 0), .005); blob((x - .018, .090, .078), (.012, .016, .008), 'ember', .5, detail=3); rivet((x - .014, .205, .034), (-1, 0, 0), .016, 'steel')
    sweep([(0, .110, -.058, .012, .024), (0, .120, -.118, .012, .024), (0, .190, -.150, .012, .024), (0, .270, -.120, .012, .024), (0, .300, -.070, .012, .024)], 'steel', (1, 0, 0)); sweep([(0, .200, -.055, .012, .016), (0, .190, -.095, .012, .016), (0, .210, -.125, .008, .014)], 'steel', (1, 0, 0))
    for q in ([(.640, -.235), (.590, -.200), (.565, -.215), (.515, -.160), (.480, -.165), (.440, -.115)], [(.565, -.215), (.555, -.170), (.530, -.130)], [(.515, -.160), (.500, -.195)]): limb([(-.0365, y, z, .016 - .0016 * k, .012) for k, (y, z) in enumerate(q)], 'ember', steps=3, ring=8, rough=.35)
    F = frames(smooth([(0, .345, -.064, .100, .068), (0, .290, -.040, .090, .067), (0, .250, -.026, .090, .068)])); strap(F, 0, 1, .026, 'thong', .010)
    rag((-.02, -.115, -.030), .10, .34, 'grey', (0, 1, 0), (0, .1, 0), .022); rag((-.02, -.300, -.020), .13, .42, 'grey', (0, 1, 0), (0, .1, 0), .024); rag((.0, -.455, -.010), .07, .24, 'grey', (0, 1, 0), (0, .1, 0), .016)


FLAKES = {'iron': 1., 'steel': .5, 'verdigris': .7, 'violet': .45}  # how deep; the other metals only have dents


def veil_powder():
    """Open and on its side: what it carries is already leaving."""
    F = limb([(*spot(.44, -.10, .150), .10, .10), (*spot(.40, -.09, .165), .30, .27), (*spot(.28, -.05, .185), .42, .36), (*spot(.12, .0, .180), .43, .36), (*spot(-.02, .05, .165), .33, .28), (*spot(-.095, .08, .160), .215, .20), (*spot(-.15, .10, .160), .255, .245), (*spot(-.215, .125, .155), .36, .33)], 'leather', side=(0, 0, 1), ring=40, rough=.20, grain=(3.4, 2.))
    coil(F, .665, .745, 3, .018, .022, 'hemp'); rope([spot(-.10, .19, .20), spot(-.10, .27, .10), spot(-.02, .33, .02), spot(.10, .34, .012), spot(.20, .40, .012)], .013, 'hemp', turns=16); rope([spot(-.08, .18, .19), spot(-.02, .26, .07), spot(.06, .27, .012), spot(.15, .24, .012)], .013, 'hemp', turns=14)
    for q in (spot(.20, .40, .012), spot(.15, .24, .012)): wisps(q, 14, .07, 'hemp', .007, spread=.8, droop=.1)
    for k in range(9): a = math.tau * k / 9; c = spot(-.205, .121, .155); u = spot(.35, .9, 0) * math.cos(a) * .175 + Vector((0, 0, 1)) * math.sin(a) * .16; limb([(*(c + u * .82), .05, .035), (*(c + u + spot(-.02, 0, 0)), .075, .034), (*(c + u * 1.16 + spot(-.055, .02, 0)), .05, .016)], 'leather', steps=4, ring=10, rough=.2)
    blob(spot(-.215, .125, .135), (.145, .145, .125), 'powder', .07, 5., 5); blob(spot(-.33, .17, .045), (.19, .17, .085), 'powder', .10, 2.4, 5); blob(spot(-.47, .20, .012), (.25, .20, .045), 'powder', .14, 2., 5); blob(spot(-.30, .33, .008), (.17, .13, .028), 'powder', .16, 2.6, 5)
    for _ in range(150): d = R.random() ** .6; a = R.uniform(-1.9, 1.9); k = R.uniform(.004, .013); blob(spot(-.42 - .34 * d * math.cos(a), .22 + .30 * d * math.sin(a), k * .6), (k, k, k * .7), 'powder', .3, 2., 1)


def cracks(paths, wide=.016):
    """The Hollow's face of a relic: what is broken shows fire inside."""
    for path in paths: limb([(*q, wide * (1 - .8 * abs(2 * i / (len(path) - 1) - 1)), wide * .8) for i, q in enumerate(path)], 'ember', steps=4, ring=8, rough=.35)


def rellegar_lantern(hollow=False):
    """The monks sank it alight. The pond is still on it, and so is the flame."""
    metal, trim = ('iron', 'iron') if hollow else ('verdigris', 'brass'); post = lambda k, r, z: Vector((r * math.cos(math.tau * k / 6), r * math.sin(math.tau * k / 6), z))
    turned([(.0, 0), (.25, 0), (.27, .02), (.27, .05), (.22, .075), (.235, .10), (.235, .125), (0, .125)], metal, facets=6, at=(0, 0, 0)); turned([(0, .58), (.255, .58), (.28, .60), (.27, .63), (.17, .72), (.10, .775), (.105, .80), (.06, .835), (.045, .87), (0, .87)], metal, facets=6)
    for k in range(6):
        a, b = post(k, .222, .12), post(k, .222, .59); rod(a, b, .017, .017, trim, 10); rivet(post(k, .262, .035), post(k, 1, 0), .016, trim); rod(post(k, .222, .345), post(k + 1, .222, .345), .010, .010, trim, 8)
        if hollow and k in (1, 3): continue
        limb([(*post(k, .222, .47), .02, .02), (*((post(k, .222, .55) * .72 + post(k + 1, .222, .55) * .28)), .018, .018), (*((post(k, .222, .565) + post(k + 1, .222, .565)) / 2), .016, .016)], trim, ring=8); limb([(*post(k + 1, .222, .47), .02, .02), (*((post(k + 1, .222, .55) * .72 + post(k, .222, .55) * .28)), .018, .018), (*((post(k, .222, .565) + post(k + 1, .222, .565)) / 2), .016, .016)], trim, ring=8)
    link((0, 0, .935), (0, 0, 1), spot(.35, 1, 0), .16, .15, .014, trim); turned([(0, .125), (.075, .125), (.078, .15), (.062, .26 if hollow else .30), (.03, .27 if hollow else .315), (0, .27 if hollow else .31)], 'bone')
    F = [(0, 0, .30, .02, .02), (0, 0, .335, .085, .085), (.004, 0, .385, .095, .095), (-.004, 0, .45, .055, .055), (.004, 0, .525, .006, .006)]; limb([(x, y, z - .035, w * .55, h * .55) for x, y, z, w, h in F] if hollow else F, 'ember' if hollow else 'flame', ring=16)
    for r, n, z in ((-.17, .20, .63), (.16, .19, .64), (.02, .24, .62)): wisps(spot(r, n, z), 7, .42, 'grey' if hollow else 'reed', .011, spread=.22, droop=1.3, near=.05)
    for r, n, z, k in ((-.21, .12, .115, .035), (.13, .23, .055, .03), (-.10, .10, .735, .034)): (blob(spot(r, n, z), (k, k, k * .7), 'char', .4) if hollow else moss(spot(r, n, z), k))
    if hollow: cracks([[spot(-.16, .19, .62), spot(-.10, .175, .665), spot(-.115, .13, .705), spot(-.05, .11, .755)], [spot(.09, .215, .64), spot(.075, .16, .69), spot(.03, .13, .735)], [spot(-.06, .262, .015), spot(-.03, .245, .06), spot(-.055, .235, .118)], [spot(.12, .24, .02), spot(.15, .20, .075), spot(.135, .20, .12)]])


def farrow_seal(hollow=False):
    """A lead and brass matrix, the furrows of the house on the wax. Broken, nobody is left to answer the letter."""
    metal, wood, wax = ('iron', 'char', 'char') if hollow else ('brass', 'oak', 'wax')
    box((.80, .56, .022), spot(-.02, .10, .011), 'grey' if hollow else 'linen', (0, 0, 72), .004); box((.79, .30, .012), spot(-.06, -.03, .028), 'grey' if hollow else 'linen', (1.5, 0, 74), .004)
    c = spot(-.21, .15, .030); blob(c + Vector((0, 0, .006)), (.165, .160, .034), wax, .16, 2.6, 5); turned([(0, .02), (.112, .02), (.118, .034), (.108, .042), (.100, .034), (0, .034)], wax, at=c)
    for k in (-1, 0, 1): limb([(*(c + spot(k * .05 - .035, -.062, .036)), .014, .012), (*(c + spot(k * .05 + .012, 0, .042)), .022, .016), (*(c + spot(k * .05 - .022, .062, .036)), .014, .012)], 'ember' if hollow else wax, ring=8)
    A = spot(.20, .02, .035); turned([(0, 0), (.135, 0), (.142, .02), (.140, .055), (.115, .075), (.085, .095), (.075, .125), (.082, .145), (0, .145)], metal, at=A)
    for k in range(10): a = math.tau * k / 10; rivet(A + Vector((.141 * math.cos(a), .141 * math.sin(a), .038)), (math.cos(a), math.sin(a), 0), .013, metal)
    top = [(0, .0), (.062, .0), (.055, .05), (.058, .14), (.085, .24), (.092, .30), (.070, .355), (.04, .375), (0, .378)]; ring = [(0, -.012), (.078, -.012), (.084, .004), (.078, .02), (0, .02)]
    if hollow: # snapped above the matrix: the handle leans on what is left
        turned([(0, 0), (.062, 0), (.054, .035), (.048, .06), (.02, .075), (0, .07)], wood, at=A + Vector((0, 0, .14))); blob(A + Vector((0, 0, .205)), (.042, .042, .018), 'ember', .35); before = len(PARTS); turned(top, wood); turned(ring, metal, at=(0, 0, .16)); blob((0, 0, .0), (.050, .050, .016), 'ember', .35)
        M = Matrix.Translation(spot(.36, .33, .085)) @ Matrix.Rotation(math.radians(28), 4, 'Z') @ Matrix.Rotation(math.radians(83), 4, 'Y')
        for o, _ in PARTS[before:]: o.data.transform(M)
        cracks([[A + spot(-.10, .095, .012), A + spot(-.06, .115, .05), A + spot(-.075, .075, .08), A + spot(-.03, .065, .125)], [A + spot(.06, .125, .015), A + spot(.055, .10, .065)]]); wisps(A + Vector((0, 0, .20)), 8, .10, 'char', .010, spread=.5, droop=-.8)
    else:
        turned(top, wood, at=A + Vector((0, 0, .14))); turned(ring, metal, at=A + Vector((0, 0, .155))); turned(ring, metal, at=A + Vector((0, 0, .47)))


def ivenna_chalice(hollow=False):
    """Heavier empty than full. In the Hollow's hands it does not stop filling."""
    metal = 'iron' if hollow else 'gold'; turned([(0, 0), (.215, 0), (.225, .015), (.215, .035), (.15, .06), (.075, .095), (.045, .15), (.040, .20), (.040, .205), (0, .205)], metal); turned([(0, .19), (.045, .19), (.085, .225), (.092, .255), (.085, .285), (.045, .32), (0, .32)], metal)
    turned([(0, .31), (.042, .31), (.050, .345), (.115, .385), (.185, .455), (.222, .55), (.235, .66), (.250, .73), (.256, .742), (.246, .748), (.232, .735), (.216, .655), (.20, .56), (.16, .475), (0, .44)], metal)
    turned([(0, .64), (.186, .64), (.208, .69), (0, .692)] if not hollow else [(0, .64), (.186, .64), (.208, .69), (.224, .738), (0, .758)], 'wine')
    for k in range(8): a = math.tau * k / 8; o = Vector((math.cos(a), math.sin(a), 0)); rivet(o * .234 + Vector((0, 0, .625)), o, .021, 'ember' if hollow and k % 3 == 0 else 'wine' if not hollow else metal); limb([(*(o * .062 + Vector((0, 0, .352))), .022, .012), (*(o * .172 + Vector((0, 0, .435))), .040, .014), (*(o * .226 + Vector((0, 0, .545))), .030, .012), (*(o * .236 + Vector((0, 0, .59))), .004, .006)], metal, side=o, ring=10); rivet(o * .091 + Vector((0, 0, .255)), o, .017, metal)
    for z, r in ((.695, .243), (.565, .226)): limb([(r * math.cos(math.tau * k / 40), r * math.sin(math.tau * k / 40), z, .014, .012) for k in range(41)], metal, side=(0, 0, 1), steps=1, ring=8)
    if hollow:
        for r, n, l in ((-.17, .19, .34), (-.05, .25, .60), (.06, .25, .26), (.17, .19, .50), (.235, .09, .20), (-.24, .07, .18)):
            o = spot(r, n, 0); w = R.uniform(.028, .042); z = .752; body = lambda q: max(.10, .256 - max(0, .60 - q) * .75)
            limb([(*(o * .84 + Vector((0, 0, z))), w * 1.5, .012), (*(o * 1.03 + Vector((0, 0, z - .012))), w * 1.3, .02), *((*(o.normalized() * (body(z - l * t) + .012) + Vector((0, 0, z - l * t))), w * (1 - .45 * t), .022) for t in (.25, .5, .8)), (*(o.normalized() * (body(z - l) + .012) + Vector((0, 0, z - l))), w * .95, .032)], 'wine', side=o, ring=12)
        blob(spot(-.04, .16, .004), (.30, .26, .014), 'wine', .22, 2., 5); cracks([[spot(-.12, .10, .40), spot(-.10, .175, .46), spot(-.13, .185, .53), spot(-.09, .222, .60)], [spot(.12, .15, .47), spot(.09, .20, .54), spot(.125, .20, .60)], [spot(-.02, .213, .02), spot(.01, .14, .066), spot(-.01, .085, .092)]], .013)


def trueshot(hollow=False):
    """One bow and two owners. True: pale yew, gold at the ears, an arrow already laid. Eliza's: the same bow plated like a tail, and the upper ear is the sting."""
    half = [(-.03, 0, .056, .052), (-.035, .14, .050, .046), (-.01, .30, .044, .038), (.055, .46, .034, .030), (.13, .57, .024, .022)]
    F = arch(half, 'leather' if hollow else 'yew', rough=.10, grain=(1.3, 3.)); strap(F, .43, .57, .026, 'thong', .010)
    if hollow:
        for z in (-1, 1):  # plates, each over the next, smaller towards the tip
            for k in range(6):
                q = .10 + .082 * k; at = min(F, key=lambda f: abs(f[0].z - z * q)); n = at[1]; w = .050 - .0045 * k
                limb([(*(at[0] - n * .006 + Vector((0, 0, -z * .034))), w * 1.5, w * 1.5), (*(at[0] - n * .012 + Vector((0, 0, z * .010))), w * 2.05, w * 1.9), (*(at[0] - n * .010 + Vector((0, 0, z * .044))), w * 1.1, w * 1.1)], 'violet', ring=14)
                limb([(*(at[0] - n * w * .9 + Vector((0, 0, z * .004))), .018, .018), (*(at[0] - n * w * 1.75 + Vector((0, 0, z * .030))), .003, .003)], 'violet', ring=8)
        limb([(0, .125, .555, .040, .040), (0, .165, .625, .046, .044), (0, .150, .700, .044, .042), (0, .085, .745, .040, .038)], 'violet', ring=14)  # the last joints, curling over
        limb([(0, .100, .742, .034, .034), (0, .045, .758, .088, .080), (0, -.010, .738, .080, .072), (0, -.055, .690, .036, .032), (0, -.080, .620, .018, .016), (0, -.075, .550, .003, .003)], 'violet', ring=16)
        blob((0, -.077, .528), (.010, .010, .017), 'wine', 0, detail=3); blob((0, -.079, .470), (.007, .007, .012), 'wine', 0, detail=3)
        for x in (-1, 1): limb([(x * .008, .125, -.555, .036, .034), (x * .040, .165, -.620, .046, .040), (x * .052, .150, -.690, .036, .030), (x * .018, .105, -.745, .005, .005)], 'violet', ring=12)  # pincers
        tie, thread = (.0, .172, .60), 'wine'
    else:
        for z in (-1, 1): limb([(0, .110, z * .545, .040, .038), (0, .150, z * .600, .034, .032), (0, .185, z * .665, .026, .024), (0, .175, z * .725, .020, .018), (0, .130, z * .745, .005, .006)], 'gold', ring=16)
        for f in (.21, .36, .64, .79): coil(F, f - .014, f + .014, 1.02, .015, .030, 'gold')
        for z in (-1, 1): limb([(0, -.052, z * .115, .010, .012), (0, -.066, z * .165, .040, .022), (0, -.058, z * .235, .026, .018), (0, -.040, z * .300, .004, .004)], 'gold', ring=12)  # a leaf over each shoulder
        rag((.02, .005, -.10), .10, .30, 'linen', (0, .2, 1), (0, .25, 0)); tie, thread = (.0, .172, .63), 'hemp'
    string((0, tie[1], -tie[2]), (0, tie[1], tie[2]), .0055, thread)
    arrow((.045, .30, -.04), (.045, -.50, .06), .0105, 'violet' if hollow else 'steel', 'veil' if hollow else 'plume', 'leather' if hollow else 'ash')


def weather(o, matter, voxel):
    """Even mesh, then the forge: iron comes off in flakes, brass keeps the dents of the hammer."""
    bpy.context.view_layer.objects.active = o; m = o.modifiers.new('v', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.use_smooth_shade = True
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.modifier_apply(modifier='v'); me = o.data; moved, tone = [], []
    for v in me.vertices:
        p = v.co + Vector((3.1, 1.7, 5.3)); warp = noise.noise_vector(p * 34) * .011
        if matter in FLAKES:
            h = noise.fractal((p + warp * .5) * 17, 1.1, 2.2, 4); layers = sum(min(1, max(0, (h - t) / .05)) for t in (-.02, .30)); tone.append(1 - layers / 2); d = FLAKES[matter] * (-.0026 * layers - .0007 * noise.noise(p * 48))
        else:
            f = noise.voronoi((p + warp * .5) * 34)[0][0]; d = -.0052 * max(0, .55 - f) - .0010 * noise.noise(p * 60)
        moved.extend(v.co + v.normal * d)
    # written at the end: any write makes Blender work out every normal again
    me.vertices.foreach_set('co', moved)
    if tone: (me.attributes.get('tone') or me.attributes.new('tone', 'FLOAT', 'POINT')).data.foreach_set('value', tone)
    me.update()


def dull(dark, mid, light, scale=40, rough=.8): return dict(base=(scale, 6, (.3, dark), (.55, mid), (.8, light)), tone=(.35, 1., 1.6), rough=rough)


# base: scale and detail of the grain, and its colours. On top, in order: tone (low, even, high), dirt in the corners, patches, worn edges.
SKIN = {
    'iron': dict(base=(16, 6, (.3, (.050, .044, .047)), (.55, (.105, .092, .094)), (.8, (.18, .155, .152))), tone=(.75, 1., 1.4), patch=(23, 9, .60, .72, .7, (.19, .075, .032)), wear=(.506, .54, (.66, .56, .48)), rough=(40, .30, .52), metal=.86),
    'steel': dict(base=(14, 7, (.3, (.060, .055, .054)), (.55, (.16, .15, .145)), (.8, (.31, .29, .28))), tone=(.6, 1., 1.3), patch=(17, 9, .56, .70, .75, (.10, .055, .035)), wear=(.506, .55, (.75, .69, .63)), rough=(40, .30, .5), metal=.88),
    'violet': dict(base=(15, 7, (.3, (.030, .022, .038)), (.55, (.082, .060, .100)), (.8, (.17, .125, .20))), tone=(.6, 1., 1.4), dirt=(.45, .498, (.010, .007, .012)), wear=(.506, .55, (.52, .43, .58)), rough=(38, .28, .5), metal=.86),
    'brass': dict(base=(17, 8, (.30, (.085, .046, .022)), (.44, (.25, .14, .064)), (.72, (.50, .29, .14))), dirt=(.45, .498, (.022, .010, .005)), wear=(.508, .56, (.95, .70, .42)), rough=(36, .30, .58), metal=.92),
    'gold': dict(base=(15, 8, (.30, (.13, .075, .028)), (.46, (.38, .235, .085)), (.74, (.66, .45, .19))), dirt=(.45, .498, (.035, .017, .007)), wear=(.506, .55, (1., .82, .52)), rough=(36, .26, .5), metal=.93),
    'verdigris': dict(base=(15, 8, (.30, (.045, .034, .020)), (.48, (.13, .095, .050)), (.75, (.27, .195, .10))), tone=(.7, 1., 1.2), dirt=(.45, .498, (.012, .012, .009)), patch=(11, 9, .44, .60, .92, (.105, .215, .165)), wear=(.507, .56, (.58, .52, .36)), rough=(36, .4, .7), metal=.7),
    'lead': dict(base=(20, 6, (.3, (.045, .046, .050)), (.55, (.11, .113, .12)), (.8, (.22, .225, .235))), rough=(30, .45, .7), metal=.75),
    'hemp': dict(base=(60, 6, (.3, (.16, .085, .035)), (.75, (.46, .29, .15))), rough=.82), 'ash': dict(base=(60, 6, (.3, (.05, .03, .018)), (.75, (.17, .10, .055))), rough=.82), 'hide': dict(base=(60, 6, (.3, (.07, .018, .011)), (.75, (.17, .05, .027))), rough=.82),
    'bark': dull((.030, .016, .009), (.105, .056, .028), (.22, .13, .066)), 'oak': dull((.020, .016, .013), (.060, .045, .034), (.14, .108, .08)), 'char': dull((.018, .016, .015), (.072, .064, .058), (.23, .21, .19)), 'yew': dull((.17, .075, .028), (.34, .18, .072), (.52, .32, .14)),
    'bone': dull((.24, .155, .078), (.47, .355, .21), (.70, .59, .40), 26, .55), 'horn': dull((.020, .016, .014), (.065, .052, .044), (.24, .19, .14), 20, .4), 'leather': dull((.016, .012, .012), (.048, .036, .036), (.115, .09, .085), 50, .6), 'thong': dull((.045, .021, .012), (.13, .062, .032), (.26, .145, .08), 50, .7),
    'sinew': dull((.055, .014, .011), (.15, .038, .029), (.29, .09, .068)), 'reed': dull((.075, .052, .016), (.23, .17, .058), (.43, .34, .14)), 'moss': dull((.022, .030, .005), (.085, .110, .016), (.23, .27, .05)), 'cap': dull((.13, .055, .022), (.33, .16, .066), (.56, .34, .18)), 'stone': dull((.065, .060, .054), (.16, .148, .132), (.31, .29, .26), 18),
    'veil': dull((.026, .013, .029), (.070, .036, .076), (.16, .09, .17)), 'linen': dull((.15, .11, .072), (.34, .27, .18), (.53, .45, .33)), 'rust': dull((.050, .017, .012), (.135, .048, .034), (.25, .11, .08)), 'grey': dull((.050, .044, .038), (.13, .115, .10), (.26, .235, .205)), 'plume': dull((.075, .088, .10), (.20, .225, .245), (.42, .44, .45)),
    'ember': dict(base=(46, 6, (.34, (.16, .006, .0)), (.52, (.85, .060, .002)), (.72, (1., .30, .015))), rough=.9, glow=.75), 'glow': dict(base=(9, 2, (.3, (1., .42, .08)), (.7, (1., .60, .20))), rough=.9, glow=1.6),
    'powder': dull((.048, .036, .062), (.125, .098, .158), (.27, .225, .33), 120, .95), 'wax': dull((.10, .010, .008), (.26, .028, .020), (.46, .085, .050), 14, .35), 'wine': dull((.030, .002, .003), (.095, .006, .008), (.24, .022, .020), 8, .46),
    'flame': dict(base=(9, 2, (.3, (1., .30, .035)), (.7, (1., .46, .09))), rough=.9, glow=3.4),
    'mist': dict(base=(9, 5, (.3, (.33, .37, .34)), (.7, (.52, .56, .51))), rough=1., veil=.42),
}


def shader(matter):
    k = SKIN[matter]; m = bpy.data.materials.new(matter); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; b = N['Principled BSDF']; at = N.new('ShaderNodeTexCoord').outputs['Object']; edge = N.new('ShaderNodeNewGeometry').outputs['Pointiness']
    def grain(scale, detail=6): n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; L.new(at, n.inputs['Vector']); return n.outputs[0]
    def ramp(source, *stops):
        r = N.new('ShaderNodeValToRGB'); L.new(source, r.inputs[0]); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for s, (x, c) in zip(e, stops): s.position = x; s.color = (*(c if hasattr(c, '__len__') else (c,) * 3), 1)
        return r.outputs[0]
    def mix(f, a, c, how='MIX'):
        x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = how; L.new(f, x.inputs['Factor']) if not isinstance(f, float) else setattr(x.inputs['Factor'], 'default_value', f)
        for name, v in (('A', a), ('B', c)):
            i = next(i for i in x.inputs if i.name == name and i.type == 'RGBA'); L.new(v, i) if not isinstance(v, tuple) else setattr(i, 'default_value', (*v, 1))
        return next(o for o in x.outputs if o.type == 'RGBA')
    c = ramp(grain(*k['base'][:2]), *k['base'][2:])
    if 'tone' in k: a = N.new('ShaderNodeAttribute'); a.attribute_name = 'tone'; c = mix(1., c, ramp(a.outputs['Fac'], *zip((0., .5, 1.), k['tone'])), 'MULTIPLY')
    if 'dirt' in k: lo, hi, tint = k['dirt']; c = mix(ramp(edge, (lo, 1.), (hi, 0.)), c, tint)
    if 'patch' in k: scale, detail, lo, hi, most, tint = k['patch']; c = mix(ramp(grain(scale, detail), (lo, 0.), (hi, most)), c, tint)
    if 'wear' in k: lo, hi, tint = k['wear']; c = mix(ramp(edge, (lo, 0.), (hi, 1.)), c, tint)
    L.new(c, b.inputs['Base Color']); b.inputs['Metallic'].default_value = k.get('metal', 0)
    if 'glow' in k: L.new(c, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = k['glow']
    if 'veil' in k: a = N.new('ShaderNodeAttribute'); a.attribute_name = 'tone'; L.new(ramp(a.outputs['Fac'], (0., 0.), (1., k['veil'])), b.inputs['Alpha'])
    if isinstance(k['rough'], float): b.inputs['Roughness'].default_value = k['rough']
    else: scale, lo, hi = k['rough']; L.new(ramp(grain(scale), (.3, lo), (.8, hi)), b.inputs['Roughness'])
    n = N.new('ShaderNodeBump'); n.inputs['Strength'].default_value = .3; n.inputs['Distance'].default_value = .003; L.new(grain(110), n.inputs['Height']); L.new(n.outputs[0], b.inputs['Normal']); return m


# ------------------------------------------------------------------ the picture
AWAY = Vector((math.sin(math.radians(-60)) * math.cos(math.radians(27)), math.cos(math.radians(-60)) * math.cos(math.radians(27)), math.sin(math.radians(27))))  # from the item to the camera
SIGHT = Matrix((RIGHT := Vector((0, 0, 1)).cross(AWAY).normalized(), AWAY.cross(RIGHT), AWAY)).transposed()  # right, up and towards us, in the scene
AIM = Euler((math.radians(-20), math.radians(5), 0)).to_matrix()  # shouldered, seen from behind


def flat(roll, yaw=20, pitch=0):
    """Side on, as on a wall: forward to the left, the string to the right; then leant over by `roll`."""
    return SIGHT @ Matrix.Rotation(math.radians(roll), 3, 'Z') @ Matrix.Rotation(math.radians(pitch), 3, 'X') @ Matrix.Rotation(math.radians(yaw), 3, 'Y') @ Matrix(((0, 1, 0), (0, 0, 1), (1, 0, 0)))


STANDING = Matrix.Identity(3)  # on the ground, seen from above
LOOK = {  # every model, and how it is shown
    'siege_arbalest': AIM, 'hedge_bow': flat(-38), 'heron_bow': flat(-36), 'laminated_bow': flat(-40, 28), 'whistling_bow': flat(-34), 'antler_bow': flat(-38), 'widow_longbow': flat(-36), 'storm_recurve': flat(-36), 'mist_bow': flat(-36),
    'gate_crossbow': AIM, 'sleeve_crossbow': AIM, 'double_handbow': AIM, 'mourner_sickle': flat(-30), 'shepherd_sling': flat(0, 24), 'fowler_net': flat(-8, 10, 22), 'chain_harpoon': flat(-42), 'ash_musket': flat(26, 200),
    'veil_powder': STANDING, 'rellegar_lantern': STANDING, 'farrow_seal': STANDING, 'ivenna_chalice': STANDING, 'trueshot': flat(-36),
}


def stage(parts, draft, look):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try: p.compute_device_type = kind; p.get_devices(); break
        except TypeError: continue
    for d in p.devices: d.use = d.type != 'CPU'
    sc.cycles.device = 'GPU' if any(d.use for d in p.devices) else 'CPU'; sc.cycles.samples = 64 if draft else 256; sc.cycles.use_denoising = True
    sc.render.resolution_x = sc.render.resolution_y = 640 if draft else 1254; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    pose = bpy.data.objects.new('pose', None); sc.collection.objects.link(pose)
    for o, _ in parts: o.parent = pose
    pose.rotation_euler = look.to_euler(); bpy.context.view_layer.update()
    at = [o.matrix_world @ Vector(c) for o, _ in parts for c in o.bound_box]; mid = (Vector([min(v[i] for v in at) for i in range(3)]) + Vector([max(v[i] for v in at) for i in range(3)])) / 2
    away = AWAY; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 85; cam.location = mid + away * 3.1; cam.rotation_euler = (-away).to_track_quat('-Z', 'Y').to_euler(); bpy.context.view_layer.update()
    # fit: slide and step back until every corner of every part is inside, with a little air
    flat = cam.matrix_world.inverted(); pts = [flat @ (o.matrix_world @ v.co) for o, m in parts if m != 'mist' for v in o.data.vertices[:][::7]]; u = [q.x / -q.z for q in pts]; w = [q.y / -q.z for q in pts]; half = 18 / 85
    grow = max(max(u) - min(u), max(w) - min(w)) / 2 / (half * .92); right, up = cam.matrix_world.to_3x3().col[0], cam.matrix_world.to_3x3().col[1]
    cam.location = mid + away * 3.1 * grow + right * (max(u) + min(u)) / 2 * 3.1 + up * (max(w) + min(w)) / 2 * 3.1; bpy.context.view_layer.update()
    def lamp(x, y, z, size, power, color):  # placed as the camera sees it: right, up, towards it
        l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); l.data.size = size; l.data.energy = power; l.data.color = color; sc.collection.objects.link(l); l.location = mid + right*x + up*y + away*z; l.rotation_euler = (mid - l.location).to_track_quat('-Z', 'Y').to_euler(); return l
    lamp(-1.3, 1.2, .75, .6, 34, (1, .80, .60)); lamp(-.3, 1.5, -1.0, .7, 13, (1, .66, .40)); lamp(1.7, .2, .7, 1.2, 8, (.74, .78, 1)); lamp(-.5, -.3, 2., 1.8, 19, (1, .82, .68))
    # only the shadow is caught here: item_paint.py lays the brushed umber ground of the sheets under it
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=6); g = bpy.data.objects.new('ground', bpy.data.meshes.new('ground')); bm.to_mesh(g.data); bm.free(); sc.collection.objects.link(g)
    low = min((o.matrix_world @ Vector(c)).z for o, _ in parts for c in o.bound_box); g.location = (0, 0, low - .02); g.is_shadow_catcher = True; sc.render.film_transparent = True
    w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.20, .15, .12, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .3


if __name__ == '__main__':
    item = sys.argv[1]; draft = '--draft' in sys.argv
    noise.seed_set(1)  # otherwise noise_vector starts from the clock and the wear changes on every run
    bpy.ops.wm.read_factory_settings(use_empty=True); 
    name, _, face = item.partition('.'); look = LOOK[name]  # `<relic>.hollow` is the enemy's side of it
    if look is not STANDING: DOWN = look.inverted() @ -SIGHT.col[1]
    globals()[name](*([True] if face else []))
    skins = {m: shader(m) for m in sorted({m for _, m in PARTS})}
    for o, m in PARTS:
        if SKIN[m].get('metal') and m != 'lead': weather(o, m, .0032 if draft else .0021)
        else:
            for f in o.data.polygons: f.use_smooth = m != 'hide'
        o.data.materials.clear(); o.data.materials.append(skins[m])
    stage(PARTS, draft, look); sc = bpy.context.scene; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.render.filepath = os.path.join(ROOT, 'test-results', f'{item}.png') if draft else os.path.join(ROOT, 'art/items/source', f'{item}.render.png'); bpy.ops.render.render(write_still=True)
    print('ITEM', item, len(PARTS), 'piezas', sum(len(o.data.polygons) for o, _ in PARTS), 'caras', sc.cycles.device, sc.render.filepath)
