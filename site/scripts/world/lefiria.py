"""
Lefiria: a round stage in a blogger's studio. The dust sheets are gone from the poster's camera and microphone. The reels
turn, the lamp says that they are on air, the script runs up the teleprompter, supper waits to be filmed for the food diary
and three sets at the back watch what the competitors are up to at night.
"""
import math
import os
import numpy as np
from mathutils import Euler, Matrix, Vector
from ground import EDGE, fbm, grid, lin, mix, step
from little import TAU, World, along, ball, box, cyl, land, lathe, limb, loft, metal, paint, painted, plate, sheet, slabs, spline, text, torus, tube

FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'fonts', 'Righteous.ttf')
FLOOR, STAGE = 0.10, 0.145
R = 0.60
# how far apart the lines on the teleprompter are, as in acts.ts
LINE = 0.020
CAMERA, CAMERA_TURN = (-0.300, 0.015), 0.62
MIC = (0.150, 0.080)


def floor():
    """Dark studio floor with cables of tape on it; the stage is laid out in planks like a star."""
    x, y = grid(820)
    r, a = np.hypot(x, y), np.arctan2(y, x) + TAU
    k = step(EDGE - 0.05, EDGE - 0.004, r)
    h = FLOOR * (1 - k) + 0.085 * k
    # herringbone in a teal that is nearly black
    u, v = (x + y) / 0.072, (x - y) / 0.072
    odd = (np.floor(u) + np.floor(v)) % 2
    n = fbm(x * 10, y * 10, 3, 4)
    c = np.where((odd == 0)[..., None], lin('#1d4048'), lin('#24505a')) * (0.80 + 0.4 * n)[..., None]
    gap = np.minimum(np.abs(u - np.round(u)), np.abs(v - np.round(v)))
    c = mix(c, lin('#10262c'), step(0.050, 0.020, gap))
    # marks of tape for where to stand
    for cx, cy, t in ((-0.60, -0.42, 0.4), (0.62, -0.40, -0.3)):
        p, q = (x - cx) * math.cos(t) + (y - cy) * math.sin(t), -(x - cx) * math.sin(t) + (y - cy) * math.cos(t)
        cross = ((np.abs(p) < 0.007) & (np.abs(q) < 0.036)) | ((np.abs(q) < 0.007) & (np.abs(p) < 0.036))
        c = np.where(cross[..., None], lin('#f2d9a0'), c)
    return x, y, r, h, c


def stage(w, brass):
    """Round, a step high, with bulbs round its edge."""
    n = 40
    woods = [paint(f'plank{i}', c, 0.18, 30) for i, c in enumerate(('#c98a4b', '#b97838', '#d79b5c'))]
    parts = []
    for i in range(n):
        # planks across it, each as long as the stage is wide there
        y0, y1 = -R + 2 * R * i / n, -R + 2 * R * (i + 1) / n
        a, b = math.sqrt(max(0, R * R - y0 * y0)), math.sqrt(max(0, R * R - y1 * y1))
        cut = 0.38 * math.sin(i * 2.4)
        g = 0.0011
        for lo0, hi0, lo1, hi1, m in ((-a, min(a, cut - g), -b, min(b, cut - g), i % 3), (max(-a, cut + g), a, max(-b, cut + g), b, (i + 1 + (i % 2)) % 3)):
            if hi0 - lo0 < 0.004 and hi1 - lo1 < 0.004:
                continue
            parts.append(sheet('plank', [[(lo0, y0 + g, STAGE), (max(lo0, hi0), y0 + g, STAGE)], [(lo1, y1 - g, STAGE), (max(lo1, hi1), y1 - g, STAGE)]], woods[m]))
    parts.append(lathe('under', [(R - 0.002, STAGE - 0.002), (0, STAGE - 0.002)], paint('gap', '#5a3216', 0.0), 60))
    parts.append(lathe('edge', [(R + 0.004, 0.06), (R + 0.004, 0.103), (R + 0.012, 0.106), (R + 0.012, 0.116), (R + 0.004, 0.119), (R + 0.004, 0.130), (R + 0.013, 0.133), (R + 0.013, 0.146), (R + 0.004, 0.149), (R - 0.006, 0.149), (R - 0.008, 0.144)], paint('stage red', '#a32a1c', 0.06, 20), 72, 30))
    parts.append(torus('line', R + 0.0125, 0.0035, brass, 72, 5))
    parts[-1].location.z = 0.147
    w.set(parts, foot=(0, 0, 0.02), late=0.06)
    bulb = paint('foot light', '#ffe9b8', 0.0, glow=1.0, night=16.0)
    parts = []
    for i in range(34):
        a = TAU * (i + 0.5) / 34
        if 0.10 < a < math.pi - 0.10:
            continue
        g = ball('bulb', 0.0098, bulb, 8, 6)
        g.location = (math.cos(a) * (R + 0.010), math.sin(a) * (R + 0.010), 0.124)
        parts.append(g)
    w.set(parts, foot=(0, 0, 0.02), late=0.10)


