"""The machinery of the crucible pact, one function to a machine (machine.py lays and moves their parts).

  pnpm -s blender art/scripts/masonry/machines.py [name …] [--sheet] [--pose clip:seconds]
Writes crisol_<name>.glb and art/blender/crisol/machines.blend; the front of every one looks to -y, and a cell is a unit.
"""
import math
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import bpy  # noqa: E402
import numpy as np  # noqa: E402

import pieces  # noqa: E402
from crypt_kit import EMBER, grid, halo, lump  # noqa: E402
from lay import load_banks, materials  # noqa: E402
from machine import *  # noqa: E402, F403
from pieces import fresh, timber  # noqa: E402
from sculpt import ROOT  # noqa: E402

MACHINES = {}
DARK = np.array((0.02, 0.018, 0.018))
HOT = tuple(np.array(EMBER) * 0.9)


def machine(f): MACHINES[f.__name__] = f; return f


def plinth(p, w, d, h=0.12, tint=0.85):
    """Two slabs of the house's stone under anything heavy."""
    p.put('slab_1', (0, 0, h / 2), (w, d, h), tint=tint, jitter=0)


@machine
def core(m):
    """A condensation core: a bulb of blown glass in a cage of bronze, with a ring that rides round it."""
    p = m.part('body')
    turned(p, 'iron', (0, 0, 0), [(0.0005, 0), (0.15, 0), (0.165, 0.02), (0.15, 0.05), (0.10, 0.065), (0.10, 0.10), (0.0005, 0.10)], BRASS, 20)
    for z in (0.10, 0.50): turned(p, 'iron', (0, 0, z), [(0.085, 0), (0.115, 0.008), (0.115, 0.034), (0.085, 0.042)], BRASS * 0.9, 20)
    for i in range(4):
        a = i * PI / 2 + PI / 4; c, s = math.cos(a), math.sin(a); pts = [(c * r, s * r, z) for r, z in ((0.105, 0.11), (0.185, 0.18), (0.205, 0.31), (0.18, 0.44), (0.105, 0.515))]; pipe(p, pts, 0.011, BRASS * 0.85, bend=0.08, n=6, collars=())
    turned(p, 'iron', (0, 0, 0.54), [(0.11, 0), (0.10, 0.03), (0.05, 0.05), (0.035, 0.07), (0.0005, 0.07)], BRASS, 18); torus(p, 'iron', (0, 0, 0.655), 0.052, 0.012, BRASS, (0, 1, 0), 18, 6)
    f = m.part('fluid', (0, 0, 0.12), 'body')
    vessel(p, (0, 0, 0.12), [(0.075, 0), (0.12, 0.03), (0.158, 0.10), (0.168, 0.19), (0.150, 0.28), (0.10, 0.36), (0.075, 0.39)], GREEN, 0.30, 22, into=f)
    h = m.part('halo', (0, 0, 0.31), 'body'); torus(h, 'iron', (0, 0, 0), 0.245, 0.0085, BRASS * 1.2, (0, 0.34, 1), 40, 6)
    for i in range(3): t = i * 2 * PI / 3; a, b, _ = basis((0, 0.34, 1)); o = (a * math.cos(t) + b * math.sin(t)) * 0.245; turned(h, 'glow', o - np.array((0, 0, 0.018)), [(0.0005, 0), (0.018, 0.018), (0.0005, 0.036)], (0.55, 1.0, 0.80), 6)
    turn = lambda k: [(0, (0, 0, 0)), (1, (0, 0, 2 * PI * k)), linear]
    m.clip('idle', 6, halo_r=[(0, (0, 0, 0)), (6, (0, 0, 2 * PI)), linear], fluid_s=[(0, (1, 1, 1)), (1.5, (1, 1, 1.05)), (3, (1, 1, 0.97)), (4.5, (1, 1, 1.04)), (6, (1, 1, 1))])
    m.clip('pickup', 0.7, body_t=[(0, (0, 0, 0)), (0.25, (0, 0, -0.03)), (0.7, (0, 0, 0.75))], body_r=[(0, (0, 0, 0)), (0.7, (0, 0.18, 0.8))], halo_r=[(0, (0, 0, 0)), (0.7, (0, 0, 4))])
    m.clip('carry', 3, body_r=[(0, (0.05, 0, 0)), (0.8, (0, 0.06, 0)), (1.6, (-0.05, 0, 0)), (2.4, (0, -0.06, 0)), (3, (0.05, 0, 0))], halo_r=[(0, (0, 0, 0)), (3, (0, 0, 2 * PI)), linear])
    m.clip('drop', 0.8, body_t=[(0, (0, 0, 0.7)), (0.28, (0, 0, 0)), (0.45, (0, 0, 0.10)), (0.6, (0, 0, 0)), (0.8, (0, 0, 0))], body_r=[(0, (0.3, 0.2, 0)), (0.28, (0.14, -0.3, 0)), (0.5, (-0.10, 0.16, 0)), (0.65, (0.05, -0.05, 0)), (0.8, (0, 0, 0))])
    m.clip('stabilize', 1.6, halo_r=[(0, (0, 0, 0)), (1.6, (0, 0, 8 * PI))], halo_s=[(0, (1, 1, 1)), (0.5, (1.3, 1.3, 1)), (1.6, (1, 1, 1))], fluid_s=[(0, (1, 1, 1)), (0.4, (1, 1, 1.2)), (0.8, (1, 1, 0.8)), (1.2, (1, 1, 1.08)), (1.6, (1, 1, 1))])
    m.clip('deposit', 0.7, body_t=[(0, (0, 0, 0)), (0.7, (0, 0.5, 0))], body_s=[(0, (1, 1, 1)), (0.7, (0.4, 0.4, 0.4))])


@machine
def still(m):
    """Where a core is settled: a boiler, a column and a worm, and a cradle in front with two jaws."""
    p = m.part('body'); plinth(p, 0.94, 0.84); slab(p, (0, 0.0, 0.15), (0.84, 0.74, 0.06), IRON)
    # the boiler, riveted in three courses, under a domed head
    B = (0.0, 0.12, 0.18); turned(p, 'copper', B, [(0.20, 0), (0.25, 0.05), (0.255, 0.42), (0.255, 0.78), (0.235, 0.88), (0.17, 0.97), (0.085, 1.02), (0.07, 1.10)], COPPER, 30, age=0.42)
    for z in (0.06, 0.42, 0.79): band(p, (B[0], B[1], B[2] + z), 0.253, 0.045, BRASS * 0.8, rivet_n=18)
    turned(p, 'iron', (0, 0.12, 1.27), [(0.07, 0), (0.10, 0.01), (0.10, 0.05), (0.07, 0.06), (0.075, 0.13), (0.045, 0.19), (0.0005, 0.20)], BRASS, 16)
    # the firebox under it: a slot of fire behind three bars
    p.box((0, -0.115, 0.265), (0.20, 0.04, 0.12), DARK); p.box((0, -0.139, 0.255), (0.17, 0.004, 0.075), HOT, slot='glow')
    for x in (-0.06, 0, 0.06): rod(p, (x, -0.15, 0.20), (x, -0.15, 0.33), 0.009, IRON * 1.3)
    # the column to the left and the worm to the right
    vessel(p, (-0.335, 0.06, 0.34), [(0.05, 0), (0.09, 0.03), (0.09, 0.80), (0.05, 0.84)], GREEN, 0.60, 18)
    for z in (0.30, 1.16): turned(p, 'iron', (-0.335, 0.06, z), [(0.0005, 0), (0.105, 0), (0.105, 0.045), (0.06, 0.06), (0.0005, 0.06)], BRASS, 18)
    for i in range(3): a = i * 2 * PI / 3 + 0.3; rod(p, (-0.335 + math.cos(a) * 0.102, 0.06 + math.sin(a) * 0.102, 0.18), (-0.335 + math.cos(a) * 0.102, 0.06 + math.sin(a) * 0.102, 1.17), 0.011, BRASS * 0.8, n=6)
    turned(p, 'glass', (0.335, 0.06, 0.34), [(0.05, 0), (0.095, 0.03), (0.095, 0.74), (0.05, 0.78)], np.array(GLASS), 18); spring(p, (0.335, 0.06, 0.38), 0.058, 0.68, 8, 0.013, COPPER * 1.2, slot='copper', age=0.2)
    for z in (0.30, 1.10): turned(p, 'iron', (0.335, 0.06, z), [(0.0005, 0), (0.108, 0), (0.108, 0.045), (0.06, 0.06), (0.0005, 0.06)], BRASS, 18)
    pipe(p, [(0, 0.12, 1.44), (0, 0.12, 1.60), (-0.335, 0.06, 1.60), (-0.335, 0.06, 1.20)], 0.030, COPPER, 'copper', 0.14, age=0.35, collars=(0, -1))
    pipe(p, [(-0.335, 0.06, 0.32), (-0.335, 0.30, 0.32), (0.335, 0.30, 0.32), (0.335, 0.30, 1.26), (0.335, 0.06, 1.26), (0.335, 0.06, 1.14)], 0.024, COPPER * 0.9, 'copper', 0.09, age=0.5, collars=(-1,))
    # the cradle
    turned(p, 'iron', (0, -0.27, 0.18), [(0.13, 0), (0.13, 0.03), (0.05, 0.06), (0.045, 0.15), (0.12, 0.19), (0.19, 0.21), (0.20, 0.24), (0.17, 0.235), (0.16, 0.215), (0.0005, 0.21)], BRASS * 0.85, 24)
    for s, n in ((-1, 'left'), (1, 'right')):
        rod(p, (s * 0.25, -0.24, 0.18), (s * 0.25, -0.24, 0.62), 0.020, IRON * 1.5); turned(p, 'iron', (s * 0.25, -0.24, 0.60), [(0.032, 0), (0.032, 0.05), (0.0005, 0.06)], BRASS, 10)
        j = m.part(n, (s * 0.25, -0.24, 0.56), 'body'); torus(j, 'iron', (-s * 0.115, -0.03, 0), 0.125, 0.014, BRASS, (0, 0, 1), 12, 6, arc=(PI * 0.62, PI * 1.38) if s < 0 else (-PI * 0.38, PI * 0.38)); slab(j, (0, 0, 0), (0.05, 0.05, 0.07), IRON * 1.3)
    # what is worked by hand: the valve and the pump
    pipe(p, [(0.19, 0.02, 0.66), (0.30, -0.12, 0.66), (0.30, -0.26, 0.66)], 0.026, COPPER, 'copper', 0.06, age=0.3, collars=(0,)); turned(p, 'iron', (0.30, -0.22, 0.66), [(0.045, 0), (0.045, 0.10), (0.02, 0.12), (0.02, 0.17)], BRASS * 0.8, 12, (0, -1, 0))
    v = m.part('valve', (0.30, -0.40, 0.66), 'body'); handwheel(v, (0, 0, 0), 0.115, (0, -1, 0), WINE, 5)
    turned(p, 'iron', (-0.32, -0.26, 0.18), [(0.075, 0), (0.075, 0.03), (0.055, 0.04), (0.055, 0.30), (0.07, 0.31), (0.07, 0.34), (0.03, 0.345)], IRON * 1.5, 18); band(p, (-0.32, -0.26, 0.30), 0.056, 0.03, BRASS)
    r = m.part('pump', (-0.32, -0.26, 0.52), 'body'); rod(r, (0, 0, -0.16), (0, 0, 0.18), 0.016, STEEL); turned(r, 'iron', (0, 0, 0.17), [(0.0005, 0), (0.042, 0.008), (0.05, 0.03), (0.042, 0.055), (0.0005, 0.062)], BRASS, 14)
    dial(p, (0, -0.185, 0.86), 0.085); d = m.part('needle', (0, -0.19, 0.86), 'body'); needle(d, 0.08)
    low, high = (0, 2.1, 0), (0, -1.5, 0); low, high = (0, -2.0, 0), (0, 1.4, 0)
    m.clip('idle', 5, needle_r=[(0, low), (1.2, (0, -1.8, 0)), (2.6, (0, -2.1, 0)), (4, (0, -1.85, 0)), (5, low)])
    m.clip('activate', 0.9, valve_r=[(0, (0, 0, 0)), (0.9, (0, 3 * PI, 0))], left_r=[(0, (0, 0, 0)), (0.9, (0, 0, 0.35))], right_r=[(0, (0, 0, 0)), (0.9, (0, 0, -0.35))], needle_r=[(0, low), (0.9, (0, -1.2, 0))])
    up, dn = (0, 0, 0.0), (0, 0, -0.15)
    m.clip('process', 2.0, pump_t=[(0, up), (0.3, dn), (0.62, up), (0.95, dn), (1.3, up), (1.62, dn), (2.0, up)], left_r=[(0, (0, 0, 0.35)), (2, (0, 0, 0.35))], right_r=[(0, (0, 0, -0.35)), (2, (0, 0, -0.35))], needle_r=[(0, (0, -1.2, 0)), (1.2, high), (1.4, (0, 1.1, 0)), (1.6, high), (2.0, (0, 0.3, 0))])
    m.clip('ready', 0.8, left_r=[(0, (0, 0, 0.35)), (0.5, (0, 0, -0.10)), (0.8, (0, 0, 0))], right_r=[(0, (0, 0, -0.35)), (0.5, (0, 0, 0.10)), (0.8, (0, 0, 0))], valve_r=[(0, (0, 0, 0)), (0.8, (0, -3 * PI, 0))], needle_r=[(0, (0, 0.3, 0)), (0.8, low)])
    m.clip('disabled', 0.4, needle_r=[(0, low), (0.4, (0, -2.35, 0))])


