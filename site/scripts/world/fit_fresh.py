"""
Fit-Fresh: a sports ground in the park. A runner goes round the red track, an athlete swings a kettlebell, a phone as high as
a house shows the week's workouts, and a blender like a water tower mixes the smoothie under a painted sun. Weights piled up
in columns are the progress of six weeks.
"""
import math
import numpy as np
from mathutils import Vector
from ground import EDGE, fbm, grid, lin, mix, step
from little import TAU, World, ball, blob, box, cyl, land, lathe, limb, loft, metal, paint, painted, plate, sheet, slabs, spline, torus, tube

FLOOR = 0.10
SUN = (0.0, 0.50)
TRACK = (0.655, 0.815)
BLENDER = (0.02, 0.25)


def ground():
    x, y = grid(820)
    r, a = np.hypot(x, y), np.arctan2(y, x)
    k = step(EDGE - 0.04, EDGE - 0.004, r)
    h = FLOOR * (1 - k) + 0.085 * k
    # the lawn is mown in rays that go on from the sun behind it
    ray = np.floor((np.arctan2(y - SUN[1], x - SUN[0]) + TAU) / (TAU / 30))
    n = fbm(x * 40, y * 40, 3, 3)
    grass = np.where((ray % 2 == 0)[..., None], lin('#8cbf4c'), lin('#66a13e')) * (0.80 + 0.40 * n)[..., None]
    c = grass
    red = mix(lin('#c4472f'), lin('#d65f41'), fbm(x * 70, y * 70, 4, 2)) * (0.9 + 0.2 * fbm(x * 8, y * 8, 5, 3))[..., None]
    white = lin('#fbf3e2')
    on = (r > TRACK[0]) & (r < TRACK[1])
    c = np.where(on[..., None], red, c)
    lanes = np.linspace(*TRACK, 4)
    for q in lanes:
        c = mix(c, white, step(0.0052, 0.0030, np.abs(r - q)))
    # where they start: two rows of squares
    s, t = r, (a + math.pi / 2 + 0.18) * 0.735
    here = on & (np.abs(t) < 0.026)
    c = np.where(here[..., None], np.where(((np.floor(t / 0.013) + np.floor((s - TRACK[0]) / 0.0133)) % 2 == 0)[..., None], white, lin('#26262b')), c)
    # a floor of rubber for those who train, and a path to it
    bx, by = x + 0.10, y + 0.24
    rot = 0.10
    u, v = bx * math.cos(rot) + by * math.sin(rot), -bx * math.sin(rot) + by * math.cos(rot)
    mat = np.maximum(np.abs(u) - 0.225, np.abs(v) - 0.135) + 0.02
    round_ = np.where((np.abs(u) > 0.205) & (np.abs(v) > 0.115), np.hypot(np.abs(u) - 0.205, np.abs(v) - 0.115), mat)
    c = np.where((round_ < 0.02)[..., None], lin('#1f7f86') * (0.86 + 0.3 * n)[..., None], c)
    c = np.where(((round_ > 0.006) & (round_ < 0.011))[..., None], white, c)
    # flat ground under the blender
    d = np.hypot(x - BLENDER[0], y - BLENDER[1])
    c = np.where((d < 0.185)[..., None], lin('#efdcb2') * (0.88 + 0.24 * fbm(x * 12, y * 12, 6, 4))[..., None], c)
    c = np.where(((d < 0.185) & (d > 0.172))[..., None], lin('#d8472f'), c)
    d2 = r * 0 + (np.sin(x * 210) * np.sin(y * 210) > 0.93) * step(0.5, 0.62, fbm(x * 6, y * 6, 8, 3))
    lawn = (r < TRACK[0] - 0.02) & (d > 0.20) & (round_ > 0.03)
    c = np.where(((d2 > 0.3) & lawn)[..., None], white, c)
    return x, y, r, h, c


def sun(w):
    """What the poster has behind the athlete: a sun and its rays, cut out of board, with bulbs round the rim."""
    cx, cy, R = SUN[0], SUN[1], 0.42
    yellow, cream, orange, red = paint('ray', '#f6bf3c', 0.05, 9), paint('ray pale', '#fdeec4', 0.05, 9), paint('sun', '#f0852c', 0.05, 9), paint('rim', '#d8472f', 0.04)
    foot = (cx, cy, 0.05)
    n = 14
    parts = []
    base = 0.0
    for i in range(n):
        a, b = math.pi * i / n, math.pi * (i + 1) / n
        o = [(math.cos(a) * 0.12, math.sin(a) * 0.12), (math.cos(b) * 0.12, math.sin(b) * 0.12)]
        arc = [(math.cos(a + (b - a) * t) * (R - 0.012), math.sin(a + (b - a) * t) * (R - 0.012)) for t in (0, 0.33, 0.67, 1)]
        parts.append(plate('ray', [o[0], *arc, o[1]], 0.012, yellow if i % 2 else cream))
    disc = plate('sun', [(math.cos(math.pi * i / 24) * 0.135, math.sin(math.pi * i / 24) * 0.135) for i in range(25)], 0.030, orange, 0.004)
    disc.location.y = -0.016
    parts.append(disc)
    ring = [(math.cos(math.pi * i / 36) * q, math.sin(math.pi * i / 36) * q) for q, rng in ((R + 0.012, range(37)), (R - 0.014, range(36, -1, -1))) for i in rng]
    rim = plate('rim', ring, 0.040, red, 0.003)
    rim.location.y = -0.016
    parts.append(rim)
    for p in parts:
        p.location.z += base
    bulb = paint('bulb', '#fff2c8', 0.0, glow=0.9, night=11.0)
    for i in range(19):
        a = math.pi * (i + 0.5) / 19
        g = ball('bulb', 0.0125, bulb, 8, 6)
        g.location = (math.cos(a) * (R - 0.001), -0.020, math.sin(a) * (R - 0.001))
        parts.append(g)
    for s in (-0.26, 0.0, 0.26):
        parts.append(limb('prop', (s, 0.015, 0.26), (s, 0.10, 0.0), 0.008, paint('timber', '#9b6a3c', 0.2, 60), sides=5))
    w.set(parts, (cx, cy, FLOOR), 0, foot=foot, late=0.16)


