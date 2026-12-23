"""
Turns the model into what the site loads. Each step leaves its result in .work/, so one can be redone
without the others:

    python bake.py mesh                 build, drop what is never seen, unwrap -> hall.blend
    python bake.py color|orm            the atlas for the furniture
    python bake.py floor                the tiling picture of the floor
    python bake.py lamps|own|sky props|shell [samples]   light, for the furniture or for the room
    python bake.py probe                what the room looks like from its middle, for reflections
    python bake.py glb                  the meshes themselves

Then pack.py encodes the pictures and the meshes into public/hall/.
"""
import json
import math
import os
import random
import sys
import time
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import web  # noqa: E402
from paint import WORK, lin  # noqa: E402

BLEND = os.path.join(WORK, 'hall.blend')
ATLAS = 2048
LIGHT = 1024
PROBE = (1.7, 1.55, 0.1)        # where the room is photographed from: clear of the furniture

ROOM = ('floor', 'wood', 'paper', 'ceiling', 'trim')
# parts the site moves; the rest of the furniture is one mesh
MOVING = ('live_reel', 'live_reel2', 'live_disc', 'live_arm', 'live_pen', 'live_hour', 'live_minute', 'live_second')
SPINS = ('live_reel', 'live_disc', 'live_hour', 'live_minute', 'live_second')
# parts with a picture of their own: they take light from the furniture's lightmap
PICTURES = ('live_paper', 'poster')
SCREENS = ('live_term', 'live_scope')
# what shines, by the slot the site switches it with; 1 and 2 are the unlit parts of the two things one can click
GLOW = {'lab': 1, 'jukebox': 2, 'live_arch': 3, 'live_glow': 4, 'live_keys': 5, 'live_lamps': 9, 'live_bulb': 21, 'live_strip': 22, 'live_ruby': 23, 'pendant': 24}


def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def select(obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]


def join(name, obs):
    for o in obs:
        if o.data.users > 1:
            o.data = o.data.copy()
    select(obs)
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = ob.data.name = name
    ob.data.transform(ob.matrix_world)
    ob.matrix_world.identity()
    return ob


def number(ob, i):
    """What the site calls this part by, and how finely it is to be painted: kept on the mesh, so that joining does not lose them."""
    me = ob.data
    me.attributes.new('_I', 'FLOAT', 'POINT').data.foreach_set('value', np.full(len(me.vertices), float(i), np.float32))
    me.attributes.new('fine', 'FLOAT', 'FACE').data.foreach_set('value', np.full(len(me.polygons), float(ob.get('fine', 1)), np.float32))


def flatten(ob, small=0.085):
    """
    A small part gets one island: seen from its best side, with the other sides folded out around it.
    Letters are left as they are, but painted coarsely: they are one colour all over.
    """
    me = ob.data
    if 'charted' in me.attributes or not me.polygons:
        return
    if ob.name.startswith(('name', 'title')):
        me.attributes['fine'].data.foreach_set('value', np.full(len(me.polygons), 0.2, np.float32))
        return
    co = np.array([v.co for v in me.vertices])
    if (co.max(0) - co.min(0)).max() > small:
        return
    n = np.array([p.normal for p in me.polygons])
    a = np.array([p.area for p in me.polygons])
    axes = np.vstack([np.eye(3), -np.eye(3)])
    # the side most of what is left faces, now that the hidden faces are gone
    ax = axes[np.argmax(((n @ axes.T).clip(0) * a[:, None]).sum(0))]
    u = np.array([ax[1], ax[2], ax[0]])
    v = np.cross(ax, u)
    deep = (co @ ax).max() - co @ ax
    q = np.stack([co @ u, co @ v], 1)
    q -= (q.max(0) + q.min(0)) / 2
    r = np.linalg.norm(q, axis=1, keepdims=True)
    q += q / np.maximum(r, 1e-6) * deep[:, None]
    uv = me.uv_layers.get('Atlas') or me.uv_layers.new(name='Atlas')
    vi = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('vertex_index', vi)
    uv.data.foreach_set('uv', q[vi].astype(np.float32).ravel())
    me.attributes.new('charted', 'INT', 'FACE').data.foreach_set('value', np.ones(len(me.polygons), np.int32))


