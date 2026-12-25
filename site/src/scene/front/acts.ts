import * as THREE from 'three';
import { t as say } from '../../lang';
import { day } from '../daylight';

/**
 * What goes on in the little worlds inside the pizzas (worlds.ts). Each tells what its product is about one thing at a
 * time, and with every one of them something happens in it: at Tourricon the travellers walk on to the next stop. All
 * lengths are shares of the pizza's radius, seen from its middle: x to the right, y up, z toward the visitor.
 */
export type Stage = {
  /** Seconds that go by in the world. They stand still for those who asked for less motion. */
  time: number;
  dt: number;
  /** Which of the things there are to tell is told just now, and for how many seconds. */
  step: number;
  since: number;
  /** How much of the world has come up, from 0 to 1. */
  grown: number;
  still: boolean;
  /** Places in it that have a name, and the way that somebody goes. */
  marks: Record<string, THREE.Vector3>;
  route: THREE.Vector3[];
  /** Stands a loose part somewhere, turned about the vertical: 0 faces the visitor. At a `size` of 0 it is not there. */
  put: (part: string, to: THREE.Vector3, turn: number, pitch?: number, roll?: number, size?: number) => void;
  /** Where a loose part stood when its light was baked, and which way it was turned. */
  home: (part: string) => { at: THREE.Vector3; turn: number };
  /** The soft shade of something that moves. */
  shade: (i: number, x: number, z: number, r: number, much: number) => void;
  /** Lifts what stands on a spot. */
  hop: (x: number, z: number, up: number, r?: number) => void;
  /** The light of a fire that flickers after dark. */
  fire: (x: number, z: number, r: number, much: number) => void;
};
export type Act = {
  /** On the button that leads on to the next thing. */
  next: string;
  run: (s: Stage) => void;
};

const { lerp, smootherstep, clamp } = THREE.MathUtils, TURN = Math.PI * 2;
/** From one angle toward another, by the shorter way round. */
const toward = (a: number, b: number, k: number) => a + (b - a - Math.round((b - a) / TURN) * TURN) * k;
/** A light that is never quite the same. */
const flicker = (t: number) => 0.5 * Math.sin(t * 11.3) * Math.sin(t * 7.1) + 0.3 * Math.sin(t * 23.7) + 0.2 * Math.sin(t * 3.1);

/** Travellers meet their guide by the yurt and walk up into the Tian Shan, from pin to pin; at the end they are back at the fire. */
function tourricon(): Act {
  const at = new THREE.Vector3(), ahead = new THREE.Vector3(), spot = new THREE.Vector3();
  const pair = [{ way: 0, from: 0, to: 0, turn: 0, gone: 0 }, { way: 0, from: 0, to: 0, turn: 0, gone: 0 }];
  /** How far along the way each stop is. */
  let stops: number[] | null = null;
  let step = 0;
  const on = (route: THREE.Vector3[], share: number, out: THREE.Vector3) => {
    const k = clamp(share, 0, 1) * (route.length - 1), i = Math.min(route.length - 2, Math.floor(k));
    return out.lerpVectors(route[i], route[i + 1], k - i);
  };
  return {
    next: say('Walk on', 'Идём дальше'),
    run(s) {
      const { route, marks, time } = s;
      if (!stops) {
        // a pin stands next to a point of the way: which one
        const near = (p: THREE.Vector3) => { let best = 0; route.forEach((q, i) => { if (q.distanceToSquared(p) < route[best].distanceToSquared(p)) best = i; }); return best / (route.length - 1); };
        stops = [0, near(marks.pin0), near(marks.pin1), near(marks.pin2)];
      }
      const goal = stops[s.step] ?? 0;
      if (step !== s.step) {
        step = s.step;
        for (const h of pair) { h.from = h.way; h.to = goal; }
      }
      pair.forEach((h, i) => {
        const home = s.home(`hiker${i}`), length = Math.abs(h.to - h.from);
        // they set off one behind the other; the way back is all downhill
        const takes = s.still ? 0 : (h.to < h.from ? 1.2 : 0.8) + length * (h.to < h.from ? 2.6 : 7.5), k = takes ? smootherstep((s.since - i * 0.22) / takes, 0, 1) : 1;
        h.way = lerp(h.from, h.to, k);
        // a stop is where the first of them stands; the other stays a little behind, and at the fire both are where they were
        const camp = 1 - smootherstep(h.way, 0.0, 0.07), behind = h.way - 0.045 - i * 0.055;
        on(route, behind, at);
        on(route, behind + 0.02, ahead);
        const going = k > 0 && k < 1 && length > 0;
        let turn = Math.atan2(ahead.x - at.x, ahead.z - at.z) + (h.to < h.from ? Math.PI : 0);
        // whoever has arrived turns round to the visitor
        if (!going && h.way > 0.07) turn = 0.35 - i * 0.5;
        at.lerp(home.at, camp);
        turn = toward(turn, home.turn, !going ? camp : 0);
        h.turn = s.still ? turn : toward(h.turn, turn, 1 - Math.exp(-s.dt * 9));
        h.gone += s.dt * (going ? 1 : 0);
        const stride = going && !s.still ? Math.sin(h.gone * 11 + i * 1.3) : 0;
        at.y += Math.abs(stride) * 0.007;
        s.put(`hiker${i}`, at, h.turn, 0, stride * 0.1);
        s.shade(i, at.x, at.z, 0.036, 0.5);
      });
      // the pin they are at bobs up and down
      const pin = marks[`pin${s.step - 1}`];
      if (pin) s.hop(pin.x, pin.z, s.still ? 0 : 0.016 * Math.abs(Math.sin(time * 2.6)) * smootherstep(s.since, 0.4, 1)); else s.hop(9, 9, 0);

      // an eagle goes round over the peaks, leaning into the turn
      const a = time * 0.42 + 0.4, high = s.home('eagle').at.y;
      spot.set(Math.sin(a) * 0.42 - 0.02, high + 0.03 * Math.sin(time * 0.7), Math.cos(a) * 0.34 - 0.06);
      s.put('eagle', spot, a + Math.PI / 2, 0, -0.32 + 0.06 * Math.sin(time * 1.1));
      s.shade(2, spot.x + 0.16, spot.z - 0.08, 0.10, 0.22);
      for (let i = 0; i < 2; i++) {
        const drift = Math.sin(time * 0.11 + i * 2.4) * 0.07, base = CLOUDS[i];
        spot.set(drift, 0.008 * Math.sin(time * 0.5 + i), 0);
        s.put(`cloud${i}`, spot, 0);
        s.shade(3 + i, base[0] + drift + 0.32, base[1] - 0.17, 0.20, 0.22);
      }
      s.fire(marks.fire.x, marks.fire.z, 0.42, s.still ? 0 : 0.3 * flicker(time));
    },
  };
}

