import { useState } from 'react';
import { useStore } from '../state/store';
import { cvFile, person, tourText } from '../content';
import { toggleMute } from '../audio/sound';
import { start } from '../game/delivery';
import { PHASES, useDay } from '../scene/daylight';
import { STAMPS, count } from '../loyalty/card';
import { PLACES } from '../scene/seat/places';
import { stepBack } from '../scene/seat/head';
import { begin } from '../tour/tour';
import './phone.css';

/**
 * The top of the screen on a phone: a small chip with the name on the left, and on the right
 * three round buttons for the hour of the day, the sound, and a short menu with everything else
 * (walking, the delivery game, the loyalty card, the ways to the CV). A desktop has the room to
 * lay all of that out; a phone does not, and the diner is what the screen is for.
 */
export function PhoneBar() {
  const scene = useStore((s) => s.phase === 'scene');
  const admin = useStore((s) => s.admin);
  const zone = useStore((s) => s.zone);
  const walk = useStore((s) => s.walk);
  const seat = useStore((s) => s.seat);
  const focus = useStore((s) => s.focus);
  const soundOn = useStore((s) => s.soundOn);
  const game = useStore((s) => s.game.status);
  const stamps = useStore((s) => s.stamps);
  const stop = useStore((s) => s.stop);
  const phase = useDay((s) => s.phase);
  const pick = useDay((s) => s.pick);
  const [open, setOpen] = useState(false);
  // a stamp earned since the menu was last opened puts a dot on its button
  const [seen, setSeen] = useState(stamps.length);

  if (!scene || admin) return null;

  // an open zone or a running shift leaves only what cannot wait: the sound, and the clock
  const free = !zone && game === 'idle';
  const shown = open && free;
  const now = PHASES.find((p) => p.id === phase)!;
  const next = PHASES[(PHASES.indexOf(now) + 1) % PHASES.length];
  const set = useStore.getState().set;
  const act = (f: () => void) => () => { setOpen(false); f(); };
  const toggleWalk = act(() => set({ walk: !walk }));
  const toggleMenu = () => { setOpen(!shown); setSeen(stamps.length); };

  return (
    <div className={`pb ${game === 'playing' ? 'playing' : ''}`}>
      {shown && <div className="pb-veil" onClick={() => setOpen(false)} />}
      {seat && zone && <button className="pb-stop" onClick={stepBack}>◀ {focus ? 'Lean back' : PLACES[zone]!.leave}</button>}
      {free && (walk
        ? <button className="pb-stop" onClick={toggleWalk}>✕ Stop walking</button>
        : (
          <div className="pb-who">
            <b>{person.name}</b>
            <span>{person.title}</span>
          </div>
        ))}
      <div className="pb-icons">
        {game !== 'playing' && (
          <button className="pb-ic" onClick={() => pick(next.id)} aria-label={`Time of day: ${now.label}. Switch to ${next.label}`}>{now.icon}</button>
        )}
        <button className="pb-ic" onClick={toggleMute} aria-pressed={soundOn} aria-label={soundOn ? 'Mute the sound' : 'Turn the sound on'}>{soundOn ? '🔊' : '🔇'}</button>
        {free && (
          <button className={`pb-ic ${shown ? 'on' : ''} ${!shown && stamps.length > seen ? 'fresh' : ''}`} onClick={toggleMenu} aria-expanded={shown} aria-label="More">{shown ? '✕' : '⋯'}</button>
        )}
      </div>
      {shown && (
        <div className="pb-drop">
          <button className="pb-row" onClick={act(() => begin())}><i aria-hidden>🚗</i>{stop ? tourText.resume : tourText.begin}<small>1 min</small></button>
          <button className="pb-row" onClick={toggleWalk}><i aria-hidden>{walk ? '✕' : '🚶'}</i>{walk ? 'Stop walking' : 'Walk around'}</button>
          <button className="pb-row" onClick={act(start)}><i aria-hidden>🍕</i>Play delivery</button>
          <button className="pb-row" onClick={act(() => set({ cardOpen: true }))}><i aria-hidden>🎟</i>Loyalty card<small>{count(stamps, STAMPS)}/{STAMPS.length}</small></button>
          <a className="pb-row" href="/table"><i aria-hidden>📋</i>Quick view<small>résumé</small></a>
          <div className="pb-links">
            <a href="/cv">Plain CV</a>
            <a href={person.links.github} target="_blank" rel="noreferrer">GitHub</a>
            <a href={person.links.cvPdf} download={cvFile}>PDF</a>
          </div>
        </div>
      )}
    </div>
  );
}
