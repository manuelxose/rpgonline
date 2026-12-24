"""What the people of Saradyn are made of, as Blender shader nodes: undyed wool, ochre and madder, linen, leather, brass, tired skin.

Each paint returns colour, roughness, metal and height; folk_bake.py sends them to the textures one at a time. `Object` coordinates are
the piece's own metres, `UVMap` metres along the cloth, attributes are the measures left by folk_dress.py (v, slv, rim, band, sole…).
"""
import bpy, math, os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); LIB = os.path.join(ROOT, 'art/library/materials')
IMG = dict(wool='fabrics/wool-grey-weave/Fabric031_1K-JPG', rough='fabrics/rough/Fabric061_1K-JPG', leather='leather/brown-old-scuffed/Leather014_1K-JPG', hide='leather/dark-brown/Leather030_1K-JPG', chain='metals/chainmail/Chainmail004_1K-JPG', iron='metals/iron-scratched/Metal054A_1K-JPG', bronze='metals/bronze-bumpy/Metal008_1K-JPG')


class S:
    """A value or colour travelling through the nodes; arithmetic writes the Math nodes."""
    def __init__(s, k, sock): s.k, s.s = k, sock
    def _m(s, op, o, swap=False): n = s.k.t.nodes.new('ShaderNodeMath'); n.operation = op; a, b = (o, s) if swap else (s, o); s.k.put(a, n.inputs[0]); s.k.put(b, n.inputs[1]); return S(s.k, n.outputs[0])
    def __add__(s, o): return s._m('ADD', o)
    __radd__ = __add__
    def __mul__(s, o): return s._m('MULTIPLY', o)
    __rmul__ = __mul__
    def __sub__(s, o): return s._m('SUBTRACT', o)
    def __rsub__(s, o): return s._m('SUBTRACT', o, True)
    def max(s, o): return s._m('MAXIMUM', o)
    def min(s, o): return s._m('MINIMUM', o)
    def abs(s): return s._m('ABSOLUTE', 0.)
    def frac(s): return s._m('FRACT', 0.)
    def up(s, a, b, lo=0., hi=1.): n = s.k.t.nodes.new('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'; s.k.put(s, n.inputs[0]); [setattr(n.inputs[i + 1], 'default_value', v) for i, v in enumerate((a, b, lo, hi))]; return S(s.k, n.outputs[0])
    def at(s, c, w): return (s - c).abs().up(w, w * .4)  # 1 on the line c, `w` wide


class Kit:
    def __init__(k, m): m.use_nodes = True; k.m, k.t = m, m.node_tree; k.t.nodes.clear(); k.tc = k.t.nodes.new('ShaderNodeTexCoord'); k.obj, k.uv = k.tc.outputs['Object'], k.tc.outputs['UV']
    def put(k, v, sock):
        if isinstance(v, S): k.t.links.new(v.s, sock)
        elif isinstance(v, tuple): sock.default_value = (*v, 1) if len(sock.default_value) == 4 else v
        elif isinstance(v, (int, float)): sock.default_value = v if not hasattr(sock.default_value, '__len__') else (v,) * len(sock.default_value)
        else: k.t.links.new(v, sock)
    def moved(k, v, scale, add=None): n = k.t.nodes.new('ShaderNodeMapping'); k.put(v, n.inputs[0]); n.inputs[3].default_value = scale if isinstance(scale, tuple) else (scale,) * 3; n.inputs[1].default_value = add or (0, 0, 0); return n.outputs[0]
    def noise(k, scale, detail=5, stretch=None, on=None, rough=.55, warp=0.):
        n = k.t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = warp; k.put(k.moved(on or k.obj, stretch) if stretch else (on or k.obj), n.inputs['Vector']); return S(k, n.outputs[0])
    def cells(k, scale, feature='F1', on=None): n = k.t.nodes.new('ShaderNodeTexVoronoi'); n.feature = feature; n.inputs['Scale'].default_value = scale; k.put(on or k.obj, n.inputs['Vector']); return S(k, n.outputs[0])
    def attr(k, name): n = k.t.nodes.new('ShaderNodeAttribute'); n.attribute_name = name; return S(k, n.outputs['Fac'])
    def xyz(k, v=None): n = k.t.nodes.new('ShaderNodeSeparateXYZ'); k.put(v or k.obj, n.inputs[0]); return [S(k, o) for o in n.outputs]
    def join(k, x, y, z=0.): n = k.t.nodes.new('ShaderNodeCombineXYZ'); [k.put(v, i) for v, i in zip((x, y, z), n.inputs)]; return n.outputs[0]
    def image(k, path, on=None, scale=1., data=True, clip=False):
        n = k.t.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(path, check_existing=True); n.extension = 'CLIP' if clip else 'REPEAT'
        if data: n.image.colorspace_settings.name = 'Non-Color'
        v = on or k.uv; k.put(k.moved(v, scale) if scale != 1. else v, n.inputs[0]); return n
    def lib(k, name, kind, scale, data=True): return S(k, k.image(os.path.join(LIB, IMG[name] + f'_{kind}.jpg'), scale=scale, data=data).outputs[0])
    def grey(k, c): n = k.t.nodes.new('ShaderNodeRGBToBW'); k.put(c, n.inputs[0]); return S(k, n.outputs[0])
    def rgb(k, c): n = k.t.nodes.new('ShaderNodeSeparateColor'); k.put(c, n.inputs[0]); return [S(k, o) for o in n.outputs]
    def mix(k, f, a, b, how='MIX'): n = k.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = how; k.put(f, n.inputs[0]); k.put(a, n.inputs[6]); k.put(b, n.inputs[7]); return S(k, n.outputs[2])
    def dim(k, c, f): return k.mix(1., c, k.join3(f), 'MULTIPLY')
    def join3(k, f): n = k.t.nodes.new('ShaderNodeCombineColor'); [k.put(f, i) for i in n.inputs]; return S(k, n.outputs[0])
    def threads(k): return (k.noise(1., 3, (24, 300, 1), k.uv) + k.noise(1., 3, (300, 24, 1), k.uv)) * .5  # the weave picture is finer than the bake and beats against it
    def ridge(k, lo=.47, hi=.56): n = k.t.nodes.new('ShaderNodeNewGeometry'); return S(k, n.outputs['Pointiness']).up(lo, hi)
    def hollow(k, dist=.05, lo=.25, hi=.95): n = k.t.nodes.new('ShaderNodeAmbientOcclusion'); n.samples = 6; n.inputs['Distance'].default_value = dist; return S(k, n.outputs['AO']).up(lo, hi)
    def facing(k, axis=2): n = k.t.nodes.new('ShaderNodeNewGeometry'); return k.xyz(n.outputs['Normal'])[axis]


def spots(k, c, where, hue, scale=14., hard=.05, amount=.5):
    """Stains of a colour: `where` (0..1) says how likely they are."""
    n = k.noise(scale, 7, rough=.62); e = n * .55 + where * .6; return k.mix(e.up(1.02 - amount, 1.02 - amount + hard) , c, hue)


def wool(base, faded, mud='v', weave='wool', size=5., hem=None, trim=None, emblem=None, dirt=(.07, .046, .026), art=None, patch=False, sew=True, wet=.5):
    def b(k):
        x, y, z = k.xyz(); L, hgt = (k.threads().up(.3, .7), k.threads().up(.3, .7)) if weave == 'rough' else (k.grey(k.lib(weave, 'Color', size)), k.lib(weave, 'Displacement', size)); big, mid = k.noise(3.1, 4), k.noise(17, 6)
        c = k.mix(big.up(.3, .72), base, faded); c = k.dim(c, mid.up(.2, .8, .82, 1.12)); c = k.dim(c, L.up(.12, .75, .62, 1.22)); h = hgt * .0011
        slub = k.noise(1., 3, (14, 420, 1), k.uv).up(.6, .74); c = k.dim(c, 1. - slub * .14); fuzz = k.noise(240, 3); c = k.dim(c, fuzz.up(.25, .75, .9, 1.08))
        rim = k.attr('rim')
        if trim:  # a band of dyed cloth sewn to the hem, with the wheat of the order in straw thread
            on = rim.up(.0615, .06); t = k.dim(k.mix(mid.up(.3, .7), trim, tuple(v * .6 for v in trim)), L.up(.12, .75, .6, 1.25)); c = k.mix(on, c, t); h = h + on * .0012
            im = k.image(os.path.join(art, 'band.png'), k.join(k.attr('along') * 4.6, (rim * -1. + .054) * (1 / .044)), clip=False); inside = rim.up(.0095, .0105) * rim.up(.0535, .0525); r, g, _ = k.rgb(im.outputs[0]); rub = k.noise(34, 6).up(.33, .5); thr = r * inside * rub; c = k.mix(thr, c, k.dim(k.mix(mid.up(.3, .7), (.52, .36, .13), (.38, .25, .08)), g.up(.2, .9, .55, 1.15))); h = h + g * inside * rub * .0014
        if emblem:  # the mark, embroidered: centre and half size in the metres of the cloth
            u, v, _ = k.xyz(k.uv); cx, cy, s, t = (*emblem, 0.)[:4]; u, v = u - cx, v - cy; u, v = u * math.cos(t) - v * math.sin(t) + cx, u * math.sin(t) + v * math.cos(t) + cy; im = k.image(os.path.join(art, 'emblem.png'), k.join((u - (cx - s)) * (1 / (2 * s)), (v - (cy - s)) * (1 / (2 * s))), clip=True); r, g, fl = k.rgb(im.outputs[0]); rub = k.noise(30, 6).up(.28, .46); c = k.mix(r * rub, c, k.dim(k.mix(fl, (.5, .345, .12), (.62, .16, .04)), g.up(.2, .9, .55, 1.15))); h = h + g * rub * .0016
        if sew:
            line = rim.at(.0125, .0016); dash = (k.xyz(k.uv)[0] * 145.).frac().up(.3, .38) * (1. - (k.xyz(k.uv)[0] * 145.).frac().up(.82, .9)); c = k.dim(c, 1. - line * dash * .5); h = h - rim.at(.0125, .004) * .0011 - line * dash * .0008; c = k.dim(c, rim.up(.0, .006, .72, 1.))
        crest = k.ridge(.5, .57); c = k.mix(crest * .3, c, faded); c = k.dim(c, k.ridge(.42, .5).up(0, 1, .74, 1.))
        low = k.attr(mud); wetness = low.up(.55, 1.) * wet; c = k.dim(c, 1. - wetness * .38)
        c = k.mix(big.up(.45, .75) * mid.up(.4, .7) * .3, c, tuple(v * 1.6 for v in dirt)); m = low * 1.15 + (k.noise(8, 7, (1, 1, .55)) - .5) * .75 + (mid - .5) * .3; c = k.mix(m.up(.82, 1.12) * .82, c, dirt); fleck = k.cells(46) * -1. + low * .32; c = k.mix(fleck.up(.1, .16) * .8, c, dirt)
        c = k.dim(c, k.hollow(.07).up(0, 1, .4, 1.)); return c, k.noise(26).up(.3, .7, .84, .97) - wetness * .22, 0., h
    return b


def linen(base=(.46, .4, .3), dirty=(.24, .18, .11), band=None, blood=None, soil=.4):
    """Bandages and leg wraps. band: attribute that runs 0..1 across each turn; blood: attribute with what has soaked through."""
    def b(k):
        L = k.threads(); h = L * .0007; big, mid = k.noise(6, 5), k.noise(30, 6); c = k.mix(big.up(.35, .7), base, tuple(v * .82 for v in base)); c = k.dim(c, L.up(.2, .8, .88, 1.08)); c = k.mix((big * .6 + mid * .4).up(.62 - soil * .3, .74) * .8, c, dirty)
        if band: e = k.attr(band); c = k.dim(c, e.up(.0, .16, .5, 1.)); c = k.dim(c, 1. - e.at(.93, .03) * .25); h = h + e.up(0., .1) * .0012
        if blood: a = k.attr(blood); s = a * .8 + ((k.noise(24, 6, warp=.6) - .5) * 1.5 + (L - .5) * .7) * a.up(.02, .3); c = k.mix(s.up(.26, .62) * .8, c, (.17, .058, .032)); c = k.mix(s.up(.6, .95) * .75, c, (.08, .014, .009))
        c = k.dim(c, k.ridge(.42, .5).up(0, 1, .7, 1.)); c = k.mix(k.ridge(.51, .58) * .25, c, tuple(min(1, v * 1.2) for v in base)); return k.dim(c, k.hollow(.03).up(0, 1, .42, 1.)), k.noise(40).up(.3, .7, .82, .95), 0., h
    return b


def hide(base=(.15, .072, .034), worn=(.33, .19, .1), mud=None, shine=.0, stitch=False, scale=3.2, sole=False, emblem=None, art=None):
    def b(k):
        L = k.grey(k.lib('leather', 'Color', scale)); h = k.lib('leather', 'Displacement', scale) * .0012; big, mid = k.noise(9, 5), k.noise(44, 7); c = k.mix(big.up(.3, .7), base, tuple(v * .58 for v in base)); c = k.dim(c, L.up(.1, .6, .6, 1.35)); c = k.mix((k.ridge(.505, .56) * mid.up(.3, .62)) * .8, c, worn); scratch = k.noise(1., 4, (60, 420, 60)).up(.66, .72) * big.up(.4, .6); c = k.mix(scratch * .4, c, worn)
        if emblem: u, v, _ = k.xyz(k.uv); cx, cy, s = emblem; im = k.image(os.path.join(art, 'emblem.png'), k.join((u - (cx - s)) * (1 / (2 * s)), (v - (cy - s)) * (1 / (2 * s))), clip=True); r, g, _ = k.rgb(im.outputs[0]); rub = k.noise(40, 6).up(.3, .5); c = k.mix(r * rub * .85, c, (.44, .27, .085)); h = h - r * .0012
        if stitch: rim = k.attr('rim'); u = k.xyz(k.uv)[0] + k.xyz(k.uv)[1]; dash = (u * 120.).frac().up(.25, .35) * (1. - (u * 120.).frac().up(.8, .9)); c = k.mix(rim.at(.006, .0011) * dash, c, (.36, .27, .15)); h = h - rim.at(.006, .003) * .0008 + rim.at(.006, .0012) * dash * .001
        if sole: s = k.attr('sole'); c = k.mix(s, c, (.05, .032, .02)); h = h - k.attr('sole').at(.5, .3) * .0012
        r = mid.up(.3, .7, .5, .74) - shine
        if mud: m = k.attr(mud) + (k.noise(12, 7) - .5) * .7; c = k.mix(m.up(.38, .66) * .85, c, (.105, .072, .043)); r = r + m.up(.38, .66) * .25
        return k.dim(c, k.hollow(.03).up(0, 1, .36, 1.)), r, 0., h
    return b


def mail(base=(.4, .4, .41), dark=(.035, .03, .026)):
    """Riveted rings, a little over life size: at the bake's density smaller ones are only noise."""
    def b(k): h = k.lib('chain', 'Displacement', 5.2); ring = h.up(.18, .62); c = k.mix(ring, dark, base); c = k.mix(k.noise(7, 6).up(.55, .75) * .55, c, (.13, .075, .045)); return k.dim(c, k.hollow(.05).up(0, 1, .45, 1.)), ring.up(0, 1, .8, .42), ring * .85, h * .0022
    return b


def metal(base=(.5, .33, .12), dark=(.09, .055, .03), src='bronze'):
    def b(k): m = k.noise(60, 7); g = m.up(.36, .66) * k.hollow(.02); c = k.mix(g, dark, base); c = k.mix(k.ridge(.51, .57) * .6, c, tuple(min(1, v * 1.4) for v in base)); return c, g.up(0, 1, .72, .36), g.up(0., .7, .35, .95), m * .0006
    return b


def wood(base=(.2, .125, .066), dark=(.075, .042, .022)):
    def b(k):
        g = k.noise(1., 6, (90, 90, 3.4), warp=.6); w = k.noise(1., 4, (22, 22, 1.2)); c = k.mix(g.up(.36, .66), dark, base); c = k.dim(c, w.up(.3, .7, .75, 1.2)); knot = k.cells(5.2).up(.12, .05); c = k.mix(knot * .7, c, dark); z = k.attr('grip'); c = k.mix(z * .55, c, tuple(v * .5 for v in dark)); c = k.mix(k.ridge(.51, .57) * .3, c, tuple(v * 1.5 for v in base)); c = k.mix((k.attr('mud') + (k.noise(20) - .5) * .5).up(.4, .7) * .8, c, (.1, .068, .04)); return k.dim(c, k.hollow(.02).up(0, 1, .5, 1.)), g.up(.3, .7, .82, .66) - z * .2, 0., g * .0016 - knot * .001
    return b


def plain(c0, c1, rough=.6, scale=50., bump=.0004):
    def b(k): n = k.noise(scale, 6); return k.dim(k.mix(n.up(.3, .7), c0, c1), k.hollow(.02).up(0, 1, .45, 1.)), n.up(.3, .7, rough - .08, rough + .08), 0., n * bump
    return b


def pages(k): z = k.noise(1., 3, (3, 3, 900)); c = k.mix(z.up(.35, .65), (.42, .33, .2), (.62, .52, .36)); return k.dim(c, k.hollow(.02).up(0, 1, .4, 1.)), .85, 0., z * .0008


def flesh(img, warm=(1., .93, .86), stubble=None, scalp=None, dirt=.5, pale=0., blood=None, brown=False):
    """The MPFB skin of this person, tired and out in the weather. Attributes: lip, eye (sockets), beard, scalp, blood."""
    def b(k):
        c = S(k, k.image(img, data=False).outputs[0]); c = k.mix(1., c, warm, 'MULTIPLY'); g = k.grey(c); big, mid, fine = k.noise(9, 5), k.noise(38, 6), k.noise(210, 4)
        if pale: c = k.mix(pale, c, k.dim(k.mix(.5, c, (.5, .44, .38)), 1.05))
        c = k.dim(c, big.up(.3, .7, .9, 1.06)); red = k.attr('flush') * mid.up(.2, .7, .5, 1.); c = k.mix(red * (.3 if brown else .5), c, k.mix(1., c, (1.1, .62, .52), 'MULTIPLY')); c = k.mix(k.attr('socket') * .5, c, k.mix(1., c, (.62, .47, .5) if not brown else (.55, .5, .52), 'MULTIPLY'))
        c = k.mix(k.attr('mouth'), c, (.035, .01, .008)); dots = k.noise(520, 2).up(.42, .6)
        if stubble: s = k.attr('beard') + (big - .5) * .5; c = k.mix(s.up(.25, .7) * (dots * .5 + .4) * stubble[1], c, stubble[0])
        if scalp: s = k.attr('scalp') + (mid - .5) * .25; c = k.mix(s.up(.3, .62) * scalp[1], c, k.dim(scalp[0], dots.up(0, 1, .7, 1.3)))
        d = (big * .5 + mid * .5) + k.attr('grime') * .3; c = k.mix(d.up(.6, .74) * dirt, c, (.13, .085, .052) if not brown else (.09, .06, .04))
        if blood: s = k.attr(blood) * .9 + (k.noise(26, 6, (1, 1, .4)) - .5) * .5; c = k.mix(s.up(.42, .52) * .85, c, (.13, .012, .008))
        c = k.dim(c, k.hollow(.035).up(0, 1, .45, 1.)); wet = k.attr('sweat') * mid.up(.4, .6); return c, mid.up(.3, .7, .5, .66) - wet * .12 + d.up(.6, .74) * .15, 0., fine * .00035 + mid * .0003
    return b


def material(name, paint):
    """The paint as a material with three faces: `show` for renders, `color`, `orm` and `normal` for the bake."""
    m = bpy.data.materials.new(name); k = Kit(m); c, r, me, h = paint(k); t = m.node_tree; out = t.nodes.new('ShaderNodeOutputMaterial'); p = t.nodes.new('ShaderNodeBsdfPrincipled'); e = t.nodes.new('ShaderNodeEmission'); o = t.nodes.new('ShaderNodeEmission'); b = t.nodes.new('ShaderNodeBump'); b.inputs['Distance'].default_value = 1.; b.inputs['Strength'].default_value = 1.
    k.put(c, p.inputs['Base Color']); k.put(r, p.inputs['Roughness']); k.put(me, p.inputs['Metallic']); k.put(h, b.inputs['Height']); t.links.new(b.outputs[0], p.inputs['Normal']); k.put(c, e.inputs[0]); j = t.nodes.new('ShaderNodeCombineColor'); j.inputs[0].default_value = 1.; k.put(r, j.inputs[1]); k.put(me, j.inputs[2]); t.links.new(j.outputs[0], o.inputs[0]); t.links.new(p.outputs[0], out.inputs[0]); m['faces'] = True
    m.use_backface_culling = False; return m
def face(m, which):
    t = m.node_tree; out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); E = [n for n in t.nodes if n.type == 'EMISSION']; P = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); t.links.new({'show': P, 'normal': P, 'color': E[0], 'orm': E[1]}[which].outputs[0], out.inputs[0])
