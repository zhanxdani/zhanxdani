"""
The Russian letters of the house. Four of the five typefaces the site is set in know no Cyrillic, and a stranger beside them
looks like one, so the letters are made here to go with each:

    deco      for Righteous: drawn from the same bars and quarter circles, and as heavy
    terminal  for VT323: dot by dot, on the grid of the old terminal, every line a little rounded as the beam drew it
    neon      for Monoton: only what the word on the menu card needs, out of the tubes that are there
    hand      for Kalam: the letters of Pangolin, brought to the same height and slant

    PYTHON -W ignore cyrillic.py            writes public/fonts/{deco,terminal,neon,hand}-cyrillic.woff2
    PYTHON -W ignore cyrillic.py PANGOLIN   the same, with the Cyrillic part of Pangolin from this file (@fontsource/pangolin)

They stand in src/index.css under the names of the typefaces they belong to, for the Russian letters only: whoever reads
the site in English never fetches them. All of them are under the SIL Open Font License, like what they are made from
(public/fonts/OFL.txt); a name reserved by an author is not used.
"""
import os
import sys
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.misc.transform import Transform
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
import pathops

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, '..', '..', 'public', 'fonts')
SMALL, LARGE = 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя', 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'
#: how much of the way to the corner the handles of a quarter circle go
KAPPA = 0.5523


# ---------- shapes

def path(*steps):
    """An outline: a point is where a straight line goes, a pair of them a quarter circle round that corner to that point."""
    p = pathops.Path()
    pen = p.getPen()
    pen.moveTo(steps[0])
    at = steps[0]
    for s in steps[1:]:
        if isinstance(s[0], tuple):
            corner, end = s
            pen.curveTo(*[tuple(a + (c - a) * KAPPA for a, c in zip(e, corner)) for e in (at, end)], end)
            at = end
        else:
            pen.lineTo(s)
            at = s
    pen.closePath()
    return p


def bar(x0, y0, x1, y1):
    return path((x0, y0), (x0, y1), (x1, y1), (x1, y0))


def oval(x, y, rx, ry):
    return path((x - rx, y), ((x - rx, y + ry), (x, y + ry)), ((x + rx, y + ry), (x + rx, y)), ((x + rx, y - ry), (x, y - ry)), ((x - rx, y - ry), (x - rx, y)))


def join(*parts):
    """One outline round all of them, whichever way round each was drawn."""
    out = parts[0]
    for p in parts[1:]:
        out = pathops.op(out, p, pathops.PathOp.UNION, fix_winding=True)
    return pathops.simplify(out, fix_winding=True)


def less(a, *b):
    """The first without the others."""
    for p in b:
        a = pathops.op(a, p, pathops.PathOp.DIFFERENCE, fix_winding=True)
    return a


def ring(x, y, rx, ry, wide, high):
    return less(oval(x, y, rx, ry), oval(x, y, rx - wide, ry - high))


class Source:
    """The typeface that the letters go with, for what can be taken over from it."""

    def __init__(self, file):
        self.font = TTFont(os.path.join(FONTS, file) if os.sep not in file else file)
        self.glyphs, self.names = self.font.getGlyphSet(), self.font.getBestCmap()

    def wide(self, char):
        return self.glyphs[self.names[ord(char)]].width

    def take(self, char, a=1, b=0, c=0, d=1, x=0, y=0):
        rec = DecomposingRecordingPen(self.glyphs)
        self.glyphs[self.names[ord(char)]].draw(rec)
        p = pathops.Path()
        rec.replay(TransformPen(p.getPen(), Transform(a, b, c, d, x, y)))
        return join(p)


# ---------- to go with Righteous