# ---- mesh
def eyes():
    """Where a camera may be: all over the free floor, and out on the street in front."""
    pts = []
    for x in (-3.4, -1.6, 0.0, 0.9, 1.7, 2.4, 3.0, 3.6):
        for z in (-1.7, -1.2, -0.6, 0.1, 0.9, 1.7, 2.6):
            for y in (0.45, 1.0, 1.55, 2.1, 2.8):
                # not inside the counter, the bench or the machines along the back wall
                if (x < 1.4 and 0.35 < z < 1.25 and y < 1.1) or (x > 3.1 and z < 0.5 and y < 1.7) or (z < -1.55 and y < 1.8) or (x < -1.3 and z < -0.6):
                    continue
                pts.append(web(x, y, z))
    for x in (-2.5, 0.0, 2.5, 4.5):
        for z in (4.5, 7.5, 11):
            for y in (1.2, 2.4, 4.0):
                pts.append(web(x, y, z))
    # and round the back, looking in through the window
    for x in (0.4, 2.1, 3.8):
        for z in (-4.2, -6.5):
            pts.append(web(x, 1.7, z))
    return pts


class Solid:
    """Everything that can stand between an eye and a face, as one tree. The site's own outer walls count."""

    def __init__(self):
        vs = [web(x, y, z) for x in (-4.13, 4.13) for y, z in ((-0.1, -2.75), (-0.1, 2.83), (4.2, 2.83), (4.2, -2.75))]
        # and the chrome that closes their front ends
        vs += [web(x * s, y, 2.83) for s in (-1, 1) for x, y in ((4.1, -0.1), (4.34, -0.1), (4.34, 4.2), (4.1, 4.2))]
        fs, n = [[4 * i + j for j in range(4)] for i in range(4)], 16
        self.start = {}         # the number of each part's first face
        self.labels = [(0, None)]
        for o in bpy.data.objects:
            if o.type != 'MESH' or o.get('layer') == 'glass':
                continue
            m = o.matrix_world
            self.start[o.name] = len(fs)
            self.labels.append((len(fs), None if o.get('layer') == 'standin' else f"{o.get('prop')}/{o.name.split('.')[0]}"))
            vs += [m @ v.co for v in o.data.vertices]
            fs += [[n + i for i in p.vertices] for p in o.data.polygons]
            n += len(o.data.vertices)
        self.vs, self.fs = vs, fs
        self.tree = BVHTree.FromPolygons(vs, fs, epsilon=0)
        self.ray_cast = self.tree.ray_cast

    def looks(self, spots, n, seed):
        """Rays from the eyes to places all over everything: small parts get more of them than their size would."""
        rnd = np.random.default_rng(seed)
        size = np.array([(self.vs[f[1]] - self.vs[f[0]]).cross(self.vs[f[2]] - self.vs[f[0]]).length for f in self.fs]) ** 0.5 + 1e-4
        for i, k, a, b, c in zip(rnd.choice(len(self.fs), n, p=size / size.sum()), rnd.integers(0, len(spots), n), rnd.random(n), rnd.random(n), rnd.random(n)):
            f = self.fs[i]
            j = 1 + int(c * (len(f) - 2))
            x, y, z = self.vs[f[0]], self.vs[f[j]], self.vs[f[j + 1]]
            if a + b > 1:
                a, b = 1 - a, 1 - b
            eye = spots[k]
            yield eye, (x + (y - x) * a + (z - x) * b - eye).normalized()

    def glance(self, spots, n=1500000, near=1.0):
        """For both sides of every face, how close an eye that happened to look at it was (0 when none did)."""
        out = np.zeros((2, len(self.fs)), np.float32)
        for eye, d in self.looks(spots, n, 5):
            at, normal, i, far = self.ray_cast(eye, d)
            if at is not None:
                side = int(normal.dot(d) > 0)
                out[side, i] = max(out[side, i], 1 / max(far, near))
        return out

    def of(self, ob, glanced):
        """The part of `glanced` that is about one object's faces."""
        k = self.start[ob.name]
        return glanced[:, k:k + len(ob.data.polygons)].copy()


