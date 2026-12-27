"""Caladen's own tileable materials, beside the caldera's oak, walnut and ashlar: thatch and lime-washed adobe.
    python art/scripts/cruce/materials.py [name ...]"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'caldera'))
import lab
from lab import *

lab.OUT = ROOT / 'apps/web/public/assets/textures/caladen'
N = 2048


def thatch():
    """One bundle's width across, its length down the picture: straw over straw, hollow between, grey where the rain has been."""
    n, m = N, N // 2; big = field(n, m, 3, 201, 4, False, .3, .5); h = np.zeros((n, m), F); tone = np.zeros((n, m), F); y, x = np.mgrid[0:n, 0:m].astype(F); x /= m; y /= n
    for k, (per, s, amp) in enumerate(((26, 211, 15), (41, 212, 12), (63, 213, 8))):  # three layers of stalks, each leaning its own way
        lean = field(n, m, 2, s + 40, 3, False, 0, .5) * (.05 - k * .012); u = (x + lean + .012 * np.sin(y * 6.283 * (k + 1))) * per; i = np.floor(u); f = u - i; round_ = np.sqrt(np.clip(1 - (2 * f - 1) ** 2, 0, 1))
        w = np.array([[h3(int(q) % per, k, 5, s) for q in np.arange(per)]])[0][(i.astype(int)) % per]; knot = np.mod(y * (2 + np.floor(w * 3)) + w * 7, 1); end = step(.0, .015, knot) * (1 - step(.93, .97, knot) * (w > .55))
        lay = round_ * amp * end + (w - .5) * 9; top = lay > h - 4 * k; h = np.where(top, np.maximum(h, lay + 3 * k), h); tone = np.where(top, w, tone)
    fine = field(n, m, 80, 221, 3, False, 0, .05); h = h + big * 14 + fine * 2.5; ao = buried(h, (2, 7, 20), (.09, .05, .025)); edge = proud(h, 4, .10)
    c = ramp(np.clip(.15 + tone * .7 + fine * .3 + big * .3, 0, 1), (0, '#4a3a22'), (.35, '#86693a'), (.65, '#b8945a'), (1, '#dcc48c')); c = mix(c, hexa('#7c776a'), step(-.05, .35, big + (tone - .5) * .5) * .45); c = mix(c, hexa('#e6d6a8'), edge * .35)
    save('thatch', c * (.22 + .78 * ao[..., None]), h, .9 - edge * .15, ao, .5 + h / 90)


def adobe():
    """Three units. Mud and straw under lime: trowelled by hand, crazed, washed off in patches down to the brown of the clay."""
    big, mid, fine = field(N, N, 3, 231, 5, False, .6, 1), field(N, N, 9, 232, 5, False, .5, 1), field(N, N, 70, 233, 4, False, 0, 1); trowel = field(N, N, 7, 234, 4, True, .9, .45)
    e, _, w = plates(N, N, 7, 235, .95, .4, 2); crack = (1 - step(0, .022, e + fine * .02)) * step(-.05, .2, big + mid * .5); gone = step(.10, .22, big * .7 + mid * .55 + fine * .12); straw = np.zeros((N, N), F)
    g = np.random.default_rng(7)
    for _ in range(2600):  # chopped straw in the clay
        x, y, a, l = g.uniform(0, N), g.uniform(0, N), g.uniform(0, 3.1416), g.uniform(8, 34); t = np.linspace(0, l, int(l * 1.3)); straw[(y + np.sin(a) * t).astype(int) % N, (x + np.cos(a) * t).astype(int) % N] = 1
    straw = np.clip(blur(straw, .9) * 2.2, 0, 1); h = big * 22 + mid * 9 + trowel * 6 + fine * 2.4 - gone * 9 - crack * 8 + straw * gone * 3
    ao = buried(h, (3, 10, 30), (.05, .03, .016)); edge = proud(h, 5, .09)
    lime = ramp(np.clip(.5 + mid * .5 + fine * .22, 0, 1), (0, '#a5937a'), (.5, '#cdbd9f'), (1, '#e6dabf')); clay = ramp(np.clip(.5 + mid * .5 + fine * .3, 0, 1), (0, '#5b3f28'), (.6, '#8b6540'), (1, '#a8845a')); clay = mix(clay, hexa('#cdb27a'), straw * .7)
    c = mix(lime, clay, gone); drip = field(N, N, 14, 236, 5, False, .2, .12); c = mix(c, hexa('#6e5a44'), step(.05, .4, drip + big * .4) * .4 * (1 - gone)); c = mix(c, hexa('#2d2117'), crack * .7)
    save('adobe', c * (.4 + .6 * ao[..., None]), h, .93 - edge * .08, ao, .5 + h / 110)


if __name__ == '__main__':
    for name in sys.argv[1:] or ('thatch', 'adobe'): globals()[name](); print(name)
