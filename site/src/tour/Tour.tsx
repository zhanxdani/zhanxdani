import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { play } from '../audio/sound';
import { tourText } from '../content';
import { usePark } from '../experience/park';
import { pressing, typing } from '../lib/typing';
import { day } from '../scene/daylight';
import { useStore } from '../state/store';
import { Card } from './Cards';
import { makeScroll, within, type Scroll } from './scroll';
import { STOPS } from './stops';
import { MINUTE, begin, journey, leave, shown, tour, upright } from './tour';
import './tour.css';

const LAST = STOPS.length - 1;
/** What a stop is called on the road. */
const NAMES = STOPS.map((s) => tourText[s.id].name);

const KEY = 'zp.tour';
/** Nobody is asked twice. Where nothing can be kept, they are asked again on the next visit. */
const asked = () => { try { return localStorage.getItem(KEY) !== null; } catch { return false; } };
const remember = () => { try { localStorage.setItem(KEY, '1'); } catch { /* see above */ } };
/** `?tour` sets off by itself, once. */
let wanted = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('tour');

/** The one-minute tour as it lies over the picture; the camera's side of it is in tour.ts. Newcomers are invited to it, later it waits behind a button. */
export function Tour() {
  const scene = useStore((s) => s.phase === 'scene');
  const on = useStore((s) => s.tour);
  const free = useStore((s) => !s.zone && !s.walk && !s.driving && !s.admin && !s.cardOpen && s.game.status === 'idle');
  const mobile = useStore((s) => s.mobile);
  const stop = useStore((s) => s.stop);
  const [invited, setInvited] = useState(asked);
  if (on && !invited) setInvited(true);
  useEffect(() => { if (on) remember(); }, [on]);
  useEffect(() => { if (scene && wanted) { wanted = false; begin(0); } }, [scene]);

  if (on) return <Ride />;
  if (!scene || !free) return null;
  const go = () => begin();
  // (a phone has it in its menu: ui/PhoneBar.tsx)
  if (invited) return mobile ? null : <button className="pill tour-start" onClick={go}>{stop ? tourText.resume : tourText.begin}</button>;
  return (
    <aside className="tour-invite">
      <h2>{tourText.invite}</h2>
      <p>{tourText.inviteText}</p>
      <button className="tour-go" onClick={go}><Car />{tourText.begin}</button>
      <button className="tour-no" aria-label="Not now" onClick={() => { remember(); setInvited(true); }}><Cross /></button>
    </aside>
  );
}

