import { useEffect, useRef } from 'react';
import { useStore } from '../state/store';
import { FACTS, quit, rank, run, start, target } from '../game/delivery';
import { walker } from '../scene/walk/walk';
import { pressing } from '../lib/typing';
import { notOurs } from '../experience/park';
import { t } from '../lang';
import { TOUCH } from '../lib/capability';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import './play.css';

/**
 * The delivery game's HUD: the shift clock and score, the arrow to the next stop,
 * the card a golden customer hands over, and the summary at the end. The numbers that change
 * every frame are written straight into the page; the rest comes from the store.
 */
export function GameUi() {
  const phase = useStore((s) => s.phase);
  const zone = useStore((s) => s.zone);
  const walk = useStore((s) => s.walk);
  const admin = useStore((s) => s.admin);
  const g = useStore((s) => s.game);
  const clock = useRef<HTMLSpanElement>(null), arrow = useRef<SVGSVGElement>(null), dist = useRef<HTMLSpanElement>(null), heat = useRef<HTMLDivElement>(null);
  const playing = g.status === 'playing';

  // the clock, the warmth bar and the arrow follow the game frame by frame
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (clock.current) {
        clock.current.textContent = run.clock.toFixed(1);
        clock.current.classList.toggle('low', run.clock < 8);
      }
      if (heat.current && run.order) heat.current.style.transform = `scaleX(${run.carrying ? Math.max(0, run.heat / run.order.hot) : 0})`;
      const to = target();
      if (to && arrow.current && dist.current) {
        const dx = to.x - walker.pos.x, dz = to.z - walker.pos.z, sin = Math.sin(walker.yaw), cos = Math.cos(walker.yaw);
        // which way the stop lies, as the camera sees it: up the screen is straight ahead
        arrow.current.style.transform = `rotate(${Math.atan2(dx * cos - dz * sin, -dx * sin - dz * cos)}rad)`;
        dist.current.textContent = `${Math.round(Math.hypot(dx, dz))} ${t('m', 'м')}`;
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  // leaving walk mode drops the shift
  useEffect(() => { if (!walk && g.status !== 'idle') quit(); }, [walk, g.status]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = useStore.getState();
      if (s.admin || s.phase !== 'scene' || s.zone || s.cardOpen || e.repeat || e.metaKey || e.ctrlKey || e.altKey || notOurs(e)) return;
      // (a button that has the focus is pressed by the browser)
      if (s.game.status === 'over' && e.code === 'Enter' && !pressing(e.target)) start();
      else if (s.game.status === 'idle' && s.walk && s.game.atPickup && (e.code === 'KeyE' || e.code === 'Enter')) start();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);

  if (phase !== 'scene' || admin) return null;
  return (
    <>
      {g.status === 'idle' && walk && !zone && g.atPickup && (
        <button className="walk-open" onClick={start}>{!TOUCH && <kbd>E</kbd>} {t('Start a delivery shift', 'Начать смену курьера')}</button>
      )}

      {playing && !zone && (
        <div className="game-bar" role="group" aria-label={t('Delivery shift', 'Смена курьера')}>
          <div className="game-cells">
            <div className="game-cell"><small>{t('Shift', 'Смена')}</small><span ref={clock} className="game-clock">35.0</span></div>
            <div className="game-cell"><small>{t('Score', 'Очки')}</small><span>{g.score}</span></div>
            <div className="game-cell"><small>{t('Streak', 'Серия')}</small><span className={g.combo > 1 ? 'hot' : ''}>×{Math.max(1, g.combo)}</span></div>
          </div>
          <button className="round game-quit" onClick={quit} title={t('Quit the shift (Esc)', 'Закончить смену (Esc)')} aria-label={t('Quit the shift', 'Закончить смену')}><Icon name="close" /></button>
          <div className="game-heat" aria-hidden><div ref={heat} /></div>
          <div className={`game-goal ${g.carrying && g.gold ? 'gold' : ''}`}>
            <svg ref={arrow} className="game-arrow" viewBox="0 0 20 20" aria-hidden><path d="M10 1 17.5 18.5 10 14 2.5 18.5Z" /></svg>
            {g.carrying && g.gold && <Icon name="star" />}
            <span className="game-who" role="status">{g.carrying ? `${g.gold ? t('Golden order:', 'Золотой заказ:') : t('Deliver to', 'Заказ:')} ${g.customer}` : t('Pick up a pizza at the diner', 'Заберите пиццу в пиццерии')}</span>
            <span ref={dist} className="game-dist" />
          </div>
        </div>
      )}
      {playing && !zone && g.flash && <div key={g.flash.at} className={`game-flash ${g.flash.tone}`}>{g.flash.text}</div>}
      {playing && !zone && g.fact && (
        <div className="game-fact" role="status">
          <small><Icon name="star" />{t('Golden order, file', 'Золотой заказ, досье')} {g.known} {t('of', 'из')} {FACTS.length}</small>
          <b>{g.fact.title}</b>
          <span>{g.fact.text}</span>
        </div>
      )}

      {g.status === 'over' && (
        <Dialog label={t('Shift over', 'Смена окончена')} className="game-over">
          <div className="game-told">
            <div>
              <h2>{t('Shift over', 'Смена окончена')}</h2>
              {g.newBest && g.score > 0 && <p className="game-record"><Icon name="star" />{t('New record', 'Новый рекорд')}</p>}
              <p className="game-score">{g.score}</p>
              <p className="game-rank">{rank(g.score)}</p>
            </div>
            <div>
              <dl>
                <div><dt>{t('Deliveries', 'Доставки')}</dt><dd>{g.deliveries}</dd></div>
                <div><dt>{t('Best streak', 'Лучшая серия')}</dt><dd>×{Math.max(1, g.bestCombo)}</dd></div>
                <div><dt>{t('Record', 'Рекорд')}</dt><dd>{g.best}</dd></div>
              </dl>
              {g.found.length > 0 && (
                <ul className="game-files">
                  {g.found.map((f) => <li key={f.id}><b>{f.title}</b> {f.text}</li>)}
                </ul>
              )}
              <p className="game-known">{t('Golden files found:', 'Найдено золотых досье:')} {g.known} {t('of', 'из')} {FACTS.length}{g.found.length === 0 ? t('. Every third customer carries one.', '. Они есть у каждого третьего клиента.') : ''}</p>
            </div>
          </div>
          <div className="game-actions">
            <button className="btn-go" onClick={start}>{t('Play again', 'Ещё раз')}{!TOUCH && <kbd>Enter</kbd>}</button>
            <button className="pill" onClick={quit}>{t('Back to the diner', 'Вернуться в пиццерию')}</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
