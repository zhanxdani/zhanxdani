import { useEffect } from 'react';
import { useStore } from '../state/store';
import { play } from '../audio/sound';
import { cvFile, person, real, sceneText } from '../content';
import { spelling } from '../easter/eggs';
import { SECRETS, SECRETS_FOR_GOLD, STAMPS, cardFull, count, goldEarned, setGold } from '../loyalty/card';
import { notOurs } from '../experience/park';
import { t } from '../lang';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import './loyalty.css';

/** Each stamp lands a little crooked, the same way every time. */
const tilt = (i: number) => ((i * 37) % 17) - 8;

/** What a full card buys: a coupon that is really the contact card. */
function Coupon() {
  return (
    <div className="coupon">
      <small>{t('Never expires. Not valid on pineapple.', 'Без срока годности. На ананас не распространяется.')}</small>
      <b>{t('One free conversation', 'Один бесплатный разговор')}</b>
      <p>{t(`Good for one talk with ${person.name} about your product, your team, or your pizza order.`, `Даёт право на один разговор с ${person.name} о вашем продукте, вашей команде или вашей пицце.`)}</p>
      <div className="coupon-links">
        {real(person.email) && <a className="btn-go" href={`mailto:${person.email}?subject=${encodeURIComponent(t('Redeeming my loyalty coupon', 'Купон с карты гостя'))}`}>{t('Redeem by email', 'Предъявить по почте')}</a>}
        {real(person.links.linkedin) && <a href={person.links.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
        <a href={person.links.github} target="_blank" rel="noreferrer">GitHub</a>
        <a href={person.links.cvPdf} download={cvFile}>{t('CV (PDF)', 'Резюме (PDF)')}</a>
        <a href="/cv">{t('Plain CV', 'Обычное резюме')}</a>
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
      if (e.code !== 'KeyL' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || notOurs(e) || spelling() || s.admin || s.phase !== 'scene' || s.game.status !== 'idle') return;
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
      <Dialog label={t('Loyalty card', 'Карта гостя')} className="loyalty">
        <header>
          <img src="/art/emblem.webp" alt="" width={54} height={54} />
          <div>
            <h2>{t('Loyalty card', 'Карта гостя')}</h2>
            <p>{sceneText.sign.replace(/\s+/g, ' ')}{t(', atomic-powered since 1955', ', на атомной тяге с 1955 года')}</p>
          </div>
          <button className="loyalty-close" onClick={close} aria-label={t('Close', 'Закрыть')}><Icon name="close" /></button>
        </header>
        <p className="loyalty-deal">{full ? t('Card full. The next slice is on the house.', 'Карта заполнена. Следующий кусок за счёт заведения.') : t(`Ten stamps and the next slice is on the house. ${STAMPS.length - have} to go.`, `Десять печатей, и следующий кусок за счёт заведения. Осталось: ${STAMPS.length - have}.`)}</p>
        <ol className="loyalty-grid">
          {STAMPS.map((st, i) => {
            const got = stamps.includes(st.id);
            return (
              <li key={st.id} className={got ? 'got' : ''}>
                <span className="loyalty-ring">{got ? <img src="/art/emblem.webp" alt={t('stamped', 'печать есть')} style={{ transform: `rotate(${tilt(i)}deg)` }} /> : i + 1}</span>
                <b>{st.label}</b>
                <small>{st.hint}</small>
              </li>
            );
          })}
        </ol>
        {full && <Coupon />}
        <h3>{t('Secret menu', 'Секретное меню')} <span>{secrets}/{SECRETS.length}</span></h3>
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
          ? <label className="loyalty-gold"><input type="checkbox" checked={gold} onChange={(e) => setGold(e.target.checked)} /> {t('Regular’s gold paint on the car', 'Золотая краска на машине, как у завсегдатая')}</label>
          : <p className="loyalty-gold">{t(`Find ${SECRETS_FOR_GOLD} of them and the car gets a new coat of paint.`, `Найдите ${SECRETS_FOR_GOLD} из них, и машину перекрасят.`)}</p>}
      </Dialog>
    </div>
  );
}