def deco():
    f = Source('Righteous.ttf')
    out = {}

    def same(cyrillic, latin):
        for a, b in zip(cyrillic, latin):
            out[a] = (f.take(b), f.wide(b))

    same('АВЕЁКНОРСТХ', 'ABEËKHOPCTX')
    same('аеёорсух', 'aeëopcyx')

    # ----- capitals: 1434 high, every stroke 287
    S, H = 287, 1434
    out['Б'] = less(
        path((133, 0), (133, H), (1150, H), (1150, H - S), (420, H - S), (420, 860), (830, 860), ((1270, 860), (1270, 430)), ((1270, 0), (830, 0))),
        path((420, S), (420, 573), (830, 573), ((983, 573), (983, 430)), ((983, S), (830, S)))), 1330
    out['Г'] = path((133, 0), (133, H), (1080, H), (1080, H - S), (420, H - S), (420, 0)), 1105
    out['Л'] = path((110, 0), (110, 800), ((110, H), (744, H)), (1257, H), (1257, 0), (970, 0), (970, H - S), (744, H - S), ((397, H - S), (397, 800)), (397, 0)), 1390
    body = less(
        path((205, 60), (205, 820), ((205, H), (819, H)), (1270, H), (1270, 60)),
        path((492, 262), (492, 820), ((492, H - S), (819, H - S)), (983, H - S), (983, 262)))
    out['Д'] = join(body, path((45, 262), (1430, 262), (1430, -270), (1160, -270), (1160, 0), (315, 0), (315, -270), (45, -270))), 1475
    mid, k = 893, 0.86
    arms = [(420, 717), (954, H), (1280, H), (827, 829), (1280, 0), (954, 0), (639, 580), (420, 287)]
    right = [(mid + 143 + (x - 420) * k, y) for x, y in arms]
    out['Ж'] = join(bar(mid - 143, 0, mid + 143, H), path(*right), path(*[(2 * mid - x, y) for x, y in reversed(right)])), 2 * mid
    out['З'] = f.take('3'), f.wide('3')
    out['И'] = path((133, H), (420, H), (420, 489), (973, H), (1280, H), (1280, 0), (993, 0), (993, 944), (440, 0), (133, 0)), 1413
    short = lambda x, y, k=1.12: f.take('˘', k, 0, 0, k, x - 225 * k, y - 1102 * k)
    out['Й'] = join(out['И'][0], short(706, 1545)), 1413
    out['М'] = join(bar(123, 0, 410, H), bar(1269, 0, 1556, H), path((123, H), (445, H), (840, 671), (1234, H), (1556, H), (970, 290), (709, 290))), 1679
    out['П'] = path((133, 0), (133, H), (1270, H), (1270, 0), (983, 0), (983, H - S), (420, H - S), (420, 0)), 1403
    bowl = path((61, H), (348, H), (348, 1004), ((348, 717), (635, 717)), ((922, 717), (922, 1004)), (1000, 1004), (1000, 540), ((900, 430), (635, 430)), ((61, 430), (61, 1004)))
    out['У'] = join(bowl, path((922, H), (1208, H), (1208, 573), ((1208, 0), (635, 0)), (205, 0), (205, S), (635, S), ((922, S), (922, 573)))), 1270
    out['Ф'] = join(ring(765, 717, 710, 560, S, 262), bar(765 - 143, -30, 765 + 143, H + 30)), 1530
    out['Ц'] = path((133, H), (420, H), (420, S), (943, S), (943, H), (1230, H), (1230, S), (1400, S), (1400, -270), (1120, -270), (1120, 0), (133, 0)), 1440
    out['Ч'] = path((110, H), (397, H), (397, 990), ((397, 817), (570, 817)), (950, 817), (950, H), (1237, H), (1237, 0), (950, 0), (950, 530), (570, 530), ((110, 530), (110, 990))), 1370
    comb = [(133, 0), (133, H), (420, H), (420, S), (717, S), (717, H), (1004, H), (1004, S), (1301, S), (1301, H), (1588, H)]
    out['Ш'] = path(*comb, (1588, 0)), 1721
    out['Щ'] = path(*comb, (1588, S), (1755, S), (1755, -270), (1475, -270), (1475, 0)), 1795

    def soft(x, end, edge):
        """The belly of the two signs: it begins at the stem and goes as far as `end`; `edge` is what lies on its left."""
        flat = end - 430
        return less(path(*edge, (x + S, H), (x + S, 860), (flat, 860), ((end, 860), (end, 430)), ((end, 0), (flat, 0)), (x, 0)),
                    path((x + S, S), (x + S, 573), (flat, 573), ((end - S, 573), (end - S, 430)), ((end - S, S), (flat, S))))
    out['Ъ'] = soft(330, 1390, [(330, H - S), (20, H - S), (20, H)]), 1445
    out['Ы'] = join(soft(133, 1105, [(133, H)]), bar(1260, 0, 1547, H)), 1680
    out['Ь'] = soft(133, 1250, [(133, H)]), 1305
    out['Э'] = join(f.take('C', -1, 0, 0, 1, 1311), bar(480, 573, 1080, 860)), 1311
    out['Ю'] = join(bar(133, 0, 420, H), bar(400, 573, 740, 860), ring(1230, 711, 660, 742, S, 285)), 1945
    out['Я'] = f.take('R', -1, 0, 0, 1, 1335), 1335

    # ----- small letters: 1071 high; where three strokes lie over each other they are thinner
    s, h, t = 273, 1071, 215
    flag = path((47, 526), (47, 1000), ((47, 1497), (544, 1497)), (1010, 1497), (1010, 1237), (544, 1237), ((320, 1237), (320, 1013)), (320, 526))
    out['б'] = join(ring(594, 526, 547, 546, s, s), flag), 1186
    out['в'] = less(
        join(path((104, 420), (104, h), (610, h), ((930, h), (930, 748)), ((930, 420), (610, 420))),
             path((104, 0), (104, 640), (650, 640), ((975, 640), (975, 320)), ((975, 0), (650, 0)))),
        path((377, 640), (377, h - t), (610, h - t), ((715, h - t), (715, 748)), ((715, 640), (610, 640))),
        path((377, t), (377, 425), (650, 425), ((755, 425), (755, 320)), ((755, t), (650, t)))), 1030
    out['г'] = path((104, 0), (104, h), (800, h), (800, h - 262), (377, h - 262), (377, 0)), 820
    body = less(
        path((160, 60), (160, 600), ((160, h), (631, h)), (985, h), (985, 60)),
        path((433, 222), (433, 600), ((433, h - 255), (631, h - 255)), (712, h - 255), (712, 222)))
    out['д'] = join(body, path((30, 222), (1115, 222), (1115, -235), (865, -235), (865, 0), (280, 0), (280, -235), (30, -235))), 1145
    mid, k = 752, 0.84
    arms = [(379, 553), (786, h), (1100, h), (745, 623), (1100, 0), (786, 0), (569, 389), (379, 137)]
    right = [(mid + 136 + (x - 379) * k, y) for x, y in arms]
    out['ж'] = join(bar(mid - 136, 0, mid + 136, h), path(*right), path(*[(2 * mid - x, y) for x, y in reversed(right)])), 2 * mid
    out['з'] = join(
        path((70, h), (530, h), ((860, h), (860, 748)), ((860, 425), (530, 425)), (235, 425), (235, 640), (530, 640), ((645, 640), (645, 748)), ((645, h - t), (530, h - t)), (70, h - t)),
        path((70, 0), (570, 0), ((900, 0), (900, 320)), ((900, 640), (570, 640)), (235, 640), (235, 425), (570, 425), ((680, 425), (680, 320)), ((680, t), (570, t)), (70, t))), 955
    out['и'] = path((104, h), (372, h), (372, 420), (755, h), (1040, h), (1040, 0), (772, 0), (772, 651), (389, 0), (104, 0)), 1144
    out['й'] = join(out['и'][0], short(572, 1170, 1.05)), 1144
    out['к'] = path((104, 0), (104, h), (379, h), (379, 553), (786, h), (1100, h), (745, 623), (1100, 0), (786, 0), (569, 389), (379, 137), (379, 0)), 1104
    out['л'] = path((80, 0), (80, 580), ((80, h), (571, h)), (1010, h), (1010, 0), (737, 0), (737, h - 262), (571, h - 262), ((353, h - 262), (353, 580)), (353, 0)), 1114
    out['м'] = join(bar(104, 0, 365, h), bar(1045, 0, 1306, h), path((104, h), (398, h), (705, 500), (1012, h), (1306, h), (828, 205), (582, 205))), 1410
    out['н'] = path((104, 0), (104, h), (377, h), (377, 665), (765, 665), (765, h), (1038, h), (1038, 0), (765, 0), (765, 403), (377, 403), (377, 0)), 1142
    out['п'] = path((104, 0), (104, h), (1030, h), (1030, 0), (757, 0), (757, h - 262), (377, h - 262), (377, 0)), 1134
    out['т'] = path((20, h), (920, h), (920, h - 262), (607, h - 262), (607, 0), (334, 0), (334, h - 262), (20, h - 262)), 940
    out['ф'] = join(ring(690, 546, 645, 566, s, 250), bar(690 - 136, -408, 690 + 136, 1497)), 1380
    out['ц'] = path((104, h), (377, h), (377, 262), (735, 262), (735, h), (1008, h), (1008, 262), (1145, 262), (1145, -235), (890, -235), (890, 0), (104, 0)), 1180
    out['ч'] = path((85, h), (358, h), (358, 750), ((358, 625), (483, 625)), (750, 625), (750, h), (1023, h), (1023, 0), (750, 0), (750, 363), (483, 363), ((85, 363), (85, 750))), 1127
    comb = [(104, 0), (104, h), (372, h), (372, 258), (596, 258), (596, h), (864, h), (864, 258), (1088, 258), (1088, h), (1356, h)]
    out['ш'] = path(*comb, (1356, 0)), 1460
    out['щ'] = path(*comb, (1356, 258), (1490, 258), (1490, -235), (1235, -235), (1235, 0)), 1525

    def belly(x, end, edge):
        flat = end - 325
        return less(path(*edge, (x + s, h), (x + s, 645), (flat, 645), ((end, 645), (end, 322)), ((end, 0), (flat, 0)), (x, 0)),
                    path((x + s, t), (x + s, 430), (flat, 430), ((end - 235, 430), (end - 235, 322)), ((end - 235, t), (flat, t))))
    out['ъ'] = belly(230, 1050, [(230, h - 262), (15, h - 262), (15, h)]), 1095
    out['ы'] = join(belly(104, 890, [(104, h)]), bar(1010, 0, 1283, h)), 1387
    out['ь'] = belly(104, 970, [(104, h)]), 1015
    out['э'] = join(f.take('c', -1, 0, 0, 1, 1069), bar(420, 435, 820, 655)), 1069
    out['ю'] = join(bar(104, 0, 377, h), bar(360, 415, 600, 665), ring(1005, 546, 500, 566, 262, 262)), 1550
    out['я'] = join(
        less(path((985, 0), (985, h), (440, h), ((85, h), (85, 730)), ((85, 390), (440, 390)), (712, 390), (712, 0)),
             path((712, h - t), (440, h - t), ((315, h - t), (315, 730)), ((315, 605), (440, 605)), (712, 605))),
        path((40, 0), (358, 0), (640, 450), (322, 450))), 1089
    out['№'] = join(f.take('N'), ring(1770, 1010, 330, 330, 190, 190), bar(1470, 300, 2070, 500)), 2150

    # letters that leave a hole between them are set closer; the others stand as far apart as in the typeface itself
    low, all_small = 'адлеёосяэ', SMALL.replace('б', '')
    pairs = [('Г', all_small, -90), ('Т', all_small, -60), ('У', low + 'з', -45), ('Р', low, -25), ('ГТУР', 'Д', -60), ('ГР', 'АЛ', -40),
             ('ЬЪ', 'ТЧЪ', -70), ('ьъ', 'тчъ', -40), ('гту', 'д', -25), ('г', 'лаоес', -15)]
    write('deco', f, out, 'Zhantonio Deco', 'Drawn to go with Righteous, copyright (c) 2011 by Brian J. Bonislawsky DBA Astigmatic (AOETI)', pairs)