@machine
def terminal(m):
    """The extraction terminal: an iron drum lying on its cradle, a hatch in its face, and a row of five bottles that fill as cores go in."""
    p = m.part('body'); plinth(p, 0.96, 0.9)
    for y in (-0.20, 0.24):
        slab(p, (0, y, 0.21), (0.80, 0.09, 0.18), IRON * 1.2)
        for s in (-1, 1): slab(p, (s * 0.33, y, 0.36), (0.13, 0.08, 0.16), IRON * 1.1)
    C = np.array((0, 0, 0.74)); turned(p, 'iron', C + (0, 0.38, 0), [(0.0005, -0.05), (0.20, -0.035), (0.36, 0.02), (0.41, 0.08), (0.41, 0.70)], IRON * 1.25, 36, (0, -1, 0))
    for y in (0.26, 0.02, -0.20): band(p, C + (0, y, 0), 0.41, 0.05, IRON * 1.7, (0, -1, 0), 36, rivet_n=20)
    turned(p, 'iron', C + (0, -0.32, 0), [(0.41, -0.01), (0.46, 0), (0.46, 0.05), (0.33, 0.055), (0.31, 0.02), (0.31, -0.10)], BRASS * 0.85, 36, (0, -1, 0))
    for i in range(12): a = i * PI / 6 + PI / 12; turned(p, 'iron', C + (math.cos(a) * 0.395, -0.37, math.sin(a) * 0.395), [(0.022, 0), (0.022, 0.02), (0.0005, 0.026)], STEEL, 6, (0, -1, 0))
    turned(p, 'plain', C + (0, -0.24, 0), [(0.31, 0), (0.0005, 0)], DARK, 24, (0, -1, 0)); torus(p, 'glow', C + (0, -0.25, 0), 0.2, 0.012, (0.25, 0.7, 0.55), (0, -1, 0), 24, 5)
    h = m.part('hatch', (-0.37, -0.385, 0.74), 'body'); O = np.array((0.37, 0, 0))
    turned(h, 'iron', O, [(0.325, -0.03), (0.33, 0.01), (0.27, 0.045), (0.20, 0.06), (0.125, 0.065)], IRON * 1.6, 30, (0, -1, 0)); turned(h, 'iron', O, [(0.125, 0.05), (0.15, 0.075), (0.125, 0.09), (0.105, 0.075)], BRASS, 22, (0, -1, 0)); turned(h, 'glass', O, [(0.11, 0.07), (0.07, 0.085), (0.0005, 0.09)], np.array(GLASS), 18, (0, -1, 0))
    for z in (-0.12, 0.12): slab(h, (0.05, -0.015, z), (0.16, 0.035, 0.05), BRASS * 0.7); turned(p, 'iron', C + (-0.37, -0.385, z - 0.035), [(0.0005, 0), (0.024, 0), (0.024, 0.07), (0.0005, 0.07)], BRASS, 10)
    for i in range(3): a = i * 2 * PI / 3 + PI / 2; rod(h, O + (math.cos(a) * 0.12, -0.10, math.sin(a) * 0.12), O + (math.cos(a) * 0.29, -0.055, math.sin(a) * 0.29), 0.013, STEEL)
    # the five bottles on their rail
    slab(p, (0, -0.02, 1.215), (0.74, 0.15, 0.05), BRASS * 0.7); slab(p, (0, -0.02, 1.165), (0.30, 0.12, 0.08), IRON * 1.4)
    for i in range(5):
        x = (i - 2) * 0.142; turned(p, 'glass', (x, -0.02, 1.24), [(0.035, 0), (0.05, 0.02), (0.05, 0.13), (0.028, 0.17), (0.02, 0.20)], np.array(GLASS), 14); turned(p, 'iron', (x, -0.02, 1.43), [(0.026, 0), (0.026, 0.03), (0.0005, 0.042)], BRASS, 10)
        f = m.part(f'fill{i + 1}', (x, -0.02, 1.25), 'body'); turned(f, 'fluid', (0, 0, 0), [(0.0005, 0), (0.028, 0), (0.040, 0.014), (0.040, 0.115), (0.022, 0.15), (0.0005, 0.152)], GREEN, 12)
    # its pipes, down into the floor and back into the crag, and the lever that seals it
    pipe(p, [(0.30, 0.20, 0.98), (0.30, 0.20, 1.36), (0.30, 0.46, 1.36), (0.30, 0.46, 0.0)], 0.055, COPPER, 'copper', 0.13, age=0.45, collars=(0, -1)); pipe(p, [(-0.30, 0.20, 0.98), (-0.30, 0.20, 1.24), (-0.30, 0.46, 1.24), (-0.30, 0.46, 0.0)], 0.055, COPPER * 0.9, 'copper', 0.13, age=0.6, collars=(0, -1))
    turned(p, 'iron', (0.445, -0.08, 0.50), [(0.06, 0), (0.06, 0.03), (0.0005, 0.035)], BRASS, 14, (1, 0, 0)); l = m.part('lever', (0.47, -0.08, 0.50), 'body'); rod(l, (0, 0, 0), (0, 0, 0.40), 0.015, STEEL); turned(l, 'iron', (0, 0, 0.38), [(0.0005, 0), (0.028, 0.012), (0.028, 0.10), (0.0005, 0.115)], WINE, 10)
    m.clip('idle', 0.1, lever_r=[(0, (0, 0, 0)), (0.1, (0, 0, 0))])
    m.clip('accept', 2.4, hatch_r=[(0, (0, 0, 0)), (0.7, (0, 0, -1.9)), (1.5, (0, 0, -1.9)), (2.1, (0, 0, 0)), (2.4, (0, 0, 0))], lever_r=[(0, (0, 0, 0)), (1.9, (0, 0, 0)), (2.15, (1.0, 0, 0)), (2.4, (0, 0, 0))])
    m.clip('secured', 0.8, lever_r=[(0, (0, 0, 0)), (0.5, (1.25, 0, 0)), (0.62, (1.1, 0, 0)), (0.8, (1.2, 0, 0))])


