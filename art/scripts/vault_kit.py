"""Modular kit of the vault look (EnvironmentDef.look 'vault'): the sunken archive of Rellegar, open from above.

    pnpm blender art/scripts/vault_kit.py [piece ...] [--no-optimize]

Same contract as rellegar_kit.py (one GLB per piece, rellegar_vault_<piece>.glb, units are cells, origin at the middle of the
cell's floor, front toward +z). The slot `vault` takes textures/twilight/vault_wall (render/art/kit-props.ts). Wall pieces are
faces: their back lies on the cell's far edge, z -0.5, and they stand 3 tall.

  wall_a, wall_b   rough courses with a plinth and a broken head
  base       a cell of low wall, 1 tall: under a terrace, or left standing when a wall is folded
  steps      the treads of one stair cell    kerb  the pool's edge, on a floor cell
  window     a deep round arch with a grille and the light of the next room behind it
  niche      the same arch, blind, with scrolls and books on two boards
  column     engaged column over the joint of two wall cells
  rail_a, rail_b   a balustrade on the edge of a terrace, whole and broken; its edge is z -0.5
  flight     the solid parapet beside one stair cell: rises 1 toward -z, against the edge x -0.5
  newel      the plinth at the ends of a flight, with a dark spire
  candles    the plinth alone, with a cluster of candles
  jars, cask, books, lantern   what the archive is furnished with; the lantern stands on a block at the water's edge
  plinth     a square stone block rising out of the water
  rosette    a compass laid in the floor, three cells wide
  pillar_whole, pillar_cracked, pillar_fallen   the structural pillar, twice a figure's height
"""
import math
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import rellegar_kit as kit
from raven_islet_props import OUT, ROOT, export, srgb

kit.SLOTS['vault'] = 0.9
Kit = kit.Kit
STONE = [srgb(0xb8b0a4), srgb(0xa39b90), srgb(0xc6beb2), srgb(0x958d84), srgb(0xaea699)]
DARK = [srgb(0x5a5f63), srgb(0x4c5155), srgb(0x666b6e)]
OAK, OAK2, IRON, WAX, CLAY = srgb(0x7a5a3c), srgb(0x5b422c), srgb(0x2c2c30), srgb(0xe8dcc0), [srgb(0x8a5638), srgb(0x6f4630), srgb(0x9a6c48)]
FIRE = (1.0, 0.66, 0.3)
H = 3.0


def piece(name, seed):
    p = Kit('vault_' + name, seed)
    p.slot = 'vault'
    return p


def courses(p, y0, y1, hole=None, broken=False):
    """Big rough blocks between two heights; `hole(x, y)` leaves the ones it covers out."""
    r = p.rnd
    p.block((0, (y0 + y1) / 2, -0.49), (1.0, y1 - y0, 0.02), STONE[3], bevel=0, shade=0.02)
    n = round((y1 - y0) / 0.32)
    h = (y1 - y0) / n
    for k in range(n):
        cuts = [-0.5] + ([-0.5 + r.uniform(0.3, 0.7)] if k % 2 else sorted((-0.5 + r.uniform(0.2, 0.42), -0.5 + r.uniform(0.6, 0.82)))) + [0.5]
        for a, b in zip(cuts, cuts[1:]):
            y = y0 + (k + 0.5) * h
            if hole and hole((a + b) / 2, y, b - a):
                continue
            top = h
            if broken and k == n - 1:
                top = h * r.uniform(0.25, 1.0)
            d = 0.1 + r.uniform(-0.035, 0.05)
            p.block(((a + b) / 2, y0 + k * h + top / 2, -0.49 + d / 2), (b - a - 0.012, top - 0.012, d), r.choice(STONE), bevel=0.02, shade=0.06, jitter=0.006)


def foot(p):
    p.block((0, 0.13, -0.4), (1.0, 0.26, 0.2), STONE[1], bevel=0.03, shade=0.05)
    p.block((0, 0.3, -0.42), (1.0, 0.08, 0.16), STONE[0], bevel=0.02, shade=0.05)


