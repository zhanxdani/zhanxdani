"""
Who can look at what. Faces that nobody ever sees are left out of the meshes, faces one can walk up to get
more of the atlas than those that stay far away, and a thin thing that is seen from behind gets a back.

It is a matter of a great many rays. They are shared out over the processor's cores: every worker starts as a
copy of this process, with the model in it, and only sends numbers back.
"""
import hashlib
import math
import multiprocessing
import os
import random
import bpy
import bmesh
import numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
from kit import web
from paint import WORK

CORES = os.cpu_count() or 1
JOB = {}            # what the workers are to know: set just before they start
KNOWN = os.path.join(WORK, 'seen.npz')


def share(work, jobs, **know):
    JOB.clear()
    JOB.update(know)
    with multiprocessing.get_context('fork').Pool(CORES) as pool:
        return pool.map(work, jobs, chunksize=1)


class Solid:
    """Things that can stand between an eye and a face, as one tree. `walls` adds the outer walls the site puts round the room."""

    def __init__(self, objects, walls=False):
        vs, fs = [], []
        self.start = {}         # the number of each part's first face
        self.labels = [(0, None)]
        if walls:
            # the right one: on the left the model has an outer wall of its own, with the portholes in it
            vs = [web(4.13, y, z) for y, z in ((-0.1, -2.75), (-0.1, 2.83), (4.2, 2.83), (4.2, -2.75))]
            # and the chrome that closes the front ends of both
            vs += [web(x * s, y, 2.83) for s in (-1, 1) for x, y in ((4.1, -0.1), (4.34, -0.1), (4.34, 4.2), (4.1, 4.2))]
            fs = [[4 * i + j for j in range(4)] for i in range(3)]
        n = len(vs)
        for o in objects:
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

    def of(self, ob, glanced):
        """The part of `glanced` that is about one object's faces."""
        k = self.start[ob.name]
        return glanced[:, k:k + len(ob.data.polygons)]


# ---- where one looks from
def inside(solid, p):
    """Whether a point is within something, or has its nose against it: from in there one sees the backs of faces."""
    backs = 0
    for i in range(26):
        y = 1 - 2 * (i + 0.5) / 26
        a, r = i * 2.39996, math.sqrt(1 - y * y)
        d = Vector((math.cos(a) * r, y, math.sin(a) * r))
        at, normal, _, far = solid.ray_cast(p, d)
        if at is None:
            continue
        if far < 0.1:
            return True
        backs += normal.dot(d) > 0
    return backs > 5


def eyes(solid):
    """
    Where a camera may be. First where guests are: all over the free floor, and out on the street in front.
    Then where hardly anyone goes: into the kitchen behind the counter, and round the house to its windows.
    """
    room = [web(x, y, z) for x in (-3.75, -3.3, -2.5, -1.6, -0.9, -0.2, 0.6, 1.25, 1.7, 2.4, 3.0, 3.6) for z in (-1.9, -1.2, -0.6, -0.1, 0.2, 0.9, 1.5, 2.1, 2.7) for y in (0.45, 1.0, 1.55, 2.1, 2.8)]
    free = [p for p in room if not inside(solid, p)]
    street = [web(x, y, z) for x in (-4.5, -2.5, 0.0, 2.5, 4.5) for z in (4.5, 7.5, 11) for y in (1.2, 2.4, 4.0)]
    window = [web(x, 1.7, z) for x in (0.4, 2.1, 3.8) for z in (-4.2, -6.5)]
    portholes = [web(x, y, z) for x in (-5.6, -7.2) for z in (-1.6, -0.3, 1.0) for y in (1.7, 2.6)]
    print(f'BAKE looking from {len(free)} places in the room ({len(room) - len(free)} are inside something) and {len(street) + len(window) + len(portholes)} round it')
    kitchen = [p for p in free if p.x < 1.2 and p.y > -0.3]
    return [p for p in free if p not in kitchen] + street, kitchen + window + portholes


def ring(objects, near=1.2):
    """For what turns: eyes all round it, since it may show any side of itself to any of them."""
    pts = np.array([o.matrix_world @ v.co for o in objects for v in o.data.vertices])
    c = Vector((pts.max(0) + pts.min(0)) / 2)
    reach = float(np.linalg.norm(pts - np.array(c), axis=1).max())
    out = []
    for k in (near, near * 2.5):
        for i in range(90):
            y = 1 - 2 * (i + 0.5) / 90
            a, r = i * 2.39996, math.sqrt(1 - y * y)
            p = c + Vector((math.cos(a) * r, math.sin(a) * r, y)) * (reach * 0.7 + k)
            # nobody looks up through the floor, nor down through the roof
            if p.z > 0.25:
                out.append(Vector((p.x, p.y, min(p.z, 3.0))))
    return out


