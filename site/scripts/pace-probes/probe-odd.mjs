/**
 * Odd frame times handed straight to the judge: NaN, Infinity, zero, negative; frames that straddle a second;
 * ladders of one and two rungs; a start on rung 0. Run: node probe-odd.mjs
 */
import { makePace, ladder, span, desk, phone } from './lib.mjs';

const run = (title, rungs, start, frames, known) => {
  const judge = makePace(rungs, start, known); const moves = []; let t = 0, threw = null;
  try { for (const [dt, seen = true] of frames) { t += Number.isFinite(dt) && dt > 0 ? dt : 0; const next = judge.frame(dt, seen); if (next != null) moves.push([+t.toFixed(1), next]); } } catch (e) { threw = e; }
  console.log(`${title}: moves ${JSON.stringify(moves)}, ends on ${judge.rung}, band ${judge.least}..${judge.most}${threw ? `, THREW ${threw}` : ''}`);
  return judge;
};
const rep = (dt, seconds, seen = true) => Array.from({ length: Math.round(seconds / dt) }, () => [dt, seen]);

// one odd frame in an otherwise fine run on a 120 Hz machine, then 45 a second (slow on a fast screen, fine on a plain one)
for (const odd of [NaN, Infinity, 0, -0.5, -5]) run(`120 Hz fine for 20 s, one frame of ${odd}, then 45 a second for 30 s`, desk.rungs, desk.start, [...rep(1 / 120, 20), [odd], ...rep(1 / 45, 30)]);
run('120 Hz fine for 20 s, then 45 a second for 30 s (no odd frame)', desk.rungs, desk.start, [...rep(1 / 120, 20), ...rep(1 / 45, 30)]);
// a NaN in the very first seconds: does "early" still end?
run('a NaN as the third frame, then 20 a second for 30 s', desk.rungs, desk.start, [...rep(1 / 60, 0.05), [NaN], ...rep(1 / 20, 30)]);
// zero-length frames only: nothing can ever be read (and the list of frames grows)
{ const judge = makePace(desk.rungs, desk.start); for (let i = 0; i < 200000; i++) judge.frame(0, true); console.log('200000 frames of zero length: no move, no throw; ends on', judge.rung); }
// frames that straddle a second: 1.2, 1.2, 0.9, again and again (never three long ones in a row, never a full window)
run('frames of 1.2, 1.2, 0.9 s for five minutes', desk.rungs, desk.start, Array.from({ length: 270 }, (_, i) => [i % 3 === 2 ? 0.9 : 1.2]));
run('frames of 1.2 s and 0.5 s in turn for five minutes', desk.rungs, desk.start, Array.from({ length: 350 }, (_, i) => [i % 2 ? 0.5 : 1.2]));
run('frames of 1.01 s for one minute', desk.rungs, desk.start, rep(1.01, 60));
run('frames of exactly 1 s for one minute', desk.rungs, desk.start, rep(1, 60));
// ladders of one rung, of two; a start at 0
const one = span(1, 1, 4), two = ladder(false, 1);
run('one rung, 10 a second for a minute', one.rungs, one.start, rep(0.1, 60));
run('one rung, 10 a second for a minute, told 30..30', one.rungs, one.start, rep(0.1, 60), [30, 30]);
run('two rungs, start 0 (not what the site does), 30 a second for a minute', two.rungs, 0, rep(1 / 30, 60));
run('two rungs, 30 a second for a minute', two.rungs, two.start, rep(1 / 30, 60));
run('two rungs, 30 a second for a minute, then 60 for a minute', two.rungs, two.start, [...rep(1 / 30, 60), ...rep(1 / 60, 60)]);
// unseen frames between slow readings: does the count of slow readings survive being away?
run('desk: 3 slow seconds (30 a second) at second 20, a minute unseen, then ONE slow second, then fine', desk.rungs, desk.start, [...rep(1 / 60, 20), ...rep(1 / 30, 3.05), ...rep(1 / 60, 60, false), ...rep(1 / 30, 1.05), ...rep(1 / 60, 30)]);
run('desk: 1 plainly slow second at second 3, a minute unseen, then ONE plainly slow second (10 a second), then fine', desk.rungs, desk.start, [...rep(1 / 60, 2.02), ...rep(0.1, 1), ...rep(1 / 60, 60, false), ...rep(0.1, 1.2), ...rep(1 / 60, 60)]);
// readings right at the edges
for (const fps of [37.9, 38, 38.1, 55, 55.1, 34.4, 34.6, 24.1, 23.9]) run(`desk told 30..30, steady ${fps} a second for 40 s`, desk.rungs, desk.start, rep(1 / fps, 40), [30, 30]);