def head(p):
    r = p.rnd
    p.block((0, 2.42, -0.42), (1.0, 0.1, 0.18), STONE[2], bevel=0.025, shade=0.05)
    for x in (-0.25, 0.25):
        p.block((x, 2.3, -0.42), (0.13, 0.15, 0.16), STONE[1], bevel=0.02)


def wall(seed):
    p = piece('wall_' + 'ab'[seed], 100 + seed)
    foot(p)
    courses(p, 0.34, H, broken=True)
    head(p)
    return p.build()


def base():
    """One cell of low dressed wall, 1 tall: under a terrace, or what is left of a folded wall."""
    p = piece('base', 102)
    p.block((0, 0.09, -0.41), (1.0, 0.18, 0.18), STONE[1], bevel=0.03, shade=0.05)
    courses(p, 0.18, 0.88)
    p.block((0, 0.94, -0.42), (1.0, 0.12, 0.17), STONE[2], bevel=0.025, shade=0.05)
    return p.build()


def arch(p, half, y0, spring, z0, depth):
    """Dressed jambs and a round head round an opening."""
    r = p.rnd
    n = round((spring - y0) / 0.24)
    for sx in (-1, 1):
        for k in range(n):
            p.block((sx * (half + 0.075 + 0.012 * (k % 2)), y0 + (k + 0.5) * (spring - y0) / n, z0 + depth / 2), (0.16, (spring - y0) / n - 0.012, depth), r.choice(STONE), bevel=0.02)
        p.block((sx * (half + 0.08), spring + 0.02, z0 + depth / 2), (0.21, 0.06, depth + 0.05), STONE[2], bevel=0.015)
    for i in range(7):
        a = math.pi * (i + 0.5) / 7
        p.block((math.cos(a) * (half + 0.08), spring + 0.05 + math.sin(a) * (half + 0.08), z0 + depth / 2), (0.17, 0.2, depth), r.choice(STONE), rot=(0, 0, a), bevel=0.02)


def opened(half, y0, spring):
    return lambda x, y, w: abs(x) - w / 2 < half + 0.02 and y0 - 0.05 < y < spring + half + 0.1


def window():
    p = piece('window', 110)
    foot(p)
    courses(p, 0.34, H, opened(0.27, 0.75, 1.55), broken=True)
    head(p)
    arch(p, 0.27, 0.75, 1.55, -0.47, 0.24)
    p.block((0, 0.7, -0.33), (0.86, 0.11, 0.3), STONE[2], bevel=0.025)
    p.slot = 'glow'
    p.block((0, 1.15, -0.47), (0.54, 0.86, 0.012), FIRE, bevel=0, glow=True)
    p.cylinder((0, 1.58, -0.47), 0.265, 0.012, FIRE, rot=(math.pi / 2, 0, 0), segments=18, glow=True)
    p.slot = 'plain'
    for x in (-0.16, 0, 0.16):
        p.block((x, 1.27, -0.44), (0.022, 1.12 - abs(x) * 0.6, 0.022), IRON, bevel=0)
    for y in (0.98, 1.24, 1.5):
        p.block((0, y, -0.44), (0.54, 0.02, 0.022), IRON, bevel=0)
    return p.build()


def niche():
    p = piece('niche', 111)
    r = p.rnd
    foot(p)
    courses(p, 0.34, H, opened(0.27, 0.55, 1.5), broken=True)
    head(p)
    arch(p, 0.27, 0.55, 1.5, -0.47, 0.24)
    p.slot = 'plain'
    p.block((0, 1.18, -0.475), (0.54, 1.3, 0.02), srgb(0x1b1a19), bevel=0)
    for y in (0.56, 0.98, 1.4):
        p.block((0, y, -0.38), (0.54, 0.035, 0.2), OAK2, bevel=0.005)
        x = -0.24
        while x < 0.2:
            w, h = r.uniform(0.035, 0.07), r.uniform(0.2, 0.32)
            if r.random() < 0.8:
                p.block((x + w / 2, y + 0.02 + h / 2, -0.39), (w - 0.004, h, 0.15), r.choice(kit.BOOKS), rot=(0, 0, r.choice((0, 0, 0.12))), bevel=0.004)
            x += w
    return p.build()


