import { useState, type ReactNode } from 'react';
import { about, aiWorkflow, cvFile, dataScience, education, experience, figure, person, real, stack, stats } from '../content';
import { count, t } from '../lang';
import type { Frame } from './layout';

/** One sheet on the table. */
function Sheet({ f, className, children }: { f: Frame; className: string; children: ReactNode }) {
  return (
    <section className={className} data-frame={f.id} aria-label={f.label} style={{ left: f.x, top: f.y, width: f.w, minHeight: f.h, rotate: `${f.turn}deg` }}>
      {children}
    </section>
  );
}

/** The way so far as a road across the placemat, one station after another. `w` is how much room it has. */
function Road({ stops, w }: { stops: string[]; w: number }) {
  const n = stops.length, at = (i: number) => ({ x: ((i + 0.5) / n) * w, y: i % 2 ? 52 : 24 });
  let line = 'M0 44';
  for (let i = 0, x = 0, y = 44; i <= n; i++) {
    const to = i < n ? at(i) : { x: w, y: 30 }, mid = (x + to.x) / 2;
    line += ` C${mid} ${y} ${mid} ${to.y} ${to.x} ${to.y}`;
    ({ x, y } = to);
  }
  return (
    <div className="placemat-road">
      <svg width={w} height="80" aria-hidden><path d={line} /><path d={line} /></svg>
      <ol className="placemat-path">
        {stops.map((s, i) => <li key={s} style={{ '--y': `${at(i).y}px` } as React.CSSProperties}><i aria-hidden />{s}</li>)}
      </ol>
    </div>
  );
}

