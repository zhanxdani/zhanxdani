import { useEffect, useRef, useState } from 'react';
import { t } from '../lang';
import { useAlong, usePercent } from '../lib/along';
import type { DinerState } from '../lib/wait';
import type { Frame } from './layout';
import { still } from './useCanvas';

/** How many looks into the diner are on the reel (scripts/table/looks.mjs takes them), and how long each stays. */
const LOOKS = 4, STAY = 4200;

/**
 * A stereo viewer on the sleeve it came in: the 3D as a thing that lies on the table. Its reel turns while the diner warms
 * up. When the diner is ready the lenses light up, each eye with a picture of its own, and a look into them leads inside.
 */
export function Viewer({ f, state, awake, title, onLook }: { f: Frame; state: DinerState; awake: boolean; title: string; onLook: () => void }) {
  const ready = state === 'ready', now = usePercent(), reel = useAlong<HTMLSpanElement>((p) => `rotate(${(p * 2.8).toFixed(2)}deg)`);
  const [n, setN] = useState(0), body = useRef<HTMLAnchorElement>(null);

  // the next look comes as on the real thing: dark for a moment, and there it is
  useEffect(() => {
    if (!ready || !awake || still()) return;
    const every = window.setInterval(() => {
      const eyes = [...(body.current?.querySelectorAll('.lens-look') ?? [])];
      for (const e of eyes) e.animate([{ opacity: 1 }, { opacity: 0, offset: 0.4 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], 420);
      window.setTimeout(() => setN((v) => v + 1), 210);
    }, STAY);
    return () => window.clearInterval(every);
  }, [ready, awake]);

  // what lies deep inside moves against the edge when one looks from the side
  const lean = (e: React.PointerEvent) => {
    const b = body.current?.getBoundingClientRect();
    if (!b || e.pointerType !== 'mouse') return;
    body.current!.style.setProperty('--lx', ((e.clientX - b.left) / b.width - 0.5).toFixed(3));
    body.current!.style.setProperty('--ly', ((e.clientY - b.top) / b.height - 0.5).toFixed(3));
  };
  const enter = (e: React.MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onLook(); };

  return (
    <section className={`viewer${ready ? ' ready' : ''}`} data-frame={f.id} aria-label={f.label} style={{ left: f.x, top: f.y, width: f.w, minHeight: f.h, rotate: `${f.turn}deg` }}>
      <i className="paper" aria-hidden />
      <a className="viewer-body" ref={body} href="/3d" onClick={enter} onPointerMove={lean} aria-label={t('Look inside', 'Заглянуть внутрь')} draggable={false}>
        <span className="viewer-reel" ref={reel}><img src="/art/table/reel.webp" alt="" width="332" height="332" loading="lazy" draggable={false} style={{ rotate: `${(n * 360) / 7}deg` }} /></span>
        <img className="viewer-case" src="/art/table/viewer.webp" alt="" width="564" height="392" loading="lazy" draggable={false} />
        {['left', 'right'].map((eye) => (
          <span className={`lens ${eye}`} key={eye}>
            <span className="lens-view">
              {ready && <img className="lens-look" src={`/art/table/look-${eye}.webp`} alt="" width={LOOKS * 300} height="300" draggable={false} style={{ translate: `${(-(n % LOOKS) * 100) / LOOKS}% 0` }} />}
            </span>
          </span>
        ))}
      </a>
      <h2>{title}</h2>
      <p>
        {ready
          ? t('It is ready. Have a look.', 'Всё готово. Загляните.')
          : state === 'asleep'
            ? t('It is fetched when you ask for it, to save your data.', 'Загрузится, когда вы попросите: бережём ваш трафик.')
            : <>{t('It is warming up:', 'Разогревается:')} <b>{now} %</b></>}
      </p>
      <a className="viewer-go" href="/3d" onClick={enter}>{t('Step inside', 'Зайти')}</a>
    </section>
  );
}