def curtain(w, brass):
    """Red velvet round the back, drawn apart in the middle, with a valance along the top."""
    red, deep, gold = paint('velvet', '#b3231b', 0.10, 26), paint('velvet deep', '#8d1a16', 0.10, 26), paint('fringe', '#e9b04a', 0.06, 40)
    rr = R + 0.085
    high = 0.60
    at = lambda a, d, z: (math.cos(a) * (rr + d), math.sin(a) * (rr + d), z)
    a0, a1 = math.radians(4), math.radians(176)
    mid = math.pi / 2
    for s in (-1, 1):
        # from the outside to where it is gathered: at the middle of the stage it leaves a gap
        lo, hi = (a0, mid - 0.40) if s < 0 else (mid + 0.40, a1)
        rows = []
        for t in np.linspace(0, 1, 9):
            z = FLOOR + 0.004 + (high - FLOOR) * (1 - t)
            # it is tied back, so its inner edge swings out below the top
            pull = 0.20 * math.sin(math.pi * min(1, t * 1.30)) ** 1.4
            row = []
            for q in np.linspace(0, 1, 97):
                a = lo + (hi - lo) * q
                inner = q if s < 0 else 1 - q
                a -= -s * 0 + (pull * inner ** 2) * (1 if s < 0 else -1)
                fold = 0.017 * math.sin(q * TAU * 13) * (0.55 + 0.45 * t)
                row.append(at(a, fold, z))
            rows.append(row)
        w.set([sheet('curtain', rows, red)], foot=(0, rr, 0.05), late=0.16)
        a = lo + (hi - lo) * (1 if s < 0 else 0)
        # what is behind it, so that nothing shines through
    back = [[at(a, 0.030, z) for a in np.linspace(a0, a1, 49)] for z in (FLOOR - 0.03, high - 0.01)]
    w.set([sheet('back', back[::-1], paint('backdrop', '#17343f', 0.08, 8))], foot=(0, rr, 0.05), late=0.14, fine=0.5)
    out = [[at(a, 0.034, z) for a in np.linspace(a0, a1, 49)] for z in (FLOOR - 0.03, high - 0.01)]
    w.set([sheet('back', out, paint('backdrop', '#17343f', 0.08, 8))], foot=(0, rr, 0.05), late=0.14, fine=0.3)
    # the valance: swags with a fringe
    n = 9
    for i in range(n):
        lo, hi = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n
        rows, fr = [], []
        for t in np.linspace(0, 1, 6):
            row = []
            for q in np.linspace(0, 1, 13):
                drop = 0.045 + 0.062 * math.sin(math.pi * q) ** 0.8
                row.append(at(lo + (hi - lo) * q, -0.030 - 0.012 * math.sin(math.pi * t) - 0.004 * math.sin(t * 16 + q * 2), high + 0.012 - drop * t))
            rows.append(row)
        w.set([sheet('swag', rows, deep)], foot=(0, rr, 0.05), late=0.20)
        for q in np.linspace(0, 1, 13):
            drop = 0.045 + 0.062 * math.sin(math.pi * q) ** 0.8
            fr.append(at(lo + (hi - lo) * q, -0.032, high + 0.012 - drop))
        w.set([tube('fringe', fr, 0.0065, gold, 5)], foot=(0, rr, 0.05), late=0.20)
        g = ball('knob', 0.013, brass, 8, 6)
        g.location = at(lo, -0.040, high - 0.030)
        w.set([g], foot=(0, rr, 0.05), late=0.21)
    rail = tube('rail', [at(a, -0.012, high + 0.018) for a in np.linspace(a0, a1, 41)], 0.0125, brass, 8)
    w.set([rail], foot=(0, rr, 0.05), late=0.20)
    for a in (a0, a1):
        p = cyl('post', 0.012, high - FLOOR + 0.05, brass, 10)
        p.location = at(a, -0.012, FLOOR - 0.03)
        g = ball('ball', 0.024, brass, 12, 9)
        g.location = at(a, -0.012, high + 0.034)
        w.set([p, g], foot=(0, rr, 0.05), late=0.20)


