"""The barghest's anatomy: joints, muscles and hard parts (teeth, claws, horns, eyes). NumPy only; see beast_sdf.py for axes.

A wolf's skeleton under a hyena's shoulders: withers higher than the croup, scapula lying on the ribs, elbow at the brisket, stifle
forward, hock back, weight on four toes. 1 unit = 1 board cell; withers at 0.8 before the mane.
"""
import numpy as np
from beast_sdf import V, unit, euler, ell, cone, mirror, Sculpt

PITCH = 9.   # the head's tilt at rest, nose down
JAW = 20.    # the mouth is modelled open, so that lips and gums have somewhere to go
H0 = V(0, .800, .555)
RH = euler(PITCH)
head = lambda x, u, f: tuple(H0 + RH @ V(x, u, f))
JH = V(0, -.028, .055)                       # jaw hinge in the frame of the head
RJ = euler(JAW)
jaw = lambda x, u, f: head(*(JH + RJ @ (V(x, u, f) - JH)))

JOINTS = dict(  # parent, position
    Root=(None, (0, 0, 0)), Pelvis=('Root', (0, .645, -.375)), Spine=('Pelvis', (0, .668, -.24)), Loin=('Spine', (0, .68, -.08)), Chest=('Loin', (0, .69, .08)),
    Neck=('Chest', (0, .70, .29)), Nape=('Neck', (0, .755, .43)), Head=('Nape', tuple(H0)), Jaw=('Head', head(*JH)), WeaponR=('Head', head(0, -.02, .27)),
    Tail0=('Pelvis', (0, .665, -.475)), Tail1=('Tail0', (0, .615, -.555)), Tail2=('Tail1', (0, .53, -.60)), Tail3=('Tail2', (0, .43, -.622)), Tail4=('Tail3', (0, .33, -.645)),
    Mane=('Neck', (0, .80, .36)), Hackle=('Chest', (0, .79, .20)),
    ScapulaL=('Chest', (.07, .765, .185)), ArmL=('ScapulaL', (.115, .56, .345)), ForearmL=('ArmL', (.128, .415, .205)), HandL=('ForearmL', (.118, .172, .236)), PawL=('HandL', (.118, .058, .27)), WeaponL=('HandL', (.118, .02, .30)),
    ThighL=('Pelvis', (.085, .60, -.365)), ShinL=('ThighL', (.125, .405, -.255)), FootL=('ShinL', (.108, .222, -.478)), ToesL=('FootL', (.108, .056, -.445)),
    EarL=('Head', head(.05, .072, .0)),
)
for n, (p, at) in list(JOINTS.items()):
    if n.endswith('L') and n != 'WeaponL': JOINTS[n[:-1] + 'R'] = (p[:-1] + 'R' if p.endswith('L') else p, (-at[0], at[1], at[2]))
JOINTS = {k: (p, V(*at)) for k, (p, at) in JOINTS.items()}
BONES = list(JOINTS)
TAIL_TIP = V(0, .235, -.68)
J = {k: v[1] for k, v in JOINTS.items()}


def both(ps): return [q for p in ps for q in (p, mirror(p))]


def paw(bone, hand, x, z0, big):
    """Four arched toes: the middle pair ahead, the outer pair back and splayed. Returns prims and the claw roots."""
    out, claws = [], []
    for off, fwd in ((-.033, -.014), (-.0122, .008), (.0122, .008), (.033, -.014)):
        o, k = off * big, V(x + off * big * .7, .060 * big, z0 - .006 + fwd); m = V(x + o * 1.1, .052 * big, z0 + .028 * big + fwd); t = V(x + o * 1.22, .0215 * big, z0 + .050 * big + fwd)
        out += [cone(bone, k, m, .0165 * big, .0195 * big), cone(bone, m, t, .0195 * big, .0170 * big)]
        claws.append((t + V(0, .004, .010) * big, unit(V(off * 2, -.35, 1)), big))
    out += [ell(bone, (x, .022 * big, z0 + .004), (.034 * big, .021 * big, .032 * big)), ell(hand, (x, .062 * big, z0 - .014), (.034 * big, .03 * big, .03 * big))]
    return out, claws


