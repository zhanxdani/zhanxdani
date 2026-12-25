import { useEffect, useState } from 'react';
import { tourText } from '../content';
import { start } from '../game/delivery';
import { t } from '../lang';
import { STAMPS, cardFull, count } from '../loyalty/card';
import { useStore } from '../state/store';
import { begin } from '../tour/tour';
import { Icon, type Sign } from './Icon';

/** What there is to do here besides looking at things: on the plate at the lower right, and in a phone's menu, which `done` closes. */
export function Doings({ done }: { done?: () => void }) {
  const walk = useStore((s) => s.walk), driving = useStore((s) => s.driving), stop = useStore((s) => s.stop);
  const stamps = useStore((s) => s.stamps), open = useStore((s) => s.cardOpen), set = useStore((s) => s.set);
  const fresh = useFresh(stamps.length);

  const row = (name: string, sign: Sign, label: string, act: () => void, more: { note?: string; key?: string; on?: boolean; dialog?: boolean } = {}) => (
    <button
      className={`doing ${name} ${more.on ? 'on' : ''}`}
      onClick={() => { done?.(); act(); }}
      aria-pressed={more.on}
      aria-expanded={more.dialog ? open : undefined}
      title={more.key && `${label} (${more.key})`}
    >
      <Icon name={sign} />{label}{more.note && <small>{more.note}</small>}
    </button>
  );
  return (
    <>
      {row('tour-start', 'tour', stop ? tourText.resume : tourText.begin, () => begin(), { note: t('1 min', '1 мин') })}
      {row('walk-toggle', walk ? 'close' : 'walk', walk ? t('Stop walking', 'Хватит гулять') : t('Walk around', 'Погулять'), () => set({ walk: !walk }), { key: 'G', on: walk })}
      {!driving && row('game-start', 'pizza', t('Play delivery', 'Развозить пиццу'), start)}
      {row(`card-toggle ${fresh ? 'fresh' : ''} ${cardFull(stamps) ? 'full' : ''}`, 'card', t('Loyalty card', 'Карта гостя'), () => set({ cardOpen: !open }), { note: `${count(stamps, STAMPS)}/${STAMPS.length}`, key: 'L', dialog: true })}
    </>
  );
}

/** How many stamps the card's button has shown so far. */
let shown = useStore.getState().stamps.length;

/** True for a moment when there are more: the card gives a little hop for a new stamp, if it was earned out of sight (in an open zone, say) as soon as the button is back. */
function useFresh(many: number) {
  const [settled, settle] = useState(shown), fresh = many > settled;
  useEffect(() => {
    if (!fresh) return;
    const over = window.setTimeout(() => { shown = many; settle(many); }, 1400);
    return () => window.clearTimeout(over);
  }, [fresh, many]);
  return fresh;
}
