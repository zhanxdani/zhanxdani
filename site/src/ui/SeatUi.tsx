import { useEffect, useLayoutEffect, useRef } from 'react';
import { face, head, press, type Note } from '../scene/seat/head';
import { enter, reading, say, step, useComputer } from '../scene/seat/computer';
import { PLACES } from '../scene/seat/places';
import { useScreen } from '../state/screen';
import { useStore } from '../state/store';
import './seat.css';
import { t } from '../lang';
import { TOUCH } from '../lib/capability';

/** What there is to say about the thing that is looked at: at the foot of the picture, or beside it on a phone that lies on its side. The picture makes room. */
function Card({ note }: { note: Note }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const card = ref.current!;
    const measure = () => {
      const { w, h, phone, upright } = useScreen.getState(), { left, top } = card.getBoundingClientRect();
      head.covered = phone && !upright ? { x: 1 - (left - 8) / w, y: 0 } : { x: 0, y: Math.min(0.6, 1 - (top - 8) / h) };
    };
    const watch = new ResizeObserver(measure);
    watch.observe(card);
    window.addEventListener('resize', measure);
    measure();
    return () => { watch.disconnect(); window.removeEventListener('resize', measure); head.covered = { x: 0, y: 0 }; };
  }, []);
  return (
    <section ref={ref} className="seat-card" aria-live="polite">
      <div className="seat-told">
        <h2>{note.title}{note.small && <small>{note.small}</small>}</h2>
        {[note.text ?? []].flat().map((s) => <p key={s}>{s}</p>)}
        {note.tags && note.tags.length > 0 && <p className="tags">{note.tags.map((s) => <span key={s}>{s}</span>)}</p>}
      </div>
      {(note.aside || note.link || note.does) && (
        <p className="seat-foot">
          {note.does && <button className="btn" onClick={() => { note.does!.act(); const { set, said } = useStore.getState(); set({ said: said + 1 }); }}>{note.does.label}</button>}
          {note.link && <a className="btn" href={note.link.url} {...(note.link.file ? { download: note.link.file } : { target: '_blank', rel: 'noreferrer' })}>{note.link.label}</a>}
          {note.aside && <span className="dim">{note.aside}</span>}
        </p>
      )}
    </section>
  );
}

/** The computer's keyboard: a field nobody sees, and what is on the screen for those who cannot see that. */
function Keys() {
  const ref = useRef<HTMLInputElement>(null);
  const { page, at, typed, answer } = useComputer();
  useEffect(() => {
    const back = (e?: Event) => { if (!e || e.target instanceof HTMLCanvasElement) ref.current?.focus({ preventScroll: true }); };
    back();
    window.addEventListener('pointerup', back);
    return () => window.removeEventListener('pointerup', back);
  }, []);
  const choices = say(page).filter((l) => l.does);
  return (
    <div className="seat-screen">
      <input
        ref={ref}
        className="seat-type"
        aria-label={t('A command for the lab computer', 'Команда для компьютера в лаборатории')}
        autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={40}
        value={typed}
        onChange={(e) => useComputer.setState({ typed: e.target.value })}
        onKeyDown={(e) => {
          const by = { ArrowDown: 1, ArrowUp: -1, ...(!typed && { ArrowRight: 1, ArrowLeft: -1 }) }[e.key];
          if (e.key === 'Enter') enter(); else if (by) step(by); else return;
          e.preventDefault();
        }}
      />
      <p aria-live="polite">{answer || (page === 'rain' ? reading(at) : choices[at]?.text)}</p>
      <div aria-live="polite">{say(page).map((l, i) => <p key={i}>{l.text}</p>)}</div>
    </div>
  );
}

/** First person's own controls: the names of things, the card, and a row of buttons for those who go by keyboard. */
export function SeatUi() {
  const place = useStore((s) => (s.seat && s.zone ? PLACES[s.zone] : undefined));
  const focus = useStore((s) => s.focus);
  const hovered = useStore((s) => s.hovered);
  // what there is to say about a thing may change every time it is pressed
  useStore((s) => s.said);
  if (!place) return null;
  const { things } = place, note = things.find((it) => it.id === focus)?.note?.();
  const named = things.find((it) => hovered === `thing-${it.id}` && it.id !== focus);
  return (
    <>
      <div className="seat-tag" ref={(el) => { head.tag = el; }} hidden={TOUCH || !named}><span>{named?.label}</span></div>
      {note && <Card key={focus} note={note} />}
      {focus === 'computer' && !TOUCH && <Keys />}
      <ul className="seat-things" aria-label={t('Within reach', 'Под рукой')}>
        {things.map((it) => <li key={it.id}><button data-thing={it.id} onFocus={() => face(it)} onClick={() => press(it)}>{it.label}</button></li>)}
      </ul>
    </>
  );
}