def holes(before, spots, n=500000):
    """
    Looks at the finished meshes the way the site draws them, front sides only, and names every part through
    which one sees what is behind it: a face was dropped that shows, or it faces the wrong way.
    """
    vs, fs, twins = [], [], set()
    key = lambda c, n: (*(round(x, 4) for x in c), *(round(x) for x in n * 2))
    for o in bpy.data.objects:
        if o.type != 'MESH' or o.get('layer') == 'glass':
            continue
        m, r, k = o.matrix_world, o.matrix_world.to_3x3(), len(vs)
        vs += [m @ v.co for v in o.data.vertices]
        for p in o.data.polygons:
            fs.append([k + i for i in p.vertices])
            twins.add(key(m @ p.center, (r @ p.normal).normalized()))
    tree = BVHTree.FromPolygons(vs, fs, epsilon=0)
    starts = np.array([k for k, _ in before.labels])
    found = {}
    for eye, d in before.looks(spots, n, 9):
        at, _, i, far = before.ray_cast(eye, d)
        if at is None:
            continue
        name = before.labels[int(np.searchsorted(starts, i, 'right')) - 1][1]
        if name is None:
            continue
        hit, normal, j, reach = tree.ray_cast(eye, d)
        if hit is None or reach > far + 0.0015:
            why = 'missing'
        elif normal.dot(d) > 0.02 and key(sum((vs[q] for q in fs[j]), Vector()) / len(fs[j]), -normal) not in twins:
            why = 'turned'
        else:
            continue
        f = found.setdefault((name, why), [0, at])
        f[0] += 1
    print(f'BAKE looked {n} times, {sum(f[0] for f in found.values())} times through a hole')
    for (name, why), (k, at) in sorted(found.items(), key=lambda x: -x[1][0])[:25]:
        print(f'BAKE   {why} {name}: {k} times, first at x {at.x:.3f}, y {at.z:.3f}, z {-at.y:.3f}')


def samples(me):
    """
    Where to look at each face from outside. The middle does for a small one. A large one may be covered
    all over but for a rim, so it is looked at along its edges too, and at points spread over it.
    """
    me.calc_loop_triangles()
    tris = {}
    for t in me.loop_triangles:
        tris.setdefault(t.polygon_index, []).append(t)
    co = [v.co.copy() for v in me.vertices]
    rnd = random.Random(3)
    out = []
    for p in me.polygons:
        c = p.center.copy()
        pts = [c]
        if p.area > 0.0004:
            pts += [c + (co[i] - c) * 0.86 for i in p.vertices]
        if p.area > 0.004:
            ring = [co[i] for i in p.vertices]
            for u, v in zip(ring, ring[1:] + ring[:1]):
                n = min(12, int((v - u).length / 0.12) + 1)
                for k in range(n):
                    e = u.lerp(v, (k + 0.5) / n)
                    d = c - e
                    pts.append(e + d * min(0.2, 0.012 / max(d.length, 1e-6)))
            for t in tris[p.index]:
                x, y, z = (co[i] for i in t.vertices)
                for _ in range(min(16, int(t.area / 0.01) + 1)):
                    r, q = rnd.random(), rnd.random()
                    if r + q > 1:
                        r, q = 1 - r, 1 - q
                    pts.append(x + (y - x) * r + (z - x) * q)
        out.append(pts)
    return out


def seen(ob, tree, spots, near=1.0):
    """For every face, how close an eye that sees it can come (0 when none does)."""
    out = np.zeros(len(ob.data.polygons), np.float32)
    at = samples(ob.data)
    for p in ob.data.polygons:
        c, n = p.center, p.normal
        front = sorted(((s - c).length, k) for k, s in enumerate(spots) if (s - c).dot(n) > 0.02)
        for d, k in front:
            s = spots[k]
            hit = False
            for q in at[p.index]:
                a = q + n * 0.0006
                v = s - a
                if tree.ray_cast(a, v.normalized(), v.length)[0] is None:
                    hit = True
                    break
            if hit:
                out[p.index] = 1 / max(d, near)
                break
    return out


def behind(ob, tree, spots):
    """For every face, how much of its back somebody looks at. Blender draws that side too, the site does not."""
    m, r = ob.matrix_world, ob.matrix_world.to_3x3()
    out = np.zeros(len(ob.data.polygons))
    at = samples(ob.data)
    for p in ob.data.polygons:
        n = (r @ p.normal).normalized()
        c = m @ p.center
        back = [s for s in spots if (s - c).dot(n) < -0.05 * (s - c).length]
        hits = 0
        for q in at[p.index]:
            a = m @ q - n * 0.0006
            for s in back:
                v = s - a
                if tree.ray_cast(a, v.normalized(), v.length)[0] is None:
                    hits += 1
                    break
        out[p.index] = hits / len(at[p.index])
    return out


