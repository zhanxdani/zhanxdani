"""
Bakes the little worlds: everything there is in one is laid out in one picture, twice as wide as it is high, with the land
seen from above on its left and all that stands on it on its right, and that picture is taken by day and by night. What
moves is lit where it stands and leaves no shade on the rest. pack.py makes the site's files out of what this leaves in
.work/.

    PYTHON -W ignore bake.py [draft] [mesh day night] [tourricon jpass ...]

`draft` is a quarter of the size and quick. Needs Blender as a module, like scripts/hall.
"""
import importlib
import importlib.util
import json
import math
import os
import sys
import time
import bpy
import bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, '.work')
sys.path.insert(0, HERE)
import little  # noqa: E402
from ground import EDGE  # noqa: E402

spec = importlib.util.spec_from_file_location('hall_bake', os.path.join(HERE, '..', 'hall', 'bake.py'))
hall = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hall)

ALL = ('tourricon', 'fit_fresh', 'mobile_jarvis', 'jpass', 'lefiria', 'kyrgyzreos', 'the_path', 'pult')
# how far the land's own picture goes out from the middle
REACH = 0.88
SIZE = 1024


def tagged(ob, w):
    """Writes on every corner of a part where it comes up from, when, and with what it moves."""
    me = ob.data
    n = len(me.vertices)
    land = ob.name.split('.')[0] in ('land', 'water')
    p = np.empty(n * 3, np.float32)
    me.vertices.foreach_get('co', p)
    p = p.reshape(-1, 3)
    root = np.tile(np.array(list(ob['foot']), np.float32), (n, 1))
    late = np.full(n, ob['late'], np.float32)
    if land:
        # it rises straight up, from the middle outward
        root = np.c_[p[:, :2], np.full(n, 0.055)].astype(np.float32)
        late = (0.05 + 0.22 * np.hypot(p[:, 0], p[:, 1]) / EDGE).astype(np.float32)
    move = 0 if not ob['move'] else 1 + w.moves.index(ob['move'])
    if ob.name.startswith('water'):
        move = 15
    for name, kind, field, value in (('ROOT', 'FLOAT_VECTOR', 'vector', root), ('LATE', 'FLOAT', 'value', late), ('MOVE', 'FLOAT', 'value', np.full(n, move, np.float32))):
        me.attributes.new(name, kind, 'POINT').data.foreach_set(field, value.astype(np.float32).ravel())
    me.attributes.new('fine', 'FLOAT', 'FACE').data.foreach_set('value', np.full(len(me.polygons), ob['fine'], np.float32))
    if 'charted' not in me.attributes:
        me.attributes.new('charted', 'INT', 'FACE')


def outward(w):
    """
    Light is gathered on the front of a face only. A closed thing has its front on the outside. A lampshade, the inside of a
    tunnel or a leaf has it where most of it is seen from, by somebody who walks round the pizza.
    """
    def lists(obs):
        v, f = [], []
        for ob in obs:
            n = len(v)
            v.extend(q.co[:] for q in ob.data.vertices)
            f.extend([i + n for i in q.vertices] for q in ob.data.polygons)
        return v, f
    groups = {}
    for ob in w.parts:
        if ob.name.split('.')[0] not in ('land', 'water'):
            groups.setdefault(ob['move'], []).append(ob)
    eyes = [Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))) for e in (0.42, 0.85) for a in (math.tau * i / 10 - math.pi / 2 for i in range(10))]
    still = BVHTree.FromPolygons(*lists(groups.get('', [])))
    turned = []
    for move, obs in groups.items():
        trees = [still] if not move else [still, BVHTree.FromPolygons(*lists(obs))]
        for ob in obs:
            me = ob.data
            uses = np.zeros(len(me.edges), np.int32)
            edges = np.empty(len(me.loops), np.int32)
            me.loops.foreach_get('edge_index', edges)
            np.add.at(uses, edges, 1)
            if (uses == 2).all():
                continue
            seen_ = [0.0, 0.0]
            for q in list(me.polygons)[::max(1, len(me.polygons) // 160)]:
                for k, eye in enumerate(eyes):
                    d = q.normal.dot(eye)
                    # whoever looks from the front counts double
                    side = 1 if d > 0 else -1
                    if all(t.ray_cast(q.center + q.normal * (side * 2e-4), eye)[0] is None for t in trees):
                        seen_[0 if d > 0 else 1] += abs(d) * q.area * (2 if eye.y < -0.3 else 1)
            if seen_[1] > seen_[0]:
                me.flip_normals()
                turned.append(ob.name.split('.')[0])
    return turned


def gather(w):
    """The land, the water on it, what stands there, what moves, and what lies over that for a while: a mesh for each."""
    groups = {'land': [], 'water': [], 'things': [], 'movers': [], 'veils': []}
    for ob in w.parts:
        tagged(ob, w)
        kind = ob.name.split('.')[0]
        groups[kind if kind in ('land', 'water') else 'veils' if ob['move'] in w.veils else 'movers' if ob['move'] else 'things'].append(ob)
    out = {k: hall.join(k, obs) for k, obs in groups.items() if obs}
    # the land is laid out as it lies: its picture is the left half
    for me in (out[k].data for k in ('land', 'water') if k in out):
        uv = np.empty(len(me.loops) * 2, np.float32)
        me.uv_layers['Atlas'].data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2) / REACH * 0.5 + 0.5
        uv[:, 0] *= 0.5
        me.uv_layers['Atlas'].data.foreach_set('uv', uv.ravel())
    if 'water' in out:
        # one sees the ground through it: it is not to lie in its shade
        o = out['water']
        o.visible_shadow = o.visible_diffuse = o.visible_glossy = False
    rest = [out[k] for k in ('things', 'movers', 'veils') if k in out]
    weigh = {}
    for ob in rest:
        f = np.empty(len(ob.data.polygons), np.float32)
        ob.data.attributes['fine'].data.foreach_get('value', f)
        weigh[ob.name] = f
    hall.unwrap(rest, 'Atlas', weigh, 0.002)
    for ob in rest:
        me = ob.data
        uv = np.empty(len(me.loops) * 2, np.float32)
        me.uv_layers['Atlas'].data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2)
        uv[:, 0] = 0.5 + uv[:, 0] * 0.5
        me.uv_layers['Atlas'].data.foreach_set('uv', uv.ravel())
    return out


