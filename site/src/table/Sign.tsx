import { t } from '../lang';
import { useAlong, usePercent } from '../lib/along';
import type { DinerState } from '../lib/wait';

/** The two signs, bent from one tube each. */
function Tube() {
  return (
    <svg viewBox="0 0 54 34" width="54" height="34" aria-hidden>
      <path d="M8 7.5C10.5 5 14 4.4 17 5.4 21.4 7 21.6 13.6 17.4 15.4 15.9 16 14.4 16.2 13 16.2 15.2 16.2 17.4 16.4 19 17.4 23.4 20.2 22.4 27.4 17 29 13.4 30 9.6 29 7 26.2" />
      <path d="M31 5.4V28.6H36C43 28.6 47 23.6 47 17S43 5.4 36 5.4H31" />
    </svg>
  );
}

/**
 * The way into the 3D, where a design tool has "Present". While the diner warms up behind the table, light fills its neon
 * tube, per cent by per cent; when the diner is ready the sign flickers and comes on.
 */
export function Sign({ state, onEnter }: { state: DinerState; onEnter: () => void }) {
  const now = usePercent(), ready = state === 'ready';
  // the light is uncovered from the left: a pane slides in, and the tube behind it slides back by as much
  const pane = useAlong<HTMLSpanElement>((p) => `translateX(${(p - 100).toFixed(3)}%)`), lit = useAlong<HTMLSpanElement>((p) => `translateX(${(100 - p).toFixed(3)}%)`);
  return (
    <a className={`tb-3d ${state}`} href="/3d" onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onEnter(); }}>
      <span className="neon" aria-hidden>
        <Tube />
        <span className="neon-pane" ref={pane}><span ref={lit}><Tube /></span></span>
      </span>
      <span className="tb-3d-words">
        <b>{ready ? t('Step inside', 'Зайти') : t('See it in 3D', 'Открыть в 3D')}</b>{' '}
        {state === 'loading' && <small><span>{t('warming up,', 'греется,')} </span>{now} %</small>}
        {ready && <small>{t('the diner is ready', 'пиццерия готова')}</small>}
      </span>
    </a>
  );
}