def orient(ob, tree, spots, glanced):
    """
    Turns a part whose faces point away from everyone, and gives a second side to what is looked at from both.
    Returns how near one comes to each face, as far as the glances tell.
    """
    import bmesh
    me = ob.data
    front, back = tree.of(ob, glanced)
    size = np.array([p.area for p in me.polygons]) * 1e4
    b = behind(ob, tree, spots)
    if (size * b).sum() >= 1:
        me.flip_normals()
        other = behind(ob, tree, spots)
        if (size * other).sum() < (size * b).sum():
            print(f"BAKE turned {ob.get('prop')}/{ob.name.split('.')[0]}: {(size * b).sum():.0f} cm2 was seen from behind, now {(size * other).sum():.0f}")
            b, front, back = other, back, front
        else:
            me.flip_normals()
    twice = np.nonzero((b > 0) | (back > 0))[0]
    if not len(twice) or ob.get('layer') in MOVING + PICTURES + SCREENS:
        return front
    if size[twice].sum() > 20:
        print(f"BAKE two sides for {ob.get('prop')}/{ob.name.split('.')[0]}: {len(twice)} faces, {size[twice].sum():.0f} cm2")
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    firsts = [bm.faces[i] for i in twice]
    done = bmesh.ops.duplicate(bm, geom=firsts)
    copies = [(done['face_map'][f], i) for f, i in zip(firsts, twice)]
    # a hair behind the first ones: two faces in one place would keep the light off each other
    for v in done['geom']:
        if isinstance(v, bmesh.types.BMVert):
            v.co -= sum((f.normal for f in v.link_faces), Vector()).normalized() * 0.0004
    bmesh.ops.reverse_faces(bm, faces=[f for f, _ in copies])
    bm.faces.index_update()
    near = np.zeros(len(bm.faces), np.float32)
    near[:len(front)] = front
    for f, i in copies:
        near[f.index] = back[i]
    bm.to_mesh(me)
    bm.free()
    return near


def drop(ob, keep):
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.nonzero(~keep)[0]], context='FACES')
    bm.to_mesh(ob.data)
    bm.free()


def unwrap(obs, layer, weigh, margin, angle=66, shape='CONCAVE'):
    """Lays the objects out together in one square, each island as large as `weigh` says it deserves."""
    for o in obs:
        if layer not in o.data.uv_layers:
            o.data.uv_layers.new(name=layer)
        o.data.uv_layers[layer].active = True
    # only what was not laid out when it was made
    todo = 0
    for o in obs:
        c = o.data.attributes.get('charted')
        mark = np.zeros(len(o.data.polygons), np.int32)
        if c:
            c.data.foreach_get('value', mark)
        o.data.polygons.foreach_set('select', mark == 0)
        o.data.update()
        todo += int((mark == 0).sum())
    select(obs)
    bpy.context.tool_settings.mesh_select_mode = (False, False, True)
    bpy.ops.object.mode_set(mode='EDIT')
    print('BAKE', layer, todo, 'faces to project')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in obs:
        w = weigh.get(o.name)
        if w is not None:
            print('BAKE islands', o.name, scale_islands(o, layer, w))
    select(obs)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method=os.environ.get('ROT', 'ANY'), scale=True, margin_method='FRACTION', margin=margin, shape_method=os.environ.get('SHAPE', shape))
    bpy.ops.object.mode_set(mode='OBJECT')


def scale_islands(ob, layer, w):
    """Scales every UV island by the largest weight among its faces."""
    me = ob.data
    uv = np.empty(len(me.loops) * 2, np.float32)
    me.uv_layers[layer].data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    vi = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('vertex_index', vi)
    # loops of one vertex with the same uv belong together: union the faces that share them
    key = {}
    parent = list(range(len(me.polygons)))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    q = np.round(uv * 1e5).astype(np.int64)
    for p in me.polygons:
        for li in p.loop_indices:
            k = (int(vi[li]), int(q[li, 0]), int(q[li, 1]))
            if k in key:
                parent[find(p.index)] = find(key[k])
            else:
                key[k] = p.index
    groups = {}
    for p in me.polygons:
        groups.setdefault(find(p.index), []).append(p.index)
    for faces in groups.values():
        k = max(float(w[f]) for f in faces)
        ls = [l for f in faces for l in me.polygons[f].loop_indices]
        c = uv[ls].mean(0)
        uv[ls] = c + (uv[ls] - c) * k
    me.uv_layers[layer].data.foreach_set('uv', uv.ravel())
    return len(groups)


def fill(obs, layer):
    """How much of the square the islands cover, and how many texels a metre gets on average."""
    a = area = 0
    for o in obs:
        me = o.data
        me.calc_loop_triangles()
        uv = np.empty(len(me.loops) * 2, np.float32)
        me.uv_layers[layer].data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2)
        t = np.array([lt.loops for lt in me.loop_triangles])
        e1, e2 = uv[t[:, 1]] - uv[t[:, 0]], uv[t[:, 2]] - uv[t[:, 0]]
        a += np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum() / 2
        area += sum(p.area for p in me.polygons)
    return a, area


