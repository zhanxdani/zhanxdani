"""Builds the hall. For now: the room, its lamps, the Data Lab corner and the jukebox."""
import juke
import lab
import shell


def build():
    M = lab.mats()
    shell.build()
    shell.stand_ins()
    # the three lamps over the counter are still drawn by the web scene; here they only shine
    for i, (x, col) in enumerate(((-2.5, 'tomato'), (-1.0, 'mustard'), (0.5, 'tomato'))):
        _, bulb = shell.pendant((x, 3.42, 0.9), 0.72, M[col], f'pendant-{i}', layer='standin')
        shell.hanging_light(f'pendant-{i}', bulb, 62)
    _, bulb = shell.pendant((2.75, shell.ceil_y(-0.35), -0.35), 0.62, M['mint'], 'pendant-lab', 1.15)
    shell.hanging_light('pendant-lab', bulb, 75, 1.15)
    # the oven's corner has always had a little light of its own
    shell.lamp_light('wash', shell.web(-3.7, 2.3, -2.0), 16, 0.2)
    lab.build()
    juke.build(M)
