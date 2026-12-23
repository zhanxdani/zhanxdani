"""
Turns the model into what the site loads. Each step leaves its result in .work/, so one can be redone
without the others:

    python bake.py mesh                      build, drop what is never seen, unwrap -> hall.blend
    python bake.py color|orm SET             the atlas of a set of furniture: `props` or `kitchen`
    python bake.py floor                     the tiling picture of the floor
    python bake.py lamps|own|core|sky SET|shell [samples]    light, for the furniture or for the room
    python bake.py probe lab|kitchen         what the room looks like from a place in it, for reflections
    python bake.py glb                       the meshes themselves

Then pack.py encodes the pictures and the meshes into public/hall/.
"""
import math
import os
import sys
import time
import bpy
import bmesh
import numpy as np
from mathutils import Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import web  # noqa: E402
from paint import WORK  # noqa: E402

BLEND = os.path.join(WORK, 'hall.blend')
ATLAS = 2048
LIGHT = 1024
# where the room is photographed from, clear of the furniture: things mirror the photograph taken nearest to them
PROBES = {'lab': (1.7, 1.55, 0.1), 'kitchen': (-0.95, 1.62, 0.05)}

ROOM = ('floor', 'wood', 'paper', 'ceiling', 'trim')
# The furniture comes in two sets. Each has an atlas and pictures of light of its own, one mesh for what stands
# still and one for what the site moves (`moves`, in the order the site numbers them by).
SETS = {
    'props': dict(
        moves=('live_reel', 'live_reel2', 'live_disc', 'live_arm', 'live_pen', 'live_hour', 'live_minute', 'live_second'),
        spins=('live_reel', 'live_disc', 'live_hour', 'live_minute', 'live_second'),
        # parts with a picture of their own: they only take light from the atlas, and how much of it each gets
        pictures={'live_paper': 0.22, 'poster': 0.22},
        screens=('live_term', 'live_scope'),
        # what shines, by the slot the site switches it with
        glow={'live_arch': 3, 'live_glow': 4, 'live_keys': 5, 'live_lamps': 9, 'live_bulb': 21, 'live_strip': 22, 'live_ruby': 23, 'pendant': 24},
        # how close one comes to what moves: 1 is as close as can be
        near=0.85,
        # the unlit parts of what one can click
        touch={1: ('bench', 'terminal', 'keyboard', 'scope', 'recorder', 'desk-lamp', 'printout', 'manuals', 'mug'), 2: ('jukebox',)},
    ),
    'kitchen': dict(
        moves=('live_core', 'live_orbit', 'live_needle0', 'live_needle1', 'live_needle2', 'live_chef', 'live_lids', 'live_antenna',
               'live_upper_l', 'live_upper_r', 'live_fore_l', 'live_fore_r', 'live_pin', 'live_channel', 'live_rod'),
        spins=('live_orbit', 'live_pin', 'live_channel'),
        pictures={'top': 0.5},
        screens=('live_tube', 'live_text', 'live_jar'),
        glow={'live_core': 4, 'live_electrons': 30, 'live_crit': 5, 'live_jewels': 6, 'pendant': 10, 'live_brain': 13, 'live_eyes': 14, 'live_tip': 15,
              'live_sconce': 16, 'live_shelf': 17, 'live_voice': 18, 'live_chest': 27},
        near=0.62,
        touch={1: ('reactor', 'rods'), 2: ('chef',), 3: ('tv',)},
    ),
}
# moving things that are meshes of their own: the site hangs up as many rods as it needs, and the jar is of glass
ALONE = ('live_rod',)
# what is not to leave its shade behind on the things round it when it goes
SHADELESS = ('live_core', 'live_orbit', 'live_needle0', 'live_needle1', 'live_needle2', 'live_pin', 'live_rod', 'live_upper_l', 'live_upper_r', 'live_fore_l', 'live_fore_r')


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


