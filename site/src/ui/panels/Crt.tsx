import { useEffect, useState, type ReactNode } from 'react';
import { figure } from '../../content';
import { t } from '../../lang';
import { useStore } from '../../state/store';
import { Icon } from '../Icon';

/** The seconds since this was mounted, for as long as `until` says; never for those who want nothing to move. */
function useSeconds(until: number) {
  const calm = useStore((s) => s.reducedMotion);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (calm) return;
    const from = performance.now();
    let raf = 0;
    const tick = () => {
      const now = (performance.now() - from) / 1000;
      setSeconds(now);
      if (now < until) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [until, calm]);
  return calm ? until : seconds;
}

/**
 * Text that types itself out, `cps` letters a second, after `delay` seconds. What is still to come is there unseen, so that
 * nothing under it moves and a screen reader gets the whole of it at once.
 */
export function Typed({ text, cps = 60, delay = 0, as: Tag = 'p', className }: { text: string; cps?: number; delay?: number; as?: 'p' | 'h2'; className?: string }) {
  const n = Math.max(0, Math.floor((useSeconds(delay + text.length / cps) - delay) * cps + 1e-6));
  return (
    <Tag className={className}>
      {text.slice(0, n)}{n < text.length && <><span className="cursor" aria-hidden>▌</span><span className="untyped">{text.slice(n)}</span></>}
    </Tag>
  );
}

/** Counts from 0 to `value` in `seconds`. */
export function CountUp({ value, suffix = '', seconds = 1.4 }: { value: number; suffix?: string; seconds?: number }) {
  const u = Math.min(1, useSeconds(seconds) / seconds);
  return <>{figure(Math.round(value * (1 - (1 - u) ** 3)), suffix)}</>;
}

/** The CRT frame: scanlines, curved corners, phosphor text. Amber by default; green is the reactor's. */
export function Crt({ title, children, tone, onBack }: { title: string; children: ReactNode; tone: 'green' | 'amber'; onBack: () => void }) {
  return (
    <section className={`crt crt-${tone}`} aria-label={title}>
      <header className="crt-head">
        <span className="crt-dot" /> <span className="crt-title">{title}</span>
        <button className="crt-back" onClick={onBack} title={t('Back to the street (Esc)', 'Вернуться на улицу (Esc)')}><Icon name="back" />{t('Back', 'Назад')}</button>
      </header>
      <div className="crt-body">{children}</div>
      <div className="crt-scan" aria-hidden />
    </section>
  );
}