def camera(w, brass, steel):
    """The one from the poster, on wooden legs. Two reels on top, a lens in front, the script on a pane of glass before it."""
    k = 0.50
    dark, wood, glass = paint('camera', '#2e3a42', 0.08, 24), paint('legs', '#b06a32', 0.18, 40), paint('lens', '#2d6d8c', 0.0, glow=0.25, night=0.6)
    at, turn = (*CAMERA, STAGE), CAMERA_TURN
    v = lambda *p: tuple(q * k for q in p)
    top = 0.50
    parts = []
    for i in range(3):
        a = TAU * i / 3 + math.pi / 2
        foot, knee = v(math.cos(a) * 0.235, math.sin(a) * 0.235, 0.0), v(math.cos(a) * 0.035, math.sin(a) * 0.035, top - 0.02)
        mid = tuple(p + (q - p) * 0.52 for p, q in zip(foot, knee))
        parts += [limb('leg', foot, mid, 0.012 * k, steel, 0.012 * k, 6), limb('leg', mid, knee, 0.021 * k, wood, 0.024 * k, 6)]
        g = ball('foot', 0.020 * k, dark, 8, 6)
        g.location = foot
        c = cyl('clamp', 0.027 * k, 0.04 * k, brass, 8)
        c.location = mid
        parts += [g, c]
    parts.append(lathe('head', [(q * k, z * k) for q, z in ((0.03, top - 0.06), (0.062, top - 0.05), (0.062, top - 0.01), (0.075, top), (0.075, top + 0.02), (0, top + 0.02))], brass, 16, 40))
    z = top + 0.02
    b = box('body', v(0.150, 0.300, 0.220), dark, 0.018 * k, 2)
    b.location = v(0, 0.02, z)
    parts.append(b)
    for s in (-1, 1):
        q = box('side', v(0.012, 0.21, 0.150), paint('camera2', '#41525c', 0.06), 0.006 * k, 1)
        q.location = v(s * 0.077, 0.03, z + 0.035)
        parts.append(q)
        c = cyl('knob', 0.026 * k, 0.018 * k, brass, 12, 0.004 * k)
        c.rotation_euler, c.location = (0, s * math.pi / 2, 0), v(s * 0.082, -0.02 + 0.06, z + 0.110)
        parts.append(c)
    up = (math.pi / 2, 0, 0)
    for prof, m in (([(0.0, 0.205), (0.052, 0.205), (0.066, 0.200), (0.066, 0.130)], dark), ([(0.066, 0.170), (0.072, 0.170), (0.072, 0.182), (0.066, 0.182)], brass), ([(0.050, 0.2065), (0.0, 0.2065)], glass)):
        ob = lathe('lens', [(q * k, z_ * k) for q, z_ in (prof if m is not glass else prof)], m, 20, 40)
        ob.rotation_euler, ob.location = up, v(0, 0, z + 0.115)
        parts.append(ob)
    hood = loft('hood', [(-0.310 * k, 0.215 * k, 0.175 * k, 0.012 * k), (-0.200 * k, 0.130 * k, 0.110 * k, 0.012 * k)], dark, 2, caps=(False, False))
    hood.location.z = (z + 0.115) * k
    inner = loft('hood in', [(-0.202 * k, 0.126 * k, 0.106 * k, 0.012 * k), (-0.309 * k, 0.209 * k, 0.169 * k, 0.012 * k)], paint('ink', '#1c1a1c', 0.0), 2, caps=(False, False))
    inner.location.z = (z + 0.115) * k
    parts += [hood, inner]
    f = box('finder', v(0.040, 0.16, 0.040), dark, 0.006 * k, 1)
    f.location = v(0.100, 0.10, z + 0.170)
    red = ball('tally', 0.017 * k, paint('tally', '#ff3a24', 0.0, glow=1.2, night=9.0), 10, 7)
    red.location = v(0.045, -0.120, z + 0.226)
    parts += [f, red]
    # what the reels sit in
    neck = box('neck', v(0.055, 0.20, 0.060), dark, 0.008 * k, 1)
    neck.location = v(0, 0.045, z + 0.210)
    parts.append(neck)
    w.set(parts, at, turn, late=0.40, fine=1.5)
    c_, s_ = math.cos(turn), math.sin(turn)
    out = lambda p: (at[0] + c_ * p[0] - s_ * p[1], at[1] + s_ * p[0] + c_ * p[1], at[2] + p[2])
    for i, (y, zz, r) in enumerate(((-0.030, z + 0.355, 0.118), (0.185, z + 0.330, 0.118))):
        reel = []
        for s in (-1, 1):
            # a wheel with five holes, as reels have
            holes = [[(math.cos(TAU * q / 5 + 0.3) * 0.066 * k + math.cos(TAU * j / 12) * 0.026 * k, math.sin(TAU * q / 5 + 0.3) * 0.066 * k + math.sin(TAU * j / 12) * 0.026 * k) for j in range(12)] for q in range(5)]
            d = plate('reel', [(math.cos(TAU * q / 32) * r * k, math.sin(TAU * q / 32) * r * k) for q in range(32)], 0.007 * k, brass if i else steel, 0.0, holes)
            d.rotation_euler, d.location = (0, 0, math.pi / 2), v(s * 0.028 + 0.0035, 0, 0)
            reel.append(d)
        film = cyl('film', 0.090 * k, 0.048 * k, paint('film', '#3a2430', 0.05), 28)
        film.rotation_euler, film.location = (0, math.pi / 2, 0), v(-0.024, 0, 0)
        hub = cyl('hub', 0.026 * k, 0.084 * k, dark, 10)
        hub.rotation_euler, hub.location = (0, math.pi / 2, 0), v(-0.042, 0, 0)
        reel += [film, hub]
        spot = out(v(0, y, zz))
        w.set(reel, spot, turn, move=f'reel{i}', foot=at, late=0.42, fine=1.5)
        w.pivot(f'reel{i}', spot, turn)


