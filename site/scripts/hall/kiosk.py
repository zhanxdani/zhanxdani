"""
The menu stand in front of the diner. The site decides how many pizzas there are, so the stand is made of a
bay that repeats, and two round ends: `kiosk_bay` once, `kiosk_left` and `kiosk_right`. While the light is
baked seven bays stand there, about as many as there are; the ones beside the middle one are only there for that.
"""
import math
import bmesh
from mathutils import Vector
from kit import TAU, Charts, Line, Prop, ball, box, cyl, lathe, new_object, outward, plate, prism, rrect, sheet, spline, sweep, tube

AT = (6.12, 0, 3.5)
BAY, COUNT = 0.72, 7             # an odd number: the bay that is kept stands in the middle
R = 0.475                       # half its depth, and the radius of its round ends
TOP = 1.02                      # the counter, as the site knows it
RIDGE, EAVE = (0.5, 3.02), (-0.98, 2.62)        # the awning's upper edge and its lower one: (away, up)
BOARD = (1.53, 2.19)            # the lightboxes: from, to


def flute(name, line, a, b, lo, hi, pitch, deep, mat, n=4):
    """Round ribs pressed into a sheet that follows a Line."""
    k = max(1, round((b - a) / pitch))
    w = (b - a) / k
    at = [(a + w * (i + j / n), deep * math.sin(math.pi * j / n) ** 0.7) for i in range(k) for j in range(n)] + [(b, 0)]
    bm = bmesh.new()
    rows = [[bm.verts.new(line.at(s, o, h)) for s, o in at] for h in (lo, hi)]
    ch = Charts(bm)
    o = ch.page()
    for i in range(len(at) - 1):
        vs = (rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i])
        f = bm.faces.new(vs)
        ch.lay(f, dict(zip(vs, (o + Vector((at[i][0], lo)), o + Vector((at[i + 1][0], lo)), o + Vector((at[i + 1][0], hi)), o + Vector((at[i][0], hi))))))
    ob = new_object(name, bm, mat, 50)
    outward(ob, line)
    return ob


def body(P, M, line, layer, front=None):
    """The counter's skin along a line: a dark foot, mint flutes, the red band with its chrome, and an ivory frieze."""
    put = lambda ob, fine=1.0: P.add(ob, layer=layer, fine=fine)
    L = line.long
    put(sweep('foot', line, [(-0.05, 0.0), (-0.05, 0.1), (0.0, 0.1)], M['ink']), 0.5)
    put(sweep('sill', line, [(0.0, 0.1), (0.014, 0.1), (0.016, 0.112), (0.014, 0.13), (0.0, 0.134)], M['chrome']), 0.7)
    put(flute('flutes', line, 0, L, 0.132, 0.56, 0.06, 0.013, M['mint']))
    put(sweep('band', line, [(0.0, 0.556), (0.018, 0.56), (0.018, 0.735), (0.0, 0.74)], M['red']))
    for k in range(3):
        z = 0.598 + k * 0.05
        put(sweep('line', line, [(0.017, z - 0.011), (0.028, z - 0.008), (0.032, z), (0.028, z + 0.008), (0.017, z + 0.011)], M['chrome']), 0.7)
    put(sweep('frieze', line, [(0.002, 0.738), (0.002, 0.974)], M['cream']))
    put(sweep('edge', line, [(0.0, 0.966), (0.044, 0.968), (0.052, 0.976), (0.052, 0.982), (0.045, 0.986), (0.052, 0.99), (0.052, 0.997), (0.045, 1.001), (0.05, 1.008), (0.046, 1.017), (0.036, TOP)], M['chrome']))
    if front:
        for k, (o, z) in enumerate(((0.12, 0.85), (0.172, 0.858), (0.224, 0.866))):
            pts = [line.at(s, o, z) for s in line.cut(*front)]
            put(tube('rail', pts, 0.0105, M['chrome'], 8), 0.6)