def blender(w, steel):
    """As high as a water tower. What is in it goes round."""
    at = (*BLENDER, FLOOR)
    cream, red = paint('enamel', '#f7ecd2', 0.03), paint('enamel red', '#d8402c', 0.05)
    glass, shake = paint('glass', '#e6f3ee', 0.02, glow=0.10, night=0.30), paint('shake', '#ff7d62', 0.10, 14, glow=0.32, night=1.5)
    parts = [loft('foot', [(z, q, q * 0.92, 0.030) for z, q in ((0.0, 0.215), (0.014, 0.225), (0.10, 0.195), (0.150, 0.150), (0.162, 0.135))], red, 4, axis='Z'),
             lathe('collar', [(0.070, 0.160), (0.078, 0.165), (0.078, 0.186), (0.066, 0.192)], steel, 28)]
    parts.append(cyl('dial', 0.030, 0.016, steel, 20, 0.004))
    parts[-1].rotation_euler, parts[-1].location = (math.pi / 2 - 0.13, 0, 0), (0, -0.098, 0.082)
    p = box('pointer', (0.007, 0.006, 0.026), red, 0)
    p.location = (0, -0.117, 0.074)
    parts.append(p)
    for s in (-1, 1):
        for i in range(2):
            b = box('button', (0.026, 0.010, 0.015), cream, 0.003, 1)
            b.location = (s * (0.052 + 0.0 * i), -0.103 + 0.004 * i, 0.058 + 0.026 * i)
            parts.append(b)
    # the jar: glass above, full up to three quarters
    jar = lambda z: 0.062 + (z - 0.19) * 0.135
    top, full = 0.585, 0.475
    parts.append(lathe('glass', [(jar(full) + 0.001, full), (jar(top), top), (jar(top) + 0.004, top + 0.004)], glass, 32, 60))
    parts.append(lathe('lid', [(jar(top) + 0.006, top), (jar(top) + 0.010, top + 0.010), (jar(top) + 0.006, top + 0.024), (0.045, top + 0.030), (0.040, top + 0.052), (0.030, top + 0.058), (0, top + 0.058)], red, 32, 40))
    # ribs of the jar, and the marks on it
    for i in range(4):
        a = TAU * (i + 0.5) / 4
        parts.append(limb('rib', (math.cos(a) * jar(0.195), math.sin(a) * jar(0.195), 0.195), (math.cos(a) * jar(top), math.sin(a) * jar(top), top), 0.0065, glass, sides=6))
    for i in range(7):
        z = 0.25 + 0.040 * i
        parts.append(tube('mark', [(math.sin(q) * (jar(z) + 0.0015), -math.cos(q) * (jar(z) + 0.0015), z) for q in np.linspace(-0.12, 0.12 if i % 2 else 0.30, 5)], 0.0025, cream, 4))
    parts.append(tube('handle', spline([(jar(0.53) - 0.004, 0, 0.535), (0.175, 0, 0.530), (0.188, 0, 0.42), (0.160, 0, 0.29), (jar(0.27) - 0.004, 0, 0.275)], 5), 0.0125, red, 9))
    # an orange on the rim and a straw through the lid
    straw_red, straw = paint('straw red', '#d8402c', 0.02), paint('straw', '#fffaf0', 0.02)
    a, b = Vector((-0.020, -0.010, top + 0.05)), Vector((-0.085, -0.030, 0.80))
    for i in range(9):
        parts.append(limb('straw', a.lerp(b, i / 9), a.lerp(b, (i + 1) / 9), 0.0135, straw_red if i % 2 else straw, sides=9))
    w.set(parts, at, 0.10, foot=(at[0], at[1], 0.05), late=0.24, fine=1.2)
    # the drink itself: bands of three colours that wind up it, with fruit in between
    bands = [shake, paint('shake light', '#ffb48c', 0.06, 14, glow=0.34, night=1.6), paint('shake deep', '#f2553f', 0.08, 14, glow=0.30, night=1.4)]
    rows, m = 13, 30
    drink = []
    for q in range(6):
        grid_ = []
        for i in range(rows + 1):
            z = 0.196 + (full - 0.196) * i / rows
            grid_.append([(math.cos(t) * jar(z), math.sin(t) * jar(z), z) for t in (TAU / 6 * (q + j / 5) + 2.6 * i / rows for j in range(6))])
        drink.append(sheet('drink', grid_, bands[q % 3]))
    swirl = [[(math.cos(t + 0.9 * (1 - f)) * jar(full) * f, math.sin(t + 0.9 * (1 - f)) * jar(full) * f, full - 0.030 * (1 - f) ** 1.5) for t in np.linspace(0, TAU, 25)] for f in (0.04, 0.35, 0.7, 1.0)]
    drink.append(sheet('swirl', swirl, bands[1]))
    rng = np.random.default_rng(4)
    for i in range(16):
        z, t = 0.225 + 0.225 * ((i * 0.618) % 1), TAU * ((i * 0.381) % 1)
        kind = i % 3
        col = ('#c81f2c', '#ffa62b', '#5f9e3a')[kind]
        g = ball('bit', 0.0165 if kind else 0.0195, paint(f'bit{kind}', col, 0.1, 60, glow=0.12, night=0.5), 8, 6, 0.8)
        g.location = (math.cos(t) * (jar(z) - 0.007), math.sin(t) * (jar(z) - 0.007), z)
        drink.append(g)
    w.set(drink, at, 0, foot=(at[0], at[1], 0.05), late=0.24, move='drink')
    w.pivot('drink', at)


