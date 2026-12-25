import { useEffect } from 'react';
import { play } from '../audio/sound';
import { notOurs } from '../experience/park';
import { t } from '../lang';
import { PHASES, useDay } from '../scene/daylight';
import { useStore } from '../state/store';
import { Icon } from './Icon';

/** `T` steps on to the next hour, on a phone with a keyboard as well. */
export function useTimeKey() {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = useStore.getState();
      if (e.code !== 'KeyT' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || notOurs(e) || s.admin || s.phase !== 'scene') return;
      play('tap');
      const d = useDay.getState();
      d.pick(PHASES[(PHASES.findIndex((p) => p.id === d.phase) + 1) % PHASES.length].id);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);
}

/** Four hours of the day to jump to, and a switch that lets the day run on by itself. A phone has one button for it in its bar: PhoneBar. */
export function Hours() {
  const reduced = useStore((s) => s.reducedMotion);
  const { phase, auto, pick, setAuto } = useDay();
  return (
    <div className="time" role="group" aria-label={t('Time of day', 'Время суток')}>
      {PHASES.map((p) => (
        <button key={p.id} className={`round ${p.id === phase ? 'on' : ''}`} onClick={() => pick(p.id)} aria-pressed={p.id === phase} aria-label={p.label} title={`${p.label} (${t('T for the next', 'T: следующее')})`}><Icon name={p.id} /></button>
      ))}
      {!reduced && (
        <button className="round time-auto" onClick={() => setAuto(!auto)} aria-pressed={auto} aria-label={t('Let the day run by itself', 'Пусть день идёт сам')} title={auto ? t('Hold this hour', 'Остановить этот час') : t('Let the day run by itself', 'Пусть день идёт сам')}><Icon name={auto ? 'hold' : 'run'} /></button>
      )}
    </div>
  );
}