def bay(P, M, x, layer):
    put = lambda ob, at=(0, 0, 0), rot=(0, 0, 0), fine=1.0, lay=None: P.add(ob, (at[0] + x, at[1], at[2]), rot, layer=lay or layer, fine=fine)
    h = BAY / 2
    front = Line([(x - h, -R), (x + h, -R)], 9)
    body(P, M, front, layer, (0, BAY))
    # an arm for the rail, two red stars on the frieze
    put(tube('arm', spline([(0, -R + 0.004, 0.778), (0, -R - 0.05, 0.785), (0, -R - 0.12, 0.828), (0, -R - 0.232, 0.8545)], 3), 0.008, M['chrome'], 7), fine=0.5)
    put(lathe('foot', [(0.024, 0.0), (0.02, 0.006), (0.0, 0.008)], M['chrome'], 12), (0, -R - 0.002, 0.778), (math.pi / 2, 0, 0), 0.5)
    pts = []
    for k in range(8):
        a, q = TAU * k / 8, 0.062 if k % 2 == 0 else 0.016
        pts.append((math.sin(a) * q * (0.7 if k % 4 == 2 else 1), math.cos(a) * q))
    for s in (-1, 1):
        put(plate('spark', pts, 0.006, M['red'], 0.001, seg=1), (s * 0.18, -R - 0.008, 0.905), fine=0.6)
    # the counter's top, and its back: two sliding doors
    put(plate('top', [(-h, -R - 0.036), (h, -R - 0.036), (h, R + 0.036), (-h, R + 0.036)], 0.004, M['white'], 0), (0, 0, TOP), (-math.pi / 2, 0, 0))
    back = Line([(x + h, R), (x - h, R)], 9)
    put_ = lambda ob, fine=0.6: P.add(ob, layer=layer, fine=fine)
    put_(sweep('edge', back, [(0.0, 0.966), (0.044, 0.968), (0.052, 0.976), (0.052, 0.997), (0.046, 1.017), (0.036, TOP)], M['chrome']))
    put_(sweep('foot', back, [(-0.05, 0.0), (-0.05, 0.1), (0.0, 0.1), (0.0, 0.16), (-0.012, 0.17), (-0.012, 0.9), (0.0, 0.91), (0.0, 0.966)], M['mint']))
    put(plate('door', rrect(BAY - 0.02, 0.7, 0.012, 1), 0.012, M['cream'], 0.003, seg=1), (0, R - 0.002, 0.535), (0, 0, math.pi), 0.6)
    put(plate('pull', rrect(0.022, 0.16, 0.01, 2), 0.004, M['ink'], 0), (0.27, R + 0.0025, 0.56), (0, 0, math.pi), 0.3)
    # a dish on a low foot for the pizza, and a clip in front of it for its name
    put(lathe('dish', [(0, TOP + 0.034), (0.3, TOP + 0.034), (0.33, TOP + 0.038), (0.352, TOP + 0.05), (0.36, TOP + 0.05), (0.362, TOP + 0.044), (0.34, TOP + 0.026), (0.2, TOP + 0.02), (0.16, TOP + 0.012), (0.17, TOP + 0.001)], M['chrome'], 40))
    put(prism_(M['chrome']), (0, -0.447, TOP), fine=0.8)
    # the lightbox over it: a chrome frame in a dark case
    z0, z1 = BOARD
    zc = 1.86
    put(box('case', (BAY, 0.085, z1 - z0), M['teal'], 0), (0, R - 0.0, z0), fine=0.8)
    hole = rrect(0.622, 0.467, 0.012, 2)[::-1]
    put(plate('frame', rrect(0.688, 0.533, 0.026, 3), 0.022, M['chrome'], 0.006, [hole], seg=1), (0, R - 0.064, zc))
    if layer == 'kiosk_bay':
        P.place('poster', (x, R - 0.046, zc), w=0.622, h=0.467)
        P.place('clip', (x, -0.4505, TOP + 0.062), (-0.472, 0, 0), 0.54, 0.09)
        P.place('dish', (x, 0, TOP + 0.034), (-math.pi / 2, 0, 0), 0.3, 0.3)
    # a copper lamp that keeps the pizza warm
    put(tube('cord', [(0, 0.02, 2.42), (0, 0.02, 2.86)], 0.005, M['ink'], 5), fine=0.3)
    put(lathe('hood', [(0.0, 0.1), (0.02, 0.1), (0.026, 0.08), (0.034, 0.072), (0.062, 0.056), (0.092, 0.03), (0.108, 0.0), (0.112, -0.004), (0.109, -0.008)], M['copper'], 28), (0, 0.02, 2.34), fine=0.8)
    put(lathe('inside', [(0.108, -0.006), (0.088, 0.024), (0.058, 0.048), (0.02, 0.06)], M['reflector'], 24), (0, 0.02, 2.34), fine=0.5)
    put(ball('bulb', 0.034, M['lampglass'], 12, 8), (0, 0.02, 2.36), fine=0.3, lay='live_warm' if layer == 'kiosk_bay' else 'standin')
    awning(P, M, x - h, 4, layer)


