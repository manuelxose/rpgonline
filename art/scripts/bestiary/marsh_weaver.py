"""Tejedora de la marisma (ASHES-MON-022, 1×2): it carries the reedbed on its back and sits down wherever it wants a shore."""
import matter as M
from bug import *

base = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .42, .04)), Chest=('Pelvis', (0, .42, .10)), Neck=('Chest', (0, .43, .26)), Head=('Neck', (0, .43, .31)), Jaw=('Head', (0, .42, .37)), WeaponR=('Jaw', (-.03, .28, .44)), WeaponL=('Jaw', (.03, .28, .44)), Abd1=('Pelvis', (0, .46, -.10)), Abd2=('Abd1', (0, .52, -.34)))
BONES, LEGS, JP = stand(base, [((.10, .41, .20), (.26, .74, .46), (.27, .09, .76)), ((.12, .41, .12), (.40, .76, .22), (.46, .09, .34)), ((.12, .41, .03), (.40, .78, -.08), (.47, .09, -.20)), ((.10, .41, -.05), (.30, .78, -.40), (.36, .09, -.72))])
PLAN = 'beast'; TAIL = ['Abd1', 'Abd2']; STYLE = dict(step=.95, lunge=.30, rear=24, sway=.55, jaw=32, lie=.18, roll=172, hop=False, lift=.13); FACE = (.50, .70); TURN = 24; POSTER = ('roar', .6, -34, 6)
moss = lambda P: step(.0, .5, fbm(P, .07, 4, 3)); skin = M.slime((.12, .14, .095), (.42, .44, .28), (.08, .15, .05), .5)
def shell(s): a = skin.paint(s); b = step(.25, .05, np.abs(np.sin(np.linalg.norm(s.P - V(0, .42, .1), axis=1) * 34) + .2 * noise(s.P, .03, 4))); return M.mix(a[0], M.C(.055, .048, .035), .55 * b), a[1], 0
reed_ = M.straw((.24, .23, .11), (.62, .58, .34))
def silk(s): x = noise(s.P, (.006, .03, .006), 3); return M.mix(M.C(.20, .28, .16), M.C(.66, .74, .52), np.clip(.45 + .4 * x + .4 * s.edge, 0, 1)), .18, 0
MATS = dict(shell=M.Matter(shell, skin.relief, skin.micro), web=M.flesh((.32, .36, .22), (.24, .20, .11), (.52, .56, .38), .5), reed=M.Matter(lambda s: (lambda a: (M.mix(a[0], M.C(.11, .16, .07), .6 * step(.62, .42, s.P[:, 1]) * moss(s.P)), a[1], 0))(reed_.paint(s)), reed_.relief, reed_.micro), silk=M.Matter(silk), pale=M.flesh((.50, .48, .34), (.30, .22, .12), (.68, .66, .48), .6), fang=M.horn((.05, .07, .03), (.42, .44, .22)), eye=M.Matter(lambda s: (np.tile(M.C(.015, .02, .015), (len(s.P), 1)), .06, 0., np.tile(M.C(.05, .16, .06), (len(s.P), 1)))), head=M.wood((.13, .075, .045), (.34, .21, .13)), void=M.flat((.02, .02, .015), .6))


