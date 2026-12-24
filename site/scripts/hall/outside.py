"""
The outside of the diner, for the site: like bake.py, but with nothing painted into an atlas. Out here every
corner of the meshes carries the number of its paint and of its lamp, and the pictures only say how old a
place is and what light falls there:

    python outside.py mesh                   build, drop what is never seen, lay it all out -> front.blend
    python outside.py mask [samples size]    how dirty a corner is, and how near an edge
    python outside.py lamps|sky [samples size]    the light of every lamp out here, and how much of the sky shows
    python outside.py ground [samples size]  the light of the lamps on the lot, seen from above
    python outside.py glb                    the meshes themselves

pack.py turns what this leaves in .work/ into public/front/.
"""
import json
import math
import os
import sys
import time
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import barycentric_transform

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake  # noqa: E402
from kit import web  # noqa: E402
from paint import WORK  # noqa: E402

BLEND = os.path.join(WORK, 'front.blend')
LIGHT, MASK, GROUND = 1024, 2048, 512
# the lot as the ground's picture sees it: its middle in the web scene, and how wide it is
LOT = (0.0, 4.0, 28.0)

# what is lit by the site, by the slot it is switched with; a part's own number is added
SLOTS = {'live_edge': 1, 'live_porch': 2, 'live_arrow': 3, 'live_nucleus': 8, 'live_orbit': 9, 'live_reader': 12, 'live_slice': 13, 'live_steam': 15,
         'live_star': 18, 'live_line': 20, 'live_lamp': 21, 'live_menu': 22, 'live_warm': 23, 'live_bill': 24, 'live_plate': 25, 'live_globe': 31,
         'live_street': 32, 'live_pump': 33, 'car_head': 34, 'car_tail': 35}
# one mesh to everything that is drawn at once
WEST = ('signpost', 'drums', 'tyres', 'pump', 'fence', 'shield')
KIOSK = ('kiosk_left', 'kiosk_bay', 'kiosk_right', 'kiosk_sign')
CAR = ('car', 'car_lid', 'car_wheel')
# how strongly the tubes and the lit signs shine on what is round them; where a bulb is, there is a lamp already
SHINE = {'neonmint': 3.4, 'neonred': 3.0, 'neongold': 3.0, 'opal': 1.5, 'bulbs': 3.2, 'lightbox': 1.1}


def group_of(o):
    ly = o.get('layer')
    if ly in ('car_glass', 'live_fan', 'car_lid', 'car_wheel', 'bill'):
        return ly
    if ly.startswith('car'):
        return 'car'
    if o['prop'] == 'kiosk':
        # the lamp over a pizza is part of its bay, the lit sign of the board
        return {'live_warm': 'kiosk_bay', 'live_menu': 'kiosk_sign'}.get(ly, ly)
    if ly == 'front' or o['prop'] in ('sign', 'pylon', 'roof', 'walls', 'apron'):
        return 'front'
    return 'west' if o['prop'] in WEST else 'east'


def pivots():
    """Where each mesh that the site moves has its middle."""
    import front
    import kiosk
    K = Matrix.Translation(web(*kiosk.AT))
    side = kiosk.BAY * kiosk.COUNT / 2
    out = {'kiosk_bay': K, 'kiosk_sign': K, 'kiosk_left': K @ Matrix.Translation((-side, 0, 0)), 'kiosk_right': K @ Matrix.Translation((side, 0, 0))}
    home = front.parked()
    for k in ('car', 'car_glass', 'car_lid'):
        out[k] = home
    # the wheel is baked by itself, up in the air: what turns takes no shade of its place with it
    out['car_wheel'] = Matrix.Translation((0, 0, 40))
    return out


def number(o):
    me = o.data
    slot = SLOTS.get(o.get('layer'))
    me.attributes.new('slot', 'FLOAT', 'POINT').data.foreach_set('value', np.full(len(me.vertices), 0.0 if slot is None else slot + int(o.get('i', 0)), np.float32))
    me.attributes.new('fine', 'FLOAT', 'FACE').data.foreach_set('value', np.full(len(me.polygons), float(o.get('fine', 1)), np.float32))