def figure(k, j, skin, top, shorts, hair, shoes, trim=None, band=None, pack=None):
    """Somebody at sport, `k` high, from where the joints are: hips, knees, feet, shoulders, elbows, hands and head, left and right in turn. Faces -y."""
    v = lambda p: Vector(p) * k
    body, arms = [], []

    def bar(out, name, pts, r, m, sides=9):
        out.append(tube(name, [v(p) for p in pts], lambda t: float(np.interp(t, np.linspace(0, 1, len(r)), r)) * k, m, sides))
    pelvis, chest, head = Vector(j['pelvis']), Vector(j['chest']), Vector(j['head'])
    for s, (hip, knee, foot) in enumerate(zip(j['hips'], j['knees'], j['feet'])):
        hip, knee, foot = Vector(hip), Vector(knee), Vector(foot)
        bar(body, 'thigh', [hip, hip.lerp(knee, 0.45), knee], (0.078, 0.076, 0.050), skin)
        bar(body, 'calf', [knee, knee.lerp(foot, 0.35) + Vector((0, 0.012, 0)), foot], (0.048, 0.055, 0.031), skin)
        bar(body, 'short', [hip + Vector((0, 0, 0.02)), hip.lerp(knee, 0.40)], (0.088, 0.094), shorts)
        toe = Vector(j.get('toes', ((0, -1, 0), (0, -1, 0)))[s])
        bar(body, 'shoe', [foot - toe * 0.055 + Vector((0, 0, -0.028)), foot + toe * 0.03 + Vector((0, 0, -0.030)), foot + toe * 0.125 + Vector((0, 0, -0.038))], (0.040, 0.046, 0.030), shoes)
        bar(body, 'sock', [foot, foot.lerp(knee, 0.12)], (0.038, 0.037), shoes, 8)
    bar(body, 'hips', [pelvis + Vector((-0.055, 0, 0)), pelvis, pelvis + Vector((0.055, 0, 0))], (0.090, 0.105, 0.090), shorts, 10)
    bar(body, 'trunk', [pelvis + Vector((0, 0, 0.05)), pelvis.lerp(chest, 0.45), chest, chest + (chest - pelvis).normalized() * 0.075], (0.092, 0.088, 0.112, 0.075), top, 12)
    neck = chest + (chest - pelvis).normalized() * 0.07
    bar(body, 'neck', [neck, head], (0.034, 0.030), skin, 8)
    body.append(ball('head', 0.068 * k, skin, 12, 9, 1.16))
    body[-1].location = v(head)
    if hair:
        body.append(ball('hair', 0.076 * k, hair, 12, 9, 1.06))
        body[-1].location = v(head + Vector((0, 0.020, 0.016)))
        bar(body, 'tail', [head + Vector(p) for p in ((0, 0.080, 0.045), (0, 0.145, 0.035), (0, 0.175, -0.035), (0, 0.160, -0.100))], (0.024, 0.044, 0.038, 0.010), hair, 8)
    if band:
        body.append(torus('band', 0.0715 * k, 0.012 * k, band, 16, 6))
        body[-1].rotation_euler, body[-1].location = (-0.22, 0, 0), v(head + Vector((0, 0.006, 0.030)))
    for s, (sh, el, ha) in enumerate(zip(j['shoulders'], j['elbows'], j['hands'])):
        sh, el, ha = Vector(sh), Vector(el), Vector(ha)
        bar(arms, 'upper', [sh, sh.lerp(el, 0.4), el], (0.042, 0.041, 0.031), skin)
        bar(arms, 'fore', [el, el.lerp(ha, 0.35), ha], (0.031, 0.033, 0.023), skin)
        arms.append(ball('hand', 0.031 * k, skin, 8, 6))
        arms[-1].location = v(ha)
        body.append(ball('sleeve', 0.047 * k, top, 9, 7))
        body[-1].location = v(sh)
    return body, arms


