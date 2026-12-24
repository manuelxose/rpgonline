"""Escarabajo trinchador (ASHES-MON-006, 1×2): it does not bite, it splits. The miners learned to tap the wall three times and wait for no answer."""
import matter as M
from bug import *

base = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .42, -.12)), Chest=('Pelvis', (0, .44, .16)), Neck=('Chest', (0, .42, .40)), Head=('Neck', (0, .41, .48)), Jaw=('Head', (0, .37, .58)), WeaponR=('Head', (0, .36, .90)), WeaponL=('Head', (0, .36, .90)), Ant1L=('Head', (.10, .46, .56)), Ant2L=('Ant1L', (.24, .54, .66)), Ant1R=('Head', (-.10, .46, .56)), Ant2R=('Ant1R', (-.24, .54, .66)))
BONES, LEGS, JP = stand(base, [((.17, .36, .24), (.40, .50, .42), (.40, .09, .60)), ((.21, .34, .02), (.46, .52, .04), (.48, .09, .06)), ((.19, .34, -.20), (.42, .54, -.44), (.44, .09, -.66))]); PLAN = 'beast'; TAIL = []; LASH = [['Ant1L', 'Ant2L'], ['Ant1R', 'Ant2R']]
STYLE = dict(step=.9, lunge=.46, rear=20, sway=.6, jaw=16, neck=0, lie=.22, roll=174, hop=False, lift=.10); FACE = (.46, .74); TURN = 32; POSTER = ('roar', .55, -36, 6)
def grooves(P): u = np.abs(P[:, 0]) / np.maximum(.10, .30 - .16 * np.clip((-P[:, 2] - .30) / .5, 0, 1)); return np.sin(u * 34)
black = M.chitin((.022, .021, .024), (.21, .20, .225), .3, .24); copper = M.chitin((.30, .125, .055), (.82, .47, .25), .35, .34)
def elytra(s): a = black.paint(s); g = step(-.2, .9, grooves(s.P)); return np.clip(a[0] * (.6 + .7 * g)[:, None] + M.C(.012, .020, .030) * (np.abs(s.N[:, 1]) * .8)[:, None], 0, 1), .20 + .30 * (1 - g), .15
MATS = dict(wing=M.Matter(elytra, lambda P: .0058 * grooves(P) + .0012 * noise(P, .03, 3), black.micro), black=black, copper=copper, dark=M.chitin((.10, .050, .030), (.42, .24, .14), .3, .45), blade=M.metal((.16, .15, .15), (.74, .70, .64), (.03, .025, .025), .24), eye=M.flat((.20, .035, .012), .10), bristle=M.hair((.24, .12, .05), (.66, .42, .20)), void=M.flat((.02, .012, .01), .7))


def pieces():
    rng = np.random.default_rng(6); legs = Piece('legs', .0052, (-.60, -.01, -.86), (.60, .68, .82), 13000, blend=.012)
    for i in range(3): leg(legs, JP, i, (.056, .043, .023), 'copper', 'dark', 'dark', .11, .022, 14, 6, .005, .034)
    body = Piece('body', .0060, (-.38, .16, -.78), (.38, .92, .50), 16000, blend=.02); E = ball((0, .43, -.20), (.300, .285, .50), euler(5)); body.add(both(E, half((0, -1, 0), (0, .36, 0))), 'wing', 'Pelvis').add(ball((0, .37, -.17), (.255, .13, .43)), 'dark', 'Pelvis', .012)
    body.cut(limb((0, .74, .16), (0, .62, -.72), .0065), .006, 'void')  # the seam
    for i in range(5): body.add(ball((0, .300 + .006 * i, .06 - .125 * i), (.205 - .016 * i, .05, .070)), 'dark', 'Pelvis', .004)
    T = ball((0, .455, .245), (.270, .220, .205), euler(-8)); body.add(T, 'black', 'Chest', .004); body.cut(path([(0, .68, .38), (0, .69, .24), (0, .66, .10)], [.004, .009, .004]), .012); body.cuts(path([(.10, .64, .37), (.17, .62, .24), (.13, .63, .11)], [.004, .010, .004]), .016)
    body.pair(path([(.225, .46, .33), (.275, .47, .42), (.265, .475, .50)], [.045, .030, .003]), 'black', 'Chest', .015).add(path([(0, .655, .30), (0, .735, .40), (0, .775, .52)], [.058, .038, .004], 8, ((1, 0, 0), .8)), 'black', 'Chest', .03)
    for i in range(90): a = rng.uniform(-1.2, 1.2); p = X(np.sin(a) * .262, .455 + np.cos(a) * .09 - .07, .10 + rng.uniform(-.015, .015)); d = unit(X(np.sin(a), .5, -.6 + rng.uniform(-.3, .3))); body.add(limb(p, p + d * rng.uniform(.03, .055), .0030, .0010), 'bristle', 'Chest')
    for i in range(7): z = -.62 + .15 * i; x = .26 * np.sqrt(max(1 - ((z + .2) / .5) ** 2, .1)); body.pair(limb((x, .40, z), (x + .03, .37, z - .03), .0055, .0015), 'bristle', 'Pelvis')
    head = Piece('head', .0046, (-.34, .18, .34), (.34, .66, 1.10), 12000, blend=.015); head.add(ball((0, .415, .50), (.150, .115, .135), euler(8)), 'black', 'Head').add(path([(0, .43, .55), (0, .385, .665)], [.092, .070], 4, ((1, 0, 0), 1.35)), 'black', 'Head', .02).pair(ball((.128, .425, .535), (.030, .036, .040)), 'eye', 'Head').pair(path([(.10, .475, .50), (.145, .465, .55), (.125, .430, .60)], [.012, .013, .008]), 'black', 'Head', .008)
    # the wedge: two jaws that close into one chisel
    for m in (1, -1):
        head.add(path([(.085 * m, .375, .635), (.170 * m, .372, .74), (.155 * m, .368, .87), (.016 * m, .360, 1.01)], [.050, .052, .040, .006], 10, ((0, 1, 0), .62)), 'black', 'Jaw', .008); head.add(path([(.105 * m, .372, .77), (.095 * m, .368, .87), (.010 * m, .360, 1.012)], [.018, .024, .005], 8, ((0, 1, 0), .30)), 'blade', 'Jaw', .003)
        for i, (z, x) in enumerate(((.735, .128), (.80, .112), (.865, .088))): head.add(path([(x * m, .370, z), ((x - .042) * m, .366, z + .012)], [.020 - .003 * i, .003]), 'blade', 'Jaw', .004)
        head.add(path([(.05 * m, .335, .63), (.06 * m, .29, .70), (.035 * m, .275, .74)], [.013, .010, .007]), 'copper', 'Jaw', .004); a, b = JP['Ant1L'] * (m, 1, 1), JP['Ant2L'] * (m, 1, 1); s = 'L' if m > 0 else 'R'; head.add(path([a, (a + b) / 2 + X(0, .02, 0), b], [.012, .0095, .0095]), 'copper', f'Ant1{s}', .003)
        for j in range(4): head.add(ball(b + X((.012 + .017 * j) * m, .002 - .010 * j, .012 + .019 * j), (.014, .008, .013)), 'copper', f'Ant2{s}', .004)
    for i in range(26): a = rng.uniform(-1, 1); p = X(a * .09, .355, .66 + rng.uniform(0, .015)); head.add(limb(p, p + X(a * .02, -.02, rng.uniform(.02, .04)), .0028, .0010), 'bristle', 'Head')
    return [legs, body, head]