def eyes(solid):
    """Where a camera may be out here: walking about, behind the wheel, up in the air in front, and at the open front of the hall."""
    from sight import inside
    walk = [web(x, y, z) for x in range(-13, 14, 2) for z in (-7.5, -5.2, -3.9, -1.6, 0.4, 2.2, 3.4, 4.6, 6.0, 8.0, 10.5, 13) for y in (1.0, 1.65, 2.6)]
    free = [p for p in walk if not (abs(p.x) < 4.4 and -2.8 < p.y < 2.9) and not inside(solid, p)]
    hall = [web(x, y, z) for x in (-3, -1, 1, 3) for z in (1.6, 2.5) for y in (1.0, 1.7)]
    air = []
    for r in (8.5, 14, 21):
        for a in range(-80, 81, 20):
            for b in (36, 52, 68, 82):
                p, q = math.radians(b), math.radians(a)
                air.append(web(math.sin(q) * math.sin(p) * r, 2.3 + math.cos(p) * r, math.cos(q) * math.sin(p) * r))
    zones = [web(*p) for p in ((5.6, 2.6, 8.8), (-3.3, 2.3, 11.25), (0, 6.2, 18.5), (-2.55, 1.85, 4.6), (1.2, 2.3, 4.8))]
    print(f'BAKE looking from {len(free)} places on foot, {len(air)} in the air, {len(hall)} in the hall')
    return free + hall + zones + air


def mesh():
    bake.clean()
    import front
    import outmats
    from sight import Solid, face, holes, ring, study
    t0 = t = time.time()
    front.build()
    front.standins(outmats.M)
    front.lights()
    obs = [o for o in bpy.data.objects if o.type == 'MESH']
    home = front.parked()
    groups = {}
    still, moving = [], {}
    for o in obs:
        if o.data.users > 1:
            o.data = o.data.copy()
        if o['layer'] == 'standin':
            continue
        number(o)
        g = group_of(o)
        groups.setdefault(g, []).append(o)
        if g.startswith('car') or g == 'live_fan':
            moving.setdefault(g, []).append(o)
        else:
            bake.world_space(o)
            still.append(o)
    print(f'BAKE built {time.time() - t:.1f}s', len(obs), 'parts,', {k: len(v) for k, v in groups.items()})

    t = time.time()
    standins = [o for o in obs if o['layer'] == 'standin']
    # pictures and bulbs of the site's are too small to hide anything for good
    solid = Solid(still + [o for o in standins if o.get('prop') not in ('wheels', 'festoon', 'border', 'posters')])
    spots = eyes(solid)
    all_, gone = 0, []

    def trim(parts, seen, near=None):
        nonlocal all_
        for o, s in zip(parts, seen):
            all_ += len(o.data.polygons)
            a, b = face(o, s)
            if not bake.trim_down(o, a if near is None else np.where(a > 0, near, 0), b):
                gone.append(o)
    trim(still, study(still, solid, spots, 1500000))
    print(f'BAKE {all_} faces stand still, {sum(len(o.data.polygons) for o in still if o not in gone)} are ever seen, {len(gone)} parts never ({time.time() - t:.1f}s)')
    t, all_ = time.time(), 0
    for parts in ([*moving['car'], *moving['car_lid']], moving['car_wheel'], moving['live_fan']):
        for o in parts:
            bake.world_space(o)

    def turning(*lots):
        """What is seen of things from all round them, each lot by itself."""
        out = []
        for parts in lots:
            alone = Solid(parts)
            out += study(parts, alone, ring(parts), 40 * len(alone.fs) + 4000)
        return out
    # the carton on the bonnet is opened: what is in it is seen with the lid away, and so is the inside of the lid
    trim(moving['car'] + moving['car_lid'], [np.maximum(a, b) for a, b in zip(turning(moving['car'] + moving['car_lid']), turning(moving['car'], moving['car_lid']))], 0.8)
    for k in ('car_wheel', 'live_fan'):
        trim(moving[k], turning(moving[k]), 0.8)
    print(f'BAKE {all_} faces move, {sum(len(o.data.polygons) for k in moving for o in moving[k] if o not in gone)} are ever seen ({time.time() - t:.1f}s)')

    room, tris = {}, {}
    for g, parts in groups.items():
        for o in parts:
            if o not in gone:
                a = np.array([(p.area, len(p.vertices) - 2) for p in o.data.polygons])
                name = f"{o.get('prop')}/{o.name.split('.')[0]}"
                room[name] = room.get(name, 0) + float((a[:, 0] * bake.weight(o) ** 2).sum())
                tris[g] = tris.get(g, 0) + int(a[:, 1].sum())
    print(f'BAKE front needs {sum(room.values()):.1f} m2:', ', '.join(f'{n} {a:.2f}' for n, a in sorted(room.items(), key=lambda x: -x[1])[:40]))
    print(f'BAKE front has {sum(tris.values())} triangles:', ', '.join(f'{n} {a}' for n, a in sorted(tris.items(), key=lambda x: -x[1])))

    t = time.time()
    at = pivots()
    done = []
    for g, parts in groups.items():
        parts = [o for o in parts if o not in gone]
        for o in parts:
            for k in [l.name for l in o.data.uv_layers if l.name != 'Atlas']:
                o.data.uv_layers.remove(o.data.uv_layers[k])
        pivot = Matrix(np.array(parts[0]['pivot']).reshape(4, 4).tolist()) if 'pivot' in parts[0] else None
        ob = bake.join(g, parts)
        ob['layer'] = g
        if g.startswith('car'):
            # built round its own middle: take it to where it stands
            if g == 'car_lid':
                ob.data.transform(pivot.inverted())
                ob.matrix_world = home @ pivot
            else:
                ob.matrix_world = at[g]
        elif g == 'live_fan':
            ob.data.transform(pivot.inverted())
            ob.matrix_world = pivot
        elif g in at:
            ob.data.transform(at[g].inverted())
            ob.matrix_world = at[g]
        done.append(ob)
    for o in gone:
        bpy.data.objects.remove(o)
    for o in bpy.data.objects:
        if o.get('layer') == 'place' and o['prop'] == 'car':
            o.matrix_world = home @ o.matrix_world
    laid = [o for o in done if o.name != 'car_glass']
    # the car is all smooth curves: its light is as good at a coarser scale
    bake.unwrap(laid, 'Atlas', {o.name: bake.weight(o) * (0.72 if o.name == 'car' else 1) for o in laid}, 0.0011)
    a, area = bake.fill(laid, 'Atlas')
    print(f'BAKE layout of the front: {a:.0%} filled, {area:.1f} m2, about {math.sqrt(a / area) * LIGHT:.0f} px/m of light ({time.time() - t:.1f}s)')
    holes(solid, spots, [o for o in done if not o.name.startswith(('car', 'live'))])
    os.makedirs(WORK, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND)
    print(f'BAKE front done in {time.time() - t0:.0f}s')


