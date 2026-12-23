"""
The roof: a slab swept up toward the street, with rounded corners and a band of enamel, neon and chrome
round its edge. Under it the boards of the porch with their lamps, on it all that keeps a diner running:
the oven's flue, a ventilator, the cooler and the solar panels. The slab keeps the web scene's place:
tipped 0.16 rad about x at (3.55, 0.4), see src/scene/Building.tsx.
"""
import math
from mathutils import Matrix, Vector
from kit import TAU, Line, Prop, box, fillet, lathe, plate, rrect, sheet, spline, sweep, torus, tube

TILT = -0.16
MID = (0, 3.55, 0.4)
HALF = 0.11                                  # half the slab's thickness
EDGE, FRONT, BACK = 5.2, 3.70, 3.46          # the slab's outline, measured along it from the middle
ROUND = 0.62


def along(z):
    """How far down the slab a place of the web scene is."""
    return (z - MID[2]) / math.cos(TILT)


def top_y(z):
    """The upper side of the slab over a place of the web scene."""
    return MID[1] + HALF / math.cos(TILT) - (z - MID[2]) * math.tan(TILT)


def slab(name, layer='front'):
    P = Prop(name, MID, layer=layer)
    P.frame = P.frame @ Matrix.Rotation(TILT, 4, 'X')
    return P


def outline(inset=0.0, n=8):
    """The slab seen from above, from the middle of its back edge round by the left: what is outside is on the right hand."""
    x, f, b, r = EDGE - inset, FRONT - inset, BACK - inset, ROUND - inset
    return fillet([(0, b), (-x, b), (-x, -f), (x, -f), (x, b), (0, b)], [0.3, r, r, 0.3], n)


def width_at(y, inset=0.0):
    """How far the slab reaches to either side, `y` along it (its front corners are round)."""
    x, f, r = EDGE - inset, FRONT - inset, ROUND - inset
    d = -y - (f - r)
    return x if d <= 0 else x - r + math.sqrt(max(r * r - d * d, 0))


def build(M):
    P = slab('roof')
    line = Line(outline(), 2.6)
    # the edge, from the top down: a chrome lip, red enamel with a rib, the neon in its groove, cream, and a chrome drip
    P.add(sweep('lip', line, [(-0.13, HALF), (-0.1, 0.17), (-0.075, 0.212), (-0.03, 0.232), (0.012, 0.226), (0.034, 0.206), (0.034, 0.188), (0.018, 0.18)], M['chrome']))
    P.add(sweep('band', line, [(0.018, 0.182), (0.018, 0.118), (0.03, 0.112), (0.03, 0.094), (0.018, 0.088), (0.018, 0.024), (0.012, 0.018)], M['red']))
    P.add(sweep('groove', line, [(0.012, 0.018), (-0.04, 0.012), (-0.046, 0.0), (-0.046, -0.046), (-0.04, -0.058), (0.012, -0.064)], M['reflector']))
    P.add(sweep('band', line, [(0.012, -0.064), (0.018, -0.07), (0.018, -0.15), (0.0, -0.17)], M['cream']))
    P.add(sweep('drip', line, [(0.0, -0.166), (0.02, -0.172), (0.028, -0.19), (0.022, -0.212), (0.0, -0.222), (-0.026, -0.218), (-0.04, -0.2)], M['chrome']))
    P.add(sweep('lining', line, [(-0.04, -0.204), (-0.052, -HALF)], M['soffit']), fine=0.5)
    a, b = line.long * 0.215, line.long * 0.785
    glass = P.add(tube('neon', [line.at(s, -0.004, -0.023) for s in line.cut(a, b)], 0.0135, M['neonmint'], 8), layer='live_edge')
    glass['i'] = 0
    for k in range(27):
        s = a + (b - a) * (k + 0.5) / 27
        P.add(box('clip', (0.016, 0.05, 0.034), M['chrome'], 0.003, 1), line.at(s, -0.026, -0.04), (0, 0, math.atan2(line.at(s + 0.01).y - line.at(s).y, line.at(s + 0.01).x - line.at(s).x)), fine=0.4)

    top(P, M)
    porch(P, M, line)
    flue(P, M)
    vents(P, M)
    fan(M)
    panels(P, M)