/** Where the clouds hang over Tourricon's land. */
const CLOUDS = [[-0.5, -0.24], [0.44, -0.16]];

/** The vault opens once it is all there. The robot takes a letter out of its crate and puts it through the slot: keys stir behind the round door, and at the desk somebody is signed in. */
function jpass(): Act {
  /** How long it takes to get a letter through, and to sit still until the next. */
  const ROUND = 9, SWING = THREE.MathUtils.degToRad(118), LOW = 0.72;
  const at = new THREE.Vector3(), axis = new THREE.Vector3(0, 1, 0), off = new THREE.Vector3();
  let open = 0, clock = 0, step = 0, again = false;
  return {
    next: say('Next letter', 'Следующее письмо'),
    run(s) {
      const { marks, still, time } = s;
      if (s.grown < 0.9) { open = still ? 1 : 0; clock = 0; again = false; }
      else open = still ? 1 : Math.min(1, open + s.dt / 3.4);
      const ease = (from: number, to: number, v = clock) => smootherstep(v, from, to);

      // the wheel is turned, the bolts let go, and the door swings out
      const swing = SWING * smootherstep(open, 0.36, 1), out = 0.012 * smootherstep(open, 0.3, 0.42);
      at.copy(marks.hinge);
      at.z += out;
      s.put('door', at, swing);
      s.put('front', at, swing);
      off.copy(marks.hub).sub(marks.hinge).applyAxisAngle(axis, swing).add(marks.hinge);
      off.z += out;
      s.put('wheel', off, swing, 0, -TURN * 1.25 * smootherstep(open, 0, 0.36));

      if (step !== s.step) { step = s.step; if (s.step) again = true; }
      if (open === 1 && !still) clock += s.dt;
      // with every thing told a letter goes in: at once, unless one is on its way
      if (clock > ROUND || (again && clock > 4.6)) { clock = 0; again = false; }
      if (still) clock = 5;

      const arm = s.home('arm'), letter = s.home('letter');
      const lift = ease(0.5, 1.4) * (1 - ease(2.3, 3.0)), pitch = LOW * (1 - lift);
      s.put('arm', arm.at, arm.turn, pitch);
      // where the hand is, and how far it has let the letter go: through the slot, and up again from the bottom of the crate
      off.copy(letter.at).sub(arm.at).applyAxisAngle(axis, -arm.turn).applyAxisAngle(RIGHT, pitch).applyAxisAngle(axis, arm.turn).add(arm.at);
      const gone = clock > 2.9;
      at.copy(off);
      if (gone) at.y -= 0.078 * (1 - ease(3.4, 4.2)); else at.addScaledVector(off.set(Math.sin(arm.turn), 0, Math.cos(arm.turn)), 0.135 * ease(1.5, 2.2));
      s.put('letter', at, letter.turn, gone ? pitch * ease(3.6, 4.4) : pitch);

      // what comes of it
      const ring = clock > 2.2 ? Math.exp(-(clock - 2.2) * 0.8) : 0, keys = s.home('keys');
      s.put('keys', keys.at, 0, still ? 0 : 0.05 * Math.sin(time * 1.3) + 0.42 * ring * Math.sin((clock - 2.2) * 9));
      const up = ease(2.7, 3.05) * (1 - ease(7.6, 8.0)), flag = s.home('flag');
      at.copy(flag.at).y -= 0.112 * (1 - (still ? 1 : up * (1 + 0.18 * Math.sin(Math.min(1, Math.max(0, (clock - 2.7) / 0.7)) * Math.PI))));
      s.put('flag', at, flag.turn);
      // and those who wait move up a little
      const line = s.home('line'), hop = still ? 0 : ease(2.4, 2.8) * (1 - ease(2.8, 3.2));
      at.copy(line.at).y += 0.02 * hop;
      s.put('line', at, line.turn, 0, still ? 0 : 0.035 * Math.sin(time * 2.2));
      s.shade(0, line.at.x, line.at.z, 0.01, 0);
      s.fire(marks.hub.x, marks.hub.z, 0.5, still ? 0 : 0.10 * ring * Math.abs(Math.sin(clock * 9)));
    },
  };
}
const RIGHT = new THREE.Vector3(1, 0, 0);

