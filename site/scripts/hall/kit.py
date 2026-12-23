"""
A small modelling kit on top of Blender's bmesh: rounded boxes, lofts, lathes, swept tubes, text.

Every helper returns a plain mesh object. A thing is built in its own frame (X right, Y away from
the viewer, Z up, so its front faces -Y) and then stood in the diner with `Prop`, which takes the
position and the turn the web scene uses: x right, y up, z toward the street.
"""
import math
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

TAU = math.tau
FONTS = {}


# The longest strip a bar or a band is unrolled into: longer ones are cut, or they would not pack.
STRIP = 0.42


class Charts:
    """
    Lays faces out flat as they are made, for whatever unrolls better than it can be projected:
    tubes and bands become strips, turned things become discs and strips. Faces laid out here are
    marked, and the bake leaves them as they are. Only the shapes matter: sizes are evened out later.
    """

    def __init__(self, bm):
        self.bm = bm
        self.uv = bm.loops.layers.uv.new('Atlas')
        self.done = bm.faces.layers.int.new('charted')
        self.n = 0

    def page(self):
        """Somewhere of its own, so that two charts never touch."""
        self.n += 1
        return Vector((self.n * 10.0, 0))

    def lay(self, face, where):
        """`where` gives the place of each of the face's vertices."""
        for loop in face.loops:
            loop[self.uv].uv = where[loop.vert]
        face[self.done] = 1


