import { useEffect } from 'react';
import { person, products, stats, stack, experience, education, dataScience, about } from '../content';
import './cv.css';

/** The plain, fast, ATS-friendly CV. Soft retro styling, no effects. */
export function CvPage() {
  useEffect(() => { document.title = `${person.name} — ${person.title} · CV`; }, []);
  const todo = (v: string) => v.startsWith('TODO');
  return (
    <main className="cv">
      <header className="cv-head">
        <div>
          <h1>{person.name}</h1>
          <p className="cv-title">{person.title}</p>
          <p className="cv-meta">{person.location} · {person.languages.join(', ')}</p>
        </div>
        <nav className="cv-links">
          <a href={person.links.github}>GitHub</a>
          {!todo(person.links.linkedin) && <a href={person.links.linkedin}>LinkedIn</a>}
          {!todo(person.email) && <a href={`mailto:${person.email}`}>{person.email}</a>}
          <a href={person.links.x}>X</a>
          <a href={person.links.cvPdf} download>Download PDF</a>
          <a href="/" className="cv-3d">Visit the 3D pizzeria</a>
        </nav>
      </header>

      <section>
        <h2>Summary</h2>
        <p>{person.pitch} {about.paragraphs[0]}</p>
        <p className="cv-path">{person.path.join(' → ')}. {person.current}</p>
      </section>

      <section>
        <h2>Numbers</h2>
        <ul className="cv-stats">
          {stats.map((s) => <li key={s.id}><b>{s.value}{s.suffix}</b> {s.label}</li>)}
        </ul>
      </section>

      <section>
        <h2>Products</h2>
        {products.map((p) => (
          <article key={p.id} className="cv-item cv-product">
            <img className="cv-art" src={p.art} alt="" width={1024} height={768} loading="lazy" decoding="async" />
            <div>
              <h3>{p.name} <span className="cv-kind">{p.kind} · {p.status}</span> {p.url && <a href={p.url}>{p.url.replace('https://', '')}</a>}</h3>
              <p>{p.blurb}</p>
              {(p.role || p.proud) && <p>{p.role && <><b>Role:</b> {p.role} </>}{p.proud && <><b>Highlights:</b> {p.proud}</>}</p>}
              {p.stack.length > 0 && <p className="cv-tags">{p.stack.join(' · ')}</p>}
            </div>
          </article>
        ))}
      </section>

      <section>
        <h2>How I work with AI</h2>
        <p>One founder, a team of AI agents: I write the spec, Claude Code writes most of the code, 240+ end-to-end tests run on a copy of the database, I read every change before it ships, and every push goes live automatically.</p>
      </section>

      <section>
        <h2>Skills</h2>
        <p><b>Current stack:</b> {stack.current.join(', ')}</p>
        <p><b>Earlier:</b> {stack.earlier.join(', ')}</p>
        <p><b>Design:</b> {stack.design.join(', ')}</p>
        <p><b>Data science:</b> {dataScience.tools.join(', ')}. {dataScience.projects.map((p) => <span key={p.name}>{p.name}: {p.text} (<a href={p.url}>repo</a>)</span>)}</p>
      </section>

      <section>
        <h2>Experience</h2>
        {experience.map((j) => (
          <article key={j.company} className="cv-item">
            <h3>{j.role} <span className="cv-kind">{j.company}</span></h3>
            <p className="cv-meta">{j.period}</p>
            <p>{j.text}</p>
          </article>
        ))}
      </section>

      <section>
        <h2>Education</h2>
        {education.map((e) => <p key={e.school}><b>{e.school}</b> — {e.note} <span className="cv-meta">{e.period}</span></p>)}
      </section>

      <section>
        <h2>Engineering stories</h2>
        {about.stories.map((s) => <p key={s.title}><b>{s.title}</b> {s.text}</p>)}
      </section>

      <footer className="cv-foot">
        <p>Open to: {person.openTo.join(' · ')}</p>
        <p>Older site: <a href={person.links.oldSite}>zhandani.work</a></p>
      </footer>
    </main>
  );
}