# ---- pictures
def load():
    import paint
    bpy.ops.wm.open_mainfile(filepath=BLEND)
    for m in bpy.data.materials:
        if m.node_tree and 'clay' in m.node_tree.nodes:
            paint.ALL[m.name] = m
    obs = [o for o in bpy.data.objects if o.type == 'MESH' and o['layer'] != 'standin' and o.name != 'car_glass']
    bpy.data.objects['car_glass'].hide_render = True
    # the wheel is painted first: its place in the picture is needed by itself
    obs.sort(key=lambda o: o.name != 'car_wheel')
    return paint, obs


def standin(*names):
    return [o for o in bpy.data.objects if o.get('layer') == 'standin' and o.get('prop') in names]


def lamps_on(on):
    for o in bpy.data.objects:
        if o.type == 'LIGHT':
            o.hide_render = not on
    for m in bpy.data.materials:
        n = m.node_tree and m.node_tree.nodes.get('clay')
        if n and n.type == 'EMISSION':
            n.inputs[1].default_value = SHINE.get(m.name.replace('out-', ''), 0) if on else 0


def light(kind, samples=192, size=LIGHT):
    t = time.time()
    paint, obs = load()
    bake.cycles(int(samples), 4)
    paint.show('clay')
    lamps_on(kind == 'lamps')
    bake.world(1.0 if kind == 'sky' else 0.0)
    if kind == 'sky':
        # what comes up off the ground is another light of the site's: here it hides nothing
        for o in standin('lot'):
            o.hide_render = True
    px = bake.shoot(obs[:1], 'Atlas', int(size), 'DIFFUSE')
    wheel = px[..., 3] > 0
    rest = bake.shoot(obs[1:], 'Atlas', int(size), 'DIFFUSE')
    if kind == 'lamps':
        # it hung in the dark: it gets what falls on the car on average
        car = bpy.data.objects['car']
        mine = bake.shoot([car], 'Atlas', 256, 'DIFFUSE')
        px[wheel, :3] = mine[mine[..., 3] > 0][:, :3].mean(0) * 0.8
    out = np.where(wheel[..., None], px, rest)
    np.save(os.path.join(WORK, f'front-{kind}.npy'), out.astype(np.float16))
    on = out[..., 3] > 0
    print(f'BAKE front {kind}: {out.shape[0]} px, {on.mean():.0%} painted, mean {out[on][:, :3].mean(0).round(3)}, max {out[..., :3].max():.2f}, {time.time() - t:.0f}s')


