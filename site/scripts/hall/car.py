"""
The delivery car: a convertible of the year 1957 that never was. The nose looks along +X, its right side is -Y.
It is built round its own middle, on the ground; the site drives it about, turns the wheels and lifts the lid
of the box on the bonnet.

The body is a skin over half a dozen lines that run its length (see LINES). Everything that lies on it, the
chrome, the cream sweep, the seams of the doors, is laid on by looking for the skin with a ray.
"""
import math
import os
import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from kit import TAU, Charts, Prop, ball, box, cyl, lathe, loft, new_object, plate, rrect, sheet, spline, strips, text, torus, tube

HERE = os.path.dirname(os.path.abspath(__file__))
RIGHTEOUS = os.path.join(HERE, '..', '..', 'public', 'fonts', 'Righteous.ttf')

HOME = (-7.0, 0, 6.6), -0.9                  # as drive.ts has it; the model itself is built round its own middle
AXLE, HUB, TRACK, WHEEL = 1.38, 0.33, 0.70, 0.33
ARCH = 0.415
MOUTH = (1.0, 0.185, 0.09, 0.565)            # the grille: how wide and high, how round, and at what height
TUB = (-0.93, 0.6, 0.63)                    # the cockpit: from, to, half its width
ACROSS = (-0.5, -0.34, -0.17, 0, 0.17, 0.34, 0.5)    # where the skin of bonnet and boot has its ribs


def along(points):
    """A smooth function through (x, value) pairs."""
    xs = [p[0] for p in points]

    def f(x):
        if x <= xs[0]:
            return points[0][1]
        if x >= xs[-1]:
            return points[-1][1]
        i = next(k for k in range(len(xs) - 1) if xs[k + 1] >= x)
        p = [points[max(i - 1, 0)], points[i], points[i + 1], points[min(i + 2, len(points) - 1)]]
        (x0, y0), (x1, y1), (x2, y2), (x3, y3) = p
        h = x2 - x1
        # slopes that never overshoot
        def slope(a, b, c):
            u = (b[1] - a[1]) / max(b[0] - a[0], 1e-9)
            v = (c[1] - b[1]) / max(c[0] - b[0], 1e-9)
            return 0 if u * v <= 0 else 2 * u * v / (u + v)
        m1 = slope(p[0], p[1], p[2]) if i > 0 else (y2 - y1) / h
        m2 = slope(p[1], p[2], p[3]) if i + 2 < len(points) else (y2 - y1) / h
        t = (x - x1) / h
        return y1 * (2 * t ** 3 - 3 * t ** 2 + 1) + y2 * (3 * t ** 2 - 2 * t ** 3) + h * (m1 * (t ** 3 - 2 * t ** 2 + t) + m2 * (t ** 3 - t ** 2))
    return f


# half the width at the belt; the sill; the crown of the wing (a fin, further back); the middle of bonnet and boot
WIDTH = along([(-2.2, 0.735), (-1.9, 0.785), (-1.2, 0.822), (0, 0.825), (1.2, 0.815), (1.8, 0.785), (2.06, 0.735), (2.16, 0.68)])
SILL = along([(-2.2, 0.4), (-1.9, 0.33), (-1.4, 0.29), (1.5, 0.29), (1.9, 0.33), (2.16, 0.4)])
CROWN = along([(-2.24, 1.13), (-1.9, 1.075), (-1.3, 0.95), (-0.7, 0.868), (0.2, 0.86), (1.0, 0.89), (1.7, 0.885), (2.0, 0.835), (2.16, 0.75)])
DECK = along([(-2.2, 0.72), (-2.05, 0.8), (-1.6, 0.87), (-0.9, 0.885), (0.55, 0.905), (1.2, 0.905), (1.7, 0.865), (2.0, 0.79), (2.16, 0.7)])
FIN = along([(-2.2, 1.0), (-1.2, 0.85), (-0.5, 0.25), (0.1, 0.0)])       # how much of a fin the wing is


def section(x):
    """Half of the body cut across at x, from under the sill, up the side and in to the middle: (out, up)."""
    w, s, c, d, f = WIDTH(x), SILL(x), CROWN(x), DECK(x), FIN(x)
    mix = lambda a, b: a + (b - a) * f
    belt = 0.57
    return [
        (w - 0.16, s - 0.005), (w - 0.075, s), (w - 0.03, s + 0.03), (w - 0.008, s + 0.09),
        (w, belt - 0.09), (w + 0.004, belt), (w - 0.012, belt + 0.075),
        (w - mix(0.03, 0.02), belt + (c - belt) * 0.55),
        (w - mix(0.055, 0.03), c - mix(0.045, 0.06)),
        (w - mix(0.09, 0.045), c - mix(0.014, 0.012)),
        (w - mix(0.135, 0.06), c),
        (w - mix(0.19, 0.078), c - mix(0.01, 0.014)),
        (w - mix(0.25, 0.105), mix(c - 0.022, d + (c - d) * 0.45)),
        (w - mix(0.33, 0.17), mix(d - 0.002, d + 0.012)),
        (w * 0.42, d + 0.004), (w * 0.2, d + 0.012), (0.0, d + 0.015)]


