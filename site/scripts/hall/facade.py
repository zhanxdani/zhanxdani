"""
What carries the roof and what stands on it: the outer walls, the pylon with the atom on top, the sign, and
the pavement in front. All places are the web scene's; every part is built facing -Y (see kit.py).
"""
import math
import random
import bmesh
from mathutils import Euler, Matrix, Vector
from kit import TAU, Charts, Line, Prop, ball, box, cyl, fillet, lathe, new_object, plate, rrect, spline, strips, studs, sweep, torus, tube
from roof import HALF, MID, TILT, top_y
from shell import PORT, PORTS, SILL, WIN

WALL = 4.32                     # the outer faces of the side walls
ZB, ZF = -2.82, 2.8             # the back wall's outer face, the open front
BAND = 1.08                     # where the flutes end and the plain enamel begins


def under(z):
    """The underside of the roof slab over a place of the web scene."""
    return MID[1] - HALF / math.cos(TILT) - (z - MID[2]) * math.tan(TILT)


def fold(name, a, b, lo, hi, pitch, deep, mat, n=4):
    """Fluted steel: a sheet pressed into round ribs, standing between two points of the ground (its front on the right hand)."""
    a, b = Vector((*a, 0)), Vector((*b, 0))
    step = (b - a).normalized()
    out = Vector((step.y, -step.x, 0))
    k = max(1, round((b - a).length / pitch))
    w = (b - a).length / k
    pts = []
    for i in range(k):
        for j in range(n):
            t = j / n
            pts.append((w * (i + t), deep * math.sin(math.pi * t) ** 0.7))
    pts.append((w * k, 0))
    bm = bmesh.new()
    rows = [[bm.verts.new(a + step * s + out * o + Vector((0, 0, h))) for s, o in pts] for h in (lo, hi)]
    ch = Charts(bm)
    o = ch.page()
    for i in range(len(pts) - 1):
        f = bm.faces.new((rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]))
        ch.lay(f, {v: o + Vector(((v.co - a).dot(step), v.co.z)) for v in f.verts})
    ob = new_object(name, bm, mat, 50)
    if sum(p.normal.dot(out) for p in ob.data.polygons) < 0:
        ob.data.flip_normals()
    return ob


def ashlar(P, M, rnd, x0, x1, z1, at, turn, thick=0.05):
    """Rough stones in mortar, on a wall that faces -Y before it is turned. `at` is the wall's place."""
    c, s = math.cos(turn), math.sin(turn)
    z = 0.0
    while z < z1 - 0.02:
        h = min(rnd.uniform(0.11, 0.2), z1 - z)
        if z1 - z - h < 0.08:
            h = z1 - z
        x = x0
        while x < x1 - 0.01:
            w = min(rnd.uniform(0.15, 0.4), x1 - x)
            if x1 - x - w < 0.09:
                w = x1 - x
            d = thick + rnd.uniform(-0.012, 0.022)
            m = M[rnd.choice(('stone1', 'stone2', 'stone2', 'stone3', 'stone4'))]
            ob = box('stone', (w - 0.012, d, h - 0.012), m, 0.013, 1)
            for v in ob.data.vertices:
                v.co += Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * 0.004
            u, o = x + w / 2, d / 2
            P.add(ob, (at[0] + u * c + o * s, at[1] + u * s - o * c, z + 0.006), (0, 0, turn), fine=0.8)
            x += w
        z += h


# ---- the pylon
PX, PZ = -4.5, 3.82             # its middle and its front
DEEP = 0.92
FOOT, TOP = 1.12, 7.3
LEAN = 0.27                     # how far its outer edge has moved out at the top


def left_edge(z):
    return -0.36 - LEAN * z / TOP


RIGHT = 0.36


