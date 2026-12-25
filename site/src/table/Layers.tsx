import { useEffect, useRef } from 'react';
import { t } from '../lang';
import { useDesk } from './desk';
import type { Frame } from './layout';

/** A sheet is a frame, a pizza box a component: the signs are the ones designers know. */
const Icon = ({ box }: { box?: boolean }) => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
    {box
      ? <path fill="currentColor" d="M6 .4 8.1 2.5 6 4.6 3.9 2.5ZM2.5 3.9 4.6 6 2.5 8.1.4 6ZM9.5 3.9 11.6 6 9.5 8.1 7.4 6ZM6 7.4 8.1 9.5 6 11.6 3.9 9.5Z" />
      : <path fill="none" stroke="currentColor" d="M3.5 .5V11.5M8.5 .5V11.5M.5 3.5H11.5M.5 8.5H11.5" />}
  </svg>
);

/** The list of everything on the table. It and the table point at each other; on a phone it is a strip of names at the bottom. */
export function Layers({ frames, lit, onGo }: { frames: Frame[]; lit: boolean; onGo: (id: string) => void }) {
  const { over, picked, open } = useDesk(), nav = useRef<HTMLElement>(null);

  // the strip follows along
  useEffect(() => {
    const el = nav.current, row = picked && el?.querySelector<HTMLElement>(`[data-row="${CSS.escape(picked)}"]`);
    if (el && row && el.scrollWidth > el.clientWidth) el.scrollTo({ left: row.offsetLeft - (el.clientWidth - row.offsetWidth) / 2, behavior: 'smooth' });
  }, [picked]);

  return (
    <nav className="tb-layers" aria-label={t('On the table', 'На столе')} ref={nav}>
      <p>{t('On the table', 'На столе')}</p>
      {frames.map((f) => (
        <button
          key={f.id} type="button" data-row={f.id} aria-current={picked === f.id || undefined}
          className={[f.box && 'is-box', over === f.id && 'hover', picked === f.id && 'on', open.includes(f.id) && 'open', f.id === 'viewer' && lit && 'lit'].filter(Boolean).join(' ')}
          onClick={() => onGo(f.id)}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') useDesk.setState({ over: f.id }); }}
          onPointerLeave={() => useDesk.setState((s) => (s.over === f.id ? { over: null } : s))}
        >
          <Icon box={f.box} />{f.label}
        </button>
      ))}
    </nav>
  );
}
