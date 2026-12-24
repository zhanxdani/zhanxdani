"""
What the outside of the diner is made of. Out here nothing is painted into an atlas: every corner of the
meshes carries its paint, and the site's own shader ages it (see src/scene/front/light.ts). So a paint is
a colour, how rough and how much of a metal it is, and how the desert has treated it:

  wear    how far it has chipped along the edges
  rust    what shows where it has: 0 bare steel, 1 rust
  grime   how dark its corners have gone
  dust    how much sand lies on whatever faces up
"""
from paint import paint

M = {}


def coat(name, color, rough=0.5, metal=0.0, wear=0.0, rust=0.0, grime=0.6, dust=0.35, glow=0.0, clay=None):
    m = paint(f'out-{name}', color, rough=rough, metal=metal, wear=wear, bare='#7a4526' if rust > 0.5 else '#8d8579', grime=grime, dust=dust, vary=0.05, glow=glow, clay=clay)
    m['wear'], m['rust'], m['grime'], m['dust'] = float(wear), float(rust), float(grime), float(dust)
    M[name] = m
    return m


def mats():
    if M:
        return M
    # enamel on steel, as on a signboard or a stove
    coat('red', '#a92b22', 0.32, wear=0.75, rust=0.8)
    coat('cream', '#d3c29d', 0.4, wear=0.7, rust=0.8)
    coat('white', '#ece2cc', 0.42, wear=0.4, rust=0.6)
    coat('teal', '#1f6d66', 0.34, wear=0.7, rust=0.8)
    coat('deepteal', '#154e4b', 0.4, wear=0.5, rust=0.8)
    coat('mint', '#83b89f', 0.36, wear=0.7, rust=0.8)
    coat('mustard', '#cf9826', 0.34, wear=0.75, rust=0.8)
    coat('ink', '#1b1715', 0.5, wear=0.3)
    # metals
    coat('chrome', '#d6d0c6', 0.14, 1, grime=0.45, dust=0.15)
    coat('steel', '#c4bfb5', 0.3, 1, grime=0.6, dust=0.2)
    coat('zinc', '#9b9b94', 0.52, 0.85, wear=0.2, rust=1, grime=0.6)
    coat('iron', '#403b36', 0.6, 0.6, wear=0.5, rust=1, grime=0.6)
    coat('brass', '#c79a4b', 0.26, 1, grime=0.6, dust=0.15)
    coat('copper', '#b5683c', 0.34, 1, grime=0.8, dust=0.15)
    coat('rusty', '#6d4027', 0.86, 0.1, grime=0.6)
    # the house: the low sun stands square on its west wall, and anything lighter than this burns out there
    coat('wall', '#ab9c78', 0.46, wear=0.7, rust=0.8)
    coat('roofing', '#587f76', 0.55, 0.15, wear=0.55, rust=1, dust=0.6)
    coat('tar', '#2b2724', 0.92, dust=0.6)
    coat('soffit', '#d8cba9', 0.6, grime=0.7, dust=0)
    coat('groove', '#5b5240', 0.8, grime=0, dust=0)
    coat('concrete', '#8f8578', 0.92, grime=0.8, dust=0.5)
    coat('darkconcrete', '#6e655a', 0.94, grime=0.8, dust=0.4)
    coat('terrazzo', '#b3a58d', 0.42, grime=0.7, dust=0.45)
    coat('terrared', '#8e2f24', 0.4, grime=0.7, dust=0.45)
    coat('terragreen', '#2f6a60', 0.4, grime=0.7, dust=0.45)
    coat('terracream', '#ddd0b2', 0.4, grime=0.7, dust=0.45)
    coat('rubber', '#1c1a19', 0.82, dust=0.45)
    coat('glassdark', '#0f1a1c', 0.08, 0, grime=0.2, dust=0.1)
    # stone, in the four shades a mason mixes
    coat('stone1', '#8f6a4b', 0.9)
    coat('stone2', '#a5805c', 0.9)
    coat('stone3', '#6f5746', 0.9)
    coat('stone4', '#b0957a', 0.9)
    coat('mortar', '#5a4c40', 0.96)
    # wood: grey, brown and dark, as the sun has left it
    coat('wood1', '#a88560', 0.85, grime=0.8)
    coat('wood2', '#8a6a49', 0.88, grime=0.8)
    coat('wood3', '#5f4632', 0.9, grime=0.8)
    coat('kraft', '#c39a66', 0.85, grime=0.5, dust=0.1)
    coat('tomato', '#c8321f', 0.28, grime=0.5, dust=0)
    coat('leaf', '#4c6b2c', 0.7, grime=0.3, dust=0)
    coat('brassy', '#b9853a', 0.36, wear=0.7, rust=0.8)
    coat('roadgreen', '#2f5f3a', 0.45, wear=0.7, rust=0.8)
    # the car: the site gives its paint another colour when it has been earned
    coat('carpaint', '#a81d18', 0.2, 0.0, wear=0.15, rust=0.2, grime=0.5, dust=0.12)
    coat('carcream', '#c2b393', 0.36, wear=0.1, grime=0.5, dust=0.25)
    coat('carhide', '#7c1c17', 0.55, grime=0.6, dust=0.15)
    coat('whitewall', '#e6dfd0', 0.7, grime=0.6, dust=0.2)
    # what shines: the site gives each its own light
    coat('neonmint', '#58ffd9', 0.3, glow=6)
    coat('neonred', '#ff2f1a', 0.3, glow=6)
    coat('neongold', '#ffb84a', 0.3, glow=6)
    coat('opal', '#fff0d2', 0.45, glow=2.2)
    coat('globe', '#fff0d2', 0.45, glow=11)
    coat('lampglass', '#ffd9a6', 0.3, glow=12)
    coat('solar', '#141c33', 0.16, 0.2, dust=0.35)
    # inside of a reflector: what it throws back is counted as light of its own
    coat('reflector', '#efe4cc', 0.35, grime=0.3, dust=0)
    return M
