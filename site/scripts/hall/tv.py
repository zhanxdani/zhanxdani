"""
The television by the door: a walnut set of 1955 on splayed legs, with a gilt panel of knobs, a pair of
rabbit's ears and a tin rocket on a doily. The site paints its tube (src/scene/zones/TvAbout.tsx) and
turns the channel knob when somebody switches it on.
"""
import math
import os
from mathutils import Vector
from kit import (TAU, Prop, ball, box, cyl, lathe, loft, picture, plate, rrect, studs, text, torus, tube)
from paint import WORK, paint, deg

HERE = os.path.dirname(os.path.abspath(__file__))
RIGHTEOUS = os.path.join(HERE, '..', '..', 'public', 'fonts', 'Righteous.ttf')
AT = (-3.2, 0, 1.7)
TURN = 0.15
MID = 1.06              # the height of the middle of the case
TUBE = (-0.125, MID + 0.025)


def mats(M):
    M.update(
        speaker=paint('speaker', '#e0bd84', rough=0.95, art='mat/cloth.webp', tile=0.16, grime=0.7, dust=0, vary=0.02),
        gilt=paint('gilt', '#ccae78', rough=0.3, metal=1, brushed=(90, 90, 5), dust=0, vary=0.018),
        channels=paint('channels', '#ffffff', rough=0.3, picture=os.path.join(WORK, 'channels.png'), grime=0.4, dust=0, vary=0.02, coat=0.4),
        lace=paint('lace', '#f3ecdc', rough=0.95, dust=0, grime=0.6),
    )
    return M


def build(M):
    mats(M)
    P = Prop('tv', AT, TURN)
    case(P, M)
    controls(P, M)
    ears(P, M)
    rocket(P, M, (-0.33, 0.02, MID + 0.434))


def case(P, M):
    w, h = 1.10, 0.86
    P.add(loft('case', [(-0.285, w - 0.075, h - 0.075, 0.07), (-0.330, w - 0.066, h - 0.066, 0.075), (-0.342, w - 0.050, h - 0.050, 0.083), (-0.345, w - 0.026, h - 0.026, 0.093), (-0.337, w - 0.008, h - 0.008, 0.10), (-0.318, w, h, 0.104),
                       (0.23, w, h, 0.104), (0.262, w - 0.03, h - 0.03, 0.094)], M['walnut'], 5, (False, True)), (0, 0, MID), fine=0.75)
    # the tube looks out of a cream mask with a gilt lip
    tx, tz = TUBE
    hole = [(x + tx, z + tz - MID) for x, z in rrect(0.745, 0.580, 0.115, 7)]
    P.add(plate('mask', rrect(w - 0.076, h - 0.076, 0.07, 5), 0.02, M['cream'], 0.0, [hole]), (0, -0.300, MID))
    P.add(plate('lip', rrect(0.805, 0.640, 0.145, 6), 0.024, M['gilt'], 0.006, [rrect(0.730, 0.565, 0.108, 6)], seg=1), (tx, -0.316, tz))
    P.add(picture('live_tube', 0.750, 0.585, M['hidden'], 0.036, 8), (tx, -0.276, tz), layer='live_tube')
    P.add(text('name', 'COSMOVISION', 0.034, M['gilt'], RIGHTEOUS, 0.0015, 1.25), (tx, -0.3006, MID - 0.355))
    # what stood against the wall: a dark board, a hump over the neck of the tube, slots for the heat
    P.add(loft('hump', [(0.258, 0.52, 0.46, 0.10), (0.33, 0.40, 0.34, 0.10), (0.345, 0.34, 0.28, 0.09)], M['bakelite'], 4, (False, True)), (tx, 0, tz), fine=0.4)
    P.add(plate('back', rrect(w - 0.12, h - 0.12, 0.05, 3), 0.004, M['bakelite'], 0), (0, 0.266, MID), (0, 0, math.pi), fine=0.3)
    # legs, shod in brass
    for x in (-1, 1):
        for y in (-1, 1):
            top, foot = Vector((x * 0.40, y * 0.17 - 0.03, MID - h / 2 + 0.01)), Vector((x * 0.475, y * 0.235 - 0.03, 0.012))
            P.add(tube('leg', [foot.lerp(top, t) for t in (0.13, 1)], lambda t: 0.0145 + 0.011 * t, M['walnut-up' if 'walnut-up' in M else 'walnut_up'], 10), fine=0.7)
            P.add(tube('shoe', [foot, foot.lerp(top, 0.135)], lambda t: 0.0125 + 0.0035 * t, M['gilt'], 10), fine=0.7)
            P.add(cyl('pad', 0.017, 0.012, M['rubber'], 10), (foot.x, foot.y, 0.0005), fine=0.4)
            P.add(lathe('cup', [(0.045, 0.0), (0.045, -0.004), (0.030, -0.010), (0.026, -0.020)], M['gilt'], 14), (top.x, top.y, MID - h / 2 + 0.001), fine=0.6)