/** Comes up a little too far and settles: for whatever pops into view. */
const pop = (t: number) => { const k = clamp(t, 0, 1) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };

/** A runner does laps, the athlete does her swings and the smoothie goes round. With every set one more tick is on the phone and one more weight on the pile. */
function fitFresh(): Act {
  const at = new THREE.Vector3();
  let clock = 0, step = 0, lap = -0.5, ticks = 0;
  return {
    next: say('Next set', 'Следующий подход'),
    run(s) {
      const { still, time, dt } = s, tick = s.home('tick'), weight = s.home('weight'), swing = s.home('swing'), hand = s.home('hand');
      if (s.grown < 0.9 || step !== s.step) { step = s.step; clock = 0; }
      clock = still ? 9 : clock + dt;

      s.put('drink', s.home('drink').at, still ? 0 : -time * 1.5);
      // from between the knees to as high as the chest; she takes a breath between two sets
      const set = still ? 0.62 : 0.5 - 0.5 * Math.cos(Math.min(clock, 40) * 4.1);
      s.put('swing', swing.at, swing.turn, lerp(1.02, -0.62, set));

      // two strides take turns, as in a flip-book
      lap += dt * 0.42;
      const r = s.marks.track.y, foot = Math.floor(time * 5.4) % 2;
      for (let i = 0; i < 2; i++) {
        at.set(Math.sin(lap) * r, s.home('run0').at.y + 0.012 * Math.abs(Math.sin(time * 5.4 * Math.PI)), Math.cos(lap) * r);
        s.put(`run${i}`, at, lap + Math.PI / 2, 0.06, 0, (still ? 0 : foot) === i ? 1 : 0);
      }
      s.shade(0, Math.sin(lap) * r, Math.cos(lap) * r, 0.045, 0.5);

      // the watch ticks, and whirls while a set is counted
      ticks = still ? 5 : ticks + dt * (2 + 26 * smootherstep(clock, 0.1, 0.4) * (1 - smootherstep(clock, 0.7, 1.4)));
      const whole = Math.floor(ticks);
      s.put('hand', hand.at, hand.turn, 0, (-TURN / 24) * (whole + smootherstep(ticks - whole, 0.55, 1)));

      s.put('tick', tick.at, tick.turn, 0, 0, clock < 0.5 ? 0 : pop((clock - 0.5) / 0.45));
      const fall = clamp((clock - 0.7) / 0.5, 0, 1), after = Math.max(0, clock - 1.2);
      at.copy(weight.at).y += 0.24 * (1 - fall * fall) + 0.03 * Math.abs(Math.sin(after * 9)) * Math.exp(-after * 5);
      s.put('weight', at, weight.turn + (still ? 0 : time * 0.7), 0, 0, still ? 1 : pop(clock / 0.5));
    },
  };
}

