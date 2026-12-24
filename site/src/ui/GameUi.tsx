import { useEffect, useRef } from 'react';
import { useStore } from '../state/store';
import { FACTS, quit, rank, run, start, target } from '../game/delivery';
import { walker } from '../scene/walk/walk';
import { pressing } from '../lib/typing';
import { notOurs } from '../experience/park';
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
      const t = target();
      if (t && arrow.current && dist.current) {
        const dx = t.x - walker.pos.x, dz = t.z - walker.pos.z, sin = Math.sin(walker.yaw), cos = Math.cos(walker.yaw);
        // which way the stop lies, as the camera sees it: up the screen is straight ahead
        arrow.current.style.transform = `rotate(${Math.atan2(dx * cos - dz * sin, -dx * sin - dz * cos)}rad)`;
        dist.current.textContent = `${Math.round(Math.hypot(dx, dz))} m`;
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
        <button className="walk-open" onClick={start}>{!TOUCH && <kbd>E</kbd>} Start a delivery shift</button>
      )}

      {playing && !zone && (
        <div className="game-bar" role="group" aria-label="Delivery shift">
          <div className="game-cells">
            <div className="game-cell"><small>Shift</small><span ref={clock} className="game-clock">35.0</span></div>
            <div className="game-cell"><small>Score</small><span>{g.score}</span></div>
            <div className="game-cell"><small>Streak</small><span className={g.combo > 1 ? 'hot' : ''}>×{Math.max(1, g.combo)}</span></div>
          </div>
          <button className="round game-quit" onClick={quit} title="Quit the shift (Esc)" aria-label="Quit the shift"><Icon name="close" /></button>
          <div className="game-heat" aria-hidden><div ref={heat} /></div>
          <div className={`game-goal ${g.carrying && g.gold ? 'gold' : ''}`}>
            <svg ref={arrow} className="game-arrow" viewBox="0 0 20 20" aria-hidden><path d="M10 1 17.5 18.5 10 14 2.5 18.5Z" /></svg>
            {g.carrying && g.gold && <Icon name="star" />}
            <span className="game-who" role="status">{g.carrying ? `${g.gold ? 'Golden order: ' : 'Deliver to '}${g.customer}` : 'Pick up a pizza at the diner'}</span>
            <span ref={dist} className="game-dist" />
          </div>
        </div>
      )}
      {playing && !zone && g.flash && <div key={g.flash.at} className={`game-flash ${g.flash.tone}`}>{g.flash.text}</div>}
      {playing && !zone && g.fact && (
        <div className="game-fact" role="status">
          <small><Icon name="star" />Golden order, file {g.known} of {FACTS.length}</small>
          <b>{g.fact.title}</b>
          <span>{g.fact.text}</span>
        </div>
      )}

      {g.status === 'over' && (
        <Dialog label="Shift over" className="game-over">
          <div className="game-told">
            <div>
              <h2>Shift over</h2>
              {g.newBest && g.score > 0 && <p className="game-record"><Icon name="star" />New record</p>}
              <p className="game-score">{g.score}</p>
              <p className="game-rank">{rank(g.score)}</p>
            </div>
            <div>
              <dl>
                <div><dt>Deliveries</dt><dd>{g.deliveries}</dd></div>
                <div><dt>Best streak</dt><dd>×{Math.max(1, g.bestCombo)}</dd></div>
                <div><dt>Record</dt><dd>{g.best}</dd></div>
              </dl>
              {g.found.length > 0 && (
                <ul className="game-files">
                  {g.found.map((f) => <li key={f.id}><b>{f.title}</b> {f.text}</li>)}
                </ul>
              )}
              <p className="game-known">Golden files found: {g.known} of {FACTS.length}{g.found.length === 0 ? '. Every third customer carries one.' : ''}</p>
            </div>
          </div>
          <div className="game-actions">
            <button className="btn-go" onClick={start}>Play again{!TOUCH && <kbd>Enter</kbd>}</button>
            <button className="pill" onClick={quit}>Back to the diner</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
