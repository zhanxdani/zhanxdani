import { useEffect, useState, type CSSProperties, type MouseEvent } from 'react';
import { toggleMute } from '../audio/sound';
import { cvFile, person, real, zones } from '../content';
import { notOurs } from '../experience/park';
import { pressed, t } from '../lang';
import { TOUCH } from '../lib/capability';
import { stepBack } from '../scene/seat/head';
import { PLACES } from '../scene/seat/places';
import { useScreen } from '../state/screen';
import { useStore } from '../state/store';
import './hud.css';
import { Doings } from './Doings';
import { dock } from './dock';
import { GameUi } from './GameUi';
import { Icon } from './Icon';
import { LangSwitch } from './LangSwitch';
import { LoyaltyUi } from './LoyaltyUi';
import { ZoneSheet } from './panels/ZoneSheet';
import { PhoneBar } from './PhoneBar';
import { ProtoSwitch } from './ProtoSwitch';
import { SeatUi } from './SeatUi';
import { SoundButton } from './SoundButton';
import { Hours, useTimeKey } from './TimeUi';
import { WalkUi } from './WalkUi';
import { Tour } from '../tour/Tour';

/** Where there is room for one word a zone. */
const SHORT: Record<string, string> = t({ reactor: 'Oven', chef: 'Chef', datalab: 'Lab' }, { reactor: 'Печь', chef: 'Повар', datalab: 'Данные' });

/** What the hands can do, for whoever has just come. */
const HINTS = TOUCH
  ? {
      play: t('Take the pizza from the diner to the beam before it gets cold.', 'Отнесите пиццу из пиццерии к лучу, пока не остыла.'),
      drive: t('The stick steers, and the round button is the horn.', 'Стик рулит, круглая кнопка гудит.'),
      seat: t('Drag to look around, and press anything with a dot.', 'Ведите пальцем, чтобы осмотреться, и нажимайте на всё, что с точкой.'),
      walk: t('The stick walks, and dragging looks around.', 'Ходите стиком, ведите пальцем, чтобы осмотреться.'),
      free: t('Drag to look around, or press the signpost.', 'Проведите пальцем, чтобы осмотреться, или нажмите на указатель.'),
    }
  : {
      play: t('Take the pizza from the diner to the beam. Shift runs, Space hops over tumbleweeds, Esc quits.', 'Отнесите пиццу из пиццерии к лучу. Shift — бег, пробел — прыжок через перекати-поле, Esc — закончить.'),
      drive: t('W and S are gas and brake, A and D steer, Space is the handbrake, H the horn. F gets you out.', 'W и S — газ и тормоз, A и D — руль, пробел — ручник, H — гудок, F — выйти.'),
      seat: t('Drag to look around, or use the arrows. Press anything with a dot. Esc goes back.', 'Осматривайтесь мышью или стрелками, нажимайте на всё, что с точкой. Esc — назад.'),
      walk: t('Walk with WASD or the arrows, drag to look. Shift runs, Space hops, E opens, F drives the car, Esc stops.', 'WASD или стрелки — ходьба, мышь — обзор, Shift — бег, пробел — прыжок, E — открыть, F — за руль, Esc — закончить.'),
      free: t('Drag to look around, or press the signpost. G walks around, and scrolling on takes the tour.', 'Осмотритесь мышью или нажмите на указатель. G — прогулка, прокрутка дальше — экскурсия.'),
    };

/** A button that was pressed with the mouse would keep the focus, and with it the next Enter, which is meant for the place one has walked up to. */
const letGo = (e: MouseEvent) => {
  const b = (e.target as Element).closest('button');
  if (b && e.detail && b === document.activeElement && !b.closest('.tour')) b.blur();
};

/**
 * Everything on top of the canvas. Wide windows have the name at the upper left, the ways to the plain résumé at the upper
 * right, and along the foot a hint, the zones, and a plate with all there is to do, the hour and the sound. A phone has a
 * bar at the top instead (PhoneBar) and only the zones at the foot. The panel of an open zone belongs to both.
 */