def microphone(w, brass, steel):
    """As big as a person: the ribbed kind that every singer of the fifties had."""
    k = 0.52
    at = (*MIC, STAGE)
    grille, dark = metal('chrome', '#e6eef4'), paint('ink', '#1c1a1c', 0.0)
    parts = [lathe('base', [(0, 0), (0.150 * k, 0), (0.156 * k, 0.012 * k), (0.146 * k, 0.030 * k), (0.060 * k, 0.050 * k), (0.026 * k, 0.075 * k), (0.018 * k, 0.110 * k), (0.018 * k, 0.60 * k), (0.026 * k, 0.61 * k), (0.026 * k, 0.65 * k), (0, 0.65 * k)], steel, 26, 40)]
    parts.append(lathe('ring', [(0.020 * k, 0.330 * k), (0.030 * k, 0.335 * k), (0.030 * k, 0.375 * k), (0.020 * k, 0.380 * k)], brass, 16, 40))
    w.set(parts, at, 0, late=0.38, fine=1.2)
    # the head: a capsule cut into ribs, with a band round its middle
    head = []
    sec = lambda z: (0.115 * (1 - max(0, abs(z - 0.150) - 0.070) ** 2 / 0.0125) ** 0.5 if abs(z - 0.150) < 0.180 else 0.02)
    body = [(z * k, 2 * sec(z) * k * 0.92, 2 * sec(z) * k * 0.80, sec(z) * k * 0.72) for z in np.linspace(-0.012, 0.312, 13)]
    head.append(loft('inside', body, paint('mic dark', '#3a4146', 0.03), 4, axis='Z'))
    for i in range(11):
        z = 0.0 + 0.300 * i / 10
        if 0.115 < z < 0.185:
            continue
        q = sec(z)
        head.append(loft('rib', [((z - 0.0085) * k, 2 * q * k, 1.76 * q * k, q * k * 0.78), ((z + 0.0085) * k, 2 * q * k, 1.76 * q * k, q * k * 0.78)], grille, 4, axis='Z'))
    head.append(loft('band', [(0.118 * k, 0.236 * k, 0.208 * k, 0.090 * k), (0.124 * k, 0.246 * k, 0.218 * k, 0.092 * k), (0.176 * k, 0.246 * k, 0.218 * k, 0.092 * k), (0.182 * k, 0.236 * k, 0.208 * k, 0.090 * k)], brass, 4, axis='Z'))
    for x in (-0.052, 0, 0.052):
        head.append(loft('spine', [((z) * k, 0.012 * k, 0.012 * k, 0.003 * k, x * (sec(z) / 0.115) * k, -(0.90 * sec(z)) * k * (1 - (x / 0.16) ** 2)) for z in np.linspace(0.005, 0.296, 12)], grille, 1, axis='Z'))
    b = loft('badge', [(-0.1165 * k, 0.090 * k, 0.034 * k, 0.010 * k, 0, 0.150 * k), (-0.1080 * k, 0.090 * k, 0.034 * k, 0.010 * k, 0, 0.150 * k)], paint('badge', '#c22a1e', 0.0, glow=0.1, night=0.8), 3)
    head.append(b)
    spot = (at[0], at[1], at[2] + 0.655 * k)
    w.set(head, spot, 0, move='mic', foot=at, late=0.40, fine=1.6)
    w.pivot('mic', spot, 0)


def clapper(w, at, turn):
    """The board on the front of the stage, big enough to read. Its stick is up."""
    black, white, wood = paint('slate', '#23292e', 0.05), paint('chalk', '#fbf4e2', 0.0, glow=0.05, night=0.25), paint('stick', '#b98a4c', 0.15, 40)
    parts = [box('slate', (0.180, 0.012, 0.118), black, 0.002, 1)]
    parts.append(slabs('lines', [(0, -0.0060, z, 0.164, 0.0022, 0.0008) for z in (0.036, 0.074)] + [(x, -0.0060, 0.020, 0.0022, 0.032, 0.0008) for x in (-0.026, 0.028)], white))
    t = text('name', 'LEFIRIA', 0.034, white, FONT)
    t.location = (0, -0.0064, 0.095)
    t2 = text('scene', 'SCENE 1', 0.021, white, FONT)
    t2.location = (0, -0.0064, 0.055)
    parts += [t, t2]

    def stripes(z, flip):
        out = [box('bar', (0.188, 0.014, 0.022), black, 0.001, 1)]
        out[0].location = (0, 0, z)
        for i in range(5):
            x = -0.078 + 0.039 * i
            d = 0.008 * flip
            out.append(plate('stripe', [(x - 0.009 - d, 0.0015), (x + 0.009 - d, 0.0015), (x + 0.009 + d, 0.0205), (x - 0.009 + d, 0.0205)], 0.0016, white))
            out[-1].location = (0, -0.0078, z)
        return out
    parts += stripes(0.119, 1)
    prop = limb('prop', (0, 0.006, 0.095), (0, 0.070, 0.0), 0.005, wood, sides=6)
    lean = Matrix.Translation((0, 0, 0.003)) @ Euler((-0.16, 0, 0)).to_matrix().to_4x4()
    for ob in parts:
        ob.data.transform(lean @ ob.matrix_basis)
        ob.matrix_basis = Matrix.Identity(4)
    w.set(parts + [prop], at, turn, late=0.50, fine=1.7)
    c, s = math.cos(turn), math.sin(turn)
    hinge = lean @ Vector((-0.090, 0, 0.142))
    spot = (at[0] + c * hinge.x - s * hinge.y, at[1] + s * hinge.x + c * hinge.y, at[2] + hinge.z)
    stick = stripes(0.0, -1)
    for ob in stick:
        ob.data.transform(Euler((-0.16, 0, 0)).to_matrix().to_4x4() @ Matrix.Translation((0.090, 0, 0.001)) @ ob.matrix_basis)
        ob.matrix_basis = Matrix.Identity(4)
    w.set(stick, spot, turn, move='stick', foot=at, late=0.50, fine=1.7)
    w.pivot('stick', spot, turn)