def mesh():
    clean()
    import hall
    t0 = time.time()
    hall.build()
    obs = [o for o in bpy.data.objects if o.type == 'MESH']
    by = {}
    for o in obs:
        by.setdefault(o.get('layer'), []).append(o)
    # number what shines, and what can be clicked
    lab = {'bench', 'terminal', 'keyboard', 'scope', 'recorder', 'desk-lamp', 'printout', 'manuals', 'mug'}
    for o in obs:
        if o.data.users > 1:
            o.data = o.data.copy()
        ly, pr = o.get('layer'), o.get('prop')
        i = GLOW['lab'] if pr in lab else GLOW['jukebox'] if pr == 'jukebox' else 0
        if ly in GLOW:
            i = GLOW[ly] + int(o.get('i', 0))
        number(o, i)
    moving = [o for k in MOVING for o in by.get(k, [])]
    pictures = [o for k in PICTURES for o in by[k]]
    screens = [o for k in SCREENS for o in by[k]]
    lit = [o for k in GLOW for o in by.get(k, [])]
    tree = Solid()
    print(f'BAKE built {time.time() - t0:.1f}s', len(obs), 'parts')

    # part by part: drop the faces nobody can see, note how close one can come to the rest
    t = time.time()
    spots = eyes()
    all_, left = 0, 0
    gone = []
    glanced = tree.glance(spots)
    for o in moving:
        orient(o, tree, spots, glanced)
    for o in by['props'] + lit + by['trim']:
        o.data.transform(o.matrix_world)
        o.matrix_world.identity()
        near = orient(o, tree, spots, glanced)
        w = np.maximum(seen(o, tree, spots), near)
        all_ += len(w)
        if not w.any():
            gone.append(o)
            continue
        drop(o, w > 0)
        left += len(o.data.polygons)
        fine = o.data.attributes['fine']
        f = np.empty(len(o.data.polygons), np.float32)
        fine.data.foreach_get('value', f)
        up = np.array([p.normal.z for p in o.data.polygons])
        # what faces the floor is looked at the least
        fine.data.foreach_set('value', (f * np.clip(w[w > 0] * 1.35, 0.42, 1.25) * np.where(up < -0.6, 0.4, 1)).astype(np.float32))
        if o.get('layer') != 'trim':
            flatten(o)
    for o in gone:
        for v in by.values():
            if o in v:
                v.remove(o)
        if o in lit:
            lit.remove(o)
        bpy.data.objects.remove(o)
    print(f'BAKE {all_} faces, {left} ever seen, {len(gone)} parts never ({time.time() - t:.1f}s)')
    for o in moving:
        flatten(o)
    props = join('props', by['props'] + lit)
    rooms = {k: join(k, by[k]) for k in ROOM}
    glass = join('glass', by['glass'])
    glass['layer'] = 'glass'
    for o in moving + pictures + screens:
        o.name = o.data.name = o['layer']
        o['layer'] = 'live'
    weigh = {}
    for o in [props] + moving + [rooms['trim']]:
        w = np.empty(len(o.data.polygons), np.float32)
        o.data.attributes['fine'].data.foreach_get('value', w)
        weigh[o.name] = w
    # the pictures keep their own layout for what is drawn on them; the furniture's lightmap has a place for each
    t = time.time()
    for o in pictures:
        weigh[o.name] = np.full(len(o.data.polygons), 0.22)
        o.data.uv_layers[0].name = 'UVMap'
    group = [props] + [o for o in moving if o.name != 'live_reel2'] + pictures
    for o in group:
        if o not in pictures:
            for l in [l.name for l in o.data.uv_layers if l.name != 'Atlas']:
                o.data.uv_layers.remove(o.data.uv_layers[l])
    unwrap(group, 'Atlas', weigh, 0.0011)
    a, area = fill(group, 'Atlas')
    print(f'BAKE atlas: {a:.0%} filled, {area:.1f} m2, about {math.sqrt(a / area) * ATLAS:.0f} px/m ({time.time() - t:.1f}s)')

    # the room: the ceiling and the far side of the hall can do with less
    t = time.time()
    room = list(rooms.values())
    for o in room:
        k = {'ceiling': 0.35, 'wood': 0.8, 'trim': 0.62, 'floor': 1.3}.get(o.name, 1.0)
        w = np.full(len(o.data.polygons), k, np.float32)
        for p in o.data.polygons:
            if o.name == 'wood' and p.normal.y > 0.5:        # the outside of the back wall
                w[p.index] = 0.12
            elif p.center.x < 0 and o.name != 'floor':
                w[p.index] *= 0.7
        weigh[o.name] = w
    for o in room:
        if o.name == 'trim':
            for l in [l.name for l in o.data.uv_layers if l.name != 'Atlas']:
                o.data.uv_layers.remove(o.data.uv_layers[l])
            o.data.uv_layers['Atlas'].name = 'Light'
    unwrap(room, 'Light', weigh, 0.0022)
    a, area = fill(room, 'Light')
    print(f'BAKE room: {a:.0%} filled, {area:.1f} m2, about {math.sqrt(a / area) * LIGHT:.0f} px/m ({time.time() - t:.1f}s)')
    tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH' and o.get('layer') != 'standin'}
    print('BAKE triangles', sum(tris.values()), tris)
    holes(tree, spots)
    twin, reel = bpy.data.objects['live_reel2'], bpy.data.objects['live_reel']
    twin.data = reel.data
    twin['layer'] = 'twin'
    os.makedirs(WORK, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND)