def ear():
    R = RH @ euler(-62, 0, -38); c = V(*head(.080, .088, -.034))
    return [ell('EarL', c, (.027, .058, .012), R), ell('EarL', c + R @ V(0, .034, 0), (.015, .036, .008), R), ell('EarL', c + R @ V(.0, -.010, .012), (.018, .042, .0085), R, cut=True)]


def sculpt(captain=False):
    S = lambda bone, c, r, rot=(0, 0, 0): ell(bone, c, r, euler(*rot))
    trunk = [
        S('Chest', (0, .555, .16), (.137, .195, .24), (-6, 0, 0)), S('Chest', (0, .45, .25), (.078, .108, .16), (14, 0, 0)),
        S('Loin', (0, .575, -.02), (.122, .16, .20), (4, 0, 0)), S('Spine', (0, .60, -.17), (.098, .108, .18), (6, 0, 0)),
        cone('Chest', (0, .725, .22), (0, .705, .06), .078, .068), cone('Loin', (0, .705, .06), (0, .692, -.09), .068, .062), cone('Spine', (0, .692, -.09), (0, .682, -.25), .062, .06), cone('Pelvis', (0, .682, -.25), (0, .655, -.42), .06, .055),
        S('Chest', (0, .775, .195), (.06, .062, .14)), S('Neck', (0, .79, .33), (.052, .06, .13), (8, 0, 0)),
        S('Pelvis', (0, .635, -.37), (.10, .085, .125), (-10, 0, 0)),
        cone('Neck', (0, .66, .28), (0, .73, .44), .145, .120, .84), cone('Nape', (0, .73, .44), (0, .79, .56), .120, .088, .86),
        cone('Neck', (0, .575, .34), (0, .655, .47), .095, .078), cone('Nape', (0, .655, .47), (0, .72, .59), .078, .056),
        cone('Tail0', J['Tail0'] + V(0, -.005, .03), J['Tail1'], .040, .031), cone('Tail1', J['Tail1'], J['Tail2'], .028, .026), cone('Tail2', J['Tail2'], J['Tail3'], .024, .022), cone('Tail3', J['Tail3'], J['Tail4'], .020, .017), cone('Tail4', J['Tail4'], TAIL_TIP, .015, .008),
    ] + both([
        S('Chest', (.066, .515, .34), (.060, .09, .075), (-20, 0, 0)), S('Pelvis', (.055, .625, -.44), (.05, .06, .065)),
        S('Loin', (.052, .702, .0), (.034, .026, .22)), S('Spine', (.05, .686, -.2), (.034, .026, .15)),     # the long muscles either side of the spine
    ])
    front = both([
        S('ScapulaL', (.114, .675, .232), (.042, .145, .060), (-31, 0, 7)), S('ScapulaL', (.112, .655, .300), (.040, .130, .043), (-31, 0, 7)),   # infraspinatus, supraspinatus: the blade's spine is the valley between
        S('ArmL', (.130, .558, .335), (.058, .076, .062)), S('ArmL', (.133, .535, .220), (.058, .125, .078), (24, 0, 4)), S('ArmL', (.132, .458, .182), (.038, .074, .044), (10, 0, 0)),
        cone('ArmL', (.124, .53, .325), (.129, .43, .225), .055, .046), S('ForearmL', (.130, .418, .166), (.024, .036, .026)),
        cone('ForearmL', (.129, .415, .216), (.118, .16, .236), .053, .0315, .94), S('ForearmL', (.138, .345, .244), (.036, .092, .041), (-4, 0, 0)), S('ForearmL', (.121, .335, .198), (.031, .088, .034), (6, 0, 0)),
        cone('HandL', (.118, .175, .236), (.118, .07, .264), .0325, .0355), S('HandL', (.118, .17, .207), (.013, .022, .013)),
    ])
    hind = both([
        S('Pelvis', (.080, .625, -.365), (.058, .078, .105)), S('ThighL', (.106, .515, -.335), (.056, .155, .104), (-14, 0, 3)), cone('ThighL', (.094, .59, -.28), (.126, .43, -.243), .060, .048),
        cone('ThighL', (.090, .565, -.455), (.118, .41, -.35), .056, .040), S('ShinL', (.128, .405, -.243), (.036, .045, .038)),
        cone('ShinL', (.124, .40, -.275), (.110, .24, -.455), .048, .0245), S('ShinL', (.119, .345, -.368), (.033, .082, .038), (-42, 0, 0)), cone('ShinL', (.112, .33, -.425), (.108, .24, -.502), .0145, .0135),
        S('FootL', (.108, .226, -.487), (.022, .034, .027)), cone('FootL', (.108, .225, -.472), (.108, .07, -.448), .0285, .0310),
    ])
    E = lambda b, c, r, rot=(0, 0, 0), cut=False, at=head, R=RH: ell(b, at(*c), r, R @ euler(*rot), cut)
    C = lambda b, a, z, ra, rb, at=head, **k: cone(b, at(*a), at(*z), ra, rb, **k)
    skull = [
        E('Head', (0, .016, .035), (.080, .066, .092)), C('Head', (0, .080, -.050), (0, .072, .06), .021, .018),
        C('Head', (0, .012, .095), (0, .004, .240), .054, .031, flat=.90), C('Head', (0, .040, .100), (0, .023, .250), .022, .0155),
        E('Head', (0, .0165, .262), (.0215, .0165, .0185)),
    ] + both([
        E('Head', (.050, .036, .013), (.040, .050, .064)), E('Head', (.066, -.030, .042), (.032, .060, .056)), C('Head', (.078, -.004, .030), (.058, .004, .116), .0165, .0130),
        C('Head', (.012, .064, .128), (.068, .054, .076), .0175, .0190), C('Head', (.018, .048, .138), (.016, .031, .205), .0115, .0095),
        E('Head', (.0325, -.018, .150), (.0185, .025, .070), (4, 0, 0)), E('Head', (.026, -.007, .226), (.0155, .021, .024)),
        C('Head', (.034, .044, .118), (.062, .034, .098), .0068, .0062), C('Head', (.036, .013, .124), (.062, .015, .100), .0050, .0050),          # lids
        E('Head', (.0125, .012, .281), (.0056, .0050, .010), cut=True), E('Head', (.049, .0285, .124), (.0150, .0100, .020), (0, 32, 0), cut=True), E('Head', (.070, -.014, .118), (.014, .019, .032), (0, 14, 0), cut=True),
    ] + [C('Head', (.011, .042 - i * .004, .158 + i * .023), (.040 - i * .003, .004, .140 + i * .023), .0082, .0070) for i in range(3)]   # the snarl: skin gathered over the canines
    ) + [ell('Head', head(0, -.050, .155), (.027, .022, .105), RH, cut=True)]
    JR = RH @ RJ
    mandible = both([C('Jaw', (.052, -.066, .045), (.0215, -.066, .200), .0275, .0155, at=jaw)]) + [
        ell('Jaw', jaw(0, -.062, .217), (.0225, .0165, .023), JR), ell('Jaw', jaw(0, -.080, .12), (.036, .0145, .085), JR), ell('Jaw', jaw(0, -.049, .145), (.0165, .0075, .062), JR @ euler(-4))]
    fp, fc = paw('PawL', 'HandL', .118, .268, 1.22); hp, hc = paw('ToesL', 'FootL', .108, -.446, 1.12)
    s = Sculpt([('trunk', .017, .02, trunk), ('front', .011, .030, front), ('hind', .011, .036, hind), ('skull', .0075, .035, skull), ('jaw', .006, .014, mandible), ('ears', .004, .016, both(ear())), ('paws', .0045, .018, both(fp) + both(hp))])
    s.claws = [('PawL', c) for c in fc] + [('ToesL', c) for c in hc]
    return s


LO, HI = (0, -.01, -.74), (.26, .99, .92)
