"""
KyrgyzREOS: a building site that comes off the drawing board. On the left the town is finished, on the right it is still a
blueprint. What is built of a house stands there, what is planned is only drawn, and what is late is drawn in red. A tower
crane sets one storey after another, until the late house has caught up with its plan.
"""
import math
import os
import bmesh
import numpy as np
from mathutils import Vector
from ground import EDGE, dots, fbm, grid, lin, mix, step
from little import TAU, Charts, World, along, ball, box, cyl, land, lathe, limb, loft, new_object, paint, painted, plate, slabs, spline, text, tint, torus, tube

FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'fonts', 'Righteous.ttf')
FLOOR, BASE = 0.10, 0.018
# a storey, and what stands of the late house: built, late, and planned after that
H = 0.045
BUILT, LATE, LATER = 5, 3, 4
# the late house: its middle, how wide and how deep; the crane, how high its arm is and how far out its hook; the storeys that wait
ALATOO, WIDE, DEEP = (-0.055, 0.150), 0.240, 0.200
MAST, TOP, OUT = (0.300, 0.150), 0.800, 0.355
STACK = (0.352, -0.2012)
MANAS, DOSTUK = (-0.560, 0.130), (0.580, 0.175)
STREET = [(-0.90, -0.115), (-0.62, -0.190), (-0.32, -0.255), (0.0, -0.290), (0.34, -0.330), (0.62, -0.300), (0.90, -0.215)]
# how far along the street the lorry stops to pour
GATE = 0.385


def ground():
    """Lawn, asphalt and sand where the town stands already; white lines on blue where it does not."""
    x, y = grid(820)
    r = np.hypot(x, y)
    k = step(EDGE - 0.05, EDGE - 0.004, r)
    h = FLOOR * (1 - k) + 0.085 * k
    n1, n2 = fbm(x * 9, y * 9, 21, 4), fbm(x * 40, y * 40, 22, 3)
    road, way = along(STREET, x, y)
    # the town ends in a ragged line, as if it had been coloured in up to there
    front = np.interp(x, [-0.88, -0.60, -0.25, 0.05, 0.30], [-0.36, -0.44, -0.45, -0.42, -0.40])
    ragged = 0.050 * (fbm(x * 7, y * 7, 23, 3) - 0.5) + 0.030 * (fbm(x * 26, y * 26, 24, 2) - 0.5)
    to = np.minimum(y - front, 0.215 - x + 0.08 * np.sin(y * 5.0 + 0.6)) + ragged
    done = step(-0.004, 0.004, to)

    # the sheet
    sheet_ = mix(lin('#1c4f93'), lin('#2560a8'), n1) * (0.94 + 0.12 * n2)[..., None]
    white = np.array([0.82, 0.91, 1.0])
    for every, wide, much in ((0.04, 0.0011, 0.16), (0.20, 0.0016, 0.34)):
        for v in (x, y + 0.02):
            sheet_ = mix(sheet_, white, step(wide, wide * 0.4, np.abs((v / every + 0.5) % 1 - 0.5) * every) * much)
    # heights drawn round the foot of the mountains
    hill = 9.0 * step(0.20, 0.85, y + 0.25 * np.abs(x) + 0.10 * (fbm(x * 3, y * 3, 25, 3) - 0.5))
    sheet_ = mix(sheet_, white, step(0.10, 0.03, np.abs(hill - np.round(hill))) * step(0.3, 1.0, hill) * 0.55)
    ink = np.zeros_like(x)
    pen = lambda d, wide=0.0022: step(wide, wide * 0.45, np.abs(d))
    ink = np.maximum(ink, pen(road - 0.060, 0.0030))
    ink = np.maximum(ink, step(0.0026, 0.0012, road) * (np.sin(way * 170) > -0.2))
    # trees as a planner draws them
    for cx, cy, q in ((0.44, -0.18, 0.030), (0.70, -0.13, 0.028), (0.78, -0.02, 0.026), (0.40, 0.02, 0.026), (0.72, 0.36, 0.030), (0.40, 0.42, 0.028), (0.70, -0.42, 0.028), (0.34, -0.44, 0.026), (-0.62, -0.54, 0.026)):
        d, a = np.hypot(x - cx, y - cy), np.arctan2(y - cy, x - cx)
        ink = np.maximum(ink, pen(d - q * (1 + 0.10 * np.cos(a * 9))))
        ink = np.maximum(ink, step(0.0032, 0.0016, d))
    # the second house, measured: its outline, and how long it is
    dx, dy = np.abs(x - DOSTUK[0]), np.abs(y - DOSTUK[1])
    ink = np.maximum(ink, pen(np.maximum(dx - 0.130, dy - 0.120)))
    line = y - (DOSTUK[1] - 0.150)
    ink = np.maximum(ink, pen(line) * (dx < 0.130))
    for s in (-1, 1):
        u = s * (x - DOSTUK[0]) - 0.130
        ink = np.maximum(ink, pen(u) * (np.abs(line) < 0.012))
        ink = np.maximum(ink, ((u < 0) & (u > -0.020) & (np.abs(line) < -u * 0.34)) * 1.0)
    sheet_ = mix(sheet_, white, ink * 0.95)
    # a frame round the sheet
    sheet_ = mix(sheet_, white, np.maximum(pen(r - (EDGE - 0.045), 0.0030), pen(r - (EDGE - 0.058))) * 0.9)

    # the town
    grass = mix(lin('#8fb64a'), lin('#6f9f3f'), step(0.35, 0.65, n1)) * (0.86 + 0.28 * n2)[..., None]
    grass = mix(grass, lin('#f4efe0'), dots(x, y, 60, 7, 0.14) * step(0.45, 0.6, n1) * 0.9)
    town = grass
    path, _ = along([(-0.56, -0.02), (-0.545, -0.10), (-0.52, -0.21)], x, y)
    paved = mix(lin('#e7d8b8'), lin('#d9c69e'), n2)
    town = mix(town, paved, step(0.030, 0.026, path))
    qx, qy = np.abs(x - MANAS[0]), np.abs(y - MANAS[1])
    town = mix(town, paved, step(0.004, 0.0, np.maximum(qx - 0.120, qy - 0.115)))
    # a square in front of the board
    q = np.hypot((x + 0.44) / 1.35, y + 0.375)
    tiles = np.minimum(np.abs((x / 0.036 + 0.5) % 1 - 0.5), np.abs((y / 0.036 + 0.5) % 1 - 0.5)) * 0.036
    town = mix(town, mix(paved, lin('#b9a47c'), step(0.0016, 0.0006, tiles) * 0.7), step(0.150, 0.146, q))
    # the site itself: sand, and what the wheels left in it
    px, py = np.abs(x - 0.075), np.abs(y - 0.085)
    site = step(0.006, -0.006, np.maximum(px - 0.305, py - 0.235) + 0.012 * (n1 - 0.5))
    sand = mix(lin('#d6b887'), lin('#c19f6c'), step(0.3, 0.7, n1)) * (0.88 + 0.24 * n2)[..., None]
    for off in (-0.017, 0.017):
        d, _ = along([(0.020 + off, -0.28), (0.045 + off, -0.12), (0.13 + off * 0.7, -0.03), (0.24, -0.02 + off)], x, y)
        sand = mix(sand, lin('#8d7148'), step(0.009, 0.004, d) * (0.45 + 0.4 * (np.sin((x + y) * 520) > 0)))
    town = mix(town, sand, site)
    asphalt = mix(lin('#5b626d'), lin('#6b727c'), n1) * (0.88 + 0.24 * n2)[..., None]
    kerb = lin('#efe8d8')
    town = mix(town, kerb, step(0.072, 0.069, road))
    town = mix(town, asphalt, step(0.061, 0.058, road))
    town = mix(town, kerb, step(0.0030, 0.0016, road) * (np.sin(way * 170) > -0.2))
    # where one walks across, on the way to the first house
    zebra = (np.abs(x + 0.505) < 0.040) & (np.sin((y - 0.10 * x) * 330) > 0) & (road < 0.054)
    town = np.where(zebra[..., None], kerb, town)

    c = mix(sheet_, town, done)
    # the brush stopped here
    c = mix(c, white, step(0.0052, 0.0022, np.abs(to)) * 0.95)
    return x, y, r, h, c