def strips(ch, rings, closed, longest=STRIP):
    """
    Lays out the faces between rows of vertices. `rings[i][k]` is a grid, wrapped round in k when `closed`;
    it is cut across whichever way it is longer.
    """
    n, m = len(rings), len(rings[0])
    # the distance along i, and round k at the widest row
    di = [0.0]
    for a, b in zip(rings, rings[1:]):
        di.append(di[-1] + max((a[k].co - b[k].co).length for k in range(0, m, max(1, m // 6))))
    cols = m + 1 if closed else m
    best, dk = -1, None
    for row in rings:
        d = [0.0]
        for k in range(1, cols):
            d.append(d[-1] + (row[k % m].co - row[k - 1].co).length)
        if d[-1] > best:
            best, dk = d[-1], d
    cut_i, cut_k = [0] * n, [0] * cols
    if di[-1] > longest:
        parts = math.ceil(di[-1] / longest)
        cut_i = [min(int(d / di[-1] * parts), parts - 1) for d in di]
    if best > longest:
        parts = math.ceil(best / longest)
        cut_k = [min(int(d / best * parts), parts - 1) for d in dk]
    pages = {}
    for i in range(n - 1):
        for k in range(cols - 1):
            vs = (rings[i][k], rings[i][(k + 1) % m], rings[i + 1][(k + 1) % m], rings[i + 1][k])
            if len(set(vs)) < 4:
                continue
            f = ch.bm.faces.get(vs)
            if f is None:
                continue
            key = (cut_i[i], cut_k[k])
            if key not in pages:
                pages[key] = ch.page()
            o = pages[key]
            ch.lay(f, {vs[0]: o + Vector((di[i], dk[k])), vs[1]: o + Vector((di[i], dk[k + 1])), vs[2]: o + Vector((di[i + 1], dk[k + 1])), vs[3]: o + Vector((di[i + 1], dk[k]))})


def web(x, y, z):
    """A point of the web scene in Blender's axes."""
    return Vector((x, -z, y))


def new_object(name, bm, mat, smooth=38):
    """Turns a bmesh into an object with one material; edges sharper than `smooth` degrees stay sharp."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    limit = math.radians(smooth)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < limit
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def box(name, size, mat, bevel=0.008, seg=2, taper=None):
    """A box standing on z = 0. `taper` scales its top (x, y)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    sx, sy, sz = size
    for v in bm.verts:
        top = v.co.z > 0
        k = taper if taper and top else (1, 1)
        v.co = Vector((v.co.x * sx * k[0], v.co.y * sy * k[1], (v.co.z + 0.5) * sz))
    b = min(bevel, min(size) * 0.49)
    if b > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
    return new_object(name, bm, mat)


def rrect(w, h, r, n=4):
    """The outline of a rounded rectangle about the origin, counter-clockwise, `n` steps to a corner."""
    r = max(min(r, w / 2 - 1e-4, h / 2 - 1e-4), 1e-4)
    pts = []
    for cx, cz, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + math.cos(a) * r, cz + math.sin(a) * r))
    return pts


def loft(name, sections, mat, n=4, caps=(True, True), axis='Y', smooth=38):
    """
    Rounded rectangles strung along an axis and skinned: cases, housings, cushions.
    A section is (at, width, height, radius[, shift x, shift z]).
    """
    bm = bmesh.new()
    rings = []
    for s in sections:
        at, w, h, r = s[:4]
        dx, dz = (s[4], s[5]) if len(s) > 4 else (0, 0)
        ring = []
        for x, z in rrect(w, h, r, n):
            co = (x + dx, at, z + dz) if axis == 'Y' else (x + dx, z + dz, at)
            ring.append(bm.verts.new(co))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(len(a)):
            j = (i + 1) % len(a)
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if caps[0]:
        bm.faces.new(rings[0])
    if caps[1]:
        bm.faces.new(rings[-1])
    if not any(caps):
        strips(Charts(bm), rings, True)
    elif max(s[1] for s in sections) > 0.3:
        m = n // 2
        lines = [e for c in range(4) for a, b in zip(rings, rings[1:]) if (e := bm.edges.get((a[c * (n + 1) + m], b[c * (n + 1) + m])))]
        bmesh.ops.split_edges(bm, edges=lines)
    return new_object(name, bm, mat, smooth)


def lathe(name, profile, mat, seg=36, smooth=38, arc=TAU):
    """A profile of (radius, height) points turned about the Z axis."""
    bm = bmesh.new()
    full = abs(arc - TAU) < 1e-6
    cols = seg if full else seg + 1
    rows = []
    for r, z in profile:
        if r < 1e-6:
            rows.append([bm.verts.new((0, 0, z))])
        else:
            rows.append([bm.verts.new((math.cos(arc * i / seg) * r, math.sin(arc * i / seg) * r, z)) for i in range(cols)])
    for a, b in zip(rows, rows[1:]):
        for i in range(seg):
            j = (i + 1) % cols
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                bm.faces.new((a[0], b[i], b[j]))
            elif len(b) == 1:
                bm.faces.new((a[i], b[0], a[j]))
            else:
                bm.faces.new((a[i], b[i], b[j], a[j]))
    turned(Charts(bm), profile, rows, seg, cols)
    return new_object(name, bm, mat, smooth)


def turned(ch, profile, rows, seg, cols):
    """Lays out a turned thing: what faces along the axis as discs, what faces outward as strips."""
    n = len(profile)
    step = [math.hypot(profile[k + 1][0] - profile[k][0], profile[k + 1][1] - profile[k][1]) for k in range(n - 1)]
    small = max(r for r, _ in profile) < 0.045
    kind = []
    if small:
        # a knob or a bead: opened like an umbrella from whichever end closes on the axis
        top, end = profile[0][0] < 1e-6, profile[-1][0] < 1e-6
        wide = max(range(n), key=lambda k: profile[k][0])
        kind = ['a' if (top and (not end or k < wide)) else 'b' if end else 'w' for k in range(n - 1)]
    else:
        for k in range(n - 1):
            dr, dz = profile[k + 1][0] - profile[k][0], profile[k + 1][1] - profile[k][1]
            kind.append(('a' if dr > 0 else 'b') if abs(dz) <= abs(dr) * 1.1 else 'w')
    k = 0
    while k < n - 1:
        e = k
        while e + 1 < n - 1 and kind[e + 1] == kind[k]:
            e += 1
        if kind[k] == 'w':
            if len(rows[k]) > 1 and len(rows[e + 1]) > 1:
                strips(ch, rows[k:e + 2], cols == seg)
        else:
            # radii grow with the distance walked from the inner end
            order = range(k, e + 2) if kind[k] == 'a' else range(e + 1, k - 1, -1)
            rho, last = {}, None
            for q in order:
                rho[q] = profile[q][0] if last is None else rho[last] + step[min(q, last)]
                last = q
            o = ch.page()
            spot = {}
            for q in range(k, e + 2):
                for i, v in enumerate(rows[q]):
                    a = TAU * i / seg if len(rows[q]) > 1 else 0
                    spot[v] = o + Vector((math.cos(a), math.sin(a))) * (rho[q] if len(rows[q]) > 1 else 0)
            for q in range(k, e + 1):
                a, b = rows[q], rows[q + 1]
                for i in range(seg):
                    j = (i + 1) % cols
                    vs = (a[0], b[i], b[j]) if len(a) == 1 else (a[i], b[0], a[j]) if len(b) == 1 else (a[i], b[i], b[j], a[j])
                    if len(a) == 1 and len(b) == 1:
                        continue
                    f = ch.bm.faces.get(vs)
                    if f:
                        ch.lay(f, spot)
        k = e + 1


def cyl(name, r, h, mat, seg=24, bevel=0.0, r2=None):
    """A cylinder (or a cone frustum) standing on z = 0, its rims rounded by `bevel`."""
    r2 = r if r2 is None else r2
    b = min(bevel, h * 0.49, r * 0.9, r2 * 0.9)
    if b > 0:
        c = b * 0.3
        prof = [(0, 0), (r - b, 0), (r - c, c), (r, b), (r2, h - b), (r2 - c, h - c), (r2 - b, h), (0, h)]
    else:
        prof = [(0, 0), (r, 0), (r2, h), (0, h)]
    return lathe(name, prof, mat, seg)


def spline(points, steps=8, closed=False):
    """A smooth line through the points (Catmull-Rom)."""
    p = [Vector(q) for q in points]
    out = []
    n = len(p)
    spans = n if closed else n - 1
    for i in range(spans):
        a = p[(i - 1) % n] if closed or i > 0 else p[0] * 2 - p[1]
        b, c = p[i], p[(i + 1) % n]
        d = p[(i + 2) % n] if closed or i + 2 < n else p[-1] * 2 - p[-2]
        for k in range(steps):
            t = k / steps
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed:
        out.append(p[-1].copy())
    return out


def tube(name, points, r, mat, sides=8, closed=False, caps=True, flat=1.0):
    """A round bar bent along a line of points. `r` may be a function of 0..1 along it; `flat` squashes it."""
    p = [Vector(q) for q in points]
    n = len(p)
    bm = bmesh.new()
    rings = []
    normal = None
    for i in range(n):
        if closed:
            t = (p[(i + 1) % n] - p[i - 1]).normalized()
        else:
            t = (p[min(i + 1, n - 1)] - p[max(i - 1, 0)]).normalized()
        if normal is None:
            up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((0, 1, 0))
            normal = (up - t * up.dot(t)).normalized()
        else:
            normal = (normal - t * normal.dot(t)).normalized()
        side = t.cross(normal)
        rad = r(i / (n - 1)) if callable(r) else r
        rings.append([bm.verts.new(p[i] + (normal * math.cos(TAU * k / sides) * flat + side * math.sin(TAU * k / sides)) * rad) for k in range(sides)])
    pairs = list(zip(rings, rings[1:]))
    if closed:
        # the frame may have turned on its way round: join the last ring to the first where they lie closest
        a, b = rings[-1], rings[0]
        k0 = min(range(sides), key=lambda k: (a[0].co - b[k].co).length)
        pairs.append((a, b[k0:] + b[:k0]))
    for a, b in pairs:
        for k in range(sides):
            j = (k + 1) % sides
            bm.faces.new((a[k], a[j], b[j], b[k]))
    if caps and not closed:
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1])
    ch = Charts(bm)
    strips(ch, rings, True)
    if closed:
        strips(ch, [pairs[-1][0], pairs[-1][1]], True)
    return new_object(name, bm, mat, 50)


