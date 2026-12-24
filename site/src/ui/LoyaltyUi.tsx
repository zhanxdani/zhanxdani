import { useEffect } from 'react';
import { useStore } from '../state/store';
import { play } from '../audio/sound';
import { cvFile, person, real, sceneText } from '../content';
import { spelling } from '../easter/eggs';
import { SECRETS, SECRETS_FOR_GOLD, STAMPS, cardFull, count, goldEarned, setGold } from '../loyalty/card';
import { notOurs } from '../experience/park';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import './loyalty.css';

/** Each stamp lands a little crooked, the same way every time. */
const tilt = (i: number) => ((i * 37) % 17) - 8;

/** What a full card buys: a coupon that is really the contact card. */
function Coupon() {
  return (
    <div className="coupon">
      <small>Never expires. Not valid on pineapple.</small>
      <b>One free conversation</b>
      <p>Good for one talk with {person.name} about your product, your team, or your pizza order.</p>
      <div className="coupon-links">
        {real(person.email) && <a className="btn-go" href={`mailto:${person.email}?subject=${encodeURIComponent('Redeeming my loyalty coupon')}`}>Redeem by email</a>}
        {real(person.links.linkedin) && <a href={person.links.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
        <a href={person.links.github} target="_blank" rel="noreferrer">GitHub</a>
        <a href={person.links.cvPdf} download={cvFile}>CV (PDF)</a>
        <a href="/cv">Plain CV</a>
      </div>
    </div>
  );
}

/**
 * The loyalty card: a punch card with a stamp for everything a visitor has tried, and a row of
 * secrets underneath. The rules are in loyalty/card.ts, the button that opens it in ./Doings.
 */
export function LoyaltyUi() {
  const phase = useStore((s) => s.phase);
  const admin = useStore((s) => s.admin);
  const stamps = useStore((s) => s.stamps);
  const open = useStore((s) => s.cardOpen);
  const gold = useStore((s) => s.goldCar);
  const have = count(stamps, STAMPS), secrets = count(stamps, SECRETS), full = cardFull(stamps);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = useStore.getState();
      if (e.code !== 'KeyL' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || notOurs(e) || spelling() || s.admin || s.phase !== 'scene' || s.game.status === 'playing') return;
      play('tap');
      s.set({ cardOpen: !s.cardOpen });
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);

  if (phase !== 'scene' || admin || !open) return null;
  const close = () => useStore.getState().set({ cardOpen: false });
  return (
    <div className="loyalty-veil" onClick={close}>
      <Dialog label="Loyalty card" className="loyalty">
        <header>
          <img src="/art/emblem.webp" alt="" width={54} height={54} />
          <div>
            <h2>Loyalty card</h2>
            <p>{sceneText.sign.replace(/\s+/g, ' ')}, atomic-powered since 1955</p>
          </div>
          <button className="loyalty-close" onClick={close} aria-label="Close"><Icon name="close" /></button>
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
                <span aria-hidden>{got ? <Icon name={st.sign} /> : '?'}</span>
                <div><b>{got ? st.label : '? ? ?'}</b><small>{st.hint}</small></div>
              </li>
            );
          })}
        </ul>
        {goldEarned(stamps)
          ? <label className="loyalty-gold"><input type="checkbox" checked={gold} onChange={(e) => setGold(e.target.checked)} /> Regular’s gold paint on the car</label>
          : <p className="loyalty-gold">Find {SECRETS_FOR_GOLD} of them and the car gets a new coat of paint.</p>}
      </Dialog>
    </div>
  );
}