def number(ob, S):
    """What the site calls each part by, and how finely it is to be painted: kept on the mesh, so that joining does not lose them."""
    me = ob.data
    touch = next((k for k, props in S['touch'].items() if ob.get('prop') in props), 0)
    slot = S['glow'].get(ob.get('layer'))
    mark = np.full(len(me.vertices), float(touch if slot is None else slot + int(ob.get('i', 0))), np.float32)
    if ob.get('layer') == 'live_rod':
        # it shines only in places, with the light of the core
        for p in me.polygons:
            if me.materials[p.material_index].name == 'core':
                mark[list(p.vertices)] = S['glow']['live_electrons']
    me.attributes.new('_I', 'FLOAT', 'POINT').data.foreach_set('value', mark)
    me.attributes.new('fine', 'FLOAT', 'FACE').data.foreach_set('value', np.full(len(me.polygons), float(ob.get('fine', 1)), np.float32))


def pieces(me):
    """The faces of a mesh, sorted into what hangs together."""
    root = list(range(len(me.vertices)))

    def find(a):
        while root[a] != a:
            root[a] = root[root[a]]
            a = root[a]
        return a
    for p in me.polygons:
        a = find(p.vertices[0])
        for v in p.vertices[1:]:
            root[find(v)] = a
    out = {}
    for p in me.polygons:
        out.setdefault(find(p.vertices[0]), []).append(p.index)
    return list(out.values())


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
    way = np.array([p.normal for p in me.polygons])
    area = np.array([p.area for p in me.polygons])
    uv = me.uv_layers.get('Atlas') or me.uv_layers.new(name='Atlas')
    flat = np.empty(len(me.loops) * 2, np.float32)
    uv.data.foreach_get('uv', flat)
    flat = flat.reshape(-1, 2)
    vi = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('vertex_index', vi)
    done = np.zeros(len(me.polygons), np.int32)
    axes = np.vstack([np.eye(3), -np.eye(3)])
    for faces in pieces(me):
        ls = [l for f in faces for l in me.polygons[f].loop_indices]
        c = co[vi[ls]]
        if (c.max(0) - c.min(0)).max() > small:
            continue
        # the side most of what is left faces, now that the hidden faces are gone
        ax = axes[np.argmax(((way[faces] @ axes.T).clip(0) * area[faces, None]).sum(0))]
        u = np.array([ax[1], ax[2], ax[0]])
        v = np.cross(ax, u)
        deep = (c @ ax).max() - c @ ax
        q = np.stack([c @ u, c @ v], 1)
        q -= (q.max(0) + q.min(0)) / 2
        r = np.linalg.norm(q, axis=1, keepdims=True)
        flat[ls] = q + q / np.maximum(r, 1e-6) * deep[:, None]
        done[faces] = 1
    if done.any():
        uv.data.foreach_set('uv', flat.ravel())
        me.attributes.new('charted', 'INT', 'FACE').data.foreach_set('value', done)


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


# ---- mesh
def world_space(ob):
    ob.data.transform(ob.matrix_world)
    ob.matrix_world.identity()


def trim_down(ob, near, shows, room=False):
    """Leaves out the faces nobody sees, and notes how finely the others are to be painted. False when nothing is left."""
    from sight import drop
    if not near.any():
        return False
    drop(ob, near > 0)
    me = ob.data
    fine = np.empty(len(me.polygons), np.float32)
    me.attributes['fine'].data.foreach_get('value', fine)
    up = np.array([p.normal.z for p in me.polygons])
    # what faces the floor is looked at the least
    me.attributes['fine'].data.foreach_set('value', (fine * np.clip(near[near > 0] * 1.35, 0.42, 1.25) * shows[near > 0] * np.where(up < -0.6, 0.4, 1)).astype(np.float32))
    if not room:
        flatten(ob)
    return True


def keep_layouts(ob):
    """Of the layouts a part was made with, only the atlas is kept, and the one its paint is laid out by, until that is baked."""
    names = ('Atlas', 'UVMap') if any(m.get('laid') for m in ob.data.materials) else ('Atlas',)
    for k in [l.name for l in ob.data.uv_layers if l.name not in names]:
        ob.data.uv_layers.remove(ob.data.uv_layers[k])


