import { use, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { play } from '../../audio/sound';
import { RECORDS, jukebox } from '../../audio/jukebox';
import { dataScience, figure } from '../../content';
import { P } from '../../lib/palette';
import { powerAt } from '../../lib/power';
import { looksAt, useStore } from '../../state/store';
import { Hoverable } from '../common';
import { Kitchen } from './Kitchen';
import { Touch } from './Touch';
import { walker } from '../walk/walk';
import { changeRecord, useRecordKey } from '../zones/records';
import { desk, sip } from '../seat/desk';
import { SLOT, TAPE_LAMPS, bulb, setGlow, setHall, setMug } from './light';
import { loadHall } from './load';
import { CHART, EVERY } from './screens';

const WHITE = new THREE.Color('#ffffff'), LAMP = new THREE.Color(P.lamp), HOT = new THREE.Color('#ffd9a6'), AMBER = new THREE.Color(P.phosphorAmber), RUBY = new THREE.Color('#ff2a1c');
const TURN = Math.PI * 2, sipped = new THREE.Matrix4();

const { figures } = dataScience;

/** A number that wanders between 0 and 1 from one whole `n` to the next, the same way every time. */
const chance = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };

/**
 * The hall: the room itself, the Data Lab's bench, the jukebox and the kitchen. All of it was
 * modelled and lit in Blender (scripts/hall); what is left to do here is to keep it alive: the
 * record, the tapes, the recorder's pen, the clock, the screens and everything that shines. What
 * goes on behind the counter is in Kitchen.tsx.
 */
