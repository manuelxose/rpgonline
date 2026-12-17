"""Splits the title painting into what the wind moves and what it does not. Read by ui/menu-scene.ts.

  python art/scripts/citadel_motion.py               # apps/web/public/art/citadel.webp -> citadel-{plate,cloth,flow,light}.webp
  python art/scripts/citadel_motion.py --preview D   # also writes overlays into folder D, to check the outlines

  plate  RGB  the painting with every cloth taken out and the wall behind it painted in
  cloth  R matte of the cloth, G how far it can travel, B distance from where it hangs (px / 420)
  flow   RG direction away from where it hangs, B wave length (0 banner .. 1 hair), half size
  light  R flames, G the light they throw, B the four heroes (mist passes behind them), half size

The outlines below are traced by hand, a few pixels loose; the matte is then cut by colour.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART = Path(__file__).resolve().parents[2] / 'apps/web/public/art'
REACH = 420  # must match menu-scene.ts

# name: outline, where it hangs, wave length 0..1, travel 0..1, px over which the travel grows, holes
CLOTH = {
    'banner-left': ([(572, 0), (560, 40), (553, 80), (546, 105), (541, 150), (535, 190), (529, 225), (524, 250), (519, 280), (523, 300), (533, 316), (544, 336), (546, 365), (545, 380), (548, 400), (553, 400), (557, 378), (566, 363), (572, 365), (575, 352), (581, 338), (584, 305), (588, 270), (593, 240), (599, 195), (605, 145), (613, 90), (618, 55), (622, 38), (621, 24), (600, 22), (585, 0)],
                    [(560, -6), (624, 24)], 0, .95, 330),
    'banner-torn': ([(517, 0), (572, 0), (561, 40), (553, 80), (545, 105), (537, 121), (527, 134), (523, 128), (522, 102), (508, 131), (504, 131), (511, 105), (521, 92), (518, 60)],
                    [(510, -4), (575, -4)], .1, .7, 150),
    'banner-far': ([(649, 198), (681, 212), (682, 222), (679, 245), (676, 275), (673, 300), (669, 340), (664, 370), (660, 395), (659, 418), (656, 426), (646, 441), (642, 456), (638, 453), (640, 440), (644, 415), (644, 403), (635, 393), (628, 378), (628, 365), (632, 335), (635, 300), (639, 270), (643, 235)],
                   [(645, 196), (684, 213)], .1, .75, 240),
    'banner-right': ([(1616, 42), (1619, 70), (1624, 100), (1631, 140), (1639, 185), (1647, 225), (1647, 262), (1647, 285), (1649, 311), (1657, 320), (1661, 350), (1667, 386), (1680, 386), (1680, 5), (1660, 18), (1640, 34)],
                     [(1612, 42), (1680, 6)], 0, .9, 310),
    'cape-knight': ([(787, 512), (797, 503), (812, 497), (822, 499), (832, 491), (850, 491), (873, 498), (864, 512), (863, 522), (868, 530), (864, 555), (858, 575), (850, 597), (840, 615), (827, 645), (812, 669), (796, 682), (780, 697), (770, 710), (768, 722), (765, 748), (755, 768), (745, 772), (737, 792), (728, 799), (706, 795), (699, 784), (686, 787), (677, 800), (666, 805), (657, 816), (646, 810), (649, 797), (664, 792), (640, 797), (620, 792), (620, 777), (610, 770), (586, 792), (580, 792), (582, 778), (594, 766), (604, 752), (608, 744), (590, 748), (585, 754), (560, 764), (544, 763), (546, 755), (525, 757), (508, 754), (510, 743), (530, 743), (544, 728), (570, 718), (572, 712), (560, 714), (551, 702), (551, 694), (534, 702), (525, 720), (517, 719), (518, 692), (503, 700), (502, 688), (519, 668), (545, 650), (590, 636), (600, 632), (640, 617), (643, 611), (653, 601), (630, 600), (618, 614), (598, 613), (594, 622), (590, 621), (590, 610), (596, 602), (580, 610), (573, 623), (567, 623), (573, 600), (590, 586), (620, 581), (640, 568), (655, 560), (675, 558), (700, 563), (722, 556), (722, 594), (740, 597), (758, 587), (779, 575), (791, 562), (806, 525)],
                    [(790, 508), (830, 494), (872, 500), (867, 555), (842, 612), (806, 676)], .45, 1, 260),
    'cape-knight-back': ([(850, 668), (854, 690), (852, 737), (840, 744), (832, 754), (821, 759), (813, 778), (807, 778), (812, 757), (798, 749), (806, 733), (818, 710), (823, 690), (835, 680)],
                         [(822, 668), (856, 668)], .6, .5, 90),
    'plume': ([(860, 459), (868, 445), (864, 430), (847, 413), (830, 411), (798, 422), (798, 433), (810, 440), (800, 444), (775, 438), (753, 448), (753, 458), (785, 457), (765, 463), (734, 475), (735, 485), (763, 487), (753, 495), (766, 498), (777, 485), (776, 498), (782, 498), (800, 487), (822, 481), (832, 470), (842, 461), (852, 463)],
              [(868, 436), (856, 466)], .85, .8, 110),
    'cape-ranger': ([(1012, 578), (1000, 590), (991, 602), (977, 611), (972, 628), (962, 646), (968, 647), (978, 630), (983, 636), (992, 621), (988, 632), (983, 640), (968, 652), (962, 668), (966, 677), (956, 680), (954, 702), (960, 704), (962, 692), (972, 688), (963, 700), (960, 712), (954, 726), (962, 725), (974, 722), (963, 735), (957, 748), (961, 759), (972, 767), (966, 778), (973, 778), (985, 747), (1000, 747), (1005, 757), (1015, 772), (1030, 778), (1034, 790), (1040, 777), (1048, 762), (1062, 740), (1072, 737), (1086, 724), (1094, 737), (1098, 747), (1103, 758), (1112, 754), (1118, 742), (1112, 718), (1122, 736), (1126, 730), (1112, 690), (1097, 656), (1080, 656), (1064, 654), (1063, 606), (1071, 596), (1093, 587), (1087, 552), (1078, 548), (1036, 622), (1027, 623), (1024, 616), (1052, 560), (1036, 552), (1030, 585), (1020, 592)],
                    [(1010, 566), (1050, 552), (1090, 566), (1094, 592), (1076, 640), (1098, 655)], .5, .8, 190),
    'hair-ranger': ([(1018, 543), (1036, 549), (1037, 580), (1022, 592), (1016, 607), (1007, 604), (1009, 590), (997, 598), (978, 594), (982, 581), (976, 576), (980, 563), (992, 568), (988, 550), (998, 548), (1010, 543)],
                    [(1022, 540), (1038, 552), (1036, 582)], 1, .5, 60),
    'cloak-mage': ([(1200, 556), (1189, 575), (1170, 588), (1154, 601), (1147, 622), (1144, 633), (1152, 628), (1161, 624), (1158, 639), (1137, 647), (1119, 664), (1113, 685), (1121, 701), (1135, 709), (1138, 698), (1145, 693), (1148, 698), (1132, 711), (1121, 727), (1117, 738), (1124, 749), (1115, 764), (1112, 778), (1119, 786), (1130, 797), (1134, 784), (1143, 780), (1147, 787), (1158, 797), (1166, 787), (1173, 782), (1158, 806), (1166, 812), (1200, 816), (1343, 816), (1342, 800), (1359, 790), (1358, 778), (1352, 770), (1367, 758), (1375, 746), (1364, 725), (1347, 695), (1335, 675), (1324, 640), (1318, 620), (1327, 600), (1328, 565), (1318, 558), (1305, 550), (1300, 534), (1275, 540), (1250, 560), (1225, 583), (1212, 565)],
                   [(1200, 556), (1225, 580), (1272, 544), (1312, 544), (1326, 600), (1324, 630)], .4, .8, 240),
    'hair-mage': ([(1268, 466), (1240, 463), (1225, 465), (1212, 475), (1218, 482), (1205, 486), (1185, 486), (1176, 494), (1176, 510), (1198, 510), (1190, 513), (1168, 513), (1168, 526), (1157, 534), (1160, 541), (1175, 542), (1188, 537), (1180, 545), (1180, 558), (1195, 554), (1205, 550), (1226, 541), (1236, 531), (1256, 511), (1266, 501)],
                  [(1270, 470), (1268, 504), (1246, 528), (1228, 548)], .9, .75, 95),
    'robe-cleric': ([(1410, 574), (1404, 600), (1396, 625), (1386, 640), (1379, 668), (1370, 668), (1351, 684), (1343, 700), (1352, 709), (1362, 698), (1370, 707), (1376, 704), (1364, 735), (1368, 752), (1355, 775), (1361, 784), (1368, 787), (1360, 814), (1400, 817), (1430, 817), (1450, 822), (1520, 824), (1532, 826), (1534, 820), (1570, 822), (1590, 822), (1652, 820), (1642, 811), (1622, 806), (1612, 799), (1624, 791), (1627, 778), (1636, 782), (1642, 765), (1626, 755), (1606, 743), (1600, 730), (1606, 725), (1613, 729), (1617, 715), (1606, 701), (1593, 693), (1580, 678), (1568, 673), (1560, 658), (1540, 647), (1520, 636), (1506, 618), (1493, 603), (1475, 588), (1462, 576), (1455, 574)],
                    [(1392, 628), (1406, 596), (1412, 572), (1458, 572), (1494, 604)], .4, .85, 240),
}
# the thick of the hair, where shadows hide its colour
CORE = {
    'plume': [(866, 432), (864, 450), (853, 460), (838, 459), (825, 470), (808, 479), (792, 479), (778, 471), (798, 459), (796, 448), (812, 440), (810, 431), (830, 420), (850, 420)],
    'hair-ranger': [(1034, 552), (1034, 578), (1022, 588), (1014, 600), (1012, 585), (1004, 580), (1000, 565), (1008, 552), (1018, 547)],
    'hair-mage': [(1268, 470), (1268, 498), (1255, 508), (1236, 528), (1222, 538), (1206, 543), (1196, 536), (1208, 521), (1194, 524), (1200, 502), (1215, 494), (1235, 481), (1242, 469)],
}
# what stays still and stands in front of the cloth
BODIES = [
    [(840, 465), (850, 458), (862, 460), (874, 468), (875, 495), (885, 500), (900, 505), (910, 520), (908, 540), (915, 575), (922, 600), (925, 625), (936, 620), (934, 650), (975, 808), (972, 812), (915, 650), (905, 640), (900, 610), (893, 570), (896, 600), (898, 665), (896, 735), (890, 775), (900, 790), (920, 805), (915, 818), (862, 818), (858, 790), (860, 745), (852, 700), (850, 660), (845, 650), (828, 655), (820, 665), (822, 690), (818, 710), (805, 735), (790, 765), (782, 790), (783, 816), (750, 818), (750, 790), (762, 760), (766, 722), (775, 705), (795, 682), (812, 669), (827, 645), (840, 615), (850, 597), (858, 575), (868, 530), (862, 520), (872, 498), (842, 490)],
    [(781, 498), (806, 525), (791, 562), (779, 575), (758, 587), (738, 597), (723, 594), (721, 570), (726, 530), (735, 522), (745, 512), (765, 508)],
    [(1013, 535), (1025, 515), (1035, 498), (1048, 493), (1060, 500), (1066, 508), (1068, 532), (1085, 546), (1036, 622), (1026, 623), (1024, 616), (1052, 560), (1020, 546)],
    [(1070, 505), (1098, 520), (1084, 545), (1066, 535)], [(1072, 596), (1092, 587), (1102, 620), (1109, 655), (1100, 665), (1088, 648), (1064, 655), (1063, 606)],
    [(1098, 483), (1106, 480), (1120, 525), (1121, 558), (1107, 585), (1110, 605), (1103, 625), (1096, 600), (1100, 560), (1115, 540)],
    [(992, 750), (1012, 765), (1005, 800), (1003, 817), (983, 817), (986, 790)], [(1070, 742), (1095, 745), (1098, 780), (1112, 812), (1080, 819), (1078, 780)], [(1047, 760), (1058, 765), (1042, 818), (1039, 818)],
    [(1205, 545), (1225, 583), (1250, 561), (1275, 541), (1305, 538), (1308, 530), (1290, 512), (1290, 502), (1268, 500), (1276, 482), (1264, 466), (1250, 470), (1245, 515), (1215, 540)],
    [(1300, 452), (1341, 452), (1340, 480), (1328, 500), (1328, 550), (1335, 562), (1330, 580), (1334, 675), (1328, 660), (1322, 580), (1318, 560), (1318, 500), (1302, 480)],
    [(1389, 508), (1400, 481), (1426, 470), (1452, 481), (1463, 508), (1456, 535), (1470, 545), (1481, 565), (1474, 576), (1494, 600), (1490, 610), (1462, 579), (1440, 576), (1413, 576), (1403, 600), (1395, 626), (1382, 650), (1379, 669), (1367, 668), (1369, 640), (1376, 605), (1372, 598), (1385, 575), (1376, 565), (1390, 545), (1396, 535)],
]
FLAMES = [(489, 424, 30), (551, 546, 24), (615, 484, 20), (712, 453, 15), (968, 451, 14), (914, 480, 12), (1047, 425, 11), (1061, 347, 14), (1110, 386, 10), (1312, 383, 10), (1353, 345, 14), (1368, 417, 13), (1512, 434, 26), (1656, 524, 32),
          (725, 143, 11), (795, 178, 11), (702, 285, 12), (760, 318, 11), (1033, 225, 8), (1388, 215, 9), (1583, 117, 10), (1608, 253, 11), (1622, 363, 10), (1099, 362, 9), (1320, 165, 8), (690, 127, 8)]

S = 4  # outlines are drawn oversampled


def polygon(size, points):
    im = Image.new('L', (size[0] * S, size[1] * S))
    ImageDraw.Draw(im).polygon([(x * S, y * S) for x, y in points], fill=255)
    return np.asarray(im.resize(size, Image.Resampling.BOX), np.float32) / 255


def pil(a): return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
def arr(im): return np.asarray(im, np.float32) / 255
def blur(a, r): return arr(pil(a).filter(ImageFilter.GaussianBlur(r)))


def grow(a, px):
    im = pil(a)
    for _ in range(px): im = im.filter(ImageFilter.MaxFilter(3))
    return arr(im)


def shrink(a, px): return 1 - grow(1 - a, px)


def conv(a, sigma, axis):
    """Gaussian in floating point along one axis."""
    r = int(sigma * 3) + 1
    k = np.exp(-.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    pad = [(0, 0)] * a.ndim
    pad[axis] = (r, r)
    p = np.moveaxis(np.pad(a, pad, mode='edge'), axis, -1)
    n = p.shape[-1] + len(k) - 1
    out = np.fft.irfft(np.fft.rfft(p, n) * np.fft.rfft(k, n), n)[..., 2 * r:2 * r + a.shape[axis]]
    return np.moveaxis(out, -1, axis).astype(np.float32)


def centres(x, k, rng):
    c = x[rng.choice(len(x), min(k, len(x)), replace=False)]
    for _ in range(8):
        near = ((x[:, None] - c) ** 2).sum(2).argmin(1)
        c = np.stack([x[near == i].mean(0) if (near == i).any() else c[i] for i in range(len(c))])
    return c


def matte(rgb, outline, others, rng):
    """Cuts the loose outline by colour: each doubtful pixel goes with the nearest known cloth or known wall."""
    h, w, _ = rgb.shape
    yy, xx = np.mgrid[:h, :w].astype(np.float32)
    total = rgb.sum(2, keepdims=True) + .06
    feature = np.concatenate([rgb * 1.2, rgb / total * 2.2, (xx / 90)[..., None], (yy / 90)[..., None]], 2)
    inside, reach = shrink(outline, 5) > .9, grow(outline, 2) > .1
    wall = (grow(outline, 16) > .5) & (grow(outline, 3) < .1) & (others < .1)
    doubt = reach & ~inside
    cf, cb = (centres(feature[m][rng.choice(m.sum(), min(6000, m.sum()), replace=False)], 48, rng) for m in (inside, wall))
    x = feature[doubt]
    df, db = (np.sqrt(((x[:, None] - c) ** 2).sum(2).min(1)) for c in (cf, cb))
    a = inside.astype(np.float32)
    a[doubt] = np.clip((db - df) / (db + df + 1e-4) * 3.2 + .62, 0, 1)
    a = arr(pil(a).filter(ImageFilter.MedianFilter(3)))
    return np.clip((blur(a, .8) - .12) / .76, 0, 1) * (grow(outline, 2) > .1)


def strands(rgb, outline, name):
    """Hair has no solid inside to learn from: each head of hair is told from the teal stairs by its own colour."""
    red, green, blue = rgb.transpose(2, 0, 1)
    if name == 'hair-mage': a = np.clip((red - blue + .07) / .1, 0, 1) * np.clip((rgb.mean(2) - .2) / .16, 0, 1)
    else: a = np.clip((red - np.maximum(green * (1.25 if name == 'hair-ranger' else 1), blue) - .05) / .14, 0, 1)
    core = blur(polygon((rgb.shape[1], rgb.shape[0]), CORE[name]), 1.5)
    return np.maximum(np.clip(blur(a, .6) * 1.15, 0, 1) * (outline > .5), core)


def hang(size, line):
    """Distance in px to the line the cloth hangs from, and the unit vector away from it."""
    yy, xx = np.mgrid[:size[1], :size[0]].astype(np.float32)
    best, dx, dy = np.full(xx.shape, 1e9, np.float32), np.zeros_like(xx), np.zeros_like(xx)
    for (x0, y0), (x1, y1) in zip(line, line[1:]):
        ux, uy = x1 - x0, y1 - y0
        k = np.clip(((xx - x0) * ux + (yy - y0) * uy) / (ux * ux + uy * uy), 0, 1)
        ex, ey = xx - x0 - k * ux, yy - y0 - k * uy
        d = np.hypot(ex, ey)
        m = d < best
        best[m], dx[m], dy[m] = d[m], ex[m], ey[m]
    dx, dy = (conv(conv(v / np.maximum(best, 1), 14, 0), 14, 1) for v in (dx, dy))
    n = np.maximum(np.hypot(dx, dy), 1e-3)
    return best, dx / n, dy / n


def repaint(rgb, hole, keep):
    """Fills `hole` from the wall around it, along the horizontal first: the stairs go on behind the capes."""
    known = ((hole < .02) & (keep < .1)).astype(np.float32)
    out, done = np.zeros_like(rgb), np.zeros(known.shape, np.float32)
    for sx, sy in ((3, .7), (9, .8), (26, 1.2), (60, 6), (140, 40)):
        w = conv(conv(known, sx, 1), sy, 0)
        c = np.stack([conv(conv(rgb[..., i] * known, sx, 1), sy, 0) for i in range(3)], 2) / np.maximum(w, 1e-6)[..., None]
        share = np.clip(w / .12, 0, 1) * (1 - done)
        out += c * share[..., None]
        done += share
    out /= np.maximum(done, 1e-6)[..., None]
    grain = rgb - np.stack([blur(rgb[..., i], 2) for i in range(3)], 2)
    return out + np.roll(grain, 37, 1) * known[:, np.r_[-37:known.shape[1] - 37]][..., None] * .5


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview', help='folder for the overlays')
    a = ap.parse_args()
    rng = np.random.default_rng(5)
    source = Image.open(ART / 'citadel.webp').convert('RGB')
    size, rgb = source.size, arr(source)
    body = np.maximum.reduce([polygon(size, p) for p in BODIES])
    outlines = {k: polygon(size, v[0]) for k, v in CLOTH.items()}

    cut = np.zeros(size[::-1], np.float32)
    nearest = np.full(cut.shape, 1e9, np.float32)
    travel, dist, wave, vx, vy = (np.zeros_like(cut) for _ in range(5))
    vy += 1
    owner = np.zeros_like(cut)
    for index, (name, (_, line, length, amount, over)) in enumerate(CLOTH.items()):
        outline = outlines[name]
        others = np.maximum.reduce([body] + [o for k, o in outlines.items() if k != name])
        cut = np.maximum(cut, strands(rgb, outline, name) if length >= .85 else matte(rgb, outline, others, rng))
        d, dx, dy = hang(size, line)
        # px outside the outline, in steps: good enough to decide which cloth a pixel belongs to
        away = np.where(outline > .5, 0, 60.)
        ring = outline
        for step in range(2, 26, 2):
            ring = grow(ring, 2)
            away = np.where((away == 60) & (ring > .5), step, away)
        mine = away < nearest
        nearest = np.where(mine, away, nearest)
        t = np.clip(d / over, 0, 1)
        for field, value in ((travel, amount * t ** 1.25 * np.clip((24 - away) / 10, 0, 1)), (dist, d / REACH), (wave, length), (vx, dx), (vy, dy), (owner, index / 16)):
            field[mine] = np.broadcast_to(value, cut.shape)[mine]
    # two cloths that touch pull different ways: both calm down towards the seam
    seam = (grow(owner, 1) - shrink(owner, 1) > .02) * shrink((nearest < 60) * 1., 2)
    travel *= 1 - np.clip(conv(conv(grow(seam, 5), 4, 0), 4, 1) * 1.05, 0, 1)
    travel = conv(conv(travel, 2.5, 0), 2.5, 1)

    hole = grow(cut, 2)
    plate = repaint(rgb, hole, body)
    # against armour and wood the painting stays as it is: that cloth ends behind them
    k = (blur(grow((cut > .04) * 1., 1), 1) * (1 - np.clip(body - cut, 0, 1)))[..., None]
    plate = rgb * (1 - k) + np.clip(plate, 0, 1) * k

    yy, xx = np.mgrid[:size[1], :size[0]].astype(np.float32)
    hot = np.clip((rgb[..., 0] - .55) * 2.4, 0, 1) * np.clip((rgb[..., 0] - rgb[..., 2]) * 2.2, 0, 1)
    fire, halo = np.zeros_like(cut), np.zeros_like(cut)
    for x, y, r in FLAMES:
        d2 = ((xx - x) / r) ** 2 + ((yy - y) / (r * 1.25)) ** 2
        fire = np.maximum(fire, np.exp(-d2 * .8) * np.clip(.35 + hot, 0, 1))
        halo = 1 - (1 - halo) * (1 - .9 * np.exp(-((xx - x) ** 2 + (yy - y) ** 2) / (2 * (r * 3.6) ** 2)) * min(1, r / 22))
    fire = blur(fire, 1.5)
    heroes = blur(np.maximum(body, np.maximum(cut * (nearest < 8) * (yy > 405), 0)), .8)

    half = (size[0] // 2, size[1] // 2)
    def write(name, channels, scale=None, **how):
        im = Image.merge('RGB', [pil(c) for c in channels])
        if scale: im = im.resize(scale, Image.Resampling.BOX)
        im.save(ART / f'citadel-{name}.webp', method=6, **how)
        print(name, im.size, (ART / f'citadel-{name}.webp').stat().st_size)
    write('plate', plate.transpose(2, 0, 1), quality=88)
    write('cloth', (cut, travel, dist), lossless=True)
    write('flow', (vx * .5 + .5, vy * .5 + .5, wave), half, lossless=True)
    write('light', (fire, halo, heroes), half, lossless=True)

    if a.preview:
        out = Path(a.preview)
        out.mkdir(parents=True, exist_ok=True)
        green = np.array([.1, 1, .2], np.float32)
        Image.fromarray((np.clip(rgb * cut[..., None] + green * (1 - cut[..., None]), 0, 1) * 255).astype(np.uint8)).save(out / 'cut.png')
        Image.fromarray((plate * 255).astype(np.uint8)).save(out / 'plate.png')
        Image.fromarray((np.clip(np.stack([travel, dist, heroes], 2), 0, 1) * 255).astype(np.uint8)).save(out / 'maps.png')
        Image.fromarray((np.stack([fire, halo, fire], 2) * 255).astype(np.uint8)).save(out / 'fire.png')


if __name__ == '__main__':
    main()