/** Who is cooking. */
export function Placemat({ f }: { f: Frame }) {
  return (
    <Sheet f={f} className="placemat">
      <i className="paper" aria-hidden />
      <img src="/art/emblem.webp" alt="" className="placemat-emblem" width="150" height="150" draggable={false} />
      <p className="placemat-over">{person.nickname}&apos;s Pizza</p>
      <h1 style={{ '--all': person.name.length, '--word': Math.max(...person.name.split(' ').map((w) => w.length)) } as React.CSSProperties}>{person.name}</h1>
      <p className="placemat-title" style={{ '--title': person.title.length } as React.CSSProperties}>{person.title}</p>
      <p className="placemat-pitch">{person.pitch}</p>
      <Road stops={person.path} w={f.w - 44} />
      <div className="placemat-foot">
        <div className="placemat-links">
          <a href={person.links.cvPdf} download={cvFile}>{t('CV as PDF', 'Резюме в PDF')}</a>
          <a href={person.links.github} target="_blank" rel="noreferrer">GitHub</a>
          {real(person.links.linkedin) && <a href={person.links.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
          <a href={person.links.x} target="_blank" rel="noreferrer">X</a>
        </div>
        <p className="placemat-meta">{person.location}<br />{person.languages.join(', ')}</p>
      </div>
    </Sheet>
  );
}

/** The numbers, as tickets on the kitchen's rail. */
export function Tickets({ f }: { f: Frame }) {
  return (
    <Sheet f={f} className="tickets">
      {/* on a phone they hang in pairs, each on a rail of its own */}
      {stats.filter((_, i) => i % 2 === 0).map((s, i) => <i className="rail" key={s.id} style={{ '--row': i } as React.CSSProperties} aria-hidden />)}
      {stats.map((s, i) => {
        const n = figure(s.value, s.suffix);
        return (
          <div className="ticket" key={s.id} style={{ rotate: `${[-1.6, 1.2, -0.8, 1.9][i % 4]}deg` }}>
            <b className={n.length > 4 ? 'long' : undefined}>{n}</b>
            <span>{s.label}</span>
          </div>
        );
      })}
    </Sheet>
  );
}

export function Notes({ f }: { f: Frame }) {
  return (
    <Sheet f={f} className="notes">
      {about.stories.slice(0, 3).map((s, i) => (
        <article className="note" key={s.title} style={{ rotate: `${[-1.6, 1.4, -0.9][i]}deg` }}>
          <h2>{s.title}</h2>
          <p>{s.text}</p>
        </article>
      ))}
    </Sheet>
  );
}

/** What there is to cook with, as the menu card. */
export function MenuCard({ f }: { f: Frame }) {
  const parts: [string, string[], string][] = [
    [t('House specials', 'Фирменное'), stack.current, t('daily', 'каждый день')],
    [t('From the cellar', 'Из погреба'), stack.earlier, t('aged', 'с выдержкой')],
    [t('Plating', 'Подача'), stack.design, t('always', 'всегда')],
  ];
  return (
    <Sheet f={f} className="menu-card">
      <h2>{t('Menu', 'Меню')}</h2>
      {parts.map(([title, list, price]) => (
        <div key={title}>
          <h3>{title}</h3>
          <ul>{list.map((s) => <li key={s}><span>{s}</span><i aria-hidden /><b>{price}</b></li>)}</ul>
        </div>
      ))}
    </Sheet>
  );
}

/** The work with AI agents, as a waiter would write it down. */
export function Check({ f }: { f: Frame }) {
  return (
    <Sheet f={f} className="check">
      <i className="check-ring" aria-hidden />
      <h2>{t('Guest check', 'Счёт')}</h2>
      <p className="check-head">{aiWorkflow.headline}</p>
      <ol>{aiWorkflow.steps.map((s) => <li key={s.name}><b>{s.name}</b><span>{s.text}</span></li>)}</ol>
      <p className="check-total"><span>{t('Served', 'Подано')}</span><b>{t('to production', 'в продакшен')}</b></p>
    </Sheet>
  );
}

/** Work and school, as the till printed them. */
export function Receipt({ f }: { f: Frame }) {
  const jobs = experience.filter((j) => real(j.role) && real(j.text));
  return (
    <Sheet f={f} className="receipt">
      <i className="paper" aria-hidden />
      <h2>{person.nickname}&apos;s Pizza</h2>
      <h3>{t('Experience', 'Опыт')}</h3>
      {jobs.map((j) => (
        <div className="receipt-row" key={j.role}>
          <b>{j.role}</b>
          <div>{real(j.company) && <span>{j.company}</span>}{real(j.period) && <i>{j.period}</i>}</div>
          <p>{j.text}</p>
        </div>
      ))}
      <h3>{t('Education', 'Образование')}</h3>
      {education.map((e) => (
        <div className="receipt-row" key={e.school}>
          <b>{e.school}</b>
          <div>{real(e.note) && <span>{e.note}</span>}{real(e.period) && <i>{e.period}</i>}</div>
        </div>
      ))}
      <p className="receipt-thanks">{t('Thank you, come again!', 'Спасибо, приходите ещё!')}</p>
    </Sheet>
  );
}

/** Rain per event: one bar each, and the number of whichever is pointed at. */
function Rain({ series }: { series: number[] }) {
  const most = Math.max(...series, 0.1), top = series.indexOf(most), [at, setAt] = useState(top);
  const read = (e: React.PointerEvent) => {
    const b = e.currentTarget.getBoundingClientRect();
    setAt(Math.min(series.length - 1, Math.max(0, Math.floor(((e.clientX - b.left) / b.width) * series.length))));
  };
  return (
    <figure className="rain">
      <div className="rain-bars" onPointerMove={read} onPointerLeave={() => setAt(top)} role="img" aria-label={t(`Rain in each of ${series.length} events, in millimetres: ${series.join(', ')}`, `Сколько дождя выпало за каждое из ${series.length} событий, в миллиметрах: ${series.map(count).join('; ')}`)}>
        {series.map((v, i) => <span key={i} className={i === at ? 'on' : undefined}><i style={{ height: `${Math.max(2.5, (v / most) * 100)}%` }} /></span>)}
      </div>
      <figcaption>{t('Rain per event, millimetres', 'Дождь по событиям, миллиметры')}<b>{t('Event', 'Событие')} {at + 1}: {count(series[at])} {t('mm', 'мм')}</b></figcaption>
    </figure>
  );
}

/** Data science, on a clipboard. */
export function DataSheet({ f }: { f: Frame }) {
  return (
    <Sheet f={f} className="side">
      <i className="side-clip" aria-hidden />
      <h2>{dataScience.headline}</h2>
      <p>{dataScience.intro}</p>
      <Rain series={dataScience.series} />
      {dataScience.projects.map((d) => (
        <div className="side-item" key={d.name}>
          <a href={d.url} target="_blank" rel="noreferrer">{d.name}</a>
          <p>{d.text}</p>
        </div>
      ))}
      <ul className="chips">{dataScience.tools.map((s) => <li key={s}>{s}</li>)}</ul>
    </Sheet>
  );
}

/** How to reach the cook, scribbled on a napkin. */
export function Napkin({ f }: { f: Frame }) {
  return (
    <Sheet f={f} className="napkin">
      <i className="paper" aria-hidden />
      <h2>{t('Call the chef', 'Вызвать шефа')}</h2>
      {real(person.email) && <a className="napkin-mail" href={`mailto:${person.email}`}>{person.email}</a>}
      <p>{t('Open to', 'Открыт к предложениям')}</p>
      <ul>{person.openTo.map((o) => <li key={o}>{o}</li>)}</ul>
      <div className="napkin-links">
        <a href={person.links.github} target="_blank" rel="noreferrer">GitHub</a>
        {real(person.links.linkedin) && <a href={person.links.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
        <a href={person.links.x} target="_blank" rel="noreferrer">X</a>
      </div>
    </Sheet>
  );
}
