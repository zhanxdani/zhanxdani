"""
What the little worlds are built with: a list of their parts, paints, and the things that turn up in more than one of
them. One unit is a pizza from its middle to its rim. The visitor looks from -y; z is up.

A world is baked as it is seen, light and all: what is painted here is only what colour a thing has of its own.
"""
import math
import os
import sys
import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
for d in ('hall', 'pizza'):
    sys.path.insert(0, os.path.join(HERE, '..', d))
from kit import TAU, Charts, ball, box, cyl, lathe, loft, new_object, plate, sheet, spline, text, torus, tube  # noqa: E402,F401
from paint import Nodes, lin  # noqa: E402

PAINTS = {}


def paint(name, color, vary=0.16, grain=26, glow=0.0, night=0.0, rough=0.0, lines=None):
    """
    A colour with some life in it: `vary` is how much it differs from place to place, `grain` how finely. `glow` is how
    much light it gives by day, `night` after dark. `rough` breaks up the light on it. `lines` are a second colour and
    how many bands of it there are to a unit of height.
    """
    if name in PAINTS:
        return PAINTS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    N = Nodes(t)
    base = lin(color) if isinstance(color, str) else color
    where = N.new('ShaderNodeNewGeometry').outputs['Position']
    noise = N.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = grain
    noise.inputs['Detail'].default_value = 4
    N.link(where, noise.inputs['Vector'])
    c = base
    if lines:
        split = N.new('ShaderNodeSeparateXYZ')
        N.link(where, split.inputs[0])
        band = N.math('SINE', N.math('ADD', N.math('MULTIPLY', split.outputs[2], lines[1] * TAU), N.math('MULTIPLY', noise.outputs[0], 3.0)))
        c = N.mix(N.ramp(band, -0.2, 0.5), base, lin(lines[0]))
    shade = N.math('ADD', 1.0, N.math('MULTIPLY', N.math('SUBTRACT', noise.outputs[0], 0.5), vary * 3))
    k = N.new('ShaderNodeCombineColor')
    for s in k.inputs:
        N.put(s, shade)
    c = N.mix(1.0, c, k.outputs[0], 'MULTIPLY')
    finish(m, N, c, noise.outputs[0] if rough else None, rough, base, glow, night)
    PAINTS[name] = m
    return m


def finish(m, N, color, height, rough, base, glow=0.0, night=0.0):
    d = N.new('ShaderNodeBsdfDiffuse')
    N.put(d.inputs[0], color if hasattr(color, 'is_output') else (*color[:3], 1))
    if height is not None:
        b = N.new('ShaderNodeBump')
        b.inputs['Distance'].default_value = rough
        N.link(height, b.inputs['Height'])
        N.link(b.outputs[0], d.inputs['Normal'])
    out = N.new('ShaderNodeOutputMaterial')
    m['glow'], m['night'] = glow, night
    if glow or night:
        e = N.new('ShaderNodeEmission', name='glow')
        e.inputs[0].default_value = (*base[:3], 1)
        e.inputs[1].default_value = glow
        both = N.new('ShaderNodeAddShader')
        N.link(d.outputs[0], both.inputs[0])
        N.link(e.outputs[0], both.inputs[1])
        N.link(both.outputs[0], out.inputs[0])
    else:
        N.link(d.outputs[0], out.inputs[0])


