"""The caldera's own tileable materials: basalt, scoria, obsidian, lava, charred oak, forged iron, old bronze, dressed basalt, worn limestone.
    python art/scripts/caldera/materials.py [name ...] [--sheet]
Each begins as a height field; its colour, roughness and occlusion are read off that relief. Nothing here comes from another picture."""
import sys

from lab import *

N = 2048


def basalt():
    """Four units. Dense lava rock: blocks parted by cooling cracks, flaked faces, pits, a breath of copper and ash on what stands proud."""
    e, _, w = plates(N, N, 4, 11, .98, .30, 1); e2, _, w2 = plates(N, N, 15, 23, .98, .30, 1)
    big, mid, fine = field(N, N, 4, 1, 6, False, .5, 1), field(N, N, 11, 2, 6, True, .5, 1), field(N, N, 60, 3, 4, False, 0, 1)
    flake = np.round((field(N, N, 7, 5, 5, False, .8, 1) * 3 + w * 2) * 3) / 3; flake = blur(flake.astype(F), 1.6)
    pits, _, pw = plates(N, N, 90, 31, .9, .2, 1); pits = step(.34, .5, pits) * (pw > .72)
    crack = (1 - step(0, .02 + .05 * w, e + fine * .012)) * step(-.25, .12, field(N, N, 6, 29, 4, False, .4, 1)); hair = (1 - step(0, .045, e2 + fine * .02)) * (w2 > .45)
    h = big * 34 + (w - .5) * 26 + mid * 11 + flake * 8 + fine * 3.2 - crack * 11 - hair * 3 - pits * 7
    ao = buried(h, (3, 10, 36), (.05, .035, .018)); edge = proud(h, 5, .09)
    v = np.clip(.42 + big * .55 + (w - .5) * .35 + fine * .20 + mid * .16, 0, 1)
    c = ramp(v, (0, '#1c1f22'), (.35, '#2b3035'), (.62, '#40474d'), (.85, '#58626a'), (1, '#777b79'))
    rust = step(.18, .52, field(N, N, 5, 41, 5, False, .8, 1)) * step(.1, .5, mid); c = mix(c, hexa('#5c4232'), rust * .42)
    c = mix(c, hexa('#808a90'), edge * .55); c = mix(c, hexa('#8b8378'), step(.30, .62, field(N, N, 9, 47, 5, False, .6, 1)) * step(-.1, .3, fine) * .22)
    save('basalt', c * (.35 + .65 * ao[..., None]), h, .86 - edge * .20 + pits * .1 + fine * .10 - rust * .08, ao, .5 + h / 160)


def scoria():
    """Three units. Porous slag from beside the lava: bubbles of every size, sharp between them, rust-red where it cooled slowly."""
    big, fine = field(N, N, 4, 7, 6, False, .6, 1), field(N, N, 70, 8, 4, False, 0, 1); h = big * 40 + fine * 3; holes = np.zeros((N, N), F)
    for per, s, share, deep in ((9, 51, .45, 30), (22, 52, .55, 17), (52, 53, .62, 9), (110, 54, .6, 4.5)):
        _, d, w = plates(N, N, per, s, .85, .35, 1); r = .16 + .30 * np.mod(w * 7.3, 1); k = np.clip(1 - (d / r) ** 2, 0, 1) ** .5 * (w < share); h -= k * deep; h += np.exp(-((d - r) / .05) ** 2) * (w < share) * deep * .16; holes = np.maximum(holes, k)
    ao = buried(h, (3, 10, 30), (.06, .04, .02)); edge = proud(h, 4, .10); v = np.clip(.42 + big * .7 + fine * .25, 0, 1)
    c = ramp(v, (0, '#141213'), (.4, '#231e1d'), (.7, '#3a2c27'), (1, '#5a4034')); c = mix(c, hexa('#74503c'), edge * .5); c = mix(c, hexa('#0b0a0a'), holes * .55)
    save('scoria', c * (.3 + .7 * ao[..., None]), h, .93 - edge * .12, ao, .5 + h / 160)