def turned(parts, a):
    """Turns what was built facing the visitor to one of the other sides of a house."""
    for ob in parts:
        ob.data.transform(ob.matrix_basis)
        ob.matrix_basis.identity()
        for v in ob.data.vertices:
            p = v.co
            v.co = Vector((p.x * math.cos(a) - p.y * math.sin(a), p.x * math.sin(a) + p.y * math.cos(a), p.z))
    return parts


def sides(wide, deep):
    """The four walls of a house: which way each looks, how long it is, and how far from the middle."""
    return ((0.0, wide, deep / 2), (math.pi / 2, deep, wide / 2), (math.pi, wide, deep / 2), (-math.pi / 2, deep, wide / 2))


def row(long, n):
    """Where the windows of a wall are."""
    return [(i - (n - 1) / 2) * long * 0.92 / n for i in range(n)]


def storey(wide, deep, kinds, rng, cols=(5, 4), balconies=(), last=False):
    """One storey with its windows, standing on 0. `kinds`: its wall, the edge of its ceiling, dark and lit glass, its balconies."""
    wall, edge, dark, lit, rail = kinds
    parts = [box('wall', (wide, deep, H - 0.006), wall, 0), box('ceiling', (wide + 0.009, deep + 0.009, 0.006), edge, 0)]
    parts[1].location.z = H - 0.006
    for s, (a, long, out) in enumerate(sides(wide, deep)):
        at = row(long, cols[s % 2])
        on = [rng.random() < 0.45 for _ in at]
        for light, m in ((False, dark), (True, lit)):
            items = [(x, -out, 0.021, 0.026, 0.0235, 0.0012) for x, q in zip(at, on) if q == light]
            if items:
                parts += turned([slabs('window', items, m)], a)
        sill = [(x, -out, 0.0075, 0.030, 0.0030, 0.0040) for x in at]
        parts += turned([slabs('sill', sill, edge)], a)
        if s % 2 == 0:
            items = [(at[i], -out, 0.010, 0.040, 0.0155, 0.0170) for i in balconies]
            if items:
                parts += turned([slabs('balcony', items, rail)], a)
    if last:
        for sx, sy, w_, d_ in ((0, -1, wide + 0.009, 0.007), (0, 1, wide + 0.009, 0.007), (-1, 0, 0.007, deep), (1, 0, 0.007, deep)):
            b = box('parapet', (w_, d_, 0.012), edge, 0)
            b.location = (sx * (wide / 2 + 0.001), sy * (deep / 2 + 0.001), H)
            parts.append(b)
    return parts


def drawn(wide, deep, floors, m, cols=(5, 4), posts=True, top=True, r=0.0021):
    """Storeys that are only drawn: their edges, and every window as four lines."""
    parts, t = [], 2 * r
    high = floors * H
    for s, (a, long, out) in enumerate(sides(wide, deep)):
        items = [(0, -out, H * i, long, t, 0.001) for i in range(0 if posts else 1, floors + (1 if top else 0))]
        # nobody counts the windows at the back
        if s != 2:
            for i in range(floors):
                z = H * i + 0.021
                for x in row(long, cols[s % 2]):
                    items += [(x, -out, z + q * 0.0118, 0.026, t * 0.62, 0.001) for q in (-1, 1)]
                    items += [(x + q * 0.0124, -out, z, t * 0.62, 0.0236, 0.001) for q in (-1, 1)]
        parts += turned([slabs('drawn', items, m)], a)
    if posts:
        for sx in (-1, 1):
            for sy in (-1, 1):
                parts.append(limb('post', (sx * wide / 2, sy * deep / 2, 0), (sx * wide / 2, sy * deep / 2, high), r, m, sides=4))
    return parts


def card(name, said, hue, glow=0.12):
    """The label of a house as the app hangs it over the roof: its name, and how it is getting on. Faces the visitor, its foot at 0."""
    white, ink = paint('card', '#ffffff', 0.0, glow=glow, night=0.55), paint('ink', '#17191d', 0.0)
    wide = 0.232
    outline = [(p * wide / 2 + math.cos(a) * 0.016 - p * 0.016, 0.046 + q * 0.030 + math.sin(a) * 0.016) for p, q, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for a in (math.radians(a0 + v) for v in (0, 30, 60, 90))]
    b = plate('label', outline, 0.007, white, 0.0)
    b.location.y = -0.0035
    t1 = text('name', name, 0.036, ink, FONT)
    t1.location = (0, -0.0040, 0.0640)
    t2 = text('said', said, 0.0275, paint(f'said{hue}', hue, 0.0, glow=0.05, night=0.7), FONT)
    t2.location = (0, -0.0040, 0.0270)
    return [b, t1, t2]