/** A thought is sent from the phone: it flies out as a paper plane, comes in through the window, and the robot catches it and files it. What is done comes back to the phone with a tick. */
function mobileJarvis(): Act {
  /** Of one plane, in seconds: until it is caught, until it is thrown into the tray, and until it is in there. */
  const CAUGHT = 5.2, THROWN = 6.3, FILED = 6.85, APART = 4.4, SOON = 3.1;
  const at = new THREE.Vector3(), tip = new THREE.Vector3(), aim = new THREE.Vector3(), held = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const sent = [-1, -1, -1];
  let way: THREE.CatmullRomCurve3 | null = null, last = 9, step = 0, asked = false, look = 0, nod = 0, news = 9, lean = 0, gaze = 0, tilt = 0;
  return {
    next: say('Send another', 'Отправить ещё'),
    run(s) {
      const { marks, still, time, dt } = s, arm = s.home('arm'), head = s.home('head'), done = s.home('done');
      way ??= new THREE.CatmullRomCurve3([
        marks.send, marks.send.clone().add(at.set(0.07, 0.15, 0.05)), new THREE.Vector3(0.72, 0.52, 0.02), new THREE.Vector3(0.74, 0.74, -0.3), new THREE.Vector3(0.58, 0.72, -0.58),
        new THREE.Vector3(0.38, 0.54, -0.58), marks.window.clone(), marks.hand.clone().lerp(marks.window, 0.35).setY(marks.hand.y + 0.035), marks.hand.clone(),
      ], false, 'centripetal');
      if (s.grown < 0.95) { sent.fill(-1); last = 9; news = 9; asked = false; }
      if (step !== s.step) { step = s.step; if (s.step) asked = true; }
      if (still) { sent[0] = CAUGHT + 0.4; sent[1] = 3.9; sent[2] = 1.4; news = 1; } else {
        last += dt; news += dt;
        sent.forEach((t, i) => { if (t >= 0) { sent[i] = t + dt; if (t < FILED && sent[i] >= FILED) news = -0.5; if (sent[i] > 8) sent[i] = -1; } });
        if (s.grown === 1 && last > (asked ? SOON : APART)) { const free = sent.indexOf(-1); if (free >= 0) { sent[free] = 0; last = 0; asked = false; } }
      }

      // the arm goes up to meet a plane, and comes down with it over the desk
      let raise = 0, down = 0, watched = -1;
      for (const t of sent) {
        raise = Math.max(raise, smootherstep(t, CAUGHT - 1.1, CAUGHT - 0.2) * (1 - smootherstep(t, FILED + 0.1, FILED + 0.8)));
        down = Math.max(down, smootherstep(t, CAUGHT + 0.45, THROWN) * (1 - smootherstep(t, FILED, FILED + 0.7)));
        if (t > 1.6 && t < FILED) watched = Math.max(watched, t);
      }
      const pitch = lerp(0.62, 0, raise) + 1.05 * down;
      s.put('arm', arm.at, arm.turn, pitch);

      sent.forEach((t, i) => {
        const part = `plane${i}`;
        if (t < 0 || t > FILED) { s.put(part, marks.send, 0, 0, 0, 0); s.shade(i, 9, 9, 0.01, 0); return; }
        const u = clamp(t / CAUGHT, 0, 1), k = u * (1.18 - 0.18 * u);
        way!.getPointAt(Math.min(1, k), at);
        way!.getTangentAt(Math.min(1, k), tip);
        way!.getTangentAt(Math.min(1, k + 0.03), aim);
        let turn = Math.atan2(tip.x, tip.z), nose = -Math.asin(clamp(tip.y, -1, 1)), roll = clamp(toward(0, Math.atan2(aim.x, aim.z) - turn, 1) * -2.2, -0.7, 0.7), size = pop(t / 0.4);
        if (t > CAUGHT) {
          // in its hand, and from there in a small arc into the tray
          held.copy(marks.hand).sub(arm.at).applyAxisAngle(RIGHT, pitch).add(arm.at);
          const thrown = smootherstep(t, THROWN, FILED);
          at.lerpVectors(held, marks.tray, thrown).addScaledVector(up, 0.09 * Math.sin(Math.PI * thrown) - 0.05 * thrown * thrown);
          turn = toward(turn, 0.5, smootherstep(t, CAUGHT, THROWN));
          nose = lerp(nose, 0.5, smootherstep(t, CAUGHT, FILED));
          roll *= 1 - smootherstep(t, CAUGHT, CAUGHT + 0.3);
          size = 1 - 0.75 * smootherstep(t, THROWN + 0.2, FILED);
        }
        s.put(part, at, turn, nose, roll, size);
        s.shade(i, at.x + 0.05, at.z - 0.02, 0.04, 0.3 * clamp(1 - (at.y - 0.1) * 1.4, 0, 1));
      });

      // it looks where the next one comes from, and otherwise at whoever has the pizza
      let yaw = 0, bow = 0;
      if (watched >= 0) {
        if (watched > CAUGHT) at.copy(held); else way.getPointAt(Math.min(1, (watched / CAUGHT) * (1.18 - 0.18 * (watched / CAUGHT))), at);
        at.sub(head.at);
        yaw = clamp(Math.atan2(at.x, at.z), -1.15, 1.15);
        bow = clamp(-Math.atan2(at.y - 0.03, Math.hypot(at.x, at.z)), -0.3, 0.42);
      }
      const ease = still ? 1 : 1 - Math.exp(-dt * 6);
      look += (yaw - look) * ease; nod += (bow - nod) * ease; lean += ((watched >= 0 ? 0 : 0.10 * Math.sin(time * 1.3)) - lean) * ease;
      s.put('head', head.at, look, nod, still ? 0 : lean);
      // the cat on the rug does not take its eyes off them either
      const cat = s.home('gaze');
      let turn = 0, chin = 0;
      if (watched >= 0) {
        at.add(head.at).sub(cat.at);
        turn = clamp(toward(0, Math.atan2(at.x, at.z) - cat.turn, 1), -1.35, 1.35);
        chin = clamp(-Math.atan2(at.y, Math.hypot(at.x, at.z)), -0.6, 0.2);
      }
      const slow = still ? 1 : 1 - Math.exp(-dt * 9);
      gaze += (turn - gaze) * slow; tilt += (chin - tilt) * slow;
      s.put('gaze', cat.at, cat.turn + gaze, tilt);

      // and what it did is on the phone
      const size = news < 0 ? 0 : pop(news / 0.4) * (1 - smootherstep(news, 2.9, 3.2));
      at.copy(done.at).y += still ? 0 : 0.008 * Math.sin(time * 2.4);
      s.put('done', at, done.turn, 0, 0, size);
      s.shade(3, 9, 9, 0.01, 0);
    },
  };
}