def obsidian():
    """Three units. Volcanic glass: broad shells where it broke, their ripples, and hardly any colour but what it mirrors."""
    e, d, w = plates(N, N, 7, 61, .95, .35, 1); fine = field(N, N, 30, 62, 5, False, .4, 1)
    rip = np.sin(d * (22 + 16 * w) + fine * 2.6) * np.exp(-d * 2.2); h = (d * d * 60 * np.where(w > .5, 1, -.7) + rip * 1.1 + fine * .5) + (w - .5) * 22 - (1 - step(0, .012, e)) * 3
    ao = buried(h, (4, 16), (.03, .015)); edge = (1 - step(0, .03, e)) * step(.05, .5, field(N, N, 9, 66, 5, False, .5, 1)); c = ramp(np.clip(.35 + w * .3 + fine * .35, 0, 1), (0, '#08090b'), (.6, '#121419'), (1, '#242832')); c = mix(c, hexa('#565e66'), edge * .3)
    save('obsidian', c, h, .13 + fine * .10 + edge * .35 + step(.3, .7, field(N, N, 8, 65, 4, False, .4, 1)) * .3, ao, .5 + h / 160)


def lava():
    """Eight units. Crust and what is under it. Colour: the cold skin, its heat in alpha (0 stone, 1 white hot); the relief is that of plates with rolled edges and ropes of skin between."""
    n = N; e, d, w = plates(n, n, 6, 71, .95, .85, 1); e2, _, w2 = plates(n, n, 16, 72, .9, .8, 1); big, fine = field(n, n, 3, 73, 5, False, .7, 1), field(n, n, 48, 74, 5, False, .3, 1)
    bend = field(n, n, 5, 75, 4, False, .9, 1); rope = np.sin((bend * 9 + e * 5) * 6.283 + fine * 1.1); rope = np.sign(rope) * np.abs(rope) ** .7; ropy = step(-.05, .3, field(n, n, 5, 76, 4, False, .5, 1))
    wide = .05 + .17 * np.clip(big * 1.3 + .32, 0, 1); gap = 1 - step(wide * .25, wide, e + fine * .035); crazed = (1 - step(.0, .055 + .03 * w2, e2 + fine * .03)) * step(.35, .75, w2 + big)
    roll = np.exp(-((e - wide - .05) / .055) ** 2)
    h = (step(wide * .4, wide + .22, e) * 34 + roll * 13 + rope * ropy * 5.5 + (w - .5) * 12 + fine * 5 + big * 10) * (1 - gap * .8) - crazed * 8
    heat = np.clip(gap * (.62 + .5 * np.exp(-(e / (wide * .55)) ** 2)) + crazed * .42 * (1 - gap) + np.exp(-np.clip(e - wide * .8, 0, None) / .05) * .20, 0, 1)
    spat = field(n, n, 26, 77, 4, True, .5, 1); heat = np.clip(heat - gap * step(.45, .85, spat) * .34 * (e > wide * .3), 0, 1)  # rags of skin adrift on the melt
    ao = buried(h, (4, 14), (.03, .018)); edge = proud(h, 5, .06); v = np.clip(.40 + big * .3 + fine * .4 + rope * ropy * .12 + (w - .5) * .25, 0, 1)
    c = ramp(v, (0, '#0c0b0c'), (.45, '#1a1819'), (.8, '#2f2c2d'), (1, '#4b4745')); c = mix(c, hexa('#6b625c'), edge * .5); c = mix(c, hexa('#4a2016'), np.exp(-np.clip(e - wide, 0, None) / .09) * .5)
    save('lava', c * (.4 + .6 * ao[..., None]), h, .82 - edge * .22 - rope * ropy * .05, ao, blur(heat.astype(F), .8), q=92)