def weight(ob):
    w = np.empty(len(ob.data.polygons), np.float32)
    ob.data.attributes['fine'].data.foreach_get('value', w)
    return w


def mesh():
    clean()
    import hall
    from sight import Solid, eyes, face, holes, ring, study
    t0 = t = time.time()
    hall.build()
    obs = [o for o in bpy.data.objects if o.type == 'MESH']
    # the second reel is the first one again, a little turned
    twin = next(o for o in obs if o.get('layer') == 'live_reel2')
    twin.name = 'live_reel2'
    rooms = {k: [o for o in obs if o.get('layer') == k] for k in ROOM}
    still, limbs, own = {k: [] for k in SETS}, {k: {} for k in SETS}, []
    for o in obs:
        ly = o.get('layer')
        if o.data.users > 1 and o != twin:
            o.data = o.data.copy()
        if ly in ROOM:
            number(o, SETS['props'])
            world_space(o)
        if ly in ROOM + ('glass', 'standin') or o == twin:
            continue
        S = SETS[o['set']]
        number(o, S)
        limb = o.get('limb') or (ly if ly in S['moves'] else None)
        if limb in S['moves']:
            if 'pivot' not in o:
                o['pivot'] = [x for row in o.matrix_world for x in row]
            limbs[o['set']].setdefault(limb, []).append(o)
        elif ly in S['pictures'] or ly in S['screens']:
            own.append(o)
        else:
            still[o['set']].append(o)
        world_space(o)
    standins, panes = ([o for o in obs if o.get('layer') == k] for k in ('standin', 'glass'))
    print(f'BAKE built {time.time() - t:.1f}s', len(obs), 'parts')

    # part by part: drop the faces nobody can see, note how close one can come to the rest
    t = time.time()
    fixed = [o for k in SETS for o in still[k]] + rooms['trim']
    solid = Solid(fixed + [o for k in ROOM if k != 'trim' for o in rooms[k]] + [o for o in own if o['layer'] != 'live_jar'] + standins, walls=True)
    guests, staff = eyes(solid)
    all_, gone = 0, []
    for o, seen, rarely in zip(fixed, study(fixed, solid, guests, 1500000), study(fixed, solid, staff, 700000)):
        all_ += len(o.data.polygons)
        # what one only comes close to behind the counter can be painted more coarsely
        seen = np.maximum(seen, rarely * np.array([0.6, 0.6, 1, 0.6, 0.6], np.float32)[:, None])
        if not trim_down(o, *face(o, seen), o.get('layer') == 'trim'):
            gone.append(o)
    print(f'BAKE {all_} faces stand still, {sum(len(o.data.polygons) for o in fixed if o not in gone)} are ever seen, {len(gone)} parts never ({time.time() - t:.1f}s)')
    t, all_, checks = time.time(), 0, []
    for k in SETS:
        for limb, parts in limbs[k].items():
            alone, round_it = Solid(parts), ring(parts)
            for o, seen in zip(parts, study(parts, alone, round_it, 40 * len(alone.fs) + 4000)):
                all_ += len(o.data.polygons)
                near, shows = face(o, seen)
                if not trim_down(o, np.where(near > 0, SETS[k]['near'], 0), shows):
                    gone.append(o)
            checks.append((limb, alone, round_it, [o for o in parts if o not in gone]))
    print(f'BAKE {all_} faces move, {sum(len(o.data.polygons) for c in checks for o in c[3])} are ever seen ({time.time() - t:.1f}s)')

    # what takes the most room, in the atlas and in the file
    for k in SETS:
        room, tris = {}, {}
        for o in [*still[k], *(o for limb in limbs[k].values() for o in limb)]:
            if o not in gone:
                a = np.array([(p.area, len(p.vertices) - 2) for p in o.data.polygons])
                name = f"{o.get('prop')}/{o.name.split('.')[0]}"
                room[name] = room.get(name, 0) + float((a[:, 0] * weight(o) ** 2).sum())
                tris[o.get('prop')] = tris.get(o.get('prop'), 0) + int(a[:, 1].sum())
        print(f'BAKE {k} needs {sum(room.values()):.1f} m2:', ', '.join(f'{n} {a:.2f}' for n, a in sorted(room.items(), key=lambda x: -x[1])[:40]))
        print(f'BAKE {k} has {sum(tris.values())} triangles:', ', '.join(f'{n} {a}' for n, a in sorted(tris.items(), key=lambda x: -x[1])[:30]))

    # one mesh to everything that is drawn at once
    t = time.time()
    for k in SETS:
        parts = [o for o in still[k] if o not in gone]
        for o in parts + [o for limb in limbs[k].values() for o in limb if o not in gone]:
            keep_layouts(o)
        still[k] = join(k, parts)
        for limb, parts in limbs[k].items():
            pivot = Matrix(np.array(parts[0]['pivot']).reshape(4, 4).tolist())
            ob = join(limb, [o for o in parts if o not in gone])
            ob.data.transform(pivot.inverted())
            ob.matrix_world = pivot
            limbs[k][limb] = ob
    rooms = {k: join(k, [o for o in rooms[k] if o not in gone]) for k in ROOM}
    join('glass', panes)['layer'] = 'glass'
    apart = {}
    for o in own:
        apart.setdefault(o['layer'], []).append(o)
    for name, parts in apart.items():
        join(name, parts)['layer'] = 'screen'
    for o in gone:
        bpy.data.objects.remove(o)
    twin.data = bpy.data.objects['live_reel'].data

    for k, S in SETS.items():
        pictures = [bpy.data.objects[p] for p in S['pictures']]
        for o in pictures:
            o.data.uv_layers[0].name = 'UVMap'
        group = [still[k], *limbs[k].values(), *pictures]
        weigh = {o.name: np.full(len(o.data.polygons), S['pictures'][o.name]) if o in pictures else weight(o) for o in group}
        t = time.time()
        unwrap(group, 'Atlas', weigh, 0.0011)
        a, area = fill(group, 'Atlas')
        print(f'BAKE atlas of {k}: {a:.0%} filled, {area:.1f} m2, about {math.sqrt(a / area) * ATLAS:.0f} px/m ({time.time() - t:.1f}s)')

    # the room: the ceiling and the far side of the hall can do with less
    t = time.time()
    weigh = {}
    for o in rooms.values():
        k = {'ceiling': 0.35, 'wood': 0.8, 'floor': 1.3}.get(o.name, 1.0)
        w = np.full(len(o.data.polygons), k, np.float32)
        if o.name == 'trim':
            w *= 0.62
            keep_layouts(o)
            if 'Atlas' in o.data.uv_layers:
                o.data.uv_layers['Atlas'].name = 'Light'
        for p in o.data.polygons:
            if o.name == 'wood' and p.normal.y > 0.5:        # the outside of the back wall
                w[p.index] = 0.12
        weigh[o.name] = w
    unwrap(list(rooms.values()), 'Light', weigh, 0.0022)
    a, area = fill(rooms.values(), 'Light')
    print(f'BAKE room: {a:.0%} filled, {area:.1f} m2, about {math.sqrt(a / area) * LIGHT:.0f} px/m ({time.time() - t:.1f}s)')
    tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH' and o.get('layer') != 'standin'}
    print('BAKE triangles', sum(tris.values()), tris)
    glass = ('glass', 'live_jar')
    holes(solid, guests + staff, [o for o in bpy.data.objects if o.type == 'MESH' and o.name not in glass and not any(o.name in S['moves'] for S in SETS.values())])
    for limb, alone, round_it, _ in checks:
        if limb in ('live_chef', 'live_fore_r', 'live_rod'):
            holes(alone, round_it, [bpy.data.objects[limb]], 100000)
    os.makedirs(WORK, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND)
    print(f'BAKE meshes done in {time.time() - t0:.0f}s')


