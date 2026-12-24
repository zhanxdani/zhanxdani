"""
Looks at a little world the way a visitor does, before anything is baked.

    PYTHON -W ignore look.py <name> [day|night] [width] [samples] [turn in degrees] [near] [x y z to look at]
"""
import importlib
import math
import os
import sys
import time
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, '.work')
sys.path.insert(0, HERE)
import little  # noqa: E402


def crust(name):
    """The pizza that it comes out of, as pack.py left it: its middle sinks and its rim goes on standing round it."""
    from PIL import Image
    name = name.replace('_', '-')
    pizza = os.path.join(HERE, '..', 'pizza', '.work')
    raw = os.path.join(pizza, f'{name}.glb')
    if not os.path.exists(raw):
        raw, name = os.path.join(pizza, 'house.glb'), 'house'
    skin = os.path.join(WORK, f'crust-{name}.png')
    if not os.path.exists(skin):
        c = np.load(os.path.join(pizza, f'{name}.npz'))['color'][::2, ::2, :3].astype(np.float32)
        Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(skin)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=raw)
    m = bpy.data.materials.new('crust')
    m.use_nodes = True
    t = m.node_tree.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(skin)
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Roughness'].default_value = 0.8
    m.node_tree.links.new(t.outputs[0], p.inputs['Base Color'])
    for o in set(bpy.data.objects) - before:
        if o.type != 'MESH':
            continue
        o.data.transform(o.matrix_world)
        o.parent = None
        o.matrix_world.identity()
        o.data.materials.clear()
        o.data.materials.append(m)
        for v in o.data.vertices:
            r = math.hypot(v.co.x, v.co.y)
            k = min(1, max(0, (0.86 - r) / 0.06))
            v.co.z *= 1 - 0.75 * k


def main():
    a = sys.argv[1:]
    name, night, width, samples = a[0], 'night' in a[1:2], int(a[2]) if len(a) > 2 else 800, int(a[3]) if len(a) > 3 else 32
    turn, near = float(a[4]) if len(a) > 4 else 0, float(a[5]) if len(a) > 5 else 1
    aim = Vector([float(v) for v in a[6:9]]) if len(a) > 8 else Vector((0, -0.02, 0.17))
    os.makedirs(WORK, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    t = time.time()
    w = importlib.import_module(name).build()
    faces = sum(len(o.data.polygons) for o in w.parts)
    stand = {**w.stand, **w.evening} if night else w.stand
    for o in w.parts:
        if o['move'] in stand:
            (to, turn_), home = stand[o['move']], w.pivots[o['move']]
            o.data.transform(Matrix.Translation(to) @ Matrix.Rotation(turn_ - home[3], 4, 'Z') @ Matrix.Translation(-Vector(home[:3])))
    print(f'LOOK {name}: {len(w.parts)} parts, {faces} faces, built in {time.time() - t:.0f} s', flush=True)
    crust(name)
    little.sky(night, w.lamps, w.moon)
    little.dark(night)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = s.cycles.diffuse_bounces = 4
    s.render.resolution_x, s.render.resolution_y = width, round(width * 0.72)
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    cam = bpy.data.cameras.new('cam')
    cam.sensor_fit = 'VERTICAL'
    cam.angle = math.radians(32)
    o = bpy.data.objects.new('cam', cam)
    q = math.radians(turn)
    d = Vector((math.sin(q), -math.cos(q), 0.60)).normalized() * 2.95 / near
    o.location = aim + d
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    s.collection.objects.link(o)
    s.camera = o
    s.render.filepath = os.path.join(WORK, f"look-{name}{'-night' if night else ''}{f'-{int(turn)}' if turn else ''}{'-near' if near != 1 else ''}.png")
    bpy.ops.render.render(write_still=True)
    print(f'LOOK {s.render.filepath} after {time.time() - t:.0f} s', flush=True)


if __name__ == '__main__':
    main()