def oak():
    """One beam's width across, four times that along (down the picture). Fire-hardened: split along the grain, checked across it, silver where feet have been."""
    n, m = 2048, 1024; y, x = np.mgrid[0:n, 0:m].astype(F); x /= m; y /= n
    wav = field(n, m, 3, 81, 4, False, .3, 1); g = np.sin((x * 9 + wav * 1.6) * 6.283) * .5 + field(n, m, 24, 82, 4, False, 0, .125) * 1.2; line = field(n, m, 64, 83, 4, False, 0, .0625)
    split = step(.52, .75, field(n, m, 10, 84, 5, True, .2, .1)); e, _, w = plates(n, m, 14, 85, .9, .3, 1); check = (1 - step(0, .06, e)) * step(.05, .4, field(n, m, 4, 86, 4, False, .4, 1))
    h = g * 7 + line * 7 - split * 26 - check * 9; ao = buried(h, (2, 8, 20), (.06, .04, .02)); edge = proud(h, 4, .10); char = step(-.12, .28, field(n, m, 3, 87, 5, False, .6, 1))
    c = ramp(np.clip(.45 + g * .22 + line * .35, 0, 1), (0, '#1d130d'), (.45, '#3a2819'), (.75, '#5c432c'), (1, '#7d6649')); c = mix(c, hexa('#8b7f6e'), edge * .5 * (1 - char)); c = mix(c, hexa('#0f0c0b'), char * .72)
    save('oak', c * (.3 + .7 * ao[..., None]), h, .84 - edge * .15 + char * .06, ao, .5 + h / 120)


def iron():
    """Two units. Forged: hammer marks, scale that has lifted, rust in the hollows, bare where chain rubs chain."""
    e, d, w = plates(N, N, 22, 91, .98, .5, 1); big, fine = field(N, N, 5, 92, 6, False, .6, 1), field(N, N, 80, 93, 3, False, 0, 1); scale = step(.02, .12, field(N, N, 9, 94, 6, False, .7, 1))
    h = blur(((d * d - .1) * 16 * step(-.2, .2, field(N, N, 6, 96, 4, False, .5, 1))).astype(F), 7) + scale * 7 + big * 12 + fine * 2.6; ao = buried(h, (3, 12), (.05, .03)); edge = proud(h, 5, .10); rust = np.clip(step(.0, .35, field(N, N, 7, 95, 6, False, .7, 1)) * (1.1 - scale * .7), 0, 1)
    c = ramp(np.clip(.4 + big * .5 + fine * .2, 0, 1), (0, '#1b1b1d'), (.6, '#333337'), (1, '#56585c')); c = mix(c, hexa('#4d2a18'), rust * .75); c = mix(c, hexa('#7f4a26'), rust * step(.2, .6, fine) * .5); c = mix(c, hexa('#9a9ca0'), edge * .6 * (1 - rust))
    save('iron', c * (.4 + .6 * ao[..., None]), h, .42 + rust * .42 + fine * .08 - edge * .12, ao, 1 - rust * .85)


def bronze():
    """Two units. Brown bronze under verdigris; the alpha is how much of it is still metal."""
    big, fine = field(N, N, 5, 101, 6, False, .7, 1), field(N, N, 60, 102, 4, False, 0, 1); drip = field(N, N, 12, 103, 5, False, .3, .25); pat = np.clip(step(-.06, .34, big * .8 + drip * .5 + fine * .12), 0, 1)
    h = big * 8 + pat * 5 + fine * 3; ao = buried(h, (3, 12), (.05, .03)); edge = proud(h, 5, .14)
    c = ramp(np.clip(.45 + big * .4 + fine * .3, 0, 1), (0, '#2a1a10'), (.5, '#5a3e29'), (1, '#8f6242')); c = mix(c, ramp(np.clip(.5 + fine * .5 + drip * .4, 0, 1), (0, '#26352f'), (.6, '#44594f'), (1, '#73857a')), pat * .7); c = mix(c, hexa('#d2a566'), edge * .5)
    save('bronze', c * (.45 + .55 * ao[..., None]), h, .36 + pat * .46 + fine * .06, ao, 1 - pat * .9)