@machine
def panel(m):
    """What sets the lift going: a cast post with a sloping face, a lever and two lamps."""
    p = m.part('body'); plinth(p, 0.62, 0.62, 0.10); turned(p, 'iron', (0, 0, 0.10), [(0.22, 0), (0.22, 0.04), (0.13, 0.09), (0.10, 0.20), (0.10, 0.52), (0.15, 0.60)], IRON * 1.4, 8, spin=PI / 8)
    slab(p, (0, 0.02, 0.74), (0.46, 0.30, 0.12), IRON * 1.3, bevel=0.03); slab(p, (0, 0.05, 0.86), (0.46, 0.20, 0.16), IRON * 1.2, bevel=0.03); slab(p, (0, -0.045, 0.865), (0.40, 0.02, 0.12), BRASS * 0.8, bevel=0.008)
    dial(p, (-0.12, -0.07, 0.865), 0.05); d = m.part('needle', (-0.12, -0.075, 0.865), 'body'); needle(d, 0.048)
    for x, c in ((0.02, (0.9, 0.22, 0.12)), (0.12, (0.3, 0.9, 0.45))): turned(p, 'iron', (x, -0.05, 0.865), [(0.034, 0), (0.034, 0.018), (0.026, 0.022)], BRASS, 12, (0, -1, 0)); turned(p, 'glow', (x, -0.06, 0.865), [(0.026, 0), (0.018, 0.016), (0.0005, 0.022)], c, 10, (0, -1, 0))
    for x in (0.215, 0.265): turned(p, 'iron', (x, -0.02, 0.74), [(0.0005, 0), (0.085, 0), (0.085, 0.016), (0.0005, 0.016)], BRASS * 0.8, 18, (1, 0, 0))
    l = m.part('lever', (0.256, -0.02, 0.74), 'body'); rod(l, (0, 0, 0), (0, 0, 0.36), 0.014, STEEL); turned(l, 'iron', (0, 0, 0.33), [(0.0005, 0), (0.026, 0.010), (0.026, 0.09), (0.0005, 0.10)], WINE, 10)
    pipe(p, [(0, 0.14, 0.72), (0, 0.24, 0.72), (0, 0.24, 0.02)], 0.035, COPPER, 'copper', 0.07, age=0.5, collars=())
    m.clip('idle', 4, lever_r=[(0, (-0.7, 0, 0)), (4, (-0.7, 0, 0))], needle_r=[(0, (0, -1.9, 0)), (2, (0, -1.75, 0)), (4, (0, -1.9, 0))])
    m.clip('pull', 1.0, lever_r=[(0, (-0.7, 0, 0)), (0.55, (0.8, 0, 0)), (0.7, (0.62, 0, 0)), (1.0, (0.7, 0, 0))], needle_r=[(0, (0, -1.9, 0)), (0.6, (0, 1.2, 0)), (1.0, (0, 0.6, 0))])
    m.clip('spent', 4, lever_r=[(0, (0.7, 0, 0)), (4, (0.7, 0, 0))], needle_r=[(0, (0, 0.6, 0)), (2, (0, 0.8, 0)), (4, (0, 0.6, 0))])


@machine
def thermal(m):
    """The thermal regulator: a pump with a rocking beam, a wheel as wide as a man's arms, and the pressure on a face you can read from the ring."""
    p = m.part('body'); plinth(p, 1.0, 0.94, 0.14); slab(p, (0, 0.02, 0.17), (0.90, 0.82, 0.06), IRON)
    turned(p, 'iron', (-0.24, 0.12, 0.20), [(0.24, 0), (0.24, 0.05), (0.215, 0.07), (0.215, 0.80), (0.19, 0.90), (0.12, 0.96), (0.07, 0.98)], WINE * 0.9, 28)
    for z in (0.32, 0.62, 0.94): band(p, (-0.24, 0.12, z), 0.215, 0.045, BRASS * 0.8, rivet_n=16)
    pipe(p, [(-0.24, 0.12, 1.16), (-0.24, 0.12, 1.92)], 0.055, IRON * 1.3, n=14, collars=(0,)); turned(p, 'iron', (-0.24, 0.12, 1.88), [(0.055, 0), (0.10, 0.10), (0.11, 0.10), (0.11, 0.13), (0.05, 0.13)], BRASS * 0.8, 16)
    # the beam on its column
    for s in (-1, 1): rod(p, (0.10 + s * 0.05, 0.20, 0.20), (0.10, 0.20, 1.46), 0.022, IRON * 1.4)
    turned(p, 'iron', (0.10, 0.12, 1.46), [(0.0005, 0), (0.045, 0), (0.045, 0.16), (0.0005, 0.16)], BRASS, 14, (0, 1, 0))
    b = m.part('beam', (0.10, 0.20, 1.46), 'body'); slab(b, (0, 0, 0), (0.70, 0.045, 0.075), IRON * 1.6, bevel=0.012); slab(b, (0, 0, 0.05), (0.40, 0.03, 0.05), IRON * 1.6, bevel=0.01)
    for x in (-0.33, 0.33): turned(b, 'iron', (x, -0.04, 0), [(0.0005, 0), (0.05, 0), (0.05, 0.08), (0.0005, 0.08)], BRASS, 12, (0, 1, 0))
    turned(p, 'iron', (0.38, 0.20, 0.20), [(0.095, 0), (0.095, 0.04), (0.075, 0.05), (0.075, 0.50), (0.095, 0.51), (0.095, 0.55), (0.03, 0.56)], IRON * 1.5, 18); band(p, (0.38, 0.20, 0.45), 0.075, 0.04, BRASS)
    r = m.part('piston', (0.41, 0.20, 1.05), 'body'); rod(r, (0, 0, -0.40), (0, 0, 0.40), 0.019, STEEL); turned(r, 'iron', (0, 0, 0.36), [(0.0005, 0), (0.035, 0.01), (0.035, 0.07), (0.0005, 0.08)], BRASS, 12)
    # the wheel, before a gearbox
    slab(p, (0.10, -0.16, 0.50), (0.30, 0.26, 0.60), IRON * 1.3, bevel=0.035); turned(p, 'iron', (0.10, -0.29, 0.66), [(0.11, 0), (0.11, 0.02), (0.055, 0.04), (0.055, 0.10)], BRASS, 18, (0, -1, 0))
    w = m.part('wheel', (0.10, -0.42, 0.66), 'body'); handwheel(w, (0, 0, 0), 0.33, (0, -1, 0), WINE * 1.5, 6, r=0.026)
    for i in range(6): a = (i + 0.5) * PI / 3; turned(w, 'iron', (math.cos(a) * 0.33, 0, math.sin(a) * 0.33), [(0.018, 0), (0.024, 0.05), (0.018, 0.09), (0.0005, 0.095)], BRASS, 8, (math.cos(a), 0, math.sin(a)))
    rod(p, (0.10, -0.12, 0.80), (0.10, -0.12, 1.12), 0.028, IRON * 1.5); dial(p, (0.10, -0.17, 1.24), 0.155); d = m.part('needle', (0.10, -0.177, 1.24), 'body'); needle(d, 0.15)
    pipe(p, [(-0.03, 0.10, 0.90), (0.10, 0.10, 0.90), (0.10, 0.10, 1.24), (0.10, -0.10, 1.24)], 0.026, COPPER, 'copper', 0.06, age=0.3, collars=(0,)); pipe(p, [(-0.40, -0.02, 0.45), (-0.40, -0.34, 0.45), (-0.40, -0.34, 0.02)], 0.045, COPPER, 'copper', 0.10, age=0.5, collars=(0, -1)); pipe(p, [(0.38, 0.28, 0.40), (0.38, 0.44, 0.40), (-0.24, 0.44, 0.40), (-0.24, 0.30, 0.40)], 0.036, COPPER, 'copper', 0.09, age=0.4, collars=(0, -1))
    p.box((-0.24, -0.10, 0.40), (0.14, 0.03, 0.10), DARK); p.box((-0.24, -0.117, 0.40), (0.11, 0.004, 0.07), HOT, slot='glow')
    rock = lambda k, n, T: ([(i * T / n, (0, k if i % 2 else -k if i else 0, 0)) for i in range(n)] + [(T, (0, 0, 0))])
    follow = lambda keys: [(t, (0, 0, -v[1] * 0.31)) for t, v in keys]
    b_ = rock(0.20, 6, 2.4); m.clip('ready', 4, beam_r=rock(0.03, 2, 4), piston_t=follow(rock(0.03, 2, 4)), needle_r=[(0, (0, 0.2, 0)), (1, (0, 0.27, 0)), (2.4, (0, 0.12, 0)), (4, (0, 0.2, 0))])
    m.clip('activate', 2.4, wheel_r=[(0, (0, 0, 0)), (1.9, (0, 5 * PI, 0)), (2.4, (0, 5 * PI - 0.15, 0))], beam_r=b_, piston_t=follow(b_), needle_r=[(0, (0, 0.2, 0)), (0.6, (0, 0.6, 0)), (2.4, (0, -1.7, 0))])
    m.clip('cooldown', 5, beam_r=[(0, (0, 0, 0)), (5, (0, 0, 0))], needle_r=[(0, (0, -1.7, 0)), (2.5, (0, -1.6, 0)), (5, (0, -1.7, 0))])


