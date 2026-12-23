"""Builds the hall: the room and its lamps, the Data Lab corner and the jukebox, the counter and the kitchen behind it."""
import counter
import juke
import kit
import lab
import reactor
import robot
import shell
import tv
import wall


def build():
    M = lab.mats()
    shell.build()
    _, bulb = shell.pendant((2.75, shell.ceil_y(-0.35), -0.35), 0.62, M['mint'], 'pendant-lab', 1.15)
    shell.hanging_light('pendant-lab', bulb, 75, 1.15)
    # the oven's corner has always had a little light of its own
    shell.lamp_light('wash', shell.web(-3.7, 2.3, -2.0), 16, 0.2)
    # the bare bulbs strung along the roof's front edge: seen from in here they are one long lamp
    for i in range(11):
        shell.lamp_light(f'festoon-{i}', shell.web(-4.65 + i * 0.93, 3.74, 4.07), 8, 0.12)
    lab.build()
    juke.build(M)

    kit.SET[0] = 'kitchen'
    for i, (x, col) in enumerate(((-2.5, 'tomato'), (-1.0, 'mustard'), (0.5, 'tomato'))):
        P, bulb = shell.pendant((x, shell.ceil_y(0.9), 0.9), 0.72 + shell.ceil_y(0.9) - 3.42, M[col], f'pendant-{i}')
        P.parts[-1]['i'] = i
        shell.hanging_light(f'pendant-{i}', bulb, 62)
    counter.build(M)
    reactor.build(M)
    robot.build(M)
    tv.build(M)
    wall.build(M)