def pieces():
    rng = np.random.default_rng(22); legs = Piece('legs', .0052, (-.66, -.01, -.96), (.66, .92, .98), 17000, blend=.014)
    for i in range(4):
        leg(legs, JP, i, (.036, .029, .017), 'shell', 'pale', 'fang', .02, .035, 8, 2, .005, .045); f = JP[f'Foot{i}L']; o = unit((f - JP[f'Hip{i}L']) * (1, 0, 1)); sd = np.cross((0, 1, 0), o); b = f'Foot{i}L'; tips = []
        for a in (-52, -18, 18, 52): d = rot((0, 1, 0), a) @ o; e = f * (1, 0, 1) + d * .145 + X(0, .010, 0); legs.pair(path([f - X(0, .02, 0), f * (1, .3, 1) + d * .06 + X(0, .022, 0), e], [.013, .010, .004]), 'shell', b, .004); tips.append(e)
        for p, q_ in zip(tips, tips[1:]): legs.pair(tri(f - X(0, .035, 0), p, q_, .0075), 'web', b)  # it walks on the scum of the water
    body = Piece('body', .0042, (-.24, .18, -.14), (.24, .62, .58), 12000, blend=.02); body.add(ball((0, .43, .10), (.135, .085, .17)), 'shell', 'Chest').add(ball((0, .445, .275), (.090, .078, .085)), 'shell', 'Head', .03).add(ball((0, .37, .08), (.095, .05, .13)), 'pale', 'Chest', .02); body.cut(ball((0, .52, .06), (.012, .03, .05)), .02)
    for a in (30, 70, 110, 150): d = euler(0, a) @ X(0, 0, 1); body.cuts(limb(X(0, .515, .08) + d * .04, X(0, .465, .08) + d * .14, .004, .009), .014)
    for x, y, z, r in ((.024, .482, .350, .0195), (.060, .492, .325, .015), (.030, .515, .318, .012), (.082, .465, .300, .010)): body.pair(ball((x, y, z - .004), r * 1.35), 'shell', 'Head', .008).pair(ball((x * 1.02, y + r * .1, z + r * .55), r), 'eye', 'Head')
    body.pair(path([(.036, .42, .345), (.046, .40, .42), (.045, .34, .45)], [.036, .038, .024]), 'shell', 'Jaw', .01).pair(path([(.045, .34, .45), (.042, .285, .455), (.020, .24, .41)], [.017, .012, .002]), 'fang', 'Jaw', .003).pair(path([(.078, .40, .32), (.150, .45, .40), (.140, .33, .50), (.120, .27, .51)], [.018, .0185, .015, .011]), 'shell', 'Head', .006)
    for i in range(60): p = body.fall(X(rng.uniform(-.10, .10), .62, rng.uniform(-.0, .30)), (0, -1, 0)); d = unit(X(p[0] * 5, 1, rng.uniform(-.9, .3))); body.add(limb(p - d * .01, p + d * rng.uniform(.02, .045), .0030, .0010), 'reed', 'Chest' if p[2] < .2 else 'Head')
    # the abdomen: a raft of reeds bound with its own silk
    ab = Piece('juncos', .0056, (-.44, .16, -.98), (.44, 1.26, .06), 18000, blend=.012); c = X(0, .54, -.36); ab.add(ball(c, (.215, .195, .30), euler(10)), 'pale', 'Abd2').add(ball((0, .46, -.11), (.07, .065, .07)), 'shell', 'Abd1', .04)
    for i in range(64):
        a = rng.uniform(-2.3, 2.3); z0, z1 = c[2] + rng.uniform(.10, .27), c[2] - rng.uniform(.18, .42); s0, s1 = [np.sqrt(max(1 - ((z - c[2]) / .33) ** 2, .06)) for z in (z0, max(z1, c[2] - .30))]; r = rng.uniform(1.0, 1.10); o = X(np.sin(a) * .222, np.cos(a) * .20, 0) * r; k = rng.uniform(.010, .017); up = max(np.cos(a), 0) * rng.uniform(0, .10)
        ab.add(path([c * (1, 1, 0) + o * s0 + X(0, .02, z0), c * (1, 1, 0) + o * 1.02 + X(0, 0, c[2]), c * (1, 1, 0) + o * s1 + X(rng.uniform(-.03, .03), up, z1)], [k * .9, k, k * .55], 6), 'reed', 'Abd2', .003)
    for i in range(20):  # those that still stand, some with their seed heads
        x, z = rng.uniform(-.15, .15), c[2] + rng.uniform(-.22, .16); p = X(x, .69, z); h = rng.uniform(.18, .46); t = p + X(x * .6 + rng.uniform(-.05, .05), h, rng.uniform(-.14, .02)); m = (p + t) / 2 + X(0, .03, .02); ab.add(path([p - X(0, .05, 0), m, t], [.0105, .0090, .0060]), 'reed', 'Abd2', .003)
        if i % 3 == 0: d = unit(t - m); ab.add(limb(t - d * .02, t + d * .075, .0205), 'head', 'Abd2').add(limb(t + d * .07, t + d * .13, .006, .002), 'reed', 'Abd2')
        elif i % 3 == 1: d = unit(t - m); ab.add(path([t - d * .10, t - d * .02 + X(.06 * np.sign(x + .01), .02, 0), t + X(.12 * np.sign(x + .01), -.05, 0)], [.010, .0135, .002], 5, ((0, 1, .4), .28)), 'reed', 'Abd2')
    E = ball(c, (.243, .222, .335), euler(10))
    for i in range(7): n = unit(rng.normal(size=3) * (.7, .7, 1.5)); o = c + n * rng.uniform(-.09, .09); w = rng.uniform(.008, .015); ab.add(both(less(grow(E, .007), grow(E, -.010)), both(half(n, o + n * w), half(-n, o - n * w))), 'silk', 'Abd2', .003)
    for i in range(3): p = X((-.05, .05, 0)[i], .50 - .02 * i, c[2] - .31); ab.add(limb(p, p + X(p[0] * .4, -.04, -.07), .026, .010), 'shell', 'Abd2', .012)
    for i in range(12): a = rng.uniform(1.2, 5.1); p = c + X(np.sin(a) * .20, np.cos(a) * .18, rng.uniform(-.24, .2)); L = rng.uniform(.10, .26); L = min(L, p[1] - .19); ab.add(path([p, p - X(-.012, L * .5, 0), p - X(0, L, 0)], [.0090, .0062, .0085]), 'silk', 'Abd2', .005)
    return [legs, body, ab]