def prompter(w, at, turn):
    """The script on a stand. Its lines run up; the mask at the top and at the bottom hides where they come from."""
    dark, glass, light = paint('prompter', '#2e3a42', 0.05), paint('prompt', '#0d2027', 0.0, glow=0.06, night=0.14), paint('words', '#fdf6e0', 0.0, glow=0.7, night=2.6)
    red = paint('mark', '#ff4a2e', 0.0, glow=0.9, night=5.0)
    parts = [box('frame', (0.205, 0.022, 0.150), dark, 0.006, 2)]
    parts[0].location.z = 0.215
    parts.append(slabs('glass', [(0, -0.0112, 0.290, 0.184, 0.128, 0.0012)], glass))
    parts.append(limb('pole', (0, 0.006, 0.22), (0, 0.006, 0.02), 0.0085, metal('steel', '#dfe9f0'), sides=8))
    for i in range(3):
        a = TAU * i / 3 + 0.5
        parts.append(limb('leg', (0, 0.006, 0.075), (math.cos(a) * 0.080, 0.006 + math.sin(a) * 0.080, 0.0), 0.0062, metal('steel', '#dfe9f0'), sides=6))
    rows = [(-0.066 + wide / 2 + 0.006, -0.0112, 0.2400 + LINE * (5 - q), wide, 0.0085, 0.0010) for q, wide in enumerate((0.128, 0.104, 0.136, 0.086, 0.122, 0.098))]
    parts.append(slabs('words', rows, light))
    w.set(parts, at, turn, late=0.46, fine=1.5)
    c, s = math.cos(turn), math.sin(turn)
    # what is read: a mark at both ends of the line goes down them (acts.ts)
    arrow = [plate('mark', [(-0.0885, -0.0085), (-0.0735, 0), (-0.0885, 0.0085)], 0.0016, red), plate('mark', [(0.0885, -0.0085), (0.0885, 0.0085), (0.0735, 0)], 0.0016, red),
             slabs('line', [(0.003, 0.0004, -0.0076, 0.140, 0.0018, 0.0006)], red)]
    spot = (at[0] + s * 0.0128, at[1] - c * 0.0128, at[2] + 0.2400 + LINE * 5)
    w.set(arrow, spot, turn, move='mark', foot=at, late=0.46, fine=1.8)
    w.pivot('mark', spot, turn)


def dust(w):
    """What the camera and the microphone are under until the pizza is open."""
    for i, (x, y, high, top, wide, seed) in enumerate(((CAMERA[0] + 0.01, CAMERA[1] - 0.01, 0.530, 0.070, 0.165, 1), (MIC[0], MIC[1], 0.545, 0.062, 0.135, 4))):
        cloth = paint('dust sheet', '#d9ccb0', 0.10, 22)
        rng = np.random.default_rng(seed)
        phase = rng.uniform(0, TAU, 4)
        n, rows = 72, []
        long = 1.45 if i == 0 else 1.0
        for t in np.linspace(0, 1, 15):
            # over the top it lies flat, then it falls, and at the foot it spreads out in folds
            over = min(1, t / 0.22)
            r = top * math.sin(over * math.pi / 2) if t < 0.22 else top + (wide - top) * ((t - 0.22) / 0.78) ** 0.75
            z = high - 0.030 * (1 - math.cos(over * math.pi / 2)) if t < 0.22 else (high - 0.030) * (1 - ((t - 0.22) / 0.78)) + 0.004
            row = []
            for q in range(n + 1):
                a = TAU * q / n
                fold = (0.55 * math.sin(7 * a + phase[0]) + 0.35 * math.sin(11 * a + phase[1]) + 0.25 * math.sin(4 * a + phase[2]))
                k = r * (1 + 0.20 * fold * max(0, (t - 0.12) / 0.88))
                c, s = math.cos(CAMERA_TURN), math.sin(CAMERA_TURN)
                px, py = math.cos(a) * k, math.sin(a) * k * (long if i == 0 else 1)
                if i == 0:
                    px, py = c * px - s * py, s * px + c * py
                row.append((px, py, z + (0.010 * math.sin(3 * a + phase[3]) * t if t > 0.98 else 0)))
            rows.append(row)
        ob = sheet('dust', rows, cloth)
        w.set([ob], (x, y, STAGE), 0, move=f'sheet{i}', late=0.38, fine=0.9)
        w.veils.add(f'sheet{i}')
        w.pivot(f'sheet{i}', (x, y, STAGE + high * 0.6), 0)
        # in a first look they are off already
        w.stand[f'sheet{i}'] = ((x, y, -3.0), 0)