def prism_(mat):
    """A strip of steel folded into a stand for a card."""
    return prism('clip', [(-0.03, 0.001), (-0.026, 0.014), (0.022, 0.108), (0.028, 0.106), (0.026, 0.001)], 0.56, mat, 0.002, 1)


def awning(P, M, x0, n, layer, first=0):
    """Striped tin, `n` stripes of it: it bellies a little between the ridge and the eave, and ends in scallops."""
    w = BAY / 4
    (ya, za), (yb, zb) = RIDGE, EAVE
    rows = [(ya + (yb - ya) * t, za + (zb - za) * t - 0.05 * math.sin(math.pi * t) + 0.0) for t in (0, 0.2, 0.4, 0.6, 0.8, 1)]
    for k in range(n):
        a, b = x0 + k * w, x0 + (k + 1) * w
        m = M['red'] if (k + first) % 2 == 0 else M['white']
        # each stripe arches a little across, so the light breaks on every seam
        grid = [[(a + (b - a) * u, y, z + 0.012 * math.sin(math.pi * u)) for u in (0, 0.5, 1)] for y, z in rows]
        ob = sheet('stripe', grid, m, smooth=30)
        if sum(p.normal.z for p in ob.data.polygons) < 0:
            ob.data.flip_normals()
        P.add(ob, layer=layer, fine=0.8)
        edge = [(0, 0.004), (0, -0.075), *[((b - a) * (0.5 - math.cos(math.pi * i / 8) / 2), -0.075 - math.sin(math.pi * i / 8) * 0.09) for i in range(1, 8)], (b - a, -0.075), (b - a, 0.004)]
        P.add(plate('scallop', edge, 0.006, m, 0), (a, yb - 0.004, zb), layer=layer, fine=0.8)
    x1 = x0 + n * w
    P.add(tube('ridge', [(x0, ya, za + 0.008), (x1, ya, za + 0.008)], 0.02, M['chrome'], 8), layer=layer, fine=0.6)
    P.add(tube('eave', [(x0, yb + 0.012, zb - 0.006), (x1, yb + 0.012, zb - 0.006)], 0.012, M['chrome'], 6), layer=layer, fine=0.5)


def end(P, M, s, layer):
    """A round end of the counter with its post, and what of the awning hangs over it. `s` is -1 on the left."""
    e = s * BAY * COUNT / 2
    turn = [(e + s * math.sin(a) * R, s * -s * math.cos(a) * R) for a in (math.pi * i / 16 for i in range(17))]
    pts = turn if s > 0 else turn[::-1]
    line = Line(pts, 9)
    body(P, M, line, layer)
    # the rail closes on the counter in a bend
    for k, (o, z) in enumerate(((0.12, 0.85), (0.172, 0.858), (0.224, 0.866))):
        q = [(e, -R - o, z), (e + s * 0.05, -R - o, z), (e + s * (0.11 + o * 0.2), -R - o * 0.86, z), (e + s * (0.15 + o * 0.3), -R - o * 0.4, z), (e + s * (0.15 + o * 0.35), -R + 0.03, z)]
        P.add(tube('rail', spline(q, 5), 0.0105, M['chrome'], 8), layer=layer, fine=0.6)
    disc = [(e + s * math.sin(a) * (R + 0.036), math.cos(a) * -(R + 0.036)) for a in (math.pi * i / 24 for i in range(25))]
    P.add(plate('top', disc, 0.004, M['white'], 0), (0, 0, TOP), (-math.pi / 2, 0, 0), layer=layer)
    # the post, its collar, and an arm that carries the awning
    x = e + s * 0.15
    P.add(cyl('post', 0.027, 2.98 - TOP, M['chrome'], 14), (x, R - 0.06, TOP), layer=layer, fine=0.7)
    P.add(lathe('collar', [(0.06, 0.0), (0.06, 0.012), (0.036, 0.03), (0.03, 0.05)], M['chrome'], 18), (x, R - 0.06, TOP), layer=layer, fine=0.6)
    P.add(tube('arm', spline([(x, R - 0.06, 2.2), (x, 0.1, 2.42), (x, -0.5, 2.6), (x, EAVE[0] + 0.02, EAVE[1] - 0.01)], 5), 0.013, M['chrome'], 6), layer=layer, fine=0.5)
    P.add(tube('arm', [(x, R - 0.06, 2.97), (x, EAVE[0] + 0.02, EAVE[1] - 0.012)], 0.013, M['chrome'], 6), layer=layer, fine=0.5)
    # the lightboxes' case rounds off at the post
    z0, z1 = BOARD
    cap = [(0, z0), (0.05, z0), (0.1, z0 + 0.03), (0.13, z0 + 0.1), (0.13, z1 - 0.1), (0.1, z1 - 0.03), (0.05, z1), (0, z1)]
    P.add(plate('cap', [(e + s * a, b) for a, b in cap], 0.085, M['teal'], 0.006, seg=1), (0, R - 0.0425, 0), layer=layer, fine=0.7)
    awning(P, M, e if s > 0 else e - BAY / 2, 2, layer, 0)


