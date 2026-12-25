/**
 * The busy start once more, written as scripts/pace.mjs writes it (a hiccup of so many milliseconds on the first N frames),
 * but not as dreadful as the one the suite tries (85 ms = 10 a second): here 35 ms (20 a second on a 60 Hz screen).
 * Run: node probe-start.mjs
 */
import { makePace, oldPace, device, watch, desk, phone, PHONE_CSS, FLIGHT, show, rates } from './lib.mjs';

const tries = [
  ['a strong desktop, the suite\'s own "thirteen dreadful seconds" (85 ms on 130 frames)', desk, { fixed: 3, perMP: 2 }, 130, 85],
  ['a strong desktop, thirteen ROUGH seconds instead (35 ms on 260 frames = 20 a second)', desk, { fixed: 3, perMP: 2 }, 260, 35],
  ['a strong desktop, eleven rough seconds (35 ms on 220 frames)', desk, { fixed: 3, perMP: 2 }, 220, 35],
  ['a strong desktop, fifteen rough seconds (35 ms on 300 frames)', desk, { fixed: 3, perMP: 2 }, 300, 35],
  ['a strong desktop, seventeen rough seconds (35 ms on 340 frames): long enough for the regret', desk, { fixed: 3, perMP: 2 }, 340, 35],
  ['a strong phone, thirteen rough seconds (35 ms on 260 frames)', phone, { fixed: 4, perMP: 5, css: PHONE_CSS }, 260, 35],
  ['a middling laptop (holds rung 2), thirteen rough seconds (35 ms on 260 frames)', desk, { fixed: 5, perMP: 6 }, 260, 35],
];
for (const [what, { rungs, start }, spec, frames, ms] of tries) {
  const calm = device(spec), dev = device({ ...spec, hiccup: (n) => (n < frames ? ms : 0) });
  const now = watch(makePace, rungs, start, dev, 240), was = watch(oldPace, rungs, start, dev, 240, FLIGHT);
  console.log(`\n${what}\n  calm, it has ${rates(rungs, calm).join(' ')} frames a second up the rungs\n  old: ${show(rungs, was)}\n  new: ${show(rungs, now)}`);
  console.log(`  => ${now.rung < was.rung ? `NEW ENDS ${was.rung - now.rung} RUNG(S) LOWER THAN OLD, for good` : now.rung > was.rung ? 'new ends higher' : 'same rung'}`);
}