def supper(w, at, brass):
    """A little round table with a meal on it: whatever is eaten, the camera writes it down."""
    cloth, white, wood = paint('cloth', '#f6ead0', 0.04), paint('china', '#fffaf0', 0.02), paint('table', '#8d4f2a', 0.2, 40)
    parts = [lathe('table', [(0, 0), (0.062, 0), (0.062, 0.008), (0.016, 0.022), (0.012, 0.100), (0.030, 0.118), (0.118, 0.122), (0.118, 0.132), (0, 0.132)], wood, 28, 40)]
    rows = [[(math.cos(a) * r, math.sin(a) * r, z) for a in np.linspace(0, TAU, 57)] for r, z in ((0.004, 0.1335), (0.118, 0.1335))]
    drop = [(math.cos(a) * (0.121 + 0.005 * math.sin(a * 11)), math.sin(a) * (0.121 + 0.005 * math.sin(a * 11)), 0.098) for a in np.linspace(0, TAU, 57)]
    parts.append(sheet('cloth', (rows + [drop])[::-1], cloth))
    z = 0.134
    parts.append(lathe('plate', [(0, 0.002), (0.040, 0.002), (0.062, 0.009), (0.064, 0.011), (0.060, 0.012), (0.040, 0.006), (0, 0.006)], white, 30, 40))
    parts[-1].location = (-0.012, -0.012, z)
    egg, yolk, leaf, tom, bread, crust = paint('egg', '#fffdf4', 0.02), paint('yolk', '#f7a81e', 0.0, glow=0.1), paint('leaf', '#6aa83c', 0.15, 60), paint('tomato', '#d8301e', 0.05), paint('toast', '#e9b872', 0.08, 60), paint('toast crust', '#a8662c', 0.05)
    parts.append(lathe('egg', [(0.026, 0), (0.022, 0.0035), (0, 0.0045)], egg, 14, 60))
    parts[-1].location = (-0.028, -0.026, z + 0.006)
    parts.append(ball('yolk', 0.0100, yolk, 12, 8, 0.7))
    parts[-1].location = (-0.029, -0.026, z + 0.0105)
    for i, (x, y) in enumerate(((0.010, -0.032), (0.022, -0.020), (0.016, -0.008))):
        parts.append(ball('tomato', 0.0098, tom, 10, 7, 0.9))
        parts[-1].location = (x, y, z + 0.014)
    for i in range(6):
        a = i * 1.1
        parts.append(sheet('leaf', [[(-0.022 + math.cos(a) * 0.010 * t - math.sin(a) * 0.007 * v * math.sin(t * 2.6), 0.014 + math.sin(a) * 0.016 * t + math.cos(a) * 0.007 * v * math.sin(t * 2.6), z + 0.008 + 0.008 * t) for v in (-1, 0, 1)] for t in (0.05, 0.4, 0.75, 1.1)], leaf))
    t = box('toast', (0.036, 0.034, 0.008), bread, 0.003, 1)
    t.location, t.rotation_euler = (0.010, 0.012, z + 0.007), (0.1, 0.1, 0.5)
    parts.append(t)
    cup = [lathe('cup', [(0, 0), (0.012, 0), (0.021, 0.020), (0.022, 0.026), (0.0195, 0.026), (0.017, 0.018), (0, 0.018)], paint('cup', '#2a9aa0', 0.03), 18, 40), torus('ear', 0.009, 0.0028, paint('cup', '#2a9aa0', 0.03), 12, 5)]
    cup[0].location, cup[1].rotation_euler, cup[1].location = (0.072, 0.034, z), (math.pi / 2, 0, 0), (0.096, 0.034, z + 0.014)
    parts += cup
    # a phone on a little stand films it from above
    w.set(parts, at, 0, late=0.48, fine=1.5)


def screens(w, brass):
    """Three sets on a stand at the back: what the others put out tonight."""
    case, glass = paint('set', '#d98b3a', 0.10, 26), paint('set screen', '#16343c', 0.0, glow=0.14, night=0.6)
    hues = [paint(f'show{i}', c, 0.0, glow=0.35, night=2.4) for i, c in enumerate(('#f2b531', '#e2452f', '#7fd0c4', '#fbf4e2'))]
    for i, (x, y, z, turn, s) in enumerate(((0.375, 0.355, 0.0, -0.42, 1.0), (0.500, 0.215, 0.0, -0.80, 0.92), (0.420, 0.300, 0.150, -0.62, 0.84))):
        parts = [box('set', (0.150, 0.095, 0.112), case, 0.012, 2)]
        parts[0].location.z = 0.018
        parts.append(slabs('screen', [(-0.018, -0.0475, 0.075, 0.094, 0.076, 0.0020)], glass))
        for q, (u, v) in enumerate(((0.052, 0.098), (0.052, 0.072))):
            c = cyl('knob', 0.0095, 0.008, brass, 10, 0.002)
            c.rotation_euler, c.location = (math.pi / 2, 0, 0), (u, -0.0475, v)
            parts.append(c)
        parts.append(slabs('grid', [(0.052, -0.0475, 0.048 - 0.006 * j, 0.022, 0.0026, 0.0012) for j in range(4)], paint('ink', '#1c1a1c', 0.0)))
        for q in (-1, 1):
            for p in (-1, 1):
                parts.append(limb('leg', (q * 0.052, p * 0.030, 0.022), (q * 0.062, p * 0.036, 0.0), 0.0045, paint('leg', '#3b2314', 0.1), 0.003, 5))
        for q in (-1, 1):
            parts.append(limb('aerial', (0, 0.01, 0.130), (q * 0.045, 0.02, 0.195), 0.0022, metal('steel', '#dfe9f0'), sides=4)) if i == 2 else None
        # the shows: bars that grow, a face, and a wave of sound
        y_ = -0.0497
        if i == 0:
            parts += [slabs('bars', [(-0.052 + 0.017 * j, y_, 0.047 + h / 2, 0.011, h, 0.0008)], hues[(j) % 3]) for j, h in enumerate((0.018, 0.030, 0.024, 0.042, 0.052))]
        elif i == 1:
            f = cyl('face', 0.020, 0.0012, hues[3], 16)
            f.rotation_euler, f.location = (math.pi / 2, 0, 0), (-0.018, y_ + 0.0006, 0.084)
            parts += [f, slabs('body', [(-0.018, y_, 0.052, 0.056, 0.024, 0.0008)], hues[1]), slabs('name', [(-0.030, y_ - 0.0009, 0.044, 0.050, 0.007, 0.0006)], hues[0])]
        else:
            parts.append(slabs('wave', [(-0.056 + 0.0085 * j, y_, 0.075, 0.0048, 0.010 + 0.046 * abs(math.sin(j * 1.35)) * math.sin(math.pi * (j + 0.5) / 10), 0.0008) for j in range(10)], hues[2]))
        w.set(parts, (x, y, STAGE + z), turn, s, foot=(x, y, STAGE), late=0.34 + 0.03 * i, fine=1.3)