/** The dust sheets fly off, and from then on they are filming: the reels turn, the script is read line by line, and the board claps for every take. */
function lefiria(): Act {
  const at = new THREE.Vector3(), LINES = 6, LINE = 0.02;
  let bare = 0, step = 0, clap = 9, wound = 0;
  return {
    next: say('Next take', 'Следующий дубль'),
    run(s) {
      const { still, time, dt } = s;
      if (s.grown < 0.96) { bare = 0; clap = 9; } else if (bare === 0) clap = -1.1;
      if (still) { bare = 9; clap = 9; } else if (s.grown >= 0.96) bare += dt;
      if (step !== s.step) { step = s.step; if (s.step) clap = 0; }
      clap += dt;
      for (let i = 0; i < 2; i++) {
        const cloth = s.home(`sheet${i}`), k = smootherstep(bare, 0.15 + i * 0.45, 1.35 + i * 0.45);
        at.copy(cloth.at).y += 0.44 * k * k;
        at.x += (i ? 0.16 : -0.16) * k * k;
        s.put(`sheet${i}`, at, cloth.turn + k * 1.6 * (i ? -1 : 1), -0.35 * k, (i ? -0.5 : 0.5) * k, k > 0.98 ? 0 : 1 - 0.8 * k * k * k);
        s.shade(i, 9, 9, 0.01, 0);
      }
      wound += dt * 2.1 * smootherstep(bare, 1.2, 2.4);
      for (let i = 0; i < 2; i++) { const reel = s.home(`reel${i}`); s.put(`reel${i}`, reel.at, reel.turn, wound * (i ? 1 : 0.86)); }

      // up, a moment's silence, and down on the slate
      const stick = s.home('stick'), open = clap < 0 || clap > 1.4 ? 0 : smootherstep(clap, 0, 0.3) * (1 - clamp((clap - 0.62) / 0.09, 0, 1)) + 0.10 * Math.abs(Math.sin((clap - 0.71) * 16)) * Math.exp(-(clap - 0.71) * 9) * (clap > 0.71 ? 1 : 0);
      s.put('stick', stick.at, stick.turn, 0, 0.62 * open);

      const mark = s.home('mark'), line = still ? 2 : (time / 1.25) % LINES, row = Math.floor(line);
      at.copy(mark.at).y -= LINE * Math.min(LINES - 1, row + smootherstep(line - row, 0.86, 1));
      s.put('mark', at, mark.turn);
      const mic = s.home('mic');
      s.put('mic', mic.at, mic.turn, still ? 0 : 0.035 * Math.sin(time * 1.7), still ? 0 : 0.05 * Math.sin(time * 2.6));
      // somebody else's show goes on on the three sets
      s.fire(0.43, -0.3, 0.3, still ? 0 : 0.35 * flicker(time * 0.8));
    },
  };
}