# ---------- to go with VT323

TERMINAL = {
    'Б': '..################.. ..####.............. ..####.............. ..##############.... ..####........####.. ..####........####.. ..##############....',
    'Г': '..################.. ..####.............. ..####.............. ..####.............. ..####.............. ..####.............. ..####..............',
    'Д': '......##########.... ......####..####.... ......####..####.... .....####...####.... ....####....####.... ....####....####.... ..################.. ..####........####..',
    'Ж': '..####..####..####.. ..####..####..####.. ....############.... ......########...... ....############.... ..####..####..####.. ..####..####..####..',
    'З': '....############.... ..####........####.. ..............####.. ......########...... ..............####.. ..####........####.. ....############....',
    'И': '..####........####.. ..####......######.. ..####....########.. ..####..####..####.. ..########....####.. ..######......####.. ..####........####..',
    'Л': '......############.. ......####....####.. ......####....####.. ......####....####.. ......####....####.. ....#####.....####.. ..#####.......####..',
    'П': '..################.. ..####........####.. ..####........####.. ..####........####.. ..####........####.. ..####........####.. ..####........####..',
    'У': '..####........####.. ..####........####.. ..####........####.. ....##############.. ..............####.. ..####........####.. ....############....',
    'Ф': '........####........ ....############.... ..####..####..####.. ..####..####..####.. ..####..####..####.. ....############.... ........####........',
    'Ц': '..####......####.... ..####......####.... ..####......####.... ..####......####.... ..####......####.... ..####......####.... ..################.. ..............####..',
    'Ч': '..####........####.. ..####........####.. ..####........####.. ....##############.. ..............####.. ..............####.. ..............####..',
    'Ш': '..####..####..####.. ..####..####..####.. ..####..####..####.. ..####..####..####.. ..####..####..####.. ..####..####..####.. ..################..',
    'Щ': '.####..####..####... .####..####..####... .####..####..####... .####..####..####... .####..####..####... .####..####..####... .##################. ................###.',
    'Ъ': '..######............ ....####............ ....####............ ....############.... ....####......####.. ....####......####.. ....############....',
    'Ы': '..####........####.. ..####........####.. ..####........####.. ..########....####.. ..####..####..####.. ..####..####..####.. ..########....####..',
    'Ь': '..####.............. ..####.............. ..####.............. ..##############.... ..####........####.. ..####........####.. ..##############....',
    'Э': '....############.... ..####........####.. ..............####.. ......############.. ..............####.. ..####........####.. ....############....',
    'Ю': '..####....######.... ..####..####..####.. ..####..####..####.. ..##########..####.. ..####..####..####.. ..####..####..####.. ..####....######....',
    'Я': '....##############.. ..####........####.. ..####........####.. ....##############.. ......####....####.. ....####......####.. ..####........####..',
    'б': '....############.... ..####.............. ..##############.... ..####........####.. ..####........####.. ..####........####.. ....############....',
    'в': '..############...... ..####......####.... ..##############.... ..####........####.. ..##############....',
    'г': '..##############.... ..####.............. ..####.............. ..####.............. ..####..............',
    'д': '......##########.... ......####..####.... ......####..####.... ....####....####.... ..################.. ..####........####..',
    'ж': '..####..####..####.. ....############.... ......########...... ....############.... ..####..####..####..',
    'з': '....###########..... ..####......####.... .......#######...... ..####......####.... ....###########.....',
    'и': '..####........####.. ..####.....#######.. ..####..####..####.. ..#######.....####.. ..####........####..',
    'к': '..####......#####... ..####...#####...... ..#########......... ..####...#####...... ..####......#####...',
    'л': '......############.. ......####....####.. ......####....####.. ....#####.....####.. ..#####.......####..',
    'м': '..####........####.. ..######....######.. ..################.. ..####..####..####.. ..####........####..',
    'н': '..####........####.. ..####........####.. ..################.. ..####........####.. ..####........####..',
    'п': '..################.. ..####........####.. ..####........####.. ..####........####.. ..####........####..',
    'т': '..################.. ........####........ ........####........ ........####........ ........####........',
    'ф': '........####........ ........####........ ....############.... ..####..####..####.. ..####..####..####.. ..####..####..####.. ....############.... ........####........ ........####........',
    'ц': '..####......####.... ..####......####.... ..####......####.... ..####......####.... ..################.. ..............####..',
    'ч': '..####........####.. ..####........####.. ....##############.. ..............####.. ..............####..',
    'ш': '..####..####..####.. ..####..####..####.. ..####..####..####.. ..####..####..####.. ..################..',
    'щ': '.####..####..####... .####..####..####... .####..####..####... .####..####..####... .##################. ................###.',
    'ъ': '..######............ ....####............ ....############.... ....####......####.. ....############....',
    'ы': '..####........####.. ..####........####.. ..########....####.. ..####..####..####.. ..########....####..',
    'ь': '..####.............. ..####.............. ..############...... ..####......####.... ..############......',
    'э': '....###########..... ..####......#####... .......##########... ..####......#####... ....###########.....',
    'ю': '..####....######.... ..####..####..####.. ..##########..####.. ..####..####..####.. ..####....######....',
    'я': '....##############.. ..####........####.. ....##############.. .....####.....####.. ..#####.......####..',
}
#: where the first line of a letter lies, if it is not one of 7 lines (a capital) or 5 (a small one) above the foot
TOP = {'б': 7, 'ф': 7}
CELL, LINE = 20, 80