function Ride() {
  const root = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), road = useRef<HTMLDivElement>(null), car = useRef<HTMLDivElement>(null);
  const scroll = useRef<Scroll>(null);
  const stop = useStore((s) => s.stop);
  const calm = useStore((s) => s.reducedMotion);
  const [playing, setPlaying] = useState(false);

  useLayoutEffect(() => {
    const el = box.current!, cards = [...stage.current!.querySelectorAll<HTMLElement>('.tour-card')];
    const hand = () => setPlaying(false);
    // (a finger on the button that stops it is about to press that: stopped already, it would go on again)
    const s = (scroll.current = makeScroll(el, calm, (e) => { if (e.type !== 'touchstart' || !(e.target as Element).closest('.tour-play')) hand(); }));
    const drawn = cards.map(() => -1), drive = (to: number) => car.current!.style.setProperty('--at', to.toFixed(5));
    let driven = tour.at / LAST, back = false, dark = -1, before = performance.now();
    drive(driven);

    tour.go = (i) => s.go(within(i));
    tour.draw = () => {
      cards.forEach((c, i) => {
        const much = Math.round(shown(i) * 1000) / 1000;
        if (much === drawn[i]) return;
        drawn[i] = much;
        c.style.setProperty('--on', String(much));
        c.classList.toggle('on', much > 0.6);
      });
      // the car goes along with the camera; after a leap it has some way to catch up
      const now = performance.now(), dt = Math.min(0.1, (now - before) / 1000), gap = tour.at / LAST - driven;
      before = now;
      if (Math.abs(gap) > 1e-5) {
        driven += calm ? gap : Math.sign(gap) * Math.min(Math.abs(gap), 0.9 * dt);
        if (Math.abs(gap) > 4e-4) back = gap < 0;
        drive(driven);
        car.current!.classList.toggle('back', back);
      }
      if (day.night !== dark) car.current!.style.setProperty('--dark', (dark = day.night).toFixed(2));
    };

    // what each card leaves free of the picture, and with it where its stop has to be seen from
    const measure = () => {
      const { clientWidth: w, clientHeight: h } = stage.current!, tall = upright(w, h), look = root.current!.classList;
      look.toggle('tall', tall);
      look.toggle('small', tall || h < 520);
      const strip = road.current!.getBoundingClientRect();
      // (upright, the sound button hangs under the road; a phone has none)
      const under = Math.max(strip.bottom, document.querySelector('.hud .corner')?.getBoundingClientRect().bottom ?? 0);
      // a text from the console may be longer than there is room for: then it is set in smaller letters
      const tooLong = (c: HTMLElement) => (tall ? c.offsetTop < under + 8 : c.offsetHeight > strip.top - 16);
      for (const c of cards) c.style.removeProperty('--fit');
      for (const c of cards.filter(tooLong)) for (let fit = 0.95; fit > 0.5 && tooLong(c); fit -= 0.05) c.style.setProperty('--fit', fit.toFixed(2));
      cards.forEach((c, i) => {
        const left = c.offsetLeft, { side } = STOPS[i];
        tour.room[i] = tall
          ? { left: 0, right: 1, top: strip.bottom / h, bottom: c.offsetTop / h }
          : { left: side === 'left' ? (left + c.offsetWidth) / w : 0, right: side === 'right' ? left / w : 1, top: 0, bottom: strip.top / h };
      });
      tour.fresh = true;
      s.keep();
    };
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    for (const c of cards) watch.observe(c);
    measure();
    el.focus({ preventScroll: true });

    // all keys are the tour's while it is on: the ones that lead on, and the rest so that nothing else happens
    const onKey = (e: KeyboardEvent) => {
      if (usePark.getState().parked || e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (e.key === 'Tab' && !e.shiftKey && e.target === el) {
        // the cards stand one behind the other: from the tour itself Tab would lead to the first of them, and not to the one in front
        e.preventDefault();
        (cards[s.aim()].querySelector<HTMLElement>('a, button') ?? road.current!.querySelector('button')!).focus({ preventScroll: true });
        return;
      }
      if (['Tab', 'Enter', 'Shift', 'm', 'M'].includes(e.key) || (e.key === ' ' && pressing(e.target))) return;
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); play('tap'); leave(); return; }
      const i = s.aim(), next = i + 1, last = i - 1;
      const to = { ArrowDown: next, ArrowRight: next, PageDown: next, ' ': e.shiftKey ? last : next, ArrowUp: last, ArrowLeft: last, PageUp: last, Home: 0, End: LAST }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      hand();
      tour.go(to);
    };
    // whoever goes from link to link gets the cards along with them
    const onFocus = (e: FocusEvent) => {
      const i = cards.findIndex((c) => c.contains(e.target as Node));
      if (i >= 0 && i !== s.aim()) { hand(); tour.go(i); }
    };
    const onPoint = (e: PointerEvent) => { if (e.pointerType === 'mouse') { tour.sway.x = (e.clientX / window.innerWidth) * 2 - 1; tour.sway.y = (e.clientY / window.innerHeight) * 2 - 1; } };
    const onHide = () => { if (document.hidden) hand(); };
    const parked = usePark.subscribe((p) => { if (p.parked) hand(); }), held = stage.current!, whole = root.current!;
    window.addEventListener('keydown', onKey, { capture: true });
    window.addEventListener('pointermove', onPoint, { passive: true });
    document.addEventListener('visibilitychange', onHide);
    held.addEventListener('focusin', onFocus);
    return () => {
      window.removeEventListener('keydown', onKey, { capture: true });
      window.removeEventListener('pointermove', onPoint);
      document.removeEventListener('visibilitychange', onHide);
      held.removeEventListener('focusin', onFocus);
      parked();
      watch.disconnect();
      s.end();
      tour.go = tour.draw = () => {};
      // the keyboard goes on from the button that leads back here
      if (whole.contains(document.activeElement)) requestAnimationFrame(() => document.querySelector<HTMLElement>('.tour-start')?.focus({ preventScroll: true }));
    };
  }, [calm]);

  // by itself: every card stays for as long as it takes to read it, and all of it takes a minute
  useEffect(() => {
    if (!playing) return;
    const words = [...stage.current!.querySelectorAll<HTMLElement>('.tour-card')].map((c) => 12 + c.innerText.trim().split(/\s+/).length);
    const each = (MINUTE - STOPS.slice(1).reduce((sum, _, i) => sum + journey(i + 1), 0)) / words.reduce((a, b) => a + b);
    let timer = 0;
    const next = () => {
      const i = scroll.current!.aim() + 1;
      if (i > LAST) { setPlaying(false); return; }
      scroll.current!.go(i);
      timer = window.setTimeout(next, (journey(i) + words[i] * each) * 1000);
    };
    if (scroll.current!.aim() === LAST) tour.go(0);
    timer = window.setTimeout(next, words[scroll.current!.aim()] * each * 1000);
    return () => window.clearTimeout(timer);
  }, [playing]);

  /** The car can be taken by hand, too. */
  const take = (e: React.PointerEvent<HTMLDivElement>) => {
    const lane = e.currentTarget.parentElement!.getBoundingClientRect(), to = (x: number) => scroll.current!.drag(within(((x - lane.left) / lane.width) * LAST));
    if (e.type === 'pointerdown') { e.currentTarget.setPointerCapture(e.pointerId); setPlaying(false); to(e.clientX); }
    else if (e.currentTarget.hasPointerCapture(e.pointerId)) { if (e.type === 'pointermove') to(e.clientX); else scroll.current!.drop(); }
  };

  return (
    <div className="tour" ref={root}>
      <div className="tour-scroll" ref={box} tabIndex={0} role="region" aria-label="Tour of the diner">
        <div className="tour-track" style={{ '--n': LAST } as React.CSSProperties}>
          {STOPS.map((s, i) => <i key={s.id} className="tour-snap" style={{ '--i': i } as React.CSSProperties} />)}
          <div className="tour-stage" ref={stage}>
            {STOPS.map((s) => (
              <section key={s.id} className={`tour-card slip-${s.id} ${s.side}`} data-stop={s.id} aria-labelledby={`tour-${s.id}`}><Card id={s.id} /></section>
            ))}
            <div className="tour-road" ref={road}>
              <button className="tour-play" aria-pressed={playing} aria-label="Let the tour go by itself" title={playing ? 'Stop here' : 'Let it go by itself'} onClick={() => setPlaying(!playing)}>
                <svg viewBox="0 0 20 20" aria-hidden><path d={playing ? 'M5 3h4v14H5zM11 3h4v14h-4z' : 'M5 2.5v15L17.5 10z'} /></svg>
              </button>
              <div className="road">
                <div className="road-lane">
                  <ol>
                    {STOPS.map((s, i) => (
                      <li key={s.id} style={{ '--i': i / LAST } as React.CSSProperties}>
                        <button className={i === stop ? 'on' : ''} aria-current={i === stop ? 'step' : undefined} onClick={() => { setPlaying(false); tour.go(i); }}><span>{NAMES[i]}</span></button>
                      </li>
                    ))}
                  </ol>
                  <div className="road-car" ref={car} aria-hidden onPointerDown={take} onPointerMove={take} onPointerUp={take} onPointerCancel={take}><Car /></div>
                </div>
              </div>
              <button className="tour-leave" title="Leave the tour (Esc)" aria-label="Leave the tour" onClick={() => leave()}><Cross /></button>
            </div>
          </div>
        </div>
      </div>
      <p className="tour-said" aria-live="polite">{`${NAMES[stop]}, stop ${stop + 1} of ${LAST + 1}`}</p>
    </div>
  );
}