def metal(name, hue, night=0.0, glow=0.0):
    """
    Polished metal the way it is painted on a poster. Nothing in these worlds shines by itself: the sky, the horizon and
    the floor that it shows are painted on, as they are seen from where the visitor stands.
    """
    if name in PAINTS:
        return PAINTS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    N = Nodes(m.node_tree)
    base = lin(hue)
    back = N.new('ShaderNodeVectorMath', operation='REFLECT')
    back.inputs[0].default_value = (0.0, 0.87, -0.50)
    N.link(N.new('ShaderNodeNewGeometry').outputs['Normal'], back.inputs[1])
    to = N.new('ShaderNodeSeparateXYZ')
    N.link(back.outputs[0], to.inputs[0])
    # a horizon that is not quite straight
    up = N.math('ADD', N.math('MULTIPLY', to.outputs[2], 0.5), N.math('ADD', 0.5, N.math('MULTIPLY', N.math('SINE', N.math('MULTIPLY', to.outputs[0], 5.0)), 0.03)))
    r = N.new('ShaderNodeValToRGB')
    e = r.color_ramp.elements
    stops = ((0.0, 0.30), (0.26, 0.62), (0.44, 0.40), (0.495, 0.13), (0.53, 0.42), (0.60, 1.25), (0.74, 0.92), (0.90, 0.52), (1.0, 0.66))
    while len(e) < len(stops):
        e.new(0.5)
    for q, (at, v) in zip(e, stops):
        q.position, q.color = at, (v, v, v, 1)
    N.link(up, r.inputs[0])
    finish(m, N, N.mix(1.0, base, r.outputs[0], 'MULTIPLY'), None, 0.0, base, glow, night)
    PAINTS[name] = m
    return m


def painted(name, rough=0.0, grain=60, vary=0.1):
    """Takes its colour from the mesh itself, corner by corner."""
    if name in PAINTS:
        return PAINTS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    N = Nodes(m.node_tree)
    a = N.new('ShaderNodeAttribute', attribute_name='color')
    noise = N.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = grain
    noise.inputs['Detail'].default_value = 5
    N.link(N.new('ShaderNodeNewGeometry').outputs['Position'], noise.inputs['Vector'])
    shade = N.math('ADD', 1.0, N.math('MULTIPLY', N.math('SUBTRACT', noise.outputs[0], 0.5), vary * 4))
    k = N.new('ShaderNodeCombineColor')
    for s in k.inputs:
        N.put(s, shade)
    finish(m, N, N.mix(1.0, a.outputs['Color'], k.outputs[0], 'MULTIPLY'), noise.outputs[0] if rough else None, rough, (0, 0, 0))
    PAINTS[name] = m
    return m


def dark(night):
    """Day or night, for whatever shines by itself."""
    for m in PAINTS.values():
        e = m.node_tree.nodes.get('glow')
        if e:
            e.inputs[1].default_value = m['night'] if night else m['glow']


class World:
    """
    The parts of a world. Each may move by itself (`move` is the name of what it moves with), and each comes up out of the
    pizza by itself: from the point `foot`, and `late`, 0 to 1, after the first.
    """

    def __init__(self):
        self.parts, self.moves, self.marks, self.pivots = [], [], {}, {}
        # where a moving part is to be seen in a first look, if that is not where it is lit: a place and a turn
        self.stand = {}
        # and where after dark, if that is somewhere else
        self.evening = {}
        # what moves and lies over other things that do: a cloth, for one. It leaves no shade on them
        self.veils = set()
        # lamps too small to light anything by themselves are helped by a light that nobody sees; `moon` is for a world with few of them
        self.lamps, self.moon = [], 1.0

    def add(self, ob, at=(0, 0, 0), turn=(0, 0, 0), size=1.0, move=None, foot=None, late=None, fine=1.0):
        s = size if isinstance(size, (tuple, list)) else (size,) * 3
        m = Matrix.Translation(Vector(at)) @ Euler(turn).to_matrix().to_4x4() @ Matrix.Diagonal((*s, 1))
        # (where an object says it stands is only worked out now and then: what it was told is always there)
        ob.data.transform(m @ ob.matrix_basis)
        ob.matrix_world = Matrix.Identity(4)
        f = Vector(foot if foot is not None else at)
        ob['foot'] = list(f)
        ob['late'] = float(late if late is not None else 0.25 + 0.5 * min(1, math.hypot(f.x, f.y)))
        ob['fine'] = float(fine)
        ob['move'] = move or ''
        if move and move not in self.moves:
            self.moves.append(move)
        self.parts.append(ob)
        return ob

    def set(self, parts, at=(0, 0, 0), turn=0.0, size=1.0, **more):
        """Several parts that belong together and stand on one spot."""
        for ob in parts:
            self.add(ob, at, (0, 0, turn), size, **{'foot': at, **more})

    def pivot(self, move, at, turn=0.0):
        """The point that a moving part turns about, and which way it was turned when it was lit: 0 faces the visitor."""
        self.pivots[move] = [*(float(v) for v in at), float(turn)]

    def mark(self, name, at):
        """A place the site is to know about: where smoke rises, for one."""
        self.marks[name] = [float(v) for v in at]

    def lamp(self, at, hue, night, day=0.0, size=0.03, to=None, wide=70):
        """Light from a point, in watts by night and by day: all round, or in a cone of `wide` degrees toward `to`."""
        self.lamps.append((at, hue, night, day, size, to, wide))


