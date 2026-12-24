import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store';
import { play } from '../audio/sound';
import { cvFile, person, real, sceneText } from '../content';
import { SECRETS, SECRETS_FOR_GOLD, STAMPS, cardFull, count, goldEarned, setGold } from '../loyalty/card';

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
/** Each stamp lands a little crooked, the same way every time. */
const tilt = (i: number) => ((i * 37) % 17) - 8;

/** What a full card buys: a coupon that is really the contact card. */
function Coupon() {
  return (
    <div className="coupon">
      <small>Coupon · no expiry · not valid on pineapple</small>
      <b>One free conversation</b>
      <p>Good for one talk with {person.name} about your product, your team, or your pizza order.</p>
      <div className="coupon-links">
        {real(person.email) && <a className="btn-go" href={`mailto:${person.email}?subject=${encodeURIComponent('Redeeming my loyalty coupon')}`}>Redeem by email</a>}
        {real(person.links.linkedin) && <a href={person.links.linkedin} target="_blank" rel="noreferrer">LinkedIn ↗</a>}
        <a href={person.links.github} target="_blank" rel="noreferrer">GitHub ↗</a>
        <a href={person.links.cvPdf} download={cvFile}>CV (PDF)</a>
        <a href="/cv">Plain CV</a>
      </div>
    </div>
  );
}

/**
 * The loyalty card: the pill that opens it, and the card itself, a punch card with a stamp for
 * everything a visitor has tried and a row of secrets underneath. The rules are in loyalty/card.ts.
 */
export function LoyaltyUi() {
  const phase = useStore((s) => s.phase);
  const admin = useStore((s) => s.admin);
  const mobile = useStore((s) => s.mobile);
  const stamps = useStore((s) => s.stamps);
  const open = useStore((s) => s.cardOpen);
  const gold = useStore((s) => s.goldCar);
  const have = count(stamps, STAMPS), secrets = count(stamps, SECRETS), full = cardFull(stamps);
  const [fresh, setFresh] = useState(false);
  const seen = useRef(stamps.length);

  // a new stamp: the pill gives a little hop
  useEffect(() => {
    if (stamps.length <= seen.current) { seen.current = stamps.length; return; }
    seen.current = stamps.length;
    setFresh(true);
    const t = window.setTimeout(() => setFresh(false), 1400);
    return () => window.clearTimeout(t);
  }, [stamps.length]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = useStore.getState();
      if (e.code !== 'KeyL' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || typing(e.target) || s.admin || s.phase !== 'scene' || s.game.status === 'playing') return;
      play('tap');
      s.set({ cardOpen: !s.cardOpen });
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);

  if (phase !== 'scene' || admin) return null;
  const close = () => useStore.getState().set({ cardOpen: false });
  return (
    <>
      {/* a phone opens the card from the bar's menu */}
      {!mobile && (
        <button className={`pill card-toggle ${fresh ? 'fresh' : ''} ${full ? 'full' : ''}`} onClick={() => useStore.getState().set({ cardOpen: !open })} aria-expanded={open} title="Loyalty card (L)">
          🎟 Card <b>{have}/{STAMPS.length}</b>
        </button>
      )}
      {open && (
        <div className="loyalty-veil" onClick={close}>
          <section className="loyalty" role="dialog" aria-label="Loyalty card" onClick={(e) => e.stopPropagation()}>
            <header>
              <img src="/art/emblem.webp" alt="" width={54} height={54} />
              <div>
                <h2>Loyalty card</h2>
                <p>{sceneText.sign.replace(/\s+/g, ' ')} · atomic-powered since 1955</p>
              </div>
              <button className="loyalty-close" onClick={close} aria-label="Close" autoFocus>✕</button>
            </header>
            <p className="loyalty-deal">{full ? 'Card full. The next slice is on the house.' : `Ten stamps and the next slice is on the house. ${STAMPS.length - have} to go.`}</p>
            <ol className="loyalty-grid">
              {STAMPS.map((st, i) => {
                const got = stamps.includes(st.id);
                return (
                  <li key={st.id} className={got ? 'got' : ''}>
                    <span className="loyalty-ring">{got ? <img src="/art/emblem.webp" alt="stamped" style={{ transform: `rotate(${tilt(i)}deg)` }} /> : i + 1}</span>
                    <b>{st.label}</b>
                    <small>{st.hint}</small>
                  </li>
                );
              })}
            </ol>
            {full && <Coupon />}
            <h3>Secret menu <span>{secrets}/{SECRETS.length}</span></h3>
            <ul className="loyalty-secrets">
              {SECRETS.map((st) => {
                const got = stamps.includes(st.id);
                return (
                  <li key={st.id} className={got ? 'got' : ''}>
                    <span aria-hidden>{got ? st.icon : '?'}</span>
                    <div><b>{got ? st.label : '? ? ?'}</b><small>{st.hint}</small></div>
                  </li>
                );
              })}
            </ul>
            {goldEarned(stamps)
              ? <label className="loyalty-gold"><input type="checkbox" checked={gold} onChange={(e) => setGold(e.target.checked)} /> Regular’s gold paint on the car</label>
              : <p className="loyalty-gold">Find {SECRETS_FOR_GOLD} of them and the car gets a new coat of paint.</p>}
          </section>
        </div>
      )}
    </>
  );
}
