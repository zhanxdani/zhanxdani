import { useEffect, useState, type MouseEvent } from 'react';
import { useStore } from '../state/store';
import { cvFile, person, zones } from '../content';
import { toggleMute } from '../audio/sound';
import { notOurs } from '../experience/park';
import { Crt } from './panels/Crt';
import { TimeUi } from './TimeUi';
import { CONTENT } from './panels/ZonePanels';
import { WalkUi } from './WalkUi';
import { GameUi } from './GameUi';
import { LoyaltyUi } from './LoyaltyUi';
import { PhoneBar } from './PhoneBar';
import { ProtoSwitch } from './ProtoSwitch';
import { SeatUi } from './SeatUi';
import { Tour } from '../tour/Tour';
import { PLACES } from '../scene/seat/places';
import { stepBack } from '../scene/seat/head';

/** A phone's bottom menu has room for one word a zone. */
const SHORT: Record<string, string> = { reactor: 'Oven', chef: 'Chef', datalab: 'Lab' };

/** A button that was pressed with the mouse would keep the focus, and with it the next Enter, which is meant for the place one has walked up to. */
const letGo = (e: MouseEvent) => {
  const b = (e.target as Element).closest('button');
  if (b && e.detail && b === document.activeElement && !b.closest('.tour')) b.blur();
};

/** Everything on top of the canvas: name card, nav, back, sound, toast, the landing glitch, and on a phone its own bar and panel. */
export function Hud() {
  const phase = useStore((s) => s.phase);
  const zone = useStore((s) => s.zone);
  const setZone = useStore((s) => s.setZone);
  const soundOn = useStore((s) => s.soundOn);
  const toast = useStore((s) => s.toast);
  const mobile = useStore((s) => s.mobile);
  const glitchAt = useStore((s) => s.glitchAt);
  const reduced = useStore((s) => s.reducedMotion);
  const walk = useStore((s) => s.walk);
  const playing = useStore((s) => s.game.status === 'playing');
  const driving = useStore((s) => s.driving);
  const seat = useStore((s) => s.seat);
  const focus = useStore((s) => s.focus);
  const tour = useStore((s) => s.tour);
  const [glitch, setGlitch] = useState(false);

  useEffect(() => {
    if (!glitchAt || reduced) return;
    setGlitch(true);
    const t = window.setTimeout(() => setGlitch(false), 320);
    return () => window.clearTimeout(t);
  }, [glitchAt, reduced]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey && !notOurs(e)) toggleMute();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const inScene = phase === 'scene' || phase === 'entering';
  const Content = zone ? CONTENT[zone] : null;
  const title = zone ? zones.find((z) => z.id === zone)!.label : '';

  return (
    <div className={`hud ${inScene ? 'show' : ''} ${mobile && zone ? 'sheet-open' : ''} ${walk && !zone ? 'walking' : ''} ${playing && !zone ? 'playing' : ''} ${driving && !zone ? 'driving' : ''} ${seat ? 'seated' : ''} ${tour ? 'touring' : ''} ${mobile ? 'phone' : ''}`} onClick={letGo}>
      <a className="skip" href="/cv">Skip to plain CV →</a>
      <a className="skip quick" href="/table">Quick view →</a>
      {/* first in the page, so every panel that opens lies over it */}
      <ProtoSwitch />
      {/* a phone gets the bar instead: PhoneBar */}
      {!mobile && (
        <div className="card">
          <img className="card-badge" src="/art/emblem.webp" alt="" width={44} height={44} />
          <div className="card-name">{person.name} <span className="dim">· {person.nickname}</span></div>
          <div className="card-title">{person.title}</div>
          <div className="card-meta">{person.location} · <a href={person.links.github} target="_blank" rel="noreferrer">GitHub</a> · <a href="/cv">CV</a> · <a href={person.links.cvPdf} download={cvFile}>PDF</a></div>
        </div>
      )}
      <TimeUi />
      <nav className="nav" aria-label="Zones">
        {zones.map((z) => (
          <button key={z.id} className={zone === z.id ? 'on' : ''} onClick={() => setZone(zone === z.id ? null : z.id)} title={z.hint} aria-label={z.label}>{mobile ? SHORT[z.id] ?? z.label : z.label}</button>
        ))}
      </nav>
      {!mobile && (
        <div className="corner">
          {zone && <button className="pill" onClick={seat ? stepBack : () => setZone(null)}>◀ {!seat ? 'Back' : focus ? 'Lean back' : PLACES[zone]!.leave}</button>}
          <button className="pill" onClick={toggleMute} aria-pressed={soundOn} title="Toggle sound (M)">{soundOn ? '🔊 Sound' : '🔇 Muted'}</button>
        </div>
      )}
      {mobile && zone && !seat && Content && (
        <div className="sheet">
          <Crt title={title} tone={zone === 'reactor' ? 'green' : 'amber'} onBack={() => setZone(null)}><Content key={zone} /></Crt>
        </div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
      {glitch && <div className="glitch" aria-hidden />}
      <SeatUi />
      <WalkUi />
      <GameUi />
      <LoyaltyUi />
      {mobile && <PhoneBar />}
      <p className="hint">{playing && !zone
        ? 'Take the pizza from the diner to the beam. Shift runs, Space hops over tumbleweeds, Esc quits.'
        : driving && !zone
        ? 'W and S are gas and brake, A and D steer, Space is the handbrake, H the horn. F gets you out.'
        : seat
        ? 'Drag to look around, or use the arrows. Press anything with a dot. Esc goes back.'
        : walk && !zone
        ? 'Walk with WASD or the arrows, drag to look. Shift runs, Space hops, E opens, F drives the car, Esc stops.'
        : 'Drag to look around, or press the signpost. G walks around, and scrolling on takes the tour.'}</p>
      <Tour />
    </div>
  );
}