/** Three storeys of a house are late and wait beside the crane. It sets one after another; with the last the house has caught up with its plan, and its label turns round to say so. */
function kyrgyzreos(): Act {
  /** Of one lift, in seconds: the hook is over the stack, has hold of a storey, is up with it, over the house, has let go, is clear of it, and at rest. */
  const OVER = 1.0, HOLDS = 1.6, UP = 2.4, THERE = 3.7, SET = 4.4, CLEAR = 4.9, REST = 6.4;
  /** How high a storey is, how far under the hook it hangs, and how high the hook is when it has nothing to do, when it carries something, and over the next house. */
  const HIGH = 0.045, HANGS = HIGH + 0.08, IDLE = 0.494, CARRY = 0.645, OUTSIDE = 0.68;
  /** Which way the arm looks: at the stack, before the house, and at the house next door. Over the late one it is 0. */
  const STACK = 1.7177, FRONT = 0.62, NEXT = 3.23, ROPE = 0.3;
  const at = new THREE.Vector3(), hook = new THREE.Vector3(), want = new THREE.Vector3();
  const floors = [0, 1, 2].map(() => ({ at: new THREE.Vector3(), off: new THREE.Vector3(), where: '' }));
  let step = -1, from = FRONT, fell = IDLE, arm = FRONT, low = IDLE, was = FRONT, lag = 0, speed = 0, flip = 0, gate = -1, born = -9;
  return {
    next: say('Next floor', 'Следующий этаж'),
    run(s) {
      const { marks: { mast, trolley, stack, house }, route, still, time, since: t } = s, out = mast.x - trolley.x, dt = Math.min(s.dt, 0.05);
      if (s.grown < 0.9) { step = -1; flip = 0; from = arm = was = FRONT; fell = low = IDLE; for (const f of floors) f.where = ''; }
      if (step !== s.step) { step = s.step; from = arm; fell = low; }
      const go = (a: number, b: number) => smootherstep(t, a, b), i = step - 1, busy = i >= 0 && i < 3 && !still;
      let free = 1;
      if (busy) {
        const pick = stack.y + (HIGH + 0.004) * (2 - i) + HANGS, place = house.y + HIGH * i + HANGS;
        arm = t < OVER ? lerp(from, STACK, go(0, OVER)) : t < THERE ? lerp(STACK, 0, go(UP, THERE)) : lerp(0, FRONT, go(CLEAR, REST));
        low = t < OVER ? lerp(fell, IDLE, go(0, 0.6)) : t < HOLDS ? lerp(IDLE, pick, go(OVER, HOLDS)) : t < THERE ? lerp(pick, CARRY, go(HOLDS, UP)) : t < SET ? lerp(CARRY, place, go(THERE, SET)) : lerp(lerp(place, CARRY, go(SET, CLEAR)), IDLE, go(CLEAR + 0.6, REST));
        free = clamp((low - (t < UP ? pick : place)) / 0.12, 0, 1);
      } else {
        const last = step === 4;
        arm = still ? FRONT : lerp(from, last ? NEXT : FRONT, go(0.1, last ? 3.4 : 1.8)) + 0.05 * Math.sin(time * 0.5) * go(2, 4);
        low = still ? IDLE : lerp(fell, last ? OUTSIDE : IDLE, go(0, 0.8));
      }
      // what hangs on a rope comes a little after the arm, and swings out
      const v = dt > 0 ? clamp((arm - was) / dt, -3, 3) : 0;
      was = arm;
      speed += ((-0.05 * v - lag) * 26 - speed * 2.4) * dt;
      lag = still ? 0 : lag + speed * dt;
      const swing = lag * free, long = trolley.y - low;
      at.set(mast.x - out * Math.cos(arm), trolley.y, mast.z + out * Math.sin(arm));
      s.put('jib', mast, arm);
      s.put('rope', at, arm, -Math.asin(clamp(swing / long, -0.5, 0.5)), 0, long / ROPE);
      hook.set(at.x + Math.sin(arm) * swing, low, at.z + Math.cos(arm) * swing);
      s.put('hook', hook, 0);

      let waits = 0;
      floors.forEach((f, k) => {
        const where = step < 1 || k > i || (k === i && busy && t < HOLDS) ? 'stack' : k === i && busy && t < SET ? 'hook' : 'house';
        if (where === 'stack') { want.copy(stack).y += (HIGH + 0.004) * (2 - k); waits++; } else if (where === 'hook') want.copy(hook).y -= HANGS; else want.copy(house).y += HIGH * k;
        // whoever does not wait for the crane sees the storey glide home
        if (f.where && f.where !== where) { if (where === 'stack') f.off.set(0, 0, 0); else f.off.copy(f.at).sub(want); }
        const again = f.where === 'house' && where === 'stack';
        f.where = where;
        f.off.multiplyScalar(still ? 0 : Math.exp(-dt * 9));
        f.at.copy(want).add(f.off);
        if (again) born = time;
        s.put(`floor${k}`, f.at, 0, 0, 0, where === 'stack' && !still ? pop((time - born - 0.1 * (2 - k)) / 0.45) : 1);
      });
      s.shade(0, stack.x, stack.z, 0.175, waits ? 0.42 : 0);
      s.shade(1, hook.x, hook.z, 0.13, busy && t > HOLDS && t < SET ? 0.22 : 0.05);

      const done = step > 3 || (step === 3 && (still || t > SET + 0.1)), label = s.home('label');
      flip = still ? +done : flip + (+done - flip) * (1 - Math.exp(-dt * 6));
      at.copy(label.at).y += 0.035 * Math.sin(Math.PI * flip) + (step === 4 && !still ? 0.022 * Math.abs(Math.sin(t * 5)) * Math.exp(-t * 0.9) : 0);
      s.put('label', at, Math.PI * flip);

      // the lorry pours for a while, drives off, and comes back round
      const lorry = s.home('lorry');
      if (gate < 0) { let best = 0; route.forEach((q, n) => { if (q.distanceToSquared(lorry.at) < route[best].distanceToSquared(lorry.at)) best = n; }); gate = best / (route.length - 1); }
      const round = time % 17, share = still || round < 5 ? gate : round < 10.5 ? lerp(gate, 1, ((round - 5) / 5.5) ** 1.6) : round < 12 ? 1 : lerp(0, gate, 1 - (1 - (round - 12) / 5) ** 1.6);
      const n = clamp(share, 0, 1) * (route.length - 1), a = Math.min(route.length - 2, Math.floor(n));
      at.lerpVectors(route[a], route[a + 1], n - a);
      want.copy(route[Math.min(route.length - 1, a + 2)]).sub(route[Math.max(0, a - 1)]);
      // the crust is a tunnel: it goes in on one side, and does not come out behind it
      const there = 1 - smootherstep(Math.hypot(at.x, at.z), 0.8, 0.9);
      s.put('lorry', at, Math.atan2(want.x, want.z), 0, share === gate && !still ? 0.006 * Math.sin(time * 31) : 0, there);
      s.shade(2, at.x, at.z, 0.085, 0.5 * there);
    },
  };
}