# ---- pictures
def load():
    """The unwrapped model, with the materials' faces in reach again."""
    import paint
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    for m in bpy.data.materials:
        if m.node_tree and 'clay' in m.node_tree.nodes:
            paint.ALL[m.name] = m
    return paint


def group(name):
    """The layout a set is painted by, and all that is painted in it."""
    o = bpy.data.objects
    if name == 'shell':
        return 'Light', [o[k] for k in ROOM]
    S = SETS[name]
    return 'Atlas', [o[name]] + [o[k] for k in S['moves'] + tuple(S['pictures']) if k != 'live_reel2']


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


# lamps that do not go on and off with the ones on the ceiling: the Data Lab's own, and the core of the oven
LAMPS = {'desk-lamp': 'own', 'picture': 'own', 'core': 'core'}


def light(kind):
    """Leaves on only the lights the picture is of: the ceiling's lamps, the lab corner's own, the oven's core, or the sky."""
    for o in bpy.data.objects:
        if o.type == 'LIGHT':
            o.hide_render = LAMPS.get(o.name.split('.')[0], 'lamps') != kind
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
    me = bpy.data.meshes.new('lid')
    bm = bmesh.new()
    q = [(-5.2, -3.0), (5.2, -3.0), (5.2, 4.4), (-5.2, 4.4)]
    bm.faces.new([bm.verts.new(web(x, ceil_y(z) + 0.06, z)) for x, z in q])
    # on the left the model's own outer wall does, with the portholes in it
    bm.faces.new([bm.verts.new(web(4.2, y, z)) for y, z in ((-0.1, -2.8), (-0.1, 2.85), (ceil_y(2.85) + 0.06, 2.85), (ceil_y(-2.8) + 0.06, -2.8))])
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