def hull(mat):
    """The whole skin, both halves, closed underneath and at both ends."""
    xs = [-2.24, -2.2, -2.12, -2.0, -1.85, -1.65, -1.45, -1.25, -1.05, -0.85, -0.6, -0.3, 0.0, 0.3, 0.6, 0.85, 1.1, 1.35, 1.55, 1.75, 1.9, 2.0, 2.07, 2.12, 2.15]
    bm = bmesh.new()
    rings = []
    for x in xs:
        half = section(x)
        # toward the ends it draws in on itself, round a height of its own
        end = max(0.0, (x - 2.0) / 0.15) if x > 0 else max(0.0, (-2.12 - x) / 0.12)
        k = 1 - 0.16 * end * end
        mid = 0.6 if x > 0 else 0.7
        half = [(o * k if o > 0 else o, mid + (u - mid) * k) for o, u in half]
        rings.append([bm.verts.new((x, -o, u)) for o, u in half] + [bm.verts.new((x, o, u)) for o, u in half[-2::-1]])
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n - 1):
            bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
        bm.faces.new((a[n - 1], b[n - 1], b[0], a[0]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1][::-1])
    return new_object('body', bm, mat, 40)


def cut(ob, tool):
    """Takes one solid out of another."""
    m = ob.modifiers.new('cut', 'BOOLEAN')
    m.operation = 'DIFFERENCE'
    m.solver = 'EXACT'
    m.object = tool
    if hasattr(m, 'material_mode'):
        m.material_mode = 'TRANSFER'
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg)
    ob.modifiers.clear()
    old = ob.data
    ob.data = me
    bpy.data.meshes.remove(old)
    bpy.data.objects.remove(tool)
    return ob


class Skin:
    """Finds the outside of the body."""

    def __init__(self, ob):
        me = ob.data
        self.tree = BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [list(p.vertices) for p in me.polygons], epsilon=0)

    def side(self, x, z, out=0.0):
        """The place on the right side at (x, z), and the way out of it."""
        at, n, _, _ = self.tree.ray_cast(Vector((x, -3, z)), Vector((0, 1, 0)))
        if n.y > 0:
            n = -n
        return at + n * out, n

    def front(self, y, z, out=0.0):
        at, n, _, _ = self.tree.ray_cast(Vector((4, y, z)), Vector((-1, 0, 0)))
        if n.x < 0:
            n = -n
        return at + n * out, n

    def top(self, x, y, out=0.0):
        at, n, _, _ = self.tree.ray_cast(Vector((x, y, 3)), Vector((0, 0, -1)))
        if n.z < 0:
            n = -n
        return at + n * out, n


def ribbon(name, pts, wide, mat, thick=0.0, smooth=60):
    """A strip that lies on the skin: `pts` are (place, way out); it is `wide` across, and as proud as `thick`."""
    bm = bmesh.new()
    rows = []
    for i, (at, n) in enumerate(pts):
        a, b = pts[max(i - 1, 0)][0], pts[min(i + 1, len(pts) - 1)][0]
        s = (b - a).normalized().cross(n).normalized() * (wide / 2)
        if thick:
            rows.append([bm.verts.new(q) for q in (at - s, at - s * 0.8 + n * thick * 0.75, at + n * thick, at + s * 0.8 + n * thick * 0.75, at + s)])
        else:
            rows.append([bm.verts.new(q) for q in (at - s, at + s)])
    for a, b in zip(rows, rows[1:]):
        for i in range(len(a) - 1):
            bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
    strips(Charts(bm), rows, False, 1.2)
    ob = new_object(name, bm, mat, smooth)
    if sum(p.normal.dot(min(pts, key=lambda q: (q[0] - p.center).length)[1]) for p in ob.data.polygons) < 0:
        ob.data.flip_normals()
    return ob


def both(P, ob, **kw):
    """A part for the right side, and its mirror image for the left."""
    me = ob.data.copy()
    me.transform(Matrix.Scale(-1, 4, Vector((0, 1, 0))))
    me.flip_normals()
    other = bpy.data.objects.new(ob.name, me)
    bpy.context.scene.collection.objects.link(other)
    P.add(ob, **kw)
    P.add(other, **kw)
    return ob