/** A snow leopard cub hops from stone to stone, one for every lesson, up to the next lantern, and a crescent comes out over it. Over them the sun goes along its wire, and after dark the moon. */
function thePath(): Act {
  /** How many lessons there are up to each lantern. */
  const LESSONS = [0, 7, 7, 12, 6], HOP = 0.29;
  const at = new THREE.Vector3(), ahead = new THREE.Vector3();
  let stops: number[] | null = null, step = -1, way = 0, from = 0, to = 0, hops = 1, takes = 0, turn = 0;
  const lit = [9, -1, -1, -1, -1];
  return {
    next: say('Next lesson', 'Следующий урок'),
    run(s) {
      const { marks, route, still, time, since: t } = s, dt = Math.min(s.dt, 0.05);
      const on = (share: number, out: THREE.Vector3) => { const k = clamp(share, 0, 1) * (route.length - 1), i = Math.min(route.length - 2, Math.floor(k)); return out.lerpVectors(route[i], route[i + 1], k - i); };
      stops ??= [0, 1, 2, 3, 4].map((n) => { const p = marks[`stage${n}`]; let best = 0; route.forEach((q, i) => { if (q.distanceToSquared(p) < route[best].distanceToSquared(p)) best = i; }); return best / (route.length - 1); });
      if (s.grown < 0.9) { step = 0; way = from = to = stops[0]; takes = 0; lit.fill(-1); lit[0] = 9; }
      if (step !== s.step) {
        step = s.step; from = way; to = stops[step] ?? stops[0];
        // home again in long leaps
        hops = to < from ? 9 : Math.max(1, Math.round((LESSONS[step] * (to - from)) / Math.max(0.01, to - (stops[step - 1] ?? 0)))); takes = hops * (to < from ? 0.2 : HOP);
      }
      const u = still || !takes ? 1 : clamp(t / takes, 0, 1), k = u * hops, whole = Math.floor(k), part = k - whole;
      const landed = u === 1, back = to < from;
      // it gathers itself, flies over to the next stone, and lands
      way = lerp(from, to, landed ? 1 : (whole + smootherstep(part, 0.12, 0.9)) / hops);
      on(way, at);
      on(way + 0.012, ahead);
      const along = Math.atan2(ahead.x - at.x, ahead.z - at.z) + (back ? Math.PI : 0), high = landed ? 0 : (back ? 0.075 : 0.05) * Math.sin(Math.PI * clamp((part - 0.12) / 0.78, 0, 1));
      const glad = !landed || still ? 0 : Math.abs(Math.sin((t - takes) * 6.5)) * Math.exp(-(t - takes) * 1.5) * +(t - takes < 1.45) * +(step > 0);
      turn = still ? 0 : toward(turn, landed ? 0.12 * Math.sin(time * 0.7) : along, 1 - Math.exp(-dt * (landed ? 7 : 14)));
      at.y += high + 0.04 * glad;
      s.put('cub', at, turn, landed ? 0 : 0.16 * Math.cos(Math.PI * part), still ? 0 : 0.025 * Math.sin(time * 1.9));
      s.shade(0, at.x, at.z, 0.085, 0.5 - 2.2 * (high + 0.04 * glad));

      for (let i = 0; i < 5; i++) {
        // it comes out when the cub gets there, and goes when it passes on its way back
        const won = i === 0 || (i < step ? true : i === step && landed) || (back && way > stops[i] - 0.01);
        lit[i] = won ? (lit[i] < 0 ? (still ? 9 : 0) : lit[i] + dt) : -1;
        const age = lit[i];
        ahead.copy(s.home(`crescent${i}`).at).y += still ? 0 : 0.007 * Math.sin(time * 1.6 + i * 1.3) + 0.05 * Math.exp(-age * 3);
        s.put(`crescent${i}`, ahead, still ? 0 : TURN * (1 - smootherstep(age, 0, 1.3)) + 0.35 * Math.sin(time * 0.9 + i), 0, 0, age < 0 ? 0 : still ? 1 : pop(age / 0.5));
      }

      // the wire: from one side of the land to the other, and small where it touches the ground
      const { wire, reach } = marks, dark = smootherstep(day.night, 0.35, 0.65), sun = s.home('sun'), v = still ? Math.acos(clamp((wire.x - sun.at.x) / reach.x, -1, 1)) / Math.PI : (0.31 + time / 75) % 1;
      ahead.set(wire.x - reach.x * Math.cos(Math.PI * v), wire.y + (reach.y - wire.y) * Math.sin(Math.PI * v), sun.at.z);
      const size = smootherstep(Math.min(v, 1 - v), 0.04, 0.12);
      s.put('sun', ahead, 0, 0, still ? 0 : -time * 0.25, size * (1 - dark));
      s.put('moon', ahead, 0, 0, still ? 0 : 0.1 * Math.sin(time * 0.8), size * dark);
      const lamp = marks[`lamp${step}`] ?? marks.lamp0;
      s.fire(lamp.x, lamp.z, 0.34, still ? 0 : 0.22 * flicker(time * 0.7));
    },
  };
}