def mask(samples=10, size=MASK):
    """Red is how open a corner is, over a hand's breadth; green how near an edge is, over the width of a finger."""
    from paint import Nodes
    from sight import sides_apart
    t = time.time()
    _, obs = load()
    bake.cycles(int(samples))
    m = bpy.data.materials.new('mask')
    m.use_nodes = True
    m.node_tree.nodes.clear()
    N = Nodes(m.node_tree)
    geo = N.new('ShaderNodeNewGeometry')
    ao = N.new('ShaderNodeAmbientOcclusion', samples=8)
    ao.inputs['Distance'].default_value = 0.1
    bv = N.new('ShaderNodeBevel', samples=8)
    bv.inputs['Radius'].default_value = 0.022
    dot = N.new('ShaderNodeVectorMath', operation='DOT_PRODUCT')
    N.link(bv.outputs[0], dot.inputs[0])
    N.link(geo.outputs['True Normal'], dot.inputs[1])
    both = N.new('ShaderNodeCombineColor')
    N.put(both.inputs[0], ao.outputs['AO'])
    N.put(both.inputs[1], N.math('MULTIPLY', N.math('SUBTRACT', 1.0, dot.outputs['Value']), 3.4, clamp=True))
    shine = N.new('ShaderNodeEmission')
    N.link(both.outputs[0], shine.inputs[0])
    N.link(shine.outputs[0], N.new('ShaderNodeOutputMaterial').inputs[0])
    for o in obs:
        for i in range(len(o.data.materials)):
            o.data.materials[i] = m
    px = bake.shoot(sides_apart(obs), 'Atlas', int(size), 'EMIT')
    np.save(os.path.join(WORK, 'front-mask.npy'), px.astype(np.float16))
    on = px[..., 3] > 0
    print(f'BAKE front mask: {px.shape[0]} px, {on.mean():.0%} painted, mean {px[on][:, :3].mean(0).round(3)}, {time.time() - t:.0f}s')


def ground(samples=256, size=GROUND):
    """The lamps on the lot. The car leaves no shade there, since it does not stay, and nor does the pavement."""
    t = time.time()
    paint, obs = load()
    bake.cycles(int(samples), 4)
    paint.show('clay')
    lamps_on(True)
    bake.world(0.0)
    x, z, w = LOT
    me = bpy.data.meshes.new('patch')
    me.from_pydata([web(x + a * w / 2, 0.0, z - b * w / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [], [(0, 1, 2, 3)])
    me.uv_layers.new(name='Atlas').data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
    lot = standin('lot')[0]
    me.materials.append(lot.data.materials[0])
    patch = bpy.data.objects.new('patch', me)
    bpy.context.scene.collection.objects.link(patch)
    for o in obs + standin('lot', 'wheels'):
        if o.name.startswith('car') or o.get('prop') in ('lot', 'wheels'):
            o.hide_render = True
    # the slab of the pavement lies on the ground: without this the light would end in a dark seam round it
    front = bpy.data.objects['front']
    names = {i for i, m in enumerate(front.data.materials) if m.name.replace('out-', '') in ('terrazzo', 'terrared', 'terragreen', 'terracream')}
    from sight import drop
    drop(front, np.array([p.material_index not in names for p in front.data.polygons]))
    px = bake.shoot([patch], 'Atlas', int(size), 'DIFFUSE')
    np.save(os.path.join(WORK, 'front-ground.npy'), px.astype(np.float16))
    print(f'BAKE front ground: mean {px[..., :3].mean((0, 1)).round(3)}, max {px[..., :3].max():.2f}, {time.time() - t:.0f}s')


# ---- meshes
def lit_like(obs, place):
    """
    Where on the picture of light the surface behind a place is, so that what the site writes there is lit as the
    board it is written on: the point in its middle, and how far on it goes for every metre across and up.
    """
    M = place.matrix_world
    into = (M.to_3x3() @ Vector((0, 1, 0))).normalized()
    w, h = place['w'] * 0.4, place['h'] * 0.4
    got = []
    for x, z in ((0, 0), (w, 0), (-w, 0), (0, h), (0, -h)):
        eye = M @ Vector((x, -0.03, z))
        best = None
        for o in obs:
            inv = o.matrix_world.inverted()
            hit, at, _, face = o.ray_cast(inv @ eye, inv.to_3x3() @ into, distance=0.12)
            if hit and (best is None or (at - inv @ eye).length < best[0]):
                best = ((at - inv @ eye).length, o, at, face)
        if best is None:
            return None
        _, o, at, face = best
        me, uv = o.data, o.data.uv_layers['Atlas'].data
        p = me.polygons[face]
        for a, b, c in ((p.loop_indices[0], p.loop_indices[i], p.loop_indices[i + 1]) for i in range(1, len(p.loop_indices) - 1)):
            q = [me.vertices[me.loops[l].vertex_index].co for l in (a, b, c)]
            k = barycentric_transform(at, *q, Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)))
            if min(k) > -1e-3:
                break
        got.append(sum((uv[l].uv * t for l, t in zip((a, b, c), k)), Vector((0, 0))))
    mid, right, left, up, down = got
    across, along = (right - left) / (2 * w), (up - down) / (2 * h)
    # the five have to lie on one island: across a seam there is no telling
    even = max((right + left - 2 * mid).length, (up + down - 2 * mid).length) * LIGHT
    if even > 2:
        print(f'BAKE {place.name} lies across a seam: it is lit all over as in its middle')
        across = along = Vector((0, 0))
    # glTF has the top of a picture first
    return [mid.x, 1 - mid.y, across.x, -across.y, along.x, -along.y]