def houses(w, white):
    rng = np.random.default_rng(5)
    dark, lit = paint('glass', '#3d6480', 0.10, 30), paint('lit glass', '#5f8296', 0.10, 30, night=4.2)
    lit.node_tree.nodes['glow'].inputs[0].default_value = (*lin('#ffc266')[:3], 1)
    edge, stone = paint('ceiling', '#f7f1e4', 0.04), paint('plinth', '#b9ae9b', 0.10)
    foot_ = lambda p, wide, deep: box('plinth', (wide + 0.030, deep + 0.030, BASE), stone, 0.003, 1)

    # the late one
    at = (*ALATOO, FLOOR)
    w.set([foot_(at, WIDE, DEEP)], at, 0, late=0.22)
    raw = (paint('concrete', '#e3d6bd', 0.12, 40), edge, dark, lit, paint('balcony', '#e2703a', 0.06))
    up = lambda i: FLOOR + BASE + H * i
    for i in range(BUILT):
        w.set(storey(WIDE, DEEP, raw, rng, balconies=(1, 3)), (*ALATOO, up(i)), 0, late=0.26 + 0.035 * i)
    red = paint('late', '#ff4a35', 0.0, glow=0.55, night=1.5)
    w.set(drawn(WIDE - 0.004, DEEP - 0.004, LATE, red, top=False), (*ALATOO, up(BUILT)), 0, late=0.50, fine=0.7)
    # as far as it should be by now
    t = 0.0046
    ring = [box('plan', (WIDE + 0.014, 2 * t, 2 * t), red, 0) for _ in range(2)] + [box('plan', (2 * t, DEEP + 0.014, 2 * t), red, 0) for _ in range(2)]
    for ob, (sx, sy) in zip(ring, ((0, -1), (0, 1), (-1, 0), (1, 0))):
        ob.location = (sx * (WIDE / 2 + 0.003), sy * (DEEP / 2 + 0.003), -t)
    w.set(ring, (*ALATOO, up(BUILT + LATE)), 0, late=0.54)
    w.set(drawn(WIDE, DEEP, LATER, white), (*ALATOO, up(BUILT + LATE)), 0, late=0.58, fine=0.7)
    # what the crane is to put there. The last one brings the line that says that all is well
    good = paint('good', '#23a45c', 0.0, glow=0.40, night=1.4)
    for i in range(LATE):
        parts = storey(WIDE, DEEP, raw, rng, balconies=(1, 3))
        if i == LATE - 1:
            parts.append(box('caught up', (WIDE + 0.026, DEEP + 0.026, 0.012), good, 0.0))
            parts[-1].location.z = H - 0.006
        # each is lit by itself, away from the others: where one stands on another no light comes in between
        to = (0.02 + 0.32 * (i - 1), -0.42, 0.62)
        w.set(parts, to, 0, late=0.62 + 0.05 * i, move=f'floor{i}', foot=(*STACK, FLOOR))
        w.pivot(f'floor{i}', to)
        w.stand[f'floor{i}'] = ((*STACK, FLOOR + 0.012 + (H + 0.004) * (LATE - 1 - i)), 0)
    w.mark('house', (*ALATOO, up(BUILT)))
    # its label hangs on the line, and has something else to say on its back
    flag = (ALATOO[0] - WIDE / 2 - 0.136, ALATOO[1] - DEEP / 2 + 0.004, up(BUILT + LATE) - 0.052)
    parts = card('ALA-TOO', '42 DAYS LATE', '#d92d20') + turned(card('ALA-TOO', 'ON SCHEDULE', '#0f7a45', 0.45), math.pi)
    w.set(parts, flag, 0, move='label', foot=(*ALATOO, up(BUILT)), late=0.70, fine=1.6)
    w.pivot('label', flag, 0)

    # one that is finished: people live there
    at = (*MANAS, FLOOR)
    w.set([foot_(at, 0.190, 0.180)], at, 0, late=0.10)
    fine_ = (paint('white wall', '#fbf4e6', 0.05), paint('teal edge', '#2a8f8a', 0.05), dark, lit, paint('teal balcony', '#38a79f', 0.06))
    for i in range(9):
        w.set(storey(0.190, 0.180, fine_, rng, (4, 4), (0, 3) if i else (), i == 8), (*MANAS, FLOOR + BASE + H * i), 0, late=0.12 + 0.022 * i)
    top = FLOOR + BASE + H * 9
    parts = [box('lift', (0.060, 0.050, 0.034), fine_[0], 0.002, 1), box('door', (0.050, 0.008, 0.034), paint('door', '#a8542a', 0.1), 0.002, 1), box('porch', (0.072, 0.036, 0.006), fine_[1], 0.002, 1)]
    parts[0].location, parts[1].location, parts[2].location = (0.030, 0.020, 0), (0, -0.0915, -H * 9), (0, -0.106, -H * 9 + 0.037)
    w.set(parts, (*MANAS, top), 0, late=0.34, foot=(*MANAS, top))
    label(w, (MANAS[0], MANAS[1] - 0.02, top + 0.012), card('MANAS', 'ON SCHEDULE', '#0f7a45'), 0.36)

    # and one that has only just begun, a little behind
    at = (*DOSTUK, FLOOR)
    w.set([foot_(at, 0.190, 0.170)], at, 0, late=0.40)
    for i in range(2):
        w.set(storey(0.190, 0.170, raw, rng, (4, 4), (1,)), (*DOSTUK, FLOOR + BASE + H * i), 0, late=0.44 + 0.03 * i)
    amber = paint('amber', '#ffae1f', 0.0, glow=0.55, night=1.4)
    w.set(drawn(0.186, 0.166, 1, amber, (4, 4), top=False), (*DOSTUK, FLOOR + BASE + H * 2), 0, late=0.50, fine=0.7)
    ring = [box('plan', (0.204, 2 * t, 2 * t), amber, 0) for _ in range(2)] + [box('plan', (2 * t, 0.184, 2 * t), amber, 0) for _ in range(2)]
    for ob, (sx, sy) in zip(ring, ((0, -1), (0, 1), (-1, 0), (1, 0))):
        ob.location = (sx * 0.098, sy * 0.088, -t)
    w.set(ring, (*DOSTUK, FLOOR + BASE + H * 3), 0, late=0.52)
    w.set(drawn(0.190, 0.170, 5, white, (4, 4)), (*DOSTUK, FLOOR + BASE + H * 3), 0, late=0.55, fine=0.7)
    label(w, (DOSTUK[0], DOSTUK[1] - 0.02, FLOOR + BASE + H * 8 + 0.012), card('DOSTUK', '12 DAYS LATE', '#b85c00'), 0.66)