def column():
    p = piece('column', 112)
    p.block((0, 0.16, -0.32), (0.46, 0.32, 0.42), STONE[1], bevel=0.03)
    p.block((0, 0.38, -0.33), (0.38, 0.1, 0.36), STONE[2], bevel=0.03)
    for k in range(5):
        p.cylinder((0, 0.43 + (k + 0.5) * 0.35, -0.34), 0.145 - k * 0.003, 0.338, STONE[k % 5], segments=12, shade=0.04)
    p.block((0, 2.22, -0.34), (0.36, 0.1, 0.34), STONE[2], bevel=0.03)
    p.block((0, 2.34, -0.33), (0.46, 0.14, 0.42), STONE[0], bevel=0.035)
    p.block((0, 2.52, -0.35), (0.36, 0.22, 0.34), STONE[4], bevel=0.03)
    p.block((0, 2.77, -0.36), (0.32, 0.28, 0.3), STONE[1], rot=(0.03, 0.05, 0.02), bevel=0.03)
    p.block((0.02, 3.0, -0.36), (0.26, 0.2, 0.26), STONE[3], rot=(0.05, 0.3, 0.08), bevel=0.04)
    return p.build()


def steps():
    """The treads of one stair cell, rising 1 toward -z: pale worn nosings over deep risers, laid on the terrain's own steps."""
    p = piece('steps', 119)
    r = p.rnd
    for k in range(4):
        z, y, x = 0.5 - (k + 0.5) / 4, (k + 1) / 4, -0.5
        for w in r.choice(((0.42, 0.58), (0.55, 0.45), (0.34, 0.36, 0.3))):
            p.block((x + w / 2, y - 0.03, z + 0.03), (w - 0.008, 0.09, 0.29), STONE[2 if r.random() < 0.6 else 0], bevel=0.022, shade=0.05)
            x += w
        p.block((0, y - 0.16, z + 0.115), (1.0, 0.2, 0.03), DARK[0], bevel=0)
    return p.build()


def kerb():
    """The dressed edge of the pool, a cell long, on the quay's side."""
    p = piece('kerb', 118)
    for x, w in ((-0.27, 0.46), (0.23, 0.54)):
        p.block((x, 0.0, -0.43), (w - 0.01, 0.13, 0.24), STONE[2], bevel=0.025, shade=0.05)
    return p.build()


def rail(broken):
    p = piece('rail_' + 'ab'[broken], 120 + broken)
    p.block((0, 0.06, -0.4), (1.0, 0.12, 0.24), STONE[1], bevel=0.02)
    for i, x in enumerate((-0.375, -0.125, 0.125, 0.375)):
        if broken and i in (1, 2):
            p.cylinder((x, 0.12 + 0.05 * i, -0.4), 0.05, 0.1 * i, STONE[i], segments=8)
            continue
        p.cylinder((x, 0.2, -0.4), 0.045, 0.16, STONE[0], segments=8, radius2=0.075)
        p.cylinder((x, 0.36, -0.4), 0.075, 0.16, STONE[2], segments=8, radius2=0.04)
        p.cylinder((x, 0.46, -0.4), 0.06, 0.05, STONE[0], segments=8)
    if broken:
        for x, w, t in ((-0.36, 0.28, 0.02), (0.37, 0.26, -0.03)):
            p.block((x, 0.53, -0.4), (w, 0.1, 0.22), STONE[4], rot=(0, 0, t), bevel=0.025)
        p.block((0.06, 0.05, -0.16), (0.32, 0.1, 0.2), STONE[4], rot=(0.1, 0.7, 0.05), bevel=0.025)
    else:
        p.block((0, 0.53, -0.4), (1.0, 0.1, 0.22), STONE[4], bevel=0.025)
    return p.build()