def land(name, x, y, h, color, mat, inside, flip=False, under=None):
    """Ground from a field of heights. Only what `inside` says is there; it is laid out as it is seen from above. `under` is where water lies below its banks."""
    n, m = h.shape
    keep = inside.ravel()
    at = np.full(n * m, -1, np.int64)
    at[keep] = np.arange(int(keep.sum()))
    i = np.arange(n * m).reshape(n, m)
    q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    q = at[q[(keep[q]).all(1)]]
    if flip:
        q = q[:, ::-1]
    p = np.stack([x, y, h], -1).reshape(-1, 3)[keep].astype(np.float32)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(p))
    me.vertices.foreach_set('co', p.ravel())
    me.loops.add(q.size)
    me.loops.foreach_set('vertex_index', q.astype(np.int32).ravel())
    me.polygons.add(len(q))
    me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype=np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(len(q), bool))
    c = np.c_[np.clip(color.reshape(-1, 3)[keep], 0, 1), np.ones(len(p))].astype(np.float32)
    me.attributes.new('color', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', c.ravel())
    me.uv_layers.new(name='Atlas').data.foreach_set('uv', p[q.ravel(), :2].astype(np.float32).ravel())
    me.attributes.new('charted', 'INT', 'FACE').data.foreach_set('value', np.ones(len(q), np.int32))
    if under is not None:
        me.attributes.new('under', 'INT', 'FACE').data.foreach_set('value', under.ravel()[keep][q].any(1).astype(np.int32))
    me.update(calc_edges=True)
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def tint(ob, fn):
    """Colours a mesh corner by corner: `fn` gets the places and says what colour is there."""
    me = ob.data
    p = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', p)
    c = np.clip(fn(p.reshape(-1, 3)), 0, 1)
    me.attributes.new('color', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[c, np.ones(len(c))].astype(np.float32).ravel())
    return ob


def blob(name, balls, mat, fine=2, smooth=80, faces=320):
    """Round lumps grown into one: clouds, bushes, the bodies of animals. `balls` are x, y, z, radius."""
    bm = bmesh.new()
    for x, y, z, r in balls:
        bmesh.ops.create_icosphere(bm, subdivisions=fine, radius=r, matrix=Matrix.Translation((x, y, z)))
    ob = new_object(name, bm, mat, smooth)
    r = ob.modifiers.new('one', 'REMESH')
    r.mode, r.voxel_size, r.use_smooth_shade = 'VOXEL', min(b[3] for b in balls) * 0.34, True
    s = ob.modifiers.new('soft', 'SMOOTH')
    s.factor, s.iterations = 0.6, 4
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    for k in ('one', 'soft'):
        bpy.ops.object.modifier_apply(modifier=k)
    d = ob.modifiers.new('few', 'DECIMATE')
    d.ratio = min(1, faces / 2 / max(1, len(ob.data.polygons)))
    bpy.ops.object.modifier_apply(modifier='few')
    return ob


def along(points, x, y, steps=14):
    """How far every point is from a line, and how far along the line that is, 0 to 1."""
    p = np.array([v[:2] for v in spline([(a, b, 0) for a, b in points], steps)])
    d, s = np.full(x.shape, 9.0), np.zeros(x.shape)
    n = len(p) - 1
    for i, (a, b) in enumerate(zip(p, p[1:])):
        e = b - a
        t = np.clip(((x - a[0]) * e[0] + (y - a[1]) * e[1]) / max(e @ e, 1e-12), 0, 1)
        q = np.hypot(x - a[0] - e[0] * t, y - a[1] - e[1] * t)
        near = q < d
        d[near], s[near] = q[near], (i + t[near]) / n
    return d, s


def slabs(name, items, mat):
    """Many flat blocks in one mesh, their fronts to -y: the doors of lockers, tiles, lines of print. Each is x, y, z of its middle at the back, width, height, depth."""
    bm = bmesh.new()
    ch = Charts(bm)
    for x, y, z, w, h, d in items:
        o = ch.page()
        ring = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
        front = [bm.verts.new((x + a, y - d, z + b)) for a, b in ring]
        flat = {v: o + Vector(q) for v, q in zip(front, ring)}
        ch.lay(bm.faces.new(front), flat)
        if d < 0.0025:
            # print: nobody sees its sides
            continue
        back = [bm.verts.new((x + a, y, z + b)) for a, b in ring]
        flat.update({v: o + Vector((a * (1 + 2 * d / w), b * (1 + 2 * d / h))) for v, (a, b) in zip(back, ring)})
        for i in range(4):
            j = (i + 1) % 4
            ch.lay(bm.faces.new((back[i], back[j], front[j], front[i])), flat)
    return new_object(name, bm, mat, 20)


def limb(name, a, b, r, mat, r2=None, sides=7):
    """A round limb from one point to another, thinner at its end."""
    a, b = Vector(a), Vector(b)
    pts = [a, a.lerp(b, 0.5), b]
    ob = tube(name, pts, r, mat, sides, caps=True)
    if r2 is not None:
        d = (b - a)
        for v in ob.data.vertices:
            k = max(0.0, min(1.0, (v.co - a).dot(d) / d.length_squared))
            c = a + d * k
            v.co = c + (v.co - c) * (1 + (r2 / r - 1) * k)
    return ob


def robot(k, body, trim, dark, cloth=None, reach=True, fine=True):
    """
    A tin robot that faces -y, `k` high up to the top of its head, with a `cloth` tied over its eyes if it is given one.
    Returns its parts, and those of the arm that it holds out in front of it, on its right.
    """
    parts, arm = [], []
    many = (lambda a, b: a) if fine else (lambda a, b: b)

    def at(ob, *p, turn=(0, 0, 0)):
        ob.location, ob.rotation_euler = [v * k for v in p], turn
        parts.append(ob)
        return ob
    prof = lambda rows: [(r * k, z * k) for r, z in rows]
    for s in (-1, 1):
        at(box('boot', (0.145 * k, 0.25 * k, 0.085 * k), body, 0.030 * k, many(2, 1)), s * 0.105, -0.035, 0)
        parts.append(lathe('shin', prof([(0.040, 0.07), (0.046, 0.105), (0.066, 0.13), (0.072, 0.21), (0.050, 0.262)]), body, many(12, 8), 40))
        parts[-1].location.x = s * 0.105 * k
        at(ball('knee', 0.050 * k, trim, many(10, 7), many(7, 5)), s * 0.105, 0, 0.285)
        parts.append(lathe('thigh', prof([(0.045, 0.30), (0.068, 0.325), (0.066, 0.41), (0.05, 0.445)]), body, many(12, 8), 40))
        parts[-1].location.x = s * 0.105 * k
    parts.append(loft('hips', [(z * k, w * k, d * k, 0.035 * k) for z, w, d in ((0.425, 0.24, 0.13), (0.44, 0.28, 0.17), (0.485, 0.28, 0.17), (0.50, 0.22, 0.13))], body, many(3, 1), axis='Z'))
    parts.append(lathe('waist', prof([(0.07, 0.49), (0.105, 0.505), (0.08, 0.52), (0.105, 0.535), (0.08, 0.55), (0.105, 0.565), (0.07, 0.58)]), dark, many(14, 8), 20))
    parts.append(loft('trunk', [(z * k, w * k, d * k, r * k) for z, w, d, r in ((0.572, 0.24, 0.16, 0.04), (0.60, 0.29, 0.205, 0.045), (0.74, 0.335, 0.23, 0.05), (0.80, 0.325, 0.215, 0.05), (0.825, 0.27, 0.17, 0.05))], body, many(3, 1), axis='Z'))
    at(cyl('gauge', 0.045 * k, 0.014 * k, trim, many(16, 8), 0.004 * k), 0.065, -0.108, 0.725, turn=(math.pi / 2, 0, 0))
    at(cyl('dial', 0.032 * k, 0.016 * k, paint('dial', '#fbf3df', 0.03), many(14, 8)), 0.065, -0.108, 0.725, turn=(math.pi / 2, 0, 0))
    for i, c in enumerate(('#e2452f', '#f0b429', '#4fae62')):
        at(ball('lamp', 0.016 * k, paint(f'lamp{c}', c, 0.0, glow=0.25, night=2.2), many(8, 6), many(5, 4)), -0.085, -0.112, 0.76 - 0.042 * i)
    parts.append(lathe('neck', prof([(0.058, 0.815), (0.045, 0.832), (0.056, 0.848), (0.045, 0.868)]), dark, many(12, 8), 20))
    parts.append(loft('head', [(z * k, w * k, d * k, r * k) for z, w, d, r in ((0.862, 0.19, 0.16, 0.035), (0.878, 0.225, 0.195, 0.045), (0.985, 0.235, 0.205, 0.05), (1.0, 0.215, 0.185, 0.05))], body, many(4, 2), axis='Z'))
    parts.append(lathe('dome', prof([(0.096, 0.998), (0.090, 1.022), (0.062, 1.045), (0.018, 1.056), (0, 1.056)]), body, many(16, 9), 60))
    parts.append(cyl('mast', 0.008 * k, 0.075 * k, dark, 6))
    parts[-1].location.z = 1.05 * k
    at(ball('tip', 0.024 * k, paint('mast tip', '#e2452f', 0.02, glow=0.2, night=2.5), many(10, 7), many(7, 5)), 0, 0, 1.14)
    for s in (-1, 1):
        at(cyl('ear', 0.038 * k, 0.028 * k, trim, many(12, 7), 0.006 * k), s * 0.112, 0, 0.935, turn=(0, s * math.pi / 2, 0))
    parts.append(tube('smile', [(x * k, (-0.1005 + 0.10 * x * x) * k, z * k) for x, z in ((-0.042, 0.908), (-0.022, 0.897), (0, 0.893), (0.022, 0.897), (0.042, 0.908))], 0.0055 * k, paint('ink', '#1c1a1c', 0.0), 5))
    if cloth:
        parts.append(loft('cloth', [(z * k, (0.235 + g) * k, (0.205 + g) * k, 0.052 * k) for z, g in ((0.922, 0.006), (0.927, 0.018), (0.978, 0.018), (0.983, 0.006))], cloth, many(4, 2), axis='Z'))
        at(ball('knot', 0.030 * k, cloth, many(8, 6), many(6, 4)), 0.01, 0.122, 0.952)
        for s, long, drop in ((-1, 0.17, 0.10), (1, 0.14, 0.05)):
            rows = []
            for t in (0, 0.3, 0.65, 1):
                c = Vector((s * (0.01 + 0.05 * t), 0.125 + long * t, 0.952 - drop * t * t + 0.018 * math.sin(t * 7 + s)))
                wide = 0.016 + 0.034 * t
                rows.append([(c + Vector((0.012 * v, 0, wide * v))) * k for v in (-1, 0, 1)])
            parts.append(sheet('tail', rows, cloth))
    else:
        for s in (-1, 1):
            at(ball('eye', 0.026 * k, paint('eye', '#fff3c4', 0.0, glow=0.5, night=3.0), many(10, 7), many(7, 5)), s * 0.05, -0.095, 0.945)

    def arm_of(s, out, elbow, wrist, hand):
        out.append(ball('shoulder', 0.058 * k, trim, many(12, 7), many(8, 5)))
        out[-1].location = (s * 0.195 * k, 0, 0.762 * k)
        a, b, c = (Vector(v) * k for v in ((s * 0.20, 0, 0.75), elbow, wrist))
        out.append(limb('upper', a, b, 0.036 * k, body, 0.032 * k, many(9, 6)))
        out.append(ball('elbow', 0.040 * k, trim, many(9, 6), many(6, 4)))
        out[-1].location = b
        out.append(limb('fore', b, c, 0.034 * k, body, 0.050 * k, many(9, 6)))
        out.append(ball('palm', 0.044 * k, dark, many(9, 6), many(6, 4), 0.8))
        out[-1].location = Vector(hand) * k
        for q in (-1, 1) if fine else ():
            out.append(limb('finger', Vector(hand) * k, (Vector(hand) + Vector((0.012, -0.060, 0.034 * q))) * k, 0.018 * k, dark, 0.013 * k, 6))
    arm_of(1, parts, (0.232, 0.0, 0.62), (0.222, -0.075, 0.52), (0.215, -0.10, 0.485))
    if reach:
        arm_of(-1, arm, (-0.225, -0.145, 0.665), (-0.115, -0.30, 0.70), (-0.095, -0.335, 0.71))
    else:
        arm_of(-1, parts, (-0.232, 0.0, 0.62), (-0.222, -0.075, 0.52), (-0.215, -0.10, 0.485))
    return parts, arm


def letter(k, seal='#d8321f'):
    """A sealed envelope on its edge, long along y; its flap is on the side that looks to -x."""
    paper, line, wax = paint('paper', '#fbf4e2', 0.03, glow=0.06, night=0.10), paint('fold', '#c9b992', 0.0), paint('wax', seal, 0.02, night=0.25, glow=0.05)
    parts = [box('letter', (0.012 * k, 0.30 * k, 0.19 * k), paper, 0.0)]
    parts[0].location.z = -0.095 * k
    for s in (-1, 1):
        parts.append(limb('fold', (-0.0075 * k, s * 0.145 * k, 0.09 * k), (-0.0085 * k, 0, -0.008 * k), 0.0035 * k, line, sides=4))
    w = cyl('wax', 0.030 * k, 0.010 * k, wax, 10)
    w.rotation_euler, w.location = (0, -math.pi / 2, 0), (-0.006 * k, 0, -0.010 * k)
    parts.append(w)
    return parts


def sky(night, lamps=(), moon=1.0):
    """The light a world is baked in. By day the sun is low and to the left; at night the moon stands behind on the right, and the world's own lamps are on."""
    s = bpy.context.scene
    w = s.world = bpy.data.worlds.new('sky')
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (0.10, 0.17, 0.42, 1) if night else (0.60, 0.74, 1.0, 1)
    bg.inputs[1].default_value = 0.30 if night else 0.62
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy = 0.85 * moon if night else 4.4
    sun.angle = math.radians(3 if night else 2)
    sun.color = (0.55, 0.70, 1.0) if night else (1.0, 0.76, 0.50)
    ob = bpy.data.objects.new('sun', sun)
    to = Vector((0.55, 0.35, 0.75)) if night else Vector((-0.80, -0.42, 0.62))
    ob.rotation_euler = to.to_track_quat('Z', 'Y').to_euler()
    s.collection.objects.link(ob)
    for at, hue, after, before, size, to, wide in lamps:
        if not (after if night else before):
            continue
        one = bpy.data.lights.new('lamp', 'SPOT' if to else 'POINT')
        one.energy, one.color, one.shadow_soft_size = after if night else before, lin(hue)[:3], size
        ob = bpy.data.objects.new('lamp', one)
        ob.location = at
        if to:
            one.spot_size, one.spot_blend = math.radians(wide), 0.7
            ob.rotation_euler = (Vector(at) - Vector(to)).to_track_quat('Z', 'Y').to_euler()
        s.collection.objects.link(ob)