def shoot(obs, layer, size, kind, spins=()):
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
        if kind != 'EMIT' and o.name in spins:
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


def clear_the_glass():
    for o in bpy.data.objects:
        if o.name in ('glass', 'live_jar'):
            o.hide_render = True


def texture(what, name='props', samples=None, size=None):
    t = time.time()
    paint = load()
    layer, obs = group(name)
    clear_the_glass()
    for k in SHADELESS:
        o = bpy.data.objects[k]
        o.visible_shadow = o.visible_diffuse = False
    if what in ('color', 'orm'):
        from sight import sides_apart
        cycles(int(samples or 12))
        paint.show(what)
        px = shoot(sides_apart(obs), layer, int(size or ATLAS), 'EMIT')
    else:
        cycles(int(samples or 256))
        paint.show('clay')
        light(what)
        shade(what)
        px = shoot(obs, layer, int(size or LIGHT), 'DIFFUSE', SETS[name]['spins'] if name in SETS else ())
    np.save(os.path.join(WORK, f'{what}-{name}.npy'), px.astype(np.float16))
    on = px[..., 3] > 0
    print(f'BAKE {what} {name}: {px.shape[0]} px, {on.mean():.0%} painted, mean {px[on][:, :3].mean(0).round(3)}, max {px[..., :3].max():.2f}, {time.time() - t:.0f}s')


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


def probe(where='lab', samples=96, width=1024):
    """The room seen all round from one place, once by its lamps and once by the sky alone."""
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
    ob.location = web(*PROBES[where])
    ob.rotation_euler = (math.pi / 2, 0, 0)
    s.collection.objects.link(ob)
    s.camera = ob
    roof()
    clear_the_glass()
    for kind in ('lamps', 'sky'):
        t = time.time()
        light(kind)
        for m in bpy.data.materials:
            n = m.node_tree and m.node_tree.nodes.get('full')
            if n and m.get('glow'):
                n.inputs['Emission Strength'].default_value = {'screen': 1.2, 'lit': 2.2}.get(m.name, m['glow']) if kind == 'lamps' else 0
        for o in bpy.data.objects:
            if o.type == 'LIGHT':
                o.hide_render = kind == 'sky'
        s.render.filepath = os.path.join(WORK, f'probe-{where}-{kind}.exr')
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(s.render.filepath)
        px = np.empty(len(img.pixels), np.float32)
        img.pixels.foreach_get(px)
        px = px.reshape(img.size[1], img.size[0], 4)
        np.save(os.path.join(WORK, f'probe-{where}-{kind}.npy'), px[..., :3].astype(np.float16))
        print(f'BAKE probe {where} {kind}: mean {px[..., :3].mean((0, 1)).round(3)}, max {px[..., :3].max():.1f}, {time.time() - t:.0f}s')