def flight():
    p = piece('flight', 130)
    r = p.rnd
    # a stepped core under a raking coping, as thick as a wall and as heavy
    for k in range(4):
        z = 0.375 - k * 0.25
        top = (k + 0.5) * 0.25 + 0.36
        p.block((-0.5, top / 2 - 0.3, z), (0.3, top + 0.6, 0.248), r.choice(STONE), bevel=0.012, shade=0.06)
    p.block((-0.5, 0.95, 0), (0.4, 0.13, math.hypot(1, 1) + 0.02), STONE[2], rot=(math.pi / 4, 0, 0), bevel=0.03)
    for k in range(3):
        p.block((-0.33, 0.3 + k * 0.28, 0.3 - k * 0.28), (0.05, 0.3, 0.2), STONE[k], bevel=0.015)
    return p.build()


def post(p, tall=0.74):
    p.block((0, 0.1, 0), (0.52, 0.2, 0.52), STONE[1], bevel=0.035)
    p.block((0, 0.2 + (tall - 0.2) / 2, 0), (0.4, tall - 0.2, 0.4), STONE[0], bevel=0.03)
    for a in range(4):  # a sunk panel on each side
        s, c = math.sin(a * math.pi / 2), math.cos(a * math.pi / 2)
        p.block((s * 0.2, 0.2 + (tall - 0.2) / 2, c * 0.2), (0.24 if c else 0.02, (tall - 0.2) * 0.6, 0.24 if s else 0.02), STONE[3], bevel=0.006)
    p.block((0, tall + 0.05, 0), (0.54, 0.1, 0.54), STONE[2], bevel=0.03)


def newel():
    p = piece('newel', 131)
    post(p)
    for i, (w, h) in enumerate(((0.34, 0.12), (0.26, 0.16), (0.2, 0.2))):
        p.block((0, 0.84 + (0, 0.12, 0.28)[i] + h / 2, 0), (w, h, w), DARK[i], rot=(0, math.pi / 4 * (i % 2), 0), bevel=0.025)
    p.cylinder((0, 1.5, 0), 0.11, 0.5, DARK[1], segments=6, radius2=0.012)
    for a in range(4):
        s, c = math.sin(a * math.pi / 2 + 0.785), math.cos(a * math.pi / 2 + 0.785)
        p.cylinder((s * 0.16, 1.13, c * 0.16), 0.045, 0.34, DARK[2], segments=5, radius2=0.008)
        p.block((s * 0.05, 1.42, c * 0.05), (0.05, 0.05, 0.05), DARK[0], rot=(0.4, 0.785, 0.4), bevel=0.01)
    return p.build()


def tapers(p, y, spots):
    p.slot = 'plain'
    for x, z, h in spots:
        p.cylinder((x, y + h / 2, z), 0.036, h, WAX, segments=8, radius2=0.03)
    p.slot = 'glow'
    for x, z, h in spots:
        p.cylinder((x, y + h + 0.04, z), 0.016, 0.08, FIRE, segments=6, radius2=0.002, glow=True)


def candles():
    p = piece('candles', 132)
    post(p)
    tapers(p, 0.84, ((0, 0, 0.2), (0.1, 0.06, 0.12), (-0.09, 0.08, 0.15), (0.03, -0.11, 0.09), (-0.1, -0.07, 0.07)))
    return p.build()