def pylon(M):
    P = Prop('pylon', (PX, 0, PZ), layer='front')
    rnd = random.Random(8)
    # a foot of field stone
    core = plate('mortar', [(left_edge(0) + 0.03, 0), (RIGHT - 0.03, 0), (RIGHT - 0.03, FOOT), (left_edge(FOOT) + 0.03, FOOT)], DEEP - 0.06, M['mortar'], 0)
    P.add(core, (0, 0.03, 0), fine=0.5)
    ashlar(P, M, rnd, left_edge(0.4) - 0.02, RIGHT + 0.02, FOOT, (0, 0.035, 0), 0)
    ashlar(P, M, rnd, 0.02, DEEP - 0.02, FOOT, (RIGHT - 0.03, 0, 0), math.pi / 2)
    ashlar(P, M, rnd, -DEEP + 0.02, -0.02, FOOT, (left_edge(0.4) + 0.03, 0, 0), -math.pi / 2)
    ashlar(P, M, rnd, -RIGHT - 0.02, -left_edge(0.4) + 0.02, FOOT, (0, DEEP - 0.035, 0), math.pi)
    P.add(plate('capstone', [(left_edge(FOOT) - 0.06, -0.06), (RIGHT + 0.06, -0.06), (RIGHT + 0.06, DEEP + 0.06), (left_edge(FOOT) - 0.06, DEEP + 0.06)], 0.07, M['concrete'], 0.016, seg=1), (0, 0, FOOT + 0.07), (-math.pi / 2, 0, 0))

    # panels of enamel round a dark core, a hand's breadth of shadow between them
    core = plate('core', [(left_edge(FOOT) + 0.02, FOOT), (RIGHT - 0.02, FOOT), (RIGHT - 0.02, 7.03), (left_edge(7.03) + 0.02, 7.03)], DEEP - 0.04, M['ink'], 0)
    P.add(core, (0, 0.02, 0), fine=0.3)
    levels = [FOOT + 0.075, 1.85, 2.62, 3.39, 4.42, 7.02]
    spots = []
    for a, b in zip(levels, levels[1:]):
        g = 0.004
        quad = [(left_edge(a) , a + g), (RIGHT, a + g), (RIGHT, b - g), (left_edge(b), b - g)]
        P.add(plate('panel', quad, DEEP, M['mustard'], 0.01, seg=1), fine=1.0)
        n = 2 if b - a < 1.2 else 6
        for k in range(n + 1):
            z = a + 0.05 + (b - a - 0.1) * k / n
            for x in (left_edge(z) + 0.045, RIGHT - 0.045):
                spots.append(((x, 0, z), (0, -1, 0)))
                spots.append(((x, DEEP, z), (0, 1, 0)))
            for y in (0.05, DEEP - 0.05):
                spots.append(((RIGHT, y, z), (1, 0, 0)))
                spots.append(((left_edge(z), y, z), (-1, 0, 0)))
    P.add(studs('rivet', spots, 0.011, M['mustard'], 5))
    # a chrome crown, cut on the slant
    a, b = 7.02, TOP
    P.add(plate('crown', [(left_edge(a) - 0.03, a), (RIGHT + 0.03, a), (RIGHT + 0.03, a + 0.09), (left_edge(b) - 0.03, b + 0.06)], DEEP + 0.06, M['chrome'], 0.012, seg=2), (0, -0.03, 0))
    for z in (2.235,):
        P.add(plate('belt', [(left_edge(z) - 0.014, z - 0.02), (RIGHT + 0.014, z - 0.02), (RIGHT + 0.014, z + 0.02), (left_edge(z) - 0.014, z + 0.02)], DEEP + 0.028, M['chrome'], 0.008, seg=1), (0, -0.014, 0), fine=0.7)
    # beads of chrome down its two front corners, above the roof and below
    for z0, z1 in ((FOOT + 0.08, 3.72), (4.36, 7.02)):
        for f in (left_edge, lambda z: RIGHT):
            P.add(tube('bead', [(f(z), 0.0, z) for z in (z0, z1)], 0.017, M['chrome'], 8), fine=0.7)

    # arrows of neon that run down to the door, in a dark field
    z0, z1 = 4.66, 6.86
    field = [(left_edge(z0) + 0.13, z0), (RIGHT - 0.13, z0), (RIGHT - 0.13, z1), (left_edge(z1) + 0.13, z1)]
    P.add(plate('field', field, 0.03, M['deepteal'], 0.006, seg=1), (0, -0.018, 0))
    P.add(tube('rim', [(x, -0.02, z) for x, z in field], 0.012, M['chrome'], 6, closed=True), fine=0.7)
    for i in range(5):
        z = z1 - 0.3 - i * 0.4
        cx = (left_edge(z) + 0.13 + RIGHT - 0.13) / 2
        w, d, t = 0.2 + 0.012 * (4 - i), 0.17, 0.13
        v = [(cx - w, z + d), (cx, z), (cx + w, z + d), (cx + w, z + d - t), (cx, z - t), (cx - w, z + d - t)]
        P.add(plate('arrow', v, 0.016, M['red'], 0.004, seg=1), (0, -0.034, 0))
        for k, (dz, col) in enumerate(((-0.032, 'neongold'), (-0.092, 'neongold'))):
            pts = fillet([(cx - w + 0.025, z + d + dz - 0.012), (cx, z + dz), (cx + w - 0.025, z + d + dz - 0.012)], 0.03, 3)
            P.add(tube('neon', [(x, -0.052, q) for x, q in pts], 0.0085, M[col], 6), layer='live_arrow', fine=0.4)['i'] = i
    atom(P, M)
    return P


ATOM = (left_edge(TOP) / 2 + RIGHT / 2 - 0.02, DEEP / 2, TOP + 0.66)      # in the pylon's own frame
ORBIT = 0.8


def ring_points(k, r=ORBIT, n=40):
    """One orbit of the atom as the web scene tips it, facing the street."""
    a = k * math.pi / 3
    # an ellipse seen from the front, each turned a third of the way round
    out = []
    for i in range(n):
        t = TAU * i / n
        q = Vector((math.cos(t) * r, math.sin(t) * r * 0.93, math.sin(t) * r * 0.36))
        out.append(Matrix.Rotation(a, 3, 'Y') @ q)
    return out


def atom(P, M):
    """The house's sign: a nucleus and three rings on a stem. The electrons are the site's own."""
    x, y, z = ATOM
    P.add(lathe('foot', [(0.17, 0), (0.17, 0.02), (0.12, 0.05), (0.06, 0.08), (0.045, 0.14)], M['chrome'], 24), (x, y, 7.17), fine=0.7)
    P.add(cyl('stem', 0.032, z - 7.2 - 0.16, M['chrome'], 14), (x, y, 7.2), fine=0.7)
    P.add(ball('nucleus', 0.21, M['opal'], 24, 14), (x, y, z), layer='live_nucleus', fine=0.6)
    P.place('atom', ATOM)
    for a in (0, 1):
        P.add(torus('girdle', 0.213, 0.012, M['chrome'], 28, 6), (x, y, z), (math.pi / 2 * a, 0, 0.4), fine=0.6)
    for k in range(3):
        ob = tube('orbit', ring_points(k), 0.017, M['neongold'], 7, closed=True)
        P.add(ob, (x, y, z), layer='live_orbit', fine=0.5)['i'] = k
    # what holds the rings: three thin struts from the stem
    for a in (0.3, 2.4, 4.5):
        c, s = math.cos(a), math.sin(a)
        P.add(tube('strut', [(x, y, z - 0.46), (x + c * 0.3, y + s * 0.3, z - 0.36), (x + c * 0.6, y + s * 0.5, z - 0.3)], 0.007, M['chrome'], 5), fine=0.3)