export function Hud() {
  const phase = useStore((s) => s.phase);
  const zone = useStore((s) => s.zone);
  const setZone = useStore((s) => s.setZone);
  const toast = useStore((s) => s.toast);
  const glitchAt = useStore((s) => s.glitchAt);
  const reduced = useStore((s) => s.reducedMotion);
  const walk = useStore((s) => s.walk && !s.zone);
  const driving = useStore((s) => s.driving && !s.zone);
  const game = useStore((s) => s.game.status);
  const seat = useStore((s) => s.seat);
  const focus = useStore((s) => s.focus);
  const tour = useStore((s) => s.tour);
  const screen = useScreen();
  const [glitch, setGlitch] = useState(false);
  useTimeKey();

  useEffect(() => {
    if (!glitchAt || reduced) return;
    setGlitch(true);
    const over = window.setTimeout(() => setGlitch(false), 320);
    return () => window.clearTimeout(over);
  }, [glitchAt, reduced]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (pressed(e, 'm') && !e.metaKey && !e.ctrlKey && !notOurs(e)) toggleMute();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const { phone, upright } = screen, scene = phase === 'scene', playing = game === 'playing' && !zone;
  // an open panel, and how much of the window's right side it takes
  const open = !!zone && !seat, { beside, left } = dock(screen), aside = open && beside ? screen.w - left : 0;
  // in first person and on the tour the picture belongs to the eyes
  const quiet = seat || tour;
  // the ways to the zones go when there is something else to do, and from under the window that tells how a shift went
  const places = !quiet && !driving && !playing && game !== 'over' && !(phone && (open || walk));
  const is = { show: scene || phase === 'entering', phone, wide: !phone, upright, reading: open, walking: walk, driving, playing, over: game === 'over', seated: seat, touring: tour };

  return (
    <div className={`hud ${Object.entries(is).filter(([, on]) => on).map(([name]) => name).join(' ')}`} style={{ '--aside': `${aside}px` } as CSSProperties} onClick={letGo}>
      <div className="ways">
        <a className="skip" href="/cv">{t('Plain CV', 'Обычное резюме')}</a>
        <a className="skip quick" href="/table">{t('Quick view', 'Быстрый просмотр')}</a>
        {/* the page is opened anew for it: not in the middle of a shift, a panel open or none */}
        {!phone && game !== 'playing' && <LangSwitch />}
      </div>
      {/* early in the page, so every panel that opens lies over it */}
      <ProtoSwitch />
      {!phone && !quiet && (
        <div className="card">
          <img className="card-badge" src="/art/emblem.webp" alt="" width={44} height={44} />
          <div>
            <div className="card-name">{person.name}{!open && real(person.nickname) && <small>{t('aka', 'он же')} {person.nickname}</small>}</div>
            {!open && (
              <>
                <div className="card-title">{person.title}</div>
                <div className="card-meta">
                  <span>{person.location}</span>
                  <a href={person.links.github} target="_blank" rel="noreferrer">GitHub</a>
                  <a href={person.links.cvPdf} download={cvFile}>{t('CV (PDF)', 'Резюме (PDF)')}</a>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      <div className="foot">
        {!phone && !tour && <p className="hint">{HINTS[playing ? 'play' : driving ? 'drive' : seat ? 'seat' : walk ? 'walk' : 'free'].replace(/ (?=—)/g, '\u00a0')}</p>}
        {places && (
          <nav className="nav" aria-label={t('Zones', 'Зоны')}>
            {zones.map((z) => (
              <button key={z.id} className={zone === z.id ? 'on' : ''} onClick={() => setZone(zone === z.id ? null : z.id)} aria-pressed={zone === z.id} aria-label={z.label} title={z.hint}>
                {phone || screen.w < 1180 ? SHORT[z.id] ?? z.label : z.label}
              </button>
            ))}
          </nav>
        )}
        {/* (next to the zones, for the Tab key to lead from one to the other) */}
        <ZoneSheet />
        {!phone && scene && (
          <div className="corner">
            {seat && <button className="pill" onClick={stepBack}><Icon name="back" />{focus ? t('Lean back', 'Отодвинуться') : PLACES[zone!]!.leave}</button>}
            <div className="plate">
              {!zone && !quiet && game === 'idle' && <div className="doings"><Doings /></div>}
              <div className="plate-line">
                {!quiet && !playing && <Hours />}
                <SoundButton />
              </div>
            </div>
          </div>
        )}
      </div>
      {toast && <div className="toast" role="status">{toast.sign && <Icon name={toast.sign} />}{toast.text}</div>}
      {glitch && <div className="glitch" aria-hidden />}
      <SeatUi />
      <WalkUi />
      <GameUi />
      <LoyaltyUi />
      <Tour />
      {phone && <PhoneBar />}
    </div>
  );
}