def label(w, at, parts, late):
    stem = limb('stem', (0, 0, -0.012), (0, 0, 0.004), 0.0030, paint('ink', '#17191d', 0.0), sides=5)
    w.set([*parts, stem], at, 0, late=late, foot=at, fine=1.6)


def crane(w, white):
    yellow, dark, glass = paint('crane', '#f6b51e', 0.06, 30), paint('dark', '#2c3138', 0.05), paint('cab glass', '#8fd0e6', 0.0, glow=0.10, night=1.2)
    block = paint('ballast', '#c9c2b4', 0.12, 40)
    lamp = paint('red lamp', '#ff3a24', 0.0, glow=0.9, night=12.0)
    s, high = 0.0185, TOP - FLOOR
    parts = [box('footing', (0.120, 0.120, 0.022), block, 0.004, 1)]
    for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        parts.append(limb('leg', (sx * s, sy * s, 0), (sx * s, sy * s, high), 0.0040, yellow, sides=4))
        b = box('ballast', (0.034, 0.034, 0.030), block, 0.002, 1)
        b.location = (sx * 0.040, sy * 0.040, 0.020)
        parts.append(b)
    n = 17
    for q in range(4):
        parts += turned([tube('brace', [(s * (-1) ** (i + q), -s, high * (0.04 + 0.95 * i / n)) for i in range(n + 1)], 0.0025, yellow, 4)], q * math.pi / 2)
    w.set(parts, (*MAST, FLOOR), 0, late=0.40, fine=0.9)
    # what turns: the arm looks to the left, the weights to the right
    a, z = [], 0.012
    a.append(lathe('ring', [(0, -0.014), (0.030, -0.014), (0.032, -0.010), (0.032, 0.0), (0.026, 0.004), (0, 0.004)], dark, 14, 40))
    long, back = 0.565, 0.185
    chord = 0.017
    for y in (-chord, chord):
        a.append(limb('chord', (0.0, y, z), (-long, y * 0.55, z), 0.0038, yellow, sides=4))
        a.append(limb('chord', (0.0, y, z), (back, y, z), 0.0038, yellow, sides=4))
    a.append(limb('ridge', (-0.020, 0, z + 0.034), (-long + 0.02, 0, z + 0.016), 0.0036, yellow, sides=4))
    n = 26
    for y in (-1, 1):
        pts = []
        for i in range(n + 1):
            t = 0.02 + (long - 0.045) * i / n
            up = 0.034 - 0.018 * t / long
            pts.append((-t, y * chord * (1 - 0.45 * t / long), z) if i % 2 else (-t, 0, z + up))
        a.append(tube('lace', pts, 0.0021, yellow, 4))
    # its peak, and what holds the arm up
    for sx in (-1, 1):
        for y in (-1, 1):
            a.append(limb('peak', (sx * 0.013, y * 0.013, z), (0, 0, z + 0.120), 0.0034, yellow, sides=4))
    for to in (-0.21, -0.42):
        a.append(limb('stay', (0, 0, z + 0.118), (to, 0, z + 0.030), 0.0017, dark, sides=4))
    a.append(limb('stay', (0, 0, z + 0.118), (back - 0.010, 0, z), 0.0017, dark, sides=4))
    for i in range(3):
        b = box('weight', (0.024, 0.046, 0.050), block, 0.003, 1)
        b.location = (back - 0.022 - i * 0.027, 0, z - 0.040)
        a.append(b)
    cab = loft('cab', [(-0.026, 0.040, 0.044, 0.006), (0.0, 0.040, 0.050, 0.006), (0.020, 0.036, 0.044, 0.006)], yellow, 2)
    cab.location = (-0.026, -0.040, z - 0.024)
    pane = box('pane', (0.032, 0.004, 0.026), glass, 0.001, 1)
    pane.location = (-0.026, -0.0675, z - 0.034)
    side = box('pane', (0.004, 0.034, 0.026), glass, 0.001, 1)
    side.location = (-0.0465, -0.042, z - 0.034)
    a += [cab, pane, side]
    cat = box('trolley', (0.034, 0.034, 0.010), dark, 0.002, 1)
    cat.location = (-OUT, 0, z - 0.014)
    a.append(cat)
    for x, up in ((0, 0.126), (-long, 0.010), (back, 0.010)):
        g = ball('beacon', 0.0070 if x else 0.0090, lamp, 8, 6)
        g.location = (x, 0, z + up)
        a.append(g)
    bulb = paint('string of bulbs', '#fff0c8', 0.0, glow=0.8, night=9.0)
    for i in range(9):
        g = ball('bulb', 0.0046, bulb, 6, 5)
        g.location = (-0.07 - i * 0.058, 0, z - 0.005)
        a.append(g)
    w.set(a, (*MAST, TOP), 0, move='jib', foot=(*MAST, FLOOR), late=0.55, fine=0.9)
    w.pivot('jib', (*MAST, TOP), 0)
    # the rope is drawn out and in, the frame that it carries takes a storey by its four corners
    start = (MAST[0] - OUT, MAST[1], TOP - 0.006)
    w.set([limb('rope', (0, 0, 0), (0, 0, -0.30), 0.0024, dark, sides=5)], start, 0, move='rope', foot=(*MAST, FLOOR), late=0.57, fine=0.5)
    w.pivot('rope', start, 0)
    hook = [box('block', (0.022, 0.016, 0.024), yellow, 0.004, 1)]
    hook[0].location.z = -0.022
    for sx in (-1, 1):
        for sy in (-1, 1):
            hook.append(limb('sling', (0, 0, -0.022), (sx * 0.100, sy * 0.080, -0.078), 0.0018, dark, sides=4))
        hook.append(limb('frame', (sx * 0.100, -0.082, -0.080), (sx * 0.100, 0.082, -0.080), 0.0040, yellow, sides=4))
        hook.append(limb('frame', (-0.102, sx * 0.080, -0.080), (0.102, sx * 0.080, -0.080), 0.0040, yellow, sides=4))
    held = (start[0], start[1], start[2] - 0.30)
    w.set(hook, held, 0, move='hook', foot=(*MAST, FLOOR), late=0.58)
    w.pivot('hook', held, 0)
    # at rest it hangs in front of the house
    rest = 0.62
    c, s_ = math.cos(rest), math.sin(rest)
    over = (MAST[0] - OUT * c, MAST[1] - OUT * s_)
    w.stand.update(jib=((*MAST, TOP), rest), rope=((*over, start[2]), rest), hook=((*over, held[2]), rest))
    w.mark('mast', (*MAST, TOP))
    w.mark('trolley', start)
    w.mark('stack', (*STACK, FLOOR + 0.012))
    # a floodlight on the mast
    w.lamp((MAST[0] - 0.02, MAST[1] - 0.05, 0.70), '#ffe6b8', 2.2, 0, 0.02, (-0.02, -0.02, 0.14), 95)


