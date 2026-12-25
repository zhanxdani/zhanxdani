import { useEffect, useState, type CSSProperties } from 'react';
import { cvFile, person } from '../content';
import { notOurs } from '../experience/park';
import { t } from '../lang';
import { PHASES, useDay } from '../scene/daylight';
import { stepBack } from '../scene/seat/head';
import { PLACES } from '../scene/seat/places';
import { useStore } from '../state/store';
import { Doings } from './Doings';
import { Icon } from './Icon';
import { LangSwitch } from './LangSwitch';
import './phone.css';
import { SoundButton } from './SoundButton';

/**
 * The top of the screen on a phone: a small chip with the name on the left, and on the right
 * three round buttons for the hour of the day, the sound, and a short menu with everything else
 * (the tour, walking, the delivery game, the loyalty card, the ways to the CV). A desktop has the
 * room to lay all of that out; a phone does not, and the diner is what the screen is for.
 */
export function PhoneBar() {
  const scene = useStore((s) => s.phase === 'scene' && !s.admin);
  const tour = useStore((s) => s.tour);
  const zone = useStore((s) => s.zone);
  const walk = useStore((s) => s.walk);
  const seat = useStore((s) => s.seat);
  const focus = useStore((s) => s.focus);
  const game = useStore((s) => s.game.status);
  const stamps = useStore((s) => s.stamps);
  const set = useStore((s) => s.set);
  const phase = useDay((s) => s.phase);
  const pick = useDay((s) => s.pick);
  const [open, setOpen] = useState(false);
  // a stamp earned since the menu was last opened puts a dot on its button
  const [seen, setSeen] = useState(stamps.length);

  // an open zone or a running shift leaves only what cannot wait: the sound, and the clock; the tour has its own hours
  const free = !zone && !tour && game === 'idle', shown = scene && open && free;
  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !notOurs(e)) { e.stopPropagation(); setOpen(false); } };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [shown]);

  // (the reckoning after a shift has the whole screen to itself)
  if (!scene || game === 'over') return null;
  const now = PHASES.find((p) => p.id === phase)!, next = PHASES[(PHASES.indexOf(now) + 1) % PHASES.length];
  const toggleMenu = () => { setOpen(!shown); setSeen(stamps.length); };

  return (
    <div className="pb">
      {shown && <div className="pb-veil" onClick={() => setOpen(false)} />}
      {seat && zone && <button className="pb-stop" onClick={stepBack}><Icon name="back" />{focus ? t('Lean back', 'Отодвинуться') : PLACES[zone]!.leave}</button>}
      {free && (walk
        ? <button className="pb-stop" onClick={() => set({ walk: false })}><Icon name="close" />{t('Stop walking', 'Хватит гулять')}</button>
        : (
          <div className="pb-who">
            <b>{person.name}</b>
            <span style={{ '--title': person.title.length } as CSSProperties}>{person.title}</span>
          </div>
        ))}
      <div className="pb-icons">
        {game !== 'playing' && !tour && <button className="round" onClick={() => pick(next.id)} aria-label={t(`Time of day: ${now.label}. Switch to ${next.label}`, `Время суток: ${now.label}. Переключить на: ${next.label}`)}><Icon name={now.id} /></button>}
        <SoundButton />
        {free && <button className={`round pb-more ${shown ? 'on' : ''} ${!shown && stamps.length > seen ? 'fresh' : ''}`} onClick={toggleMenu} aria-expanded={shown} aria-label={t('More', 'Ещё')}><Icon name={shown ? 'close' : 'more'} /></button>}
      </div>
      {shown && (
        <div className="pb-drop">
          <div className="doings">
            <Doings done={() => setOpen(false)} />
            <a className="doing" href="/table" onClick={() => setOpen(false)}><Icon name="sheet" />{t('Quick view', 'Быстрый просмотр')}<small>{t('résumé', 'резюме')}</small></a>
          </div>
          <div className="pb-lang">{t('Language', 'Язык')}<LangSwitch /></div>
          <div className="pb-links">
            <a href="/cv">{t('Plain CV', 'Обычное резюме')}</a>
            <a href={person.links.github} target="_blank" rel="noreferrer">GitHub</a>
            <a href={person.links.cvPdf} download={cvFile}>{t('CV (PDF)', 'Резюме (PDF)')}</a>
          </div>
        </div>
      )}
    </div>
  );
}
