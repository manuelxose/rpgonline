"""El Eco de Seradyn (variant of REF-04): not her, but her voice repeated by water until it had a body. The same queen in silvered glass, already coming apart where no one is looking."""
from seradyn import *
import seradyn as Q

STYLE = {**Q.STYLE, 'sway': 1.7, 'step': 1.1}; TURN = -14; COLD = M.C(.34, .52, .95)
def drowned(base, tone, light, keep=.35, power=.5):
    def paint(s):
        a = base.paint(s); g = a[3] if len(a) > 3 else 0; rgb = a[0] * keep + M.mix(np.tile(M.C(*tone), (len(s.P), 1)), M.C(*light), np.clip(.35 + .7 * s.edge + .35 * M.fbm(s.P, .12, 4, 3), 0, 1)) * (1 - keep); w = np.abs(noise(s.P + .05 * noise(s.P, .15)[:, None], (.10, .05, .10), 9)); k = step(.06, .01, w); low = step(1.0, .1, s.P[:, 1]); return M.mix(rgb, M.C(.80, .90, 1.), .5 * k), .30 + .3 * s.cav + .08 * M.fbm(s.P, .05, 3, 8), .45, np.clip(g * .4 + ((.10 + .55 * k) * (.35 + .65 * low) * power + .25 * np.clip(s.edge, 0, 1) * power)[:, None] * COLD, 0, 1)
    return M.Matter(paint, base.relief, base.micro)
glass = {n: drowned(m, *{'skin': ((.42, .50, .62), (.86, .92, .98), .30, .45), 'hand': ((.42, .50, .62), (.86, .92, .98), .25, .55), 'lip': ((.20, .24, .36), (.40, .46, .62), .3, .3), 'veil': ((.12, .15, .22), (.52, .62, .78), .25, .55), 'gown': ((.10, .13, .20), (.46, .56, .74), .25, .60), 'hair': ((.16, .19, .27), (.62, .72, .86), .3, .4)}[n]) for n, m in Q.MATS.items() if n in ('skin', 'hand', 'lip', 'veil', 'gown', 'hair')}
MATS = {**Q.MATS, **glass, 'eye': M.glow((.72, .88, 1.), .95), 'black': M.metal((.34, .40, .50), (.80, .88, 1.), (.06, .08, .12), .20), 'gem': M.crystal((.10, .20, .42), (.78, .92, 1.), (.26, .46, .90), .9), 'gold': M.metal((.50, .54, .60), (.92, .95, 1.), (.08, .10, .14), .16), 'shard': M.crystal((.30, .38, .50), (.94, .98, 1.), (.20, .34, .62), .55)}


def pieces():
    out = Q.pieces(); rng = np.random.default_rng(44); by = {p.name: p for p in out}; gown, veil_ = by['gown'], by['veil']
    for i in range(46):  # it breaks from the hem upward
        a = rng.uniform(-2.7, 2.7); y = .015 + .52 * rng.random() ** 2.1; r = .30 - .22 * y; gown.cut(gem(V(np.sin(a) * r, y, np.cos(a) * r - .03), rng.normal(size=3), rng.uniform(.018, .052), .07, .06, 4 + i % 3, .4, i))
    for i in range(18): a = rng.uniform(1.0, 5.3); y = .42 + .45 * rng.random() ** 1.6; veil_.cut(gem(V(np.sin(a) * .27, y, np.cos(a) * .27 - .05), rng.normal(size=3), rng.uniform(.016, .042), .06, .05, 4 + i % 3, .4, i))
    sh = Piece('shards', .0036, (-.62, .01, -.62), (.62, 1.95, .56), 5200, blend=.02); sh.least = 8
    for i in range(54):  # what came off still keeps its place in the air
        a = i * 2.399; y = .05 + .62 * rng.random() ** 1.5; r = .34 - .16 * y + rng.uniform(.0, .13); c = V(np.sin(a) * r, y, np.cos(a) * r - .05); s = rng.uniform(.012, .034); u_ = unit(rng.normal(size=3)); n_ = unit(np.cross(u_, rng.normal(size=3))); sh.add(plate([(-s * rng.uniform(.3, .7), -s * .8), (s * rng.uniform(.4, .8), -s * rng.uniform(.3, 1.)), (s * rng.uniform(.1, .5), s * rng.uniform(.4, .9)), (-s * rng.uniform(.0, .3), s * rng.uniform(1.4, 2.4))], c, u_, n_, .0085, .35), 'shard', 'Skirt' if y < .5 else 'Cape')  # slivers of a broken mirror, not stones
    for i in range(11): t = -1.25 + i * .25; c = V(np.sin(t) * .30, HC[1] + .07 + np.cos(t) * .19, HC[2] - .11 - .02 * (i % 2)); sh.add(gem(c, V(np.sin(t), np.cos(t), -.2), .014 + .006 * (i % 2), .085 + .03 * (i % 2), .05, 4, .25, i), 'shard', 'Head')  # a broken mirror for a halo
    return [*out, sh]