# ---- the sign
SX, SY, SZ = 0.3, 5.74, 3.62    # the middle of the board, and its front
HALF_W = 4.35
FOOTING, RISE = -1.18, (1.06, 1.36)     # its lower edge, and its upper one at the left end and the right


def board(inset=0.0, n=7):
    """The outline of the sign: square where it meets the pylon, round at the other end, its top climbing."""
    i = inset
    slope = (RISE[1] - RISE[0]) / (2 * HALF_W)
    tl, tr = RISE[0] + slope * i - i, RISE[1] - slope * i - i
    loop = fillet([(0, FOOTING + i), (HALF_W - i, FOOTING + i), (HALF_W - i, tr), (-HALF_W + i, tl), (-HALF_W + i, FOOTING + i), (0, FOOTING + i)], [0.5 - i, 0.5 - i, 0.1, 0.1], n)
    return loop[:-1]


READER = (-0.1, -1.2, 5.7, 0.36)        # the lit strip with the tagline: its middle, its width and height


def bulbs(gap=0.29):
    """Where the bulbs of the border sit: all round, but not behind the reader."""
    ring = [Vector((x, z, 0)) for x, z in board(0.1, 12)]
    ring.append(ring[0])
    run = [0.0]
    for a, b in zip(ring, ring[1:]):
        run.append(run[-1] + (b - a).length)
    n = round(run[-1] / gap)
    out = []
    for k in range(n):
        s = run[-1] * k / n
        i = next(j for j in range(len(run) - 1) if run[j + 1] >= s)
        q = ring[i].lerp(ring[i + 1], (s - run[i]) / (run[i + 1] - run[i]))
        if q.y < FOOTING + 0.2 and abs(q.x - READER[0]) < READER[2] / 2 + 0.06:
            continue
        out.append((q.x, q.y))
    return out


def sign(M):
    P = Prop('sign', (SX, SY, SZ), layer='front')
    ring = board()
    # the case, the raised border with the bulbs, a chrome bead, and the sunk teal field
    P.add(plate('case', ring, 0.26, M['red'], 0.02, seg=2), (0, 0.02, 0))
    P.add(plate('border', board(0.012), 0.05, M['red'], 0.012, [board(0.2)[::-1]], seg=1), (0, -0.03, 0))
    P.add(plate('field', board(0.19), 0.012, M['teal'], 0), (0, 0.012, 0))
    line = Line([*board(0.2, 9), board(0.2, 9)[0]], 9)
    bead = sweep('bead', line, [(0.012, 0.0), (0.012, 0.03), (-0.002, 0.044), (-0.018, 0.034), (-0.022, 0.0)], M['chrome'])
    P.add(bead, (0, 0.012, 0), (math.pi / 2, 0, 0))
    outer = Line([*board(0.0, 9), board(0.0, 9)[0]], 9)
    P.add(sweep('edge', outer, [(-0.03, 0.0), (0.014, 0.0), (0.024, -0.02), (0.014, -0.05), (-0.002, -0.056)], M['brass']), (0, -0.034, 0), (math.pi / 2, 0, 0))
    cup = lambda: lathe('cup', [(0.05, 0.0), (0.05, 0.012), (0.04, 0.018), (0.03, 0.006)], M['brass'], 12)
    for x, z in bulbs():
        P.add(cup(), (x, -0.03, z), (math.pi / 2, 0, 0), fine=0.4)
    # seams of the field's sheets, with their screws
    for x in (-1.45, 1.45):
        P.add(plate('seam', [(x - 0.02, FOOTING + 0.2), (x + 0.02, FOOTING + 0.2), (x + 0.02, 0.94 + 0.034 * x), (x - 0.02, 0.94 + 0.034 * x)], 0.006, M['deepteal'], 0), (0, 0.007, 0), fine=0.6)

    n = len(P.parts)
    slice_of_pizza(P, M, (-3.3, -0.02, -0.06))
    grow(P.parts[n:], P.frame @ Vector((-3.3, -0.02, -0.06)), 1.2)
    star(P, M, (3.44, -0.02, 0.4), 0.58, 'neonmint', 0)
    star(P, M, (3.0, -0.02, -0.56), 0.25, 'neongold', 1)

    # the reader: a lit strip hooked over the lower border
    x, z, w, h = READER
    P.add(plate('reader', rrect(w, h, 0.09, 4), 0.13, M['ink'], 0.012, seg=1), (x, -0.13, z))
    P.add(plate('frame', rrect(w + 0.03, h + 0.03, 0.1, 5), 0.035, M['chrome'], 0.01, [rrect(w - 0.05, h - 0.05, 0.066, 5)[::-1]], seg=1), (x, -0.15, z))
    P.add(plate('opal', rrect(w - 0.04, h - 0.04, 0.07, 4), 0.004, M['opal'], 0), (x, -0.134, z), layer='live_reader', fine=0.8)
    P.place('reader', (x, -0.1355, z), w=w - 0.16, h=h - 0.08)
    # the letters stand on the field, between the slice and the stars; the bulbs in the border are the site's too
    P.place('sign', (0.08, 0.012, 0), w=5.5, h=1.9)
    P.place('bulbs', (0, -0.06, 0), spots=[c for q in bulbs() for c in q])
    # a neon line under the field, that throws its colour up on the letters
    glass = P.add(tube('neon', [(-3.98, -0.035, FOOTING + 0.27), (3.72, -0.035, FOOTING + 0.27)], 0.011, M['neonred'], 6), layer='live_line', fine=0.4)
    glass['i'] = 0
    back(P, M)
    return P


