import { useEffect, useState, type ReactNode } from 'react';

/** Text that types itself out, with a blinking cursor at the end. */
export function Typed({ text, cps = 60, delay = 0, as: Tag = 'p', className }: { text: string; cps?: number; delay?: number; as?: 'p' | 'h2' | 'h3' | 'span' | 'li'; className?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    let id = 0;
    const t = window.setTimeout(() => {
      id = window.setInterval(() => setN((v) => { if (v >= text.length) { window.clearInterval(id); return v; } return v + 1; }), 1000 / cps);
    }, delay);
    return () => { window.clearTimeout(t); window.clearInterval(id); };
  }, [text, cps, delay]);
  const done = n >= text.length;
  return <Tag className={className}>{text.slice(0, n)}{!done && <span className="cursor">▌</span>}</Tag>;
}

/** Counts from 0 to `value` once mounted. */
export function CountUp({ value, suffix = '', dur = 1400 }: { value: number; suffix?: string; dur?: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      const u = Math.min(1, (performance.now() - t0) / dur);
      setV(Math.round(value * (1 - Math.pow(1 - u, 3))));
      if (u < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, dur]);
  return <>{v}{suffix}</>;
}

/** The CRT frame: scanlines, curved corners, phosphor text. */
export function Crt({ title, children, tone = 'green', onBack, className = '' }: { title: string; children: ReactNode; tone?: 'green' | 'amber'; onBack?: () => void; className?: string }) {
  return (
    <section className={`crt crt-${tone} ${className}`} role="dialog" aria-label={title}>
      <header className="crt-head">
        <span className="crt-dot" /> <span className="crt-title">{title}</span>
        {onBack && <button className="crt-back" onClick={onBack} aria-label="Back to the street">◀ BACK</button>}
      </header>
      <div className="crt-body">{children}</div>
      <div className="crt-scan" aria-hidden />
    </section>
  );
}

export function Toggle({ label, on, onClick }: { label: string; on?: boolean; onClick?: () => void }) {
  return (
    <button className={`toggle ${on ? 'on' : ''}`} onClick={onClick} aria-pressed={on}>
      <span className="toggle-knob" /><span>{label}</span>
    </button>
  );
}