@machine
def cooling(m):
    """The cooling sluice: a gate in an iron frame, the wheel that lifts it, a glass tank to one side, and the water it lets out."""
    p = m.part('body'); plinth(p, 1.0, 0.80, 0.12)
    for s in (-1, 1): slab(p, (0.14 + s * 0.29, 0, 0.72), (0.10, 0.20, 1.24), IRON * 1.3, bevel=0.02); slab(p, (0.14 + s * 0.29, -0.115, 0.55), (0.04, 0.03, 0.80), BRASS * 0.7, bevel=0.006)
    slab(p, (0.14, 0, 1.36), (0.74, 0.24, 0.12), IRON * 1.4, bevel=0.03); slab(p, (0.14, 0, 0.17), (0.50, 0.26, 0.10), IRON * 1.1); slab(p, (0.14, 0.09, 0.60), (0.48, 0.04, 0.80), IRON * 0.6, bevel=0.004)
    for x in (-0.12, 0.02, 0.26, 0.40): rivet(p, (x, -0.12, 1.36), (0, -1, 0), 0.02, BRASS)
    g = m.part('gate', (0.14, 0, 0.56), 'body'); slab(g, (0, -0.02, 0), (0.47, 0.05, 0.72), IRON * 1.7, bevel=0.012)
    for z in (-0.24, 0, 0.24): slab(g, (0, -0.055, z), (0.45, 0.025, 0.05), IRON * 1.9, bevel=0.008)
    for z in (-0.24, 0, 0.24):
        for x in (-0.18, -0.06, 0.06, 0.18): rivet(g, (x, -0.067, z), (0, -1, 0), 0.014, STEEL)
    rod(g, (0, -0.02, 0.34), (0, -0.02, 1.10), 0.018, STEEL)
    for i in range(16): slab(g, (0, -0.036, 0.44 + i * 0.04), (0.03, 0.018, 0.018), STEEL, bevel=0.004)
    w = m.part('wheel', (0.14, -0.20, 1.40), 'body'); handwheel(w, (0, 0, 0), 0.21, (0, -1, 0), np.array((0.05, 0.16, 0.17)), 5, r=0.02); turned(p, 'iron', (0.14, -0.10, 1.40), [(0.05, 0), (0.05, 0.06), (0.025, 0.07), (0.025, 0.10)], BRASS, 14, (0, -1, 0))
    # the tank, in its cage
    T = (-0.36, 0.06, 0.12); turned(p, 'iron', T, [(0.0005, 0), (0.18, 0), (0.18, 0.06), (0.15, 0.08), (0.0005, 0.08)], BRASS * 0.8, 22); f = m.part('level', (T[0], T[1], 0.20), 'body')
    vessel(p, (T[0], T[1], 0.20), [(0.12, 0), (0.145, 0.03), (0.145, 0.88), (0.10, 0.97)], TEAL, 0.72, 22, into=f); turned(p, 'iron', (T[0], T[1], 1.16), [(0.0005, 0), (0.16, 0), (0.16, 0.05), (0.09, 0.09), (0.05, 0.15), (0.0005, 0.15)], BRASS * 0.8, 22)
    for i in range(4): a = i * PI / 2 + PI / 4; rod(p, (T[0] + math.cos(a) * 0.162, T[1] + math.sin(a) * 0.162, 0.18), (T[0] + math.cos(a) * 0.162, T[1] + math.sin(a) * 0.162, 1.18), 0.012, BRASS * 0.8, n=6)
    pipe(p, [(-0.36, 0.06, 1.28), (-0.36, 0.06, 1.56), (0.14, 0.30, 1.56), (0.14, 0.30, 0.20)], 0.040, COPPER, 'copper', 0.14, age=0.7, collars=(0, -1)); dial(p, (-0.36, -0.12, 0.72), 0.06); d = m.part('needle', (-0.36, -0.126, 0.72), 'body'); needle(d, 0.056)
    # the sheet that comes under the gate and falls away in front
    s = m.part('water', (0.14, -0.05, 0.22), 'body'); u, v = np.meshgrid(np.linspace(-0.22, 0.22, 9), np.linspace(0, 1, 12)); y = -0.62 * v; z = 0.10 - 0.34 * v ** 1.7 + 0.012 * np.sin(u * 40 + v * 9); P = np.dstack([u * (1 + 0.45 * v), y, z]); grid(s, 'fluid', P, TEAL, flip=False)
    shut, none = (0, 0, 0), (1, 0.02, 0.02); openk = (0, 0, 0.42)
    m.clip('ready', 4, water_s=[(0, none), (4, none)], needle_r=[(0, (0, 1.0, 0)), (2, (0, 1.12, 0)), (4, (0, 1.0, 0))], level_s=[(0, (1, 1, 1)), (2, (1, 1, 1.015)), (4, (1, 1, 1))])
    m.clip('activate', 2.0, wheel_r=[(0, (0, 0, 0)), (1.8, (0, -5 * PI, 0)), (2.0, (0, -5 * PI, 0))], gate_t=[(0, shut), (1.8, openk), (2.0, openk)], water_s=[(0, none), (0.5, (1, 0.3, 0.4)), (1.4, (1, 1, 1)), (2.0, (1, 1, 1))], level_s=[(0, (1, 1, 1)), (2.0, (1, 1, 0.55))], needle_r=[(0, (0, 1.0, 0)), (2.0, (0, -1.4, 0))])
    m.clip('flow', 2.0, gate_t=[(0, openk), (2, openk)], water_s=[(0, (1, 1, 1)), (1, (1.03, 1.02, 0.97)), (2, (1, 1, 1))], level_s=[(0, (1, 1, 0.55)), (2, (1, 1, 0.55))], needle_r=[(0, (0, -1.4, 0)), (1, (0, -1.3, 0)), (2, (0, -1.4, 0))])
    m.clip('cooldown', 1.6, gate_t=[(0, openk), (1.2, shut), (1.6, shut)], wheel_r=[(0, (0, 0, 0)), (1.2, (0, 5 * PI, 0)), (1.6, (0, 5 * PI, 0))], water_s=[(0, (1, 1, 1)), (1.0, (1, 0.4, 0.3)), (1.6, none)], level_s=[(0, (1, 1, 0.55)), (1.6, (1, 1, 1))], needle_r=[(0, (0, -1.4, 0)), (1.6, (0, 1.0, 0))])


@machine
def purge(m):
    """The purge: one long lever on its quadrant, and three ducts with a lid each that nobody means to shut again."""
    p = m.part('body'); plinth(p, 1.0, 0.94, 0.14); slab(p, (0, 0.18, 0.34), (0.90, 0.44, 0.40), IRON * 1.2, bevel=0.04)
    for x in (-0.38, 0.38):
        for z in (0.24, 0.44): rivet(p, (x, -0.04, z), (0, -1, 0), 0.022, BRASS)
    for i, x in enumerate((-0.29, 0.0, 0.29)):
        h = (1.40, 1.72, 1.52)[i]; col = COPPER * (1, 0.9, 1.05)[i]
        pipe(p, [(x, 0.20, 0.50), (x, 0.20, h), (x, -0.10, h + 0.16)], 0.088, col, 'copper', 0.16, 16, 0.45, collars=(0,)); k = np.array((0, -0.30, 0.16)); k /= np.linalg.norm(k); e = np.array((x, -0.10, h + 0.16))
        band(p, (x, 0.20, h * 0.55 + 0.2), 0.088, 0.05, BRASS * 0.8, rivet_n=8); turned(p, 'iron', e - k * 0.02, [(0.088, 0), (0.125, 0.07), (0.135, 0.07), (0.135, 0.10), (0.085, 0.09), (0.080, 0.0)], BRASS * 0.8, 18, k); turned(p, 'plain', e + k * 0.02, [(0.10, 0), (0.0005, 0)], DARK, 14, k)
        f = m.part(f'lid{i + 1}', e + k * 0.09 + (0, 0.05, 0.115), 'body'); c = np.array((0, -0.05, -0.115)); turned(f, 'iron', c, [(0.0005, -0.004), (0.13, -0.004), (0.135, 0.016), (0.10, 0.026), (0.05, 0.030), (0.045, 0.045), (0.0005, 0.050)], IRON * 1.25, 18, k); slab(f, (0, 0, 0), (0.10, 0.03, 0.03), BRASS, bevel=0.006)
    vessel(p, (-0.36, -0.26, 0.20), [(0.06, 0), (0.085, 0.03), (0.085, 0.46), (0.04, 0.54)], VIOLET, 0.40, 16); turned(p, 'iron', (-0.36, -0.26, 0.13), [(0.0005, 0), (0.105, 0), (0.105, 0.05), (0.07, 0.08), (0.0005, 0.08)], BRASS * 0.8, 16); pipe(p, [(-0.36, -0.26, 0.72), (-0.36, -0.26, 0.88), (-0.36, 0.10, 0.88), (-0.36, 0.10, 0.52)], 0.028, COPPER, 'copper', 0.09, age=0.4, collars=(0, -1))
    # the lever and its quadrant
    Q = np.array((0.12, -0.24, 0.34)); slab(p, (0.12, -0.20, 0.24), (0.36, 0.30, 0.20), IRON * 1.3, bevel=0.03)
    for s in (-1, 1):
        torus(p, 'iron', Q + (s * 0.055, 0, 0), 0.30, 0.014, BRASS * 0.8, (1, 0, 0), 16, 6, arc=(PI * 0.24, PI * 0.96)); turned(p, 'iron', Q + (s * 0.055, 0, 0), [(0.0005, -0.015), (0.06, -0.015), (0.06, 0.015), (0.0005, 0.015)], BRASS, 14, (1, 0, 0))
    a, b, _ = basis((1, 0, 0))
    for i in range(12): t = PI * 0.27 + i * PI * 0.06; o = Q + (a * math.cos(t) + b * math.sin(t)) * 0.30; rod(p, o - (0.055, 0, 0), o + (0.055, 0, 0), 0.009, STEEL, n=6)
    l = m.part('lever', Q, 'body'); rod(l, (0, 0, -0.03), (0, 0, 0.98), 0.024, STEEL, n=10); turned(l, 'iron', (0, 0, 0.80), [(0.0005, 0), (0.042, 0.015), (0.036, 0.10), (0.042, 0.22), (0.0005, 0.25)], WINE * 1.5, 12); rod(l, (0, -0.045, 0.24), (0, -0.045, 0.76), 0.009, BRASS, n=6); slab(l, (0, -0.02, 0.30), (0.07, 0.05, 0.06), BRASS, bevel=0.01)
    up, down = (-0.35, 0, 0), (1.12, 0, 0); zero, wide = (0, 0, 0), (-1.75, 0, 0)
    m.clip('ready', 1, lever_r=[(0, up), (1, up)])
    m.clip('pull', 1.5, lever_r=[(0, up), (0.35, (-0.5, 0, 0)), (1.0, (1.2, 0, 0)), (1.12, (1.05, 0, 0)), (1.5, down)])
    m.clip('open', 1.6, lever_r=[(0, down), (1.6, down)], lid2_r=[(0, zero), (0.3, (-2.0, 0, 0)), (0.55, (-1.5, 0, 0)), (0.8, wide), (1.6, wide)], lid1_r=[(0, zero), (0.2, zero), (0.5, (-2.0, 0, 0)), (0.75, (-1.5, 0, 0)), (1.0, wide), (1.6, wide)], lid3_r=[(0, zero), (0.4, zero), (0.7, (-2.0, 0, 0)), (0.95, (-1.5, 0, 0)), (1.2, wide), (1.6, wide)])
    m.clip('spent', 1, lever_r=[(0, down), (1, down)], **{f'lid{i}_r': [(0, wide), (1, wide)] for i in (1, 2, 3)})


