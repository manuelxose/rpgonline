"""Seradyn en la Procesión (variant of REF-04): carried to the pit in full mourning. A train of ribbons, one for every name the Hollow has kept, and candles that burn downward."""
from seradyn import *
import seradyn as Q

STYLE = {**Q.STYLE, 'sway': .7, 'step': 1.25}; TURN = 20
def strips(P):
    """Which ribbon of the train a point belongs to, and how far from its middle."""
    a = np.arctan2(P[:, 0], P[:, 2]) % (2 * np.pi) / np.pi; u = (a - .62) / .76 * 11; n = np.round(u); return n, (u - n) * .2170 * np.hypot(P[:, 0], P[:, 2])
def names(P):
    """A name every hand's breadth, down the middle of each ribbon."""
    n, x = strips(P); y = P[:, 1] + .031 * n + np.where(P[:, 1] < .06, -P[:, 2], 0) * 1.; r = np.floor(y / .066); v = (y % .066) - .033; wide = .0165 + .0065 * np.sin(r * 5.3 + n * 2.1); u = x * 1000 + 40 * np.sin(r * 9.1 + n * 4.7)
    stroke = np.maximum(step(.15, .45, np.sin(u * .95 + 1.7 * np.sin(u * .33 + r))), step(.0030, .0018, np.abs(v - .0065 * np.sin(u * .45 + r)))); return step(.0125, .0105, np.abs(v)) * step(wide + .002, wide - .001, np.abs(x)) * stroke
def script(s): rgb, r, m = band.paint(s); t = names(s.P); n, x = strips(s.P); rgb = rgb * (.80 + .20 * np.sin(n * 4.4))[:, None]; rgb = M.mix(rgb, M.C(.14, .12, .10), .75 * step(.024, .036, np.abs(x)) + .35 * step(.14, .0, s.P[:, 1])); return M.mix(rgb, M.C(.20, .018, .03), np.clip(1.0 * t, 0, 1) * .88), r, m
band = M.cloth((.52, .47, .39), (.80, .75, .65), .004, .55)
MATS = {**Q.MATS, 'gown': M.cloth((.040, .036, .044), (.13, .12, .145), .006, .35, Q.gown_trim), 'veil': M.cloth((.034, .030, .038), (.12, .11, .135), .005, .2, Q.veil_trim), 'ribbon': M.Matter(script, None, band.micro), 'wax': M.skin((.72, .66, .56), (.70, .60, .46), (.42, .34, .28)), 'flame': M.glow((.62, .40, 1.), 1.), 'iron': M.iron(.25, (.13, .125, .14), .8)}


def pieces():
    out = Q.pieces(); rng = np.random.default_rng(12); tr = Piece('names', .0042, (-.66, .0, -.98), (.66, NY + .04, .12), 10500, blend=.03)
    C = curve([(r, y, 0) for r, y in ((.158, NY - .07), (.212, NY - .34), (.282, .62), (.372, .30), (.440, .105), (.530, .017), (.640, .012), (.800, .012))], 4)[:, :2].astype(F)
    def train(x, y, z):  # one ribbon to each bearer: strips of linen that fall, turn at the floor and trail behind
        x, y, z = (np.broadcast_to(e, np.broadcast_shapes(np.shape(x), np.shape(y), np.shape(z))).astype(F) for e in (x, y, z)); n = np.clip(np.round((np.arctan2(x, z) % F(2 * np.pi) / F(np.pi) - F(.62)) / F(.76) * 11), 0, 11).astype(F); a = F(np.pi) * (F(.62) + F(.76 / 11) * n); s, c = np.sin(a), np.cos(a)
        back = np.maximum(-c, 0); r = x * s + z * c - F(.045) * back * step(NY - .15, .55, y); t = x * c - z * s + F(.010) * np.sin(y * 8 + n * F(2.3)) * step(NY - .1, .7, y); r = r + F(.006) * np.sin(y * 13 + n * F(1.7) + t * 30) * step(.05, .25, y); d = np.full(r.shape, FAR, F)
        for p, q in zip(C, C[1:]): e = q - p; w = np.clip(((r - p[0]) * e[0] + (y - p[1]) * e[1]) / F(e @ e), 0, 1); d = np.minimum(d, np.hypot(r - p[0] - w * e[0], y - p[1] - w * e[1]))
        end = F(.50) + F(.17) * back + F(.045) * (n % 3) + F(.012) * np.sin(t * 160 + n); wide = np.interp(y, [.1, .7, NY - .1], [.0400, .0330, .0170]).astype(F); return np.maximum(np.maximum(d - F(.0046), np.abs(t) - wide), r - end) * F(.8)
    tr.add(Prim((-.64, .002, -.96), (.64, NY - .05, .10), train), 'ribbon')
    by = {p.name: p for p in out}; gown = by['gown']
    for a in (-.98, -.62, .62, .98):  # and four in front, over the breast
        o = V(np.sin(a), 0, np.cos(a)); t = V(np.cos(a), 0, -np.sin(a)); w = rng.uniform(-.012, .012); hem_ = rng.uniform(.10, .34); tr.add(path([gown.fall(V(0, y, 0) + o * .6 + t * w * (-1) ** j, -o, .6) + o * .013 for j, y in enumerate((NY - .07, NY - .22, NY - .38, .70, .52, hem_ + .12, hem_))], [.016, .024, .027, .029, .031, .032, .030], 6, (o, .20)), 'ribbon', None, .002)
    for i in range(5): a = np.pi * (.78 + .11 * i); tr.add(ball(V(np.sin(a) * .150, NY - .075, np.cos(a) * .150 - .01), .017), 'gold', 'Chest', .003)
    top, low = NY - .1, .1
    def w(P): t = np.clip((top - P[:, 1]) / (top - low), 0, 1); c = step(.05, .40, t); h = step(.5, 1., t); lies = step(.26, .06, P[:, 1]); return dict(Chest=1 - c, Cape=c * (1 - h), Hem=c * h * (1 - lies), Root=c * h * lies)
    tr.weigh = w; cd = Piece('candles', .0032, (-.46, NY - .10, -.30), (.46, HC[1] + .42, .02), 5600, 'Chest', blend=.01); o = V(0, NY + .02, -.15)
    cd.add(path([V(np.sin(t) * .37, NY + .06 + .285 * np.cos(t * .62) - .06, -.175 - .02 * np.cos(t)) for t in np.linspace(-1.75, 1.75, 24)], .0088, 3), 'iron').add(path([V(0, NY - .08, -.10), V(0, NY + .0, -.165), V(0, NY + .28, -.19)], .010), 'iron', None, .006)
    for i in range(9):  # a branch of candles borne behind the head
        t = -1.6 + .4 * i; p = V(np.sin(t) * .37, NY + .06 + .285 * np.cos(t * .62) - .06, -.175 - .02 * np.cos(t)); L = (.075, .110, .092)[i % 3]; cd.add(ball(p + (0, .006, 0), (.022, .009, .022)), 'gold', None, .003).add(limb(p, p + (0, L, 0), .0125, .0115), 'wax', None, .003).add(path([p + (0, L, 0), p + (.002, L + .020, 0), p + (0, L + .050, 0)], [.0075, .0088, .001]), 'flame')
        for q in range(4): e = q * 1.57 + i; cd.add(path([p + V(np.cos(e) * .0115, L * .9, np.sin(e) * .0115), p + V(np.cos(e) * .013, L * .9 - rng.uniform(.02, .05), np.sin(e) * .013)], [.0036, .0048]), 'wax', None, .003)
    return [*out, tr, cd]
