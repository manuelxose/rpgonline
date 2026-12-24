"""Who wears what: the paints and the camera set-ups of each person of Saradyn, for folk_bake.py."""
import json, os
from folk_hair import HAIR
from folk_paint import wool, linen, hide, metal, mail, wood, plain, pages, flesh

UNDYED, PALE = (.35, .272, .172), (.52, .43, .295); OCHRE, STRAW = (.33, .195, .066), (.44, .29, .125); MADDER, ROSE = (.215, .05, .032), (.33, .105, .068); DARKWOOL = (.17, .13, .095)


def _pasted(who, images, tmp):
    """Eyes, brows, lashes and hair as they will look in the game, for the renders."""
    import bpy
    from folk_body import picture
    def hair(k):
        m = bpy.data.materials.new(k); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']; im = t.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(os.path.join(tmp, 'strands.png'), check_existing=True); im.image.colorspace_settings.name = 'Non-Color'; mp = t.nodes.new('ShaderNodeMapRange'); mp.inputs[1].default_value = .1; mp.inputs[2].default_value = .85; mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*HAIR[who][0], 1); mx.inputs[7].default_value = (*HAIR[who][1], 1)
        t.links.new(im.outputs[0], mp.inputs[0]); t.links.new(mp.outputs[0], mx.inputs[0]); t.links.new(mx.outputs[2], p.inputs['Base Color']); g = t.nodes.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = .42; t.links.new(im.outputs[1], g.inputs[0]); t.links.new(g.outputs[0], p.inputs['Alpha']); p.inputs['Roughness'].default_value = .62; p.inputs['Specular IOR Level'].default_value = .3; return m
    def lit(k): m = bpy.data.materials.new(k); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Emission Color'].default_value = (1, .55, .16, 1); p.inputs['Emission Strength'].default_value = 6 if k == 'flame' else .9; p.inputs['Base Color'].default_value = (.6, .38, .14, 1); return m
    P = lambda n, **o: (lambda k: picture(images[n], k, **o)); return dict(strands=hair, eyes=P('eyes', rough=.12, dim=.85), brows=P('brows', alpha=True), lashes=P('lashes', alpha=True), flame=lit, glass=lit)


def PAINTS(who, tmp, D):
    J = json.load(open(os.path.join(tmp, who + '_joints.json'))); im = J['images']; art = os.path.join(tmp, 'art'); mark = tuple(float(v) for v in D['keep_mark']) if 'keep_mark' in D.files else None; H = HAIR[who]
    P = dict(_pasted(who, im, tmp)); common = dict(art=art, mud='mud')
    P.update(habit=wool(UNDYED, PALE, hem=1, **common), mantle=wool(OCHRE, STRAW, trim=MADDER, emblem=mark, **common), cowl=wool(OCHRE, STRAW, **common), stole=wool(MADDER, ROSE, emblem=mark, **common), rough=wool(DARKWOOL, (.26, .2, .15), weave='rough', size=3., **common), linen=wool(PALE, (.62, .56, .44), weave='rough', size=7., wet=.3, **common),
        leather=hide(), leatherdark=hide((.075, .042, .024), (.24, .15, .085)), stitched=hide((.17, .08, .036), stitch=True), mail=mail(), boot=hide((.105, .06, .034), (.27, .17, .1), mud='mud', sole=True, scale=5.), wraps=linen((.4, .33, .235), (.2, .14, .085), band='band', soil=.9), bandage=linen((.56, .51, .41), (.33, .26, .17), band='band', blood='blood', soil=.25), brass=metal(), iron=metal((.36, .35, .34), (.06, .05, .045), 'iron'),
        waxred=plain((.3, .02, .012), (.2, .012, .01), .38), wax=plain((.62, .5, .3), (.7, .6, .4), .5), pages=pages, wood=wood(), braid=lambda k: ((lambda g: (k.dim(k.mix(g.up(.3, .7), HAIR[who][0], HAIR[who][1]), k.hollow(.015).up(0, 1, .35, 1.)), .6, 0., g * .0012))(k.noise(1., 4, (18, 420, 1), k.uv))), rope=plain((.3, .22, .12), (.17, .115, .06), .9, 300., .0008), horn=plain((.42, .27, .1), (.6, .42, .19), .35, 24.))
    P['skin'] = dict(acolyte=flesh(im['skin'], (.96, .9, .84), stubble=((.09, .055, .035), .2), scalp=(H[0], .85), dirt=.28, pale=.15), a=flesh(im['skin'], (.92, .86, .8), stubble=((.3, .26, .22), .5), scalp=((.3, .26, .22), .22), dirt=.16, pale=.2, blood='blood'), b=flesh(im['skin'], (.94, .87, .79), scalp=(H[0], .8), dirt=.15, pale=.3, blood='blood'), c=flesh(im['skin'], (1.05, .98, .92), stubble=((.02, .017, .015), .6), scalp=((.02, .016, .014), .9), dirt=.18, blood='blood', brown=True))[who]
    return P


def VIEWS(who, D):
    e = tuple(float(v) for v in D['keep_eye']); c = tuple(float(v) for v in D['keep_mid']); h = float(D['keep_view']); return [(a, c, h) for a in (0, 90, 180, 270)], [(25, e, .42), (-30, (e[0], e[1], e[2] - .02), .42), (30, (c[0], c[1], c[2] + h * .13), h * .42), (160, (c[0], c[1], c[2] + h * .16), h * .42)]
