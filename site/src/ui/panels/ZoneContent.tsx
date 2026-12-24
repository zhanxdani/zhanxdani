import { useStore } from '../../state/store';
import { products, cvFile, fuelRods, stack, aiWorkflow, stats, dataScience, about, person, experience, real } from '../../content';
import { holding, lookInto } from '../../scene/seat/counter';
import { PLACES } from '../../scene/seat/places';
import type { ZoneId } from '../../content';
import { Typed, CountUp } from './Crt';

/** The way from a zone's panel into first person. */
function Sit({ zone }: { zone: ZoneId }) {
  const sit = useStore((s) => s.sit);
  return <p className="row"><button className="btn" onClick={() => sit(zone)}>{PLACES[zone]!.invite}</button></p>;
}

export function MenuContent() {
  const selected = useStore((s) => s.selectedPizza);
  const viewed = useStore((s) => s.viewedPizzas);
  const viewPizza = useStore((s) => s.viewPizza);
  const p = products.find((x) => x.id === selected);
  const regular = products.filter((x) => !x.secret);
  const unlocked = regular.every((x) => viewed.includes(x.id));
  if (!p) {
    return (
      <>
        <Typed as="h2" text="TODAY'S ATOMIC SPECIALS" cps={40} />
        <Sit zone="menu" />
        <p className="dim">Lift a cloche, or pick a poster:</p>
        <ul className="menu-grid">
          {products.map((x, i) => {
            const locked = x.secret && !unlocked;
            const wide = i === products.length - 1 && products.length % 2 === 1;
            return (
              <li key={x.id} className={wide ? 'wide' : undefined}>
                {locked ? (
                  <div className="pcard locked">
                    <span className="pcard-stripes" aria-hidden />
                    <span><span className="pcard-name">CLASSIFIED</span><span className="pcard-kind">taste every pizza to declassify</span></span>
                  </div>
                ) : (
                  <button className={`pcard ${viewed.includes(x.id) ? 'seen' : ''}`} onClick={() => viewPizza(x.id)}>
                    <img src={x.art} alt="" width={1024} height={768} loading="lazy" decoding="async" />
                    <span className="pcard-cap"><span className="pcard-name">{x.name}</span><span className="pcard-kind">{x.kind}</span></span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <p className="dim">{regular.filter((r) => viewed.includes(r.id)).length}/{regular.length} tasted</p>
      </>
    );
  }
  return (
    <>
      <img className="pdetail-art" src={p.art} alt={p.artAlt} width={1024} height={768} decoding="async" />
      <Typed as="h2" text={`${p.name.toUpperCase()}  ·  ${p.status.toUpperCase()}`} cps={40} />
      <p className="dim">{p.kind}</p>
      <Typed text={p.blurb} cps={90} delay={300} />
      {real(p.role) && <p><b>My role:</b> {p.role}</p>}
      {real(p.proud) && <p><b>Proud of:</b> {p.proud}</p>}
      {p.stack.length > 0 && <p className="tags">{p.stack.map((s) => <span key={s}>{s}</span>)}</p>}
      <p className="row">
        {holding(p.id) && <button className="btn" onClick={() => lookInto(p.id)}>Look inside</button>}
        {p.url && <a className={`btn ${holding(p.id) ? 'ghost' : ''}`} href={p.url} target="_blank" rel="noreferrer">OPEN ↗</a>}
        <button className="btn ghost" onClick={() => viewPizza(null)}>ALL PIZZAS</button>
      </p>
    </>
  );
}

export function ReactorContent() {
  return (
    <>
      <Typed as="h2" text="FUEL RODS LOADED" cps={40} />
      <ul className="rods">
        {fuelRods.map((r, i) => (
          <li key={r.name} style={{ animationDelay: `${0.3 + i * 0.28}s` }}><b>{r.name}</b><span className="dim">{r.note}</span></li>
        ))}
      </ul>
      <p className="dim">Reserve fuel: {stack.earlier.join(' · ')}</p>
      <p className="dim">Design: {stack.design.join(' · ')}</p>
    </>
  );
}

export function ChefContent() {
  return (
    <>
      <Typed as="h2" text={aiWorkflow.headline.toUpperCase()} cps={40} />
      <div className="stats">
        {stats.filter((s) => s.id !== 'weeks').map((s) => (
          <div key={s.id} className="stat"><b><CountUp value={s.value} suffix={s.suffix} /></b><span>{s.label}</span></div>
        ))}
      </div>
      <ol className="steps">
        {aiWorkflow.steps.map((s, i) => <li key={s.name} style={{ animationDelay: `${0.2 + i * 0.25}s` }}><b>{s.name}</b> {s.text}</li>)}
      </ol>
    </>
  );
}

export function DataContent() {
  return (
    <>
      <Typed as="h2" text="DATA LAB · ONLINE" cps={40} />
      <Typed text={dataScience.intro} cps={80} delay={200} />
      <Sit zone="datalab" />
      {dataScience.projects.map((p) => (
        <p key={p.name}><b>{p.name}</b> — {p.text} <a href={p.url} target="_blank" rel="noreferrer">repo ↗</a></p>
      ))}
      <p className="tags">{dataScience.tools.map((t) => <span key={t}>{t}</span>)}</p>
      {dataScience.figures.length > 0 && (
        <div className="stats">
          {dataScience.figures.map((f) => <div key={f.label} className="stat"><b><CountUp value={f.value} suffix={f.suffix} /></b><span>{f.label}</span></div>)}
        </div>
      )}
      {/* the way into the operator console: reads as an idle shell prompt */}
      <button type="button" className="op-prompt" aria-label="Operator console" onClick={() => useStore.getState().set({ admin: true })}>operator@datalab:~$ <span className="cursor">▌</span></button>
    </>
  );
}

export function AboutContent() {
  return (
    <>
      <Typed as="h2" text={about.headline.toUpperCase()} cps={40} />
      <p className="path">{person.path.map((p, i) => <span key={p}>{i > 0 && ' → '}<b>{p}</b></span>)}</p>
      {about.paragraphs.map((p, i) => <Typed key={i} text={p} cps={110} delay={300 + i * 900} />)}
      <p className="dim">{person.current}</p>
      <details><summary>Engineering stories</summary>
        {about.stories.map((s) => <p key={s.title}><b>{s.title}</b> {s.text}</p>)}
      </details>
      <details><summary>Experience</summary>
        {experience.filter((j) => real(j.role)).map((j) => <p key={`${j.role} ${j.company}`}><b>{j.role}</b>{real(j.company) && ` · ${j.company}`}{real(j.period) && <> · <span className="dim">{j.period}</span></>}</p>)}
      </details>
    </>
  );
}

export function DeliveryContent() {
  return (
    <>
      <Typed as="h2" text="DELIVERY · ANYWHERE IN THE WASTELAND" cps={40} />
      <p><b>{person.name}</b> · {person.title}<br /><span className="dim">{person.location} · {person.languages.join(', ')}</span></p>
      <p className="row">
        <a className="btn" href={person.links.cvPdf} download={cvFile}>DOWNLOAD CV (PDF)</a>
        <a className="btn ghost" href="/cv">PLAIN CV</a>
      </p>
      <ul className="links">
        <li><a href={person.links.github} target="_blank" rel="noreferrer">GitHub ↗</a></li>
        {real(person.links.linkedin) && <li><a href={person.links.linkedin} target="_blank" rel="noreferrer">LinkedIn ↗</a></li>}
        {real(person.email) && <li><a href={`mailto:${person.email}`}>{person.email}</a></li>}
        <li><a href={person.links.x} target="_blank" rel="noreferrer">X ↗</a></li>
      </ul>
    </>
  );
}