def controls(P, M):
    x, y = 0.402, -0.302
    P.add(plate('panel', rrect(0.188, 0.735, 0.035, 4), 0.008, M['gilt'], 0.002, seg=1), (x, y - 0.008, MID))
    y -= 0.008
    # the channel, on a big knob that turns
    z = MID + 0.232
    P.add(lathe('ring', [(0.080, 0.0), (0.080, 0.007), (0.073, 0.011), (0.069, 0.006)], M['chrome'], 26), (x, y, z), deg(90, 0, 0), fine=0.8)
    from reactor import disc_picture
    K = P.limb('live_channel', (x, y, z))
    K.add(disc_picture('live_channel', 0.0705, M['channels'], 28), (0, -0.0075, 0), fine=1.5)
    K.add(lathe('live_channel', [(0.043, 0.007), (0.043, 0.012), (0.038, 0.016), (0.035, 0.034), (0.031, 0.038), (0, 0.040)], M['bakelite'], 24), (0, 0, 0), deg(90, 0, 0))
    K.add(box('live_channel', (0.013, 0.013, 0.066), M['gilt'], 0.003, 1), (0, -0.0405, -0.033))
    # the volume and the brightness
    for i, (dz, r) in enumerate(((0.092, 0.036), (0.012, 0.026))):
        q = (x, y, MID + dz)
        P.add(lathe('ring', [(r + 0.012, 0.0), (r + 0.010, 0.005), (r + 0.002, 0.005)], M['chrome'], 18), q, deg(90, 0, 0), fine=0.7)
        P.add(lathe('knob', [(r, 0.0), (r, 0.004), (r - 0.004, 0.008), (r - 0.007, 0.024), (r - 0.010, 0.027), (0, 0.028)], M['cream'], 18), q, deg(90, 0, 0), fine=0.8)
        P.add(box('mark', (0.0035, 0.002, r * 0.5), M['tomato'], 0), (x + (0.004 if i else -0.006), y - 0.0285, MID + dz + r * 0.12), (0, 0.5 if i else -0.7, 0), fine=0.5)
    # the speaker: cloth behind gilt bars
    z = MID - 0.205
    P.add(plate('cloth', rrect(0.146, 0.272, 0.022, 4), 0.001, M['speaker'], 0), (x, y - 0.0012, z))
    for i in range(6):
        P.add(box('bar', (0.0065, 0.010, 0.272), M['gilt'], 0.002, 1), (x + (i - 2.5) * 0.0243, y - 0.004, z - 0.136), fine=0.6)
    P.add(plate('frame', rrect(0.162, 0.288, 0.03, 3), 0.012, M['chrome'], 0.003, [rrect(0.142, 0.268, 0.02, 3)], seg=1), (x, y - 0.012, z), fine=0.7)


def ears(P, M):
    x, z = 0.16, MID + 0.43
    # a doily under them, as there had to be
    n = 48
    P.add(plate('doily', [(math.cos(TAU * i / n) * (0.165 + 0.012 * abs(math.sin(TAU * i / n * 8))), math.sin(TAU * i / n) * (0.165 + 0.012 * abs(math.sin(TAU * i / n * 8)))) for i in range(n)], 0.002, M['lace'], 0), (x, 0, z + 0.003), deg(-90, 0, 0), fine=0.8)
    P.add(lathe('base', [(0.082, 0.004), (0.084, 0.014), (0.074, 0.028), (0.050, 0.044), (0.026, 0.052), (0, 0.054)], M['bakelite'], 26), (x, 0, z))
    P.add(torus('ring', 0.079, 0.0035, M['gilt'], 26, 5), (x, 0, z + 0.022), fine=0.6)
    for s in (-1, 1):
        a = Vector((x + s * 0.018, 0, z + 0.048))
        way = Vector((s * 0.52, -0.05 + s * 0.09, 1)).normalized()
        P.add(ball('joint', 0.0125, M['chrome'], 8, 5), a, fine=0.5)
        P.add(tube('ear', [a, a + way * 0.24], 0.0050, M['chrome'], 7), fine=0.6)
        P.add(tube('ear', [a + way * 0.24, a + way * 0.45], 0.0038, M['chrome'], 6), fine=0.6)
        P.add(tube('ear', [a + way * 0.45, a + way * 0.64], 0.0026, M['chrome'], 5), fine=0.6)
        P.add(ball('tip', 0.0088, M['tomato'], 8, 5), a + way * 0.645, fine=0.5)


def rocket(P, M, at):
    """A tin rocket on three fins."""
    at = Vector(at)
    body = [(0.018, 0.040), (0.024, 0.046), (0.036, 0.085), (0.043, 0.135), (0.041, 0.180), (0.034, 0.215)]
    P.add(lathe('rocket', body, M['chrome'], 22, 60), at)
    P.add(lathe('nose', [(0.0345, 0.213), (0.029, 0.235), (0.017, 0.268), (0.005, 0.296), (0.003, 0.300), (0.003, 0.330), (0, 0.331)], M['tomato'], 20, 60), at)
    P.add(lathe('belt', [(0.0395, 0.100), (0.0425, 0.101), (0.0440, 0.118), (0.0425, 0.119)], M['tomato'], 22), at, fine=0.6)
    P.add(lathe('jet', [(0.012, 0.030), (0.020, 0.026), (0.018, 0.042)], M['black'], 14), at, fine=0.4)
    fin = [(0.030, 0.100), (0.040, 0.098), (0.066, 0.052), (0.078, 0.004), (0.071, 0.001), (0.056, 0.030), (0.022, 0.052)]
    for i in range(3):
        P.add(plate('fin', fin, 0.0045, M['tomato'], 0.001, seg=1), at, (0, 0, TAU * i / 3 + 0.5), fine=0.8)
    P.add(studs('ports', [((math.sin(a) * 0.0415, -math.cos(a) * 0.0415, 0.160), (math.sin(a), -math.cos(a), 0)) for a in (-0.35, 0.35, 1.05)], 0.0075, M['mint'], 8), at)
