"""
What lies on the table between the papers, each a picture of its own seen from straight above, with the shadow it throws to
the lower right, as the papers' own do (src/table/table.css). A centimetre is twelve pixels of the table; the viewer and its
reel are larger than life, for they are what the 3D is entered by.

    PYTHON -W ignore things.py [look] [plate fork knife cola coffee caddy cutter phone greens viewer reel]

`look` is quick and coarse, and leaves its pictures in .work/ only.
"""
import math
import os
import sys
import time
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from PIL import Image, ImageDraw, ImageFont
from studio import HERE, PUBLIC, WORK, camera, empty, lamp, room, save, shoot
from kit import Prop, ball, box, lathe, lens, loft, plate, rrect, sheet, spline, text, torus, tube
from paint import paint

sys.path.insert(0, os.path.join(HERE, '..', 'pizza'))
FONT = os.path.join(PUBLIC, 'fonts')
RIGHTEOUS = os.path.join(FONT, 'Righteous.ttf')
TAU = math.tau
FLAT = (-math.pi / 2, 0, 0)     # lays down what the kit makes to face the viewer


# ---------- the studio ----------

def above(samples, light=0.45):
    """The table is the ground; the window is to the upper left."""
    empty(samples).view_settings.exposure = light
    room(2, (0.10, 0.06, 0.05), (0.80, 0.56, 0.38), (0.20, 0.15, 0.12), 0.8)
    lamp((-0.85, 0.95, 1.35), (0, 0, 0), 0.75, 30, (1.0, 0.94, 0.85))
    lamp((0.9, -0.5, 1.5), (0, 0, 0), 1.0, 7, (1.0, 0.70, 0.48))
    bpy.ops.mesh.primitive_plane_add(size=3)
    bpy.context.object.is_shadow_catcher = True


def upright(samples, light=0.3):
    """The same light for what is modelled facing the viewer, as the breaker is: the table is the wall behind it."""
    empty(samples).view_settings.exposure = light
    room(1, (0.20, 0.15, 0.12), (0.80, 0.56, 0.38), (0.10, 0.06, 0.05), 0.8)
    lamp((-0.85, -1.35, 0.95), (0, 0, 0), 0.75, 30, (1.0, 0.94, 0.85))
    lamp((0.9, -1.5, -0.5), (0, 0, 0), 1.0, 7, (1.0, 0.70, 0.48))


def wall():
    bpy.ops.mesh.primitive_plane_add(size=3, rotation=(math.pi / 2, 0, 0))
    bpy.context.object.is_shadow_catcher = True


def soften(name, share=0.09):
    """Lets the shadow run out before the picture does."""
    path = os.path.join(WORK, name + '.png')
    a = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32)
    y, x = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    near = np.minimum(np.minimum(x, a.shape[1] - 1 - x), np.minimum(y, a.shape[0] - 1 - y)) / max(a.shape[:2])
    a[..., 3] *= np.clip(near / share, 0, 1) ** 1.4
    Image.fromarray(a.round().astype(np.uint8)).save(path)


def china():
    return paint('t-china', '#f4eddc', rough=0.16, dust=0, grime=0.3, vary=0.02, coat=0.6)


def chrome():
    return paint('t-chrome', '#dcd7cd', rough=0.1, metal=1, dust=0, grime=0.7, vary=0.03)


def steel():
    return paint('t-steel', '#cfc9bd', rough=0.24, metal=1, dust=0, grime=0.7, vary=0.05)


def red():
    return paint('t-red', '#b8261c', rough=0.24, dust=0, grime=0.45, vary=0.04, coat=0.7)


def black():
    return paint('t-black', '#0c0a09', rough=0.42, dust=0, grime=0.3, vary=0.03)


# ---------- what is baked ----------