def terminal():
    f = Source('VT323.ttf')

    def beam(rows, top):
        """Line under line: each is as thick as the dots are high, and bulges a little at its ends."""
        lines = []
        for k, row in enumerate(rows):
            y, x = (top - 1 - k) * LINE, 0
            while x < len(row):
                if row[x] == '.':
                    x += 1
                    continue
                end = x
                while end < len(row) and row[end] == '#':
                    end += 1
                a, b = x * CELL, end * CELL
                p = pathops.Path()
                pen = p.getPen()
                pen.moveTo((b, y))
                pen.lineTo((a, y))
                pen.qCurveTo((a - 4, y + 17), (a - 4, y + 40))
                pen.qCurveTo((a - 4, y + 64), (a, y + 80))
                pen.lineTo((b, y + 80))
                pen.qCurveTo((b + 4, y + 64), (b + 4, y + 40))
                pen.qCurveTo((b + 4, y + 17), (b, y))
                pen.closePath()
                lines.append(p)
                x = end
        return join(*lines)

    out = {a: (f.take(b), 400) for a, b in zip('АВЕЁКМНОРСТХ' + 'аеёорсух' + '№', 'ABEËKMHOPCTX' + 'aeëopcyx' + '№')}
    for char, drawn in TERMINAL.items():
        rows = drawn.split()
        assert all(len(r) == 20 for r in rows), char
        out[char] = beam(rows, TOP.get(char, 5 if char.islower() else 7)), 400
    for char, plain, top in (('Й', 'И', 10), ('й', 'и', 8)):
        out[char] = join(out[plain][0], beam(['..####........####..', '......########......'], top)), 400
    write('terminal', f, out, 'Zhantonio Terminal', 'Drawn to go with VT323, copyright 2011, The VT323 Project Authors (peter.hull@oikoi.com)')