# ---- faces
def points(me):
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
            loop = [co[i] for i in p.vertices]
            for u, v in zip(loop, loop[1:] + loop[:1]):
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


def _glance(seed):
    solid, spots, n = JOB['solid'], JOB['spots'], JOB['n']
    out = np.zeros((2, len(solid.fs)), np.float32)
    for eye, d in solid.looks(spots, n, seed):
        at, normal, i, far = solid.ray_cast(eye, d)
        if at is not None:
            side = int(normal.dot(d) > 0)
            out[side, i] = max(out[side, i], 1 / max(far, 1.0))
    return out


def glance(solid, spots, n):
    """For both sides of every face, how close an eye that happened to look at it was (0 when none did)."""
    return np.max(share(_glance, range(5, 5 + CORES), solid=solid, spots=spots, n=n // CORES), 0)


def _look(job):
    """
    A run of one part's faces: how near an eye comes to the front of each, and to its back (0: none sees it), and
    how much of its back shows.
    """
    k, a, b = job
    cast, spots, S = JOB['solid'].ray_cast, JOB['spots'], JOB['at']
    mid, way, pts = JOB['parts'][k]
    out = np.zeros((3, b - a), np.float32)
    few = np.arange(0, len(spots), 2)
    for f in range(a, b):
        c, n = mid[f], way[f]
        to = S - c
        far = np.linalg.norm(to, axis=1)
        ahead = to @ n
        up = Vector(n) * 0.0006
        front = np.nonzero(ahead > 0.02)[0]
        for i in front[np.argsort(far[front])]:
            s = spots[i]
            if any(cast(q + up, s - q - up, (s - q - up).length)[0] is None for q in pts[f]):
                out[0, f - a] = 1 / max(far[i], 1.0)
                break
        back = few[ahead[few] < -0.05 * far[few]]
        back = back[np.argsort(far[back])]
        seen = 0
        for q in pts[f]:
            for i in back:
                v = spots[i] - q + up
                if cast(q - up, v, v.length)[0] is None:
                    seen += 1
                    out[1, f - a] = max(out[1, f - a], 1 / max(far[i], 1.0))
                    break
        out[2, f - a] = seen / len(pts[f])
    return out


def study(objects, solid, spots, rays):
    """
    What `_look` and `glance` say of each of the objects (all of them in the world's own coordinates). It is
    kept on disk, by everything it depends on: a change to the later steps does not need it done again.
    """
    it = hashlib.sha1(np.array([*solid.vs, *spots], np.float32).round(5).tobytes())
    it.update(np.array([i for f in solid.fs for i in (-1, *f)], np.int32).tobytes() + str(([solid.start[o.name] for o in objects], rays)).encode())
    with open(__file__, 'rb') as f:
        it.update(f.read())
    key = it.hexdigest()[:20]
    known = dict(np.load(KNOWN)) if os.path.exists(KNOWN) else {}
    if key not in known:
        glanced = glance(solid, spots, rays)
        seen = look(objects, solid, spots)
        known = {k: v for k, v in known.items() if len(known) < 60}
        known[key] = np.concatenate([np.vstack([a, solid.of(o, glanced)]) for o, a in zip(objects, seen)], 1)
        os.makedirs(WORK, exist_ok=True)
        np.savez_compressed(KNOWN, **known)
    ends = np.cumsum([len(o.data.polygons) for o in objects])
    return np.split(known[key], ends[:-1], 1)


def look(objects, solid, spots):
    """What `_look` says of each of the objects."""
    parts, jobs = [], []
    for k, o in enumerate(objects):
        me = o.data
        mid, way = np.empty(len(me.polygons) * 3, np.float32), np.empty(len(me.polygons) * 3, np.float32)
        me.polygons.foreach_get('center', mid)
        me.polygons.foreach_get('normal', way)
        parts.append((mid.reshape(-1, 3), way.reshape(-1, 3), points(me)))
        jobs += [(k, a, min(a + 400, len(me.polygons))) for a in range(0, len(me.polygons), 400)]
    got = share(_look, jobs, solid=solid, spots=spots, at=np.array(spots, np.float32), parts=parts)
    out = [np.zeros((3, len(o.data.polygons)), np.float32) for o in objects]
    for (k, a, b), r in zip(jobs, got):
        out[k][:, a:b] = r
    return out


def face(ob, seen):
    """
    Turns a part whose faces point away from everyone, and gives a second side to what is looked at from both.
    Returns how near one comes to each face, and how much of it one gets to see: 1 but for second sides, of which
    there is often no more than a sliver to be seen, through a gap.
    """
    me = ob.data
    name = f"{ob.get('prop')}/{ob.name.split('.')[0]}"
    front, back = np.maximum(seen[0], seen[3]), np.maximum(seen[1], seen[4])
    size = np.empty(len(me.polygons), np.float32)
    me.polygons.foreach_get('area', size)
    size *= 1e4
    behind, ahead = (size * seen[2]).sum(), (size * (front > 0)).sum()
    much = np.clip(seen[2] * 1.5, 0.12, 1)
    if behind >= 1 and ahead < behind:
        print(f'BAKE turned {name}: {behind:.0f} cm2 was seen from behind, now {ahead:.0f}')
        me.flip_normals()
        front, back = back, front
        much = np.ones(len(front), np.float32)
    twice = np.nonzero(back > 0)[0]
    if not len(twice):
        return front, np.ones(len(front), np.float32)
    if size[twice].sum() > 400:
        print(f'BAKE two sides for {name}: {len(twice)} faces, {size[twice].sum():.0f} cm2')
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
    near, shows = np.zeros(len(bm.faces), np.float32), np.ones(len(bm.faces), np.float32)
    near[:len(front)] = front
    for f, i in copies:
        near[f.index], shows[f.index] = back[i], much[i]
    bm.to_mesh(me)
    bm.free()
    return near, shows


def drop(ob, keep):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.nonzero(~keep)[0]], context='FACES')
    bm.to_mesh(ob.data)
    bm.free()