def kettlebell(k, dark, steel):
    parts = [lathe('bell', [(0, 0), (0.55 * k, 0), (0.78 * k, 0.12 * k), (1.0 * k, 0.62 * k), (0.92 * k, 1.12 * k), (0.58 * k, 1.52 * k), (0.30 * k, 1.66 * k), (0, 1.68 * k)], dark, 14, 60)]
    parts.append(tube('handle', spline([(-0.42 * k, 0, 1.42 * k), (-0.60 * k, 0, 1.95 * k), (-0.42 * k, 0, 2.32 * k), (0.42 * k, 0, 2.32 * k), (0.60 * k, 0, 1.95 * k), (0.42 * k, 0, 1.42 * k)], 3), 0.15 * k, steel, 8))
    return parts


def dumbbell(k, dark, steel):
    parts = [cyl('bar', 0.22 * k, 2.6 * k, steel, 8)]
    parts[0].rotation_euler, parts[0].location = (0, math.pi / 2, 0), (-1.3 * k, 0, 0)
    for s in (-1, 1):
        g = cyl('head', 0.72 * k, 0.75 * k, dark, 6, 0.12 * k)
        g.rotation_euler, g.location = (0, s * math.pi / 2, 0), (s * 0.62 * k, 0, 0)
        parts.append(g)
    return parts


def phone(w, at, turn, k, steel):
    """The app itself, as high as a house: the week's workouts, two of them ticked."""
    case, glass = paint('phone', '#1d2127', 0.03), paint('page', '#fff8ea', 0.0, glow=0.16, night=0.75)
    parts = [box('phone', (0.50 * k, 0.050 * k, 1.0 * k), case, 0.022 * k, 3)]
    f = -0.026 * k
    parts.append(slabs('page', [(0, f + 0.0010, 0.5 * k, 0.455 * k, 0.945 * k, 0.0016)], glass))
    ink, red, teal, pale, yellow = (paint(f'app{c}', c, 0.0, glow=0.10, night=0.55) for c in ('#27313a', '#e2452f', '#1f8f8a', '#d9d2bf', '#f4b731'))
    y = f - 0.0012
    q = lambda x, z, a, b: (x * k, y, z * k, a * k, b * k, 0.0008)
    parts.append(slabs('bars', [q(-0.075, 0.905, 0.22, 0.032), q(-0.115, 0.852, 0.14, 0.016)], ink))
    parts.append(slabs('card', [q(0, 0.735, 0.395, 0.165)], red))
    parts.append(slabs('card', [q(0, z, 0.395, 0.088) for z in (0.565, 0.455, 0.345, 0.235)], pale))
    for s, m, z in ((0, teal, 0.565), (1, teal, 0.455), (2, yellow, 0.345), (3, yellow, 0.235)):
        parts.append(slabs('icon', [(-0.150 * k, y - 0.0009, z * k, 0.052 * k, 0.052 * k, 0.0008)], m))
        parts.append(slabs('line', [(x * k, y - 0.0009, (z + u) * k, a * k, b * k, 0.0008) for x, u, a, b in ((-0.03, 0.013, 0.135 + 0.02 * (s % 2), 0.014), (-0.052, -0.014, 0.090, 0.010))], ink))
    parts.append(slabs('white', [(x * k, y - 0.0009, z * k, a * k, b * k, 0.0008) for x, z, a, b in ((-0.085, 0.775, 0.17, 0.024), (-0.105, 0.735, 0.13, 0.014), (-0.105, 0.690, 0.13, 0.034))] , paint('app white', '#fffaf0', 0.0, glow=0.18, night=0.8)))
    parts.append(torus('ring', 0.047 * k, 0.010 * k, paint('app white', '#fffaf0', 0.0), 22, 6))
    parts[-1].rotation_euler, parts[-1].location = (math.pi / 2, 0, 0), (0.120 * k, y - 0.001, 0.735 * k)
    tick = [(-0.026, 0.002), (-0.018, 0.010), (-0.008, -0.001), (0.018, 0.026), (0.026, 0.018), (-0.008, -0.017)]
    for z in (0.565, 0.455):
        p = plate('tick', [(a * k * 1.05, b * k * 1.05) for a, b in tick], 0.004 * k, teal)
        p.location = (0.150 * k, y - 0.0038 * k - 0.0006, (z - 0.004) * k)
        parts.append(p)
    parts.append(slabs('nav', [q(-0.13 + 0.13 * i, 0.105, 0.040, 0.040) for i in range(3)], ink))
    b = box('stand', (0.34 * k, 0.17 * k, 0.045 * k), steel, 0.010 * k, 1)
    b.location = (0, 0.030 * k, -0.012 * k)
    parts.append(b)
    w.set(parts, at, turn, late=0.36, fine=1.9)
    # the third is ticked while one looks on
    c, s = math.cos(turn), math.sin(turn)
    p = plate('tick', [(a * k * 1.9, b * k * 1.9) for a, b in tick], 0.012 * k, paint('done', '#2fae54', 0.0, glow=0.25, night=1.4), 0.002 * k)
    px, py = 0.150 * k, y - 0.013 * k
    spot = (at[0] + c * px - s * py, at[1] + s * px + c * py, at[2] + 0.343 * k)
    w.set([p], spot, turn, move='tick', foot=at, late=0.40, fine=1.6)
    w.pivot('tick', spot, turn)


