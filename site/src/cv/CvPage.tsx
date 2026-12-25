import { useEffect, type ReactNode } from 'react';
import { about, aiWorkflow, cvFile, dataScience, earlier, education, experience, figure, inUse, person, products, real, stack, stats } from '../content';
import type { Product } from '../content';
import { t } from '../lang';
import { LangSwitch } from '../ui/LangSwitch';
import './cv.css';

/** An address the way it is read on paper: linkedin.com/in/name. */
const address = (url: string) => url.replace(/^(https?:\/\/(www\.)?|mailto:)/, '').replace(/\/$/, '');
const NOTE: Record<Product['status'], string> = t({ live: '', demo: ', demo by invitation', idea: ', in progress' }, { live: '', demo: ', демо по приглашениям', idea: ', в работе' });

/** A line of the menu: the dish on the left, its price on the right, dots in between (drawn in cv.css). */
function Line({ dish, children }: { dish: string; children?: ReactNode }) {
  return <div className="cv-line"><h3>{dish}</h3>{children && <span>{children}</span>}</div>;
}

/** A product's name and its "price": the address, or who it is for when it has none. Then what it is and my part in it. */
function Name({ p }: { p: Product }) {
  return (
    <>
      <Line dish={p.name}>
        {p.url ? <a href={p.url}>{address(p.url)}</a> : p.status === 'live' ? t('for my own use', 'для себя') : t('not served yet', 'пока не подаётся')}
      </Line>
      <p className="cv-kind">{p.kind}{NOTE[p.status]}. {real(p.role) && <span className={p.url ? undefined : 'cv-screen-only'}>{p.role}</span>}</p>
    </>
  );
}

function Dish({ p, last }: { p: Product; last: boolean }) {
  return (
    <article className={`cv-dish${p.url ? '' : ' cv-own'}${last ? ' cv-last' : ''}`}>
      <img src={p.shot ?? p.art} alt={p.shot ? p.shotAlt : p.artAlt} width={800} height={600} loading="lazy" decoding="async" />
      <div>
        <Name p={p} />
        {/* on paper what nobody else can open yet is told in a sentence */}
        <p>{p.blurb} {real(p.proud) && <span className={p.url ? undefined : 'cv-screen-only'}>{p.proud}</span>}</p>
        {p.highlights?.filter(real).map((h) => <p key={h} className={p.url ? undefined : 'cv-screen-only'}>{h}</p>)}
        <p className="cv-stack">{p.stack.join(', ')}</p>
      </div>
    </article>
  );
}

/**
 * The plain, fast, ATS-friendly CV, laid out like a diner's printed menu. The PDF is this same page
 * printed by `scripts/gen-cv-pdf.mjs`, so the print rules in cv.css matter as much as the screen ones.
 */
