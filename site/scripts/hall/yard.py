"""
What stands about on the lot: the billboard, the signpost, the lamp on its pole, the road's own signs, and the
things nobody has put away. Whatever is written on them the site writes itself.
"""
import math
import random
from mathutils import Euler, Matrix, Vector
from kit import TAU, Prop, ball, box, cyl, lathe, loft, plate, rrect, sheet, spline, studs, torus, tube


def slats(P, M, w, h, n, mats, at, rot, thick=0.018, gap=0.012, fine=0.8, rnd=random.Random(3)):
    """A face of boards nailed side by side, `n` of them up its height."""
    bh = (h - gap * (n - 1)) / n
    R = Euler(rot).to_matrix()
    for k in range(n):
        z = k * (bh + gap)
        q = Vector((rnd.uniform(-0.003, 0.003), rnd.uniform(-0.002, 0.002), z))
        P.add(box('slat', (w, thick, bh), rnd.choice(mats), 0.003, 1), Vector(at) + R @ q, rot, fine=fine)


# ---- the billboard
BILL = ((9.2, 0, -0.6), -0.7)


def billboard(M):
    P = Prop('billboard', *BILL, layer='yard')
    wood = [M['wood1'], M['wood2'], M['wood3']]
    w, h, zc = 4.72, 2.72, 3.6
    z0 = zc - h / 2
    # what one sees is a frame of painted boards round the bill; behind it planks on battens
    for z in (z0 - 0.075, zc + h / 2 - 0.075):
        P.add(box('rail', (w + 0.3, 0.09, 0.15), M['cream'], 0.012, 1), (0, 0.045, z))
    for s in (-1, 1):
        P.add(box('stile', (0.15, 0.09, h + 0.15), M['cream'], 0.012, 1), (s * (w / 2 + 0.075), 0.045, z0 - 0.075))
        P.add(ball('knob', 0.075, M['red'], 14, 9), (s * (w / 2 + 0.075), 0.045, zc + h / 2 + 0.13), fine=0.6)
    slats(P, M, w, h, 9, wood, (0, 0.07, z0), (0, 0, 0), 0.03, 0.006, 0.5)
    # the bill itself, a sheet over all the boards: the site has the picture for it
    P.add(plate('bill', rrect(w, h, 0.004, 1), 0.006, M['cream'], 0), (0, 0.046, zc), layer='bill')
    P.place('bill', (0, 0.0445, zc), w=w, h=h)
    for x in (-2.0, -0.7, 0.7, 2.0):
        P.add(box('batten', (0.09, 0.07, h + 0.1), M['wood3'], 0.006, 1), (x, 0.12, z0 - 0.05), fine=0.5)
    # a skirt of lattice under it
    for k in range(17):
        x = -2.24 + k * 0.28
        P.add(box('lath', (0.05, 0.016, 0.42), M['cream'], 0.003, 1), (x, 0.03, z0 - 0.5), fine=0.5)
    P.add(box('lath', (w + 0.2, 0.02, 0.05), M['cream'], 0.004, 1), (0, 0.016, z0 - 0.47), fine=0.6)
    # two pairs of posts with braces between them
    for s in (-1, 1):
        for y, lean in ((0.2, 0.0), (1.15, 0.27)):
            top = z0 + (2.5 if y < 1 else 1.7)
            P.add(tube('post', [(s * 1.6, y, -0.05), (s * 1.6, y - lean * top / 1.27 * 0.9, top)], lambda t: 0.085 - 0.014 * t, M['wood3'], 9), fine=0.6)
            P.add(cyl('foot', 0.17, 0.09, M['concrete'], 14, 0.02), (s * 1.6, y, -0.02), fine=0.5)
    for a, b in (((-1.6, 0.24, 0.5), (1.6, 0.24, 2.05)), ((1.6, 0.27, 0.5), (-1.6, 0.27, 2.05))):
        P.add(tube('brace', [a, b], 0.03, M['wood2'], 6), fine=0.4)
    # a walk for whoever pastes the bills, and three lamps on long arms over it
    P.add(box('walk', (w - 0.1, 0.42, 0.035), M['wood2'], 0.005, 1), (0, -0.27, z0 - 0.17), fine=0.6)
    for x in (-1.9, 0, 1.9):
        P.add(tube('stay', [(x, 0.0, z0 - 0.42), (x, -0.44, z0 - 0.18)], 0.018, M['iron'], 6), fine=0.4)
    for i, x in enumerate((-1.5, 0.0, 1.5)):
        reach = 0.75
        top = zc + h / 2 + 0.05
        P.add(tube('arm', spline([(x, 0.0, top), (x, -0.12, top + 0.26), (x, -reach * 0.7, top + 0.3), (x, -reach, top + 0.16)], 6), 0.015, M['iron'], 7), fine=0.4)
        S = Matrix.Translation((x, -reach, top + 0.15)) @ Matrix.Rotation(0.62, 4, 'X')
        for ob, layer in ((lathe('shade', [(0.0, 0.03), (0.03, 0.03), (0.036, 0.0), (0.09, -0.03), (0.15, -0.09), (0.168, -0.13), (0.164, -0.135)], M['teal'], 24), None),
                          (lathe('inside', [(0.162, -0.133), (0.142, -0.09), (0.086, -0.04), (0.03, -0.014)], M['reflector'], 20), None),
                          (ball('bulb', 0.042, M['lampglass'], 12, 8), 'live_bill')):
            if layer:
                ob.data.transform(Matrix.Translation((0, 0, -0.085)))
            ob.data.transform(S)
            P.add(ob, layer=layer, fine=0.7)