def strip(P, name, x, y0, y1, z, w, h, mat, fine=1.0, along_x=False):
    """A bar lying on the slab, along it or across it."""
    size = (y1 - y0, w, h) if along_x else (w, y1 - y0, h)
    at = ((y0 + y1) / 2, x, z) if along_x else (x, (y0 + y1) / 2, z)
    return P.add(box(name, size, mat, min(w, h) * 0.22, 1), at, fine=fine)


def top(P, M):
    # one sheet with standing seams that run down the slope
    ring = outline(0.11)[:-1]
    sheet = plate('sheet', ring, 0.004, M['roofing'], 0)
    P.add(sheet, (0, 0, HALF), (-math.pi / 2, 0, 0), fine=0.55)
    n = 21
    for i in range(n):
        x = -4.9 + 9.8 * i / (n - 1)
        # as long as the round corners leave it
        f = FRONT - 0.13
        while width_at(-f, 0.13) < abs(x) + 0.02:
            f -= 0.02
        strip(P, 'seam', x, -f, BACK - 0.14, HALF + 0.002, 0.03, 0.042, M['roofing'], 0.5)


def porch(P, M, line):
    # the boards under the overhang, round the room's outer walls
    room_x, room_f, room_b = 4.3, along(2.9), along(-2.8)
    ring = [(x, -y) for x, y in outline(0.05)[:-1]]
    hole = [(-room_x, room_f), (-room_x, room_b), (room_x, room_b), (room_x, room_f)]
    down = (math.pi / 2, 0, 0)
    lamps = [[(x + math.cos(TAU * i / 20) * 0.086, along(LAMP_Z) + math.sin(TAU * i / 20) * 0.086) for i in range(20)] for x in LAMPS]
    P.add(plate('boards', ring, 0.004, M['soffit'], 0, [hole, *lamps]), (0, 0, -HALF), down, fine=0.9)
    z = -HALF - 0.0045
    y = -room_f - 0.07
    while y > -FRONT + 0.12:
        w = width_at(y, 0.09)
        P.add(plate('joint', [(-w, -0.004), (w, -0.004), (w, 0.004), (-w, 0.004)], 0.0005, M['groove'], 0), (0, y, z), down, fine=0.25)
        y -= 0.115
    for s in (-1, 1):
        for k in range(6):
            x = s * (room_x + 0.09 + k * 0.125)
            P.add(plate('joint', [(-0.004, room_b), (0.004, room_b), (0.004, room_f), (-0.004, room_f)], 0.0005, M['groove'], 0), (x, 0, z), down, fine=0.25)
    # a trim where the boards meet the walls
    for a, b in (((-room_x - 0.02, -room_f - 0.012), (room_x + 0.02, -room_f - 0.012)),):
        P.add(box('trim', (b[0] - a[0], 0.03, 0.03), M['cream'], 0.006, 1), ((a[0] + b[0]) / 2, a[1], z - 0.026), fine=0.6)
    # lamps let into the boards: a chrome ring, a white cone, a frosted disc
    for i, x in enumerate(LAMPS):
        at = (x, -along(LAMP_Z), -HALF)
        P.add(lathe('ring', [(0.082, 0.004), (0.084, -0.006), (0.094, -0.016), (0.108, -0.014), (0.116, -0.004), (0.116, 0.002)], M['chrome'], 28), at)
        P.add(lathe('cone', [(0.083, -0.004), (0.066, 0.03), (0.06, 0.05)], M['reflector'], 24), at, fine=0.7)
        P.add(lathe('disc', [(0, 0.028), (0.04, 0.03), (0.062, 0.036)], M['opal'], 20), at, layer='live_porch')
    # hooks for the bulbs strung along the front
    for i, x in enumerate(HOOKS):
        s = line_at_x(line, x)
        P.place(f'hook{i}', (x, -FRONT - 0.022, -0.243))
        P.add(tube('hook', [line.at(s, 0.012, -0.215), line.at(s, 0.014, -0.236), line.at(s, 0.022, -0.246), line.at(s, 0.03, -0.236)], 0.0035, M['iron'], 5), fine=0.3)


LAMPS = [-3.6, -2.15, -0.7, 0.75, 2.2, 3.65]
LAMP_Z = 3.45
HOOKS = [-4.35, -1.45, 1.45, 4.35]


def line_at_x(line, x):
    """Where along the front edge a place is."""
    best = min((abs(line.at(s).x - x) + (0 if line.at(s).y < 0 else 99), s) for s in [line.long * k / 900 for k in range(901)])
    return best[1]