@machine
def furnace(m):
    """What stands where the telescope stood, on the floor of the pit: fire in four mouths, a copper hood, two bellows and its pipes out to the rim. Its foot is at -1.5."""
    g = -1.5; p = m.part('body')
    for k, (w, h, z) in enumerate(((1.9, 0.22, 0.11), (1.62, 0.16, 0.30))): turned(p, 'plain', (0, 0, g + z - h / 2), [(0.0005, 0), (w / 2 / math.cos(PI / 8) - 0.03, 0), (w / 2 / math.cos(PI / 8), 0.03), (w / 2 / math.cos(PI / 8), h - 0.03), (w / 2 / math.cos(PI / 8) - 0.03, h), (0.0005, h)], np.array((0.20, 0.195, 0.20)), 8, spin=PI / 8)
    turned(p, 'iron', (0, 0, g + 0.38), [(0.72, 0), (0.74, 0.04), (0.74, 0.12), (0.68, 0.16), (0.68, 1.02), (0.74, 1.06), (0.74, 1.16), (0.66, 1.18)], IRON * 1.2, 40)
    for z in (0.60, 1.36): band(p, (0, 0, g + z), 0.685, 0.07, IRON * 1.9, n=40, t=0.03, rivet_n=28)
    for k in range(4):  # the mouths
        a = k * PI / 2; c, s = math.cos(a), math.sin(a); R = np.array(((c, -s, 0), (s, c, 0), (0, 0, 1))); q = type(p)('mouth', seed=k)
        turned(q, 'iron', (0, -0.62, g + 0.94), [(0.30, 0), (0.33, 0.03), (0.33, 0.13), (0.25, 0.13), (0.23, 0.10), (0.23, 0.0)], BRASS * 0.75, 28, (0, -1, 0))
        P = np.array([[(x * math.sqrt(max(0.0, 1 - v * v)) * 0.235, -0.70, g + 0.94 + v * 0.235) for x in np.linspace(-1, 1, 9)] for v in np.linspace(-1, 1, 9)]); heat = np.array([[max(0.12, 0.95 - (v + 1) * 0.42) * q.rnd.uniform(0.6, 1.2) for _ in range(9)] for v in np.linspace(-1, 1, 9)]); grid(q, 'glow', P, np.array(EMBER)[None, None] * heat[..., None])
        for x in (-0.13, 0, 0.13): h = math.sqrt(0.24 ** 2 - x * x); rod(q, (x, -0.74, g + 0.94 - h), (x, -0.74, g + 0.94 + h), 0.013, IRON * 1.5)
        for i in range(8): t = i * PI / 4 + PI / 8; rivet(q, (math.cos(t) * 0.29, -0.75, g + 0.94 + math.sin(t) * 0.29), (0, -1, 0), 0.018, STEEL)
        for slot, ps in q.parts.items():
            for pos, nrm, uv, tri, col in ps: p.add(slot, pos @ R.T, nrm @ R.T, uv, tri, col)
    # the hood of copper, ribbed, up to a collar and a stack with its cowl
    H = g + 1.54; prof = [(0.70, 0), (0.74, 0.04), (0.735, 0.20), (0.69, 0.42), (0.58, 0.64), (0.42, 0.82), (0.27, 0.94), (0.22, 1.02), (0.21, 1.20)]; turned(p, 'copper', (0, 0, H), prof, COPPER, 44, age=0.52)
    for i in range(10): a = i * PI / 5; pipe(p, [(math.cos(a) * (r + 0.006), math.sin(a) * (r + 0.006), H + z) for r, z in prof[1:7]], 0.018, BRASS * 0.8, bend=0.10, n=6, collars=())
    band(p, (0, 0, H + 0.06), 0.735, 0.07, BRASS * 0.8, n=40, rivet_n=26); band(p, (0, 0, H + 1.04), 0.22, 0.10, BRASS * 0.8, rivet_n=12)
    pipe(p, [(0, 0, H + 1.10), (0, 0, H + 1.86)], 0.19, COPPER * 0.8, 'copper', n=20, age=0.3, collars=(0,)); turned(p, 'iron', (0, 0, H + 1.80), [(0.19, 0), (0.27, 0.05), (0.27, 0.12), (0.20, 0.13), (0.20, 0.17)], IRON * 1.5, 22); turned(p, 'iron', (0, 0, H + 2.06), [(0.30, 0), (0.31, 0.02), (0.16, 0.13), (0.03, 0.17), (0.0005, 0.22)], COPPER * 0.8, 22)
    for i in range(4): a = i * PI / 2; rod(p, (math.cos(a) * 0.22, math.sin(a) * 0.22, H + 1.94), (math.cos(a) * 0.24, math.sin(a) * 0.24, H + 2.08), 0.014, IRON * 1.4, n=6)
    # four pipes out over the gratings and down through the court
    for k in range(4): a = k * PI / 2 + PI / 4; c, s = math.cos(a), math.sin(a); pipe(p, [(c * 0.60, s * 0.60, H + 0.42), (c * 1.0, s * 1.0, H + 0.62), (c * 1.62, s * 1.62, H + 0.62), (c * 1.62, s * 1.62, g + 0.02)], 0.085, COPPER * (0.9 + 0.05 * k), 'copper', 0.26, 14, 0.55, collars=(0, 2, -1))
    # the two bellows, one on each side, breathing in turn
    for s, n in ((-1, 'left'), (1, 'right')):
        slab(p, (s * 1.06, 0, g + 0.20), (0.44, 0.50, 0.12), IRON * 1.3); b = m.part(n, (s * 1.06, 0, g + 0.26), 'body')
        turned(b, 'iron', (0, 0, 0), [(0.17, 0), (0.24, 0.05), (0.17, 0.10), (0.24, 0.15), (0.17, 0.20), (0.24, 0.25), (0.17, 0.30), (0.24, 0.35), (0.17, 0.40)], np.array((0.16, 0.075, 0.045)), 20); turned(b, 'iron', (0, 0, 0.40), [(0.0005, 0), (0.25, 0), (0.25, 0.035), (0.0005, 0.035)], IRON * 1.7, 20); torus(b, 'iron', (0, 0, 0.47), 0.05, 0.013, BRASS, (0, 1, 0), 12, 5)
        pipe(p, [(s * 0.66, 0, g + 0.56), (s * 0.80, 0, g + 0.56), (s * 0.80, 0, g + 0.30), (s * 0.90, 0, g + 0.30)], 0.05, IRON * 1.4, bend=0.07, collars=())
    dial(p, (0, -0.755, H + 0.34), 0.13); d = m.part('needle', (0, -0.762, H + 0.34), 'body'); needle(d, 0.125)
    f, e = (1, 1, 1.12), (1, 1, 0.52); breathe = lambda T, n, k=0: [(i * T / n, (f if (i + k) % 2 else e)) for i in range(n + 1)]
    m.clip('idle', 6, left_s=breathe(6, 2), right_s=breathe(6, 2, 1), needle_r=[(0, (0, -1.7, 0)), (3, (0, -1.5, 0)), (6, (0, -1.7, 0))])
    m.clip('active', 3, left_s=breathe(3, 2), right_s=breathe(3, 2, 1), needle_r=[(0, (0, -0.2, 0)), (1.4, (0, 0.1, 0)), (3, (0, -0.2, 0))])
    m.clip('overheat', 1.6, left_s=breathe(1.6, 2), right_s=breathe(1.6, 2, 1), needle_r=[(0, (0, 1.8, 0)), (0.2, (0, 2.1, 0)), (0.5, (0, 1.75, 0)), (0.9, (0, 2.15, 0)), (1.2, (0, 1.9, 0)), (1.6, (0, 1.8, 0))])
    m.clip('cool', 5, left_s=[(0, e), (5, e)], right_s=[(0, e), (5, e)], needle_r=[(0, (0, -0.2, 0)), (5, (0, -2.2, 0))])


@machine
def lift(m):
    """The goods lift: a platform of planks two cells long between four posts, its pulleys, its chains and a counterweight. It climbs two units. The origin is the middle of its floor."""
    p = m.part('frame'); X, Y, T = 0.47, 0.96, 3.75
    for sx in (-1, 1):
        for sy in (-1, 1): slab(p, (sx * X, sy * Y, T / 2), (0.085, 0.085, T), IRON * 1.2, bevel=0.012); slab(p, (sx * X, sy * Y, 0.05), (0.18, 0.18, 0.10), IRON * 1.5, bevel=0.02)
    for sy in (-1, 1): slab(p, (0, sy * Y, T - 0.06), (1.02, 0.09, 0.13), IRON * 1.3, bevel=0.015); rod(p, (-X, sy * Y, T - 0.55), (-0.08, sy * Y, T - 0.10), 0.022, IRON * 1.4); rod(p, (X, sy * Y, T - 0.55), (0.08, sy * Y, T - 0.10), 0.022, IRON * 1.4)
    for sx in (-1, 1): slab(p, (sx * X, 0, T - 0.06), (0.09, 2.0, 0.13), IRON * 1.3, bevel=0.015)
    slab(p, (0, 0, T + 0.02), (0.14, 2.0, 0.12), IRON * 1.5, bevel=0.015)
    for y, n in ((-0.62, 'front'), (0.62, 'back')):
        for s in (-1, 1): slab(p, (s * 0.075, y, T + 0.16), (0.022, 0.16, 0.30), IRON * 1.6, bevel=0.006)
        w = m.part(n, (0, y, T + 0.24), 'frame'); turned(w, 'iron', (-0.045, 0, 0), [(0.0005, 0), (0.05, 0), (0.05, 0.012), (0.145, 0.012), (0.17, 0), (0.17, 0.02), (0.14, 0.045), (0.17, 0.07), (0.17, 0.09), (0.145, 0.078), (0.05, 0.078), (0.05, 0.09), (0.0005, 0.09)], BRASS * 0.8, 24, (1, 0, 0))
        for i in range(5): t = i * 2 * PI / 5; turned(w, 'plain', (0.036, math.cos(t) * 0.09, math.sin(t) * 0.09), [(0.026, 0), (0.0005, 0)], DARK, 10, (1, 0, 0))
    d = m.part('platform', (0, 0, 0), 'frame')
    for i in range(6): x = -0.36 + i * 0.144; timber(d, f'plank_{i % 3}', (x, -0.90, 0.055), (x, 0.90, 0.055), 0.14, 0.055, tint=d.rnd.uniform(0.75, 1.05))
    for y in (-0.80, 0, 0.80): slab(d, (0, y, 0.005), (0.86, 0.10, 0.05), IRON * 1.4, bevel=0.01)
    for sx in (-1, 1): slab(d, (sx * 0.43, 0, 0.045), (0.035, 1.84, 0.10), IRON * 1.5, bevel=0.008)
    for sy in (-1, 1):  # rails at its two ends, where nobody gets on
        for z in (0.36, 0.64): rod(d, (-0.40, sy * 0.88, z), (0.40, sy * 0.88, z), 0.018, IRON * 1.7)
        for x in (-0.40, 0, 0.40): rod(d, (x, sy * 0.88, 0.05), (x, sy * 0.88, 0.66), 0.018, IRON * 1.7)
    for sy in (-1, 1): rod(d, (-0.40, sy * 0.88, 0.66), (0, sy * 0.62, 1.30), 0.014, IRON * 1.7); rod(d, (0.40, sy * 0.88, 0.66), (0, sy * 0.62, 1.30), 0.014, IRON * 1.7)
    for y in (-0.62, 0.62): torus(d, 'iron', (0, y, 1.34), 0.045, 0.014, BRASS, (0, 1, 0), 14, 6)
    c = m.part('chain', (0, 0, 0), 'frame')
    for y in (-0.62, 0.62): chain(c, (0, y - 0.15 * np.sign(y), 1.36), (0, y - 0.15 * np.sign(y), T + 0.24), 0.06, IRON * 2.2)
    b = m.part('weight', (0, 0, 0), 'frame')
    for y in (-0.62, 0.62): yy = y + 0.15 * np.sign(y); chain(b, (0, yy, 3.02), (0, yy, T + 0.24 + 1.9), 0.06, IRON * 2.2) if False else None; slab(b, (0, yy + 0.05 * np.sign(y), 2.78), (0.22, 0.10, 0.42), IRON * 1.5, bevel=0.02); torus(b, 'iron', (0, yy, 3.01), 0.035, 0.011, BRASS, (0, 1, 0), 12, 5)
    k = m.part('fall', (0, 0, 0), 'frame')
    for y in (-0.62, 0.62): yy = y + 0.15 * np.sign(y); chain(k, (0, yy, 1.05), (0, yy, T + 0.24), 0.06, IRON * 2.0)
    pitch = 0.06 * 3 - 0.06 * 0.17 * 2.6; pull = lambda T, sg: [(0, (0, 0, 0)), (T, (0, 0, sg * pitch * 2 * 5)), linear]
    up, dn = (0, 0, 2.0), (0, 0, 0); T_ = 1.6; spin = lambda k: [(0, (0, 0, 0)), (T_, (k * 2.0 / 0.155, 0, 0))]
    m.clip('low', 1, platform_t=[(0, dn), (1, dn)], weight_t=[(0, dn), (1, dn)]); m.clip('high', 1, platform_t=[(0, up), (1, up)], weight_t=[(0, (0, 0, -2.0)), (1, (0, 0, -2.0))])
    m.clip('rise', T_, platform_t=[(0, dn), (T_, up)], weight_t=[(0, dn), (T_, (0, 0, -2.0))], front_r=spin(1), back_r=spin(-1)); m.clip('descend', T_, platform_t=[(0, up), (T_, dn)], weight_t=[(0, (0, 0, -2.0)), (T_, dn)], front_r=spin(-1), back_r=spin(1))
    m.clip('locked', 1, platform_t=[(0, dn), (1, dn)], weight_t=[(0, dn), (1, dn)])