def jars():
    p = piece('jars', 140)
    p.slot = 'plain'
    for x, z, s, c in ((-0.18, -0.12, 1.0, 0), (0.2, -0.16, 0.8, 1), (0.04, 0.2, 0.62, 2)):
        k = CLAY[c]
        for y, r0, r1, h in ((0.06, 0.09, 0.15, 0.12), (0.2, 0.15, 0.19, 0.16), (0.36, 0.19, 0.13, 0.16), (0.48, 0.13, 0.065, 0.08), (0.55, 0.06, 0.085, 0.07)):
            p.cylinder((x, y * s, z), r0 * s, h * s, k, segments=14, radius2=r1 * s, shade=0.04)
        p.cylinder((x, 0.587 * s, z), 0.06 * s, 0.012, srgb(0x15110f), segments=12)
        p.cylinder((x, 0.29 * s, z), 0.196 * s, 0.03 * s, [ch * 0.7 for ch in k], segments=14)
    return p.build()


def cask():
    """An upright cask as tall as a man, on a low cradle."""
    p = piece('cask', 141)
    p.slot = 'oak'
    rings = ((0.0, 0.3), (0.25, 0.37), (0.55, 0.4), (0.85, 0.37), (1.1, 0.3))
    for (y0, r0), (y1, r1) in zip(rings, rings[1:]):
        for i in range(16):
            a = (i + 0.5) / 16 * math.tau
            rad = (r0 + r1) / 2 - 0.02
            p.block((math.sin(a) * rad, 0.08 + (y0 + y1) / 2, math.cos(a) * rad), (0.15, y1 - y0 + 0.004, 0.045), OAK if i % 3 else OAK2, rot=(math.atan2(r1 - r0, y1 - y0), a, 0), bevel=0.006, shade=0.1)
    p.cylinder((0, 1.14, 0), 0.29, 0.03, OAK2, segments=16)
    p.slot = 'plain'
    for y, r in ((0.2, 0.34), (0.42, 0.395), (0.86, 0.395), (1.08, 0.335)):
        p.cylinder((0, y, 0), r + 0.005, 0.05, IRON, segments=20)
    p.slot = 'oak'
    for x in (-0.25, 0.25):
        p.block((x, 0.05, 0), (0.12, 0.1, 0.8), OAK2, bevel=0.015)
    return p.build()


def books():
    p = piece('books', 142)
    r = p.rnd
    p.slot = 'plain'
    for x, z, n in ((-0.2, -0.1, 5), (0.18, 0.05, 3), (-0.02, 0.27, 2)):
        y = 0
        for _ in range(n):
            h, w, d, a = r.uniform(0.05, 0.085), r.uniform(0.2, 0.28), r.uniform(0.26, 0.34), r.uniform(-0.5, 0.5)
            c = r.choice(kit.BOOKS)
            p.block((x, y + h / 2, z), (w - 0.02, h - 0.02, d - 0.015), srgb(0xcfc09a), rot=(0, a, 0), bevel=0)
            for yy in (0.007, h - 0.007):
                p.block((x, y + yy, z), (w, 0.014, d), c, rot=(0, a, 0), bevel=0.003)
            p.block((x - math.cos(a) * w / 2, y + h / 2, z + math.sin(a) * w / 2), (0.014, h, d), c, rot=(0, a, 0), bevel=0.003)
            y += h
    for x, z, a in ((0.3, -0.25, 0.4), (0.33, 0.33, 1.2)):  # an open one and loose leaves
        for s in (-1, 1):
            p.block((x + math.cos(a) * 0.09 * s, 0.03, z - math.sin(a) * 0.09 * s), (0.17, 0.02, 0.24), srgb(0xd9cca8), rot=(0, a, 0.16 * -s), bevel=0.004)
    return p.build()


def plinth():
    p = piece('plinth', 143)
    p.block((0, -0.1, 0), (0.86, 0.5, 0.86), STONE[3], bevel=0.04)
    p.block((0, 0.18, 0), (0.94, 0.1, 0.94), STONE[1], bevel=0.035)
    p.block((0, 0.25, 0), (0.6, 0.05, 0.6), STONE[0], bevel=0.02)
    return p.build()