# ---- meshes
def tag(me, name, value):
    """A number on every vertex. The packer keeps such numbers between 0 and 1."""
    a = me.attributes.get(name) or me.attributes.new(name, 'FLOAT', 'POINT')
    a.data.foreach_set('value', np.full(len(me.vertices), value / 32, np.float32))


def hook(name, at):
    """The point a moving part turns about: an empty node, for the site to move."""
    ob = bpy.data.objects.new('hook', None)
    bpy.context.scene.collection.objects.link(ob)
    ob.matrix_world = at.copy()
    return ob


def glb():
    """The meshes as the site will hold them: no materials, only what its own shader reads."""
    load()
    o = bpy.data.objects
    furniture, hooks = [], {}
    for k, S in SETS.items():
        for me in {ob.data for ob in [o[k]] + [o[m] for m in S['moves']]}:
            i = np.empty(len(me.vertices), np.float32)
            me.attributes['_I'].data.foreach_get('value', i)
            me.attributes['_I'].data.foreach_set('value', i / 32)
        parts = []
        for n, limb in enumerate(S['moves']):
            hooks[limb] = hook(limb, o[limb].matrix_world)
            if limb in ALONE:
                continue
            me = o[limb].data.copy()
            tag(me, '_B', n)
            part = bpy.data.objects.new('part', me)
            part.matrix_world = o[limb].matrix_world
            bpy.context.scene.collection.objects.link(part)
            parts.append(part)
        bpy.context.view_layer.update()
        furniture += [o[k], join(f'{k}_moving', parts)]
        for limb in S['moves']:
            if limb in ALONE:
                # it hangs from its hook as it is
                ob = o[limb]
                ob.name = f'{limb}-mesh'
                ob.parent = hooks[limb]
                ob.matrix_parent_inverse.identity()
                ob.matrix_basis.identity()
                furniture.append(ob)
            else:
                o.remove(o[limb])
    for limb, ob in hooks.items():
        ob.name = limb
    screens = [o[k] for S in SETS.values() for k in S['screens']]
    for obs, extra in ((furniture, 'UVMap'), (screens, 'Atlas')):
        for ob in obs:
            if extra in ob.data.uv_layers:
                ob.data.uv_layers.remove(ob.data.uv_layers[extra])
    keep = furniture + screens + [o[k] for k in ROOM + ('glass',)] + [o[k] for S in SETS.values() for k in S['pictures']]
    for ob in keep:
        me = ob.data
        names = [m.name for m in me.materials]
        if ob.name == 'trim':
            # plain paints: a colour, a roughness and a metalness to each corner are enough
            base = np.array([[*lin_of(m), rough_of(m), metal_of(m)] for m in me.materials], np.float32)
            mi = np.empty(len(me.polygons), np.int32)
            me.polygons.foreach_get('material_index', mi)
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
        for extra in [x.name for x in me.attributes if x.name in ('charted', 'fine', 'shade', 'i') or (x.name == '_I' and ob not in furniture)]:
            me.attributes.remove(me.attributes[extra])
        me.materials.clear()
        for k in list(ob.keys()):
            del ob[k]
        print('BAKE', ob.name, len(me.vertices), 'vertices', [l.name for l in me.uv_layers], [x.name for x in me.attributes if x.name.startswith('_')], names[:3])
    bpy.context.view_layer.update()
    select(keep + list(hooks.values()))
    bpy.ops.export_scene.gltf(filepath=os.path.join(WORK, 'hall.glb'), export_format='GLB', use_selection=True, export_yup=True, export_materials='NONE',
                              export_attributes=True, export_normals=True, export_texcoords=True, export_animations=False, export_apply=False)
    print('BAKE glb', os.path.getsize(os.path.join(WORK, 'hall.glb')) // 1024, 'KB')


def split(me, mi):
    """Parts of different paints share no vertices, so that a colour can sit on each vertex."""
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
