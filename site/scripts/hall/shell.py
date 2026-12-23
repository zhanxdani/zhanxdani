"""
The room itself: floor, walls, ceiling, the window in the back wall, the trims, the lamps.
All sizes are the web scene's (src/scene/Building.tsx): the hall is 8.2 m wide inside, open toward the street.
"""
import math
import os
import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon
from kit import TAU, Charts, Prop, ball, box, cyl, lathe, new_object, plate, rrect, sheet, spline, strips, torus, tube, web
from paint import WORK, paint, deg

X0, X1 = -4.1, 4.1          # inner faces of the side walls
ZB, ZF = -2.6, 2.8          # inner face of the back wall, and the open front
FLOOR = 0.01
RAIL = 1.02                 # top of the wainscot
WIN = (0.75, 3.35, 1.75, 2.72)   # the window: x from, to; y from, to
TILE = 0.41                 # one floor tile
PORTS, PORT, SILL = (-1.2, 0.6), 0.31, 2.1       # the portholes in the left wall: where along it, how wide, how high


def ceil_y(z):
    """The underside of the roof slab (tipped 0.16 rad about x at (3.55, 0.4)), less a hair."""
    return 3.4386 + (z - 0.4) * math.tan(0.16) - 0.02


# ---- what the room is made of
def mats():
    return dict(
        wood=paint('wood', '#c9a888', rough=0.42, art='wood.webp', tile=2.0, grime=0, dust=0, vary=0.02),
        paper=paint('paper', '#ffffff', rough=0.85, art='wallpaper.webp', tile=0.94, grime=0, dust=0, vary=0.02),
        ceiling=paint('ceiling', '#e6dcc4', rough=0.42, grime=0, dust=0, vary=0.03, relief=(os.path.join(WORK, 'tin-height.png'), 0.02)),
        plaster=paint('plaster', '#e6dcc4', rough=0.5, grime=0.5, dust=0, vary=0.03),
        wains=paint('wains', '#5f9f8d', rough=0.42, grime=0.7, vary=0.04),
        cove=paint('cove', '#1d1a19', rough=0.5),
        chrome=paint('chrome', '#d9d4cb', rough=0.16, metal=1, vary=0.03, dust=0, grime=0.5),
        alu=paint('alu', '#c3bfb6', rough=0.34, metal=1, vary=0.05, dust=0.05, brushed=True),
        brass=paint('brass', '#c79a4b', rough=0.24, metal=1, vary=0.05, dust=0.05),
        cream=paint('cream', '#eadfc3', rough=0.36, wear=0.8, coat=0.4),
        white=paint('white', '#f3ead6', rough=0.4, dust=0),
        # what a shade throws back down is counted as a light of its own: see `hanging_light`
        lining=paint('lining', '#f3ead6', rough=0.4, dust=0, clay='#000000'),
        cord=paint('cord', '#1a1512', rough=0.8),
        mint=paint('mint', '#8ec3ab', rough=0.3, wear=0.7, coat=0.5),
        tomato=paint('tomato', '#c23a2f', rough=0.3, wear=0.7, coat=0.5),
        mustard=paint('mustard', '#d9a636', rough=0.3, wear=0.7, coat=0.5),
        bulb=paint('bulb', '#ffd9a6', glow=14),
        hidden=paint('hidden', '#6b4a35', rough=0.8),
    )