# ---- the signpost
POST = ((-6.3, 0, 3.6), 0.35)
ARROWS = ('red', 'mustard', 'mint', 'cream', 'brassy', 'teal')


def arrow(w=1.42, h=0.3, r=0.03):
    """A board with a point at one end and a notch at the other, its middle a little right of the post."""
    x0 = -0.1
    return [(x0, -h / 2), (x0 + w - 0.17, -h / 2), (x0 + w, 0), (x0 + w - 0.17, h / 2), (x0, h / 2), (x0 + 0.09, 0)]


def signpost(M):
    P = Prop('signpost', *POST, layer='yard')
    P.frame = P.frame @ Matrix.Rotation(-0.03, 4, 'Y')
    P.add(tube('post', [(0, 0, -0.05), (0.004, 0.006, 1.3), (-0.006, 0, 2.6), (0, 0, 3.78)], lambda t: 0.082 - 0.018 * t, M['wood3'], 12), fine=0.9)
    # a heap of stones holds it
    rnd = random.Random(5)
    for k in range(15):
        a = TAU * k / 9 + rnd.uniform(-0.2, 0.2)
        far = 0.27 if k < 9 else 0.14
        s = rnd.uniform(0.09, 0.15) * (1 if k < 9 else 0.8)
        ob = box('rock', (s * 1.9, s * 1.5, s * 1.3), M[rnd.choice(('stone1', 'stone2', 'stone3', 'stone4'))], s * 0.45, 1)
        for v in ob.data.vertices:
            v.co += Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * s * 0.14
        P.add(ob, (math.cos(a) * far, math.sin(a) * far, -0.03 if k < 9 else 0.1), (rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), a), fine=0.7)
    for i, name in enumerate(ARROWS):
        z = 3.45 - i * 0.46
        side = 1 if i % 2 == 0 else -1
        turn = side * (0.35 + (i % 3) * 0.12)
        out = arrow()
        pts = out if side > 0 else [(-x, q) for x, q in out[::-1]]
        T = Matrix.Translation((0, 0, z)) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Rotation(-side * 0.03, 4, 'Y') @ Matrix.Translation((0, -0.088, 0))
        edge = 'cream' if name != 'cream' else 'red'
        for ob, y in ((plate('rim', pts, 0.028, M[edge], 0.005, seg=1), 0.004), (plate('face', shrink(pts, 0.018), 0.01, M[name], 0.003, seg=1), -0.004)):
            ob.data.transform(T @ Matrix.Translation((0, y, 0)))
            P.add(ob, layer='live_plate')['i'] = i
        q = T @ Matrix.Translation((side * 0.56, -0.0055, 0))
        P.place(f'plate{i}', q.translation, q.to_euler(), 1.02, 0.2)
        for x in (0.0,):
            for q in (-0.07, 0.07):
                ob = cyl('bolt', 0.014, 0.012, M['iron'], 8, 0.003)
                ob.data.transform(T @ Matrix.Translation((x, -0.004, q)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
                P.add(ob, fine=0.3)
    P.add(lathe('cap', [(0.02, 0.06), (0.05, 0.05), (0.09, 0.02), (0.095, 0.0), (0.07, -0.02)], M['iron'], 18), (0, 0, 3.8), fine=0.5)
    P.add(ball('globe', 0.115, M['globe'], 20, 12), (0, 0, 3.955), layer='live_globe', fine=0.6)
    P.add(torus('girdle', 0.117, 0.007, M['iron'], 20, 5), (0, 0, 3.955), (0, math.pi / 2, 0.4), fine=0.3)


def shrink(pts, d):
    """The outline of a convex-ish board, drawn in by `d` all round."""
    n = len(pts)
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    out = []
    for i in range(n):
        a, b, c = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        u, v = (b - a).normalized(), (c - b).normalized()
        s = 1 if area > 0 else -1
        nu, nv = Vector((-u.y, u.x)) * s, Vector((-v.y, v.x)) * s
        m = (nu + nv).normalized()
        out.append(tuple(b + m * (d / max(0.35, m.dot(nu)))))
    return out


# ---- the lamp on its pole
POLE = (8.5, 0, 6.5)


def pole(M):
    P = Prop('pole', POLE, layer='yard')
    P.frame = P.frame @ Matrix.Rotation(0.06, 4, 'Y').inverted()
    P.add(tube('pole', [(0, 0, -0.1), (0, 0, 2.5), (0, 0, 5.0)], lambda t: 0.118 - 0.03 * t, M['wood3'], 12))
    for z in (1.2, 1.55, 1.9, 2.25, 2.6):
        s = 1 if round(z * 100) % 70 == 50 else -1
        P.add(tube('step', [(s * 0.08, 0, z), (s * 0.24, 0, z), (s * 0.24, 0, z + 0.04)], 0.009, M['iron'], 5), fine=0.3)
    # the cross arm with its glass insulators, and the drum of a transformer
    P.add(box('arm', (1.5, 0.09, 0.1), M['wood2'], 0.01, 1), (0, 0, 4.62), fine=0.7)
    for x in (-0.66, -0.36, 0.36, 0.66):
        P.add(lathe('glass', [(0.012, 0.0), (0.012, 0.04), (0.034, 0.045), (0.036, 0.06), (0.022, 0.075), (0.034, 0.085), (0.032, 0.1), (0.014, 0.12), (0, 0.122)], M['teal'], 14), (x, 0, 4.72), fine=0.5)
    P.add(tube('stay', [(-0.5, 0, 4.62), (-0.07, 0, 4.2)], 0.012, M['iron'], 5), fine=0.3)
    P.add(tube('stay', [(0.5, 0, 4.62), (0.07, 0, 4.2)], 0.012, M['iron'], 5), fine=0.3)
    P.add(lathe('drum', [(0, 0.0), (0.12, 0.0), (0.135, 0.015), (0.135, 0.36), (0.142, 0.365), (0.142, 0.385), (0.12, 0.4), (0.0, 0.42)], M['zinc'], 22), (0.24, 0.0, 3.55), fine=0.7)
    # the lamp, on a bent pipe
    P.add(tube('neck', spline([(-0.06, 0, 4.36), (-0.3, 0, 4.6), (-0.56, 0, 4.66), (-0.62, 0, 4.5)], 6), 0.019, M['iron'], 7), fine=0.5)
    P.add(lathe('shade', [(0.03, 0.03), (0.045, 0.0), (0.09, -0.02), (0.18, -0.06), (0.25, -0.12), (0.262, -0.145), (0.257, -0.15)], M['teal'], 28), (-0.62, 0, 4.48))
    P.add(lathe('inside', [(0.255, -0.148), (0.24, -0.122), (0.17, -0.07), (0.04, -0.03)], M['reflector'], 24), (-0.62, 0, 4.48), fine=0.5)
    P.add(ball('bulb', 0.055, M['lampglass'], 14, 9), (-0.62, 0, 4.375), layer='live_street', fine=0.4)
    P.place('street', (-0.62, 0, 4.34))
    P.place('wire0', (-0.36, 0, 4.86))
    P.place('wire1', (0.36, 0, 4.86))


# ---- the road's signs
def road(M):
    P = Prop('roadsign', (9.5, 0, -6), -0.6, layer='yard')
    for s in (-1, 1):
        P.add(box('post', (0.055, 0.03, 3.0), M['zinc'], 0.004, 1), (s * 0.6, 0.05, -0.05), fine=0.5)
    ob = plate('plate', rrect(1.86, 0.96, 0.07, 4), 0.02, M['cream'], 0.004, seg=1)
    P.add(ob, (0, 0.03, 2.5), (0, -0.04, 0))
    P.add(plate('face', rrect(1.8, 0.9, 0.05, 4), 0.004, M['roadgreen'], 0), (0, 0.024, 2.5), (0, -0.04, 0))
    P.place('road', (0, 0.0225, 2.5), (0, -0.04, 0), 1.66, 0.78)
    for x, z in ((-0.5, 0.2), (0.3, -0.2), (0.6, 0.25)):
        P.add(cyl('hole', 0.026, 0.003, M['ink'], 9), (x, 0.022, 2.5 + z), (math.pi / 2, 0, 0), fine=0.3)
    # the shield of the highway, where the drive leaves it
    P = Prop('shield', (-11.2, 0, 9.6), 0.5, layer='yard')
    P.add(tube('post', [(0, 0.02, -0.05), (0.03, 0.03, 2.45)], 0.036, M['zinc'], 8), fine=0.5)
    half = [(0.0, 0.43), (0.1, 0.4), (0.2, 0.405), (0.285, 0.43), (0.375, 0.33), (0.37, 0.24), (0.395, 0.12), (0.4, 0.0), (0.36, -0.14), (0.27, -0.26), (0.13, -0.35), (0.0, -0.42)]
    ring = half + [(-x, z) for x, z in half[-2:0:-1]]
    P.add(plate('plate', ring, 0.016, M['ink'], 0.003, seg=1), (0.02, -0.02, 2.05), fine=0.9)
    P.add(plate('face', shrink(ring, 0.022), 0.004, M['cream'], 0), (0.02, -0.024, 2.05), fine=0.9)
    P.place('shield', (0.02, -0.0255, 2.05), w=0.66, h=0.66)


# ---- things nobody has put away
def drum(P, M, at, turn, mat, tilt=0.0, open_=False):
    prof = [(0.27, 0.03), (0.285, 0.0), (0.3, 0.004), (0.303, 0.02), (0.29, 0.035)]
    for z in (0.3, 0.59):
        prof += [(0.29, z - 0.03), (0.303, z - 0.018), (0.306, z), (0.303, z + 0.018), (0.29, z + 0.03)]
    prof += [(0.29, 0.86), (0.302, 0.868), (0.304, 0.884), (0.296, 0.892), (0.284, 0.886), (0.28, 0.862)]
    rot = (tilt, 0, turn)
    P.add(lathe('drum', prof, M[mat], 28), at, rot)
    P.add(cyl('lid', 0.281, 0.004, M[mat], 28), Vector(at) + Euler(rot).to_matrix() @ Vector((0, 0, 0.86)), rot, fine=0.8)
    P.add(cyl('bung', 0.034, 0.018, M['iron'], 10, 0.004), Vector(at) + Euler(rot).to_matrix() @ Vector((0.15, 0.06, 0.862)), rot, fine=0.4)


def tyre(P, M, at, rot, fine=0.8):
    """A bald tyre: its tread is worn to four shallow grooves."""
    out = []
    n = 16
    for i in range(n):
        a = TAU * i / n
        x, z = math.cos(a), math.sin(a)
        out.append((0.272 + (0.115 if x > 0 else 0.1) * (abs(x) ** 0.7) * (1 if x > 0 else -1), 0.112 * (abs(z) ** 0.62) * (1 if z > 0 else -1)))
    ring = out + [out[0]]
    P.add(lathe('tyre', ring, M['rubber'], 26, 50), at, rot, fine=fine)
    for z in (-0.045, 0.0, 0.045):
        P.add(lathe('groove', [(0.3885, z - 0.007), (0.3885, z + 0.007)], M['ink'], 26), at, rot, fine=0.3)


def crate(P, M, size, at, turn, rnd, lid=False, fine=0.9):
    """A box of boards on corner posts, with daylight between the boards."""
    w, d, h = size
    wood = [M['wood1'], M['wood2'], M['wood1']]
    T = Matrix.Translation(at) @ Matrix.Rotation(turn, 4, 'Z')

    def put(ob, q, a=0.0, f=fine):
        ob.data.transform(Matrix.Translation(q) @ Matrix.Rotation(a, 4, 'Z'))
        ob.data.transform(T)
        P.add(ob, fine=f)
    n = max(3, round(h / 0.15))
    g = 0.014
    bh = (h - g * (n - 1)) / n
    for side in range(4):
        a = side * math.pi / 2
        long, off = (w, d / 2) if side % 2 == 0 else (d - 0.04, w / 2)
        for k in range(n):
            out = Matrix.Rotation(a, 3, 'Z') @ Vector((rnd.uniform(-0.004, 0.004), -off + 0.01, k * (bh + g)))
            put(box('board', (long, 0.02, bh), rnd.choice(wood), 0.003, 1), out, a)
    for x in (-1, 1):
        for y in (-1, 1):
            put(box('corner', (0.05, 0.05, h - 0.01), M['wood3'], 0.004, 1), (x * (w / 2 - 0.045), y * (d / 2 - 0.045), 0.0), 0, 0.4)
    # battens over the ends
    for x in (-1, 1):
        put(box('batten', (0.075, 0.018, h + 0.004), M['wood3'], 0.004, 1), (x * (w / 2 - 0.045), -d / 2 - 0.009, 0), 0, 0.7)
    if lid:
        m = 5
        for k in range(m):
            bw = (d - 0.01 * (m - 1)) / m
            put(box('board', (w, bw, 0.02), rnd.choice(wood), 0.003, 1), (rnd.uniform(-0.005, 0.005), -d / 2 + bw / 2 + k * (bw + 0.01), h), 0)
    else:
        put(box('dark', (w - 0.05, d - 0.05, h * 0.62), M['ink'], 0), (0, 0, 0.01), 0, 0.2)
    return T


CRATES = ((8.3, 0, 1.9), -0.5)


def junk(M):
    P = Prop('drums', layer='yard')
    for at, turn, m in (((-5.75, 0.3), 0.4, 'teal'), ((-6.45, -0.1), 1.9, 'mustard'), ((-5.95, -0.75), 2.6, 'rusty')):
        drum(P, M, (at[0], -at[1], 0), turn, m)
    P = Prop('tyres', (-7.9, 0, 1.3), layer='yard')
    for x, y, z in ((0, 0, 0.112), (0.04, 0.03, 0.336), (-0.03, -0.02, 0.56)):
        tyre(P, M, (x, y, z), (0.0, 0.0, x * 9))
    tyre(P, M, (0.62, -0.1, 0.375), (0.3, 1.32, 0.35))
    rnd = random.Random(21)
    P = Prop('crates', *CRATES, layer='yard')
    crate(P, M, (0.8, 0.8, 0.66), (0, 0, 0), 0, rnd, True)
    crate(P, M, (0.62, 0.62, 0.5), (0.95, -0.1, 0), 0.3, rnd)
    crate(P, M, (0.56, 0.56, 0.44), (0.06, 0.04, 0.685), -0.25, rnd, True)
    # (on the middle of a board, not on the crack between two)
    P.place('stencil0', (0, -0.4075, 0.414), w=0.54, h=0.36)
    q = Matrix.Translation((0.06, 0.04, 0.685)) @ Matrix.Rotation(-0.25, 4, 'Z') @ Matrix.Translation((0, -0.2875, 0.22))
    P.place('stencil1', q.translation, q.to_euler(), 0.32, 0.24)
    # one of them is open, and it is not lying
    T = Matrix.Translation((0.95, -0.1, 0)) @ Matrix.Rotation(0.3, 4, 'Z')
    for k in range(20):
        row, col = divmod(k, 5)
        z = 0.46 if k < 16 else 0.53
        q = Vector((-0.2 + col * 0.1 + rnd.uniform(-0.012, 0.012) + (0.05 if row % 2 else 0), -0.19 + row * 0.125, z)) if k < 16 else Vector((-0.12 + (k - 16) * 0.1, rnd.uniform(-0.1, 0.1), z))
        r = rnd.uniform(0.056, 0.066)
        turn = (rnd.uniform(-0.5, 0.5), rnd.uniform(-0.5, 0.5), rnd.uniform(0, 6))
        rows = 7
        P.add(lathe('tomato', [(math.sin(math.pi * i / rows) * r, -math.cos(math.pi * i / rows) * r * 0.84 - (0.012 if i == rows else 0)) for i in range(rows + 1)], M['tomato'], 11, 80), T @ q, turn, fine=0.6)
        leaf = [((0.03 if i % 2 == 0 else 0.007) * math.sin(TAU * i / 10), (0.03 if i % 2 == 0 else 0.007) * math.cos(TAU * i / 10)) for i in range(10)]
        P.add(plate('leaf', leaf, 0.002, M['leaf'], 0), T @ q + Euler(turn).to_matrix() @ Vector((0, 0, r * 0.84)), (turn[0] - math.pi / 2, turn[1], turn[2]), fine=0.4)
    # the board that says whether one may come in
    P = Prop('openboard', (2.5, 0, 5.9), -0.25, layer='yard')
    for s in (1, -1):
        T = Matrix.Rotation(0 if s > 0 else math.pi, 4, 'Z') @ Matrix.Translation((0, -0.2, 0)) @ Matrix.Rotation(-0.2, 4, 'X')
        top = [(-0.37, 0.0), (-0.31, 0.0), (-0.31, 0.12), (0.31, 0.12), (0.31, 0.0), (0.37, 0.0), (0.37, 0.92), (0.3, 1.02), (0.15, 1.075), (0.0, 1.09), (-0.15, 1.075), (-0.3, 1.02), (-0.37, 0.92)]
        for ob in (plate('frame', top, 0.034, M['wood2'], 0.006, seg=1), plate('rim', rrect(0.66, 0.72, 0.05, 4), 0.012, M['red'], 0.003, seg=1), plate('face', rrect(0.61, 0.67, 0.035, 4), 0.004, M['cream'], 0)):
            up = {'frame': (0, 0, 0), 'rim': (0, -0.01, 0.58), 'face': (0, -0.012, 0.58)}[ob.name.split('.')[0]]
            ob.data.transform(T @ Matrix.Translation(up))
            P.add(ob, fine=0.9)
        q = T @ Matrix.Translation((0, -0.0135, 0.58))
        P.place('open0' if s > 0 else 'open1', q.translation, q.to_euler(), 0.58, 0.64)
    P.add(tube('hinge', [(-0.3, 0, 1.0), (0.3, 0, 1.0)], 0.01, M['iron'], 6), fine=0.3)
    P.add(tube('chain', spline([(-0.34, -0.14, 0.32), (-0.34, 0.0, 0.26), (-0.34, 0.14, 0.32)], 4), 0.005, M['iron'], 5), fine=0.2)


# ---- a pump, and a table in the shade
PUMP = ((-8.7, 0, 3.0), 0.55)


def pump(M):
    """An old petrol pump with a glass globe. The car has not needed it for years."""
    P = Prop('pump', *PUMP, layer='yard')
    P.add(plate('island', rrect(1.5, 0.86, 0.4, 8), 0.12, M['concrete'], 0.02, seg=2), (0, 0, 0.1), (-math.pi / 2, 0, 0))
    z = 0.1
    P.add(loft('case', [(z, 0.52, 0.42, 0.05), (z + 0.1, 0.52, 0.42, 0.05), (z + 0.115, 0.48, 0.38, 0.05), (z + 1.05, 0.48, 0.38, 0.05), (z + 1.3, 0.5, 0.4, 0.07), (z + 1.55, 0.44, 0.36, 0.1), (z + 1.62, 0.3, 0.26, 0.1)], M['red'], 4, (True, True), axis='Z'))
    P.add(plate('panel', rrect(0.38, 0.78, 0.03, 3), 0.01, M['cream'], 0.004, seg=1), (0, -0.196, z + 0.56))
    P.place('pump', (0, -0.1975, z + 0.56), w=0.33, h=0.72)
    P.add(lathe('dial', [(0, 0.012), (0.135, 0.012), (0.14, 0.02), (0.158, 0.026), (0.17, 0.012), (0.172, 0.0)], M['chrome'], 32), (0, -0.196, z + 1.26), (math.pi / 2, 0, 0))
    P.add(cyl('face', 0.137, 0.003, M['white'], 28), (0, -0.2085, z + 1.26), (math.pi / 2, 0, 0))
    for k in range(12):
        a = TAU * k / 12
        P.add(plate('tick', [(-0.003, 0.1), (0.003, 0.1), (0.003, 0.125), (-0.003, 0.125)], 0.001, M['ink'], 0), (0, -0.2135, z + 1.26), (0, a, 0), fine=0.3)
    P.add(plate('hand', [(-0.004, -0.02), (0.004, -0.02), (0.0015, 0.105), (-0.0015, 0.105)], 0.0015, M['red'], 0), (0, -0.2165, z + 1.26), (0, 0.9, 0), fine=0.3)
    P.add(lathe('neck', [(0.1, 0.0), (0.09, 0.02), (0.062, 0.04), (0.06, 0.09), (0.085, 0.1), (0.085, 0.115)], M['chrome'], 22), (0, 0, z + 1.6), fine=0.6)
    P.add(ball('globe', 0.2, M['globe'], 26, 16, 1.0), (0, 0, z + 1.9), layer='live_pump', fine=0.8)
    P.add(torus('band', 0.202, 0.012, M['red'], 30, 6), (0, 0, z + 1.9), (0, math.pi / 2, 0), fine=0.5)
    # the hose hangs from its hook in a long loop
    P.add(tube('hose', spline([(0.25, 0.0, z + 0.98), (0.36, -0.01, z + 0.86), (0.42, -0.02, z + 0.45), (0.36, -0.04, z + 0.2), (0.3, -0.07, z + 0.5), (0.285, -0.08, z + 1.0)], 7), 0.017, M['rubber'], 8), fine=0.6)
    P.add(tube('nozzle', spline([(0.285, -0.08, z + 0.98), (0.285, -0.08, z + 1.1), (0.3, -0.1, z + 1.17), (0.33, -0.16, z + 1.13)], 5), 0.015, M['brass'], 8), fine=0.6)
    P.add(box('hook', (0.03, 0.09, 0.05), M['iron'], 0.006, 1), (0.262, -0.07, z + 1.05), fine=0.4)
    P.add(studs('screw', [((s * 0.165, -0.2065, z + q), (0, -1, 0)) for s in (-1, 1) for q in (0.21, 0.56, 0.91)], 0.009, M['steel'], 6))


TABLE = (11.6, 0, 4.9)


def table(M):
    P = Prop('table', TABLE, 0.3, layer='yard')
    P.add(lathe('foot', [(0, 0.03), (0.1, 0.03), (0.28, 0.012), (0.3, 0.0)], M['iron'], 26), fine=0.6)
    P.add(cyl('stem', 0.033, 2.42, M['chrome'], 14), fine=0.6)
    P.add(lathe('top', [(0, 0.752), (0.44, 0.752), (0.452, 0.748)], M['cream'], 40), fine=1.0)
    P.add(lathe('edge', [(0.45, 0.75), (0.462, 0.748), (0.466, 0.738), (0.46, 0.732), (0.466, 0.726), (0.46, 0.714), (0.44, 0.71), (0.05, 0.71)], M['chrome'], 40), fine=0.7)
    # the shade: eight gores, red and cream by turns, each sagging a little between its ribs
    n, r, z0, z1 = 8, 1.12, 2.02, 2.42
    for k in range(n):
        a0, a1 = TAU * k / n, TAU * (k + 1) / n
        grid = []
        for t in (0.03, 0.3, 0.65, 1.0):
            q = r * t
            up = z1 - (z1 - z0) * (0.35 * t + 0.65 * t * t)
            row = []
            for u in (0, 0.5, 1):
                a = a0 + (a1 - a0) * u
                chord = q * (math.cos((a1 - a0) / 2) if u == 0.5 else 1)
                row.append((math.cos(a) * chord, math.sin(a) * chord, up - (0.02 * t if u == 0.5 else 0)))
            grid.append(row)
        m = M['red'] if k % 2 == 0 else M['white']
        tri = grid
        ob = sheet('gore', tri, m, smooth=30)
        if sum(p.normal.z for p in ob.data.polygons) < 0:
            ob.data.flip_normals()
        P.add(ob, fine=0.8)
        fringe = [[(math.cos(a0 + (a1 - a0) * u) * r * (math.cos((a1 - a0) / 2) if u == 0.5 else 1), math.sin(a0 + (a1 - a0) * u) * r * (math.cos((a1 - a0) / 2) if u == 0.5 else 1), z0 - d - (0.02 if u == 0.5 else 0) * 1.0) for u in (0, 0.5, 1)] for d in (0, 0.11)]
        ob = sheet('fringe', fringe, m, smooth=30)
        c = sum((p.center for p in ob.data.polygons), Vector()) / len(ob.data.polygons)
        if sum(p.normal.dot(Vector((c.x, c.y, 0))) for p in ob.data.polygons) < 0:
            ob.data.flip_normals()
        P.add(ob, fine=0.7)
        P.add(tube('rib', [(0.03 * math.cos(a0), 0.03 * math.sin(a0), z1 - 0.012), (math.cos(a0) * r * 0.55, math.sin(a0) * r * 0.55, z1 - (z1 - z0) * (0.35 * 0.55 + 0.65 * 0.3) - 0.012), (math.cos(a0) * r, math.sin(a0) * r, z0 - 0.012)], 0.008, M['chrome'], 5), fine=0.3)
    P.add(ball('knob', 0.045, M['brass'], 14, 9), (0, 0, z1 + 0.035), fine=0.5)
    for k in range(3):
        a = TAU * k / 3 + 0.5
        x, y = math.cos(a) * 0.86, math.sin(a) * 0.86
        P.add(lathe('seat', [(0, 0.5), (0.13, 0.5), (0.168, 0.488), (0.175, 0.47), (0.17, 0.452), (0.15, 0.448)], M['red'], 26), (x, y, 0), fine=0.9)
        P.add(lathe('band', [(0.169, 0.452), (0.178, 0.448), (0.178, 0.424), (0.169, 0.42), (0.03, 0.42)], M['chrome'], 26), (x, y, 0), fine=0.5)
        P.add(lathe('leg', [(0.028, 0.42), (0.024, 0.06), (0.07, 0.03), (0.17, 0.014), (0.178, 0.0)], M['chrome'], 20), (x, y, 0), fine=0.6)
    # somebody has left a cup, and a tray with a slice on it
    P.add(lathe('cup', [(0, 0.0), (0.028, 0.0), (0.04, 0.11), (0.043, 0.114), (0.039, 0.112), (0.034, 0.07), (0, 0.07)], M['red'], 18), (0.18, 0.16, 0.753), fine=0.7)
    P.add(tube('straw', [(0.18, 0.16, 0.83), (0.2, 0.15, 0.95), (0.225, 0.14, 0.965)], 0.004, M['white'], 6), fine=0.3)
    P.add(lathe('plate', [(0, 0.006), (0.09, 0.006), (0.128, 0.016), (0.132, 0.014), (0.09, 0.0)], M['white'], 28), (-0.17, -0.1, 0.753), fine=0.7)
    P.add(plate('slice', [(-0.055, 0.05), (0.0, -0.085), (0.055, 0.05)], 0.012, M['mustard'], 0.003, seg=1), (-0.17, -0.09, 0.775), (-math.pi / 2, 0, 0.4), fine=0.6)
    P.add(tube('rim', spline([(-0.06, 0.05, 0), (0, 0.064, 0), (0.06, 0.05, 0)], 4), 0.012, M['stone2'], 7), Vector((-0.17, -0.09, 0.775)), (0, 0, 0.4), fine=0.4)
    for x, y in ((-0.012, 0.018), (0.018, -0.012)):
        P.add(cyl('round', 0.014, 0.003, M['red'], 10), Vector((-0.17, -0.09, 0.775)) + Matrix.Rotation(0.4, 3, 'Z') @ Vector((x, y, 0)), fine=0.3)


# ---- the fence
def fence(M):
    P = Prop('fence', layer='yard')
    rnd = random.Random(91)
    a, b = Vector((-13.6, -3.2, 0)), Vector((-9.4, 10.6, 0))
    tops = []
    n = 8
    for i in range(n):
        q = a.lerp(b, i / (n - 1)) + Vector((rnd.uniform(-0.1, 0.1), rnd.uniform(-0.1, 0.1), 0))
        h = rnd.uniform(1.1, 1.35)
        t = q + Vector((rnd.uniform(-0.13, 0.13), rnd.uniform(-0.13, 0.13), h))
        P.add(tube('post', [q + Vector((0, 0, -0.15)), q.lerp(t, 0.55) + Vector((rnd.uniform(-0.015, 0.015), 0, 0)), t], lambda k: 0.062 - 0.012 * k, M[rnd.choice(('wood3', 'wood2'))], 8), fine=0.7)
        tops.append((q, t))
    for (q0, t0), (q1, t1) in zip(tops, tops[1:]):
        for k in (0.88, 0.62, 0.34):
            u, v = q0.lerp(t0, k), q1.lerp(t1, k)
            m = (u + v) / 2 - Vector((0, 0, 0.05))
            P.add(tube('wire', spline([u, m, v], 3), 0.006, M['iron'], 4), fine=0.15)


def build(M):
    billboard(M)
    signpost(M)
    pole(M)
    road(M)
    junk(M)
    pump(M)
    table(M)
    fence(M)
