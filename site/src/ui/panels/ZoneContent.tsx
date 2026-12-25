import { useStore } from '../../state/store';
import { products, cvFile, fuelRods, stack, aiWorkflow, stats, dataScience, about, person, experience, earlier, real, type Product, type ZoneId } from '../../content';
import { t } from '../../lang';
import { holding, lookInto } from '../../scene/seat/counter';
import { PLACES } from '../../scene/seat/places';
import { Typed, CountUp } from './Crt';

/** The way from a zone's panel into first person. */
function Sit({ zone }: { zone: ZoneId }) {
  const sit = useStore((s) => s.sit);
  return <p className="row"><button className="btn" onClick={() => sit(zone)}>{PLACES[zone]!.invite}</button></p>;
}

/** How far a product is, for those that cannot simply be opened. */
const STATE: Record<Product['status'], string> = t({ live: 'live', demo: 'demo by invitation', idea: 'still in the oven' }, { live: 'работает', demo: 'демо по приглашениям', idea: 'ещё в печи' });

export function MenuContent() {
  const selected = useStore((s) => s.selectedPizza);
  const viewed = useStore((s) => s.viewedPizzas);
  const viewPizza = useStore((s) => s.viewPizza);
  const p = products.find((x) => x.id === selected);
  const regular = products.filter((x) => !x.secret);
  const tasted = regular.filter((x) => viewed.includes(x.id)).length, unlocked = tasted === regular.length;
  if (!p) {
    return (
      <>
        <Typed as="h2" text={t("Today's atomic specials", 'Атомное меню дня')} cps={40} />
        <Sit zone="menu" />
        <p className="dim">{t('Lift a cloche, or pick a poster:', 'Поднимите колпак или выберите плакат:')}</p>
        <ul className="menu-grid">
          {products.map((x, i) => {
            const locked = x.secret && !unlocked;
            const wide = i === products.length - 1 && products.length % 2 === 1;
            return (
              <li key={x.id} className={wide ? 'wide' : undefined}>
                {locked ? (
                  <div className="pcard locked">
                    <span className="pcard-stripes" aria-hidden />
                    <span><span className="pcard-name">{t('Classified', 'Секретно')}</span><span className="pcard-kind">{t('Taste every pizza to declassify it', 'Попробуйте все пиццы, и гриф снимут')}</span></span>
                  </div>
                ) : (
                  <button className="pcard" onClick={() => viewPizza(x.id)}>
                    <img src={x.art} alt="" width={1024} height={768} loading="lazy" decoding="async" />
                    <span className="pcard-cap"><span className="pcard-name">{x.name}</span><span className="pcard-kind">{x.kind}</span></span>
                    {viewed.includes(x.id) && <span className="pcard-seen">{t('tasted', 'пробовали')}</span>}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <p className="dim">{t(`${tasted} of ${regular.length} tasted`, `Попробовано: ${tasted} из ${regular.length}`)}</p>
      </>
    );
  }
  return (
    <div key={p.id}>
      <img className="pdetail-art" src={p.art} alt={p.artAlt} width={1024} height={768} decoding="async" />
      <Typed as="h2" text={p.name} cps={40} />
      <p className="dim">{p.kind}, {STATE[p.status]}</p>
      <Typed text={p.blurb} cps={90} delay={0.3} />
      {real(p.role) && <p><b>{t('My role:', 'Моя роль:')}</b> {p.role}</p>}
      {real(p.proud) && <p><b>{t('Proud of:', 'Чем горжусь:')}</b> {p.proud}</p>}
      {p.stack.length > 0 && <p className="tags">{p.stack.map((s) => <span key={s}>{s}</span>)}</p>}
      <p className="row">
        {holding(p.id) && <button className="btn" onClick={() => lookInto(p.id)}>{t('Look inside', 'Заглянуть внутрь')}</button>}
        {p.url && <a className={`btn ${holding(p.id) ? 'ghost' : ''}`} href={p.url} target="_blank" rel="noreferrer">{t('Open the site', 'Открыть сайт')}</a>}
        <button className="btn ghost" onClick={() => viewPizza(null)}>{t('All pizzas', 'Все пиццы')}</button>
      </p>
    </div>
  );
}

export function ReactorContent() {
  return (
    <>
      <Typed as="h2" text={t('Fuel rods loaded', 'Топливные стержни загружены')} cps={40} />
      <ul className="rods">
        {fuelRods.map((r, i) => (
          <li key={r.name} style={{ animationDelay: `${0.3 + i * 0.28}s` }}><b>{r.name}</b><span className="dim">{r.note}</span></li>
        ))}
      </ul>
      {earlier.length > 0 && <p className="dim">{t('Reserve fuel:', 'Запасное топливо:')} {earlier.join(', ')}</p>}
      {stack.design.length > 0 && <p className="dim">{t('Design:', 'Дизайн:')} {stack.design.join(', ')}</p>}
    </>
  );
}

export function ChefContent() {
  return (
    <>
      <Typed as="h2" text={aiWorkflow.headline} cps={40} />
      <div className="stats">
        {stats.filter((s) => s.id !== 'weeks').map((s) => (
          <div key={s.id} className="stat"><b><CountUp value={s.value} suffix={s.suffix} /></b><span>{s.label}</span></div>
        ))}
      </div>
      <ol className="steps">
        {aiWorkflow.steps.map((s, i) => <li key={s.name} style={{ animationDelay: `${0.2 + i * 0.25}s` }}><span><b>{s.name}.</b> {s.text}</span></li>)}
      </ol>
    </>
  );
}

export function DataContent() {
  return (
    <>
      <Typed as="h2" text={t('The lab is online', 'Лаборатория на связи')} cps={40} />
      <Typed text={dataScience.intro} cps={80} delay={0.2} />
      <Sit zone="datalab" />
      {dataScience.projects.map((p) => (
        <p key={p.name}><b>{p.name}.</b> {p.text}{real(p.url) && <> <a href={p.url} target="_blank" rel="noreferrer">{t('Code on GitHub', 'Код на GitHub')}</a></>}</p>
      ))}
      <p className="tags">{dataScience.tools.map((s) => <span key={s}>{s}</span>)}</p>
      {dataScience.figures.length > 0 && (
        <div className="stats">
          {dataScience.figures.map((f) => <div key={f.label} className="stat"><b><CountUp value={f.value} suffix={f.suffix} /></b><span>{f.label}</span></div>)}
        </div>
      )}
      {/* the way into the operator console: reads as an idle shell prompt */}
      <button type="button" className="op-prompt" aria-label={t('Operator console', 'Консоль оператора')} onClick={() => useStore.getState().set({ admin: true })}>operator@datalab:~$ <span className="cursor">▌</span></button>
    </>
  );
}

export function AboutContent() {
  return (
    <>
      <Typed as="h2" text={about.headline} cps={40} />
      <ol className="path">{person.path.map((p) => <li key={p}><b>{p}</b></li>)}</ol>
      {about.paragraphs.map((p, i) => <Typed key={i} text={p} cps={110} delay={0.3 + i * 0.9} />)}
      <p className="dim">{person.current}</p>
      <details><summary>{t('Engineering stories', 'Инженерные истории')}</summary>
        {about.stories.map((s) => <p key={s.title}><b>{s.title}</b> {s.text}</p>)}
      </details>
      <details><summary>{t('Experience', 'Опыт')}</summary>
        {experience.filter((j) => real(j.role)).map((j) => (
          <p key={`${j.role} ${j.company}`}><b>{j.role}</b>{real(j.company) && `, ${j.company}`}{real(j.period) && <><br /><span className="dim">{j.period}</span></>}</p>
        ))}
      </details>
    </>
  );
}

export function DeliveryContent() {
  return (
    <>
      <Typed as="h2" text={t('Delivery anywhere in the wasteland', 'Доставка в любую точку пустоши')} cps={40} />
      <p>
        <b>{person.name}</b><br />{person.title}
        {real(person.location) && <><br /><span className="dim">{person.location}</span></>}
        {person.languages.length > 0 && <><br /><span className="dim">{t('Speaks', 'Языки:')} {person.languages.join(', ')}</span></>}
      </p>
      <p className="row">
        <a className="btn" href={person.links.cvPdf} download={cvFile}>{t('Download CV (PDF)', 'Скачать резюме (PDF)')}</a>
        <a className="btn ghost" href="/cv">{t('Plain CV', 'Обычное резюме')}</a>
      </p>
      <ul className="links">
        {real(person.email) && <li><a href={`mailto:${person.email}`}>{person.email}</a></li>}
        {real(person.links.linkedin) && <li><a href={person.links.linkedin} target="_blank" rel="noreferrer">LinkedIn</a></li>}
        <li><a href={person.links.github} target="_blank" rel="noreferrer">GitHub</a></li>
        <li><a href={person.links.x} target="_blank" rel="noreferrer">X</a></li>
      </ul>
    </>
  );
}