const Cross = () => <svg viewBox="0 0 20 20" aria-hidden><path d="M4 4l12 12M16 4L4 16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>;

/** The delivery car from the side, as it would look on a matchbox. */
const Wheel = ({ x }: { x: number }) => (
  <g className="car-wheel" style={{ transformOrigin: `${x}px 21px` }}>
    <circle cx={x} cy="21" r="5" fill="#1d1512" /><circle cx={x} cy="21" r="3.5" fill="#fbf1d8" /><circle cx={x} cy="21" r="2" fill="#b9b2a4" /><path d={`M${x - 2} 21h4M${x} 19v4`} stroke="#6b645a" strokeWidth="0.8" />
  </g>
);
function Car() {
  return (
    <svg className="car" viewBox="0 0 64 27" aria-hidden>
      <defs><linearGradient id="car-beam"><stop stopColor="#ffe6a0" stopOpacity="0.85" /><stop offset="1" stopColor="#ffe6a0" stopOpacity="0" /></linearGradient></defs>
      <path className="car-beam" d="M61 14.5L104 5V27H61z" fill="url(#car-beam)" />
      <path d="M38 12L33.5 4.5" stroke="#dcebe8" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M24 12V8.5q0-1.5 1.5-1.5H28l1.5 5z" fill="#f4e7c5" />
      <rect x="7" y="7.6" width="12" height="3.2" rx="0.6" fill="#e9d3a4" stroke="#a9824a" strokeWidth="0.6" />
      <path d="M3 20.5V14q1-3.2 6-3.2h13.5q1 2.4 3.5 2.4h9.5l2-2h15.5q7 0.4 8 4.3v5z" fill="#c22a20" />
      <path d="M4.5 16.4H60" stroke="#fbf1d8" strokeWidth="1.5" />
      <path d="M1.5 20.8h61" stroke="#cfc8ba" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="60" cy="14.6" r="1.7" fill="#fff0bd" />
      <Wheel x={14} /><Wheel x={49} />
    </svg>
  );
}