def spot(w, at, turn, tilt, k, name):
    """A lamp on a stand. Its cone of light is in the picture, not in the air."""
    dark, light, steel = paint('spot', '#33424b', 0.06), paint(f'spot light {name}', '#ffe2a0', 0.0, glow=1.4, night=34.0), metal('steel', '#dfe9f0')
    parts = []
    for i in range(3):
        a = TAU * i / 3 + 0.3
        parts.append(limb('leg', (0, 0, 0.12 * k), (math.cos(a) * 0.17 * k, math.sin(a) * 0.17 * k, 0), 0.012 * k, dark, sides=6))
    parts.append(limb('pole', (0, 0, 0.10 * k), (0, 0, 0.98 * k), 0.013 * k, steel, sides=8))
    head = [lathe('can', [(0, -0.13 * k), (0.060 * k, -0.125 * k), (0.095 * k, -0.08 * k), (0.105 * k, 0.09 * k), (0.112 * k, 0.095 * k), (0.112 * k, 0.110 * k), (0.098 * k, 0.110 * k), (0.092 * k, 0.085 * k)], dark, 22, 40),
            lathe('light', [(0.092 * k, 0.086 * k), (0.05 * k, 0.098 * k), (0, 0.102 * k)], light, 20, 60)]
    for j in range(4):
        head.append(torus('fin', 0.101 * k, 0.006 * k, dark, 20, 5))
        head[-1].location.z = (-0.055 + 0.032 * j) * k
    lay = Matrix.Translation((0, 0, 1.02 * k)) @ Euler((math.pi / 2 + tilt, 0, 0)).to_matrix().to_4x4()
    for ob in head:
        ob.data.transform(lay @ ob.matrix_basis)
        ob.matrix_basis = Matrix.Identity(4)
    for s in (-1, 1):
        flap = plate('flap', [(-0.075 * k, 0), (0.075 * k, 0), (0.105 * k, 0.095 * k), (-0.105 * k, 0.095 * k)], 0.004 * k, dark)
        flap.data.transform(lay @ Matrix.Translation((0, s * 0.105 * k, 0.108 * k)) @ Euler((s * 0.45 + math.pi / 2 - math.pi / 2, 0, 0)).to_matrix().to_4x4() @ Euler((math.pi / 2 - math.pi / 2, 0, 0)).to_matrix().to_4x4() @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Translation((0, 0, 0)))
        head.append(flap)
    w.set(parts + head, at, turn, late=0.44, fine=1.1)


def chair(w, at, turn):
    """The director's: canvas on crossed legs, with a name on its back."""
    wood, red, white = paint('chair wood', '#c08a4a', 0.15, 40), paint('canvas red', '#c22a1e', 0.06, 40), paint('chalk', '#fbf4e2', 0.0, glow=0.05, night=0.25)
    k = 0.20
    v = lambda *p: tuple(q * k for q in p)
    parts = []
    for s in (-1, 1):
        for a, b in (((-0.30, 0), (0.30, 0.42)), ((0.30, 0), (-0.30, 0.42))):
            parts.append(limb('leg', v(a[0], s * 0.22, a[1]), v(b[0], s * 0.22, b[1]), 0.022 * k, wood, sides=6))
        parts.append(limb('post', v(s * 0.30, 0.24, 0.40), v(s * 0.30, 0.27, 0.98), 0.024 * k, wood, sides=6))
        parts.append(limb('post', v(s * 0.30, -0.22, 0.40), v(s * 0.30, -0.22, 0.64), 0.024 * k, wood, sides=6))
        b = box('arm', v(0.075, 0.56, 0.030), wood, 0.004 * k, 1)
        b.location = v(s * 0.30, 0.01, 0.635)
        parts.append(b)
    seat = [[v(x, y, 0.425 - 0.035 * (1 - (x / 0.30) ** 2)) for x in np.linspace(-0.30, 0.30, 9)] for y in (-0.24, 0.24)]
    parts.append(sheet('seat', seat, red))
    back = box('back', v(0.62, 0.022, 0.24), red, 0.004 * k, 1)
    back.location, back.rotation_euler = v(0, 0.262, 0.72), (-0.05, 0, 0)
    t = text('back', 'EFI', 0.190 * k, white, FONT)
    t.rotation_euler, t.location = (-0.05, 0, 0), v(0, 0.246, 0.840)
    parts += [back, t]
    w.set(parts, at, turn, late=0.52, fine=1.4)