def lantern():
    p = piece('lantern', 144)
    p.block((0, -0.1, 0), (0.5, 0.5, 0.5), STONE[3], bevel=0.04)
    p.block((0, 0.18, 0), (0.58, 0.08, 0.58), STONE[1], bevel=0.03)
    p.slot = 'plain'
    p.block((0, 0.24, 0), (0.32, 0.04, 0.32), IRON, bevel=0.008)
    for x in (-0.13, 0.13):
        for z in (-0.13, 0.13):
            p.block((x, 0.38, z), (0.02, 0.26, 0.02), IRON, bevel=0)
    p.cylinder((0, 0.55, 0), 0.1, 0.1, IRON, segments=4, rot=(0, math.pi / 4, 0), radius2=0.03)  # small: the flame is looked at from above
    p.slot = 'glow'
    p.block((0, 0.37, 0), (0.24, 0.24, 0.24), FIRE, bevel=0.03, glow=True)
    return p.build()


def rosette():
    """A compass laid in the floor: rings of slabs and an eight-pointed star, a hair proud of the paving."""
    p = piece('rosette', 145)
    r = p.rnd
    for rad, n, w, col, y in ((1.36, 30, 0.2, STONE, 0.02), (0.98, 22, 0.1, DARK, 0.024)):
        for i in range(n):
            a = (i + 0.5) / n * math.tau
            p.block((math.sin(a) * rad, y / 2, math.cos(a) * rad), (math.tau * rad / n - 0.012, y, w), r.choice(col), rot=(0, a, 0), bevel=0.006)
    p.cylinder((0, 0.008, 0), 0.9, 0.016, DARK[1], segments=40)
    for i in range(8):
        a, long = i * math.pi / 4, 0.86 if i % 2 == 0 else 0.56
        for s in (-1, 1):  # each point in two facets, light and dark
            c = STONE[2] if s > 0 else DARK[2]
            for k in range(6):
                t = (k + 0.5) / 6
                p.block((math.sin(a) * long * t + math.cos(a) * s * 0.055 * (1 - t), 0.022, math.cos(a) * long * t - math.sin(a) * s * 0.055 * (1 - t)), (0.11 * (1 - t), 0.02, long / 6), c, rot=(0, a, 0), bevel=0, shade=0.03)
    p.cylinder((0, 0.03, 0), 0.13, 0.03, STONE[0], segments=16)
    return p.build()


