import { useEffect } from 'react';
import { useStore } from '../state/store';
import { PHASES, useDay } from '../scene/daylight';
import './time.css';

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/**
 * The clock in the corner: four hours of the day to jump to, and a switch that lets the day run
 * on by itself. `T` steps to the next hour. On a phone it folds into one button that does the same.
 */
export function TimeUi() {
  const scene = useStore((s) => s.phase === 'scene');
  const admin = useStore((s) => s.admin);
  const mobile = useStore((s) => s.mobile);
  const reduced = useStore((s) => s.reducedMotion);
  const phase = useDay((s) => s.phase);
  const auto = useDay((s) => s.auto);
  const pick = useDay((s) => s.pick);
  const setAuto = useDay((s) => s.setAuto);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = useStore.getState();
      if (e.code !== 'KeyT' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || typing(e.target) || s.admin || s.phase !== 'scene') return;
      const d = useDay.getState();
      d.pick(PHASES[(PHASES.findIndex((p) => p.id === d.phase) + 1) % PHASES.length].id);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);

  if (!scene || admin) return null;
  const now = PHASES.find((p) => p.id === phase)!;
  const next = PHASES[(PHASES.indexOf(now) + 1) % PHASES.length];
  if (mobile) {
    return (
      <div className="time">
        <button className="pill" onClick={() => pick(next.id)} aria-label={`Time of day: ${now.label}. Switch to ${next.label}`}>{now.icon} {now.label}</button>
      </div>
    );
  }
  return (
    <div className="time" role="group" aria-label="Time of day">
      {PHASES.map((p) => (
        <button key={p.id} className={p.id === phase ? 'on' : ''} onClick={() => pick(p.id)} aria-pressed={p.id === phase} title={`${p.label} (T for the next)`}>
          <span aria-hidden>{p.icon}</span><span className="time-name">{p.label}</span>
        </button>
      ))}
      {!reduced && (
        <button className={`time-auto ${auto ? 'on' : ''}`} onClick={() => setAuto(!auto)} aria-pressed={auto} title={auto ? 'The day runs by itself: click to hold this hour' : 'Let the day run by itself'}>
          <span aria-hidden>{auto ? '⏸' : '▶'}</span><span className="time-name">{auto ? 'Hold the hour' : 'Let it run'}</span>
        </button>
      )}
    </div>
  );
}
