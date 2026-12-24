"""
A small photo studio in Blender for the flat pictures of the site: what lies on the table, seen from straight above, and
the breaker panel of the loading screen, seen from the front. The modelling kit and the paints are the diner's own
(scripts/hall), so that both are made of the same stuff.
"""
import math
import os
import sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, '.work')
HALL = os.path.join(HERE, '..', 'hall')
PUBLIC = os.path.join(HERE, '..', '..', 'public')
sys.path.insert(0, HALL)


def empty(samples=96):
    """Nothing there yet but a renderer that leaves the background clear."""
    import kit
    import paint
    for kept in (paint.ALL, paint.IMAGES, kit.FONTS):
        kept.clear()                    # they belonged to the scene before
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.02
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 8
    s.cycles.transparent_max_bounces = 12
    s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    s.render.film_transparent = True
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.render.image_settings.color_depth = '16'
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    return s


def room(up, floor, wall, ceiling, strength=1.0):
    """What polished things mirror: a dark floor, a band of warm light where the windows are, and a dim ceiling. `up` is the axis (0, 1, 2) that points there."""
    w = bpy.data.worlds.new('room')
    bpy.context.scene.world = w
    w.use_nodes = True
    t = w.node_tree
    at = t.nodes.new('ShaderNodeTexCoord')
    xyz = t.nodes.new('ShaderNodeSeparateXYZ')
    t.links.new(at.outputs['Generated'], xyz.inputs[0])
    ramp = t.nodes.new('ShaderNodeValToRGB')
    half = t.nodes.new('ShaderNodeMath')
    half.operation = 'MULTIPLY_ADD'
    half.inputs[1].default_value = half.inputs[2].default_value = 0.5
    t.links.new(xyz.outputs[up], half.inputs[0])
    t.links.new(half.outputs[0], ramp.inputs[0])
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = 0.0, (*floor, 1)
    el[1].position, el[1].color = 1.0, (*ceiling, 1)
    for p, c in ((0.44, floor), (0.52, wall), (0.62, wall), (0.72, ceiling)):
        e = el.new(p)
        e.color = (*c, 1)
    bg = t.nodes['Background']
    t.links.new(ramp.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = strength


def lamp(at, to, size, power, color=(1.0, 0.86, 0.7), size_y=None):
    """A soft box."""
    li = bpy.data.lights.new('lamp', 'AREA')
    li.shape = 'RECTANGLE'
    li.size, li.size_y = size, size_y or size
    li.energy, li.color = power, color
    ob = bpy.data.objects.new('lamp', li)
    ob.location = at
    ob.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(ob)
    return ob


def camera(at, to, wide, high, px, far):
    """Looks from `at` to `to`; a sheet through `to` that is `wide` by `high` fills the picture, `px` across. Far off, so that nothing leans much."""
    cam = bpy.data.cameras.new('cam')
    cam.sensor_fit = 'HORIZONTAL'
    cam.angle = 2 * math.atan(wide / 2 / far)
    cam.clip_end = far * 4
    ob = bpy.data.objects.new('cam', cam)
    aim = (Vector(to) - Vector(at)).normalized()
    ob.location = Vector(to) - aim * far
    ob.rotation_euler = aim.to_track_quat('-Z', 'Y').to_euler()
    s = bpy.context.scene
    s.collection.objects.link(ob)
    s.camera = ob
    s.render.resolution_x, s.render.resolution_y = px, round(px * high / wide)
    return ob


def shoot(name):
    os.makedirs(WORK, exist_ok=True)
    s = bpy.context.scene
    s.render.filepath = os.path.join(WORK, name + '.png')
    bpy.ops.render.render(write_still=True)
    return s.render.filepath


def save(name, out, quality=82, lift=1.0):
    """The picture as the site takes it."""
    import numpy as np
    from PIL import Image
    im = Image.open(os.path.join(WORK, name + '.png')).convert('RGBA')
    if lift != 1.0:
        a = np.asarray(im).astype(np.float32)
        a[..., :3] = np.clip(a[..., :3] * lift, 0, 255)
        im = Image.fromarray(a.astype(np.uint8))
    path = os.path.join(PUBLIC, out)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, 'WEBP', quality=quality, method=6, alpha_quality=90)
    print(f'TABLE {out} {im.width}x{im.height} {os.path.getsize(path) / 1024:.0f} KB', flush=True)