def seen(out):
    """What is to be on the picture. Water runs on under its banks, and there the picture is the ground's."""
    if 'water' not in out:
        return out
    o = out['water']
    cut = o.copy()
    cut.data = o.data.copy()
    bpy.context.scene.collection.objects.link(cut)
    bm = bmesh.new()
    bm.from_mesh(cut.data)
    under = bm.faces.layers.int.get('under')
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[under]], context='FACES')
    bm.to_mesh(cut.data)
    bm.free()
    o.hide_render = True
    return {**out, 'water': cut}


def shoot(out, size, samples, flat=False):
    """One picture of everything, in its own light, or `flat`: what colour it has of its own. Bottom row first."""
    s = hall.cycles(samples, 4)
    s.cycles.sample_clamp_indirect = 4
    img = bpy.data.images.new('bake', size * 2, size, alpha=True, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    img.generated_color = (0, 0, 0, 0)
    for o in out.values():
        o.data.uv_layers['Atlas'].active = True
        for m in o.data.materials:
            n = m.node_tree.nodes.get('target') or m.node_tree.nodes.new('ShaderNodeTexImage')
            n.name, n.image = 'target', img
            m.node_tree.nodes.active = n
    b = s.render.bake
    b.margin, b.use_clear = 0, False
    for k, o in out.items():
        # what moves is not there while the rest is lit
        for one in ('movers', 'veils'):
            if one in out:
                out[one].hide_render = k != one
        hall.select([o])
        if flat:
            bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'})
        else:
            bpy.ops.object.bake(type='COMBINED')
    px = np.empty(size * size * 2 * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return px.reshape(size, size * 2, 4)


def corners(ob):
    """A mesh as plain lists: a corner for every place and every spot on the picture it has."""
    me = ob.data
    me.calc_loop_triangles()
    n, m = len(me.vertices), len(me.loops)
    p, root, late, move = np.empty(n * 3, np.float32), np.empty(n * 3, np.float32), np.empty(n, np.float32), np.empty(n, np.float32)
    me.vertices.foreach_get('co', p)
    me.attributes['ROOT'].data.foreach_get('vector', root)
    me.attributes['LATE'].data.foreach_get('value', late)
    me.attributes['MOVE'].data.foreach_get('value', move)
    vi, uv, tri = np.empty(m, np.int32), np.empty(m * 2, np.float32), np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loops.foreach_get('vertex_index', vi)
    me.uv_layers['Atlas'].data.foreach_get('uv', uv)
    me.loop_triangles.foreach_get('loops', tri)
    uv = uv.reshape(-1, 2)
    key = np.c_[vi, np.round(uv * 16384).astype(np.int64)]
    _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
    v = vi[first]
    table = np.concatenate([p.reshape(-1, 3)[v], uv[first], root.reshape(-1, 3)[v], late[v, None], move[v, None]], 1)
    return table.astype(np.float32), back.reshape(-1)[tri].reshape(-1, 3).astype(np.uint32)


def main():
    a = sys.argv[1:]
    draft = 'draft' in a
    steps = [v for v in a if v in ('mesh', 'day', 'night')] or ['mesh', 'day', 'night']
    names = [v for v in a if v not in ('draft', 'mesh', 'day', 'night')] or list(ALL)
    os.makedirs(WORK, exist_ok=True)
    for name in names:
        t = time.time()
        bpy.ops.wm.read_factory_settings(use_empty=True)
        little.PAINTS.clear()
        w = importlib.import_module(name).build()
        turned = outward(w)
        print(f'WORLD {name}: turned round', {k: turned.count(k) for k in sorted(set(turned))}, flush=True)
        out = gather(w)
        shown = seen(out)
        print(f'WORLD {name}: laid out after {time.time() - t:.0f} s', {k: len(o.data.polygons) for k, o in out.items()}, flush=True)
        if 'mesh' in steps:
            np.savez(os.path.join(WORK, f'{name}.npz'), **{f'{k}_{i}': v for k, o in out.items() for i, v in zip(('corners', 'faces'), corners(o))})
            json.dump(dict(moves=w.moves, pivots=w.pivots, marks=w.marks, route=[list(p) for p in getattr(w, 'route', [])]), open(os.path.join(WORK, f'{name}.json'), 'w'))
        size = SIZE // 2 if draft else SIZE
        if 'mesh' in steps:
            np.save(os.path.join(WORK, f'{name}-flat.npy'), shoot(shown, size, 16, True).astype(np.float16))
        for kind in ('day', 'night'):
            if kind not in steps:
                continue
            for o in [o for o in bpy.data.objects if o.type == 'LIGHT']:
                bpy.data.objects.remove(o)
            little.sky(kind == 'night', w.lamps, w.moon)
            little.dark(kind == 'night')
            px = shoot(shown, size, 16 if draft else 96)
            np.save(os.path.join(WORK, f'{name}-{kind}.npy'), px.astype(np.float16))
            print(f'WORLD {name}: {kind} after {time.time() - t:.0f} s', flush=True)


main()