def peaks(w, white):
    """The Ala-Too behind the town, folded out of the same blue paper, their ridges drawn."""
    rng = np.random.default_rng(12)
    paper = painted('paper', 0, 40, 0.02)
    for i, (px, py, tall, wide) in enumerate(((-0.42, 0.600, 0.330, 0.200), (-0.20, 0.690, 0.400, 0.210), (0.06, 0.660, 0.470, 0.240), (0.30, 0.650, 0.380, 0.200), (0.52, 0.560, 0.290, 0.170), (-0.63, 0.465, 0.230, 0.150))):
        n = 9
        bm = bmesh.new()
        ch = Charts(bm)
        base, mid, a0 = [], [], rng.uniform(0, TAU)
        for k in range(n):
            a = a0 + TAU * k / n
            r = wide * (1.0 + (0.20 if k % 2 else -0.16) + rng.uniform(-0.08, 0.08))
            x, y = px + math.cos(a) * r, py + math.sin(a) * r * 0.72
            far = math.hypot(x, y)
            if far > EDGE - 0.03:
                x, y = x * (EDGE - 0.03) / far, y * (EDGE - 0.03) / far
            base.append(bm.verts.new((x, y, FLOOR - 0.01)))
            q = 0.40 + (0.07 if k % 2 else -0.08) + rng.uniform(-0.05, 0.05)
            mid.append(bm.verts.new((px + (x - px) * q, py + (y - py) * q, FLOOR + tall * (0.52 + (0.07 if k % 2 else -0.07) + rng.uniform(-0.04, 0.04)))))
        tip = bm.verts.new((px, py, FLOOR + tall))
        for k in range(n):
            j = (k + 1) % n
            for vs in ((base[k], base[j], mid[j], mid[k]), (mid[k], mid[j], tip)):
                o = ch.page()
                e = (vs[1].co - vs[0].co).normalized()
                up = e.cross((vs[2].co - vs[0].co).cross(e)).normalized()
                ch.lay(bm.faces.new(vs), {v: o + Vector(((v.co - vs[0].co).dot(e), (v.co - vs[0].co).dot(up))) for v in vs})
        ob = new_object('peak', bm, paper, 5)
        blue, pale, snow = lin('#2a66ad'), lin('#5d97d4'), np.array([0.90, 0.95, 1.0])
        line = FLOOR + tall * 0.60
        tint(ob, lambda p: mix(mix(blue, pale, np.clip((p[:, 2] - FLOOR) / 0.4, 0, 1)), snow, step(line - 0.02, line + 0.02, p[:, 2])))
        late, foot = 0.18 + 0.03 * abs(i - 2), (px, py, 0.05)
        w.add(ob, foot=foot, late=late, fine=0.45)
        lines = []
        pts = [v.co.copy() for v in ob.data.vertices]
        for k in range(1, n, 2):
            lines.append(tube('ridge', [pts[k], pts[n + k], pts[2 * n]], 0.0022, white, 4))
        w.set(lines, (0, 0, 0), 0, foot=foot, late=late, fine=0.5)


def tree(w, at, k, late, leaf):
    trunk = paint('trunk', '#8a5a34', 0.15, 60)
    b1, b2 = ball('crown', 0.62 * k, leaf, 10, 7), ball('crown', 0.44 * k, leaf, 9, 6)
    b1.location.z, b2.location = 0.95 * k, (0.12 * k, -0.06 * k, 1.52 * k)
    w.set([limb('trunk', (0, 0, -0.005), (0, 0, 0.6 * k), 0.10 * k, trunk, 0.07 * k, 6), b1, b2], at, 0, late=late)


