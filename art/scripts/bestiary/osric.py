"""Sir Osric (El cruce de Caladen): twenty years the knight of a crossing where nothing ever happened. The man of tyrus.py, before he wore an apron and irons."""
import tyrus
from tyrus import *

b = tyrus.b = Body('osric', 1.68, dict(age=.66, muscle=.62, weight=.62, height=.5), {'nose-scale-horiz-incr': .6, '*-eye-bag-incr': .7, 'head-age-incr': .5, '*-cheek-bones-incr': .4}, dict(hand_=(1.08, 1.05)), curl=[.42, .38], elbow=34, open_arms=17)  # his hands empty
J = tyrus.J = b.J; BONES, HC = b.BONES, b.HC; tyrus.HC = HC
FOLK = 'cruce'; QUELL = True; CLIPS = ('idle', 'calm', 'spent'); SHOW = [('idle', .3), ('calm', .12), ('calm', .30), ('calm', .52), ('calm', .68), ('calm', .84), ('spent', 0), ('spent', .5)]
STYLE = {**STYLE, 'stoop': 6, 'pose': dict(r=(-.20, -.06, .09), l=(.20, -.05, .12), look=(2, 0))}


def bridge(P):
    """Two arches over the water: the arms of Caladen, on the breast and hemmed below."""
    x, y = P[:, 0] / k / 1.45, (P[:, 1] / k - 1.225) / 1.45; line = lambda d, w: step(w + .0022, w - .0022, np.abs(d)); A = np.zeros(len(P), np.float32)
    for c in (-.036, .036): A = np.maximum(A, line(np.hypot(x - c, y) - .029, .0050) * (y > 0)); A = np.maximum(A, line(np.abs(x - c) - .029, .0050) * (y <= .002) * (y > -.024))
    A = np.maximum(A, line(y - .044, .0062) * (np.abs(x) < .078)); [A := np.maximum(A, line(y - .055, .0062) * (np.abs(x - c) < .0085)) for c in np.linspace(-.066, .066, 5)]
    for i in (0, 1): A = np.maximum(A, line(y + .038 + .016 * i - .0035 * np.sin(x * 130 + 2 * i), .0032) * (np.abs(x) < .072 - .018 * i))
    return A * (P[:, 2] > .02 * k)


blue = M.cloth((.13, .21, .33), (.35, .47, .62), .008, 1., bridge)
grey = M.hair((.43, .41, .385), (.74, .72, .68), crown=HC)
def even(s): a = grey.paint(s); return (np.maximum(a[0], M.C(.36, .345, .325)), *a[1:])  # small on a board, black partings read as holes
def faded(s): rgb, r, m = blue.paint(s); y = s.P[:, 1] / k; rgb = M.mix(rgb, M.C(.21, .31, .45), .5 * (s.P[:, 2] < 0)); return M.mix(rgb, M.C(.17, .125, .085), .45 * step(.72, .44, y + .10 * noise(s.P, (.05, .2, .05), 4))), np.maximum(r, .5), m * .5  # the road, up to the knee
MATS = {**MATS, 'coat': M.Matter(faded, blue.relief, blue.micro), 'gamb': M.cloth((.40, .355, .275), (.70, .63, .50), .010, .9), 'trews': M.cloth((.21, .18, .14), (.45, .39, .31), .007, .95), 'boot': dull(M.leather((.17, .115, .075), (.42, .29, .19))), 'hair': M.Matter(even, grey.relief, grey.micro), 'mail': M.mail(), 'steel': M.iron(.30, (.40, .395, .40), 1.)}