def build(M):
    P = Prop('car', layer='car')
    whole = hull(M['carpaint'])
    S = Skin(whole)

    # out of it come the wheel wells and the cockpit
    for x in (-AXLE, AXLE):
        t = cyl('well', ARCH, 1.9, M['tar'], 40)
        t.data.transform(Matrix.Translation((x, 0.95, HUB - 0.03)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
        cut(whole, t)
    t = loft('mouth', [(1.98, *MOUTH[:2], MOUTH[2]), (2.4, *MOUTH[:2], MOUTH[2])], M['ink'], 6, axis='Z')
    t.data.transform(Matrix.Translation((0, 0, MOUTH[3])) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    cut(whole, t)
    x0, x1, half = TUB
    tub = loft('tub', [(0.36, x1 - x0 - 0.06, half * 2 - 0.06, 0.1), (0.45, x1 - x0, half * 2, 0.13), (1.4, x1 - x0, half * 2, 0.13)], M['carhide'], 5, axis='Z')
    tub.data.transform(Matrix.Translation(((x0 + x1) / 2, 0, 0)))
    cut(whole, tub)
    P.add(whole, fine=1.3)
    # the padded roll round the cockpit
    rim = [(x + (x0 + x1) / 2, y) for x, y in rrect(x1 - x0 + 0.03, half * 2 + 0.03, 0.145, 6)]
    P.add(tube('coaming', [S.top(x, y, 0.002)[0] for x, y in rim], 0.022, M['carhide'], 8, closed=True), fine=0.9)

    sides(P, M, S)
    nose(P, M, S)
    tail(P, M, S)
    cabin(P, M, S)
    wheel(P, M)
    parcel(P, M, S)
    return P


def sides(P, M, S):
    # lips round the wheel arches
    for x in (-AXLE, AXLE):
        pts = [S.side(x + math.cos(a) * (ARCH + 0.008), HUB - 0.03 + math.sin(a) * (ARCH + 0.008)) for a in (math.radians(-2 + 184 * i / 26) for i in range(27)) if HUB - 0.03 + math.sin(a) * ARCH > SILL(x) + 0.015]
        both(P, tube('lip', [q + n * 0.002 for q, n in pts], 0.012, M['chrome'], 6), fine=0.6)
    # the cream sweep: it starts as a point behind the front wheel, and fills the flank up to the tail lamp
    upper = along([(0.98, 0.652), (0.4, 0.668), (-0.4, 0.69), (-0.95, 0.72), (-1.6, 0.8), (-2.1, 0.885)][::-1])
    lower = along([(0.98, 0.648), (0.4, 0.6), (-0.3, 0.565), (-0.8, 0.55), (-0.96, 0.548)][::-1])
    xs = [0.98 - i * 0.097 for i in range(33)]
    grid = []
    for x in xs:
        x = max(x, -2.1)
        lo = lower(x) if x > -0.94 else 0.52
        hi = upper(x)
        # over the wheel it follows the arch
        dx = x + AXLE
        if abs(dx) < ARCH + 0.03:
            lo = max(lo, HUB - 0.03 + math.sqrt(max((ARCH + 0.03) ** 2 - dx * dx, 0)))
        lo = min(lo, hi - 0.002)
        grid.append([S.side(x, lo + (hi - lo) * k / 4, 0.0035)[0] for k in range(5)])
    ob = sheet('sweep', grid, M['carcream'], smooth=50)
    if sum(p.normal.y for p in ob.data.polygons) > 0:
        ob.data.flip_normals()
    both(P, ob, fine=1.1)
    # spears of chrome along both its edges, meeting at the point
    up = [S.side(max(x, -2.1), upper(max(x, -2.1)), 0.003) for x in xs]
    lead = [S.side(x, 0.65, 0.003) for x in (1.98, 1.85, 1.7, 1.5, 1.3, 1.12)]
    both(P, ribbon('spear', lead + up, 0.03, M['chrome'], 0.012), fine=0.7)
    low = [S.side(x, lower(x), 0.003) for x in xs if x > -0.93]
    both(P, ribbon('spear', low, 0.018, M['chrome'], 0.009), fine=0.6)
    # the rocker, in ribbed steel between the wheels
    both(P, ribbon('rocker', [S.side(x, 0.345, 0.002) for x in (0.93, 0.6, 0.2, -0.2, -0.6, -0.92)], 0.06, M['chrome'], 0.008), fine=0.7)
    # seams of the door, its handle, and the house's atom in chrome on it
    seam = lambda pts: both(P, ribbon('seam', pts, 0.007, M['ink']), fine=0.3)
    seam([S.side(0.46 + 0.05 * (z - 0.4), z, 0.0045) for z in (0.4, 0.5, 0.6, 0.7, 0.8, 0.84)])
    seam([S.side(-0.72 - 0.04 * (z - 0.4), z, 0.0045) for z in (0.4, 0.5, 0.6, 0.7, 0.8, 0.84)])
    seam([S.side(x, 0.392, 0.0045) for x in (0.46, 0.1, -0.3, -0.72)])
    q, n = S.side(-0.55, 0.775, 0.004)
    both(P, tube('handle', [q + Vector((-0.06, 0, 0)), q + n * 0.028 + Vector((-0.045, 0, 0)), q + n * 0.03 + Vector((0.05, 0, 0)), q + Vector((0.065, 0, 0))], 0.008, M['chrome'], 7), fine=0.6)
    q, n = S.side(-0.12, 0.485, 0.006)
    turn = Vector((0, -1, 0)).rotation_difference(n).to_matrix().to_4x4()
    for k in range(3):
        ring = [Matrix.Rotation(k * math.pi / 3, 3, 'Y') @ Vector((math.cos(TAU * i / 20) * 0.098, 0, math.sin(TAU * i / 20) * 0.034)) for i in range(20)]
        ob = tube('orbit', ring, 0.0042, M['chrome'], 5, closed=True)
        ob.data.transform(Matrix.Translation(q + n * 0.002 * k) @ turn)
        both(P, ob, fine=0.5)
    ob = ball('nucleus', 0.02, M['red'], 12, 8)
    ob.data.transform(Matrix.Translation(q + n * 0.004))
    both(P, ob, fine=0.5)


def nose(P, M, S):
    # headlamps, each in a chrome bowl under a brow of the wing: far enough out for the nose to stay behind the glass
    y = -0.575
    for part, layer in ((lathe('bezel', [(0.095, 0.0), (0.1, 0.035), (0.118, 0.045), (0.136, 0.03), (0.143, 0.0), (0.14, -0.12), (0.12, -0.2)], M['chrome'], 30), None),
                        (lathe('lens', [(0, 0.047), (0.03, 0.045), (0.065, 0.034), (0.097, 0.01)], M['opal'], 24), 'car_head'),
                        (lathe('brow', [(0.139, -0.14), (0.15, 0.02), (0.152, 0.05), (0.146, 0.056), (0.139, 0.04)], M['carpaint'], 20, arc=math.pi * 1.04), None)):
        if part.name.startswith('brow'):
            part.data.transform(Matrix.Rotation(math.pi / 2 - math.pi * 0.02 - math.pi / 2, 4, 'Z'))
        # the axis of a turned thing is Z: lay it along the nose, its upper half on top
        part.data.transform(Matrix.Translation((2.148, y, 0.705)) @ Matrix.Rotation(math.pi / 2, 4, 'Y') @ Matrix.Rotation(math.pi / 2, 4, 'Z'))
        both(P, part, layer=layer, fine=0.8)
    # the grin: a mouth in a chrome lip, with teeth
    w, h, r, zc = MOUTH
    P.add(tube('lips', [S.front(y, zc + z, 0.002)[0] for y, z in rrect(w + 0.02, h + 0.02, r + 0.01, 8)], 0.0195, M['chrome'], 8, closed=True), fine=0.8)
    deep = lambda y, z: S.front(y, zc + z)[0] - Vector((0.03, 0, 0))
    for k in range(3):
        z = (k - 1) * 0.046
        half = w / 2 - (0.012 if k == 1 else 0.034)
        P.add(tube('bar', [deep(half * t, z) for t in (-1, -0.8, -0.6, -0.3, 0, 0.3, 0.6, 0.8, 1)], 0.0085, M['chrome'], 6), fine=0.6)
    for k in range(11):
        y = -0.4 + k * 0.08
        P.add(box('tooth', (0.024, 0.02, h - 0.02), M['chrome'], 0.008, 2), deep(y, 0) + Vector((0.004, 0, -(h - 0.02) / 2)), fine=0.6)
    # bumper: it wraps round the corners, and carries two bullets
    path = [(1.74, -0.845, 0.405), (1.96, -0.835, 0.41), (2.13, -0.76, 0.415), (2.24, -0.6, 0.42), (2.29, -0.3, 0.42), (2.3, 0, 0.42), (2.29, 0.3, 0.42), (2.24, 0.6, 0.42), (2.13, 0.76, 0.415), (1.96, 0.835, 0.41), (1.74, 0.845, 0.405)]
    P.add(bumper(path, M['chrome']), fine=0.9)
    P.add(lathe('bullet', [(0, 0.17), (0.018, 0.162), (0.04, 0.125), (0.06, 0.07), (0.068, 0.02), (0.07, -0.05)], M['chrome'], 20), (2.3, -0.36, 0.44), (0, math.pi / 2, 0), fine=0.7)
    P.add(lathe('bullet', [(0, 0.17), (0.018, 0.162), (0.04, 0.125), (0.06, 0.07), (0.068, 0.02), (0.07, -0.05)], M['chrome'], 20), (2.3, 0.36, 0.44), (0, math.pi / 2, 0), fine=0.7)
    P.add(box('apron', (0.1, 1.2, 0.09), M['carpaint'], 0.02, 1), (2.13, 0, 0.33), fine=0.6)
    # bonnet: its seams, a spine of chrome, and a rocket at the end of it
    for s in (-1, 1):
        # (a seam bends where the skin does, or it would sink into it)
        P.add(ribbon('seam', [S.top(x, s * (0.5 - 0.03 * (x - 0.75)), 0.0025) for x in (0.78, 0.85, 1.1, 1.35, 1.55, 1.75, 1.86)], 0.007, M['ink']), fine=0.3)
    P.add(ribbon('seam', [S.top(0.77, y, 0.0025) for y in ACROSS], 0.007, M['ink']), fine=0.3)
    P.add(ribbon('spine', [S.top(x, 0, 0.001) for x in (0.8, 0.95, 1.05)] , 0.02, M['chrome'], 0.007), fine=0.6)
    P.add(ribbon('spine', [S.top(x, 0, 0.001) for x in (1.62, 1.75, 1.9, 2.0, 2.06)], 0.022, M['chrome'], 0.008), fine=0.6)
    q, _ = S.top(1.8, 0)
    R = Matrix.Translation(q + Vector((0, 0, 0.045))) @ Matrix.Rotation(math.pi / 2 - 0.06, 4, 'Y')
    ob = lathe('rocket', [(0, 0.23), (0.008, 0.21), (0.02, 0.15), (0.026, 0.08), (0.024, 0.0), (0.014, -0.07), (0.018, -0.09), (0, -0.09)], M['chrome'], 16)
    ob.data.transform(R)
    P.add(ob, fine=0.8)
    for a in (0, math.pi):
        ob = plate('wing', [(0.0, 0.06), (0.11, -0.1), (0.1, -0.12), (0.0, -0.07)], 0.007, M['chrome'], 0.002, seg=1)
        ob.data.transform(R @ Matrix.Rotation(a + math.pi / 2, 4, 'Z'))
        P.add(ob, fine=0.5)
    ob = box('foot', (0.09, 0.016, 0.05), M['chrome'], 0.006, 1)
    P.add(ob, q + Vector((-0.01, 0, -0.012)), fine=0.4)


def bumper(path, mat):
    """A bar of chrome with a flat face and rounded edges, bent round the car."""
    p = spline(path, 4)
    prof = [(0.0, -0.075), (0.03, -0.062), (0.05, -0.03), (0.056, 0.0), (0.05, 0.03), (0.03, 0.062), (0.0, 0.075), (-0.018, 0.05), (-0.018, -0.05)]
    bm = bmesh.new()
    rings = []
    for i, q in enumerate(p):
        t = (p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]).normalized()
        out = t.cross(Vector((0, 0, 1))).normalized()
        # it tapers toward its ends
        k = min(1.0, 0.45 + 0.55 * min(i, len(p) - 1 - i) / 5)
        rings.append([bm.verts.new(q + out * o * k + Vector((0, 0, u * k))) for o, u in prof])
    for a, b in zip(rings, rings[1:]):
        for i in range(len(prof)):
            j = (i + 1) % len(prof)
            bm.faces.new((a[i], b[i], b[j], a[j]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    strips(Charts(bm), rings, True, 0.9)
    return new_object('bumper', bm, mat, 50)


def tail(P, M, S):
    # a lamp like a rocket's flame at the end of each fin
    y = -(WIDTH(-2.15) - 0.062)
    for part, layer in ((lathe('nacelle', [(0.0, -0.32), (0.02, -0.28), (0.05, -0.12), (0.064, 0.0), (0.07, 0.02), (0.072, 0.034), (0.066, 0.04)], M['chrome'], 22), None),
                        (lathe('flame', [(0, 0.15), (0.012, 0.142), (0.034, 0.1), (0.054, 0.05), (0.06, 0.034)], M['neonred'], 20), 'car_tail')):
        part.data.transform(Matrix.Translation((-2.2, y, 1.0)) @ Matrix.Rotation(-math.pi / 2, 4, 'Y'))
        both(P, part, layer=layer, fine=0.8)
    for z, r in ((0.8, 0.044), (0.69, 0.036)):
        for part, layer in ((lathe('ring', [(r + 0.012, -0.02), (r + 0.012, 0.012), (r, 0.018)], M['chrome'], 20), None), (lathe('lens', [(0, 0.03), (r * 0.6, 0.026), (r, 0.014)], M['neonred'], 16), 'car_tail')):
            part.data.transform(Matrix.Translation((-2.2, y + 0.012, z)) @ Matrix.Rotation(-math.pi / 2, 4, 'Y'))
            both(P, part, layer=layer, fine=0.6)
    path = [(-1.78, 0.85, 0.42), (-1.98, 0.84, 0.42), (-2.17, 0.77, 0.42), (-2.29, 0.6, 0.42), (-2.33, 0.3, 0.42), (-2.34, 0, 0.42), (-2.33, -0.3, 0.42), (-2.29, -0.6, 0.42), (-2.17, -0.77, 0.42), (-1.98, -0.84, 0.42), (-1.78, -0.85, 0.42)]
    P.add(bumper(path, M['chrome']), fine=0.8)
    for s in (-1, 1):
        P.add(lathe('pipe', [(0.03, 0.0), (0.03, 0.14), (0.036, 0.15), (0.036, 0.165), (0.027, 0.165), (0.026, 0.08), (0, 0.08)], M['chrome'], 18), (-2.24, s * 0.52, 0.3), (0, -math.pi / 2, 0), fine=0.5)
        P.add(lathe('guard', [(0, 0.1), (0.02, 0.096), (0.036, 0.07), (0.04, 0.0), (0.04, -0.09), (0.03, -0.12)], M['chrome'], 14), (-2.375, s * 0.3, 0.43), fine=0.5)
    # the boot: its lid's seams, a chrome handle, the number plate
    P.add(ribbon('seam', [S.top(-0.99, y, 0.0025) for y in ACROSS], 0.007, M['ink']), fine=0.3)
    for s in (-1, 1):
        P.add(ribbon('seam', [S.top(x, s * 0.5, 0.0025) for x in (-1.0, -1.05, -1.25, -1.45, -1.65, -1.85, -2.0, -2.08)], 0.007, M['ink']), fine=0.3)
    P.add(ribbon('spine', [S.top(x, 0, 0.001) for x in (-1.25, -1.5, -1.75, -1.95, -2.08)], 0.024, M['chrome'], 0.009), fine=0.6)
    x = -2.236
    P.add(plate('mount', rrect(0.36, 0.16, 0.02, 3), 0.014, M['chrome'], 0.004, seg=1), (x - 0.012, 0, 0.6), (0, 0, -math.pi / 2), fine=0.6)
    P.add(plate('number', rrect(0.33, 0.13, 0.014, 2), 0.003, M['mustard'], 0), (x - 0.0145, 0, 0.6), (0, 0, -math.pi / 2), fine=0.8)
    P.add(text('digits', 'P1ZZA', 0.098, M['ink'], RIGHTEOUS, 0.0012), (x - 0.0155, 0, 0.6), (0, 0, -math.pi / 2), fine=0.5)
    q, _ = S.top(-1.55, 0.56)
    P.add(tube('aerial', [q, q + Vector((-0.02, 0, 0.3)), q + Vector((-0.12, 0, 0.92))], lambda t: 0.006 - 0.0035 * t, M['chrome'], 5), fine=0.3)
    P.add(ball('knob', 0.014, M['mustard'], 10, 6), q + Vector((-0.12, 0, 0.93)), fine=0.3)
    P.add(lathe('foot', [(0.024, 0.0), (0.018, 0.016), (0.007, 0.03)], M['chrome'], 12), q, fine=0.3)


def cabin(P, M, S):
    x0, x1, half = TUB
    # one bench across, pleated, with red piping round it and in every fold
    def pleats(name, w, rows, n):
        """`rows` are places (x, z) up the middle of the cushion; it is pressed into `n` pleats across its width."""
        # over one pleat: where, how far out it swells there; the fold between two is a round of piping
        over = [(0.0, 0.3), (0.075, 0.0), (0.28, 0.85), (0.5, 1.0), (0.72, 0.85), (0.925, 0.0)]
        across = [(p + t, puff) for p in range(n) for t, puff in over][1:]
        grid = []
        for i, (x, z, k) in enumerate(rows):
            a, b = rows[max(i - 1, 0)], rows[min(i + 1, len(rows) - 1)]
            d = Vector((b[0] - a[0], 0, b[1] - a[1])).normalized()
            out = Vector((-d.z, 0, d.x))
            edge = lambda t: min(1.0, min(t, n - t) / 0.75)
            grid.append([Vector((x, (t / n - 0.5) * w, z)) + out * (0.02 * puff * k - 0.03 * (1 - edge(t)) ** 2) for t, puff in across])
        ob = sheet(name, grid, M['carcream'], smooth=60)
        ob.data.materials.append(M['carhide'])
        for p in ob.data.polygons:
            p.material_index = int(p.index % (len(across) - 1) % len(over) in (4, 5))
        if sum(p.normal.z + p.normal.x for p in ob.data.polygons) < 0:
            ob.data.flip_normals()
        return ob
    seat = [(-0.02, 0.7, 0), (0.0, 0.76, 0.3), (-0.02, 0.81, 1), (-0.15, 0.825, 1), (-0.35, 0.81, 1), (-0.5, 0.79, 1)]
    back = [(-0.47, 0.79, 1), (-0.52, 0.92, 1), (-0.565, 1.05, 1), (-0.6, 1.15, 1), (-0.63, 1.185, 0.4), (-0.67, 1.19, 0), (-0.72, 1.16, 0), (-0.76, 0.95, 0), (-0.8, 0.8, 0)]
    P.add(pleats('seat', half * 2 - 0.08, seat, 11), fine=1.0)
    P.add(pleats('back', half * 2 - 0.08, back, 11), fine=1.0)
    P.add(tube('piping', spline([(-0.6, -half + 0.06, 1.11), (-0.652, -half + 0.12, 1.2), (-0.655, 0, 1.206), (-0.652, half - 0.12, 1.2), (-0.6, half - 0.06, 1.11)], 5), 0.013, M['carhide'], 6), fine=0.6)
    for s in (-1, 1):
        P.add(box('bolster', (0.55, 0.05, 0.3), M['carhide'], 0.022, 2), (-0.25, s * (half - 0.06), 0.52), fine=0.5)
    P.add(box('shelf', (0.2, half * 2 - 0.1, 0.03), M['carhide'], 0.01, 1), (-0.84, 0, 0.84), fine=0.5)
    # the dash: a padded brow, a steel face with its dials, a glove box, a wireless
    P.add(loft('dash', [(-half + 0.03, 0.17, 0.12, 0.05), (half - 0.03, 0.17, 0.12, 0.05)], M['carpaint'], 4, axis='Y'), (0.5, 0, 0.885), fine=0.8)
    P.add(loft('brow', [(-half + 0.03, 0.2, 0.035, 0.016), (half - 0.03, 0.2, 0.035, 0.016)], M['carhide'], 3, axis='Y'), (0.485, 0, 0.955), fine=0.7)
    left = (0, 0, -math.pi / 2)                     # what looks back at the driver
    for y, r in ((-0.36, 0.058), (-0.24, 0.036), (-0.48, 0.036)):
        P.add(lathe('dial', [(r - 0.006, 0.002), (r - 0.004, 0.01), (r, 0.012), (r + 0.006, 0.006), (r + 0.007, 0.0)], M['chrome'], 20), (0.413, y, 0.885), (0, -math.pi / 2, 0), fine=0.5)
        P.add(cyl('face', r - 0.005, 0.002, M['ink'], 18), (0.414, y, 0.885), (0, -math.pi / 2, 0), fine=0.5)
        P.add(plate('needle', [(-0.0018, 0), (0.0018, 0), (0.0006, r * 0.75), (-0.0006, r * 0.75)], 0.001, M['neongold'], 0), (0.4105, y, 0.88), (0, 0, -math.pi / 2), fine=0.2)
    P.add(plate('grille', rrect(0.2, 0.05, 0.02, 3), 0.004, M['chrome'], 0.001, seg=1), (0.413, 0.0, 0.885), left, fine=0.5)
    for k in range(5):
        P.add(plate('slot', rrect(0.17, 0.004, 0.002, 1), 0.001, M['ink'], 0), (0.4115, 0.0, 0.869 + k * 0.008), left, fine=0.2)
    P.add(plate('glovebox', rrect(0.34, 0.075, 0.012, 2), 0.004, M['carcream'], 0.001, seg=1), (0.413, 0.36, 0.885), left, fine=0.5)
    P.add(cyl('latch', 0.009, 0.008, M['chrome'], 10), (0.411, 0.36, 0.905), (0, -math.pi / 2, 0), fine=0.3)
    # the wheel on its column, on the right as the web scene has it, with a ring for the horn
    P.add(tube('column', [(0.45, -0.36, 0.86), (0.31, -0.36, 1.03)], 0.02, M['carcream'], 10), fine=0.5)
    T = Matrix.Translation((0.3, -0.36, 1.04)) @ Matrix.Rotation(-0.88, 4, 'Y')
    for ob in (torus('steering', 0.168, 0.0125, M['carcream'], 32, 8), torus('horn', 0.105, 0.0045, M['chrome'], 26, 5), lathe('hub', [(0, 0.018), (0.02, 0.016), (0.036, 0.004), (0.04, -0.01)], M['chrome'], 18), box('spoke', (0.33, 0.024, 0.009), M['carcream'], 0.003, 1)):
        if ob.name.startswith('spoke'):
            ob.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Translation((0, 0, -0.008)))
        ob.data.transform(T)
        P.add(ob, fine=0.7)
    P.add(tube('gear', spline([(0.42, -0.02, 0.62), (0.3, -0.02, 0.8), (0.24, -0.02, 0.9)], 4), 0.007, M['chrome'], 6), fine=0.3)
    P.add(ball('knob', 0.022, M['red'], 12, 8), (0.236, -0.02, 0.912), fine=0.4)
    windscreen(P, M, S)
    # mirrors on both wings
    q, n = S.top(0.62, -0.735, 0.0)
    both(P, tube('stalk', [q, q + Vector((0.0, -0.01, 0.05)), q + Vector((-0.012, -0.03, 0.085))], 0.0065, M['chrome'], 6), fine=0.3)
    ob = lathe('mirror', [(0, -0.026), (0.03, -0.02), (0.05, -0.004), (0.054, 0.006), (0.048, 0.008), (0, 0.006)], M['chrome'], 20)
    ob.data.transform(Matrix.Translation(q + Vector((-0.015, -0.045, 0.125))) @ Matrix.Rotation(-math.pi / 2 - 0.1, 4, 'Y'))
    both(P, ob, fine=0.6)


def pane(t, up):
    """The windscreen: it leans back and wraps round at both ends. `t` runs from -1 to 1 across, `up` from 0 to 1."""
    y = t * (0.69 - 0.05 * up)
    x = 0.86 - 0.21 * abs(t) ** 2.4 - (0.25 - 0.06 * abs(t) ** 3) * up
    return Vector((x, y, 0.905 + 0.4 * up - 0.03 * abs(t) ** 3 * (1 - up)))


def windscreen(P, M, S):
    ts = [-1 + 2 * i / 20 for i in range(21)]
    grid = [[pane(t, u) for t in ts] for u in (0.0, 0.5, 1.0)]
    ob = sheet('glass', grid, M['glassdark'], smooth=80)
    if sum(p.normal.x for p in ob.data.polygons) < 0:
        ob.data.flip_normals()
    ob['nobake'] = 1
    P.add(ob, layer='car_glass')
    P.add(tube('frame', [pane(t, 1.0) + Vector((0, 0, 0.006)) for t in ts], 0.0125, M['chrome'], 7), fine=0.7)
    P.add(tube('frame', [pane(t, 0.0) + Vector((0, 0, -0.004)) for t in ts], 0.011, M['chrome'], 6), fine=0.6)
    for s in (-1, 1):
        P.add(tube('pillar', [pane(s, u) for u in (-0.05, 0.3, 0.7, 1.02)], 0.0145, M['chrome'], 7), fine=0.6)
    P.add(tube('stalk', [pane(0, 1.0) + Vector((-0.005, 0, 0)), pane(0, 1.0) + Vector((-0.05, 0, -0.035))], 0.005, M['chrome'], 5), fine=0.3)
    P.add(plate('mirror', rrect(0.2, 0.05, 0.022, 4), 0.014, M['chrome'], 0.004, seg=1), pane(0, 1.0) + Vector((-0.062, 0, -0.045)), (0, 0, -math.pi / 2), fine=0.5)
    for s in (-1, 1):
        a = pane(s * 0.2, 0.0) + Vector((0.012, 0, 0.004))
        b = pane(s * 0.2 + 0.4 * s, 0.13) + Vector((0.012, 0, 0.0))
        P.add(tube('wiper', [a, a.lerp(b, 0.5) + Vector((0.006, 0, 0.004)), b], 0.004, M['chrome'], 5), fine=0.2)


def wheel(P, M):
    """One wheel, its face toward -Y, round its own hub. The site puts it on all four, turned about on the left."""
    W = Prop('wheel', layer='car_wheel')
    r = WHEEL
    side = [(0.205, 0.06), (0.215, 0.074), (0.24, 0.086), (0.27, 0.087), (0.298, 0.078), (0.316, 0.062)]
    lay = lambda ob, fine=0.8: (ob.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X')), W.add(ob, fine=fine))
    lay(lathe('wall', side[:2] + [(0.228, 0.082)], M['rubber'], 36, 60))
    lay(lathe('white', [(0.228, 0.082), (0.24, 0.0868), (0.262, 0.0878), (0.28, 0.0855)], M['whitewall'], 36, 60))
    lay(lathe('wall', [(0.28, 0.0855), (0.3, 0.077), (0.316, 0.062), (0.326, 0.05)], M['rubber'], 36, 60))
    # the tread: ribs with grooves between them
    ribs = []
    for k in range(5):
        a, b = 0.05 - k * 0.0204, 0.05 - k * 0.0204 - 0.0154
        ribs += [(r - 0.006 if k else 0.326, a), (r, a - 0.001), (r, b + 0.001), (r - 0.006 if k < 4 else 0.326, b)]
    lay(lathe('tread', ribs, M['rubber'], 36, 30))
    lay(lathe('wall', [(0.326, -0.05), (0.316, -0.062), (0.298, -0.078), (0.27, -0.087), (0.24, -0.084), (0.21, -0.07), (0.205, -0.05)], M['rubber'], 36, 60), 0.5)
    lay(lathe('dish', [(0.0, -0.03), (0.16, -0.03), (0.2, -0.055), (0.207, -0.05)], M['iron'], 24), 0.4)
    # the rim, and a hub cap with a dozen fins round a red heart
    lay(lathe('rim', [(0.206, 0.062), (0.213, 0.074), (0.207, 0.08), (0.198, 0.07), (0.186, 0.052), (0.176, 0.05)], M['chrome'], 36))
    lay(lathe('cap', [(0.178, 0.05), (0.172, 0.062), (0.15, 0.072), (0.1, 0.078), (0.072, 0.08), (0.06, 0.09), (0.05, 0.092)], M['chrome'], 36))
    for k in range(12):
        ob = box('fin', (0.012, 0.085, 0.012), M['chrome'], 0.004, 1)
        ob.data.transform(Matrix.Rotation(TAU * k / 12, 4, 'Z') @ Matrix.Translation((0, 0.12, 0.066)) @ Matrix.Rotation(-0.1, 4, 'X'))
        lay(ob, 0.5)
    lay(lathe('heart', [(0.05, 0.092), (0.045, 0.1), (0.026, 0.108), (0, 0.11)], M['red'], 24))
    lay(cyl('valve', 0.004, 0.02, M['ink'], 6), 0.2)
    W.parts[-1].data.transform(Matrix.Translation((0.195, -0.06, 0)))
    return W


def parcel(P, M, S):
    """The pizza that is being delivered: a carton on the bonnet. The lid is the site's to open."""
    T = Matrix.Translation((1.32, 0, 0.918)) @ Matrix.Rotation(0.0, 4, 'Z')
    for ob in (box('tray', (0.5, 0.5, 0.006), M['kraft'], 0, 1),
               *[box('wall', (0.5, 0.006, 0.1), M['kraft'], 0) for _ in range(4)]):
        P.add(ob, (1.32, 0, 0.918))
    for k, ob in enumerate(P.parts[-4:]):
        ob.matrix_world = P.frame @ T @ Matrix.Rotation(k * math.pi / 2, 4, 'Z') @ Matrix.Translation((0, -0.247, 0))
    # in it, for whoever opens it, a pizza of the house
    P.add(lathe('crust', [(0.0, 0.026), (0.19, 0.026), (0.205, 0.036), (0.222, 0.036), (0.232, 0.02), (0.225, 0.007)], M['stone2'], 30), (1.32, 0, 0.918), fine=0.7)
    P.add(cyl('cheese', 0.202, 0.003, M['mustard'], 30), (1.32, 0, 0.9455), fine=0.7)
    for k in range(9):
        a, q = k * 2.4, 0.055 + 0.0135 * k
        P.add(cyl('round', 0.026, 0.004, M['red'], 12), (1.32 + math.cos(a) * q, math.sin(a) * q, 0.948), fine=0.4)
    L = P.limb('car_lid', (1.32 - 0.25, 0, 0.918 + 0.103))
    L.add(box('lid', (0.508, 0.508, 0.006), M['kraft'], 0), (0.25, 0, 0))
    for y, w, a in ((-0.251, 0.5, 0), (0.251, 0.5, 0)):
        L.add(box('flap', (w, 0.005, 0.06), M['kraft'], 0), (0.25, y, -0.058), fine=0.6)
    L.add(box('flap', (0.005, 0.5, 0.06), M['kraft'], 0), (0.501, 0, -0.058), fine=0.6)
    # the house's name goes on top of it, to be read from in front of the car
    P.place('lid', (1.32, 0, 1.0278), Matrix(((0, 0, -1), (1, 0, 0), (0, -1, 0))).to_euler(), 0.46, 0.46)