def stock(P, M):
    """What stands on the two ends: napkins and shakers on the left, boxes and a bell on the right."""
    e = BAY * COUNT / 2
    x = -e - 0.2
    P.add(box('napkins', (0.13, 0.1, 0.17), M['chrome'], 0.018, 2), (x, -0.12, TOP), (0, 0, 0.5), layer='kiosk_left')
    P.add(plate('slot', rrect(0.08, 0.1, 0.01, 2), 0.004, M['white'], 0), (x + 0.0255, -0.165, TOP + 0.085), (0, 0, 0.5), layer='kiosk_left', fine=0.6)
    for k, (dx, dy, m) in enumerate(((0.02, 0.12, 'red'), (-0.1, 0.06, 'mustard'), (0.12, 0.05, 'white'))):
        prof = [(0, 0.0), (0.028, 0.0), (0.03, 0.006), (0.03, 0.12), (0.024, 0.14), (0.01, 0.16), (0.006, 0.2), (0, 0.2)] if k < 2 else [(0, 0.0), (0.024, 0.0), (0.03, 0.05), (0.024, 0.09), (0.025, 0.1), (0.018, 0.118), (0, 0.122)]
        P.add(lathe('bottle', prof, M[m], 18), (x + dx, dy, TOP), layer='kiosk_left', fine=0.7)
    x = e + 0.2
    for k in range(5):
        P.add(box('carton', (0.36, 0.36, 0.043), M['kraft'], 0.004, 1), (x + 0.01 * math.sin(k * 2.3), 0.1 + 0.008 * math.cos(k * 1.7), TOP + k * 0.0445), (0, 0, 0.25 + 0.09 * math.sin(k * 1.9)), layer='kiosk_right', fine=0.7)
    P.add(lathe('bell', [(0, 0.056), (0.006, 0.056), (0.006, 0.048), (0.02, 0.046), (0.04, 0.03), (0.046, 0.012), (0.044, 0.008), (0.052, 0.006), (0.054, 0.0)], M['brass'], 24), (x - 0.02, -0.27, TOP), layer='kiosk_right', fine=0.8)


SIGN = (0, -0.9, 2.9, 2.7, 0.36)        # its middle, its width and height


def board(P, M):
    """The lit sign on the edge of the awning. Its letters are the site's."""
    x, y, z, w, h = SIGN
    P.add(plate('box', rrect(w, h, 0.17, 7), 0.12, M['red'], 0.016, seg=2), (x, y, z), layer='kiosk_sign')
    P.add(plate('ring', rrect(w + 0.02, h + 0.02, 0.18, 8), 0.03, M['chrome'], 0.008, [rrect(w - 0.06, h - 0.06, 0.145, 8)[::-1]], seg=1), (x, y - 0.014, z), layer='kiosk_sign')
    P.add(plate('opal', rrect(w - 0.05, h - 0.05, 0.15, 7), 0.004, M['opal'], 0), (x, y - 0.004, z), layer='live_menu')
    P.place('menu', (x, y - 0.0055, z), w=w - 0.3, h=h - 0.08)
    for s in (-1, 1):
        P.add(cyl('stud', 0.014, 0.16, M['chrome'], 8), (x + s * 0.9, y + 0.05, EAVE[1] - 0.02), layer='kiosk_sign', fine=0.4)


def build(M):
    P = Prop('kiosk', AT, layer='kiosk')
    for i in range(COUNT):
        mid = i == COUNT // 2
        bay(P, M, (i - (COUNT - 1) / 2) * BAY, 'kiosk_bay' if mid else 'standin')
    end(P, M, -1, 'kiosk_left')
    end(P, M, 1, 'kiosk_right')
    stock(P, M)
    board(P, M)
    return P