def person(w, at, turn, coat, legs, helmet, k=0.098, late=0.6, does='phone'):
    """Somebody in a helmet: one who photographs what was done today, one with the drawings under the arm."""
    parts = []
    trousers, jacket, skin, boots = paint(f'legs{legs}', legs), paint(f'coat{coat}', coat), paint('skin', '#e2a57c', 0.05), paint('boots', '#3b2a22')
    for s in (-1, 1):
        parts.append(limb('leg', (s * 0.07 * k, 0, 0.46 * k), (s * 0.085 * k, 0, 0.05 * k), 0.066 * k, trousers, 0.052 * k))
        b = ball('boot', 0.062 * k, boots, 8, 6)
        b.location = (s * 0.085 * k, -0.03 * k, 0.04 * k)
        parts.append(b)
    parts.append(lathe('body', [(0, 0.40 * k), (0.12 * k, 0.42 * k), (0.138 * k, 0.60 * k), (0.125 * k, 0.76 * k), (0.05 * k, 0.83 * k), (0, 0.83 * k)], jacket, 12, 60))
    h = ball('head', 0.100 * k, skin, 12, 9)
    h.location = (0, -0.01 * k, 0.93 * k)
    hat = lathe('helmet', [(0.150 * k, 0.950 * k), (0.150 * k, 0.962 * k), (0.116 * k, 0.972 * k), (0.110 * k, 1.02 * k), (0.075 * k, 1.075 * k), (0, 1.09 * k)], paint(f'helmet{helmet}', helmet, 0.0), 14, 50)
    parts += [h, hat]
    if does == 'phone':
        band = paint('stripe', '#fdf3b0', 0.0, glow=0.2, night=0.9)
        for z in (0.52, 0.66):
            parts.append(lathe('stripe', [(0.139 * k, (z - 0.018) * k), (0.143 * k, z * k), (0.139 * k, (z + 0.018) * k)], band, 12, 60))
        for s in (-1, 1):
            parts.append(limb('arm', (s * 0.13 * k, 0, 0.75 * k), (s * 0.14 * k, -0.17 * k, 0.72 * k), 0.048 * k, jacket, 0.040 * k))
            parts.append(limb('arm', (s * 0.14 * k, -0.17 * k, 0.72 * k), (s * 0.055 * k, -0.27 * k, 0.92 * k), 0.040 * k, jacket, 0.034 * k))
        p = box('phone', (0.12 * k, 0.022 * k, 0.20 * k), boots, 0.01 * k, 1)
        p.location = (0, -0.30 * k, 0.86 * k)
        q = slabs('screen', [(0, 0, 0.10 * k, 0.10 * k, 0.17 * k, 0.001)], paint('screen', '#bfe6ff', 0.0, glow=0.5, night=3.0))
        q.rotation_euler, q.location = (0, 0, math.pi), (0, -0.289 * k, 0.86 * k)
        parts += [p, q]
    else:
        parts.append(limb('arm', (0.13 * k, 0, 0.75 * k), (0.21 * k, -0.02 * k, 0.58 * k), 0.048 * k, jacket, 0.040 * k))
        parts.append(limb('arm', (0.21 * k, -0.02 * k, 0.58 * k), (0.13 * k, -0.15 * k, 0.52 * k), 0.040 * k, jacket, 0.034 * k))
        parts.append(limb('arm', (-0.13 * k, 0, 0.75 * k), (-0.24 * k, -0.11 * k, 0.74 * k), 0.048 * k, jacket, 0.040 * k))
        parts.append(limb('arm', (-0.24 * k, -0.11 * k, 0.74 * k), (-0.30 * k, -0.20 * k, 0.94 * k), 0.040 * k, jacket, 0.032 * k))
        b = ball('hand', 0.040 * k, skin, 8, 6)
        b.location = (-0.31 * k, -0.22 * k, 0.97 * k)
        r = cyl('drawings', 0.045 * k, 0.50 * k, paint('roll', '#dcebff', 0.0, glow=0.05, night=0.2), 10, 0.0)
        r.rotation_euler, r.location = (math.pi / 2 - 0.25, 0, 0.12), (0.185 * k, 0.17 * k, 0.52 * k)
        parts += [b, r]
    w.set(parts, at, turn, late=late, fine=1.6)


def passport(w, white):
    """The board that every building site has: three houses, how far each has come, and a code to look it up."""
    at, turn = (-0.470, -0.330, FLOOR), math.radians(17)
    wood, face, ink = paint('board post', '#c4925a', 0.18, 50), paint('board', '#fffaf0', 0.02, glow=0.06, night=0.45), paint('ink', '#17191d', 0.0)
    wide, z0, high = 0.300, 0.075, 0.190
    parts = []
    for s in (-1, 1):
        parts.append(limb('post', (s * wide * 0.40, 0.012, -0.01), (s * wide * 0.40, 0.012, z0 + high + 0.012), 0.0075, wood, sides=6))
    b = box('board', (wide, 0.010, high), face, 0.003, 1)
    b.location.z = z0
    roof = box('roof', (wide + 0.026, 0.034, 0.009), paint('roof', '#2560a8', 0.05), 0.002, 1)
    roof.location.z = z0 + high + 0.006
    parts += [b, roof]
    y = -0.0052
    for i, (name, hue, had, plan) in enumerate((('ALA-TOO', '#e2382a', 0.62, 0.86), ('DOSTUK', '#f09a16', 0.36, 0.44), ('MANAS', '#23a45c', 1.0, 1.0))):
        z = z0 + high - 0.036 - 0.054 * i
        t = text('row', name, 0.0205, ink, FONT, align='LEFT')
        t.location = (-0.136, y - 0.0005, z)
        left, long = -0.136, 0.158
        parts += [t, slabs('bar', [(left + long / 2, y, z - 0.0205, long, 0.0085, 0.0008)], paint('bar', '#d8d9d6', 0.0, night=0.2)),
                  slabs('had', [(left + long * had / 2, y - 0.0004, z - 0.0205, long * had, 0.0085, 0.0008)], paint(f'had{hue}', hue, 0.0, glow=0.12, night=0.9))]
        if plan < 1:
            parts.append(slabs('plan', [(left + long * plan, y - 0.0008, z - 0.0205, 0.0042, 0.019, 0.0008)], ink))
    # only looks like a code: nothing can be read out of it
    rng, n, cell = np.random.default_rng(8), 13, 0.0068
    on = rng.random((n, n)) < 0.48
    for a, b_ in ((0, 0), (0, n - 5), (n - 5, 0)):
        on[a:a + 5, b_:b_ + 5] = True
        on[a + 1:a + 4, b_ + 1:b_ + 4] = False
        on[a + 2, b_ + 2] = True
    items = [(0.045 + cell * (j + 0.5), y, z0 + 0.108 - cell * (i + 0.5) + 0.012, cell * 1.02, cell * 1.02, 0.0008) for i in range(n) for j in range(n) if on[i, j]]
    parts.append(slabs('code', items, ink))
    q = text('open', 'PASSPORT', 0.0165, paint('blue ink', '#1c4f93', 0.0), FONT)
    q.location = (0.089, y - 0.0005, z0 + high - 0.022)
    parts.append(q)
    parts.append(slabs('house', [(0.089, y, z0 + high - 0.044, 0.086, 0.0030, 0.0008)], paint('blue ink', '#1c4f93', 0.0)))
    w.set(parts, at, turn, late=0.46, fine=1.6)


