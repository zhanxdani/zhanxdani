import { useEffect, useState } from 'react';
import { useStore } from '../state/store';
import { person } from '../content';
import { toggleMute } from '../audio/sound';
import { start } from '../game/delivery';
import { PHASES, useDay } from '../scene/daylight';
import { STAMPS, count } from '../loyalty/card';
import { PROTO, useProto, type ProtoGfx, type ProtoUi } from './proto';
import './phone.css';

/**
 * The phone's top bar, on trial in three shapes (see proto.ts). Each one replaces the name card and
 * the column of pills with something smaller, and folds the rest into a menu that drops down:
 *   a: a strip across the top, the name on the left, the clock and a menu button on the right;
 *   b: one tab in the middle that pulls a shade down over the top of the screen;
 *   c: a name chip on the left and three round buttons on the right, the last opening a short list.
 */
export function PhoneBar({ ui }: { ui: Exclude<ProtoUi, 'now'> }) {
  const scene = useStore((s) => s.phase === 'scene');
  const admin = useStore((s) => s.admin);
  const zone = useStore((s) => s.zone);
  const walk = useStore((s) => s.walk);
  const soundOn = useStore((s) => s.soundOn);
  const game = useStore((s) => s.game.status);
  const stamps = useStore((s) => s.stamps);
  const phase = useDay((s) => s.phase);
  const pick = useDay((s) => s.pick);
  const [open, setOpen] = useState(false);

  // the menu never outlives the screen it was opened on
  useEffect(() => { setOpen(false); }, [zone, walk, game, ui]);

  if (!scene || admin || zone || game !== 'idle') return null;

  const now = PHASES.find((p) => p.id === phase)!;
  const next = PHASES[(PHASES.indexOf(now) + 1) % PHASES.length];
  const set = useStore.getState().set;
  const act = (f: () => void) => () => { setOpen(false); f(); };
  const toggleWalk = act(() => set({ walk: !walk }));

  const clock = (
    <button className="pb-ic" onClick={() => pick(next.id)} aria-label={`Time of day: ${now.label}. Switch to ${next.label}`}>{now.icon}</button>
  );
  const sound = (
    <button className="pb-ic" onClick={toggleMute} aria-pressed={soundOn} aria-label={soundOn ? 'Mute the sound' : 'Turn the sound on'}>{soundOn ? '🔊' : '🔇'}</button>
  );
  const stop = <button className="pb-stop" onClick={toggleWalk}>✕ Stop walking</button>;
  const who = (
    <div className="pb-who">
      <b>{person.name}</b>
      <span>{person.title}</span>
    </div>
  );

  const rows = (
    <>
      <button className="pb-row" onClick={toggleWalk}><i aria-hidden>{walk ? '✕' : '🚶'}</i>{walk ? 'Stop walking' : 'Walk around'}</button>
      <button className="pb-row" onClick={act(start)}><i aria-hidden>🍕</i>Play delivery</button>
      <button className="pb-row" onClick={act(() => set({ cardOpen: true }))}><i aria-hidden>🎟</i>Loyalty card<small>{count(stamps, STAMPS)}/{STAMPS.length}</small></button>
    </>
  );
  const soundRow = (
    <button className="pb-row" onClick={toggleMute} aria-pressed={soundOn}><i aria-hidden>{soundOn ? '🔊' : '🔇'}</i>Sound<small>{soundOn ? 'on' : 'off'}</small></button>
  );
  const times = (
    <div className="pb-times" role="group" aria-label="Time of day">
      {PHASES.map((p) => (
        <button key={p.id} className={p.id === phase ? 'on' : ''} onClick={() => pick(p.id)} aria-pressed={p.id === phase}>
          <span aria-hidden>{p.icon}</span><small>{p.label}</small>
        </button>
      ))}
    </div>
  );
  const links = (
    <div className="pb-links">
      <a href="/cv">Plain CV</a>
      <a href={person.links.github} target="_blank" rel="noreferrer">GitHub</a>
      <a href={person.links.cvPdf} download>PDF</a>
    </div>
  );
  const veil = open && <div className="pb-veil" onClick={() => setOpen(false)} />;

  if (ui === 'a') {
    return (
      <div className="pb pb-a">
        {veil}
        <div className="pb-strip">
          {walk ? stop : who}
          {clock}
          <button className={`pb-ic ${open ? 'on' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu">{open ? '✕' : '☰'}</button>
        </div>
        {open && <div className="pb-drop">{rows}{soundRow}{times}{links}</div>}
      </div>
    );
  }

  if (ui === 'b') {
    return (
      <div className={`pb pb-b ${walk ? 'walking' : ''}`}>
        {veil}
        {open && (
          <div className="pb-shade">
            <p className="pb-about"><span>{person.title}</span>{person.location}</p>
            <div className="pb-tiles">{rows}{soundRow}</div>
            {times}
            {links}
          </div>
        )}
        <button className={`pb-tab ${open ? 'on' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open}>{person.name} <span aria-hidden>{open ? '▴' : '▾'}</span></button>
        {walk && !open && stop}
      </div>
    );
  }

  return (
    <div className="pb pb-c">
      {veil}
      {walk ? stop : who}
      <div className="pb-icons">
        {clock}
        {sound}
        <button className={`pb-ic ${open ? 'on' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-label="More">{open ? '✕' : '⋯'}</button>
      </div>
      {open && <div className="pb-drop">{rows}{links}</div>}
    </div>
  );
}

const UI_NAMES: [ProtoUi, string][] = [['now', '0'], ['a', 'A'], ['b', 'B'], ['c', 'C']];
const GFX_NAMES: [ProtoGfx, string][] = [['now', '1'], ['sharp', '2'], ['max', '3']];

/** The switch between the prototypes, with the resolution and frame rate the scene is running at. */
export function ProtoSwitch() {
  const mobile = useStore((s) => s.mobile);
  const { ui, gfx, dpr, set } = useProto();
  const [fps, setFps] = useState(0);
  const [folded, setFolded] = useState(false);

  useEffect(() => {
    let raf = 0, frames = 0, since = performance.now();
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      frames += 1;
      if (t - since >= 1000) { setFps(Math.round((frames * 1000) / (t - since))); frames = 0; since = t; }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  if (!PROTO) return null;
  if (folded) return <button className="proto proto-folded" onClick={() => setFolded(false)} aria-label="Show the prototype switch">⚙</button>;
  return (
    <div className="proto">
      <button className="proto-fold" onClick={() => setFolded(true)} aria-label="Hide the prototype switch">⚙ ‹</button>
      {mobile && (
        <>
          <small>вид</small>
          {UI_NAMES.map(([id, name]) => <button key={id} className={ui === id ? 'on' : ''} onClick={() => set({ ui: id })}>{name}</button>)}
        </>
      )}
      <small>граф.</small>
      {GFX_NAMES.map(([id, name]) => <button key={id} className={gfx === id ? 'on' : ''} onClick={() => set({ gfx: id })}>{name}</button>)}
      <output>×{dpr.toFixed(1)}<br />{fps} fps</output>
    </div>
  );
}