def pillar(state):
    p = piece('pillar_' + state, 150)
    r = p.rnd
    p.block((0, 0.1, 0), (0.92, 0.2, 0.92), STONE[1], bevel=0.04)
    p.block((0, 0.26, 0), (0.76, 0.12, 0.76), STONE[2], bevel=0.035)
    if state == 'fallen':
        p.cylinder((0, 0.55, 0), 0.27, 0.5, STONE[0], segments=12, rot=(0.04, 0, 0.05))
        p.cylinder((0.1, 0.84, 0.03), 0.25, 0.16, STONE[3], segments=9, rot=(0.3, 0.2, -0.35), jitter=0.03)
        p.cylinder((0.32, 0.22, 0.26), 0.25, 0.5, STONE[3], rot=(1.45, 0.6, 0.1), segments=12)
        p.cylinder((-0.34, 0.2, 0.1), 0.24, 0.42, STONE[0], rot=(1.4, -0.8, 0.3), segments=12)
        for _ in range(20):
            a, d, s = r.uniform(0, math.tau), r.uniform(0.3, 0.62), r.uniform(0.08, 0.24)
            p.block((math.cos(a) * d, s * 0.35, math.sin(a) * d), (s, s * 0.8, s * r.uniform(0.7, 1.4)), r.choice(STONE), rot=(r.uniform(-0.6, 0.6), a, r.uniform(-0.6, 0.6)), bevel=0.025)
        return p.build()
    hurt = state == 'cracked'
    for k in range(6):
        dx, dz = (0.03 * (-1) ** k, 0.022 * (k % 3 - 1)) if hurt and k else (0, 0)
        y = 0.32 + (k + 0.5) * 0.31
        c = [ch * (0.85 if hurt and k in (1, 3) else 1) for ch in STONE[k % 5]]
        p.cylinder((dx, y, dz), 0.25, 0.3, c, segments=12, rot=(0, k * 0.4, 0), shade=0.04)
        for a in range(4):  # a colonnette on each side
            if hurt and (k + a) % 5 == 0:
                continue
            s, co = math.sin(a * math.pi / 2), math.cos(a * math.pi / 2)
            p.cylinder((dx + s * 0.25, y, dz + co * 0.25), 0.07, 0.305, STONE[(k + a) % 5], segments=8, shade=0.04)
    p.block((0, 2.23, 0), (0.7, 0.1, 0.7), STONE[2], bevel=0.03)
    p.block((0, 2.37, 0), (0.9, 0.18, 0.9), STONE[0], bevel=0.045)
    for sx, sz in ((1, 0), (-1, 0), (0, 1), (0, -1)):  # the ribs leaving the capital, cut with the vault
        for i in range(1):
            p.block((sx * (0.3 + 0.19 * i), 2.54 + 0.16 * i, sz * (0.3 + 0.19 * i)), (0.26 if sx else 0.2, 0.2, 0.26 if sz else 0.2), STONE[(i + 3) % 5], rot=(-0.6 * sz, 0, 0.6 * sx), bevel=0.025)
    p.block((0, 2.58, 0), (0.5, 0.26, 0.5), STONE[1], bevel=0.04)
    if hurt:
        p.slot = 'plain'
        dark = srgb(0x0c0a09)
        for a0 in (0.5, 2.1, 3.7, 5.2):
            a, y = a0, 0.36
            for _ in range(8):
                na, ny = a + r.uniform(-0.3, 0.3), y + r.uniform(0.12, 0.24)
                q = lambda a, y: (math.cos(a) * 0.26, y, math.sin(a) * 0.26)
                p.log(q(a, y), q(na, ny), 0.02, dark, dark, segments=5)
                a, y = na, ny
        p.slot = 'vault'
        for _ in range(10):
            a, d, s = r.uniform(0, math.tau), r.uniform(0.44, 0.58), r.uniform(0.06, 0.16)
            p.block((math.cos(a) * d, s * 0.4, math.sin(a) * d), (s, s * 0.8, s), r.choice(STONE), rot=(0.2, a, 0.3), bevel=0.015)
    return p.build()


PIECES = {
    'base': base, 'steps': steps, 'kerb': kerb, 'wall_a': lambda: wall(0), 'wall_b': lambda: wall(1), 'window': window, 'niche': niche, 'column': column, 'rail_a': lambda: rail(0), 'rail_b': lambda: rail(1),
    'flight': flight, 'newel': newel, 'candles': candles, 'jars': jars, 'cask': cask, 'books': books, 'plinth': plinth, 'lantern': lantern, 'rosette': rosette,
    **{f'pillar_{s}': (lambda s=s: pillar(s)) for s in ('whole', 'cracked', 'fallen')},
}
if __name__ == '__main__':
    want = [a for a in sys.argv[1:] if a in PIECES] or list(PIECES)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    made = [PIECES[n]() for n in want]
    optimize = '--no-optimize' not in sys.argv
    sys.argv.append('--no-optimize')  # export() would compress them one by one
    for ob in made:
        export(ob)
    if optimize:
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(lambda ob: subprocess.run(['node', 'tools/optimize-glb.mjs', str(OUT / f'{ob.name}.glb'), '--webp'], cwd=ROOT, check=True, capture_output=True), made))
        print('[vault]', sum((OUT / f'{ob.name}.glb').stat().st_size for ob in made) // 1024, 'KiB')