def slice_of_pizza(P, M, at):
    """A slice in neon over its own painted shape: crust, cheese that drips, three rounds of pepperoni, and steam."""
    x, y, z = at
    put = lambda ob, d=(0, 0, 0), layer=None, fine=0.7: P.add(ob, (x + d[0], y + d[1], z + d[2]), layer=layer, fine=fine)
    tip = (0.0, -0.62)
    crust = [(-0.5 + i / 12, 0.36 + 0.075 * math.cos(math.pi * (i / 12 - 0.5)) * 1.6) for i in range(13)]
    body = [tip, (0.1, -0.44), (0.44, 0.33), *[(a * 0.88, b - 0.05) for a, b in crust[::-1]], (-0.44, 0.33), (-0.1, -0.44)]
    put(plate('cheese', body, 0.02, M['mustard'], 0.006, seg=1), (0, 0.0, 0))
    rim = [(a * 1.0, b - 0.055) for a, b in crust] + [(a * 1.04, b + 0.07) for a, b in crust[::-1]]
    put(plate('crust', rim, 0.035, M['stone2'], 0.014, seg=2), (0, -0.016, 0))
    for px, pz, pr in ((-0.16, 0.19, 0.1), (0.17, 0.12, 0.095), (0.0, -0.14, 0.085)):
        put(cyl('pepperoni', pr, 0.02, M['red'], 20, 0.006), (px, 0, pz), fine=0.6)
        P.parts[-1].matrix_world = P.frame @ Matrix.LocRotScale(Vector((x + px, y, z + pz)), Euler((math.pi / 2, 0, 0)), Vector((1, 1, 1)))
        ring = [(px + math.cos(TAU * i / 16) * pr * 0.72, -0.036, pz + math.sin(TAU * i / 16) * pr * 0.72) for i in range(15)]
        put(tube('neon', ring, 0.0085, M['neonred'], 6), layer='live_slice', fine=0.4)['i'] = 1
    # the cheese runs over the edge in two drops
    edge = [(-0.4, 0.27), (-0.31, 0.07), (-0.27, -0.03), (-0.262, -0.16), (-0.225, -0.17), (-0.205, -0.08), (-0.12, -0.32), (-0.02, -0.55), (0.02, -0.55), (0.1, -0.36), (0.13, -0.42), (0.17, -0.42), (0.18, -0.2), (0.3, 0.06), (0.4, 0.27)]
    put(tube('neon', spline([(a, -0.036, b) for a, b in edge], 4), 0.0095, M['neongold'], 6), layer='live_slice', fine=0.4)['i'] = 0
    put(tube('neon', [(a, -0.066, b + 0.008) for a, b in crust], 0.0105, M['neongold'], 6), layer='live_slice', fine=0.4)['i'] = 0
    for k, dx in enumerate((-0.2, 0.0, 0.2)):
        wave = [(dx + 0.032 * math.sin(i * 1.1 + k), -0.03, 0.56 + i * 0.034) for i in range(8)]
        put(tube('neon', wave, 0.0075, M['neonmint'], 6), layer='live_steam', fine=0.4)['i'] = k


def grow(parts, about, k):
    """Makes parts bigger about a point, in their own meshes."""
    T = Matrix.Translation(about) @ Matrix.Scale(k, 4) @ Matrix.Translation(-about)
    for ob in parts:
        ob.data.transform(ob.matrix_world.inverted() @ T @ ob.matrix_world)


def star(P, M, at, r, col, i):
    """A starburst: long and short rays round a ball, as on every sign of the time."""
    x, y, z = at
    pts = []
    for k in range(16):
        a = TAU * k / 16
        q = r if k % 4 == 0 else r * 0.6 if k % 2 == 0 else r * 0.12
        pts.append((math.sin(a) * q, math.cos(a) * q))
    P.add(plate('star', pts, 0.014, M['cream'], 0.003, seg=1), (x, y, z), fine=0.7)
    for k in range(4):
        a = TAU * k / 8
        q = r * (0.9 if k % 2 == 0 else 0.52)
        c, s = math.sin(a), math.cos(a)
        for t in (-1, 1):
            P.add(tube('neon', [(x + c * t * r * 0.12, y - 0.02, z + s * t * r * 0.12), (x + c * t * q, y - 0.018, z + s * t * q)], 0.0075, M[col], 6), layer='live_star', fine=0.4)['i'] = i
    P.add(ball('hub', r * 0.13, M['chrome'], 14, 8), (x, y - 0.012, z), fine=0.5)


def back(P, M):
    """The steel that holds it up: legs through the roof, a rail along the back, braces to the slab behind."""
    for x in (-3.3, -1.1, 1.1, 3.3):
        foot = top_y(SZ - 0.2) - SY
        P.add(box('leg', (0.09, 0.09, 1.9), M['iron'], 0.008, 1), (x, 0.33, foot - 0.02), fine=0.6)
        P.add(box('shoe', (0.24, 0.24, 0.03), M['iron'], 0.006, 1), (x, 0.33, foot - 0.012), (TILT, 0, 0), fine=0.4)
        far = 1.75
        P.add(tube('brace', [(x, 0.36, 0.62), (x, far, top_y(SZ - far) - SY)], 0.024, M['iron'], 6), fine=0.4)
        P.add(box('shoe', (0.16, 0.16, 0.03), M['iron'], 0.006, 1), (x, far, top_y(SZ - far) - SY - 0.012), (TILT, 0, 0), fine=0.3)
    for z in (-0.72, 0.62):
        P.add(box('rail', (7.9, 0.05, 0.09), M['iron'], 0.006, 1), (0.1, 0.305, z), fine=0.5)


