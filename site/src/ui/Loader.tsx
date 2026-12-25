import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store';
import { sceneText, person } from '../content';
import { t } from '../lang';
import { begin, finish, useWait } from '../lib/wait';
import { useAlong, usePercent } from '../lib/along';
import { Counter } from './Counter';
import { LangSwitch } from './LangSwitch';
import './loader.css';

/** The gauge goes round from the lower left to the lower right. */
const needle = (p: number) => `rotate(${(-120 + 2.4 * p).toFixed(3)}deg)`;

function Gauge({ still }: { still: boolean }) {
  const hand = useAlong<HTMLSpanElement>(needle), shade = useAlong<HTMLSpanElement>(needle), now = usePercent();
  return (
    <div className="gauge" role="progressbar" aria-label={sceneText.loading} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(now)}>
      <Counter still={still} />
      <span className="needle shade"><span ref={shade} /></span>
      <span className="needle"><span ref={hand} /></span>
      <span className="gauge-glass" />
    </div>
  );
}

/** Whether the count has gone as far as it can by itself: the line is slow, or something hangs. */
function useLate() {
  const plan = useWait((s) => s.plan), [late, setLate] = useState(false);
  useEffect(() => {
    if (!plan) return;
    const [seconds, there] = plan.path[plan.path.length - 1];
    const due = window.setTimeout(() => setLate(there < 100), plan.at + seconds * 1000 - performance.now());
    return () => { window.clearTimeout(due); setLate(false); };
  }, [plan]);
  return late;
}

/**
 * The breaker the diner is started with: a gauge that says how far it has warmed up, and the lever. It is there before
 * anything of the diner is, so that the count runs from the first moment. Pulling the lever also unlocks the sound. The
 * panel and the grip are pictures (scripts/table/breaker.py); what moves on them is laid over.
 */
export function Loader({ onPull }: { onPull: () => void }) {
  const phase = useStore((s) => s.phase);
  const still = useStore((s) => s.reducedMotion);
  /** How far the lever has been drawn, from 0 to 1. */
  const [drawn, setDrawn] = useState(0);
  const from = useRef<number | null>(null), way = useRef<HTMLDivElement>(null), moved = useRef(false);
  const [pulled, setPulled] = useState(false), [gone, setGone] = useState(false), late = useLate();

  // the count runs until the scene and the fonts are there; then up to a hundred, and the lever is free
  useEffect(() => {
    begin();
    const { built, set } = useStore.getState();
    const go = () => { void document.fonts.ready.then(finish).then(() => { if (useStore.getState().phase === 'loading') set({ phase: 'ready' }); }); };
    if (built) { go(); return; }
    const off = useStore.subscribe((s) => { if (s.built) { off(); go(); } });
    return off;
  }, []);

  const pull = () => {
    if (phase !== 'ready') return;
    setPulled(true);
    onPull();
    window.setTimeout(() => setGone(true), 900);
  };

  const onDown = (e: React.PointerEvent) => { from.current = e.clientY; moved.current = false; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
  const onMove = (e: React.PointerEvent) => {
    if (from.current === null || !way.current) return;
    const d = e.clientY - from.current;
    if (Math.abs(d) > 5) moved.current = true;
    setDrawn(Math.max(0, Math.min(1, d / way.current.clientHeight)));
  };
  const onUp = () => { if (from.current !== null && drawn > 0.6) pull(); from.current = null; setDrawn(0); };
  // a lever that was let go half way springs back: that is not a press
  const onClick = () => { if (!moved.current) pull(); moved.current = false; };

  // the scene can also be entered from the table, without this lever
  if (gone || phase === 'scene' || (phase === 'entering' && !pulled)) return null;
  const ready = phase === 'ready';
  return (
    <div className={`loader${pulled ? ' out' : ''}`}>
      <LangSwitch />
      <div className={`breaker${ready ? ' ready' : ''}${pulled ? ' pulled' : ''}${drawn > 0 ? ' drawn' : ''}`} style={{ ['--pull' as string]: pulled ? 1 : drawn }}>
        <img className="breaker-panel" src="/art/breaker-panel.webp" alt="" fetchPriority="high" draggable={false} />
        <img className="breaker-badge" src="/art/emblem.webp" alt="" width={72} height={72} draggable={false} />
        <Gauge still={still} />
        <div className="breaker-way" aria-hidden>{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} style={{ ['--row' as string]: i % 3, ['--side' as string]: i < 3 ? -1 : 1 }}><i /></span>)}</div>
        <div className="lever" ref={way}>
          <button
            type="button" className="lever-handle" disabled={!ready} aria-label={t('Pull the lever down to start', 'Потяните рычаг вниз, чтобы начать')}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onClick={onClick}
          >
            <img src="/art/breaker-handle.webp" alt="" draggable={false} />
          </button>
        </div>
        <p className="breaker-sign" role="status">{ready || pulled ? sceneText.lever : sceneText.loading}</p>
      </div>
      <p className="loader-sub">
        {late ? t('This takes longer than it should. The same résumé lies on the table.', 'Что-то долго. То же самое резюме лежит на столе.') : `${person.name}, ${person.title}`}
        <span><a href="/table">{late ? t('Go to the table', 'К столу') : t('Quick view', 'Быстрый просмотр')}</a><a href="/cv">{t('Plain CV', 'Обычное резюме')}</a></span>
      </p>
    </div>
  );
}
