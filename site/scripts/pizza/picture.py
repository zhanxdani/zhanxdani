"""
The picture of a pizza as it lies in its box on the table and stands in the menu's panel: the model of the stand, looked at
from above in a low sun and gone over with a brush, so that it hangs beside the painted ones.

    PYTHON -W ignore bake.py look 1024 <name>…    first: a look at each, .work/look-<name>.png
    PYTHON -I picture.py <name>…                  writes public/art/pizza-<name>.webp

Needs what bake.py has written of the pizza as well (.work/<name>.npz): that says where the pizza ends and the dark begins.
"""
import os
import sys
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
from brush import LUM, clouds, ramp, soft, step, strokes  # noqa: E402

WORK, ART = os.path.join(HERE, '.work'), os.path.join(HERE, '..', '..', 'public', 'art')
SIZE, GROUND, REACH = 512, np.array([31, 13, 6]) / 255, 1.04   # REACH as in bake.py: how far the look goes out, in pizzas


# from dark to light, as they stand on a painter's palette
CRUST = [(0.36, 0.13, 0.04), (0.71, 0.31, 0.07), (0.88, 0.47, 0.13), (0.96, 0.66, 0.28), (1.0, 0.84, 0.5)]
SAUCE = [(0.33, 0.035, 0.02), (0.66, 0.09, 0.035), (0.84, 0.19, 0.07), (0.95, 0.42, 0.15)]


def paint(name):
    look = Image.open(os.path.join(WORK, f'look-{name}.png')).convert('RGB')
    n = look.width
    k = n / 1024
    rgb = np.asarray(look, np.float64) / 255
    with np.load(os.path.join(WORK, f'{name}.npz')) as z:
        a = z['color'][..., 3].astype(np.float32)
    a = np.asarray(Image.fromarray(a).resize((n, n), Image.BOX), np.float64)[..., None]
    rng = np.random.default_rng(11)

    def noise(r):
        return clouds(rng, (n, n), r * k)

    y, x = (np.mgrid[0:n, 0:n] - (n - 1) / 2) / (n / 2) * REACH
    far = np.hypot(x, y)
    # the edge of the pizza is not a circle: how far each dot is from the dark, in pizzas
    into = soft(a[..., 0], 26 * k)
    rim = (1 - step(0.2, 0.27, 1 - far))[..., None]
    wheat = float((rgb[(rim[..., 0] > 0.9) & (a[..., 0] > 0.9)] @ LUM).mean()) > 0.35

    rgb = 0.7 * strokes(rgb, max(2, round(3 * k))) + 0.3 * rgb
    # stronger in what light and shade there is: the hollows between the toppings go deep
    lum = rgb @ LUM
    rgb = rgb * np.clip(1 + 1.5 * (lum - soft(lum, 9 * k)), 0.45, 1.35)[..., None]
    # full, warm colours, whites like cream
    grey = (rgb @ LUM)[..., None]
    rgb = np.clip(grey + (rgb - grey) * 1.1, 0, 1) * [1.03, 0.92, 0.76]
    # uneven as a brush leaves it, coarse and fine; what is white stays clean
    fine, coarse = noise(2.6), noise(7)
    rgb = rgb * (1 + (0.09 * coarse + 0.07 * fine) * (1 - 0.8 * step(0.45, 0.8, rgb @ LUM)))[..., None]
    # sauce: from dark red to orange, in small dabs, with drops of oil
    lum, red = rgb @ LUM, step(0.2, 0.36, rgb[..., 0] - rgb[..., 1])[..., None] * (1 - rim)
    t = np.clip((lum - 0.1) / 0.34 + 0.22 * fine + 0.12 * coarse, 0, 1)
    rgb = rgb + 0.6 * red * (ramp(t, SAUCE) - rgb)
    drops = step(0.8, 1.2, noise(3.4) + 0.4 * noise(17))[..., None] * red
    rgb = rgb + 0.55 * drops * (np.array([0.95, 0.52, 0.16]) - rgb)
    if wheat:
        # crust: light where it bulges, orange beside that, and scorched in round spots with a brown edge
        on = rim[..., 0] > 0.9
        low, high = np.percentile((rgb @ LUM)[on & (a[..., 0] > 0.9)], [6, 95])
        t = np.clip((rgb @ LUM - low) / (high - low) * 0.72 + 0.06 + 0.15 * noise(13) + 0.13 * coarse + 0.1 * fine, 0, 1)
        rgb = rgb + 0.85 * rim * (ramp(t, CRUST) - rgb)
        rough, halo, burnt = 0.32 * noise(6) + 0.12 * fine, 0, 0
        for i in range(34):
            turn, out, r = (i + rng.uniform(-0.4, 0.4)) / 34 * 2 * np.pi, rng.uniform(0.82, 1.0), rng.uniform(0.014, 0.036)
            d = np.hypot((x - np.cos(turn) * out) / r, (y - np.sin(turn) * out) / r * rng.uniform(0.75, 1.3)) + rough
            halo, burnt = np.maximum(halo, step(2.3, 0.9, d)), np.maximum(burnt, step(1.15, 0.7, d))
        rgb = rgb * (1 - 0.75 * halo[..., None] * rim * (1 - np.array([0.62, 0.33, 0.2])))
        rgb = rgb + 0.88 * burnt[..., None] * rim * (np.array([0.15, 0.075, 0.055]) - rgb)
    else:
        # a black crust carries a dust of flour
        dust = step(0.7, 1.5, fine + 0.6 * noise(24))[..., None] * rim
        rgb = rgb + 0.35 * dust * (np.array([0.72, 0.62, 0.52]) - rgb)
    # it turns away from the light at its edge
    rgb = rgb * (0.55 + 0.45 * step(0.5, 0.86, into))[..., None]

    out = np.clip(GROUND * (1 - a) + np.clip(rgb, 0, 1) * a, 0, 1)
    edge = round(n / 2 * (1 - 1.004 / REACH))
    img = Image.fromarray((out * 255 + 0.5).astype(np.uint8)).crop((edge, edge, n - edge, n - edge)).resize((SIZE, SIZE), Image.LANCZOS)
    img.filter(ImageFilter.UnsharpMask(1.2, 90, 2)).save(os.path.join(ART, f'pizza-{name}.webp'), quality=88, method=6)
    print('painted', name, 'wheat' if wheat else 'black', os.path.getsize(os.path.join(ART, f'pizza-{name}.webp')) // 1024, 'KB')


if __name__ == '__main__':
    for one in sys.argv[1:]:
        paint(one)