# ---- pictures
def load():
    """The unwrapped model, with the materials' faces in reach again."""
    import paint
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    for m in bpy.data.materials:
        if m.node_tree and 'clay' in m.node_tree.nodes:
            paint.ALL[m.name] = m
    return paint


def groups():
    o = bpy.data.objects
    return {
        'props': ('Atlas', [o['props']] + [o[k] for k in MOVING + PICTURES if k != 'live_reel2']),
        'shell': ('Light', [o[k] for k in ROOM]),
    }


def cycles(samples, bounces=5):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = False
    s.cycles.use_denoising = False
    s.cycles.max_bounces = bounces
    s.cycles.diffuse_bounces = bounces
    s.cycles.sample_clamp_indirect = 8
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    return s


def world(level):
    w = bpy.data.worlds.get('bake') or bpy.data.worlds.new('bake')
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = level


OWN = ('desk-lamp', 'picture')      # lamps that belong to the corner and not to the ceiling


def light(kind):
    """Leaves on only the lights the picture is of: the ceiling's lamps, the corner's own, or the sky."""
    for o in bpy.data.objects:
        if o.type == 'LIGHT':
            own = o.name.startswith(OWN)
            o.hide_render = not ((kind == 'lamps' and not own) or (kind == 'own' and own))
    for m in bpy.data.materials:
        n = m.node_tree and m.node_tree.nodes.get('clay')
        if n and n.type == 'EMISSION':
            # screens and tubes shine on what is round them; bare bulbs are already there as lamps
            strength = {'screen': 1.6, 'lit': 4.0}.get(m.name, 0)
            n.inputs[1].default_value = strength if kind == 'own' else 0
    world(1.0 if kind == 'sky' else 0.0)


def shade(kind):
    """Shuts the room up as the diner is: a roof that throws shade, and no light through solid walls."""
    from shell import ceil_y
    import bmesh
    me = bpy.data.meshes.new('lid')
    bm = bmesh.new()
    q = [(-5.2, -3.0), (5.2, -3.0), (5.2, 4.4), (-5.2, 4.4)]
    bm.faces.new([bm.verts.new(web(x, ceil_y(z) + 0.06, z)) for x, z in q])
    for x in (-4.2, 4.2):
        bm.faces.new([bm.verts.new(web(x, y, z)) for y, z in ((-0.1, -2.8), (-0.1, 2.85), (ceil_y(2.85) + 0.06, 2.85), (ceil_y(-2.8) + 0.06, -2.8))])
    # the lot: what light comes up off it is counted with the sky's
    bm.faces.new([bm.verts.new(web(x, -0.06, z)) for x, z in ((-40, -40), (40, -40), (40, 40), (-40, 40))])
    bm.to_mesh(me)
    bm.free()
    m = bpy.data.materials.new('lid')
    m.use_nodes = True
    m.node_tree.nodes.clear()
    d = m.node_tree.nodes.new('ShaderNodeBsdfDiffuse')
    d.inputs[0].default_value = (0.35, 0.3, 0.25, 1)
    m.node_tree.links.new(d.outputs[0], m.node_tree.nodes.new('ShaderNodeOutputMaterial').inputs[0])
    me.materials.append(m)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new('lid', me))