export function Hall() {
  const gl = useThree((s) => s.gl);
  const hall = use(loadHall(gl));
  const lab = useStore(looksAt('datalab'));
  const setZone = useStore((s) => s.setZone), sit = useStore((s) => s.sit);
  const now = useRef({ drawn: -1, second: -1, tape: 0, open: 0, arm: 0, lit: new Float32Array(TAPE_LAMPS), touched: { datalab: 0, jukebox: 0 }, desk: 1 });
  useRecordKey();
  // the sun looks through the scene for what casts a shadow only now and then: have it look again
  useEffect(() => { walker.remark = true; }, [hall]);

  useFrame(({ clock, camera }, dt) => {
    const s = useStore.getState(), n = now.current, t = clock.elapsedTime, still = s.reducedMotion;
    const lamps = powerAt(s.powerT, 1.9, 0.8, still), own = powerAt(s.powerT, 2.8, 1, still), juke = powerAt(s.powerT, 2.2, 0.8, still);
    const { part, turn, chart, pen, readings, terminal, scope } = hall;

    // whoever sits at the bench can switch the lamp on it off: what is left is the strip and the screens
    n.desk += ((desk.lamp ? 1 : 0) - n.desk) * Math.min(1, dt * 16);
    setHall(lamps, Math.max(own * (0.3 + 0.7 * n.desk), juke * 0.4), still ? 0 : t);
    setGlow(SLOT.pendant, bulb, 9 * lamps);
    setGlow(SLOT.desk, HOT, 9 * own * n.desk);
    setGlow(SLOT.strip, HOT, 5 * own);
    setGlow(SLOT.ruby, RUBY, 1.6 * own);

    // under the pointer a thing looks as if a lamp had been turned on it
    for (const id of ['datalab', 'jukebox'] as const) {
      n.touched[id] += ((s.hovered === id ? 1 : 0) - n.touched[id]) * Math.min(1, dt * 9);
      setGlow(id === 'datalab' ? SLOT.lab : SLOT.jukebox, LAMP, 0.55 * n.touched[id], 1);
    }

    // the jukebox: for a moment after a change the arm is up and the lights run along the keys
    const since = (performance.now() - jukebox.changedAt) / 1000, changing = since < 1.1;
    const breathe = still ? 1 : 0.92 + 0.08 * Math.sin(t * 1.3);
    setGlow(SLOT.arch, WHITE, juke * (breathe + (changing ? 0.9 * (1 - since / 1.1) : 0)), 2);
    setGlow(SLOT.window, LAMP, juke * 1.5);
    RECORDS.forEach((_, i) => setGlow(SLOT.keys + i, LAMP, juke * (i === jukebox.now ? 1.9 : changing && !still && Math.floor(since * 12) % RECORDS.length === i ? 1.2 : 0.12)));
    if (!still) part('live_disc').rotateY(-dt * (changing ? 0.6 : 3.4) * juke);
    n.arm += ((changing ? 1 : 0) - n.arm) * Math.min(1, dt * 6);
    turn('live_arm', 'y', 0.45 * n.arm);

    // the tapes run, stop to think, and run back a little; and they race when somebody wants something from them
    const beat = t % 11, busy = lab ? 1.6 : 1, wanted = (since: number, long: number) => performance.now() - since < long * 1000;
    const speed = still ? 0 : own * (wanted(desk.tapes, 3.5) ? 11 : busy * (beat < 7.6 ? 1.5 : beat < 8.5 ? 0 : beat < 9.8 ? -3.6 : 0));
    n.tape += (speed - n.tape) * Math.min(1, dt * 5);
    for (const reel of ['live_reel', 'live_reel2']) part(reel).rotateZ(n.tape * dt);
    for (let i = 0; i < TAPE_LAMPS; i++) {
      const on = still ? i % 3 !== 1 : chance(i * 31 + Math.floor(t * 1.7 + chance(i) * 9)) > 0.48;
      n.lit[i] += ((on ? 1 : 0) - n.lit[i]) * Math.min(1, dt * 12);
      setGlow(SLOT.tape + i, AMBER, own * (0.05 + 1.9 * n.lit[i]));
    }

    // the paper runs on under the pen, and faster for a while when someone comes to look
    n.open = lab ? n.open + dt : 0;
    if (!still) chart.uRun.value += dt * own * (wanted(desk.paper, 4) ? 0.11 : lab && n.open < 3 ? 0.05 : 0.011);
    part('live_pen').position.z = THREE.MathUtils.lerp(pen.from, pen.to, readings.at((chart.uRun.value - pen.along) / CHART.step));

    // the clock shows the visitor's own time
    const date = new Date(), second = date.getSeconds();
    if (second !== n.second) {
      n.second = second;
      const minutes = date.getMinutes() + second / 60;
      turn('live_second', 'z', (-second / 60) * TURN);
      turn('live_minute', 'z', (-minutes / 60) * TURN);
      turn('live_hour', 'z', (-((date.getHours() % 12) + minutes / 60) / 12) * TURN);
    }

    for (const { mat } of [terminal, scope]) { mat.uniforms.uTime.value = t; mat.uniforms.uPower.value = own; }
    const seated = lab && s.seat;
    terminal.draw(t, seated, still);
    // from the street the oscilloscope is a few pixels: there it can wait
    if (t - n.drawn > (camera.position.z < 6 ? EVERY : EVERY * 4)) {
      n.drawn = t;
      const f = seated && s.focus === 'scope' && figures[desk.figure % figures.length];
      scope.draw(t, lab ? Math.min(1, n.open / 2.5) : 1, still, f ? figure(f.value, f.suffix) : '');
    }
    setMug(sip(sipped), part('props').matrixWorld);
  });

  return (
    <group>
      <primitive object={hall.scene} />
      <Hoverable hid="datalab" onActivate={() => { play('chime'); setZone('datalab'); }} disabled={lab}>
        <Touch at={[3.62, 0.8, -0.75]} size={[1, 1.6, 2.5]} />
        <Touch at={[2.93, 0.88, -2.33]} size={[0.74, 1.76, 0.5]} />
      </Hoverable>
      {/* with the lab open, the chair and the computer are the way in */}
      <Hoverable hid="seat-datalab" onActivate={() => { play('tap'); sit('datalab'); }} disabled={!lab}>
        <Touch at={[2.65, 0.47, -1.37]} size={[0.64, 0.94, 0.64]} />
        <Touch at={[3.62, 1.14, -1.56]} size={[0.84, 0.7, 0.84]} />
      </Hoverable>
      <Hoverable hid="jukebox" onActivate={changeRecord}>
        <Touch at={[1.85, 0.8, -2.2]} size={[1, 1.62, 0.66]} turn={-0.1} />
      </Hoverable>
      <Kitchen hall={hall} />
    </group>
  );
}
