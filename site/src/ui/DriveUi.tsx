import { useEffect, useRef } from 'react';
import { useScreen } from '../state/screen';
import { useStore } from '../state/store';
import { MPH, car, honk, leaveCar } from '../scene/drive/drive';
import { t } from '../lang';
import { TOUCH } from '../lib/capability';
import { Icon } from './Icon';

/** The dial sweeps 240 degrees for 0 to 100 on the clock. */
const angle = (mph: number) => -120 + Math.min(100, Math.max(0, mph)) * 2.4;
const TICKS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

/** While somebody is at the wheel: the speedometer, the way out, and on touch screens the horn. */
export function DriveUi() {
  const on = useStore((s) => s.driving && s.walk && s.phase === 'scene' && !s.zone && !s.admin);
  const phone = useScreen((s) => s.phone);
  const needle = useRef<SVGGElement>(null), num = useRef<SVGTextElement>(null);

  useEffect(() => {
    if (!on) return;
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const mph = Math.abs(car.speed) * MPH;
      needle.current?.setAttribute('transform', `rotate(${angle(mph)} 60 60)`);
      if (num.current) num.current.textContent = car.speed < -0.2 ? 'R' : String(Math.round(mph));
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [on]);

  if (!on) return null;
  return (
    <>
      <div className="speedo" role="img" aria-label={t('Speedometer', 'Спидометр')}>
        <svg viewBox="0 0 120 96">
          <path d="M 13.2 87 A 54 54 0 1 1 106.8 87" className="speedo-rim" />
          {TICKS.map((v) => (
            <line key={v} x1="60" y1="11" x2="60" y2={v % 20 === 0 ? 20 : 16} transform={`rotate(${angle(v)} 60 60)`} className={v >= 80 ? 'speedo-tick hot' : 'speedo-tick'} />
          ))}
          {/* the mark every regular knows about */}
          <circle cx="60" cy="7" r="2.2" transform={`rotate(${angle(88)} 60 60)`} className="speedo-88" />
          <g ref={needle} transform={`rotate(${angle(0)} 60 60)`}>
            <path d="M 58.4 62 L 60 14 L 61.6 62 Z" className="speedo-needle" />
          </g>
          <circle cx="60" cy="60" r="5" className="speedo-hub" />
          <text ref={num} x="60" y="84" className="speedo-num">0</text>
          <text x="60" y="94" className="speedo-unit">{t('MPH', 'МИЛЬ/Ч')}</text>
        </svg>
      </div>
      <button className="walk-open drive-out" onClick={leaveCar}>{!TOUCH && <kbd>F</kbd>} {t('Get out', 'Выйти')}</button>
      {(TOUCH || phone) && <button className="walk-jump" onPointerDown={honk} aria-label={t('Horn', 'Гудок')}><Icon name="horn" /></button>}
    </>
  );
}
