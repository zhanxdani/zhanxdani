import type { ReactNode } from 'react';
import { HOUSE_PIZZA, aiWorkflow, cvFile, dataScience, earlier, education, experience, figure, person, products, real, stack, stats, tourText } from '../content';
import { t } from '../lang';
import { flagship, holding, lookInto } from '../scene/seat/counter';
import { useStore } from '../state/store';
import type { StopId } from './stops';
import { leave } from './tour';

/** What the tour tells at each stop, on the papers that lie about in a diner. The facts are the résumé's own (content.ts). */
const first = products[flagship], menu = products.filter((p) => !p.secret);
const host = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
const small = (url: string) => url.replace(/^\/art\/([\w-]+\.webp)$/, '/art/small/$1');
/** What there is besides the stack of the products. */
const SKILLS: [string, string[]][] = [[t('Data', 'Данные'), dataScience.tools], [t('Design', 'Дизайн'), stack.design], [t('Earlier', 'Раньше'), earlier]];
const Out = ({ to, children }: { to: string; children: ReactNode }) => <a href={to} target="_blank" rel="noreferrer">{children}</a>;

const CARDS: Record<StopId, { title: string; body: ReactNode }> = {
  sign: {
    title: person.name,
    body: (
      <>
        <p className="slip-role">{person.title}</p>
        <p>{person.pitch}</p>
        <p className="slip-small">{person.location}</p>
      </>
    ),
  },
  front: {
    title: tourText.front.heading,
    body: (
      <>
        <dl className="slip-bill">{stats.map((s) => <div key={s.id}><dt>{s.short}</dt><dd>{figure(s.value, s.suffix)}</dd></div>)}</dl>
        <p className="slip-small">{tourText.front.text}</p>
      </>
    ),
  },
  stand: {
    title: tourText.stand.heading,
    body: (
      <>
        <ul className="slip-menu">{menu.map((p) => <li key={p.id}><img src={small(p.pizza ?? HOUSE_PIZZA)} alt="" width={44} height={44} /><b>{p.name}</b><span>{p.kind}</span></li>)}</ul>
        {menu.length < products.length && <p className="slip-small">{tourText.stand.text}</p>}
      </>
    ),
  },
  world: {
    title: first.name,
    body: (
      <>
        <p>{first.blurb}</p>
        {real(first.highlights?.[0]) && <p>{first.highlights![0]}</p>}
        {first.url && <p className="slip-links"><Out to={first.url}>{host(first.url)}</Out></p>}
      </>
    ),
  },
  oven: {
    title: tourText.oven.heading,
    body: (
      <>
        <ul className="slip-tags">{stack.current.map((name) => <li key={name}>{name}</li>)}</ul>
        {SKILLS.map(([what, names]) => names.length > 0 && <p key={what}><b>{what}</b> {names.join(', ')}</p>)}
      </>
    ),
  },
  cook: {
    title: aiWorkflow.headline,
    body: <ol className="slip-steps">{aiWorkflow.steps.map((s) => <li key={s.name}><b>{s.name}</b> <span>{s.text}</span></li>)}</ol>,
  },
  lab: {
    title: tourText.lab.heading,
    body: (
      <>
        <p>{dataScience.intro}</p>
        <ul className="slip-list">{dataScience.projects.map((p) => <li key={p.name}><Out to={p.url}>{p.name}</Out><span>{p.tools.join(', ')}</span></li>)}</ul>
      </>
    ),
  },
  tv: {
    title: tourText.tv.heading,
    body: (
      <>
        <ul className="slip-list">{experience.filter((j) => real(j.role)).map((j) => <li key={j.company}><b>{j.company}</b>{j.period && <i>{j.period}</i>}<span>{j.role}</span></li>)}</ul>
        <ul className="slip-list">{education.map((e) => <li key={e.school}><b>{e.school}</b>{e.period && <i>{e.period}</i>}</li>)}</ul>
      </>
    ),
  },
  contact: {
    title: tourText.contact.heading,
    body: (
      <>
        <p className="slip-mail"><a href={`mailto:${person.email}`}>{person.email}</a></p>
        <p className="slip-links">
          <a href={person.links.cvPdf} download={cvFile}>{t('CV as PDF', 'Резюме в PDF')}</a>
          {real(person.links.linkedin) && <Out to={person.links.linkedin}>LinkedIn</Out>}
          <Out to={person.links.github}>GitHub</Out>
        </p>
        {person.openTo.length > 0 && <><p>{t('Open to', 'Открыт к предложениям')}</p><ul className="slip-open">{person.openTo.map((o) => <li key={o}>{o}</li>)}</ul></>}
      </>
    ),
  },
};

const { setZone, viewPizza, set } = useStore.getState();
/** Where each card leads for whoever wants to stay a little longer: into the place it is about. */
const WAYS: Record<Exclude<StopId, 'sign'>, () => void> = {
  front: () => set({ walk: true }),
  stand: () => setZone('menu'),
  world: () => { if (holding(first.id)) lookInto(first.id); else { setZone('menu'); viewPizza(first.id); } },
  oven: () => setZone('reactor'),
  cook: () => setZone('chef'),
  lab: () => setZone('datalab'),
  tv: () => setZone('about'),
  contact: () => {},
};

export function Card({ id }: { id: StopId }) {
  const { title, body } = CARDS[id];
  return (
    <>
      <h2 id={`tour-${id}`}>{title}</h2>
      {body}
      {id === 'sign'
        ? <a className="tour-way" href="/cv">{tourText.sign.way}</a>
        : <button className="tour-way" onClick={() => leave(WAYS[id])}>{tourText[id].way}</button>}
    </>
  );
}