def dressed():
    """Three units. Basalt as masons left it: the furrows of the point, a smoother draft worn into it, soot, knocks."""
    big, fine = field(N, N, 4, 111, 6, False, .6, 1), field(N, N, 64, 112, 4, False, 0, 1); a = field(N, N, 6, 113, 4, False, .3, 1); y, x = np.mgrid[0:N, 0:N].astype(F) / N
    tool = np.sin((x * 40 + y * 26 + a * 2.2) * 6.283) * step(-.25, .25, field(N, N, 7, 114, 4, False, .4, 1)); e, d, w = plates(N, N, 34, 115, .95, .4, 1); chip = np.clip(1 - d / .42, 0, 1) * (w > .86); pit = step(.35, .6, field(N, N, 90, 116, 3, True, 0, 1))
    h = big * 16 + tool * 3.4 + fine * 3.6 - chip * 16 - pit * 3; ao = buried(h, (3, 10, 30), (.05, .035, .02)); edge = proud(h, 5, .11)
    c = ramp(np.clip(.46 + big * .55 + fine * .28 + a * .15, 0, 1), (0, '#1d1f22'), (.4, '#2e3236'), (.7, '#43484b'), (1, '#605f5a')); c = mix(c, hexa('#7a7469'), edge * .45); c = mix(c, hexa('#54483c'), step(.05, .5, field(N, N, 5, 117, 5, False, .7, 1)) * .4)
    save('dressed', c * (.4 + .6 * ao[..., None]), h, .80 - edge * .14 + pit * .08, ao, .5 + h / 120)


def worn():
    """Three units. The pale stone of the archive: close-grained, yellowed by hands and lamps, chipped, with shells in it."""
    big, fine = field(N, N, 4, 121, 6, False, .6, 1), field(N, N, 70, 122, 4, False, 0, 1); bed = field(N, N, 9, 123, 5, False, .2, 3); e, d, w = plates(N, N, 40, 124, .95, .4, 1); chip = np.clip(1 - d / .4, 0, 1) * (w > .88); e2, _, w2 = plates(N, N, 6, 125, .9, .6, 2); vein = (1 - step(0, .02, e2)) * (w2 > .5)
    h = big * 13 + bed * 6 + fine * 3.4 - chip * 15 - vein * 8; ao = buried(h, (3, 10, 30), (.05, .035, .02)); edge = proud(h, 5, .11)
    c = ramp(np.clip(.5 + big * .5 + bed * .25 + fine * .25, 0, 1), (0, '#4a4238'), (.4, '#72695b'), (.7, '#8f8572'), (1, '#b0a58d')); c = mix(c, hexa('#c2b69c'), edge * .4); c = mix(c, hexa('#4c3a29'), step(.05, .5, field(N, N, 5, 127, 5, False, .7, 1)) * .4)
    save('worn', c * (.45 + .55 * ao[..., None]), h, .74 - edge * .10 + fine * .06, ao, .5 + h / 120)


def ash():
    """Three units. Fine grey ash: wind ripples, flakes of what burned, a crust that has cracked where it got wet."""
    big, fine, bend = field(N, N, 4, 131, 6, False, .7, 1), field(N, N, 120, 132, 3, False, 0, 1), field(N, N, 5, 133, 4, False, .4, 1); y, x = np.mgrid[0:N, 0:N].astype(F) / N
    rip = np.sin((y * 34 + x * 6 + bend * 5) * 6.283) * step(-.2, .3, field(N, N, 5, 134, 4, False, .4, 1)); e, d, w = plates(N, N, 60, 135, .95, .3, 1); flake = (d < .20 + .2 * (w - .9)) * (w > .90); e2, _, w2 = plates(N, N, 13, 136, .95, .3, 1); crack = (1 - step(0, .04, e2)) * step(.1, .4, big)
    h = big * 16 + rip * 2.6 + fine * 2.6 + flake * 4 - crack * 7; ao = buried(h, (3, 12), (.05, .03)); v = np.clip(.5 + big * .5 + rip * .10 + fine * .30, 0, 1)
    c = ramp(v, (0, '#2c2f33'), (.5, '#4c5259'), (1, '#7c8186')); c = mix(c, hexa('#17181a'), flake * (w > .95) * .55); c = mix(c, hexa('#8d8f8e'), flake * (w <= .95) * .3)
    save('ash', c * (.5 + .5 * ao[..., None]), h, .96 + fine * .03, ao, .5 + h / 100)