def hook_at(x):
    """The bottom of a hook in the web scene."""
    P = slab('probe')
    return P.frame @ Vector((x, -FRONT - 0.022, -0.243))


FLUE = (-2.5, -1.8)


def flue(P, M):
    """The oven's chimney, straight up over the oven, held by three wires."""
    x, z = FLUE
    y = top_y(z)
    F = Prop('flue', (x, y, z), layer='front')
    # the flashing is cut to the slope
    F.add(lathe('flashing', [(0.36, -0.012), (0.34, 0.012), (0.24, 0.03), (0.21, 0.06), (0.2, 0.16), (0.192, 0.17)], M['zinc'], 24), (0, 0, 0), (TILT, 0, 0), fine=0.7)
    F.add(lathe('pipe', [(0.17, -0.1), (0.17, 0.62), (0.182, 0.625), (0.182, 0.665), (0.17, 0.67), (0.17, 1.24), (0.182, 1.245), (0.182, 1.285), (0.17, 1.29), (0.17, 1.52), (0.158, 1.52), (0.156, 1.2)], M['copper'], 28), fine=0.8)
    F.add(lathe('storm', [(0.2, 0.17), (0.215, 0.18), (0.2, 0.215), (0.172, 0.225)], M['zinc'], 24), fine=0.6)
    # the cap: a cone on four straps
    F.add(lathe('cap', [(0, 1.86), (0.03, 1.855), (0.27, 1.735), (0.285, 1.72), (0.28, 1.712), (0.262, 1.722), (0.02, 1.835), (0, 1.838)], M['zinc'], 28))
    for i in range(4):
        a = TAU * i / 4 + 0.4
        c, s = math.cos(a), math.sin(a)
        F.add(tube('strap', [(c * 0.176, s * 0.176, 1.42), (c * 0.18, s * 0.18, 1.56), (c * 0.2, s * 0.2, 1.68), (c * 0.215, s * 0.215, 1.76)], 0.009, M['zinc'], 5, flat=0.4), fine=0.5)
    ring = F.add(torus('collar', 0.178, 0.011, M['iron'], 24, 6), (0, 0, 1.05), fine=0.4)
    for a in (0.5, 2.6, 4.7):
        c, s = math.cos(a), math.sin(a)
        foot = Vector((c * 1.15, s * 1.15, -math.tan(-TILT) * s * 1.15 * 1.0))
        F.add(tube('wire', [(c * 0.19, s * 0.19, 1.05), foot], 0.004, M['iron'], 4), fine=0.2)
        F.add(box('eye', (0.05, 0.05, 0.05), M['iron'], 0.01, 1), foot - Vector((0, 0, 0.03)), fine=0.3)
    return ring


def vents(P, M):
    # the cooler: a louvred box on skids, with a drip tray and a pipe that goes in through the roof
    y = -along(-1.75)
    C = lambda ob, at, rot=(0, 0, 0), fine=0.8: P.add(ob, (3.35 + at[0], y + at[1], HALF + at[2]), rot, fine=fine)
    for s in (-1, 1):
        C(box('skid', (0.07, 1.0, 0.07), M['iron'], 0.008, 1), (s * 0.36, 0, 0), fine=0.4)
    C(box('case', (0.96, 0.9, 0.66), M['mint'], 0.03, 2), (0, 0, 0.07))
    C(box('lid', (1.02, 0.96, 0.05), M['cream'], 0.02, 2), (0, 0, 0.72))
    for side in range(4):
        a = side * math.pi / 2
        w, d = (0.76, 0.452) if side % 2 == 0 else (0.7, 0.482)
        c, s = math.cos(a), math.sin(a)
        put = lambda u, out, up: (u * c - (-out) * s, u * s + (-out) * c, up)
        C(plate('mesh', rrect(w, 0.46, 0.03, 2), 0.004, M['ink'], 0), put(0, d + 0.001, 0.39), (0, 0, a), fine=0.5)
        for k in range(7):
            C(box('louvre', (w - 0.02, 0.05, 0.008), M['mint'], 0.002, 1), put(0, d + 0.012, 0.19 + k * 0.064), (0.6, 0, a), fine=0.5)
    C(tube('pipe', spline([(-0.48, 0.1, 0.2), (-0.62, 0.1, 0.2), (-0.7, 0.1, 0.14), (-0.71, 0.1, -0.02)], 5), 0.024, M['copper'], 8), (0, 0, 0), fine=0.5)
    # a pipe that comes up through the roof and bends over, and a hatch
    P.add(lathe('boot', [(0.11, 0), (0.08, 0.02), (0.056, 0.09), (0.05, 0.1)], M['tar'], 16), (1.2, along(1.6) * -1, HALF), fine=0.5)
    P.add(tube('stack', spline([(0, 0, 0), (0, 0, 0.42), (0, -0.06, 0.52), (0, -0.16, 0.52), (0, -0.2, 0.46)], 5), 0.042, M['zinc'], 10), (1.2, along(1.6) * -1, HALF), fine=0.5)
    hy = -along(1.2)
    P.add(box('kerb', (0.74, 0.74, 0.16), M['zinc'], 0.012, 1), (-0.4, hy, HALF), fine=0.6)
    P.add(box('hatch', (0.82, 0.82, 0.05), M['zinc'], 0.02, 2), (-0.4, hy, HALF + 0.16), fine=0.7)
    P.add(tube('grip', [(-0.1, 0, 0), (-0.1, 0, 0.05), (0.1, 0, 0.05), (0.1, 0, 0)], 0.009, M['iron'], 6), (-0.4, hy - 0.3, HALF + 0.205), fine=0.4)