def watch(w, at, turn, k, steel):
    """A stopwatch on a post, by the track."""
    red, face, ink = paint('post', '#d8402c', 0.05), paint('face', '#fffaf0', 0.02, glow=0.10, night=1.1), paint('ink', '#1c1a1c', 0.0)
    up = (math.pi / 2, 0, 0)
    z = 0.265
    parts = [lathe('post', [(0.040, 0), (0.040, 0.010), (0.014, 0.022), (0.012, z - k)], red, 12, 40)]

    def flat(ob, y=0.0):
        ob.rotation_euler, ob.location = up, (0, y, z)
        parts.append(ob)
    flat(lathe('case', [(0, -0.030), (k * 0.92, -0.030), (k, -0.018), (k, 0.010), (k * 0.94, 0.020), (k * 0.86, 0.020), (k * 0.84, 0.012)], steel, 36))
    flat(lathe('face', [(k * 0.85, 0.013), (0, 0.013)], face, 36))
    for i in range(24):
        a = TAU * i / 24
        big = i % 2 == 0
        b = box('mark', (0.0042 if big else 0.0026, 0.0014, 0.015 if big else 0.009), ink, 0)
        b.rotation_euler, b.location = (0, a, 0), (math.sin(a) * k * 0.70, -0.0134, z + math.cos(a) * k * 0.70)
        parts.append(b)
    parts.append(cyl('crown', 0.017, 0.028, steel, 12, 0.004))
    parts[-1].location = (0, 0.005, z + k + 0.010)
    parts.append(cyl('neck', 0.009, 0.020, steel, 8))
    parts[-1].location = (0, 0.005, z + k - 0.004)
    parts.append(torus('loop', 0.024, 0.0045, steel, 18, 6))
    parts[-1].rotation_euler, parts[-1].location = up, (0, 0.005, z + k + 0.044)
    for s in (-1, 1):
        b = cyl('knob', 0.009, 0.020, red, 9, 0.002)
        b.rotation_euler, b.location = (0, s * math.pi / 4, 0), (s * k * 0.74, 0.005, z + k * 0.74)
        parts.append(b)
    w.set(parts, at, turn, late=0.34, fine=1.2)
    hand = [plate('hand', [(-0.0032, -k * 0.16), (0.0032, -k * 0.16), (0.0018, k * 0.74), (-0.0018, k * 0.74)], 0.003, red), cyl('pin', 0.0075, 0.005, red, 10)]
    hand[0].location.y = -0.0035
    hand[1].rotation_euler = up
    c, s = math.cos(turn), math.sin(turn)
    y = -0.0150
    spot = (at[0] - s * y, at[1] + c * y, at[2] + z)
    w.set(hand, spot, turn, move='hand', foot=at, late=0.34, fine=1.5)
    w.pivot('hand', spot, turn)


