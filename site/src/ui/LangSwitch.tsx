import { useState } from 'react';
import { lang, speak, t, type Lang } from '../lang';
import { still } from '../table/useCanvas';
import './lang-switch.css';

/** So long the lever takes to the other side. The page changes when it has got there. */
const SWING = 210;

/**
 * The switch for the language: a chrome toggle on a dark plate, like those on the apparatus of this diner. The side that is
 * lit is the language one reads. It is the same thing wherever it is mounted: over the table, on the plain résumé and in
 * the diner.
 */
export function LangSwitch({ className = '' }: { className?: string }) {
  const [to, setTo] = useState<Lang>(lang), other = t<Lang>('ru', 'en');
  const flip = () => {
    if (to === other) return;
    setTo(other);
    window.setTimeout(speak, still() ? 0 : SWING, other);
  };
  return (
    <button
      type="button" className={`lang-switch ${to} ${className}`} onClick={flip}
      title={t('По-русски', 'In English')} aria-label={t('EN RU: по-русски (switch to Russian)', 'EN RU: in English (переключить на английский)')}
    >
      <span>EN</span><i aria-hidden><b /></i><span>RU</span>
    </button>
  );
}
