"""
Builds the outside: the roof, the walls, the pylon and the sign, the pavement, the menu stand, the yard and
the car. It is baked apart from the hall (see outside.py): nothing in here has a texture of its own but the
light, and that is why a hundred things can be one mesh.
"""
import importlib
import math
import bpy
from mathutils import Matrix, Vector
import kit
import outmats
from kit import ball, plate, rrect, web

PARTS = ('roof', 'facade', 'kiosk', 'yard', 'car')
WARM = (1.0, 0.66, 0.36)


def build(only=None):
    kit.SET[0] = 'front'
    M = outmats.mats()
    for name in only or PARTS:
        importlib.import_module(name).build(M)


def centre(ob):
    vs = [ob.matrix_world @ v.co for v in ob.data.vertices]
    return sum(vs, Vector()) / len(vs)


def standins(M):
    """
    What stands here while the light is baked but is not part of these meshes: the lot, the hall with its lamps
    burning, the bulbs and pictures that are the site's own, and the car's other wheels.
    """
    import car
    import facade
    import kiosk
    import roof
    import shell
    from shell import X0, X1, ZB, ZF, ceil_y
    before = set(bpy.data.objects)

    def quad(name, pts, color):
        me = bpy.data.meshes.new(name)
        me.from_pydata([web(*p) for p in pts], [], [tuple(range(len(pts)))])
        me.materials.append(outmats.coat(f'in-{name}', color, 0.9))
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        ob['prop'] = name
    # the hall: a box in the colours of its walls, open to the front
    top = lambda x: [(x, 0, ZB), (x, 0, ZF), (x, ceil_y(ZF), ZF), (x, ceil_y(ZB), ZB)]
    quad('left', top(X0), '#b9a57e')
    quad('right', top(X1), '#b9a57e')
    quad('back', [(X0, 0, ZB), (X1, 0, ZB), (X1, ceil_y(ZB), ZB), (X0, ceil_y(ZB), ZB)], '#8c7a58')
    quad('ceiling', [(X0, ceil_y(ZB), ZB), (X1, ceil_y(ZB), ZB), (X1, ceil_y(ZF), ZF), (X0, ceil_y(ZF), ZF)], '#a89f86')
    quad('floor', [(X0, 0.011, ZB), (X1, 0.011, ZB), (X1, 0.011, ZF), (X0, 0.011, ZF)], '#b0705a')
    for i, (x, z, w) in enumerate(((-2.5, 0.9, 62), (-1.0, 0.9, 62), (0.5, 0.9, 62), (2.75, -0.35, 75))):
        big = 1.15 if i == 3 else 1.0
        _, bulb = shell.pendant((x, ceil_y(z), z), 0.62 if i == 3 else 0.72 + ceil_y(z) - 3.42, M['teal'], f'pendant-{i}', big)
        shell.hanging_light(f'pendant-{i}', bulb, w, big)
    # the lot
    quad('lot', [(-60, 0, 60), (60, 0, 60), (60, 0, -60), (-60, 0, -60)], '#ac7650')
    # the bulbs along the roof's edge, and those round the sign
    glow = outmats.coat('bulbs', '#ffc987', 0.3, glow=3.2)
    F = kit.Prop('festoon')
    hs = [roof.hook_at(x) for x in roof.HOOKS]
    for a, b in zip(hs, hs[1:]):
        for i in range(10):
            t = (i + 0.5) / 10
            F.add(ball('bulb', 0.042, glow, 8, 6), a.lerp(b, t) - Vector((0, 0, 0.26 * 4 * t * (1 - t) + 0.05)))
    S = kit.Prop('border', (facade.SX, facade.SY, facade.SZ))
    for x, z in facade.bulbs():
        S.add(ball('bulb', 0.05, glow, 8, 6), (x, -0.06, z))
    # the pictures over the pizzas
    lit = outmats.coat('lightbox', '#e8a878', 0.4, glow=1.1)
    K = kit.Prop('posters', kiosk.AT)
    for i in range(kiosk.COUNT):
        K.add(plate('picture', rrect(0.622, 0.467, 0.01, 1), 0.001, lit, 0), ((i - (kiosk.COUNT - 1) / 2) * kiosk.BAY, kiosk.R - 0.046, 1.86))
    # three more wheels, and the fourth where it belongs: the one that is baked hangs in the air by itself
    home = parked()
    for o in [o for o in before if o.get('layer') == 'car_wheel']:
        for x, s in ((car.AXLE, -1), (car.AXLE, 1), (-car.AXLE, -1), (-car.AXLE, 1)):
            d = bpy.data.objects.new(o.name, o.data)
            bpy.context.scene.collection.objects.link(d)
            d.matrix_world = home @ Matrix.Translation((x, s * car.TRACK, car.HUB)) @ Matrix.Rotation(0 if s < 0 else math.pi, 4, 'Z') @ o.matrix_world
            d['prop'] = 'wheels'
    for o in set(bpy.data.objects) - before:
        o['layer'], o['set'] = 'standin', 'front'


def parked():
    import car
    return Matrix.Translation(web(*car.HOME[0])) @ Matrix.Rotation(car.HOME[1], 4, 'Z')


def lights():
    """What shines out here. Tubes and lit signs are models of their own and light up by themselves (see outside.py)."""
    import roof
    import yard
    from shell import lamp_light
    # the lamps in the porch look out a little, on the pavement and the lot before it
    P = roof.slab('probe')
    for i, x in enumerate(roof.LAMPS):
        at = P.frame @ Vector((x, -roof.along(roof.LAMP_Z), -roof.HALF - 0.03))
        lamp_light(f'porch-{i}', at, 46, 0.06, WARM, 'SPOT', at + Vector((0, -0.55, -1)), 66, 0.95)
    B = kit.Prop('probe', *yard.BILL)
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.get('set') == 'front']:
        layer, at = o.get('layer'), None
        if layer in ('live_lamp', 'live_warm', 'live_bill', 'live_street', 'live_globe', 'live_pump') or (layer == 'standin' and o.name.startswith('bulb') and o.get('prop') == 'kiosk'):
            at = centre(o)
        if at is None:
            continue
        if layer == 'live_bill':
            lamp_light('bill', at, 85, 0.05, WARM, 'SPOT', aim_bill(B, at), 120, 0.8)
        else:
            lamp_light(layer, at, {'live_lamp': 14, 'live_street': 95, 'live_globe': 11, 'live_pump': 16}.get(layer, 9), {'live_globe': 0.1, 'live_pump': 0.18}.get(layer, 0.035), WARM)


def aim_bill(B, at):
    """A lamp over the billboard looks at the middle of the bill below it."""
    q = B.frame.inverted() @ at
    return B.frame @ Vector((q.x, 0.05, 3.3))