def flask_bench(m, tint, other):
    p = m.part('body')
    for sx in (-1, 1):
        for sy in (-1, 1): timber(p, f'plank_{(sx + sy) % 3}', (sx * 0.40, sy * 0.24, 0), (sx * 0.38, sy * 0.22, 0.60), 0.07, 0.07)
    for i in range(4): timber(p, f'plank_{i % 3}', (-0.47, -0.225 + i * 0.15, 0.63), (0.47, -0.225 + i * 0.15, 0.63), 0.06, 0.145)
    turned(p, 'iron', (-0.20, 0.02, 0.66), [(0.12, 0), (0.12, 0.02), (0.02, 0.03), (0.02, 0.10), (0.06, 0.12)], BRASS * 0.8, 16); p.box((-0.20, 0.02, 0.765), (0.07, 0.07, 0.02), HOT, slot='glow')
    for i in range(3): a = i * 2 * PI / 3 + 0.5; rod(p, (-0.20 + math.cos(a) * 0.13, 0.02 + math.sin(a) * 0.13, 0.66), (-0.20 + math.cos(a) * 0.10, 0.02 + math.sin(a) * 0.10, 0.88), 0.008, IRON * 1.5, n=6)
    vessel(p, (-0.20, 0.02, 0.84), [(0.02, 0), (0.09, 0.02), (0.145, 0.10), (0.145, 0.17), (0.09, 0.26), (0.045, 0.31), (0.04, 0.42)], tint, 0.17, 20); turned(p, 'copper', (-0.20, 0.02, 1.25), [(0.045, 0), (0.10, 0.04), (0.10, 0.10), (0.05, 0.16), (0.0005, 0.17)], COPPER, 16, age=0.3); pipe(p, [(-0.12, 0.02, 1.34), (0.10, 0.02, 1.32), (0.21, 0.02, 1.02)], 0.018, COPPER, 'copper', 0.10, 8, 0.2, collars=())
    vessel(p, (0.21, 0.02, 0.665), [(0.06, 0), (0.095, 0.02), (0.10, 0.12), (0.05, 0.24), (0.035, 0.36)], other, 0.13, 18); vessel(p, (0.39, -0.12, 0.665), [(0.04, 0), (0.05, 0.02), (0.05, 0.16), (0.025, 0.21), (0.025, 0.25)], tint, 0.12, 12); vessel(p, (0.38, 0.14, 0.665), [(0.035, 0), (0.04, 0.02), (0.04, 0.22), (0.02, 0.26)], tint, 0.19, 12)
    slab(p, (0.02, -0.18, 0.675), (0.18, 0.13, 0.03), (0.30, 0.25, 0.17), 'plain', 0.004, 0.3); m.clip('bubbles', 1, body_t=[(0, (0, 0, 0)), (1, (0, 0, 0))])


@machine
def alembic_green(m): flask_bench(m, GREEN, AMBER)


@machine
def alembic_violet(m): flask_bench(m, VIOLET, GREEN)


def tank(m, tint, level):
    """A column of glass taller than a man, in a cage of bronze."""
    p = m.part('body'); plinth(p, 0.90, 0.90, 0.14); turned(p, 'iron', (0, 0, 0.14), [(0.0005, 0), (0.40, 0), (0.40, 0.08), (0.33, 0.14), (0.0005, 0.14)], BRASS * 0.75, 28); rivets(p, (0, 0, 0.18), 0.40, 16, r=0.018)
    vessel(p, (0, 0, 0.27), [(0.24, 0), (0.29, 0.04), (0.30, 0.6), (0.30, 1.30), (0.24, 1.46), (0.16, 1.52)], tint, level, 28); turned(p, 'iron', (0, 0, 1.76), [(0.0005, 0), (0.34, 0), (0.34, 0.07), (0.22, 0.15), (0.12, 0.24), (0.10, 0.32), (0.0005, 0.32)], BRASS * 0.75, 28)
    for i in range(6): a = i * PI / 3 + PI / 6; rod(p, (math.cos(a) * 0.335, math.sin(a) * 0.335, 0.24), (math.cos(a) * 0.335, math.sin(a) * 0.335, 1.80), 0.017, BRASS * 0.8)
    for z in (0.76, 1.30): torus(p, 'iron', (0, 0, z), 0.337, 0.016, BRASS * 0.8, n=30, m=6)
    pipe(p, [(0, 0, 2.05), (0, 0, 2.30), (0, 0.44, 2.30), (0, 0.44, 0.0)], 0.055, COPPER, 'copper', 0.16, age=0.6, collars=(0, -1)); m.clip('bubbles', 1, body_t=[(0, (0, 0, 0)), (1, (0, 0, 0))])


@machine
def vat_green(m): tank(m, GREEN, 1.12)


@machine
def vat_violet(m): tank(m, VIOLET, 0.86)