export function CvPage() {
  useEffect(() => { document.title = `${person.name}, ${person.title} (${t('CV', 'резюме')})`; }, []);
  const [first, ...others] = products;
  // what a visitor can open comes before what only its owner can
  const rest = others.sort((a, b) => Number(!!b.url) - Number(!!a.url));
  // on paper those stand in two columns: with an odd number of them the last one is alone
  const odd = rest.filter((p) => !p.url).length % 2 > 0;
  const jobs = experience.filter((j) => real(j.role));

  return (
    <main className="cv">
      <header className="cv-in cv-head">
        <LangSwitch className="cv-screen-only" />
        <div>
          <h1>{person.name}</h1>
          <p className="cv-title">{person.title}</p>
          <p className="cv-pitch">{person.pitch}</p>
          <p>{about.paragraphs[0]}</p>
          {person.openTo.length > 0 && (
            <div className="cv-open">
              <p>{t('Open to', 'Открыт к предложениям')}</p>
              <ul>{person.openTo.map((o) => <li key={o}>{o}</li>)}</ul>
            </div>
          )}
        </div>
        <div className="cv-side">
          <dl>
            {real(person.email) && <div className="cv-line"><dt>Email</dt><dd><a href={`mailto:${person.email}`}>{person.email}</a></dd></div>}
            {real(person.links.linkedin) && <div className="cv-line"><dt>LinkedIn</dt><dd><a href={person.links.linkedin}>{address(person.links.linkedin)}</a></dd></div>}
            <div className="cv-line"><dt>GitHub</dt><dd><a href={person.links.github}>{address(person.links.github)}</a></dd></div>
            <div className="cv-line"><dt>X</dt><dd><a href={person.links.x}>{address(person.links.x)}</a></dd></div>
            <div className="cv-line"><dt>{t('Based in', 'Город')}</dt><dd>{person.location}</dd></div>
            <div className="cv-line"><dt>{t('Speaks', 'Языки')}</dt><dd>{person.languages.join(', ')}</dd></div>
          </dl>
          <p className="cv-actions">
            <a className="cv-btn" href={person.links.cvPdf} download={cvFile}>{t('Download PDF', 'Скачать PDF')}</a>
            <a href="/3d">{t('See it as a 3D pizzeria', 'Посмотреть в виде 3D-пиццерии')}</a>
          </p>
        </div>
      </header>

      <section>
        <h2 className="cv-print-only cv-in">{t('Products', 'Продукты')}</h2>
        {(first.shot ?? first.art) && (
          <div className="cv-cloth">
            <div className="cv-in cv-plates">
              <img className="cv-wide" src={first.shot ?? first.art} alt={first.shot ? first.shotAlt : first.artAlt} width={1520} height={784} />
              {first.shotPhone && <img className="cv-phone" src={first.shotPhone} alt="" width={460} height={920} />}
            </div>
          </div>
        )}
        <article className="cv-in cv-special">
          <div className="cv-name"><Name p={first} /></div>
          <div>
            <p className="cv-pitch">{first.blurb}</p>
            <ul>{[first.proud, ...(first.highlights ?? [])].filter(real).map((h) => <li key={h}>{h}</li>)}</ul>
          </div>
          <div className="cv-facts">
            <dl className="cv-numbers">
              {stats.map((s) => <div className="cv-line" key={s.id}><dt>{s.short || s.label}</dt><dd>{figure(s.value, s.suffix)}</dd></div>)}
            </dl>
            <p className="cv-stack">{first.stack.join(', ')}</p>
          </div>
        </article>
      </section>

      {rest.length > 0 && (
        <section className="cv-in cv-dishes">
          <h2 className="cv-screen-only">{t('Also on the menu', 'Ещё в меню')}</h2>
          {rest.map((p, i) => <Dish key={p.id} p={p} last={odd && !p.url && i === rest.length - 1} />)}
        </section>
      )}

      <section className="cv-in cv-part cv-screen-only">
        <h2>{t('How I work with AI', 'Как я работаю с ИИ')}</h2>
        <div>
          <p className="cv-pitch">{aiWorkflow.headline}</p>
          <ol className="cv-steps">{aiWorkflow.steps.map((s) => <li key={s.name}><b>{s.name}</b> <span>{s.text}</span></li>)}</ol>
        </div>
      </section>

      <section className="cv-in cv-part">
        <h2>{t('Experience', 'Опыт')}</h2>
        <div>
          {jobs.map((j) => (
            <article key={`${j.role} ${j.company}`}>
              <Line dish={j.role}>{real(j.period) && j.period}</Line>
              {real(j.company) && <p className="cv-kind">{j.company}</p>}
              {real(j.text) && <p>{j.text}</p>}
            </article>
          ))}
        </div>
      </section>

      <section className="cv-in cv-part">
        <h2>{t('Education', 'Образование')}</h2>
        <div>
          {education.map((e) => (
            <article key={e.school}>
              <Line dish={e.school}>{real(e.period) && e.period}</Line>
              {real(e.note) && <p>{e.note}</p>}
            </article>
          ))}
        </div>
      </section>

      <section className="cv-in cv-part">
        <h2>{t('Data science', 'Работа с данными')}</h2>
        <div>
          {dataScience.projects.map((d) => (
            <article key={d.name}>
              <Line dish={d.name}><a href={d.url}>{t('source code', 'исходный код')}</a></Line>
              <p>{d.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="cv-in cv-part">
        <h2>{t('Skills', 'Навыки')}</h2>
        <dl className="cv-skills">
          <div><dt>{t('Current stack', 'Сейчас в работе')}</dt><dd>{inUse.join(', ')}</dd></div>
          <div><dt>{t('Data science', 'Данные')}</dt><dd>{dataScience.tools.join(', ')}</dd></div>
          <div><dt>{t('Design', 'Дизайн')}</dt><dd>{stack.design.join(', ')}</dd></div>
          {earlier.length > 0 && <div><dt>{t('Earlier', 'Раньше')}</dt><dd>{earlier.join(', ')}</dd></div>}
        </dl>
      </section>

      {real(person.email) && (
        <footer className="cv-in cv-foot">
          <p>{t('Write to me:', 'Напишите мне:')} <a href={`mailto:${person.email}`}>{person.email}</a></p>
          <p><a href="/">{t('The same résumé, served on a pizza table', 'То же резюме, но на столе пиццерии')}</a></p>
        </footer>
      )}
    </main>
  );
}
