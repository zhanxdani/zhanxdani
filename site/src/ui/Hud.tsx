import { useEffect, useState } from 'react';
import { useStore } from '../state/store';
import { person, zones } from '../content';
import { toggleMute } from '../audio/sound';
import { Crt } from './panels/Crt';
import { TimeUi } from './TimeUi';
import { CONTENT } from './panels/ZonePanels';
import { WalkUi } from './WalkUi';
import { GameUi } from './GameUi';
import { LoyaltyUi } from './LoyaltyUi';
import { PhoneBar, ProtoSwitch } from './PhoneBar';
import { useProto } from './proto';

/** What the phone layouts on trial put in the bottom menu: a picture and a one-word name for each zone. */
const NAV: Record<string, [string, string]> = { menu: ['🍕', 'Menu'], reactor: ['⚛️', 'Oven'], chef: ['🤖', 'Chef'], datalab: ['📊', 'Lab'], about: ['👤', 'About'], delivery: ['🛵', 'Delivery'] };

/** Everything on top of the canvas: name card, nav, back, sound, toast, the landing glitch, the phone panel. */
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
  const ui = useProto((s) => s.ui);
  const pv = mobile && ui !== 'now' ? ui : null;
  const [glitch, setGlitch] = useState(false);

  useEffect(() => {
    if (!glitchAt || reduced) return;
    setGlitch(true);
    const t = window.setTimeout(() => setGlitch(false), 320);
    return () => window.clearTimeout(t);
  }, [glitchAt, reduced]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey && !(t && /^(INPUT|TEXTAREA)$/.test(t.tagName))) toggleMute();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const inScene = phase === 'scene' || phase === 'entering';
  const Content = zone ? CONTENT[zone] : null;
  const title = zone ? zones.find((z) => z.id === zone)!.label : '';

  return (
    <div className={`hud ${inScene ? 'show' : ''} ${mobile && zone ? 'sheet-open' : ''} ${walk && !zone ? 'walking' : ''} ${playing && !zone ? 'playing' : ''} ${driving && !zone ? 'driving' : ''} ${pv ? `pv pv-${pv}` : ''}`}>
      <a className="skip" href="/cv">Skip to plain CV →</a>
      {/* first in the page, so every panel that opens lies over it */}
      <ProtoSwitch />
      <div className="card">
        <img className="card-badge" src="/art/emblem.webp" alt="" width={44} height={44} />
        <div className="card-name">{person.name} <span className="dim">· {person.nickname}</span></div>
        <div className="card-title">{person.title}</div>
        <div className="card-meta">{person.location} · <a href={person.links.github} target="_blank" rel="noreferrer">GitHub</a> · <a href="/cv">CV</a> · <a href={person.links.cvPdf} download>PDF</a></div>
      </div>
      <TimeUi />
      <nav className="nav" aria-label="Zones">
        {zones.map((z) => (
          <button key={z.id} className={zone === z.id ? 'on' : ''} onClick={() => setZone(zone === z.id ? null : z.id)} title={z.hint} aria-label={z.label}>
            <span className="nav-ic" aria-hidden>{NAV[z.id][0]}</span><span className="nav-full">{z.label}</span><span className="nav-short" aria-hidden>{NAV[z.id][1]}</span>
          </button>
        ))}
      </nav>
      <div className="corner">
        {zone && <button className="pill" onClick={() => setZone(null)}>◀ Back</button>}
        <button className="pill" onClick={toggleMute} aria-pressed={soundOn} title="Toggle sound (M)">{soundOn ? '🔊 Sound' : '🔇 Muted'}</button>
      </div>
      {mobile && zone && Content && (
        <div className="sheet">
          <Crt title={title} tone={zone === 'reactor' ? 'green' : 'amber'} onBack={() => setZone(null)}><Content key={zone} /></Crt>
        </div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
      {glitch && <div className="glitch" aria-hidden />}
      <WalkUi />
      <GameUi />
      <LoyaltyUi />
      {pv && <PhoneBar ui={pv} />}
      <p className="hint">{playing && !zone
        ? 'Pizza from the diner to the beam · Shift to run · Space to hop tumbleweeds · Esc to quit'
        : driving && !zone
        ? 'W and S for gas and brake · A and D to steer · Space is the handbrake · H for the horn · F to get out'
        : walk && !zone
        ? 'WASD or arrows to walk · Shift to run · Space to hop · drag to look · E to open · F to drive the car · Esc to stop'
        : 'Drag to look around · click the signpost · G to walk around · Esc to go back'}</p>
    </div>
  );
}