def shoot(obs, layer, size, kind):
    """Bakes the objects into one picture. Returns it as an array, bottom row first, and where it was painted."""
    img = bpy.data.images.new('bake', size, size, alpha=True, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    img.generated_color = (0, 0, 0, 0)
    for o in obs:
        o.data.uv_layers[layer].active = True
        for m in o.data.materials:
            n = m.node_tree.nodes.get('target') or m.node_tree.nodes.new('ShaderNodeTexImage')
            n.name = 'target'
            n.image = img
            m.node_tree.nodes.active = n
    b = bpy.context.scene.render.bake
    b.margin = 0
    b.use_clear = False
    px = np.empty(size * size * 4, np.float32)
    whose = np.zeros((size, size), np.uint8)
    for i, o in enumerate(obs):
        select([o])
        if kind == 'EMIT':
            bpy.ops.object.bake(type='EMIT')
        else:
            bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
        if kind != 'EMIT' and o.name in SPINS:
            # what turns cannot carry its own light and shade round with it: it is lit evenly, by what falls on it on average
            img.pixels.foreach_get(px)
            p = px.reshape(size, size, 4)
            mine = (p[..., 3] > 0) & (whose == 0)
            p[mine, :3] = p[mine, :3].mean(0)
            img.pixels.foreach_set(px)
        img.pixels.foreach_get(px)
        p = px.reshape(size, size, 4)
        whose[(p[..., 3] > 0) & (whose == 0)] = i + 1
    return px.reshape(size, size, 4)


def texture(what, group='props', samples=None, size=None):
    t = time.time()
    paint = load()
    layer, obs = groups()[group]
    for o in bpy.data.objects:
        if o.get('layer') == 'glass':
            o.hide_render = True
    if what in ('color', 'orm'):
        cycles(int(samples or 12))
        paint.show(what)
        px = shoot(obs, layer, int(size or ATLAS), 'EMIT')
    else:
        cycles(int(samples or 256))
        paint.show('clay')
        light(what)
        shade(what)
        px = shoot(obs, layer, int(size or LIGHT), 'DIFFUSE')
    np.save(os.path.join(WORK, f'{what}-{group}.npy'), px.astype(np.float16))
    on = px[..., 3] > 0
    print(f'BAKE {what} {group}: {px.shape[0]} px, {on.mean():.0%} painted, mean {px[on][:, :3].mean(0).round(3)}, max {px[..., :3].max():.2f}, {time.time() - t:.0f}s')


def floor():
    """Four tiles by four of the floor: its colour, and how worn the wax is."""
    from shell import TILE, X0, ZF, floor_paint
    t = time.time()
    clean()
    m = floor_paint()
    w = TILE * 4
    # a patch from the middle of the room, starting on a joint
    x, z = X0 + TILE * 8, ZF - TILE * 4
    me = bpy.data.meshes.new('patch')
    me.from_pydata([web(x, 0, z), web(x + w, 0, z), web(x + w, 0, z - w), web(x, 0, z - w)], [], [(0, 1, 2, 3)])
    me.uv_layers.new(name='Atlas').data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
    me.materials.append(m)
    ob = bpy.data.objects.new('patch', me)
    bpy.context.scene.collection.objects.link(ob)
    cycles(16)
    import paint
    for what in ('color', 'orm'):
        paint.show(what)
        px = shoot([ob], 'Atlas', 1024, 'EMIT')
        np.save(os.path.join(WORK, f'{what}-floor.npy'), px.astype(np.float16))
    print(f'BAKE floor {time.time() - t:.0f}s')


def probe(samples=96, width=1024):
    """The room seen all round from its middle, once by its lamps and once by the sky alone."""
    from look import roof
    paint = load()
    paint.show('full')
    s = cycles(int(samples), 4)
    s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = int(width), int(width) // 2
    s.view_settings.view_transform = 'Raw'
    s.render.image_settings.file_format = 'OPEN_EXR'
    s.render.image_settings.color_depth = '16'
    cam = bpy.data.cameras.new('probe')
    cam.type = 'PANO'
    cam.panorama_type = 'EQUIRECTANGULAR'
    ob = bpy.data.objects.new('probe', cam)
    ob.location = web(*PROBE)
    ob.rotation_euler = (math.pi / 2, 0, 0)
    s.collection.objects.link(ob)
    s.camera = ob
    roof()
    for o in bpy.data.objects:
        if o.get('layer') == 'glass':
            o.hide_render = True
    for kind in ('lamps', 'sky'):
        t = time.time()
        light(kind)
        for m in bpy.data.materials:
            n = m.node_tree and m.node_tree.nodes.get('full')
            if n and m.name in ('screen', 'lit', 'bulb'):
                n.inputs['Emission Strength'].default_value = {'screen': 1.2, 'lit': 2.2, 'bulb': 14}[m.name] if kind == 'lamps' else 0
        for o in bpy.data.objects:
            if o.type == 'LIGHT':
                o.hide_render = kind == 'sky'
        s.render.filepath = os.path.join(WORK, f'probe-{kind}.exr')
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(s.render.filepath)
        px = np.empty(len(img.pixels), np.float32)
        img.pixels.foreach_get(px)
        px = px.reshape(img.size[1], img.size[0], 4)
        np.save(os.path.join(WORK, f'probe-{kind}.npy'), px[..., :3].astype(np.float16))
        print(f'BAKE probe {kind}: mean {px[..., :3].mean((0, 1)).round(3)}, max {px[..., :3].max():.1f}, {time.time() - t:.0f}s')


# ---- meshes
def glb():
    """The meshes as the site will hold them: no materials, only what its own shader reads."""
    import paint
    load()
    keep = [o for o in bpy.data.objects if o.type == 'MESH' and o.get('layer') not in (None, 'standin', 'twin')]
    twin = bpy.data.objects['live_reel2']
    for o in keep:
        me = o.data
        names = [m.name for m in me.materials]
        mi = np.empty(len(me.polygons), np.int32)
        me.polygons.foreach_get('material_index', mi)
        if o.name == 'trim':
            # plain paints: a colour, a roughness and a metalness to each corner are enough
            base = np.array([[*lin_of(m), rough_of(m), metal_of(m)] for m in me.materials], np.float32)
            split(me, mi)
            mi = np.empty(len(me.polygons), np.int32)
            me.polygons.foreach_get('material_index', mi)
            v = np.zeros((len(me.vertices), 5), np.float32)
            for p in me.polygons:
                for i in p.vertices:
                    v[i] = base[mi[p.index]]
            shade = np.zeros(len(me.vertices), np.float32)
            if 'shade' in me.attributes:
                me.attributes['shade'].data.foreach_get('value', shade)
            v[:, :3] *= (1 - shade)[:, None]
            me.attributes.new('_COL', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.sqrt(v[:, :3]).ravel())
            me.attributes.new('_RM', 'FLOAT2', 'POINT').data.foreach_set('vector', v[:, 3:].ravel())
        a = me.attributes.get('_I')
        if a and o.name == 'props':
            i = np.empty(len(me.vertices), np.float32)
            a.data.foreach_get('value', i)
            a.data.foreach_set('value', i / 32)         # the packer keeps such numbers between 0 and 1
        for extra in [x.name for x in me.attributes if x.name in ('charted', 'fine', 'shade', 'i') or (x.name == '_I' and o.name != 'props')]:
            me.attributes.remove(me.attributes[extra])
        me.materials.clear()
        for k in list(o.keys()):
            del o[k]
        print('BAKE', o.name, len(me.vertices), 'vertices', [l.name for l in me.uv_layers], [x.name for x in me.attributes if x.name.startswith('_')], names[:3])
    keep.append(twin)
    for k in list(twin.keys()):
        del twin[k]
    # what moves hangs from a point of its own: the packer may then shift the mesh under it without moving the pivot
    for o in [o for o in keep if o.name in MOVING]:
        pivot = bpy.data.objects.new('pivot', None)
        bpy.context.scene.collection.objects.link(pivot)
        name = o.name
        o.name = f'{name}-mesh'
        pivot.name = name
        pivot.matrix_world = o.matrix_world.copy()
        o.parent = pivot
        o.matrix_parent_inverse.identity()
        o.matrix_basis.identity()
        keep.append(pivot)
    bpy.context.view_layer.update()
    select(keep)
    bpy.ops.export_scene.gltf(filepath=os.path.join(WORK, 'hall.glb'), export_format='GLB', use_selection=True, export_yup=True, export_materials='NONE',
                              export_attributes=True, export_normals=True, export_texcoords=True, export_animations=False, export_apply=False)
    print('BAKE glb', os.path.getsize(os.path.join(WORK, 'hall.glb')) // 1024, 'KB')


def split(me, mi):
    """Parts of different paints share no vertices, so that a colour can sit on each vertex."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(me)
    edges = [e for e in bm.edges if len({f.material_index for f in e.link_faces}) > 1]
    if edges:
        bmesh.ops.split_edges(bm, edges=edges)
    bm.to_mesh(me)
    bm.free()


def lin_of(m):
    return m['base']


def rough_of(m):
    return m['rough']


def metal_of(m):
    return m['metal']


STEPS = ('mesh', 'floor', 'probe', 'glb')

if __name__ == '__main__':
    what = sys.argv[1]
    globals()[what if what in STEPS else 'texture'](*([] if what in STEPS else [what]), *sys.argv[2:])