def ashlar():
    """Two units and a half. The archive's walls: a warm grey tuff that takes a fine chisel, darkened upwards by two centuries of lamps, its salts in pale blooms."""
    big, fine, a = field(N, N, 3, 141, 6, False, .7, 1), field(N, N, 100, 142, 4, False, 0, 1), field(N, N, 5, 143, 4, False, .3, 1); y, x = np.mgrid[0:N, 0:N].astype(F) / N; e, d, w = plates(N, N, 26, 144, .95, .4, 1)
    comb = np.sin((x * 86 - y * 12 + a * 1.6) * 6.283) * step(-.3, .2, field(N, N, 6, 145, 4, False, .4, 1)); clast = np.clip(1 - d / .5, 0, 1) * (w > .74); hole = step(.30, .52, field(N, N, 46, 146, 4, True, .1, 1)); salt = step(.10, .5, field(N, N, 4, 147, 6, False, .8, 1))
    h = big * 12 + comb * 2.0 + fine * 3.2 + clast * 5 - hole * 10; ao = buried(h, (3, 9, 28), (.06, .04, .02)); edge = proud(h, 4, .12); c = ramp(np.clip(.5 + big * .5 + fine * .3 + a * .2, 0, 1), (0, '#3a342e'), (.4, '#5a5147'), (.7, '#786c5d'), (1, '#988a76'))
    c = mix(c, hexa('#3b3835'), clast * .55); c = mix(c, hexa('#a79c89'), salt * .30); c = mix(c, hexa('#9c8f7b'), edge * .35); save('ashlar', c * (.4 + .6 * ao[..., None]), h, .86 - edge * .08 + fine * .05, ao, .5 + h / 100)


def walnut():
    """Laid as the oak is. Shelf wood: dark, close, oiled by sleeves; cathedral figure, a scratch here and there."""
    n, m = 2048, 1024; y, x = np.mgrid[0:n, 0:m].astype(F); x /= m; y /= n; wav = field(n, m, 2, 151, 4, False, .5, .5); ring = np.sin((x * 5 + wav * 3.4) * 6.283); pore = step(.36, .6, field(n, m, 90, 152, 3, True, 0, .05)); fine = field(n, m, 80, 153, 4, False, 0, .06)
    h = ring * 2.2 + fine * 3 - pore * 5; ao = buried(h, (2, 6), (.05, .03)); rub = step(-.05, .4, field(n, m, 3, 155, 4, False, .6, .5)); c = ramp(np.clip(.46 + ring * .20 + fine * .30 + wav * .25, 0, 1), (0, '#17100b'), (.4, '#2d1e14'), (.7, '#473122'), (1, '#664a34')); c = mix(c, hexa('#7c6048'), rub * .22)
    save('walnut', c * (.35 + .65 * ao[..., None]), h, .56 - rub * .16 + pore * .15 + fine * .06, ao, .5 + h / 100)


ALL = dict(ash=ash, ashlar=ashlar, walnut=walnut, basalt=basalt, scoria=scoria, obsidian=obsidian, lava=lava, oak=oak, iron=iron, bronze=bronze, dressed=dressed, worn=worn)


def sheet(names):
    """Colour, lit from the upper left, twice over, to look at."""
    S = 420; im = Image.new('RGB', (S * 3, S * -(-len(names) // 3)))
    for i, k in enumerate(names):
        c = np.asarray(Image.open(OUT / f'{k}-c.webp').convert('RGBA').resize((S, S), Image.LANCZOS), F) / 255; n = np.asarray(Image.open(OUT / f'{k}-n.webp').convert('RGBA').resize((S, S), Image.LANCZOS), F) / 255
        nx, ny = n[..., 0] * 2 - 1, n[..., 1] * 2 - 1; nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, 0, 1)); l = np.clip((-nx * .5 - ny * .55 + nz * .67), 0, 1); o = (c[..., :3] ** 2.2) * (l * 3.2 + .35)[..., None]
        if k == 'lava': t = c[..., 3]; o += np.stack([step(0, .45, t) * 1.1, step(.25, .85, t) * .55, step(.7, 1, t) * .3], -1)
        im.paste(Image.fromarray((np.clip(o, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)), ((i % 3) * S, i // 3 * S))
    im.save(ROOT / 'test-results/sculpt/materials.jpg', quality=90)


if __name__ == '__main__':
    names = [a for a in sys.argv[1:] if a in ALL] or list(ALL)
    if '--look' not in sys.argv:
        from concurrent.futures import ProcessPoolExecutor
        with ProcessPoolExecutor(4) as pool: [f.result() for f in [pool.submit(ALL[k]) for k in names]]
    sheet(list(ALL) if all((OUT / f'{k}-c.webp').exists() for k in ALL) else names)