def boiler(m, paint, tint, wheel):
    """A works of the order, three cells of wall: a riveted boiler over its fire, a great pipe over the top, and a column of glass it empties into."""
    p = m.part('body'); plinth(p, 2.70, 0.86, 0.13, 0.8); X, Z, R = -0.45, 0.93, 0.44
    for x in (-0.50, 0.42): slab(p, (X + x, 0.02, 0.32), (0.13, 0.74, 0.38), IRON * 1.5, bevel=0.03)
    turned(p, 'iron', (X - 0.78, 0.02, Z), [(0.0005, -0.10), (0.20, -0.085), (0.36, -0.04), (R, 0.04), (R, 1.50), (0.36, 1.58), (0.20, 1.625), (0.0005, 1.64)], paint, 34, (1, 0, 0), age=0.35)
    for x in (-0.70, -0.24, 0.24, 0.68): band(p, (X + x, 0.02, Z), R, 0.075, paint * 0.75 + IRON * 0.8, (1, 0, 0), n=34, t=0.022, rivet_n=22)
    turned(p, 'iron', (X, -0.40, Z - 0.02), [(0.21, 0), (0.25, 0.02), (0.25, 0.10), (0.18, 0.11), (0.18, 0.02)], IRON * 1.9, 26, (0, -1, 0))  # the fire door
    P = np.array([[(X + x * math.sqrt(max(0.0, 1 - v * v)) * 0.18, -0.47, Z - 0.02 + v * 0.18) for x in np.linspace(-1, 1, 9)] for v in np.linspace(-1, 1, 9)]); heat = np.array([[max(0.16, 0.95 - (v + 1) * 0.36) * p.rnd.uniform(0.6, 1.2) for _ in range(9)] for v in np.linspace(-1, 1, 9)]); grid(p, 'glow', P, np.array(EMBER)[None, None] * heat[..., None])
    for x in (-0.09, 0.0, 0.09): h = math.sqrt(0.18 ** 2 - x * x); rod(p, (X + x, -0.50, Z - 0.02 - h), (X + x, -0.50, Z - 0.02 + h), 0.012, IRON * 1.6)
    turned(p, 'iron', (X - 0.48, 0.02, Z + 0.38), [(0.24, 0), (0.24, 0.16), (0.20, 0.25), (0.13, 0.30), (0.0005, 0.31)], BRASS * 0.8, 24); flange(p, (X - 0.48, 0.02, Z + 0.67), (0, 0, 1), 0.12)  # the dome, and the pipe that leaves it
    C = 0.92
    pipe(p, [(X - 0.48, 0.02, Z + 0.62), (X - 0.48, 0.02, 2.22), (C, 0.02, 2.22), (C, 0.02, 1.86)], 0.115, paint * 1.1, 'iron', 0.24, 18, 0.35, collars=(0, 1, 2, -1))
    pipe(p, [(X + 0.62, 0.02, Z + 0.40), (X + 0.62, 0.02, 1.78), (X + 0.62, 0.40, 1.78), (X + 0.62, 0.40, 0.10)], 0.065, COPPER, 'copper', 0.14, 14, 0.6, collars=(0, -1)); pipe(p, [(X - 0.86, 0.02, Z), (X - 1.02, 0.02, Z), (X - 1.02, 0.02, 0.10)], 0.075, COPPER * 0.9, 'copper', 0.14, 14, 0.5, collars=(-1,))
    turned(p, 'iron', (C, 0.02, 0.13), [(0.0005, 0), (0.37, 0), (0.37, 0.09), (0.30, 0.15), (0.0005, 0.15)], BRASS * 0.75, 28); rivets(p, (C, 0.02, 0.17), 0.37, 14, r=0.018)
    vessel(p, (C, 0.02, 0.27), [(0.22, 0), (0.265, 0.04), (0.27, 0.6), (0.27, 1.22), (0.21, 1.36), (0.15, 1.42)], tint, 1.12, 26); turned(p, 'iron', (C, 0.02, 1.64), [(0.0005, 0), (0.31, 0), (0.31, 0.08), (0.20, 0.17), (0.14, 0.24), (0.0005, 0.24)], BRASS * 0.75, 28)
    for i in range(6): a = i * PI / 3 + PI / 6; rod(p, (C + math.cos(a) * 0.305, 0.02 + math.sin(a) * 0.305, 0.24), (C + math.cos(a) * 0.305, 0.02 + math.sin(a) * 0.305, 1.68), 0.016, BRASS * 0.8)
    for z in (0.74, 1.22): torus(p, 'iron', (C, 0.02, z), 0.307, 0.015, BRASS * 0.8, n=28, m=6)
    rod(p, (X + 0.86, 0.02, 0.98), (C - 0.26, 0.02, 0.98), 0.055, COPPER * 0.9, 'copper', 12); rod(p, (0.36, 0.02, 0.98), (0.36, -0.40, 0.98), 0.03, BRASS * 0.8); handwheel(p, (0.36, -0.42, 0.98), 0.27, (0, -1, 0), wheel, 6)  # the cock between them
    dial(p, (X + 0.46, -0.40, Z + 0.12), 0.10); dial(p, (X - 0.44, -0.40, Z + 0.12), 0.10)
    for i, x in enumerate((-0.12, 0.10)): turned(p, 'iron', (X + 0.10 + x, 0.02, Z + R - 0.03), [(0.05, 0), (0.05, 0.10), (0.03, 0.12), (0.03, 0.20), (0.045, 0.22), (0.0005, 0.25)], BRASS, 12)
    m.clip('bubbles', 1, body_t=[(0, (0, 0, 0)), (1, (0, 0, 0))])


@machine
def boiler_red(m): boiler(m, np.array((0.36, 0.045, 0.035)), (1.05, 0.30, 0.10), np.array((0.46, 0.06, 0.045)))


@machine
def boiler_green(m): boiler(m, np.array((0.15, 0.24, 0.17)), GREEN, np.array((0.26, 0.42, 0.20)))


@machine
def boiler_violet(m): boiler(m, BRASS * 0.62, VIOLET, BRASS * 1.1)


@machine
def sphere(m):
    """The observatory's great sphere of rings, still wound: three hoops inside one another, each turning on the one outside it."""
    p = m.part('foot'); C, R = 2.42, 1.32
    p.put('ring', (0, 0, 0.10), (1.16, 1.16, 0.22), tint=1.15); turned(p, 'iron', (0, 0, 0.20), [(0.0005, 0), (0.44, 0), (0.44, 0.07), (0.33, 0.13), (0.27, 0.20), (0.14, 0.30), (0.10, 0.46), (0.155, 0.54), (0.10, 0.62), (0.085, 0.76), (0.12, 0.82), (0.0005, 0.84)], BRASS * 0.85, 28)
    arc = [(math.cos(t) * (R + 0.09), 0, C + math.sin(t) * (R + 0.09)) for t in np.linspace(-PI, 0, 29)]; pipe(p, arc, 0.042, BRASS * 0.8, bend=0.04, n=9, collars=())
    for s in (-1, 1): turned(p, 'iron', (s * (R + 0.02), 0, C), [(0.075, 0), (0.09, 0.03), (0.075, 0.13), (0.03, 0.17), (0.0005, 0.19)], BRASS, 14, (s, 0, 0)); rod(p, (s * 0.30, 0, 0.42), (s * 0.95, 0, C - 0.95), 0.022, BRASS * 0.7)
    def hoop(q, r, w, col, axis=(0, 0, 1), t=0.022, ticks=0):
        turned(q, 'iron', -np.array(axis, float) * w / 2, [(r - t, 0), (r, 0), (r, w), (r - t, w), (r - t, 0)], col, 64, axis)
        a, b, k = basis(axis)
        for i in range(ticks): u = i * 2 * PI / ticks; o = a * math.cos(u) + b * math.sin(u); rod(q, o * (r + 0.002) - k * w * 0.34, o * (r + 0.002) + k * w * (0.34 if i % 6 == 0 else 0.0), 0.006, IRON * 0.6, n=4)
    g = BRASS * 1.25; a = m.part('outer', (0, 0, C), 'foot'); hoop(a, R - 0.03, 0.075, g, (0, 1, 0), ticks=48); hoop(a, R - 0.06, 0.13, g * 0.9, (0, 0.40, 0.92), ticks=48); hoop(a, R - 0.06, 0.05, g, (0, 0, 1))
    b = m.part('middle', (0, 0, 0), 'outer'); hoop(b, 1.02, 0.07, g * 1.05, (1, 0, 0), ticks=36); hoop(b, 1.00, 0.045, g, (0.35, 0, 0.94))
    c = m.part('inner', (0, 0, 0), 'middle'); hoop(c, 0.72, 0.06, g, (0, 0.5, 0.86), ticks=24); hoop(c, 0.70, 0.04, g, (0.9, 0.2, 0.3)); rod(c, (0, 0, -0.72), (0, 0, 0.72), 0.014, BRASS)
    turned(c, 'glow', (0, 0, -0.15), [(0.0005, 0), (0.09, 0.03), (0.15, 0.15), (0.09, 0.27), (0.0005, 0.30)], (1.25, 0.80, 0.30), 20); torus(c, 'iron', (0, 0, 0), 0.22, 0.011, BRASS * 1.4, (0.3, 0, 1), 26, 6)
    for q, r, u, w, col in ((a, R - 0.06, 0.7, 0.10, (0.12, 0.26, 0.34)), (b, 1.00, 2.4, 0.075, (0.40, 0.12, 0.07)), (c, 0.72, 4.0, 0.055, (0.42, 0.38, 0.30))): turned(q, 'iron', (math.cos(u) * r, math.sin(u) * r, -w), [(0.0005, 0), (w * 0.7, w * 0.3), (w, w), (w * 0.7, w * 1.7), (0.0005, w * 2)], np.array(col), 14)
    T = 48; m.clip('turn', T, outer_r=[(0, (0, 0, 0)), (T, (0, 0, 2 * PI)), linear], middle_r=[(0, (0, 0, 0)), (T, (4 * PI, 0, 0)), linear], inner_r=[(0, (0, 0, 0)), (T, (0, 0, -6 * PI)), linear])