def floor_paint():
    """Vinyl tiles, red and cream, marbled along their length, with worn wax over them."""
    from paint import ALL, Nodes, lin
    if 'floor' in ALL:
        return ALL['floor']
    m = bpy.data.materials.new('floor')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    N = Nodes(t)
    geo = N.new('ShaderNodeNewGeometry')
    pos = N.new('ShaderNodeSeparateXYZ')
    N.link(geo.outputs['Position'], pos.inputs[0])
    # tile coordinates from the front left corner of the room
    u = N.math('DIVIDE', N.math('SUBTRACT', pos.outputs[0], X0), TILE)
    v = N.math('DIVIDE', N.math('ADD', pos.outputs[1], ZF), TILE)
    iu, iv = N.math('FLOOR', u), N.math('FLOOR', v)
    odd = N.math('MODULO', N.math('ADD', N.math('ADD', iu, iv), 200.0), 2.0)
    cell = N.new('ShaderNodeCombineXYZ')
    N.link(iu, cell.inputs[0])
    N.link(iv, cell.inputs[1])
    rnd = N.new('ShaderNodeTexWhiteNoise', noise_dimensions='3D')
    N.link(cell.outputs[0], rnd.inputs[0])
    # the streaks run one way on the red tiles and the other on the cream ones
    swap = N.new('ShaderNodeCombineXYZ')
    N.link(N.math('ADD', N.math('MULTIPLY', pos.outputs[0], N.math('ADD', 3.0, N.math('MULTIPLY', odd, 9.0))), N.math('MULTIPLY', rnd.outputs[0], 40.0)), swap.inputs[0])
    N.link(N.math('MULTIPLY', pos.outputs[1], N.math('SUBTRACT', 12.0, N.math('MULTIPLY', odd, 9.0))), swap.inputs[1])
    marble = N.new('ShaderNodeTexNoise')
    marble.inputs['Scale'].default_value = 1.6
    marble.inputs['Detail'].default_value = 8
    marble.inputs['Distortion'].default_value = 0.8
    N.link(swap.outputs[0], marble.inputs['Vector'])
    k = N.ramp(marble.outputs[0], 0.36, 0.68)
    red = N.mix(k, lin('#a02a21'), lin('#bd3b2c'))
    cream = N.mix(k, lin('#dccfb0'), lin('#efe4ca'))
    c = N.mix(odd, red, cream)
    # each tile has faded in its own way
    tone = N.math('ADD', 0.9, N.math('MULTIPLY', rnd.outputs[0], 0.18))
    from paint import N_combine
    c = N.mix(1.0, c, N_combine(N, tone), 'MULTIPLY')
    # the joints
    def edge(x):
        f = N.math('FRACT', x)
        return N.math('MINIMUM', f, N.math('SUBTRACT', 1.0, f))
    gap = N.math('MINIMUM', edge(u), edge(v))
    seam = N.math('SUBTRACT', 1.0, N.ramp(gap, 0.004, 0.016))
    c = N.mix(N.math('MULTIPLY', seam, 0.85), c, (0.018, 0.012, 0.009))
    scuffs = N.new('ShaderNodeTexNoise')
    scuffs.inputs['Scale'].default_value = 3.1
    scuffs.inputs['Detail'].default_value = 9
    scuffs.inputs['Roughness'].default_value = 0.66
    N.link(geo.outputs['Position'], scuffs.inputs['Vector'])
    r = N.math('ADD', 0.15, N.math('MULTIPLY', N.ramp(scuffs.outputs[0], 0.38, 0.72), 0.3))
    r = N.math('ADD', r, N.math('MULTIPLY', seam, 0.4), clamp=True)
    full = N.new('ShaderNodeBsdfPrincipled', name='full')
    N.link(c, full.inputs['Base Color'])
    N.link(r, full.inputs['Roughness'])
    clay = N.new('ShaderNodeBsdfDiffuse', name='clay')
    N.link(N.mix(odd, lin('#a92f25'), lin('#e0d4b6')), clay.inputs[0])
    col = N.new('ShaderNodeEmission', name='color')
    N.link(c, col.inputs[0])
    orm = N.new('ShaderNodeEmission', name='orm')
    pack = N.new('ShaderNodeCombineColor')
    pack.inputs[0].default_value = 1
    N.link(r, pack.inputs[1])
    pack.inputs[2].default_value = 0
    N.link(pack.outputs[0], orm.inputs[0])
    N.new('ShaderNodeOutputMaterial', name='out')
    t.links.new(full.outputs[0], t.nodes['out'].inputs['Surface'])
    ALL['floor'] = m
    return m


def panel(name, corners, mat, uv, layer, prop, cut=1):
    """A flat piece of wall from its corners (web axes, in order); `uv` maps a corner to texture space."""
    bm = bmesh.new()
    vs = [bm.verts.new(web(*c)) for c in corners]
    f = bm.faces.new(vs)
    lay = bm.loops.layers.uv.new('UVMap')
    for loop, c in zip(f.loops, corners):
        loop[lay].uv = uv(*c)
    if cut > 1:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cut - 1, use_grid_fill=True)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob['layer'] = layer
    ob['prop'] = 'shell'
    prop.parts.append(ob)
    return ob


