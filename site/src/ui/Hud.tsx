import { useEffect, useState } from 'react';
import { useStore } from '../state/store';
import { cvFile, person, zones } from '../content';
import { toggleMute } from '../audio/sound';
import { typing } from '../lib/typing';
import { Crt } from './panels/Crt';
import { TimeUi } from './TimeUi';
import { CONTENT } from './panels/ZonePanels';
import { WalkUi } from './WalkUi';
import { GameUi } from './GameUi';
import { LoyaltyUi } from './LoyaltyUi';
import { PhoneBar } from './PhoneBar';
import { ProtoSwitch } from './ProtoSwitch';
import { SeatUi } from './SeatUi';
import { PLACES } from '../scene/seat/places';
import { stepBack } from '../scene/seat/head';

/** A phone's bottom menu has room for one word a zone. */
const SHORT: Record<string, string> = { reactor: 'Oven', chef: 'Chef', datalab: 'Lab' };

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
  const [glitch, setGlitch] = useState(false);

  useEffect(() => {
    if (!glitchAt || reduced) return;
    setGlitch(true);
    const t = window.setTimeout(() => setGlitch(false), 320);
    return () => window.clearTimeout(t);
  }, [glitchAt, reduced]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey && !typing(e.target)) toggleMute();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const inScene = phase === 'scene' || phase === 'entering';
  const Content = zone ? CONTENT[zone] : null;
  const title = zone ? zones.find((z) => z.id === zone)!.label : '';

  return (
    <div className={`hud ${inScene ? 'show' : ''} ${mobile && zone ? 'sheet-open' : ''} ${walk && !zone ? 'walking' : ''} ${playing && !zone ? 'playing' : ''} ${driving && !zone ? 'driving' : ''} ${seat ? 'seated' : ''} ${mobile ? 'phone' : ''}`}>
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
        ? 'Pizza from the diner to the beam · Shift to run · Space to hop tumbleweeds · Esc to quit'
        : driving && !zone
        ? 'W and S for gas and brake · A and D to steer · Space is the handbrake · H for the horn · F to get out'
        : seat
        ? 'Drag to look around, or use the arrows · press anything with a dot · Esc to go back'
        : walk && !zone
        ? 'WASD or arrows to walk · Shift to run · Space to hop · drag to look · E to open · F to drive the car · Esc to stop'
        : 'Drag to look around · click the signpost · G to walk around · Esc to go back'}</p>
    </div>
  );
}