def fruit(w):
    orange, peel, flesh, pith = paint('orange', '#f28a1e', 0.08, 120, rough=0.002), paint('peel', '#f28a1e', 0.05), paint('flesh', '#ffa92e', 0.06, 60), paint('pith', '#fff0cf', 0.02)
    berry, seed, green = paint('strawberry', '#d8202a', 0.08, 30), paint('seed', '#ffd77a', 0.0), paint('calyx', '#4f9a3c', 0.12, 40)
    yellow, brown = paint('banana', '#f6c92f', 0.07, 20), paint('stalk', '#7a5a2a', 0.1)
    o = ball('orange', 0.082, orange, 22, 14)
    w.add(o, (0.375, -0.085, FLOOR + 0.078), foot=(0.375, -0.085, FLOOR), late=0.46)
    s = lathe('navel', [(0.012, 0), (0.007, 0.006), (0, 0.007)], green, 7, 60)
    w.add(s, (0.375, -0.090, FLOOR + 0.158), (0.05, 0, 0), foot=(0.375, -0.085, FLOOR), late=0.46)
    # half of another one, leaning on it
    half = [lathe('half', [(0, -0.078), (0.045, -0.066), (0.070, -0.038), (0.080, 0)], peel, 26, 60), lathe('pith', [(0.080, 0), (0, 0.0)], pith, 26)]
    for i in range(9):
        a, b = TAU * (i + 0.09) / 9, TAU * (i + 0.91) / 9
        half.append(plate('piece', [(math.cos((a + b) / 2) * 0.012, math.sin((a + b) / 2) * 0.012)] + [(math.cos(a + (b - a) * t) * 0.069, math.sin(a + (b - a) * t) * 0.069) for t in (0, 0.33, 0.67, 1)], 0.004, flesh))
        half[-1].rotation_euler, half[-1].location = (-math.pi / 2, 0, 0), (0, 0, 0.0035)
    from mathutils import Euler, Matrix
    lean = Matrix.Translation((0.265, -0.195, FLOOR + 0.066)) @ Euler((0.95, 0.0, -0.28)).to_matrix().to_4x4()
    for ob in half:
        ob.data.transform(lean @ ob.matrix_basis)
        ob.matrix_basis = Matrix.Identity(4)
        w.add(ob, foot=(0.265, -0.195, FLOOR), late=0.50)
    # strawberries
    for i, (x, y, k, tip, turn) in enumerate(((0.430, -0.255, 0.070, 1.15, 0.5), (0.335, -0.305, 0.058, 1.25, -0.7), (0.505, -0.175, 0.052, 0.95, 2.0))):
        parts = [lathe('berry', [(0, 0), (0.24 * k, 0.07 * k), (0.52 * k, 0.42 * k), (0.66 * k, 0.86 * k), (0.60 * k, 1.16 * k), (0.34 * k, 1.32 * k), (0, 1.34 * k)], berry, 16, 60)]
        for row, (r, z, n) in enumerate(((0.34, 0.20, 6), (0.55, 0.47, 8), (0.665, 0.78, 9), (0.64, 1.05, 8))):
            for q in range(n):
                a = TAU * (q + 0.5 * (row % 2)) / n
                g = ball('seed', 0.034 * k, seed, 5, 4, 1.5)
                g.location = (math.cos(a) * r * k, math.sin(a) * r * k, z * k)
                parts.append(g)
        for q in range(7):
            a = TAU * q / 7
            c, s_ = math.cos(a), math.sin(a)
            parts.append(sheet('leaf', [[(c * d * k - s_ * v * k, s_ * d * k + c * v * k, h * k) for v in (-u, 0, u)] for d, u, h in ((0.02, 0.05, 1.37), (0.30, 0.14, 1.40), (0.62, 0.02, 1.26))], green))
        parts.append(limb('stem', (0, 0, 1.33 * k), (0.05 * k, 0.03 * k, 1.62 * k), 0.045 * k, green, sides=6))
        lay = Matrix.Translation((x, y, FLOOR + 0.60 * k)) @ Euler((0, 0, turn)).to_matrix().to_4x4() @ Euler((tip, 0, 0)).to_matrix().to_4x4() @ Matrix.Translation((0, 0, -0.75 * k))
        for ob in parts:
            ob.data.transform(lay @ ob.matrix_basis)
            ob.matrix_basis = Matrix.Identity(4)
            w.add(ob, foot=(x, y, FLOOR), late=0.52 + 0.04 * i)
    # and two bananas
    for i, (dx, dy, dz) in enumerate(((0, 0, 0), (0.028, 0.036, 0.012))):
        pts = [(math.cos(a) * 0.135, math.sin(a) * 0.135, 0) for a in np.linspace(math.pi * 1.10, math.pi * 1.72, 9)]
        b = tube('banana', pts, lambda t: 0.0045 + 0.0225 * math.sin(math.pi * min(1, max(0, 0.06 + 0.90 * t))) ** 0.55, yellow, 6)
        e = limb('end', pts[-1], (pts[-1][0] + 0.010, pts[-1][1] + 0.016, 0), 0.0085, brown, 0.006, 6)
        for ob in (b, e):
            w.add(ob, (0.565 + dx, 0.020 + dy, FLOOR + 0.024 + dz), (0.12, 0, 0.5 + 0.12 * i), foot=(0.52, -0.06, FLOOR), late=0.56)


def progress(w):
    """Six weeks of it: a column of weights for each, and a star on the best."""
    cols = [paint(f'disc{c}', c, 0.05) for c in ('#1f8f8a', '#f4b731', '#e2452f')]
    hole, gold = paint('hub', '#2b2f36', 0.05), metal('gold', '#ffc64a')
    base = (0.455, 0.225)
    turn = -0.42
    c, s = math.cos(turn), math.sin(turn)
    top = None
    for i, n in enumerate((2, 3, 3, 5, 6, 8)):
        u = (i - 2.5) * 0.079
        x, y = base[0] + c * u, base[1] + s * u
        parts = [cyl('rod', 0.0075, 0.030 + n * 0.0325, metal('steel', '#dfe9f0'), 7)]
        for q in range(n):
            d = lathe('disc', [(0.010, 0), (0.033, 0), (0.0365, 0.004), (0.0365, 0.0245), (0.033, 0.0285), (0.020, 0.0285), (0.018, 0.024), (0.0085, 0.024)], cols[(q + i) % 3], 16, 40)
            d.location.z = 0.006 + q * 0.0325
            parts.append(d)
        parts.append(cyl('plate', 0.040, 0.007, hole, 16))
        w.set(parts, (x, y, FLOOR), 0, late=0.32 + 0.035 * i)
        top = (x, y, FLOOR + 0.006 + n * 0.0325)
    # the weight that is put on while one looks on, and the star that stands on it
    d = [lathe('disc', [(0.010, 0), (0.033, 0), (0.0365, 0.004), (0.0365, 0.0245), (0.033, 0.0285), (0.020, 0.0285), (0.018, 0.024), (0.0085, 0.024)], cols[1], 16, 40)]
    star = [(math.sin(TAU * i / 10) * q, math.cos(TAU * i / 10) * q) for i, q in ((i, 0.044 if i % 2 == 0 else 0.0185) for i in range(10))]
    d.append(plate('star', star, 0.014, gold, 0.003))
    d[1].location = (0, -0.007, 0.0285 + 0.052)
    d.append(cyl('stem', 0.0045, 0.022, gold, 6))
    d[2].location.z = 0.024
    w.set(d, top, turn * 0.5, move='weight', foot=(top[0], top[1], FLOOR), late=0.56, fine=1.3)
    w.pivot('weight', top, turn * 0.5)