def cabin(w):
    """The site office, with its lamp on, and what stands about on every site."""
    at, turn = (0.560, -0.470, FLOOR), math.radians(-20)
    k = paint('container', '#e8562c', 0.06, 20)
    rib, dark, glass = paint('container rib', '#c9431f', 0.05), paint('dark', '#2c3138', 0.05), paint('office light', '#bfe0ea', 0.0, glow=0.10, night=6.0)
    glass.node_tree.nodes['glow'].inputs[0].default_value = (*lin('#ffd08a')[:3], 1)
    parts = [box('cabin', (0.200, 0.095, 0.092), k, 0.003, 1), box('roof', (0.208, 0.103, 0.007), paint('office roof', '#e6dcc6', 0.08), 0.002, 1)]
    parts[0].location.z, parts[1].location.z = 0.010, 0.102
    for x in (-0.085, 0.085):
        b = box('skid', (0.020, 0.090, 0.012), dark, 0)
        b.location.x = x
        parts.append(b)
    parts.append(slabs('ribs', [(-0.094 + 0.0135 * i, -0.0475, 0.056, 0.0050, 0.078, 0.0030) for i in range(15) if not 1 < i < 7 and not 8 < i < 13], rib))
    parts.append(slabs('window', [(-0.042, -0.0475, 0.066, 0.056, 0.036, 0.0024)], glass))
    parts.append(slabs('bars', [(-0.042, -0.0500, 0.066, 0.0030, 0.036, 0.0008), (-0.042, -0.0500, 0.0835, 0.062, 0.0040, 0.0008), (-0.042, -0.0500, 0.0480, 0.062, 0.0040, 0.0008)], paint('card', '#ffffff', 0.0)))
    parts.append(slabs('door', [(0.052, -0.0475, 0.050, 0.036, 0.072, 0.0024)], paint('card', '#ffffff', 0.0)))
    s = box('step', (0.046, 0.024, 0.008), dark, 0.001, 1)
    s.location = (0.052, -0.062, 0)
    a = limb('mast', (-0.080, 0.030, 0.105), (-0.080, 0.030, 0.180), 0.0022, dark, sides=5)
    parts += [s, a]
    for z in (0.150, 0.163, 0.176):
        parts.append(limb('aerial', (-0.080 - (0.19 - z) * 0.5, 0.030, z), (-0.080 + (0.19 - z) * 0.5, 0.030, z), 0.0015, dark, sides=4))
    w.set(parts, at, turn, late=0.62, fine=1.2)
    w.lamp((0.535, -0.550, FLOOR + 0.07), '#ffcf8a', 0.05, 0, 0.03)
    # pipes, bricks, cones
    pipe, inner = paint('pipe', '#4aa3c7', 0.05), paint('pipe in', '#1b2a35', 0.0)
    spot, ang = (0.250, -0.500, FLOOR), math.radians(12)
    ps = []
    for i, (y, z) in enumerate(((-0.030, 0.0), (0.0, 0.0), (0.030, 0.0), (-0.015, 0.026), (0.015, 0.026), (0.0, 0.052))):
        c = cyl('pipe', 0.0150, 0.150, pipe, 12)
        c.rotation_euler, c.location = (0, math.pi / 2, 0), (-0.075 + 0.006 * (i % 3), y, z + 0.015)
        d = cyl('hole', 0.0115, 0.0012, inner, 12)
        d.rotation_euler, d.location = (0, math.pi / 2, 0), (-0.0762 + 0.006 * (i % 3), y, z + 0.015)
        ps += [c, d]
    w.set(ps, spot, ang, late=0.58)
    cone, ring = paint('cone', '#ff6a1f', 0.03), paint('card', '#ffffff', 0.0)
    for i, (x, y) in enumerate(((0.115, -0.375), (0.170, -0.385), (0.225, -0.390), (0.375, -0.420))):
        w.set([box('foot', (0.024, 0.024, 0.003), cone, 0), lathe('cone', [(0.0095, 0.002), (0.0022, 0.034), (0, 0.034)], cone, 10, 60), lathe('ring', [(0.0078, 0.0125), (0.0057, 0.0215)], ring, 10, 60)], (x, y, FLOOR), i * 0.4, late=0.60 + 0.02 * i)
    # under the storeys that wait
    beam = paint('beam', '#b98a55', 0.2, 60)
    for x in (-0.080, 0.0, 0.080):
        b = box('beam', (0.014, 0.21, 0.012), beam, 0)
        w.set([b], (STACK[0] + x, STACK[1], FLOOR), 0, late=0.55)


def fence(w):
    """Round the site, with a gate to the street."""
    blue, post = paint('fence', '#2c76bd', 0.05), paint('fence post', '#f4efe2', 0.03)
    line = [(-0.232, -0.150), (-0.232, 0.318), (0.150, 0.318)]
    front = [((-0.232, -0.150), (-0.045, -0.150))]
    runs = [(line[0], line[1]), (line[1], line[2])] + front
    for a, b in runs:
        a, b = Vector((*a, 0)), Vector((*b, 0))
        n = max(1, round((b - a).length / 0.062))
        turn = math.atan2((b - a).y, (b - a).x)
        for i in range(n):
            m = a.lerp(b, (i + 0.5) / n)
            p = box('panel', ((b - a).length / n - 0.004, 0.004, 0.034), blue if i % 2 else post, 0)
            p.location.z = 0.004
            w.set([p], (m.x, m.y, FLOOR), turn, late=0.36)
    # a pole with a camera that counts who is at work
    dark, lens = paint('dark', '#2c3138', 0.05), paint('camera', '#f4efe2', 0.02)
    parts = [limb('pole', (0, 0, 0), (0, 0, 0.215), 0.0050, dark, 0.0038, 6), limb('arm', (0, 0, 0.205), (0.024, -0.006, 0.205), 0.0030, dark, sides=5)]
    c = box('camera', (0.050, 0.022, 0.020), lens, 0.004, 1)
    c.rotation_euler, c.location = (0, 0.28, -0.10), (0.046, -0.010, 0.186)
    e = cyl('lens', 0.0072, 0.006, dark, 10)
    e.rotation_euler, e.location = (0, math.pi / 2 + 0.28, -0.10), (0.069, -0.0125, 0.188)
    q = ball('on', 0.0030, paint('red lamp', '#ff3a24', 0.0, glow=0.9, night=12.0), 6, 5)
    q.location = (0.050, -0.022, 0.203)
    w.set([*parts, c, e, q], (-0.225, -0.160, FLOOR), 0.35, late=0.42, fine=1.3)


def street_lamps(w):
    dark, glow = paint('dark', '#2c3138', 0.05), paint('street light', '#fff0c8', 0.0, glow=0.6, night=14.0)
    for i, (x, y, s) in enumerate(((-0.74, -0.075, 1), (-0.36, -0.160, 1), (-0.19, -0.355, -1))):
        pts = [(0, 0, 0), (0, 0, 0.115), (0, -0.010 * s, 0.140), (0, -0.034 * s, 0.150)]
        g = ball('lamp', 0.0105, glow, 10, 7, 0.7)
        g.location = (0, -0.040 * s, 0.144)
        w.set([tube('post', spline(pts, 3), 0.0036, dark, 6), g], (x, y, FLOOR), 0, late=0.34 + 0.03 * i)
        w.lamp((x, y - 0.040 * s, FLOOR + 0.130), '#ffd59a', 0.10, 0, 0.02)