@machine
def crucible(m):
    """The great crucible, over the well: riveted iron on four chains that run out to the pillars of the ring, two cells from its middle to its rim and
    with its fire showing round the belly. Its rim hangs two units over the walkways, its foot one below them."""
    f = m.part('hold'); top, rim, W = 3.0, 1.98, 2.06
    for sx in (-1, 1):
        for sy in (-1, 1):
            a = np.array((sx * 6.0, sy * 4.0, top)); k = -a * (1, 1, 0); k /= np.linalg.norm(k); torus(f, 'iron', a, 0.50, 0.065, IRON * 1.9, n=26, m=8); torus(f, 'iron', a + (0, 0, 0.17), 0.50, 0.035, IRON * 1.6, n=26, m=6); torus(f, 'iron', a - (0, 0, 0.17), 0.50, 0.035, IRON * 1.6, n=26, m=6); torus(f, 'iron', a + k * 0.63, 0.15, 0.042, IRON * 2.1, (k[1], -k[0], 0), 16, 7)
    c = m.part('chains')
    for sx in (-1, 1):
        for sy in (-1, 1): a = np.array((sx * 6.0, sy * 4.0, 0)); k = a / np.linalg.norm(a); chain(c, k * (W + 0.28) + (0, 0, rim - 0.02), a - k * 0.76 + (0, 0, top), 0.27, IRON * 2.0, sag=0.34, r=0.050)
    P = m.part('pot', (0, 0, rim)); z = -rim; prof = [(0.0005, -1.02), (0.46, -1.00), (0.92, -0.86), (1.26, -0.58), (1.44, -0.30), (1.70, 0.36), (1.84, 1.05), (1.87, 1.62), (1.98, 1.72), (W, 1.84), (2.03, 1.98), (1.88, 2.02), (1.76, 1.94), (1.70, 1.76), (1.66, 1.20)]
    turned(P, 'iron', (0, 0, z), prof, IRON * 1.45, 72); R = lambda h: float(np.interp(h, [q[1] for q in prof[:9]], [q[0] for q in prof[:9]]))
    for h, w in ((-0.36, 0.10), (0.18, 0.12), (0.86, 0.10), (1.50, 0.13)): band(P, (0, 0, z + h), R(h) + 0.008, w, IRON * 2.0, n=72, t=0.045, rivet_n=48)
    for i in range(16): a = i * PI / 8 + PI / 16; pipe(P, [(math.cos(a) * (R(h) + 0.016), math.sin(a) * (R(h) + 0.016), z + h) for h in (-0.84, -0.56, -0.30, 0.05, 0.36, 0.70, 1.05, 1.58)], 0.042, IRON * 1.8, bend=0.2, n=7, collars=())
    for i in range(16):  # where the iron has worn through to what is behind it: a mouth of embers between every two ribs, under the lower band
        for lo, hi, k in ((-0.27, 0.09, 1.0), (-0.80, -0.44, 0.7)):
            G = np.array([[(math.cos(a) * (R(h) + 0.012), math.sin(a) * (R(h) + 0.012), z + h) for a in np.linspace(i * PI / 8 - 0.130, i * PI / 8 + 0.130, 7)] for h in np.linspace(lo, hi, 6)]); heat = np.array([[(1.0 - 0.62 * v) * (1 - 0.35 * abs(u)) * P.rnd.uniform(0.55, 1.2) * k for u in np.linspace(-1, 1, 7)] for v in np.linspace(0, 1, 6)]); grid(P, 'glow', G, np.array(EMBER)[None, None] * 0.82 * heat[..., None])
            for u in (-0.065, 0.0, 0.065): a = i * PI / 8 + u; q = [np.array((math.cos(a) * (R(h) + 0.03), math.sin(a) * (R(h) + 0.03), z + h)) for h in (lo, hi)]; rod(P, q[0], q[1], 0.013, IRON * 1.3, n=5)
    for i in range(8):  # the order's measure, let into its belly; at the quarters a great boss
        a = i * PI / 4; o = np.array((math.cos(a), math.sin(a), 0)); h = 1.18; at = o * (R(h) + 0.01) + (0, 0, z + h)
        if i % 2: torus(P, 'iron', at, 0.17, 0.020, BRASS, o, 26, 6); turned(P, 'iron', at, [(0.065, 0), (0.065, 0.04), (0.0005, 0.055)], BRASS, 12, o)
        else: turned(P, 'iron', at - o * 0.02, [(0.40, 0), (0.40, 0.05), (0.33, 0.09), (0.0005, 0.09)], IRON * 2.1, 4, o); turned(P, 'iron', at + o * 0.05, [(0.27, 0), (0.25, 0.06), (0.10, 0.15), (0.0005, 0.16)], BRASS * 1.1, 4, o); rivets(P, at + o * 0.05, 0.35, 4, o, 0.026, BRASS)
    for sx in (-1, 1):  # its lugs, towards the four chains
        for sy in (-1, 1):
            k = np.array((sx * 6.0, sy * 4.0, 0)); k /= np.linalg.norm(k); slab(P, k * 2.02 + (0, 0, -0.24), (0.36, 0.26, 0.56), IRON * 1.9, bevel=0.04, turn=math.atan2(k[1], k[0])); torus(P, 'iron', k * 2.24 + (0, 0, -0.08), 0.16, 0.048, IRON * 2.2, (k[1], -k[0], 0), 18, 7)
    for a0 in (-PI / 2,):  # the lip it is poured from
        P_ = np.array([[(math.cos(a0 + t) * (1.92 + 0.38 * (1 - abs(t) / 0.24) * v), math.sin(a0 + t) * (1.92 + 0.38 * (1 - abs(t) / 0.24) * v), 0.05 - 0.03 * v) for t in np.linspace(-0.24, 0.24, 9)] for v in np.linspace(0, 1, 5)]); grid(P, 'iron', P_, IRON * 1.9); grid(P, 'iron', P_ - (0, 0, 0.09), IRON * 1.2, flip=True)
    s = m.part('melt', (0, 0, -0.18), 'pot'); r, t = np.linspace(0.001, 1.705, 18), np.linspace(0, 2 * PI, 60, endpoint=False); R_, A = np.meshgrid(r, t, indexing='ij'); grid(s, 'fluid', np.dstack([np.cos(A) * R_, np.sin(A) * R_, 0.02 * np.sin(R_ * 7 + A * 3)]), GREEN, closed=True, flip=True)
    for i in range(12): a, q = s.rnd.uniform(0, 2 * PI), 1.5 * math.sqrt(s.rnd.uniform(0, 1)); w = s.rnd.uniform(0.06, 0.16); turned(s, 'fluid', (math.cos(a) * q, math.sin(a) * q, 0), [(w, -0.01), (w * 0.95, w * 0.35), (w * 0.6, w * 0.75), (0.001, w * 0.9)], tuple(np.array(GREEN) * 1.15), 10)
    q = 0.016
    m.clip('stable', 8, pot_r=[(0, (q, 0, 0)), (2, (0, q, 0)), (4, (-q, 0, 0)), (6, (0, -q, 0)), (8, (q, 0, 0))], melt_t=[(0, (0, 0, 0)), (4, (0, 0, 0.02)), (8, (0, 0, 0))], chains_t=[(0, (0, 0, 0)), (4, (0, 0, 0.006)), (8, (0, 0, 0))])
    m.clip('active', 5, pot_r=[(0, (q * 1.4, 0, 0)), (1.25, (0, q * 1.4, 0)), (2.5, (-q * 1.4, 0, 0)), (3.75, (0, -q * 1.4, 0)), (5, (q * 1.4, 0, 0))], melt_t=[(0, (0, 0, 0.04)), (1.2, (0, 0, 0.08)), (2.6, (0, 0, 0.04)), (3.8, (0, 0, 0.09)), (5, (0, 0, 0.04))], melt_r=[(0, (0, 0, 0)), (5, (0, 0, 2 * PI / 3)), linear])
    def shake(n, T, k, seed): g = np.random.default_rng(seed); v = [g.normal(0, k, 3) * (1, 1, 0.3) for _ in range(n)]; return [(i * T / n, v[i]) for i in range(n)] + [(T, v[0])]
    m.clip('warning', 3, pot_r=shake(18, 3, 0.018, 1), pot_t=shake(18, 3, 0.012, 2), chains_t=shake(30, 3, 0.012, 3), melt_t=[(0, (0, 0, 0.12)), (0.7, (0, 0, 0.17)), (1.5, (0, 0, 0.11)), (2.2, (0, 0, 0.18)), (3, (0, 0, 0.12))], melt_r=[(0, (0, 0, 0)), (3, (0, 0, 2 * PI / 3)), linear])
    m.clip('critical', 2, pot_r=shake(24, 2, 0.034, 4), pot_t=shake(24, 2, 0.030, 5), chains_t=shake(30, 2, 0.026, 6), melt_t=[(0, (0, 0, 0.18)), (0.5, (0, 0, 0.25)), (1, (0, 0, 0.17)), (1.5, (0, 0, 0.26)), (2, (0, 0, 0.18))], melt_r=[(0, (0, 0, 0)), (2, (0, 0, 2 * PI / 3)), linear])
    m.clip('resolved', 6, pot_r=[(0, (0.02, 0, 0)), (1.2, (-0.06, 0.05, 0)), (2.6, (0.05, -0.02, 0)), (4.2, (-0.02, 0.01, 0)), (6, (0, 0, 0))], melt_t=[(0, (0, 0, 0)), (6, (0, 0, -0.22))])


# ================================================================== out
def main():
    fresh(); load_banks(); args = sys.argv[1:]; asked = [a for a in args if not a.startswith('--') and ':' not in a]; names = asked or list(MACHINES); mats = materials()
    bpy.ops.mesh.primitive_plane_add(size=200, location=(30, -30, -0.01)); ground = bpy.context.object; made, done = {}, []
    for i, n in enumerate(names):
        m = Machine('crisol_' + n); MACHINES[n](m); m.soften(floor=n not in ('crucible', 'furnace')); done.append(m.write()); made[n] = m
        m.to_blender(mats, at=(i % 7 * 1.7, -(i // 7) * 2.6, 0)); print(f'{n:15} {m.triangles():6} tris {len(m.parts):3} parts {" ".join(m.clips)}', flush=True)
    out = ROOT / 'art/blender/crisol'; out.mkdir(parents=True, exist_ok=True)
    if '--sheet' in args: sheet(names, made, ground, next((a for a in args if ':' in a), None))
    if not asked: bpy.data.objects.remove(ground); bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=str(out / 'machines.blend'), compress=True)
    def slim(path):
        for _ in range(3):
            if not subprocess.run(['node', 'node_modules/@gltf-transform/cli/bin/cli.js', 'meshopt', str(path), str(path)], cwd=ROOT, capture_output=True).returncode: return True
        print('FAILED to compress', path.name); return False
    with ThreadPoolExecutor(4) as pool: assert all(pool.map(slim, done))
    print('glb total', sum(p.stat().st_size for p in done) // 1024, 'KB')


def sheet(names, made, ground, pose):
    sc = bpy.context.scene; rows = (len(names) - 1) // 7 + 1; wide = min(len(names), 7)
    big = any(n in ('crucible',) for n in names)
    cam = bpy.data.objects.new('CAM', bpy.data.cameras.new('CAM')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type, cam.data.clip_end = 'ORTHO', 300; cam.data.ortho_scale = 15 if big else max(wide * 1.7 + 0.4, 2.6); pitch = math.radians(66)
    cx, cy = (wide - 1) * 0.85, -(rows - 1) * 1.3; cam.location, cam.rotation_euler = (cx, cy - 40 * math.sin(pitch), 40 * math.cos(pitch) + (0.9 if not big else 1.2)), (pitch, 0, 0)
    for rot, e, col in (((48, 0, 35), 3.6, (1, 0.9, 0.78)), ((62, 0, -60), 1.1, (0.6, 0.75, 1))): s = bpy.data.objects.new('SUN', bpy.data.lights.new('SUN', 'SUN')); sc.collection.objects.link(s); s.data.energy, s.data.angle, s.data.color, s.rotation_euler = e, 0.15, col, [math.radians(a) for a in rot]
    sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.5, 0.6, 0.7, 1); bg.inputs[1].default_value = 0.6
    m = bpy.data.materials.new('floor'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (0.10, 0.11, 0.12, 1); ground.data.materials.append(m)
    if big or 'furnace' in names: ground.location.z = -1.52
    if pose:
        clip, t = pose.split(':'); sc.frame_set(round(float(t) * 24))
        for o in bpy.data.objects:
            for tr in (o.animation_data.nla_tracks if o.animation_data else ()): tr.mute = tr.name != clip
        sc.frame_set(round(float(t) * 24))
    sc.render.resolution_x = 2000; sc.render.resolution_y = int(2000 * (rows * 2.6 * math.cos(pitch) + 2.9 if not big else 8) / cam.data.ortho_scale); sc.cycles.samples, sc.cycles.use_denoising = 28, True
    sc.render.filepath = str(ROOT / ('test-results/masonry/machines' + ('-' + names[0] if len(names) < len(MACHINES) else '') + '.png')); bpy.ops.render.render(write_still=True)


if __name__ == '__main__': main()