def sides_apart(obs):
    """
    Takes the second sides that `face` gave away from their first ones, each lot into an object of its own. The
    shader that finds edges looks for the rest of the object close by: a second side, a hair behind and facing the
    other way, is an edge to it wherever it looks, and paint would be worn off all over.
    """
    out = []
    for o in obs:
        faces = o.data.polygons
        tree = KDTree(len(faces))
        for p in faces:
            tree.insert(p.center, p.index)
        tree.balance()
        # of two, the second is the copy
        behind = np.array([any(i < p.index and faces[i].normal.dot(p.normal) < -0.99 for _, i, _ in tree.find_range(p.center, 0.001)) for p in faces])
        out.append(o)
        if behind.any():
            back = o.copy()
            back.data = o.data.copy()
            bpy.context.scene.collection.objects.link(back)
            if o.data.users > 1:
                o.data = o.data.copy()
            drop(o, ~behind)
            drop(back, behind)
            out.append(back)
    return out


# ---- afterwards
def _hole(seed):
    before, spots, n, tree, vs, fs, twins, starts = (JOB[k] for k in ('solid', 'spots', 'n', 'tree', 'vs', 'fs', 'twins', 'starts'))
    found = {}
    for eye, d in before.looks(spots, n, seed):
        at, _, i, far = before.ray_cast(eye, d)
        if at is None:
            continue
        name = before.labels[int(np.searchsorted(starts, i, 'right')) - 1][1]
        if name is None:
            continue
        hit, normal, j, reach = tree.ray_cast(eye, d)
        if hit is None or reach > far + 0.0015:
            why = 'missing'
        elif normal.dot(d) > 0.02 and _key(sum((vs[q] for q in fs[j]), Vector()) / len(fs[j]), -normal) not in twins:
            why = 'turned'
        else:
            continue
        f = found.setdefault((name, why), [0, tuple(at)])
        f[0] += 1
    return found


def _key(c, n):
    return (*(round(x, 4) for x in c), *(round(x) for x in n * 2))


def holes(before, spots, objects, n=500000):
    """
    Looks at the finished meshes the way the site draws them, front sides only, and names every part through
    which one sees what is behind it: a face was dropped that shows, or it faces the wrong way.
    """
    vs, fs, twins = [], [], set()
    for o in objects:
        m, r, k = o.matrix_world, o.matrix_world.to_3x3(), len(vs)
        vs += [m @ v.co for v in o.data.vertices]
        for p in o.data.polygons:
            fs.append([k + i for i in p.vertices])
            twins.add(_key(m @ p.center, (r @ p.normal).normalized()))
    tree = BVHTree.FromPolygons(vs, fs, epsilon=0)
    found = {}
    for got in share(_hole, range(9, 9 + CORES), solid=before, spots=spots, n=n // CORES, tree=tree, vs=vs, fs=fs, twins=twins, starts=np.array([k for k, _ in before.labels])):
        for k, (times, at) in got.items():
            f = found.setdefault(k, [0, at])
            f[0] += times
    print(f'BAKE looked {n} times, {sum(f[0] for f in found.values())} times through a hole')
    for (name, why), (k, at) in sorted(found.items(), key=lambda x: -x[1][0])[:25]:
        print(f'BAKE   {why} {name}: {k} times, first at x {at[0]:.3f}, y {at[2]:.3f}, z {-at[1]:.3f}')