# ---- the walls
def walls(M):
    P = Prop('walls', layer='front')
    B = lambda x, z: (x, -z)                 # the ground plan in Blender's axes
    sides = [((-WALL, ZB), (-WALL, ZF), -1), ((WALL, ZF), (WALL, ZB), 1)]
    for (x, z0), (_, z1), s in sides:
        a, b = B(x, z0), B(x, z1)
        P.add(fold('flutes', a, b, 0.13, BAND, 0.075, 0.014, M['mint']))
    P.add(fold('flutes', B(WALL, ZB), B(-WALL, ZB), 0.13, BAND, 0.075, 0.014, M['mint']), fine=0.6)
    # one line round three sides: a foot of concrete, and three speed lines of chrome over the flutes
    line = Line(fillet([B(WALL, ZF), B(WALL, ZB), B(-WALL, ZB), B(-WALL, ZF)], 0.03, 2)[::-1], 3)
    line = Line([(p.x, p.y) for p in line.p][::-1], 3)
    P.add(sweep('plinth', line, [(0.05, -0.03), (0.05, 0.1), (0.035, 0.125), (0.0, 0.135)], M['concrete']))
    P.add(sweep('ledge', line, [(0.0, BAND - 0.012), (0.02, BAND - 0.008), (0.022, BAND + 0.006), (0.004, BAND + 0.012), (0.004, BAND + 0.2)], M['red']))
    for k in range(3):
        z = BAND + 0.045 + k * 0.055
        P.add(sweep('speedline', line, [(0.004, z - 0.013), (0.018, z - 0.009), (0.022, z), (0.018, z + 0.009), (0.004, z + 0.013)], M['chrome']), fine=0.7)
    z0 = BAND + 0.19
    P.add(sweep('ledge', line, [(0.004, z0 - 0.004), (0.02, z0), (0.02, z0 + 0.016), (0.0, z0 + 0.022)], M['chrome']), fine=0.7)
    lo = z0 + 0.02
    # sheets of cream enamel above, cut to the slope of the roof
    for s in (-1, 1):
        joints = (ZB, -0.3, 1.5, ZF)
        for u, v in zip(joints, joints[1:]):
            g = 0.004
            # as one sees it from outside: along the street on the left, away from it on the right
            u1, v1 = (u + g, v - g) if s < 0 else (-v + g, -u - g)
            top = lambda q: under(q if s < 0 else -q) + 0.01
            quad = [(u1, lo), (v1, lo), (v1, top(v1)), (u1, top(u1))]
            holes = [[(c + math.cos(TAU * i / 32) * (PORT + 0.012), SILL + math.sin(TAU * i / 32) * (PORT + 0.012)) for i in range(32)][::-1] for c in PORTS if s < 0 and u < c < v]
            P.add(plate('sheet', quad, 0.02, M['cream'], 0.004, holes, seg=1), (s * (WALL + 0.004), 0, 0), (0, 0, s * math.pi / 2))
        for q in joints[1:-1]:
            u1 = q if s < 0 else -q
            P.add(plate('batten', [(u1 - 0.018, lo), (u1 + 0.018, lo), (u1 + 0.018, under(q)), (u1 - 0.018, under(q))], 0.012, M['chrome'], 0.004, seg=1), (s * (WALL + 0.014), 0, 0), (0, 0, s * math.pi / 2), fine=0.6)
        nose(P, M, s, lo)
    for c in PORTS:
        porthole(P, M, c)
    behind(P, M, lo)
    services(P, M)
    return P


def nose(P, M, s, lo):
    """The open end of a side wall: a round of fluted steel from the ground to the roof."""
    x = s * 4.21
    top = under(ZF) + 0.05
    n, r = 14, 0.13
    pts = []
    for i in range(n * 3 + 1):
        a = math.pi * i / (n * 3)
        q = r - (0.007 if i % 3 == 0 else 0)
        pts.append((x - math.cos(a) * q, -(ZF - 0.02) - math.sin(a) * q * 0.9))
    bm = bmesh.new()
    rows = [[bm.verts.new((px, py, h)) for px, py in pts] for h in (0.12, top)]
    ch = Charts(bm)
    o, d = ch.page(), [0.0]
    for a, b in zip(pts, pts[1:]):
        d.append(d[-1] + math.dist(a, b))
    for i in range(len(pts) - 1):
        f = bm.faces.new((rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]))
        ch.lay(f, {rows[0][i]: o + Vector((d[i], 0)), rows[0][i + 1]: o + Vector((d[i + 1], 0)), rows[1][i + 1]: o + Vector((d[i + 1], top - 0.12)), rows[1][i]: o + Vector((d[i], top - 0.12))})
    ob = new_object('nose', bm, M['steel'], 20)
    if sum(p.normal.y for p in ob.data.polygons) > 0:
        ob.data.flip_normals()
    P.add(ob)
    foot = [(x - math.cos(math.pi * i / 16) * (r + 0.03), -(ZF - 0.02) - math.sin(math.pi * i / 16) * (r + 0.02)) for i in range(17)]
    P.add(sweep('shoe', Line(foot, 9), [(0.0, -0.03), (0.0, 0.11), (-0.012, 0.125), (-0.04, 0.13)], M['concrete']), fine=0.7)
    P.add(sweep('collar', Line(foot, 9), [(-0.03, 0.128), (-0.014, 0.14), (-0.014, 0.17), (-0.03, 0.18)], M['chrome']), fine=0.6)
    P.add(sweep('collar', Line(foot, 9), [(-0.03, top - 0.13), (-0.012, top - 0.12), (-0.012, top - 0.075), (-0.03, top - 0.065)], M['chrome']), fine=0.6)