def tree(w, at, k, seed):
    rng = np.random.default_rng(seed)
    green, bark = paint(f'crown{seed % 2}', '#7fb845' if seed % 2 else '#5fa347', 0.20, 24), paint('bark', '#7a5232', 0.2, 60)
    b = [(0, 0, 0.92 * k, 0.30 * k)] + [(math.cos(a) * 0.24 * k, math.sin(a) * 0.24 * k, (0.78 + 0.16 * rng.random()) * k, (0.20 + 0.06 * rng.random()) * k) for a in np.linspace(0, TAU, 6)[:-1] + rng.random()]
    w.add(blob('crown', b, green, 2, faces=200), at, late=0.42 + 0.1 * rng.random())
    w.add(limb('trunk', (0, 0, 0), (0.02 * k, 0, 0.72 * k), 0.052 * k, bark, 0.036 * k, 7), at, late=0.42)


def build():
    x, y, r, h, c = ground()
    w = World()
    w.add(land('land', x, y, h, c, painted('land', 0.0004, 160, 0.05), r < EDGE), late=0, foot=(0, 0, 0))
    steel, iron = metal('steel', '#dfe9f0'), metal('iron', '#6d7480')
    skin, white, red, brown = paint('skin', '#eab08a', 0.04), paint('white', '#fffaf0', 0.03), paint('red cloth', '#d8332a', 0.05), paint('hair', '#4a2a1c', 0.1, 60)
    sun(w)
    blender(w, steel)
    phone(w, (-0.425, 0.050, FLOOR), 0.42, 0.33, steel)
    watch(w, (-0.500, 0.335, FLOOR), 0.30, 0.105, steel)
    fruit(w)
    progress(w)

    # the athlete: feet apart, knees bent, and the bell on its way up
    at, turn, k = (-0.13, -0.205, FLOOR), 0.92, 0.315
    pose = dict(pelvis=(0, 0.085, 0.500), chest=(0, -0.010, 0.740), head=(0, -0.055, 0.905),
                hips=((-0.062, 0.080, 0.485), (0.062, 0.080, 0.485)), knees=((-0.165, -0.050, 0.290), (0.165, -0.050, 0.290)), feet=((-0.185, 0.040, 0.070), (0.185, 0.040, 0.070)),
                toes=((-0.35, -0.94, 0), (0.35, -0.94, 0)),
                shoulders=((-0.115, -0.010, 0.775), (0.115, -0.010, 0.775)), elbows=((-0.085, -0.165, 0.690), (0.085, -0.165, 0.690)), hands=((-0.028, -0.315, 0.610), (0.028, -0.315, 0.610)))
    body, arms = figure(k, pose, skin, white, red, brown, white, band=red)
    w.set(body, at, turn, late=0.58, fine=1.7)
    bell = kettlebell(0.062 * k, iron, steel)
    d = Vector((0, -0.305, -0.165)).normalized()
    from mathutils import Matrix
    lay = Matrix.Translation(Vector((0, -0.322, 0.606)) * k) @ d.to_track_quat('-Z', 'Y').to_matrix().to_4x4() @ Matrix.Translation((0, 0, -2.32 * 0.062 * k))
    for ob in bell:
        ob.data.transform(lay @ ob.matrix_basis)
        ob.matrix_basis = Matrix.Identity(4)
    w.set(arms + bell, at, turn, move='swing', late=0.58, fine=1.7)
    c_, s_ = math.cos(turn), math.sin(turn)
    p = Vector((0, -0.010, 0.775)) * k
    w.pivot('swing', (at[0] + c_ * p.x - s_ * p.y, at[1] + s_ * p.x + c_ * p.y, FLOOR + p.z), turn)

    # the runner, in two strides that take turns
    blue, dark = paint('blue cloth', '#1f7f9a', 0.05), paint('hair dark', '#2a1d18', 0.1)
    for i, m in enumerate((1, -1)):
        run = dict(pelvis=(0, 0.02, 0.535), chest=(0, -0.035, 0.775), head=(0, -0.070, 0.935),
                   hips=((-0.055, 0.02, 0.52), (0.055, 0.02, 0.52)),
                   knees=((-0.060, -0.185, 0.395), (0.060, 0.090, 0.315)), feet=((-0.060, -0.150, 0.185), (0.060, 0.300, 0.300)),
                   toes=((0, -1, -0.05), (0, -0.45, -0.89)),
                   shoulders=((-0.115, -0.035, 0.805), (0.115, -0.035, 0.805)), elbows=((-0.165, 0.110, 0.700), (0.165, -0.060, 0.650)), hands=((-0.140, 0.055, 0.560), (0.105, -0.200, 0.735)))
        if m < 0:
            run = {key: (tuple((-q[0], q[1], q[2]) for q in v[::-1]) if isinstance(v[0], tuple) else v) for key, v in run.items()}
        body, arms = figure(0.175, run, paint('skin2', '#c98a62', 0.04), paint('yellow cloth', '#f4b731', 0.05), blue, None, white, band=red)
        body.append(ball('hair', 0.0735 * 0.175, dark, 10, 7, 1.0))
        body[-1].location = Vector((0, -0.055, 0.955)) * 0.175
        spot = (0.10 + 0.17 * i, -0.727 + 0.02 * i, FLOOR)
        w.set(body + arms, spot, math.pi / 2, move=f'run{i}', late=0.66, fine=1.7)
        w.pivot(f'run{i}', spot, math.pi / 2)

    # what else there is to train with
    for (px, py, q) in ((-0.285, -0.350, 0.026), (-0.215, -0.385, 0.021), (0.055, -0.375, 0.030)):
        w.set(kettlebell(q, iron, steel), (px, py, FLOOR), px * 9, late=0.5, fine=1.2)
    for (px, py, t) in ((-0.045, -0.395, 0.5), (-0.325, -0.265, 1.9)):
        w.set(dumbbell(0.026, iron, steel), (px, py, FLOOR + 0.018), t, late=0.5, fine=1.2)
    teal = paint('ball', '#2a9aa0', 0.06, 9)
    w.set([ball('ball', 0.070, teal, 20, 13), *[torus('line', 0.0702, 0.0022, paint('ball line', '#1c7278', 0.0), 28, 4)]], (0.150, -0.140, FLOOR + 0.068), 0, foot=(0.150, -0.140, FLOOR), late=0.54)
    mat_ = cyl('mat', 0.026, 0.200, paint('rolled', '#7e4fa0', 0.08, 30), 16, 0.003)
    mat_.rotation_euler, mat_.location = (0, math.pi / 2, 0), (-0.10, 0, 0.026)
    w.set([mat_], (-0.330, -0.160, FLOOR), 1.05, late=0.52)
    # a bench with a towel over it
    wood, leg = paint('bench', '#b8743c', 0.2, 40), paint('bench leg', '#26383f', 0.05)
    parts = [box('seat', (0.215, 0.062, 0.014), wood, 0.004, 1)]
    parts[0].location.z = 0.066
    for s in (-1, 1):
        b = box('leg', (0.012, 0.056, 0.066), leg, 0)
        b.location.x = s * 0.085
        parts.append(b)
    parts.append(sheet('towel', [[(q, v, z) for q in (0.030, 0.052, 0.074, 0.096)] for v, z in ((-0.036, 0.022), (-0.0345, 0.074), (-0.030, 0.0825), (0.030, 0.0825), (0.0345, 0.074), (0.036, 0.034))], white))
    parts.append(sheet('stripe', [[(q, v, z) for q in (0.029, 0.097)] for v, z in ((-0.0375, 0.030), (-0.0372, 0.040))], red))
    w.set(parts, (0.020, -0.530, FLOOR), -0.10, late=0.52)
    for i, (px, py, q) in enumerate(((-0.620, 0.130, 0.20), (-0.575, -0.060, 0.17), (-0.320, 0.500, 0.22), (0.345, 0.500, 0.21), (-0.520, -0.330, 0.18))):
        if q:
            tree(w, (px, py, FLOOR), q, i + 1)
    # floodlights for the evening
    lamp = paint('flood', '#fff4d6', 0.0, glow=0.8, night=150.0)
    for s in (-1, 1):
        px, py = s * 0.835, 0.10
        mast = [cyl('mast', 0.008, 0.36, steel, 7)]
        b = box('head', (0.085, 0.022, 0.050), leg, 0.004, 1)
        b.location, b.rotation_euler = (0, 0, 0.345), (0.45, 0, 0)
        mast.append(b)
        g = slabs('lamps', [(q, -0.022, z, 0.032, 0.018, 0.003) for q in (-0.020, 0.020) for z in (0.013, 0.037)], lamp)
        g.rotation_euler, g.location = (0.45, 0, 0), (0, 0.0, 0.345)
        mast.append(g)
        w.set(mast, (px * 0.985, py, FLOOR - 0.012), math.atan2(-px, py) * 1.0, late=0.4)
        w.lamp((px * 0.93, py - 0.02, FLOOR + 0.37), '#fff0cc', 7.0, 0, 0.04, (-px * 0.12, -0.12, FLOOR), 100)
    # the bulbs round the sun behind the blender, and the blender's own glow
    w.lamp((0, 0.30, 0.52), '#ffe0a0', 0.7, 0, 0.12)
    w.lamp((0.05, 0.02, 0.38), '#ff8a66', 0.30, 0, 0.08)
    w.mark('track', (0, 0, (TRACK[0] + TRACK[1]) / 2))
    return w