/** An octopus runs a television station. A clip waits on the telephone; with every approval it flies over to the big screen and is on the air, and the scissors are at the next one already. */
function pult(): Act {
  /** Since the button was pressed, in seconds: the clip takes off, is on the air, and the next one is cut. */
  const OFF = 0.18, AIR = 1.35, CUT = 3.1, OPEN = THREE.MathUtils.degToRad(17);
  const at = new THREE.Vector3(), eye = new THREE.Vector3(), axis = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  /** There are two clips: which one waits on the telephone, and which one is on its way to the screen or on the air. How far each of them has got and how large it is, now and when the button was last pressed. */
  let waits = 0, sent = -1, was = 0, look = 0, nod = 0, cut = 0;
  const far = [0, 1], size = [1, 0], from = [0, 1], had = [1, 0];
  return {
    next: say('Approve', 'Одобрить'),
    run(s) {
      const { marks, still, time, step, since: t } = s, dt = Math.min(s.dt, 0.05), phone = s.home('clip0'), { screen } = marks, fits = marks.fits.x, lean = marks.lean.x;
      const press = s.home('button'), down = still || step < 1 ? 0 : smootherstep(t, 0, 0.1) * (1 - smootherstep(t, 0.16, 0.42));
      s.put('button', at.lerpVectors(press.at, marks.press, down), press.turn);

      // they take turns: the one that waits flies over and covers the one on the air, which comes back as the next to be sent
      if (s.grown < 0.9) { waits = was = 0; sent = -1; from[0] = had[1] = 0; from[1] = had[0] = 1; }
      if (was !== step) {
        was = step;
        for (let i = 0; i < 2; i++) { from[i] = far[i]; had[i] = size[i]; }
        if (step > 0) { sent = waits; waits = 1 - waits; } else sent = -1;
      }
      eye.copy(phone.at);
      for (let i = 0; i < 2; i++) {
        const ready = from[i] > 0 ? 0 : had[i];
        if (i === sent) { far[i] = still ? 1 : smootherstep(t, OFF, AIR); size[i] = still ? 1 : lerp(ready, 1, smootherstep(t, 0, OFF)); }
        else if (step > 0 && i === waits && !still && t < AIR) { far[i] = lerp(from[i], 1, smootherstep(t, 0, 0.4)); size[i] = had[i]; }
        else if (i === waits) { far[i] = 0; size[i] = still ? 1 : step > 0 ? pop((t - CUT) / 0.45) : lerp(ready, 1, pop(t / 0.45)); }
        // from the beginning again: off the air
        else { far[i] = 1; size[i] = still ? 0 : had[i] * (1 - smootherstep(t, 0, 0.35)); }
        const k = far[i];
        at.lerpVectors(phone.at, screen, k);
        const arc = Math.sin(Math.PI * k);
        at.y += 0.10 * arc;
        at.z += 0.20 * arc + (i === sent ? 0.004 : 0);
        if (i === sent && k < 1) eye.copy(at);
        // the first was lit on the telephone, and leans; the second one was lit on the screen
        s.put(`clip${i}`, at, phone.turn * (1 - k), i ? -lean * (1 - k) : lean * k, 0, size[i] * lerp(1, fits, k) * (1 + 0.12 * arc));
      }

      // it cuts the next one as soon as one is out, and now and then while nobody asks for any
      const busy = step > 0 ? smootherstep(t, AIR, AIR + 0.2) * (1 - smootherstep(t, CUT - 0.2, CUT)) : 0, idle = smootherstep(Math.sin(time * 0.9), 0.55, 0.75);
      cut += dt * lerp(7, 15, busy) * Math.max(busy, idle);
      const shut = still ? 0 : (0.5 - 0.5 * Math.cos(cut)) * Math.max(busy, 0.8 * idle);
      for (let i = 0; i < 2; i++) { const blade = s.home(`blade${i}`); at.copy(blade.at).x += 0.012 * Math.sin(cut * 0.5) * busy; s.put(`blade${i}`, at, 0, 0, (i ? 1 : -1) * OPEN * shut); }

      // it keeps an eye on the clip that flies, on the scissors, and otherwise on whoever has the pizza; and it nods to the music
      const head = s.home('head'), flies = step > 0 && t < AIR + 0.4, cuts = !flies && busy > 0.1;
      if (cuts) eye.copy(marks.snip); else if (flies && t >= AIR) eye.copy(screen).z += 0.3;
      eye.sub(head.at);
      const watch = !still && (flies || cuts), glance = still ? 0 : smootherstep(Math.sin(time * 0.37 + 1), 0.7, 0.9);
      const yaw = watch ? clamp(Math.atan2(eye.x, eye.z), -0.75, 0.75) : 0.5 * glance, bow = watch ? clamp(-Math.atan2(eye.y - 0.06, Math.hypot(eye.x, eye.z)), -0.3, 0.3) : 0.06 * glance;
      const ease = still ? 1 : 1 - Math.exp(-dt * 6);
      look += (yaw - look) * ease; nod += (bow - nod) * ease;
      s.put('head', head.at, look, nod + (still ? 0 : 0.035 * Math.sin(time * 5.2)), still ? 0 : 0.045 * Math.sin(time * 2.6));

      const spring = s.home('bubbles'), rise = still ? 0.12 : (time / 5) % 1;
      at.copy(spring.at).x += 0.014 * Math.sin(time * 1.7);
      at.y += 0.62 * rise;
      s.put('bubbles', at, still ? 0 : time * 0.5, 0, 0, smootherstep(rise, 0, 0.08) * (1 - smootherstep(rise, 0.9, 1)));

      // the viewers swim round and round the station, low in front and over the sets behind
      const tilt = marks.tilt.x, school = s.home('fish');
      e.setFromQuaternion(q.setFromAxisAngle(axis.set(0, Math.cos(tilt), Math.sin(tilt)), still ? 0 : -time * 0.17), 'YXZ');
      at.copy(school.at).y += still ? 0 : 0.008 * Math.sin(time * 1.4);
      s.put('fish', at, e.y, e.x, e.z);
      s.fire(0, -0.5, 0.6, still ? 0 : 0.22 * flicker(time * 0.8));
    },
  };
}

/** Whose world does what. `house` is for products that have none of their own. */
export const ACTS: Record<string, (() => Act) | undefined> = { tourricon, jpass, lefiria, kyrgyzreos, pult, 'the-path': thePath, 'fit-fresh': fitFresh, 'mobile-jarvis': mobileJarvis };