# ---------- to go with Monoton

def neon():
    f = Source('Monoton.ttf')
    out = {a: (f.take(b), f.wide(b)) for a, b in zip('МЕНОСРТХАВКменосртхавк', 'MEHOCPTXABKmehocptxabk')}
    # ю: one tube stem, the three short tubes that join the two stems of an h, and the rings of an o
    gap = 330
    link = [bar(590, y, 597 + gap + 40, y + 72) for y in (576, 720, 864)]
    out['ю'] = join(f.take('i'), *[less(b, oval(597 + gap + 792, 720, 780, 780)) for b in link], f.take('o', x=597 + gap - 55)), 597 + gap + 1652
    write('neon', f, {k: out[k] for k in 'Менюн'}, 'Zhantonio Neon', 'Made from Monoton, copyright (c) 2011 by Vernon Adams')


# ---------- to go with Kalam

def hand(file):
    f, like = Source(file), Source('Kalam.woff2')
    k = like.font['OS/2'].sCapHeight / f.font['OS/2'].sCapHeight * 0.97
    slant = 0.11
    out = {c: (f.take(c, k, 0, slant, k), round(f.wide(c) * k)) for c in LARGE + SMALL + '№' if ord(c) in f.names}
    write('hand', like, out, 'Zhantonio Hand', 'Made from Pangolin, copyright 2016 The Pangolin Project Authors (https://github.com/googlefonts/pangolin)')