def mixer(w):
    """The lorry that brings the concrete, its drum turning."""
    k = 0.150
    orange, white, dark, glass = paint('lorry', '#f0721f', 0.05), paint('drum', '#fbf5e6', 0.03), paint('dark', '#2c3138', 0.05), paint('lorry glass', '#7fb9d6', 0.0, glow=0.08, night=0.3)
    parts = [box('frame', (0.105 * k * 2, 0.92 * k, 0.05 * k), dark, 0.004, 1)]
    parts[0].location = (0, 0.04 * k, 0.115 * k)
    cab = loft('cab', [(-0.50 * k, 0.29 * k, 0.15 * k, 0.03 * k, 0, 0.23 * k), (-0.47 * k, 0.31 * k, 0.21 * k, 0.03 * k, 0, 0.26 * k), (-0.42 * k, 0.31 * k, 0.34 * k, 0.03 * k, 0, 0.325 * k), (-0.22 * k, 0.31 * k, 0.36 * k, 0.03 * k, 0, 0.335 * k)], orange, 2)
    front = slabs('screen', [(0, 0, 0, 0.25 * k, 0.15 * k, 0.001)], glass)
    front.rotation_euler, front.location = (-0.36, 0, 0), (0, -0.446 * k, 0.405 * k)
    parts += [cab, front]
    for s in (-1, 1):
        q = slabs('side', [(0, 0, 0, 0.13 * k, 0.12 * k, 0.001)], glass)
        q.rotation_euler, q.location = (0, 0, s * math.pi / 2), (s * 0.1565 * k, -0.33 * k, 0.40 * k)
        parts.append(q)
        for y in (-0.36, 0.16, 0.36):
            t = cyl('wheel', 0.088 * k, 0.07 * k, dark, 12, 0.008 * k)
            t.rotation_euler, t.location = (0, s * math.pi / 2, 0), (s * 0.095 * k, y * k, 0.088 * k)
            h = cyl('hub', 0.038 * k, 0.074 * k, white, 8)
            h.rotation_euler, h.location = (0, s * math.pi / 2, 0), (s * 0.095 * k, y * k, 0.088 * k)
            parts += [t, h]
        g = ball('headlight', 0.022 * k, paint('headlight', '#fff3cf', 0.0, glow=0.5, night=8.0), 8, 6)
        g.location = (s * 0.105 * k, -0.495 * k, 0.185 * k)
        parts.append(g)
    drum = [lathe('drum', [(0, -0.30 * k), (0.085 * k, -0.30 * k), (0.175 * k, -0.17 * k), (0.185 * k, -0.02 * k), (0.115 * k, 0.24 * k), (0.095 * k, 0.29 * k), (0.075 * k, 0.29 * k)], white, 16, 40)]
    for i in range(3):
        pts = []
        for t in np.linspace(0, 1, 14):
            z = -0.27 + 0.54 * t
            r = np.interp(z, [-0.30, -0.17, -0.02, 0.24, 0.29], [0.085, 0.175, 0.185, 0.115, 0.095]) + 0.004
            a = TAU * i / 3 + 3.2 * t
            pts.append((math.cos(a) * r * k, math.sin(a) * r * k, z * k))
        drum.append(tube('stripe', pts, 0.016 * k, orange, 4))
    for ob in drum:
        ob.rotation_euler, ob.location = (-math.pi / 2 + 0.30, 0, 0), (0, 0.145 * k, 0.375 * k)
    parts += drum
    chute = tube('chute', [(0, 0.44 * k, 0.40 * k), (0, 0.54 * k, 0.30 * k), (0, 0.58 * k, 0.20 * k)], 0.030 * k, dark, 6)
    parts.append(chute)
    line = [Vector(v) for v in spline([(a, b, 0) for a, b in STREET], 12)]
    # it keeps to its own side of the street
    keep = []
    for a, b in zip(line, line[1:]):
        d = (b - a).normalized()
        keep.append(a + Vector((d.y, -d.x, 0)) * 0.029)
    n = round(GATE * (len(keep) - 1))
    d = (keep[n + 1] - keep[n - 1]).normalized()
    turn = math.atan2(d.x, -d.y)
    at = (keep[n].x, keep[n].y, FLOOR)
    w.set(parts, at, turn, move='lorry', late=0.66, fine=1.3)
    w.pivot('lorry', at, turn)
    w.route = [(p.x, p.y, FLOOR) for p in keep]


def build():
    x, y, r, h, c = ground()
    w = World()
    w.add(land('land', x, y, h, c, painted('land', 0, 90, 0.03), r < EDGE), late=0, foot=(0, 0, 0))
    white = paint('white line', '#f4faff', 0.0, glow=0.42, night=0.95)
    peaks(w, white)
    houses(w, white)
    crane(w, white)
    passport(w, white)
    cabin(w)
    fence(w)
    street_lamps(w)
    mixer(w)
    leaf = [paint(f'leaf{i}', c_, 0.22, 34) for i, c_ in enumerate(('#5f9a3f', '#79ae48', '#4d8a3e'))]
    for i, (px, py, k) in enumerate(((-0.755, 0.06, 0.056), (-0.735, 0.20, 0.050), (-0.665, 0.300, 0.054), (-0.400, 0.075, 0.052), (-0.385, 0.215, 0.056), (-0.330, 0.330, 0.050), (-0.335, -0.060, 0.050), (-0.425, -0.045, 0.044), (-0.690, -0.035, 0.046), (-0.300, -0.375, 0.050), (-0.640, -0.330, 0.048), (-0.705, -0.265, 0.042), (-0.255, 0.440, 0.046), (-0.03, 0.440, 0.048), (0.11, 0.420, 0.044))):
        tree(w, (px, py, FLOOR), k, 0.24 + 0.02 * i, leaf[i % 3])
    person(w, (0.015, -0.440, FLOOR), math.radians(168), '#f47a1f', '#3a4a63', '#ffcf2e', late=0.62)
    person(w, (-0.075, -0.455, FLOOR), math.radians(35), '#24476f', '#2b3340', '#ffffff', late=0.64, does='drawings')
    w.mark('crew', (0.015, -0.440, FLOOR))
    name = text('title', 'KYRGYZREOS', 0.088, white, FONT, spacing=1.06)
    name.rotation_euler = (-math.pi / 2, 0, 0)
    w.add(name, (0.0, -0.655, FLOOR), foot=(0, -0.655, FLOOR), late=0.30)
    w.moon = 1.5
    return w