def porthole(P, M, z):
    """A ship's window in the wall: a chrome flange with its bolts, a rubber lip, and a little steel brow over it."""
    x = -WALL - 0.02
    turn = (math.pi / 2, 0, -math.pi / 2)
    r = PORT
    P.add(lathe('flange', [(r - 0.012, -0.14), (r - 0.012, 0.006), (r + 0.01, 0.03), (r + 0.03, 0.032), (r + 0.075, 0.02), (r + 0.09, 0.0)], M['chrome'], 44), (x, -z, SILL), turn)
    P.add(torus('gasket', r - 0.012, 0.011, M['rubber'], 36, 6), (x + 0.1, -z, SILL), turn, fine=0.4)
    P.add(studs('bolt', [((x - 0.022, -z + math.cos(TAU * (i + 0.5) / 10) * (r + 0.054), SILL + math.sin(TAU * (i + 0.5) / 10) * (r + 0.054)), (-1, 0, 0)) for i in range(10)], 0.011, M['steel'], 6))
    brow = [(x + 0.01, -z + math.cos(math.pi * i / 14) * (r + 0.1), SILL + math.sin(math.pi * i / 14) * (r + 0.1)) for i in range(15)]
    bm = bmesh.new()
    rows = [[bm.verts.new(Vector(q) + Vector((-o, 0, o * 0.0))) for q in brow] for o in (0.0, 0.13, 0.13)]
    for v, q in zip(rows[2], brow):
        v.co += Vector((0.004, (q[1] + z) * -0.04, (q[2] - SILL) * -0.04))
    for a, b in zip(rows, rows[1:]):
        for i in range(len(a) - 1):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    strips(Charts(bm), rows, False)
    ob = new_object('brow', bm, M['red'], 40)
    if sum((p.center - Vector((x, -z, SILL))).dot(p.normal) for p in ob.data.polygons) < 0:
        ob.data.flip_normals()
    P.add(ob)


def behind(P, M, lo):
    """The back of the house: boards, the window with its awning, the kitchen door with a lamp over it."""
    y = -ZB
    wx0, wx1, wy0, wy1 = WIN
    top = under(ZB) + 0.02
    # boards that lap: one saw-toothed sheet either side of the window, over it and under it
    def lap(x0, x1, z0, z1):
        n = max(1, round((z1 - z0) / 0.14))
        h = (z1 - z0) / n
        bm = bmesh.new()
        rows = []
        for k in range(n):
            rows += [[bm.verts.new((x, y + o, z)) for x in (x0, x1)] for o, z in ((0.026, z0 + k * h), (0.008, z0 + (k + 1) * h - 0.001))]
        for a, b in zip(rows, rows[1:]):
            bm.faces.new((a[0], a[1], b[1], b[0]))
        strips(Charts(bm), rows, False, 1.6)
        ob = new_object('lap', bm, M['cream'], 10)
        if sum(p.normal.y for p in ob.data.polygons) < 0:
            ob.data.flip_normals()
        P.add(ob, fine=0.6)
    dx, dw, dh = -0.75, 0.94, 2.06
    lap(-WALL, dx - dw / 2 - 0.06, lo, top)
    lap(dx - dw / 2 - 0.06, dx + dw / 2 + 0.06, dh + 0.06, top)
    lap(dx + dw / 2 + 0.06, wx0 - 0.06, lo, top)
    lap(wx0 - 0.06, wx1 + 0.06, lo, wy0 - 0.06)
    lap(wx0 - 0.06, wx1 + 0.06, wy1 + 0.06, top)
    lap(wx1 + 0.06, WALL, lo, top)
    # the window's casing, a sill, and an awning of striped tin
    turn = (0, 0, math.pi)
    cx, cz = (wx0 + wx1) / 2, (wy0 + wy1) / 2
    w, h = wx1 - wx0, wy1 - wy0
    P.add(plate('casing', rrect(w + 0.16, h + 0.16, 0.03, 2), 0.05, M['steel'], 0.008, [rrect(w - 0.01, h - 0.01, 0.02, 2)[::-1]], seg=1), (cx, y + 0.05, cz), turn, fine=0.7)
    P.add(box('sill', (w + 0.3, 0.14, 0.04), M['steel'], 0.01, 1), (cx, y + 0.08, wy0 - 0.1), fine=0.5)
    n = 13
    for k in range(n):
        a = wx0 - 0.12 + (w + 0.24) * k / n
        b = wx0 - 0.12 + (w + 0.24) * (k + 1) / n
        m = M['red'] if k % 2 == 0 else M['white']
        ob = plate('tin', [(-(b - a) / 2, 0), ((b - a) / 2, 0), ((b - a) / 2, 0.62), (-(b - a) / 2, 0.62)], 0.008, m, 0.002, seg=1)
        P.add(ob, ((a + b) / 2, y + 0.52, wy1 - 0.08), (-0.98, 0, math.pi), fine=0.6)
        P.add(plate('scallop', [(-(b - a) / 2, 0.02), *[(math.cos(math.pi + math.pi * i / 6) * (b - a) / 2, math.sin(math.pi + math.pi * i / 6) * 0.07 - 0.05) for i in range(7)], ((b - a) / 2, 0.02)], 0.005, m, 0), ((a + b) / 2, y + 0.52, wy1 - 0.08), turn, fine=0.5)
    for x in (wx0 - 0.1, wx1 + 0.1):
        P.add(tube('stay', [(x, y + 0.02, wy1 - 0.2), (x, y + 0.5, wy1 - 0.06)], 0.009, M['iron'], 5), fine=0.3)
    # the door: a kick plate, a round pane, a pull; a step of concrete under it
    P.add(plate('jamb', [(-dw / 2 - 0.07, 0.0), (dw / 2 + 0.07, 0.0), (dw / 2 + 0.07, dh + 0.07), (-dw / 2 - 0.07, dh + 0.07)], 0.05, M['teal'], 0.008, [[(-dw / 2, 0.02), (-dw / 2, dh), (dw / 2, dh), (dw / 2, 0.02)]], seg=1), (dx, y + 0.05, 0), turn, fine=0.7)
    P.add(plate('leaf', [(-dw / 2 + 0.006, 0.03), (dw / 2 - 0.006, 0.03), (dw / 2 - 0.006, dh - 0.006), (-dw / 2 + 0.006, dh - 0.006)], 0.04, M['teal'], 0.006, seg=1), (dx, y + 0.03, 0), turn, fine=0.8)
    P.add(plate('kick', rrect(dw - 0.12, 0.3, 0.02, 2), 0.004, M['steel'], 0.001, seg=1), (dx, y + 0.034, 0.24), turn, fine=0.6)
    P.add(lathe('eye', [(0.15, 0.0), (0.15, 0.012), (0.17, 0.018), (0.19, 0.01), (0.195, 0.0)], M['steel'], 28), (dx, y + 0.03, 1.56), (-math.pi / 2, 0, 0), fine=0.6)
    P.add(cyl('pane', 0.152, 0.006, M['glassdark'], 24), (dx, y + 0.03, 1.56), (-math.pi / 2, 0, 0), fine=0.5)
    P.add(tube('pull', [(dx - 0.36, y + 0.03, 0.96), (dx - 0.36, y + 0.09, 0.98), (dx - 0.36, y + 0.09, 1.2), (dx - 0.36, y + 0.03, 1.22)], 0.011, M['chrome'], 7), fine=0.5)
    P.add(box('step', (1.3, 0.6, 0.1), M['concrete'], 0.012, 1), (dx, y + 0.35, -0.03))
    lamp(P, M, (dx, y + 0.02, 2.36), math.pi, 0)