def baked(sheets, keep=lambda x, y: np.ones(x.shape, bool), size=0.15):
    """Sheets of the pizza kitchen (scripts/pizza) as one thing, or only the part of them that `keep` says; one unit is `size` metres."""
    pos, col, rough, quads, first = [], [], [], [], 0
    for s in sheets:
        h, w = s.r.shape
        i = np.arange(h * w).reshape(h, w)
        q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
        p = s.p.reshape(-1, 3)
        q = q[keep(p[:, 0], p[:, 1])[q].all(1)]
        if not len(q):
            continue
        used, q = np.unique(q, return_inverse=True)
        pos.append(p[used])
        col.append(s.c.reshape(-1, 3)[used])
        rough.append(s.r.reshape(-1)[used])
        quads.append(q.reshape(-1, 4) + first)
        first += len(used)
    pos, col, rough, quads = (np.concatenate(v) for v in (pos, col, rough, quads))
    me = bpy.data.meshes.new('baked')
    me.vertices.add(len(pos))
    me.vertices.foreach_set('co', (pos * size).astype(np.float32).ravel())
    me.loops.add(quads.size)
    me.loops.foreach_set('vertex_index', quads.astype(np.int32).ravel())
    me.polygons.add(len(quads))
    me.polygons.foreach_set('loop_start', np.arange(0, quads.size, 4, dtype=np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(len(quads), bool))
    me.attributes.new('color', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[np.clip(col, 0, 1), np.ones(len(col))].astype(np.float32).ravel())
    me.attributes.new('rough', 'FLOAT', 'POINT').data.foreach_set('value', rough.astype(np.float32))
    me.update(calc_edges=True)
    me.validate()
    m = bpy.data.materials.get('t-food')
    if not m:
        m = bpy.data.materials.new('t-food')
        m.use_nodes = True
        t = m.node_tree
        b = t.nodes['Principled BSDF']
        for name, field, to in (('color', 'Color', 'Base Color'), ('rough', 'Fac', 'Roughness')):
            a = t.nodes.new('ShaderNodeAttribute')
            a.attribute_name = name
            t.links.new(a.outputs[field], b.inputs[to])
        b.inputs['Subsurface Weight'].default_value = 0.08
        b.inputs['Subsurface Radius'].default_value = (0.004, 0.002, 0.001)
    me.materials.append(m)
    ob = bpy.data.objects.new('baked', me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def slice_of(sheets, half, bites=(), inner=0.0, outer=9.0):
    """A wedge about the x axis, `half` radians to either side, less what has been bitten off (x, y, r)."""
    def keep(x, y):
        a, r = np.arctan2(y, x), np.hypot(x, y)
        ok = (np.abs(a) < half) & (r > inner) & (r < outer) & (x > 0)
        for bx, by, br in bites:
            ok &= np.hypot(x - bx, y - by) > br
        return ok
    return baked(sheets, keep)


# ---------- the things ----------

def plate_():
    """Somebody's lunch: a slice with two bites out of it, and the crusts of the ones before."""
    import recipes
    P = Prop('plate')
    M = china()
    P.add(lathe('plate', [(0, 0.004), (0.080, 0.004), (0.088, 0.0052), (0.097, 0.0105), (0.126, 0.0185), (0.1335, 0.0208), (0.1358, 0.0203), (0.1335, 0.018), (0.094, 0.0058), (0.082, 0.0), (0, 0.0)], M, 160, 60))
    line = paint('t-line', '#b32a20', rough=0.2, dust=0, grime=0.2, vary=0.03, coat=0.6)
    for r0, r1 in ((0.1085, 0.1125), (0.1155, 0.1166)):
        z = lambda r: 0.0105 + (r - 0.097) / 0.029 * 0.008 + 0.00025
        P.add(lathe('line', [(r0, z(r0)), (r1, z(r1))], line, 160))
    house = recipes.house()
    # tooth marks go along two arcs
    marks = lambda cx, cy, r, a0, a1, n: [(cx + math.cos(a0 + (a1 - a0) * i / (n - 1)) * r, cy + math.sin(a0 + (a1 - a0) * i / (n - 1)) * r, 0.036) for i in range(n)]
    bites = [(0.02, 0.10, 0.20), (0.18, -0.12, 0.17)] + marks(0.02, 0.10, 0.195, -1.0, 1.0, 7) + marks(0.18, -0.12, 0.165, -1.0, 1.3, 8)
    a = 0.78
    P.add(slice_of(house, math.radians(24), bites), (-0.062, 0.052, 0.0035), (0, 0, -a))
    P.add(slice_of(house, math.radians(20), (), 0.845), (0.014, 0.118, 0.0055), (0, 0, math.radians(-118)), (0.94, 0.94, 0.9))
    P.add(slice_of(house, math.radians(13), (), 0.85), (0.075, 0.176, 0.0065), (0.05, 0, math.radians(-101)), (0.9, 0.9, 0.9))
    rng = np.random.default_rng(4)
    crumb = paint('t-crumb', '#c98a45', rough=0.8, dust=0, grime=0, vary=0.2, grain=300)
    for _ in range(34):
        r, v = 0.095 * math.sqrt(rng.random()), rng.uniform(0, TAU)
        P.add(ball('crumb', rng.uniform(0.0006, 0.0021), crumb, 7, 5, 0.7), (r * math.cos(v) + 0.012, r * math.sin(v) - 0.03, 0.0052))


def along(name, length, wide, high, mat, n=70, m=14, bow=lambda t: 0.0):
    """Something long that lies there: `wide(t)` and `high(t)` say how far it goes to either side and how it is domed; it points up the picture."""
    rows = []
    for i in range(n + 1):
        t = i / n
        w, h = wide(t), high(t)
        rows.append([(math.sin(k / m * math.pi - math.pi / 2) * w, (t - 0.5) * length, bow(t) + h * math.cos(k / m * math.pi - math.pi / 2) ** 0.8) for k in range(m + 1)])
    return sheet(name, rows, mat, smooth=60)


def between(points):
    """A smooth line through (t, value)."""
    ts, vs = zip(*points)

    def f(t):
        i = max(0, min(len(ts) - 2, next((k for k in range(len(ts) - 1) if t <= ts[k + 1]), len(ts) - 2)))
        u = max(0.0, min(1.0, (t - ts[i]) / (ts[i + 1] - ts[i])))
        u = u * u * (3 - 2 * u)
        return vs[i] + (vs[i + 1] - vs[i]) * u
    return f


def fork():
    P, M = Prop('fork'), steel()
    handle = along('handle', 0.146, between([(0, 0.0015), (0.03, 0.0088), (0.12, 0.0108), (0.45, 0.0062), (0.72, 0.0036), (0.84, 0.0052), (0.93, 0.0112), (1, 0.0122)]), between([(0, 0.0004), (0.08, 0.0014), (0.7, 0.0022), (1, 0.0009)]), M, 90, 14, between([(0, 0.0012), (0.55, 0.0035), (0.8, 0.0085), (1, 0.0058)]))
    P.add(handle, (0, -0.0265, 0))
    for i in range(4):
        x = (i - 1.5) * 0.0068
        P.add(tube('tine', spline([(x * 0.99, 0.0425, 0.0058), (x, 0.06, 0.0036), (x, 0.082, 0.0028), (x * 0.97, 0.1005, 0.0056)], 8), lambda t: 0.0021 * (1 - 0.62 * t ** 3), M, 10, flat=0.55))
    # a line pressed into the handle
    for s in (-1, 1):
        P.add(tube('groove', spline([(s * 0.0058, -0.090, 0.0040), (s * 0.0048, -0.058, 0.0050), (s * 0.0012, -0.040, 0.0062)], 8), 0.0003, black(), 5))


def knife():
    P, M = Prop('knife'), steel()
    P.add(along('handle', 0.106, between([(0, 0.003), (0.05, 0.0086), (0.4, 0.0092), (0.9, 0.0058), (1, 0.0056)]), between([(0, 0.0012), (0.1, 0.0044), (0.9, 0.0036), (1, 0.0028)]), M, 60, 14, lambda t: 0.0004), (0, -0.062, 0))
    # the blade: its back is straight, its edge swells
    n, rows = 60, []
    belly = between([(0, 0.0056), (0.1, 0.0098), (0.55, 0.0108), (0.86, 0.0096), (1, 0.0012)])
    for i in range(n + 1):
        t = i / n
        b, back = belly(t), 0.0058 - 0.0040 * max(0, (t - 0.9) / 0.1) ** 2
        y = -0.010 + t * 0.122
        rows.append([(-back, y, 0.0004), (-back, y, 0.0026), (-back * 0.2, y, 0.0025), (b * 0.45, y, 0.0021), (b * 0.86, y, 0.0009), (b, y, 0.0003)])
    P.add(sheet('blade', rows, M, smooth=20))
    for i in range(26):
        P.add(box('tooth', (0.0022, 0.0006, 0.0005), black(), 0), (0.0088 + 0.0008 * math.sin(i * 0.12), 0.012 + i * 0.0027, 0.0007), (0, 0.3, 0.35))


def liquid(name, color, rough=0.03, ior=1.33, density=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    from paint import lin
    b.inputs['Base Color'].default_value = (*lin(color), 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['IOR'].default_value = ior
    b.inputs['Transmission Weight'].default_value = 1.0 - density
    return m


def cola():
    """A tumbler with ice and a straw, on a coaster."""
    P = Prop('cola')
    card = paint('t-card', '#ffffff', rough=0.85, picture=coaster(), dust=0, grime=0.25, vary=0.03)
    disc_ = lens('coaster', 0.052, 0.0002, card, 96, 2)
    P.add(disc_, (0, 0, 0.0016), FLAT)
    P.add(lathe('under', [(0.052, 0.0), (0.052, 0.0016)], paint('t-edge', '#e9dcc0', rough=0.9, dust=0), 96))
    glass = liquid('t-glass', '#f4fff8', 0.02, 1.45)
    z0 = 0.0018
    P.add(lathe('glass', [(0, z0), (0.0285, z0), (0.031, z0 + 0.003), (0.0385, z0 + 0.128), (0.0378, z0 + 0.1296), (0.0366, z0 + 0.128), (0.0292, z0 + 0.012), (0, z0 + 0.010)], glass, 96, 60))
    drink = paint('t-cola', '#1c0a05', rough=0.05, dust=0, grime=0, vary=0.02, coat=0.4)
    P.add(lathe('drink', [(0.0355, z0 + 0.104), (0, z0 + 0.104)], drink, 80))
    foam = paint('t-foam', '#b98a5c', rough=0.5, dust=0, grime=0, vary=0.2, grain=400)
    rng = np.random.default_rng(8)
    for _ in range(150):
        v = rng.uniform(0, TAU)
        r = 0.0352 - abs(rng.normal(0, 0.0011))
        P.add(ball('foam', rng.uniform(0.0005, 0.0013), foam, 8, 6), (r * math.cos(v), r * math.sin(v), z0 + 0.104))
    ice = liquid('t-ice', '#f2f8ff', 0.16, 1.31, 0.42)
    for x, y, z, a, b, c in ((-0.012, 0.012, 0.0955, 0.3, 0.2, 0.5), (0.013, 0.010, 0.097, -0.25, 0.35, 1.2), (-0.003, -0.015, 0.0965, 0.2, -0.3, 0.1)):
        P.add(box('ice', (0.0205, 0.0205, 0.0185), ice, 0.003, 3), (x, y, z0 + z), (a, b, c))
    # a paper straw with a red stripe that winds round it
    st = paint('t-straw', '#ffffff', rough=0.6, picture=straw(), dust=0, grime=0.2, vary=0.02)
    a, b = Vector((-0.016, -0.018, 0.10)), Vector((0.034, 0.042, 0.172))
    d, n, m = (b - a), 40, 20
    side = d.cross(Vector((0, 0, 1))).normalized()
    up = side.cross(d).normalized()
    rows = [[a + d * (i / n) + (side * math.cos(TAU * k / m) + up * math.sin(TAU * k / m)) * 0.0036 for k in range(m + 1)] for i in range(n + 1)]
    P.add(sheet('straw', rows, st, smooth=80))
    P.add(lathe('hole', [(0, 0), (0.0033, 0)], black(), 24), b, d.to_track_quat('Z', 'Y').to_euler())


def straw(px=400):
    im = Image.new('RGB', (px, px), '#fbf3e2')
    d = ImageDraw.Draw(im)
    for i in range(-3, 12):
        y = i * px / 6
        d.polygon([(0, y), (px, y + px / 6 * 2), (px, y + px / 6 * 2 + px / 13), (0, y + px / 13)], fill='#c22f24')
    return keep(im, 'straw')


def coaster(px=700):
    im = Image.new('RGB', (px, px), '#f3e6c8')
    d = ImageDraw.Draw(im)
    c = px / 2
    for r, w, ink in ((0.95, 10, '#b7382e'), (0.90, 3, '#b7382e')):
        d.ellipse([c - r * c, c - r * c, c + r * c, c + r * c], outline=ink, width=w)
    for i in range(32):
        a = TAU * i / 32
        r0, r1 = 0.78 * c, (0.86 if i % 2 else 0.83) * c
        d.line([c + math.cos(a) * r0, c + math.sin(a) * r0, c + math.cos(a) * r1, c + math.sin(a) * r1], fill='#1f5d5b', width=6)
    return keep(im, 'coaster')


def keep(im, name):
    os.makedirs(WORK, exist_ok=True)
    path = os.path.join(WORK, name + '.png')
    im.save(path)
    return path


def counter_top():
    """The diner's own things, turned rounder than the site needs them: here they are looked at from close by."""
    import counter
    counter.H = 0.0
    counter.lathe = lambda name, prof, mat, seg=36, smooth=38, **more: lathe(name, prof, mat, 128, 60, **more)
    return counter, counter.mats(dict(chrome=chrome(), tomato=red(), black=black(), alu=steel(), white=china()))


def coffee():
    """Drunk half way: a cup from the counter, with a ring of froth."""
    counter, M = counter_top()
    counter.cup(M, 0, 0, -0.65, 0.86)
    P = Prop('froth')
    froth = paint('t-froth', '#a8713f', rough=0.4, dust=0, grime=0, vary=0.25, grain=260)
    rng = np.random.default_rng(3)
    for i in range(170):
        v = rng.uniform(0, TAU)
        r = 0.0355 - abs(rng.normal(0, 0.0016)) - (0.006 * rng.random() if i % 5 == 0 else 0)
        P.add(ball('froth', rng.uniform(0.0004, 0.0012), froth, 8, 5, 0.7), (r * math.cos(v), r * math.sin(v), 0.0008 + 0.02 + 0.052 * 0.86))


def caddy():
    counter, M = counter_top()
    counter.caddy(M, 0, 0, 0.0)


def cutter():
    """The wheel a pizza is cut with, laid on its side."""
    P = Prop('cutter')
    M, C = steel(), chrome()
    wood = paint('t-wood', '#ffffff', rough=0.42, art='wood.webp', tile=0.22, spin=(0, 0, 0), dust=0, grime=0.5, vary=0.1, coat=0.35)
    P.add(lathe('wheel', [(0, 0.0052), (0.0345, 0.0052), (0.0415, 0.0042), (0.0415, 0.0040), (0.0345, 0.0032), (0, 0.0032)], C, 128, 12), (0, 0.062, 0))
    P.add(lathe('hub', [(0.0085, 0.005), (0.0085, 0.0082), (0.0068, 0.0092), (0, 0.0095)], M, 32), (0, 0.062, 0))
    # the arm that holds it, over the wheel
    arm = [(-0.0062, 0.0), (0.0062, 0.0), (0.0072, 0.030), (0.0095, 0.052), (0.0085, 0.066), (0.0, 0.0725), (-0.0085, 0.066), (-0.0095, 0.052), (-0.0072, 0.030)]
    P.add(plate('arm', arm, 0.0022, M, 0.0006), (0, 0.0, 0.0102), FLAT)
    P.add(lathe('rivet', [(0.0052, 0.0), (0.0052, 0.0014), (0.0036, 0.0026), (0, 0.0030)], C, 28), (0, 0.062, 0.0102))
    # a guard for the thumb, a ferrule and a turned handle
    P.add(loft('guard', [(-0.002, 0.040, 0.014, 0.006), (0.0, 0.043, 0.017, 0.007), (0.0035, 0.043, 0.017, 0.007), (0.0055, 0.040, 0.014, 0.006)], M, 6), (0, -0.006, 0.0095))
    turned = lambda prof, mat, y: P.add(lathe('turned', prof, mat, 40, 60), (0, y, 0.0125), (math.pi / 2, 0, 0))
    turned([(0, 0.0), (0.0082, 0.0), (0.0088, 0.002), (0.0092, 0.016), (0.0100, 0.018), (0, 0.018)], C, -0.005)
    turned([(0, 0.0), (0.0096, 0.0), (0.0108, 0.006), (0.0128, 0.024), (0.0132, 0.044), (0.0118, 0.066), (0.0112, 0.078), (0.0124, 0.090), (0.0118, 0.098), (0.0078, 0.1035), (0, 0.105)], wood, -0.0225)
    P.add(torus('ring', 0.0088, 0.0011, C, 36, 8), (0, -0.1345, 0.0030))


def phone():
    """The one to call the chef with."""
    P = Prop('phone')
    R, C, K = red(), chrome(), black()
    P.add(loft('body', [(0.004, 0.190, 0.196, 0.040), (0.009, 0.206, 0.214, 0.046), (0.022, 0.210, 0.218, 0.050), (0.040, 0.206, 0.212, 0.052, 0, 0.001), (0.060, 0.192, 0.184, 0.052, 0, 0.012), (0.078, 0.176, 0.146, 0.048, 0, 0.028), (0.092, 0.160, 0.108, 0.042, 0, 0.044), (0.100, 0.144, 0.080, 0.034, 0, 0.054), (0.1035, 0.124, 0.058, 0.026, 0, 0.056)], R, 14, (True, True), 'Z', 70))
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.add(lathe('foot', [(0, 0), (0.012, 0), (0.012, 0.006)], K, 20), (sx * 0.075, sy * 0.078, 0))
    # the dial leans back toward whoever sits below it
    lean = Matrix.Translation((0, -0.036, 0.0880)) @ Matrix.Rotation(math.radians(24), 4, 'X')

    def on(ob, at=(0, 0, 0), rot=(0, 0, 0)):
        ob.matrix_world = lean @ Matrix.LocRotScale(Vector(at), Euler(rot), Vector((1, 1, 1)))
        return ob
    face = paint('t-face', '#ffffff', rough=0.4, picture=dial_face(), dust=0, grime=0.2, vary=0.02)
    on(lathe('collar', [(0.056, -0.022), (0.0565, -0.004), (0.054, 0.001), (0.050, 0.002), (0.0485, -0.001)], C, 128, 60))
    on(lens('numbers', 0.049, 0.0001, face, 128, 2), (0, 0, 0.0002), FLAT)
    holes = []
    for i in range(10):
        a = math.radians(58 + i * 30)
        cx, cy = math.cos(a) * 0.0325, math.sin(a) * 0.0325
        holes.append([(cx + math.cos(TAU * k / 24) * 0.0068, cy + math.sin(TAU * k / 24) * 0.0068) for k in range(24)][::-1])
    circle = [(math.cos(TAU * k / 128) * 0.0425, math.sin(TAU * k / 128) * 0.0425) for k in range(128)]
    ivory = paint('t-ivory', '#efe3c6', rough=0.25, dust=0, grime=0.4, vary=0.02, coat=0.6)
    on(plate('wheel', circle, 0.0026, ivory, 0.0007, holes, 3), (0, 0, 0.0052), FLAT)
    on(lathe('middle', [(0.0195, 0.005), (0.0195, 0.0066), (0.018, 0.0072), (0, 0.0072)], C, 64))
    name = paint('t-name', '#ffffff', rough=0.5, picture=dial_name(), dust=0, grime=0.1, vary=0.01)
    on(lens('card', 0.0162, 0.0001, name, 64, 2), (0, 0, 0.0074), FLAT)
    on(tube('stop', spline([(0.052, -0.0175, 0.004), (0.043, -0.0165, 0.0095), (0.0345, -0.0135, 0.0092)], 6), 0.0018, C, 8, flat=0.7))
    # the forks and what lies on them
    y, z = 0.058, 0.118
    for s in (-1, 1):
        for d in (-1, 1):
            P.add(loft('fork', [(0.092, 0.016, 0.010, 0.004), (0.118, 0.014, 0.008, 0.003), (0.124, 0.010, 0.006, 0.0025)], R, 4, (False, True), 'Z'), (s * 0.052, y + d * 0.021, 0))
    P.add(tube('grip', spline([(-0.088, y, z + 0.006), (-0.06, y, z + 0.0135), (0, y, z + 0.017), (0.06, y, z + 0.0135), (0.088, y, z + 0.006)], 10), lambda t: 0.0150 + 0.0022 * abs(2 * t - 1) ** 2, R, 24, flat=0.82))
    for s in (-1, 1):
        P.add(lathe('cup', [(0, 0.030), (0.012, 0.0295), (0.0225, 0.0265), (0.0292, 0.0200), (0.0312, 0.0110), (0.0308, 0.0020), (0.0285, 0.0), (0, 0.0)], R, 64, 70), (s * 0.098, y, z - 0.006))
        P.add(torus('seam', 0.0312, 0.0008, K, 64, 6), (s * 0.098, y, z + 0.0030))
    # the cord hangs in coils from the left end round to the front
    path = spline([(-0.100, y - 0.028, z - 0.004), (-0.112, 0.004, 0.070), (-0.132, -0.030, 0.012), (-0.146, -0.078, 0.0068), (-0.118, -0.128, 0.0068), (-0.060, -0.137, 0.0068), (-0.022, -0.120, 0.0068), (-0.012, -0.102, 0.012)], 60)
    turns, pts = 74, []
    for i in range(turns * 12):
        t = i / (turns * 12 - 1) * (len(path) - 1)
        k = min(int(t), len(path) - 2)
        q, d = path[k].lerp(path[k + 1], t - k), (path[k + 1] - path[k]).normalized()
        side = d.cross(Vector((0, 0, 1))).normalized()
        up = side.cross(d).normalized()
        a = TAU * i / 12
        pts.append(q + (side * math.cos(a) + up * math.sin(a)) * 0.0050)
    P.add(tube('cord', pts, 0.0017, paint('t-cord', '#8f1d15', rough=0.35, dust=0, grime=0.3, vary=0.03, coat=0.3), 7))


def dial_face(px=1000):
    im = Image.new('RGB', (px, px), '#171210')
    d = ImageDraw.Draw(im)
    c = px / 2
    f = ImageFont.truetype(RIGHTEOUS, 96)
    for i in range(10):
        a = math.radians(58 + i * 30)
        r = 0.0325 / 0.049 * c
        d.text((c + math.cos(a) * r, c - math.sin(a) * r), str((i + 1) % 10), font=f, fill='#f6ecd4', anchor='mm')
    return keep(im, 'dial-face')


def dial_name(px=600):
    im = Image.new('RGB', (px, px), '#f6ecd4')
    d = ImageDraw.Draw(im)
    c = px / 2
    d.ellipse([20, 20, px - 20, px - 20], outline='#b7382e', width=12)
    d.text((c, c - 52), "Call the", font=ImageFont.truetype(RIGHTEOUS, 84), fill='#2a1a0c', anchor='mm')
    d.text((c, c + 52), 'chef', font=ImageFont.truetype(RIGHTEOUS, 138), fill='#b7382e', anchor='mm')
    return keep(im, 'dial-name')


def greens():
    """What fell off the board: two leaves of basil and two small tomatoes."""
    import shapes
    P = Prop('greens')
    rng = np.random.default_rng(21)
    P.add(baked([shapes.basil(rng, 0.36)], size=0.15), (-0.016, 0.012, 0.0008), (0, 0, 2.5))
    P.add(baked([shapes.basil(rng, 0.30)], size=0.15), (0.004, -0.014, 0.0012), (0, 0, -0.5))
    for x, y, r, a in ((0.030, 0.014, 0.132, 0.4), (0.046, -0.014, 0.112, 2.0)):
        skin = paint('t-tomato', '#c51d10', rough=0.12, dust=0, grime=0, vary=0.08, coat=0.6)
        R = r * 0.105
        P.add(ball('tomato', R, skin, 48, 28, 0.94), (x, y, R * 0.94))
        leaf = paint('t-stalk', '#3f6b22', rough=0.6, dust=0, grime=0.2, vary=0.15)
        for k in range(5):
            v = a + TAU * k / 5
            c, s = math.cos(v), math.sin(v)
            P.add(tube('sepal', spline([(x, y, R * 1.86), (x + c * R * 0.36, y + s * R * 0.36, R * 1.86), (x + c * R * 0.72, y + s * R * 0.72, R * 1.72)], 5), lambda t: 0.0013 * (1 - t) + 0.0002, leaf, 7, flat=0.5))
        P.add(tube('stalk', spline([(x, y, R * 1.84), (x + 0.0012, y + 0.001, R * 2.05), (x + 0.0032, y + 0.0034, R * 2.12)], 5), 0.0009, leaf, 7))


# ---------- the viewer ----------

def notch(w, h, r):
    """The case from the front, with room for a nose."""
    from kit import fillet
    pts = [(0, h / 2), (-w / 2, h / 2), (-w / 2, -h / 2 + 0.018), (-w / 2 + 0.030, -h / 2), (-0.044, -h / 2), (-0.022, -h / 2 + 0.060), (0.022, -h / 2 + 0.060), (0.044, -h / 2), (w / 2 - 0.030, -h / 2), (w / 2, -h / 2 + 0.018), (w / 2, h / 2), (0, h / 2)]
    return [(x, z) for x, z in fillet(pts, r, 10)][:-1]


EYES = 0.0665            # how far each lens is from the middle
EYE_Z = -0.006
EYE_R = 0.0405


def viewer():
    """A stereo viewer on its face, so that both lenses look up; the site shows its pictures in them."""
    wall()
    P = Prop('viewer')
    R, C, K = red(), chrome(), black()
    cream = paint('v-cream', '#efe0bd', rough=0.3, dust=0, grime=0.45, vary=0.03, coat=0.5)
    w, h = 0.300, 0.186
    radii = [0.034, 0.012, 0.020, 0.018, 0.020, 0.020, 0.018, 0.020, 0.012, 0.034]
    P.add(plate('case', notch(w, h, radii), 0.052, R, 0.010, seg=6), (0, -0.054, 0))
    inner = [(x * 0.94, z * 0.92 + 0.002) for x, z in notch(w, h, radii)]
    P.add(tube('line', [(x, -0.0552, z) for x, z in inner], 0.0013, cream, 8, closed=True))
    for s in (-1, 1):
        at = (s * EYES, -0.052, EYE_Z)
        # a barrel that opens toward the eye, a chrome ring on it, and the dark inside
        P.add(lathe('barrel', [(0.0535, 0.0), (0.0525, 0.010), (0.0520, 0.022), (0.0535, 0.031), (0.0530, 0.0345), (0.0505, 0.0360), (0.0470, 0.0350), (0.0452, 0.0320)], R, 128, 60), at, (math.pi / 2, 0, 0))
        P.add(lathe('ring', [(0.0466, 0.0330), (0.0462, 0.0345), (0.0440, 0.0348), (0.0424, 0.0325), (0.0410, 0.0270)], C, 128, 60), at, (math.pi / 2, 0, 0))
        P.add(lathe('tunnel', [(0.0412, 0.0275), (0.0408, 0.004), (0, 0.004)], K, 96), at, (math.pi / 2, 0, 0))
        P.add(lathe('foot', [(0.0600, 0.0), (0.0590, 0.0040), (0.0540, 0.0052)], cream, 128, 60), at, (math.pi / 2, 0, 0))
    # the lever that brings the next picture
    P.add(box('slot', (0.008, 0.004, 0.058), K, 0.001), (0.1362, -0.0555, -0.012))
    P.add(loft('knob', [(-0.054, 0.015, 0.022, 0.006), (-0.063, 0.017, 0.025, 0.007), (-0.067, 0.014, 0.022, 0.006)], cream, 6), (0.1362, 0, 0.012))
    # its name, in chrome letters over the nose
    P.add(text('name', 'Zhantoscope', 0.0190, cream, RIGHTEOUS, 0.0016, 1.05), (0, -0.0560, 0.0665))
    star(P, C, (0, -0.0565, 0.026), 0.0125)
    # the slit the reel goes into
    P.add(box('slit', (0.205, 0.010, 0.0050), K, 0.001), (0, -0.030, h / 2 - 0.0022))


def star(P, mat, at, r):
    """Eight thin rays."""
    pts = []
    for i in range(32):
        k = i % 4
        q = r if i % 8 == 0 else r * 0.62 if i % 8 == 4 else r * 0.16
        a = TAU * i / 32 + math.pi / 2
        pts.append((math.cos(a) * (q if k == 0 else r * 0.17), math.sin(a) * (q if k == 0 else r * 0.17)))
    P.add(plate('star', pts, 0.0018, mat, 0.0002), at)


REEL_R = 0.104


def reel_print(px=1600):
    """The disc the pictures sit in: seven for each eye, and what it is called."""
    im = Image.new('RGB', (px, px), '#f7efdc')
    d = ImageDraw.Draw(im)
    c = px / 2
    ring = lambda r, w, ink: d.ellipse([c - r * c, c - r * c, c + r * c, c + r * c], outline=ink, width=w)
    ring(0.985, 4, '#cdbb93')
    ring(0.555, 6, '#b7382e')
    ring(0.53, 2, '#b7382e')
    # small windows of film, a view of the diner in each
    tints = ['#f0a23a', '#c2452f', '#2f6f78', '#e8c06a', '#7a2f52', '#3a86a0', '#d9762e']
    for i in range(14):
        a = TAU * i / 14
        t = Image.new('RGBA', (190, 160), (0, 0, 0, 0))
        q = ImageDraw.Draw(t)
        q.rounded_rectangle([6, 6, 184, 154], 16, fill='#1a1412')
        q.rounded_rectangle([16, 16, 174, 144], 10, fill=tints[(i // 2) % 7])
        q.polygon([(16, 144), (16, 104), (60, 84), (112, 96), (174, 78), (174, 144)], fill='#2a1a12')
        q.ellipse([116, 34, 142, 60], fill='#fff0c8')
        t = t.rotate(-math.degrees(a), expand=True, resample=Image.BICUBIC)
        x, y = c + math.sin(a) * 0.80 * c, c - math.cos(a) * 0.80 * c
        im.paste(t, (round(x - t.width / 2), round(y - t.height / 2)), t)
        a += TAU / 28
        if i % 2 == 0:
            d.text((c + math.sin(a) * 0.62 * c, c - math.cos(a) * 0.62 * c), str(i // 2 + 1), font=ImageFont.truetype(RIGHTEOUS, 54), fill='#b7382e', anchor='mm')
    f = ImageFont.truetype(RIGHTEOUS, 118)
    d.text((c, c - 0.25 * c), 'The diner', font=f, fill='#2a1a0c', anchor='mm')
    d.text((c, c + 0.25 * c), 'in 3D', font=ImageFont.truetype(RIGHTEOUS, 150), fill='#b7382e', anchor='mm')
    return keep(im, 'reel')


def reel():
    """The reel by itself, for it turns: with no shadow, which would turn along."""
    P = Prop('reel')
    card = paint('v-reel', '#ffffff', rough=0.7, picture=reel_print(), dust=0, grime=0.2, vary=0.02)
    P.add(lens('disc', REEL_R, 0.0002, card, 160, 2), (0, -0.0012, 0))
    P.add(lathe('edge', [(REEL_R, 0.0), (REEL_R, 0.0012)], paint('v-edge', '#e4d8bb', rough=0.8, dust=0), 160), (0, 0, 0), (math.pi / 2, 0, 0))
    P.add(lathe('hole', [(0.0062, 0.0016), (0, 0.0016)], black(), 32), (0, 0, 0), (math.pi / 2, 0, 0))


# name: (what to build, stage, how much of the table the picture shows in metres (wide, high), its pixels across, how bright)
THINGS = {
    'plate': (plate_, above, (0.330, 0.330), 720, 0.68),
    'fork': (fork, above, (0.062, 0.236), 150),
    'knife': (knife, above, (0.062, 0.262), 150),
    'cola': (cola, above, (0.170, 0.170), 380, 0.62),
    'coffee': (coffee, above, (0.205, 0.205), 440, 0.68),
    'caddy': (caddy, above, (0.320, 0.210), 640),
    'cutter': (cutter, above, (0.130, 0.300), 280),
    'phone': (phone, above, (0.360, 0.360), 760),
    'greens': (greens, above, (0.150, 0.110), 300),
    'viewer': (viewer, upright, (0.360, 0.250), 1040),
    'reel': (reel, upright, (0.212, 0.212), 520),
}


def main(args):
    quick = 'look' in args
    for name in [a for a in args if a != 'look'] or list(THINGS):
        t = time.time()
        build, stage, (w, h), px, *light = THINGS[name]
        stage(20 if quick else 128, *light)
        build()
        if quick:
            px = min(px, 440)
        # the things stand on the ground, and the camera is far off: what is high leans outward only a little
        if stage is above:
            camera((0, 0, 1), (0, 0, 0), w, h, px, 3.2)
        else:
            camera((0, -1, 0), (0, 0, 0), w, h, px, 3.2)
        shoot(f'thing-{name}')
        if name != 'reel':
            soften(f'thing-{name}')
        print(f'TABLE {name} seen in {time.time() - t:.0f} s', flush=True)
        if not quick:
            save(f'thing-{name}', f'art/table/{name}.webp', 80, 1.06)


if __name__ == '__main__':
    main(sys.argv[1:])