# ---------- the files

def write(name, like, glyphs, family, copyright, pairs=()):
    """One file with these letters, whose lines are as high as those of the typeface they go with; `pairs` are set closer."""
    em = like.font['head'].unitsPerEm
    names = {c: f'uni{ord(c):04X}' for c in glyphs}
    built, wide = {}, {}
    for c, (shape, width) in glyphs.items():
        pen = TTGlyphPen(None)
        shape.draw(Cu2QuPen(pen, em / 1000, reverse_direction=False))
        built[names[c]] = pen.glyph()
        wide[names[c]] = width
    empty = TTGlyphPen(None).glyph()
    fb = FontBuilder(em, isTTF=True)
    fb.setupGlyphOrder(['.notdef', *names.values()])
    fb.setupCharacterMap({ord(c): n for c, n in names.items()})
    fb.setupGlyf({'.notdef': empty, **built})
    fb.setupHorizontalMetrics({'.notdef': (em // 2, 0), **{n: (round(w), built[n].xMin if built[n].numberOfContours else 0) for n, w in wide.items()}})
    old, os2 = like.font['hhea'], like.font['OS/2']
    fb.setupHorizontalHeader(ascent=old.ascent, descent=old.descent, lineGap=old.lineGap)
    fb.setupNameTable({'familyName': family, 'styleName': 'Regular', 'copyright': copyright, 'licenseDescription': 'This Font Software is licensed under the SIL Open Font License, Version 1.1.', 'licenseInfoURL': 'https://openfontlicense.org'})
    fb.setupOS2(sTypoAscender=os2.sTypoAscender, sTypoDescender=os2.sTypoDescender, sTypoLineGap=os2.sTypoLineGap, usWinAscent=os2.usWinAscent, usWinDescent=os2.usWinDescent, fsSelection=os2.fsSelection, usWeightClass=400)
    fb.setupPost(keepGlyphNames=False)
    if pairs:
        # each pair of letters stands in one rule only: the first that names it
        seen, rules = set(), []
        for left, right, by in pairs:
            for a in left:
                fresh = [b for b in right if (a, b) not in seen]
                seen.update((a, b) for b in fresh)
                rules += [f'pos {names[a]} {names[b]} {by};' for b in fresh]
        addOpenTypeFeaturesFromString(fb.font, 'languagesystem DFLT dflt; languagesystem cyrl dflt;\nfeature kern {\n' + '\n'.join(rules) + '\n} kern;')
    file = os.path.join(FONTS, f'{name}-cyrillic.woff2')
    fb.font.flavor = 'woff2'
    fb.save(file)
    print(f'{os.path.basename(file)}: {len(glyphs)} letters, {os.path.getsize(file) / 1024:.1f} KB')


if __name__ == '__main__':
    deco()
    terminal()
    neon()
    if len(sys.argv) > 1:
        hand(sys.argv[1])
