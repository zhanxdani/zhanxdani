"""
Paints the pictures that need no 3D: the pressed-tin ceiling, as a height, a normal map and a tint of its
hollows; the laminate on the counter; the faces of the oven's gauges, the TV's dial and the labels in the
kitchen. Run with any Python that has numpy and Pillow:

    python maps.py
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'hall')
WORK = os.path.join(HERE, '.work')      # what only the other scripts need
FONT = os.path.join(HERE, '..', '..', 'public', 'fonts')
N = 512


def smooth(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def bump(x, at, w):
    """A rounded bead at `at`, `w` to each side."""
    return np.sqrt(np.clip(1 - ((x - at) / w) ** 2, 0, 1))


def tin():
    """One plate: a beaded border, a coved square, a rosette in it, a quarter flower at each corner."""
    v, u = np.mgrid[0:N, 0:N] / N + 0.5 / N
    x, y = np.abs(u - 0.5) * 2, np.abs(v - 0.5) * 2           # 0 in the middle, 1 at the seam
    sq = np.maximum(x, y)
    r = np.hypot(x, y)
    a = np.arctan2(v - 0.5, u - 0.5)
    h = np.zeros((N, N))
    h += 0.45 * smooth(0.80, 0.66, sq)                         # the field stands up out of the border
    h += 0.16 * bump(sq, 0.90, 0.045) + 0.13 * bump(sq, 0.60, 0.03)
    h -= 0.35 * bump(sq, 1.0, 0.018)                            # the seam between two plates
    petals = 0.5 + 0.5 * np.cos(a * 8)
    h += 0.34 * smooth(0.47, 0.40, r) * (0.35 + 0.65 * petals ** 0.6) * smooth(0.06, 0.2, r)
    h += 0.42 * np.sqrt(np.clip(1 - (r / 0.13) ** 2, 0, 1)) + 0.12 * bump(r, 0.50, 0.025)
    cx, cy = 1 - x, 1 - y
    rc = np.hypot(cx, cy)
    ac = np.arctan2(cy, cx)
    h += 0.30 * smooth(0.19, 0.13, rc) * (0.5 + 0.5 * np.cos(ac * 8) ** 2) * smooth(0.02, 0.06, rc)
    # beads run along the border
    along = np.minimum(x, y)
    h += 0.10 * bump(sq, 0.745, 0.03) * np.abs(np.sin(along * np.pi * 14)) ** 0.7
    return h


def blur(a, r):
    k = np.exp(-0.5 * (np.arange(-3 * r, 3 * r + 1) / r) ** 2)
    k /= k.sum()
    for ax in (0, 1):
        a = sum(np.roll(a, i - 3 * r, ax) * w for i, w in enumerate(k))
    return a


def font(name, size):
    return ImageFont.truetype(os.path.join(FONT, f'{name}.ttf'), size)


def laminate():
    """Counter tops of 1955: little boomerangs, printed in two inks over cream, half a metre to the tile."""
    k = 4
    S = N * k
    img = Image.new('RGB', (S, S), '#eadfc4')
    rnd = np.random.default_rng(11)
    # where one may go: apart from all the others, across the seams too
    spots = []
    while len(spots) < 62:
        for _ in range(4000):
            p = rnd.random(2)
            d = min((np.hypot(*((p - q[0] + 0.5) % 1 - 0.5)) for q in spots), default=1)
            if d > 0.108:
                break
        else:
            break
        spots.append((p, rnd.random() * 2 * np.pi, rnd.integers(0, 5), 0.75 + rnd.random() * 0.45))
    inks = ('#9fbfae', '#c9764f', '#9fbfae', '#8d8a86', '#d8ad55')

    def boomerang(size, fat):
        """Two arms from a rounded elbow: drawn as a fat bent line that thins out to its ends."""
        t = np.linspace(-1, 1, 41)
        x, y = t * size, size * 0.62 * (np.sqrt(t * t + 0.05) - 0.45)
        w = fat * (1 - 0.72 * np.abs(t) ** 1.6)
        nx, ny = -np.gradient(y), np.gradient(x)
        n = np.hypot(nx, ny)
        return np.concatenate([np.stack([x + nx / n * w, y + ny / n * w], 1), np.stack([x - nx / n * w, y - ny / n * w], 1)[::-1]])
    d = ImageDraw.Draw(img, 'RGBA')
    for (p, a, ink, z) in spots:
        shape = boomerang(0.042 * z, 0.0125 * z)
        c, s_ = np.cos(a), np.sin(a)
        rot = shape @ np.array([[c, s_], [-s_, c]])
        for ox in (-1, 0, 1):
            for oy in (-1, 0, 1):
                q = (rot + p + (ox, oy)) * S
                if q.max() < 0 or q.min() > S:
                    continue
                d.polygon([tuple(v) for v in q], fill=inks[ink] + ('a8' if ink != 1 else '90'))
                line = (rot + p + (ox + 0.0055, oy - 0.0045)) * S
                d.line([tuple(v) for v in np.concatenate([line, line[:1]])], fill='#5a4a3ab0', width=round(0.0013 * S))
    a = np.asarray(img.resize((N, N), Image.LANCZOS)).astype(np.float32)
    # a print is never quite even
    grain = blur(rnd.normal(0, 1, (N, N)), 1) * 5 + blur(rnd.normal(0, 1, (N, N)), 24) * 60
    return Image.fromarray(np.clip(a + grain[..., None], 0, 255).astype(np.uint8))


def dial(label, zones, size=384):
    """A gauge's face. `zones` are (from, to, colour) along its scale, 0..1."""
    k = 3
    S = size * k
    img = Image.new('RGB', (S, S), '#efe4c8')
    d = ImageDraw.Draw(img)
    c = S / 2
    deg = lambda t: -90 - 126 + 252 * t           # the scale runs from lower left to lower right
    for a, b, ink in zones:
        r = S * 0.43
        d.arc([c - r, c - r, c + r, c + r], deg(a), deg(b), fill=ink, width=round(S * 0.062))
    for i in range(21):
        a = np.radians(deg(i / 20))
        long = i % 5 == 0
        r0, r1 = S * (0.325 if long else 0.35), S * 0.375
        d.line([c + np.cos(a) * r0, c + np.sin(a) * r0, c + np.cos(a) * r1, c + np.sin(a) * r1], fill='#2a1a0c', width=round(S * (0.016 if long else 0.008)))
        if long:
            d.text((c + np.cos(a) * S * 0.272, c + np.sin(a) * S * 0.272), str(i // 5 * 25), fill='#2a1a0c', font=font('IBMPlexMono-SemiBold', round(S * 0.062)), anchor='mm')
    d.text((c, c + S * 0.27), label, fill='#a2281d', font=font('Righteous', round(S * 0.125)), anchor='mm')
    return img.resize((size, size), Image.LANCZOS)


def tin_label(title, line, ground, band, ink):
    """Round a tin: a tomato with electrons, and the words beside it, twice over."""
    k = 2
    W, H = 768 * k, 288 * k
    img = Image.new('RGB', (W, H), ground)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, H * 0.07], fill=band)
    d.rectangle([0, H * 0.93, W, H], fill=band)
    for x0 in (0.25, 0.75):
        x, y, r = W * x0, H * 0.36, H * 0.17
        for a in (0.3, 1.35, 2.4):
            t = np.linspace(0, 2 * np.pi, 90)
            u, v = np.cos(t) * r * 1.75, np.sin(t) * r * 0.55
            q = np.stack([x + u * np.cos(a) - v * np.sin(a), y + u * np.sin(a) + v * np.cos(a)], 1)
            d.line([tuple(p) for p in q], fill=ink, width=round(H * 0.012))
        d.ellipse([x - r, y - r * 0.92, x + r, y + r * 0.92], fill='#c8321f')
        d.polygon([(x + np.sin(i * np.pi / 5) * r * (0.62 if i % 2 == 0 else 0.2), y - r * 0.72 - np.cos(i * np.pi / 5) * r * (0.3 if i % 2 == 0 else 0.1)) for i in range(10)], fill='#3f7a3d')
        d.text((x, H * 0.68), title, fill=ink, font=font('Righteous', round(H * 0.135)), anchor='mm')
        d.text((x, H * 0.82), line, fill=ink, font=font('IBMPlexMono-SemiBold', round(H * 0.07)), anchor='mm')
    return img.resize((W // k, H // k), Image.LANCZOS)


def hazard():
    """Yellow and black, slanting, once round the foot of the oven: 7.1 m by 0.11."""
    W, H, k = 2304, 36, 3
    img = Image.new('RGB', (W * k, H * k), '#e9b21c')
    d = ImageDraw.Draw(img)
    step = W * k / 44
    for i in range(-1, 45):
        x = i * step
        d.polygon([(x, H * k), (x + step / 2, H * k), (x + step / 2 + H * k, 0), (x + H * k, 0)], fill='#1d1a17')
    return img.resize((W, H), Image.LANCZOS)


def channels(size=256):
    """The TV's channel dial: numbers round the edge."""
    k = 3
    S = size * k
    img = Image.new('RGB', (S, S), '#2a1b14')
    d = ImageDraw.Draw(img)
    for i, n in enumerate(range(2, 14)):
        a = i / 12 * 2 * np.pi
        d.text((S / 2 + np.sin(a) * S * 0.405, S / 2 - np.cos(a) * S * 0.405), str(n), fill='#efe0bd', font=font('Righteous', round(S * 0.105)), anchor='mm')
    return img.resize((size, size), Image.LANCZOS)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(WORK, exist_ok=True)
    laminate().save(os.path.join(OUT, 'laminate.webp'), quality=84, method=6)
    green, amber, red = '#4f9a63', '#dba63a', '#c23a2f'
    dial('CORE', [(0, 0.6, green), (0.6, 0.8, amber), (0.8, 1, red)]).save(os.path.join(WORK, 'dial-core.png'))
    dial('TEMP', [(0, 0.35, amber), (0.35, 0.78, green), (0.78, 1, red)]).save(os.path.join(WORK, 'dial-temp.png'))
    dial('CRUST', [(0, 0.3, '#e9d9ae'), (0.3, 0.7, amber), (0.7, 1, '#4a2a18')]).save(os.path.join(WORK, 'dial-crust.png'))
    dial('DOUGH', [(0, 0.35, '#e9d9ae'), (0.35, 0.8, green), (0.8, 1, red)], 256).save(os.path.join(WORK, 'dial-dough.png'))
    tin_label('ATOMIC', 'TOMATOES', '#f0e3c2', '#c23a2f', '#3a2418').save(os.path.join(WORK, 'tin-tomatoes.png'))
    tin_label('OLIO', 'EXTRA VERGINE', '#d8c26a', '#3f6b45', '#2d3a1c').save(os.path.join(WORK, 'tin-olio.png'))
    hazard().save(os.path.join(WORK, 'hazard.png'))
    channels().save(os.path.join(WORK, 'channels.png'))
    h = blur(tin(), 1)
    g = (h - h.min()) / (h.max() - h.min())
    Image.fromarray((g * 65535).astype(np.uint16)).save(os.path.join(WORK, 'tin-height.png'))
    k = 5.5 * N / 512
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    n = np.dstack([-dx, dy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    # blue carries how deep in a hollow the point is: the shader works z out of x and y
    deep = np.clip(1 - 1.9 * np.clip(blur(h, 9) - h, 0, None), 0.35, 1)
    px = np.dstack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, deep])
    Image.fromarray((px * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, 'tin.webp'), quality=88, method=6)
    print({f: os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)})