def lamp(P, M, at, turn, i, reach=0.3):
    """A gooseneck: a rose on the wall, a bent arm, an enamel shade, a bulb."""
    T = Matrix.Translation(at) @ Matrix.Rotation(turn, 4, 'Z')

    def put(ob, q=(0, 0, 0), rot=(0, 0, 0), layer=None, fine=0.7):
        ob.data.transform(Matrix.LocRotScale(Vector(q), Euler(rot), Vector((1, 1, 1))))
        ob.data.transform(T)
        return P.add(ob, layer=layer, fine=fine)
    put(lathe('rose', [(0, 0.03), (0.03, 0.028), (0.05, 0.012), (0.055, 0.0)], M['iron'], 16), rot=(math.pi / 2, 0, 0), fine=0.4)
    put(tube('neck', spline([(0, 0, 0), (0, -reach * 0.4, 0.13), (0, -reach * 0.85, 0.12), (0, -reach, 0.0)], 5), 0.0125, M['iron'], 7), fine=0.4)
    put(lathe('shade', [(0.024, 0.0), (0.03, -0.03), (0.07, -0.055), (0.125, -0.1), (0.14, -0.125), (0.136, -0.13)], M['teal'], 24), (0, -reach, 0.01))
    put(lathe('inside', [(0.134, -0.128), (0.118, -0.1), (0.064, -0.06), (0.026, -0.04)], M['reflector'], 20), (0, -reach, 0.01), fine=0.5)
    put(ball('bulb', 0.036, M['lampglass'], 12, 8), (0, -reach, -0.09), layer='live_lamp', fine=0.3)['i'] = i