def torus(name, R, r, mat, seg=40, sides=10):
    """A ring lying flat about the Z axis."""
    return tube(name, [(math.cos(TAU * i / seg) * R, math.sin(TAU * i / seg) * R, 0) for i in range(seg)], r, mat, sides, closed=True)


def ball(name, r, mat, seg=16, rows=10, squash=1.0):
    return lathe(name, [(math.sin(math.pi * i / rows) * r, -math.cos(math.pi * i / rows) * r * squash) for i in range(rows + 1)], mat, seg, 60)


def plate(name, outline, depth, mat, bevel=0.0, holes=(), seg=2):
    """A flat shape cut from a sheet: an outline (x, z) with holes, `depth` thick, its front at y = 0."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '2D'
    cu.fill_mode = 'BOTH'
    cu.extrude = max(depth / 2 - bevel, 0)
    cu.bevel_depth = bevel
    cu.bevel_resolution = max(seg - 1, 0)
    cu.offset = -bevel
    for ring in (outline, *holes):
        sp = cu.splines.new('POLY')
        sp.points.add(len(ring) - 1)
        for q, (x, y) in zip(sp.points, ring):
            q.co = (x, y, 0, 1)
        sp.use_cyclic_u = True
    me = to_mesh(name, cu)
    me.transform(Matrix.Translation((0, depth / 2, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))

    def span(ring):
        return min(q[0] for q in ring), max(q[0] for q in ring), min(q[1] for q in ring), max(q[1] for q in ring)

    def bars(bm):
        for h in holes:
            x0, x1, z0, z1 = span(h)
            a0, a1, b0, b1 = span(outline)
            if (x1 - x0) * (z1 - z0) < 0.12 * (a1 - a0) * (b1 - b0) or x1 - x0 < 0.15:
                continue
            for x in (x0, x1):
                cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=(x, 0, 0), plane_no=(1, 0, 0))
                bmesh.ops.split_edges(bm, edges=[g for g in cut['geom_cut'] if isinstance(g, bmesh.types.BMEdge)])
    return finish(name, me, mat, then=bars)


def text(name, s, size, mat, font, extrude=0.0015, spacing=1.0, align='CENTER'):
    """
    Raised letters facing -Y, centred on the origin, `size` tall. Print and engraving (anything raised
    less than 2 mm) is just the faces, standing off by that much: their sides would never be seen.
    """
    flat = extrude < 0.002
    if font not in FONTS:
        FONTS[font] = bpy.data.fonts.load(font)
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = s
    cu.font = FONTS[font]
    cu.size = size
    cu.extrude = 0 if flat else extrude
    cu.resolution_u = 1 if size < 0.03 else 2
    cu.space_character = spacing
    cu.align_x = align
    cu.align_y = 'CENTER'
    me = to_mesh(name, cu)
    me.transform(Matrix.Translation((0, -extrude if flat else 0, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    ob = finish(name, me, mat)
    if flat and sum(p.normal.y for p in ob.data.polygons) > 0:
        ob.data.flip_normals()
    return ob


def to_mesh(name, curve):
    ob = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(ob)
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob)
    bpy.data.curves.remove(curve)
    return me


def finish(name, me, mat, smooth=38, then=None):
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bpy.data.meshes.remove(me)
    if then:
        then(bm)
    return new_object(name, bm, mat, smooth)


def sheet(name, grid, mat, uv=None, smooth=80):
    """A surface from rows of points; `uv` lays 0..1 across it, along the row and along the rows."""
    bm = bmesh.new()
    rows = [[bm.verts.new(Vector(q)) for q in row] for row in grid]
    layer = bm.loops.layers.uv.new('UVMap')
    nr, nc = len(rows) - 1, len(rows[0]) - 1
    for i in range(nr):
        for j in range(nc):
            f = bm.faces.new((rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]))
            for loop, (a, b) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))):
                loop[layer].uv = (b / nc, a / nr)
    for f in bm.faces:
        f.smooth = True
    limit = math.radians(smooth)
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < limit
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


class Prop:
    """One thing in the diner. `at` and `turn` are what the web scene would give its group."""

    def __init__(self, name, at=(0, 0, 0), turn=0.0, layer='props'):
        self.name = name
        self.layer = layer
        self.parts = []
        self.frame = Matrix.Translation(web(*at)) @ Matrix.Rotation(turn, 4, 'Z')

    def add(self, ob, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), layer=None, fine=1.0):
        """
        Puts a part in the thing's own frame; `rot` is in radians about X, Y, Z.
        `fine` is its share of the texture: less for what is dark, plain or out of the way.
        """
        ob.matrix_world = self.frame @ Matrix.LocRotScale(Vector(at), Euler(rot), Vector(scale))
        ob['layer'] = layer or self.layer
        ob['prop'] = self.name
        ob['fine'] = fine
        self.parts.append(ob)
        return ob

    def copy(self, ob, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), layer=None, mat=None, fine=1.0):
        """Another of the same part. The mesh is shared unless it is to be made of something else."""
        me = ob.data
        if mat:
            me = me.copy()
            me.materials.clear()
            me.materials.append(mat)
        dup = bpy.data.objects.new(ob.name, me)
        bpy.context.scene.collection.objects.link(dup)
        return self.add(dup, at, rot, scale, layer or ob.get('layer'), fine)


def skin(name, rings, mat, caps=(True, True), smooth=38):
    """Skins any closed outlines that have the same number of points, one after another."""
    bm = bmesh.new()
    rows = [[bm.verts.new(Vector(q)) for q in ring] for ring in rings]
    for a, b in zip(rows, rows[1:]):
        for i in range(len(a)):
            j = (i + 1) % len(a)
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if caps[0]:
        bm.faces.new(rows[0])
    if caps[1]:
        bm.faces.new(rows[-1])
    strips(Charts(bm), rows, True)
    return new_object(name, bm, mat, smooth)


def arch(w, h, r=0.02, n=20, steps=2):
    """An outline (x, z) with a round top as wide as itself and small round feet, standing on z = 0."""
    pts = [(math.cos(math.pi * i / n) * w / 2, h - w / 2 + math.sin(math.pi * i / n) * w / 2) for i in range(n + 1)]
    for cx, a0 in ((-w / 2 + r, 180), (w / 2 - r, 270)):
        for i in range(steps + 1):
            a = math.radians(a0 + 90 * i / steps)
            pts.append((cx + math.cos(a) * r, r + math.sin(a) * r))
    return pts


def prism(name, side, width, mat, bevel=0.01, seg=2):
    """A profile seen from the right (y, z), `width` across: sloped consoles and wedges."""
    bm = bmesh.new()
    vs = [[bm.verts.new((x, y, z)) for y, z in side] for x in (-width / 2, width / 2)]
    n = len(side)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((vs[0][i], vs[0][j], vs[1][j], vs[1][i]))
    bm.faces.new(vs[0])
    bm.faces.new(vs[1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
    return new_object(name, bm, mat)


def lens(name, r, bulge, mat, seg=32, rows=5):
    """A round screen facing -Y, swelling by `bulge`, with a square picture laid flat across it."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    c = bm.verts.new((0, -bulge, 0))
    rings = []
    for k in range(1, rows + 1):
        q = r * k / rows
        rings.append([bm.verts.new((math.cos(TAU * i / seg) * q, -bulge * (1 - (k / rows) ** 2), math.sin(TAU * i / seg) * q)) for i in range(seg)])
    for i in range(seg):
        j = (i + 1) % seg
        bm.faces.new((c, rings[0][i], rings[0][j]))
        for a, b in zip(rings, rings[1:]):
            bm.faces.new((a[i], b[i], b[j], a[j]))
    for f in bm.faces:
        for loop in f.loops:
            loop[uv].uv = (0.5 + loop.vert.co.x / (2 * r), 0.5 + loop.vert.co.z / (2 * r))
    return new_object(name, bm, mat, 80)


def bend(ob, k, along='x', push='y'):
    """Curves a part: pushes it along one axis by k times the square of another."""
    for v in ob.data.vertices:
        setattr(v.co, push, getattr(v.co, push) + k * getattr(v.co, along) ** 2)
    return ob


def merge(name, obs):
    """Joins parts that move or repeat together into one mesh, keeping where each stands."""
    bm = bmesh.new()
    mats = []
    for o in obs:
        me = o.data.copy()
        me.transform(o.matrix_world)
        slot = {}
        for i, m in enumerate(me.materials):
            if m not in mats:
                mats.append(m)
            slot[i] = mats.index(m)
        for p in me.polygons:
            p.material_index = slot.get(p.material_index, 0)
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        bpy.data.objects.remove(o)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob
