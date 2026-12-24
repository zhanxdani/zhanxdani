import { useEffect, useRef } from 'react';
import { useStore } from '../state/store';
import { zones, type ZoneId } from '../content';
import { play } from '../audio/sound';
import { input } from '../scene/walk/walk';
import { enterCar, honk, leaveCar } from '../scene/drive/drive';
import { petCat } from '../easter/Cat';
import { PLACES } from '../scene/seat/places';
import { DriveUi } from './DriveUi';
import { pressing } from '../lib/typing';
import { notOurs } from '../experience/park';
import { TOUCH } from '../lib/capability';

const MOVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
/** Opens a zone the courier stands at: where there is a place to take, that is what one walks up to it for. */
const enter = (z: ZoneId) => { const s = useStore.getState(); if (PLACES[z]) s.sit(z); else s.setZone(z); };

/** The thumb stick: a pad that reports how far, and which way, the thumb is from its middle. */
function Stick() {
  const pad = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const id = useRef<number | null>(null);
  useEffect(() => () => { input.jx = input.jy = 0; }, []);

  const steer = (e: React.PointerEvent) => {
    const r = pad.current!.getBoundingClientRect();
    const reach = r.width / 2 - 20;
    let x = (e.clientX - (r.left + r.width / 2)) / reach, y = (e.clientY - (r.top + r.height / 2)) / reach;
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    input.jx = x;
    input.jy = -y;
    knob.current!.style.transform = `translate(${x * reach}px, ${y * reach}px)`;
  };
  const down = (e: React.PointerEvent) => { id.current = e.pointerId; pad.current!.setPointerCapture(e.pointerId); steer(e); };
  const move = (e: React.PointerEvent) => { if (e.pointerId === id.current) steer(e); };
  const up = (e: React.PointerEvent) => {
    if (e.pointerId !== id.current) return;
    id.current = null;
    input.jx = input.jy = 0;
    knob.current!.style.transform = '';
  };
  return (
    <div ref={pad} className="stick" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-hidden>
      <div ref={knob} className="stick-knob" />
    </div>
  );
}

/**
 * Walk mode's controls: the keys, the toggle in the corner, the "open" prompt when the courier
 * is standing at a zone, and a thumb stick on touch screens. The moving itself is in scene/walk.
 */
export function WalkUi() {
  const phase = useStore((s) => s.phase);
  const zone = useStore((s) => s.zone);
  const walk = useStore((s) => s.walk);
  const near = useStore((s) => s.near);
  const admin = useStore((s) => s.admin);
  const mobile = useStore((s) => s.mobile);
  const idle = useStore((s) => s.game.status === 'idle');
  const driving = useStore((s) => s.driving);
  const nearCar = useStore((s) => s.nearCar);
  const nearCat = useStore((s) => s.nearCat);
  const catFriend = useStore((s) => s.catFriend);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = useStore.getState();
      if (s.admin || s.phase !== 'scene' || e.metaKey || e.ctrlKey || e.altKey || notOurs(e)) return;
      // (a button that has the focus is pressed by the browser)
      if (s.cardOpen || (/^(Space|Enter)$/.test(e.code) && pressing(e.target))) return;
      if (e.code === 'KeyG' && !e.repeat) { play('tap'); s.set({ walk: !s.walk }); return; }
      if (!s.walk || s.zone) return;
      if (MOVE.has(e.code)) { input.keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); }
      else if (e.code === 'KeyF' && !e.repeat) { if (s.driving) leaveCar(); else if (s.nearCar) enterCar(); }
      else if (s.driving) {
        // at the wheel the space bar is the handbrake, and H the horn
        if (e.code === 'Space') { input.keys.add('Space'); e.preventDefault(); }
        else if (e.code === 'KeyH' && !e.repeat) honk();
      }
      else if (e.code === 'Space') { input.jump = true; e.preventDefault(); }
      else if (e.code === 'KeyE' && s.nearCat && !e.repeat) petCat();
      // a delivery shift keeps the zones shut: E is not for reading while the clock runs
      else if ((e.code === 'KeyE' || e.code === 'Enter') && s.near && !e.repeat && s.game.status === 'idle' && !s.game.atPickup) { play('tap'); enter(s.near); }
    };
    const up = (e: KeyboardEvent) => input.keys.delete(e.code);
    const drop = () => input.keys.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', drop);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', drop);
    };
  }, []);

  if (phase !== 'scene' || admin) return null;
  const roaming = walk && !zone && !driving;
  const zoneOffer = roaming && !!near && idle;
  const offer = near && (PLACES[near]?.invite ?? `Open ${zones.find((z) => z.id === near)!.label}`);
  return (
    <>
      {/* on a phone the way in is in the bar's menu, and the way out is the bar's red button */}
      {!mobile && (
        <button className={`pill walk-toggle ${walk ? 'on' : ''}`} onClick={() => useStore.getState().set({ walk: !walk })} aria-pressed={walk} title="Walk around (G)">
          {walk ? '✕ Stop walking' : '🚶 Walk around'}
        </button>
      )}
      {zoneOffer && (
        <button className="walk-open" onClick={() => enter(near)}>
          {!TOUCH && <kbd>E</kbd>} {offer}
        </button>
      )}
      {roaming && nearCar && idle && (
        <button className={`walk-open ${zoneOffer ? 'second' : ''}`} onClick={enterCar}>
          {!TOUCH && <kbd>F</kbd>} Drive the car
        </button>
      )}
      {roaming && nearCat && !zoneOffer && !nearCar && (
        <button className="walk-open" onClick={petCat}>
          {!TOUCH && <kbd>E</kbd>} {catFriend ? 'Pet Schrödinger' : 'Pet the cat'}
        </button>
      )}
      <DriveUi />
      {walk && !zone && driving && (TOUCH || mobile) && <Stick />}
      {roaming && (TOUCH || mobile) && (
        <>
          <Stick />
          <button className="walk-jump" onPointerDown={() => { input.jump = true; }} aria-label="Jump">⤒</button>
        </>
      )}
    </>
  );
}