def pierced(name, corners, holes, mat, uv, layer, prop, face):
    """A flat piece of wall with holes in it; `face` is the way it looks."""
    rings = [corners, *holes]
    flat = [web(*c) for r in rings for c in r]
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in flat]
    lay = bm.loops.layers.uv.new('UVMap')
    place = dict(zip(vs, (c for r in rings for c in r)))
    for tri in tessellate_polygon([[web(*c) for c in r] for r in rings]):
        f = bm.faces.new([vs[i] for i in tri])
        f.normal_update()
        if f.normal.dot(face) < 0:
            f.normal_flip()
        if uv:
            for loop in f.loops:
                loop[lay].uv = uv(*place[loop.vert])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob['layer'], ob['prop'] = layer, 'shell'
    prop.parts.append(ob)
    return ob


def build():
    M = mats()
    S = Prop('shell', layer='trim')
    wx0, wx1, wy0, wy1 = WIN
    yb = ceil_y(ZB)

    # floor: one quad, laid out in tiles
    panel('floor', [(X0, FLOOR, ZF), (X1, FLOOR, ZF), (X1, FLOOR, ZB), (X0, FLOOR, ZB)], floor_paint(), lambda x, y, z: ((x - X0) / (TILE * 4), (ZF - z) / (TILE * 4)), 'floor', S)

    # back wall, with the window cut out of it, inside and out
    wood = lambda x, y, z: (x / 2.0, y / 2.0)
    for z, flip in ((ZB, False), (ZB - 0.2, True)):
        xs, ys = (X0 - 0.2, wx0, wx1, X1 + 0.2), (0, wy0, wy1, yb if not flip else 3.2)
        # in one piece, or the baked light would show a seam at every joint
        back = panel('back', [(xs[0], 0, z), (xs[3], 0, z), (xs[3], ys[3], z), (xs[0], ys[3], z)], M['wood'], wood, 'wood', S)
        bm = bmesh.new()
        lay = bm.loops.layers.uv.new('UVMap')
        grid = [[bm.verts.new(web(x, y, z)) for x in xs] for y in ys]
        for i in range(3):
            for j in range(3):
                if (i, j) == (1, 1):
                    continue
                q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
                f = bm.faces.new([grid[a][b] for a, b in (q[::-1] if flip else q)])
                for loop, (a, b) in zip(f.loops, q[::-1] if flip else q):
                    loop[lay].uv = wood(xs[b], ys[a], z)
        bm.to_mesh(back.data)
        bm.free()
    # the reveal round the window
    for q in ([(wx0, wy0, ZB - 0.2), (wx0, wy0, ZB), (wx0, wy1, ZB), (wx0, wy1, ZB - 0.2)], [(wx1, wy0, ZB), (wx1, wy0, ZB - 0.2), (wx1, wy1, ZB - 0.2), (wx1, wy1, ZB)],
              [(wx0, wy1, ZB), (wx1, wy1, ZB), (wx1, wy1, ZB - 0.2), (wx0, wy1, ZB - 0.2)]):
        side = panel('reveal', q, M['wood'], lambda x, y, z: ((x + z) / 2.0, y / 2.0), 'wood', S).data
        if side.polygons[0].normal.dot(web((wx0 + wx1) / 2, (wy0 + wy1) / 2, ZB - 0.1) - side.polygons[0].center) < 0:
            side.flip_normals()

    # side walls: wallpaper over a wainscot, following the slope of the roof
    for side in (-1, 1):
        x = X1 * side
        # it goes on behind the rail: an edge that only just met it would let the outer wall shine through
        q = [(x, RAIL - 0.03, ZB), (x, RAIL - 0.03, ZF), (x, ceil_y(ZF), ZF), (x, ceil_y(ZB), ZB)]
        if side > 0:
            panel('side', q, M['paper'], lambda x, y, z: (-z / 0.94, y / 0.94), 'paper', S)
            continue
        rings = [[(x, SILL + math.sin(TAU * i / 36) * PORT, z + math.cos(TAU * i / 36) * PORT) for i in range(36)] for z in PORTS]
        pierced('side', q, rings, M['paper'], lambda x, y, z: (z / 0.94, y / 0.94), 'paper', S, web(1, 0, 0))
        # the wall is as thick as the back one, and closed on the outside, or daylight would come through it
        out = X0 - 0.2
        pierced('outside', [(out, 0, ZB - 0.2), (out, 0, ZF), (out, ceil_y(ZF), ZF), (out, 3.2, ZB - 0.2)], [[(out, b, c) for _, b, c in r] for r in rings], M['hidden'], None, 'standin', S, web(-1, 0, 0))
        for z in PORTS:
            pane = plate('glass', [(math.cos(TAU * i / 28) * (PORT - 0.012), math.sin(TAU * i / 28) * (PORT - 0.012)) for i in range(28)], 0.001, M['hidden'], 0)
            pane.data.transform(Matrix.Translation(web(X0 - 0.11, SILL, z)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'))
            for v in pane.data.vertices:
                v.co.x = X0 - 0.11
            pane['nobake'] = 1
            S.add(pane, layer='glass')

    # ceiling: pressed tin
    n = 6
    panel('ceiling', [(X0, ceil_y(ZB), ZB), (X1, ceil_y(ZB), ZB), (X1, ceil_y(ZF), ZF), (X0, ceil_y(ZF), ZF)], M['ceiling'], lambda x, y, z: ((x - X0) / 0.547, (z - ZB) / 0.547), 'ceiling', S, cut=4)

    trims(S, M)
    window(S, M)
    return S


def run(prop, name, prof, a, b, mat, layer='trim'):
    """A moulding: a profile of (out from the wall, up) swept straight from a to b along the wall on its left."""
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized()
    out = d.cross(Vector((0, 0, 1)))
    out.z = 0
    out.normalize()
    bm = bmesh.new()
    rows = [[bm.verts.new(p + out * o + Vector((0, 0, u))) for o, u in prof] for p in (a, b)]
    for i in range(len(prof) - 1):
        bm.faces.new((rows[0][i], rows[1][i], rows[1][i + 1], rows[0][i + 1]))
    strips(Charts(bm), rows, False, 2.8)
    ob = new_object(name, bm, mat, 30)
    # recalculated normals of an open strip may face the wall: turn them out
    me = ob.data
    s = sum(p.normal.dot(out) + p.normal.z * 0.2 for p in me.polygons)
    if s < 0:
        me.flip_normals()
    ob['layer'] = layer
    ob['prop'] = 'shell'
    prop.parts.append(ob)
    return ob


def trims(S, M):
    # beaded boards under a ribbed steel rail, a rubber cove at the floor
    board = 0.09
    walls = {
        'right': (web(X1, 0, ZB), web(X1, 0, ZF)),
        'left': (web(X0, 0, ZF), web(X0, 0, ZB)),
    }
    for side, (a, b) in walls.items():
        n = int(round((b - a).length / board))
        d = (b - a) / n
        step = d.normalized()
        out = step.cross(Vector((0, 0, 1)))
        # boards with a V between them: drawn as one folded strip
        bm = bmesh.new()
        lo, hi = 0.09, RAIL - 0.03
        pts = []
        for i in range(n):
            p = a + d * i
            pts += [(p, 0.006), (p + step * 0.007, 0.016), (p + d - step * 0.007, 0.016)]
        pts.append((b, 0.006))
        shade = bm.verts.layers.float.new('shade')
        rows = [[bm.verts.new(p + out * o + Vector((0, 0, h))) for p, o in pts] for h in (lo, hi)]
        ch = Charts(bm)
        for i in range(len(pts) - 1):
            f = bm.faces.new((rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]))
            # the whole wall is one flat chart
            ch.lay(f, {v: Vector(((v.co - a).dot(step), v.co.z)) for v in f.verts})
        # how much darker it is down in a joint than on the board
        for row in rows:
            for v, (_, o) in zip(row, pts):
                v[shade] = 0.62 if o < 0.01 else 0.0
        ob = new_object('boards', bm, M['wains'], 20)
        if sum(p.normal.dot(out) for p in ob.data.polygons) < 0:
            ob.data.flip_normals()
        ob['layer'], ob['prop'] = 'trim', 'shell'
        S.parts.append(ob)
        rail = [(-0.003, RAIL - 0.055), (0.026, RAIL - 0.05)]
        for i in range(3):
            y = RAIL - 0.045 + i * 0.022
            rail += [(0.026, y), (0.034, y + 0.004), (0.034, y + 0.014), (0.026, y + 0.018)]
        rail += [(0.026, RAIL + 0.022), (-0.003, RAIL + 0.03)]
        run(S, 'rail', rail, a, b, M['chrome'])
        run(S, 'cove', [(0.034, 0.0), (0.022, 0.012), (0.018, 0.03), (0.018, 0.095), (0.0, 0.1)], a + Vector((0, 0, FLOOR)), b + Vector((0, 0, FLOOR)), M['cove'])
        # a cornice where the paper meets the tin: it climbs with the roof
        za, zb = (ZB, ZF) if side == 'right' else (ZF, ZB)
        run(S, 'cornice', [(-0.003, -0.11), (0.018, -0.105), (0.024, -0.08), (0.05, -0.05), (0.075, -0.03), (0.08, -0.006), (0.08, 0.02)], a + Vector((0, 0, ceil_y(za))), b + Vector((0, 0, ceil_y(zb))), M['plaster'])
    a, b = web(X0, FLOOR, ZB), web(X1, FLOOR, ZB)
    run(S, 'cove', [(0.034, 0.0), (0.022, 0.012), (0.018, 0.03), (0.018, 0.095), (0.0, 0.1)], a, b, M['cove'])
    run(S, 'cornice', [(-0.003, -0.11), (0.018, -0.105), (0.024, -0.08), (0.05, -0.05), (0.075, -0.03), (0.08, -0.006), (0.08, 0.02)], web(X0, ceil_y(ZB), ZB), web(X1, ceil_y(ZB), ZB), M['plaster'])
    # the beam across the open front: the tin stops here and the porch roof begins
    beam = box('beam', (X1 - X0 + 0.4, 0.12, 0.2), M['chrome'], 0.012)
    S.add(beam, web(0, ceil_y(ZF) - 0.17, ZF + 0.05))
    sill = box('threshold', (X1 - X0 + 0.38, 0.1, 0.016), M['alu'], 0.006)
    S.add(sill, web(0, FLOOR - 0.004, ZF + 0.03))


def window(S, M):
    wx0, wx1, wy0, wy1 = WIN
    w, h = wx1 - wx0, wy1 - wy0
    cx, cy = (wx0 + wx1) / 2, (wy0 + wy1) / 2
    # casing: a flat steel surround on the room side, rounded at the corners
    out = [(x, y) for x, y in rrect(w + 0.15, h + 0.15, 0.07, 6)]
    hole = [(x, y) for x, y in rrect(w - 0.02, h - 0.02, 0.03, 4)]
    S.add(plate('casing', out, 0.03, M['alu'], 0.006, [hole]), web(cx, cy, ZB) + Vector((0, -0.03, 0)))
    for i in (1, 2):
        S.add(box('mullion', (0.05, 0.075, h), M['alu'], 0.008), web(wx0 + w * i / 3, wy0, ZB - 0.11))
    for y in (wy0, wy1 - 0.03):
        S.add(box('frame', (w, 0.06, 0.03), M['alu'], 0.005), web(cx, y, ZB - 0.11))
    for x in (wx0 + 0.015, wx1 - 0.015):
        S.add(box('frame', (0.03, 0.06, h), M['alu'], 0.005), web(x, wy0, ZB - 0.11))
    S.add(box('sill', (w + 0.24, 0.34, 0.035), M['cream'], 0.012, 3), web(cx, wy0 - 0.032, ZB - 0.02))
    glass = panel('glass', [(wx0, wy0, ZB - 0.11), (wx1, wy0, ZB - 0.11), (wx1, wy1, ZB - 0.11), (wx0, wy1, ZB - 0.11)], M['hidden'], lambda x, y, z: ((x - wx0) / w, (y - wy0) / h), 'glass', S)
    glass['nobake'] = 1
    cactus(M, (1.12, wy0 + 0.004, ZB + 0.03))


def cactus(M, at):
    """A desert plant on the sill, black against the sky."""
    green = paint('cactus', '#4e7040', rough=0.6, grime=0.7, dust=0.05, vary=0.12)
    P = Prop('cactus', at, 0.4)
    P.add(lathe('pot', [(0, 0.0), (0.04, 0.0), (0.046, 0.006), (0.055, 0.075), (0.06, 0.078), (0.06, 0.092), (0.053, 0.092), (0.051, 0.08)], M['tomato'], 28))
    P.add(cyl('soil', 0.051, 0.006, M['cord'], 20), (0, 0, 0.078))

    def ribbed(name, pts, r):
        ob = tube(name, spline(pts, 6), lambda t: r * (1 if t < 0.8 else max(0.12, math.sqrt(max(0, 1 - ((t - 0.8) / 0.2) ** 2)))), green, 20)
        n = 20
        for i, v in enumerate(ob.data.vertices):
            ring = i // n * n
            c = sum((ob.data.vertices[j].co for j in range(ring, min(ring + n, len(ob.data.vertices)))), Vector()) / n
            if i % 2:
                v.co = c + (v.co - c) * 0.84
        P.add(ob)
    ribbed('trunk', [(0, 0, 0.07), (0.002, 0, 0.16), (0, 0, 0.26), (0.003, 0, 0.34)], 0.027)
    ribbed('arm', [(0.012, 0, 0.17), (0.055, 0, 0.175), (0.072, 0, 0.21), (0.073, 0, 0.27)], 0.017)
    ribbed('arm', [(-0.012, 0, 0.13), (-0.05, 0.005, 0.134), (-0.064, 0.005, 0.165), (-0.064, 0.005, 0.205)], 0.0155)


def pendant(at, drop, shade, name, big=1.0, layer='props'):
    """A spun enamel dome on a cord: white inside, a rolled lip, a pierced brass crown. `at` is the ceiling hook."""
    M = mats()
    P = Prop(name, at, layer=layer)
    P.add(lathe('rose', [(0, 0.0), (0.05, 0.0), (0.052, -0.006), (0.03, -0.022), (0.008, -0.03), (0, -0.03)], M['brass'], 24))
    P.add(cyl('cord', 0.006, drop, M['cord'], 6), (0, 0, -drop))
    z = -drop
    b = big
    P.add(lathe('crown', [(0, 0.075), (0.018, 0.075), (0.024, 0.06), (0.024, 0.03), (0.046, 0.022), (0.05, 0.0), (0.05, -0.03), (0.06, -0.045)], M['brass'], 24), (0, 0, z))
    dome = [(0.058, -0.04), (0.075, -0.046), (0.13 * b, -0.075), (0.19 * b, -0.125), (0.228 * b, -0.18), (0.25 * b, -0.235), (0.262 * b, -0.243), (0.268 * b, -0.252), (0.262 * b, -0.262), (0.252 * b, -0.258)]
    P.add(lathe('dome', dome, shade, 44, 60), (0, 0, z))
    inner = [(0.05, -0.05), (0.075, -0.056), (0.125 * b, -0.084), (0.182 * b, -0.132), (0.22 * b, -0.186), (0.243 * b, -0.24), (0.252 * b, -0.258)]
    P.add(lathe('lining', inner[::-1], M['lining'], 44, 60), (0, 0, z))
    P.add(cyl('socket', 0.021, 0.05, M['brass'], 16), (0, 0, z - 0.105))
    glass = [(0.015, -0.10), (0.017, -0.112), (0.030, -0.132), (0.041, -0.155), (0.044, -0.172), (0.040, -0.191), (0.027, -0.208), (0.012, -0.2155), (0, -0.217)]
    P.add(lathe('bulb', glass, M['bulb'], 20, 60), (0, 0, z), layer='standin' if layer == 'standin' else 'pendant')
    return P, web(*at) + Vector((0, 0, z - 0.17))


def lamp_light(name, co, watts, r=0.05, color=(1.0, 0.66, 0.36), kind='POINT', aim=None, cone=None, blend=0.5):
    l = bpy.data.lights.new(name, kind)
    l.energy = watts
    l.color = color
    l.shadow_soft_size = r
    if kind == 'SPOT':
        l.spot_size = math.radians(cone)
        l.spot_blend = blend
    ob = bpy.data.objects.new(name, l)
    ob.location = co
    if aim is not None:
        ob.rotation_euler = (Vector(aim) - Vector(co)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(ob)
    return ob


def hanging_light(name, bulb, watts, big=1.0):
    """
    The light of a pendant: the bulb, and the white inside of the shade, which catches two thirds of what the
    bulb gives and sends it down again. Chasing that by chance would leave the whole room grainy.
    """
    lamp_light(name, bulb, watts)
    l = lamp_light(name + '-shade', bulb + Vector((0, 0, -0.082)), watts * 0.45, kind='AREA').data
    l.shape = 'DISK'
    l.size = 0.48 * big