def pieces():
    v = b.V; own = {p.name: p for p in tyrus.pieces()}
    gamb = b.piece('gambeson', .0046, 6400, (-.44, .28, -.38), (.44, 1.60, .42)); b.cover(gamb, b.torso(low=-.05, high=.022), 'gamb', .004, .022); b.skirt(gamb, 'gamb', hem=.50, r=(.140, .180), folds=(11, .010), ragged=.010, thick=.008, flare=.03, slit=(0, .10)); gamb.weigh = b.follow(.6, drop=.4); gamb.weigh.bare = b.flank(.04); gamb.least = 500
    slv = b.piece('mangas', .0044, 5200, (-.62, .5, -.36), (.62, 1.62, .46)); b.sleeves(slv, 'gamb', 0, 1.80, .005, .024, .092); slv.cut(b.flank(.45, .12, True)); slv.least = 500
    for q in 'LR': [b.cover(slv, b.arm(q, t, t + .035, .064), 'gamb', .026, .007, .003) for t in np.arange(1.14, 1.76, .13)]; b.cover(slv, b.arm(q, 1.74, 1.84, .062), 'strap', .026, .010, .002, 'Forearm' + q)  # quilted across
    mail = b.piece('cota', .0044, 6400, (-.60, .40, -.38), (.60, 1.60, .42)); b.cover(mail, b.torso(low=.0, high=-.012), 'mail', .028, .010); b.skirt(mail, 'mail', b.WY / k + .005, .60, (.146, .186), folds=(9, .008), ragged=.008, thick=.0056, flare=.03, slit=(0, .10)); mail.weigh = b.follow(.6, drop=.4); mail.weigh.bare = b.flank(.04); mail.least = 500
    over = b.piece('mangas de malla', .0044, 3600, (-.62, .5, -.36), (.62, 1.62, .46)); b.sleeves(over, 'mail', 0, .96, .030, .011, .105); over.cut(b.flank(.45, .13, True)); over.least = 500
    coat = b.piece('sobrevesta', .0044, 7600, (-.40, .30, -.40), (.40, 1.58, .44)); b.cover(coat, both(b.torso(low=-.05, high=-.022), box(v(0, 1.05, 0), v(.196, .60, .4), r=.05 * k)), 'coat', .043, .011, .003); b.skirt(coat, 'coat', b.WY / k + .03, hem=.66, r=(.168, .212), folds=(10, .013), ragged=.018, thick=.0062, flare=.035, slit=(0, .16)); coat.weigh = b.follow(.6, drop=.4); coat.weigh.bare = b.flank(.04); coat.least = 500
    boots = b.piece('botas', .0038, 6400, (-.3, -.01, -.28), (.3, .62, .52)); b.boots(boots, 'boot', 1.42, 'strap', .008, .016)
    gear = Piece('gear', .0029, v(-.36, .30, -.42), v(.46, 1.30, .44), 9000, blend=.008); gear.bones = []; b.belt(gear, 'strap', b.WY - .010 * k, .0185, .054, .012, 'brass', bone='Spine')
    c = v(.205, b.WY / k - .045, .045); d = unit(V(.16, -1, -.42)); e = c + d * .62 * k; n = unit(np.cross(d, V(1, 0, 0))); t = np.cross(n, d)  # the sword he has not drawn in all that time
    gear.add(limb(c, e, .0265 * k, .0165 * k, (t, .46)), 'strap', 'Pelvis').add(limb(e - d * .055 * k, e + d * .012 * k, .0195 * k, .0110 * k, (t, .55)), 'brass', 'Pelvis').add(limb(c, c + d * .045 * k, .0290 * k, .0285 * k, (t, .55)), 'brass', 'Pelvis')
    gear.add(path([c - d * .012 * k + n * w * k - d * a * k for w, a in ((-.098, .012), (-.05, .002), (0, 0), (.05, .002), (.098, .012))], [.0062 * k, .0088 * k, .0110 * k, .0088 * k, .0062 * k], 6), 'steel', 'Pelvis').add(limb(c - d * .02 * k, c - d * .135 * k, .0130 * k, .0112 * k), 'strap', 'Pelvis').add(limb(c - d * .158 * k - t * .010 * k, c - d * .158 * k + t * .010 * k, .0200 * k), 'iron', 'Pelvis', .002)
    [gear.add(path([gear.fall(v(x, b.WY / k - .012, z), unit(V(-x, 0, -z)), .5), c + d * q * k + t * .02 * k], .0072 * k, 5, ((0, 0, 1), .5)), 'strap', 'Pelvis') for x, z, q in ((.30, .10, .03), (.30, -.12, .17))]
    return [own['head'], own['hair'], own['calzas'], boots, gamb, slv, mail, over, coat, gear, b.lining('gamb', -.02), b.hands('skin', .10)]