FAN = (1.05, -1.9)


def fan(M):
    """The ventilator's throat stands on the roof; its bladed ball turns in the wind."""
    x, z = FAN
    y = top_y(z)
    F = Prop('fan', (x, y, z), layer='front')
    F.add(lathe('flashing', [(0.34, -0.01), (0.32, 0.014), (0.22, 0.03), (0.19, 0.06), (0.185, 0.2)], M['zinc'], 24), (0, 0, 0), (TILT, 0, 0), fine=0.6)
    F.add(lathe('throat', [(0.185, 0.05), (0.185, 0.3), (0.2, 0.31), (0.2, 0.335), (0.15, 0.34)], M['zinc'], 28), fine=0.7)
    T = F.limb('live_fan', (0, 0, 0.35))
    n = 18
    for i in range(n):
        a = TAU * i / n
        rows = []
        for k in range(6):
            t = k / 5
            up = 0.36 * t
            r = 0.16 + 0.11 * math.sin(math.pi * (0.12 + 0.82 * t)) - 0.05 * t
            # every blade is a gore of the ball, turned a little out of it
            rows.append([(math.cos(a + d + t * 0.5) * (r + o), math.sin(a + d + t * 0.5) * (r + o), up) for d, o in ((0, -0.014), (0.2, 0.004), (0.36, 0.026))])
        T.add(sheet('blade', rows, M['zinc'], smooth=60), fine=0.7)
    T.add(lathe('crown', [(0, 0.41), (0.05, 0.405), (0.13, 0.38), (0.165, 0.355), (0.165, 0.34)], M['zinc'], 24))
    T.add(lathe('foot', [(0.19, 0.03), (0.2, 0.015), (0.19, 0)], M['zinc'], 24), fine=0.6)


def panels(P, M):
    """Two solar panels on a rack, tipped toward the noon sun."""
    cell = M['solar']
    y = -along(-1.35)
    for i, x in enumerate((-0.95, 0.1)):
        w, d = 0.98, 1.5
        at = Matrix.Translation((x, y, HALF + 0.3)) @ Matrix.Rotation(0.3, 4, 'X')
        def put(ob, q, rot=(0, 0, 0), fine=0.8, at=at):
            ob.data.transform(Matrix.Translation(q) @ Matrix.Rotation(rot[0], 4, 'X'))
            ob.data.transform(at)
            P.add(ob, fine=fine)
        put(box('frame', (w, d, 0.04), M['steel'], 0.006, 1), (0, 0, -0.02))
        for cx in range(4):
            for cy in range(6):
                put(plate('cell', rrect(0.215, 0.222, 0.028, 1), 0.002, cell, 0), (-0.335 + cx * 0.2233, -0.587 + cy * 0.2348, 0.0215), (-math.pi / 2, 0, 0), 0.5)
        for s in (-0.4, 0.4):
            put(box('rail', (0.04, d - 0.1, 0.04), M['zinc'], 0.004, 1), (s, 0, -0.06), fine=0.4)
        for s in (-0.4, 0.4):
            for v, h in ((-0.6, 0.08), (0.6, 0.44)):
                P.add(box('leg', (0.034, 0.034, h + 0.05), M['zinc'], 0.004, 1), (x + s, y + v * 0.95, HALF), fine=0.4)