def build():
    x, y, r, h, c = floor()
    w = World()
    w.add(land('land', x, y, h, c, painted('land', 0, 90, 0.03), r < EDGE), late=0, foot=(0, 0, 0))
    brass, steel = metal('brass', '#f2bd58'), metal('steel', '#dfe9f0')
    stage(w, brass)
    curtain(w, brass)
    camera(w, brass, steel)
    microphone(w, brass, steel)
    screens(w, brass)
    dust(w)
    clapper(w, (0.010, -0.440, STAGE), 0.06)
    prompter(w, (-0.075, 0.250, STAGE), 0.10)
    supper(w, (0.330, -0.240, STAGE), brass)
    spot(w, (-0.660, -0.150, FLOOR), 1.05, -0.42, 0.42, 'a')
    spot(w, (0.690, -0.080, FLOOR), -1.10, -0.42, 0.40, 'b')
    for x, y in ((-0.60, -0.17), (0.63, -0.10)):
        w.lamp((x, y, FLOOR + 0.43), '#ffe0a6', 9.0, 0, 0.05, (-0.10 * math.copysign(1, x), 0.04, STAGE + 0.05), 84)
    # the sign over the stage reddens the curtain, and the foot lights the front of everything
    w.lamp((0, 0.40, 0.62), '#ff6a44', 0.9, 0, 0.10)
    for i in range(5):
        a = math.radians(-150 + 30 * i)
        w.lamp((math.cos(a) * 0.50, math.sin(a) * 0.50, STAGE + 0.05), '#ffdca0', 0.11, 0, 0.05)
    chair(w, (-0.345, -0.330, STAGE), 2.55)
    # the script, tied with a ribbon, on its stool, as on the poster
    wood, paper, red = paint('stool', '#8d4f2a', 0.2, 40), paint('paper', '#fbf4e2', 0.03, glow=0.04, night=0.10), paint('ribbon', '#c22a1e', 0.0)
    parts = [cyl('stool', 0.058, 0.012, wood, 22, 0.003)]
    parts[0].location.z = 0.070
    for i in range(3):
        a = TAU * i / 3
        parts.append(limb('leg', (math.cos(a) * 0.034, math.sin(a) * 0.034, 0.072), (math.cos(a) * 0.052, math.sin(a) * 0.052, 0), 0.0068, wood, sides=6))
    for i in range(5):
        b = box('page', (0.074, 0.056, 0.0042), paper, 0)
        b.location, b.rotation_euler = (0.002 * ((i * 3) % 3 - 1), 0, 0.082 + 0.0046 * i), (0, 0, 0.35 + 0.05 * ((i * 7) % 4 - 1.5))
        parts.append(b)
    for a in (0.35, 0.35 + math.pi / 2):
        b = box('ribbon', (0.078 if a < 1 else 0.060, 0.0042, 0.0235), red, 0)
        b.location, b.rotation_euler = (0, 0, 0.0822), (0, 0, a)
        parts.append(b)
    for s in (-1, 1):
        t = torus('bow', 0.0085, 0.0022, red, 10, 5)
        t.rotation_euler, t.location = (0.5, 0.0, 0.35 + s * 0.5), (s * 0.0085, s * 0.003, 0.1085)
        parts.append(t)
    w.set(parts, (-0.120, -0.265, STAGE), 0, late=0.50, fine=1.5)
    # the sign over the stage that lights up
    lamp = paint('on air', '#ff4a2e', 0.0, glow=0.55, night=3.2)
    parts = [box('sign', (0.250, 0.034, 0.082), paint('sign', '#2b343a', 0.04), 0.010, 2)]
    t = text('on air', 'ON AIR', 0.062, lamp, FONT, 0.004)
    t.location = (0, -0.0190, 0.041)
    parts.append(t)
    parts.append(slabs('rim', [(0, -0.0170, 0.0745, 0.226, 0.0030, 0.0012), (0, -0.0170, 0.0075, 0.226, 0.0030, 0.0012)], lamp))
    for s in (-1, 1):
        parts.append(limb('hang', (s * 0.09, 0.0, 0.080), (s * 0.09, 0.062, 0.122), 0.0045, brass, sides=6))
    w.set(parts, (0, R + 0.005, 0.530), 0, foot=(0, R + 0.08, 0.05), late=0.24, fine=1.3)
    return w