def glb():
    """The meshes, with the number of a paint and of a lamp on every corner, and the places where the site puts things."""
    _, obs = load()
    import kiosk
    paints = [m for m in bpy.data.materials if m.name.startswith('out-') and 'wear' in m]
    used = []
    stands = {o.name: o.matrix_world.copy() for o in [*obs, bpy.data.objects['car_glass']] if o.name in pivots() or o.name == 'live_fan'}
    for o in obs + [bpy.data.objects['car_glass']]:
        me = o.data
        for m in me.materials:
            if m.name not in used:
                used.append(m.name)
        mi = np.empty(len(me.polygons), np.int32)
        me.polygons.foreach_get('material_index', mi)
        bake.split(me, mi)
        mi = np.empty(len(me.polygons), np.int32)
        me.polygons.foreach_get('material_index', mi)
        slot = np.empty(len(me.vertices), np.float32)
        me.attributes['slot'].data.foreach_get('value', slot)
        part = np.zeros((len(me.vertices), 2), np.float32)
        code = [used.index(m.name) for m in me.materials]
        for p in me.polygons:
            for i in p.vertices:
                part[i, 0] = code[mi[p.index]]
        part[:, 1] = slot
        assert part.max() < 64
        me.attributes.new('_PART', 'FLOAT2', 'POINT').data.foreach_set('vector', (part / 64).ravel())
        for extra in [x.name for x in me.attributes if x.name in ('charted', 'fine', 'slot', 'i')]:
            me.attributes.remove(me.attributes[extra])
        if o.name == 'car_glass':
            for l in list(me.uv_layers):
                me.uv_layers.remove(l)
        me.materials.clear()
        for k in list(o.keys()):
            del o[k]
        if o.name in stands:
            # packing the meshes moves their middles about: the site is told where each of them really turns
            at, turn = stands[o.name].to_translation(), stands[o.name].to_quaternion()
            o['pivot'] = [at.x, at.z, -at.y, turn.x, turn.z, -turn.y, turn.w]
        print('BAKE', o.name, len(me.vertices), 'vertices', sum(len(p.vertices) - 2 for p in me.polygons), 'triangles')
    places = [o for o in bpy.data.objects if o.get('layer') == 'place']
    for o in places:
        if o['w'] > 0 and o['h'] > 0:
            o['lit'] = lit_like(obs, o) or [0.0] * 6
            if not any(o['lit']):
                print(f'BAKE there is nothing behind {o.name}')
        for k in ('layer', 'prop', 'set'):
            del o[k]
    by = {m.name: m for m in paints}
    notes = {
        'paints': [dict(name=n.replace('out-', ''), color=[round(float(x), 4) for x in by[n]['base']], rough=round(by[n]['rough'], 3), metal=round(by[n]['metal'], 3),
                        wear=round(by[n]['wear'], 3), rust=round(by[n]['rust'], 3), grime=round(by[n]['grime'], 3), dust=round(by[n]['dust'], 3)) for n in used],
        'slots': {k: v for k, v in SLOTS.items()}, 'lot': LOT, 'bay': kiosk.BAY, 'kiosk': kiosk.AT}
    json.dump(notes, open(os.path.join(WORK, 'front.json'), 'w'), indent=1)
    bake.select(obs + [bpy.data.objects['car_glass']] + places)
    bpy.ops.export_scene.gltf(filepath=os.path.join(WORK, 'front.glb'), export_format='GLB', use_selection=True, export_yup=True, export_materials='NONE', export_extras=True,
                              export_attributes=True, export_normals=True, export_texcoords=True, export_animations=False, export_apply=False)
    print('BAKE front glb', os.path.getsize(os.path.join(WORK, 'front.glb')) // 1024, 'KB,', len(used), 'paints')


if __name__ == '__main__':
    what, *more = sys.argv[1:]
    if what in ('lamps', 'sky'):
        light(what, *more)
    else:
        globals()[what](*more)