def services(P, M):
    """All that a wall collects over the years: pipes, a meter, gas, bins, a ladder to the roof."""
    y = -ZB + 0.02
    top = under(ZB)
    # rain pipe, with its hopper under the eaves
    for x in (-4.1, 4.05):
        P.add(tube('pipe', spline([(x, y + 0.1, top - 0.1), (x, y + 0.07, top - 0.3), (x, y + 0.055, 1.4), (x, y + 0.055, 0.3), (x, y + 0.12, 0.12)], 4), 0.034, M['zinc'], 8), fine=0.5)
        for z in (0.6, 1.7, 2.5):
            P.add(torus('clip', 0.038, 0.007, M['iron'], 12, 4), (x, y + 0.055, z), fine=0.3)
    # the meter and what feeds it
    P.add(box('meter', (0.26, 0.12, 0.36), M['zinc'], 0.014, 1), (3.72, y + 0.05, 1.42), fine=0.7)
    P.add(lathe('dial', [(0, 0.05), (0.06, 0.045), (0.085, 0.02), (0.088, 0.0)], M['glassdark'], 20), (3.72, y + 0.11, 1.64), (-math.pi / 2, 0, 0), fine=0.5)
    P.add(tube('conduit', [(3.72, y + 0.04, 1.78), (3.72, y + 0.04, top - 0.02)], 0.016, M['zinc'], 6), fine=0.3)
    # two bottles of gas on a stand, chained to the wall
    for i, x in enumerate((-2.72, -2.3)):
        body = [(0, 0.0), (0.15, 0.0), (0.17, 0.03), (0.172, 0.06), (0.172, 0.88), (0.15, 0.97), (0.09, 1.03), (0.05, 1.05), (0.05, 1.09), (0, 1.09)]
        P.add(lathe('gas', body, M['white'] if i else M['mint'], 24), (x, y + 0.24, 0.05), fine=0.7)
        P.add(lathe('guard', [(0.095, 0.0), (0.1, 0.13), (0.094, 0.135), (0.088, 0.0)], M['iron'], 18), (x, y + 0.24, 1.06), fine=0.4)
        P.add(cyl('valve', 0.022, 0.09, M['brass'], 10), (x, y + 0.24, 1.13), fine=0.3)
    P.add(box('stand', (0.98, 0.46, 0.05), M['concrete'], 0.01, 1), (-2.51, y + 0.25, 0.0), fine=0.5)
    P.add(tube('hose', spline([(-2.3, y + 0.24, 1.2), (-2.42, y + 0.16, 1.32), (-2.62, y + 0.06, 1.42), (-2.66, y + 0.0, 1.5)], 5), 0.011, M['rusty'], 6), fine=0.3)
    # bins with ribbed sides and lids that never quite fit
    for x, s, lean in ((-3.55, 1.0, 0.03), (-3.98, 0.92, -0.05)):
        ribs = [(0.2, 0.0), (0.215, 0.02)]
        for k in range(5):
            z = 0.08 + k * 0.11
            ribs += [(0.222 + k * 0.005, z), (0.232 + k * 0.005, z + 0.02), (0.224 + k * 0.005, z + 0.04)]
        ribs += [(0.252, 0.62), (0.262, 0.64), (0.25, 0.64)]
        P.add(lathe('bin', ribs, M['zinc'], 24), (x, y + 0.32, 0), scale=(s, s, s), fine=0.7)
        P.add(lathe('lid', [(0, 0.09), (0.05, 0.088), (0.2, 0.05), (0.27, 0.02), (0.276, -0.02), (0.268, -0.02)], M['zinc'], 24), (x, y + 0.32, 0.645 * s), (lean, lean * 1.4, 0), (s, s, s), fine=0.7)
        P.add(tube('grip', spline([(-0.06, 0, 0.08), (-0.05, 0, 0.13), (0.05, 0, 0.13), (0.06, 0, 0.08)], 4), 0.008, M['iron'], 5), (x, y + 0.32, 0.645 * s), (lean, lean * 1.4, 0.5), (s, s, s), fine=0.3)


# ---- the pavement
def apron(M):
    """A strip of terrazzo along the open front, in brass-edged fields, with a starburst before the door."""
    P = Prop('apron', layer='front')
    x0, x1, z0, z1 = -5.35, 3.3, 2.79, 4.62
    B = lambda x, z: (x, -z)
    ring = fillet([B(0, z0), B(x0, z0), B(x0, z1), B(x1, z1), B(x1, z0), B(0, z0)], [0.02, 0.9, 0.5, 0.02], 8)[:-1]
    up = (-math.pi / 2, 0, 0)
    # the star is let into the slab: nothing out here lies on top of anything else, or it would flicker from afar
    cx, cz = -0.5, -(z0 + z1) / 2 - 0.03
    tips, dips = [], []
    for k in range(16):
        a, b = TAU * k / 16, TAU * (k + 0.5) / 16
        r = (1.42 if k % 8 == 4 else 0.98) if k % 2 == 0 else 0.5
        r = min(r, 0.79 / max(abs(math.cos(a)), 1e-6))
        tips.append((cx + math.sin(a) * r, cz + math.cos(a) * r))
        dips.append((cx + math.sin(b) * 0.21, cz + math.cos(b) * 0.21))
    star = [q for pair in zip(tips, dips) for q in pair]
    # brass lies in the joints between the fields
    joints = [x0 - 1, -3.9, -2.3, 1.35, 2.6, x1 + 1]
    g = 0.007
    for i, (a, b) in enumerate(zip(joints, joints[1:])):
        field = [q for q in clip(ring, a + g, b - g)]
        P.add(plate('slab', field, 0.05, M['terrazzo'], 0, [star[::-1]] if a < cx < b else []), (0, 0, 0.013), up)
        if i:
            P.add(plate('joint', [(a - g, -z1 + 0.004), (a + g, -z1 + 0.004), (a + g, -z0 - 0.004), (a - g, -z0 - 0.004)], 0.02, M['brass'], 0), (0, 0, 0.0115), up, fine=0.5)
    line = Line([*ring[1:-1]], 9)
    P.add(sweep('edge', line, [(0.0, 0.0135), (0.02, 0.0135), (0.026, 0.008), (0.026, -0.03)], M['steel']), fine=0.6)
    c = (cx, cz)
    for k in range(16):
        red, pale = (M['terrared'], M['terracream']) if k % 2 == 0 else (M['terragreen'], M['terracream'])
        P.add(plate('ray', [c, dips[k - 1], tips[k]][::-1], 0.01, red, 0), (0, 0, 0.013), up, fine=0.8)
        P.add(plate('ray', [c, tips[k], dips[k]][::-1], 0.01, pale, 0), (0, 0, 0.013), up, fine=0.8)
    P.add(lathe('boss', [(0, 0.022), (0.05, 0.021), (0.09, 0.016), (0.1, 0.012)], M['brass'], 28), (cx, cz, 0), fine=0.8)
    return P


def clip(ring, a, b):
    """The part of a convex outline between two values of x."""
    def half(pts, edge, keep):
        out = []
        for p, q in zip(pts, pts[1:] + pts[:1]):
            if keep(p[0]):
                out.append(p)
            if keep(p[0]) != keep(q[0]):
                t = (edge - p[0]) / (q[0] - p[0])
                out.append((edge, p[1] + (q[1] - p[1]) * t))
        return out
    return half(half([tuple(q) for q in ring], a, lambda x: x >= a), b, lambda x: x <= b)


def build(M):
    pylon(M)
    sign(M)
    walls(M)
    apron(M)
