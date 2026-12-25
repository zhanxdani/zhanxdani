/**
 * Does the count of slow readings survive being away (tab hidden, or back at the table)? Run: node probe-away.mjs
 * A strong desktop, 60 a second. Three slow seconds (30 a second) in its second minute: not enough for a move.
 * Then the visitor is away for a minute (frames unseen), and the first second after coming back is slow once more.
 */
import { makePace, oldPace, desk } from './lib.mjs';
const rep = (dt, seconds, seen = true) => Array.from({ length: Math.round(seconds / dt) }, () => [dt, seen]);
const run = (title, make, frames) => { const judge = make(desk.rungs, desk.start); const moves = []; let t = 0; for (const [dt, seen] of frames) { t += dt; const next = judge.frame(dt, seen); if (next != null) moves.push([+t.toFixed(1), next]); } console.log(`${title}: moves ${JSON.stringify(moves)}, ends on rung ${judge.rung}`); };
const away = rep(1 / 60, 60, false);
for (const [name, make] of [['new', makePace], ['old', oldPace]]) {
  run(`${name}: 60 s fine, 3.2 slow seconds, fine for 60 s (never away)`, make, [...rep(1 / 60, 60), ...rep(1 / 30, 3.2), ...rep(1 / 60, 60)]);
  run(`${name}: 60 s fine, 3.2 slow seconds, AWAY for a minute, 1.9 slow seconds on coming back, then fine`, make, [...rep(1 / 60, 60), ...rep(1 / 30, 3.2), ...away, ...rep(1 / 30, 1.9), ...rep(1 / 60, 60)]);
  run(`${name}: 60 s fine, AWAY for a minute, 1.9 slow seconds on coming back, then fine`, make, [...rep(1 / 60, 60), ...away, ...rep(1 / 30, 1.9), ...rep(1 / 60, 60)]);
}
