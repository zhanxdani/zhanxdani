import { useEffect, useMemo, useState } from 'react';
import { HOUSE_PIZZA, real } from '../content';
import type { Product } from '../content';
import { some, t } from '../lang';
import { taken as slices, useDesk } from './desk';
import type { Frame } from './layout';

type Fact = { key: string; label: string; text?: string; chips?: string[]; url?: string };

const STAMP: Record<Product['status'], string> = t({ live: 'Live', demo: 'By invitation', idea: 'In the oven' }, { live: 'Работает', demo: 'По приглашениям', idea: 'В печи' });
const TASTE: Record<Product['status'], string> = t(
  { live: 'It is live. Go and try it:', demo: 'Served by invitation for now. Read the menu at the door:', idea: 'Still in the oven. The smell is already here:' },
  { live: 'Уже работает. Зайдите и попробуйте:', demo: 'Пока подаётся по приглашениям. Меню висит у входа:', idea: 'Ещё в печи, но запах уже здесь:' },
);
/** Every box is printed in one colour, as pizza boxes are. */
const INKS = ['#b5302a', '#1c5f5c', '#7d4212', '#2f4a86', '#74305c', '#3f6420', '#99451b', '#5a3f86'];

/** A project is read slice by slice: each slice of its pizza is one thing worth knowing. */
function factsOf(p: Product): Fact[] {
  const out: Fact[] = [{ key: 'what', label: t('What it is', 'Что это'), text: p.blurb }];
  if (real(p.role)) out.push({ key: 'role', label: t('My part', 'Моя роль'), text: p.role });
  if (real(p.proud)) out.push({ key: 'proud', label: t('Proud of', 'Чем горжусь'), text: p.proud });
  const more = p.highlights?.find(real);
  if (more) out.push({ key: 'more', label: t('What else', 'Что ещё'), text: more });
  if (p.stack.length) out.push({ key: 'stack', label: t('Baked with', 'На чём испечено'), chips: p.stack });
  const label = t('Taste it', 'Попробовать');
  out.push(p.url
    ? { key: 'taste', label, text: TASTE[p.status], url: p.url }
    : { key: 'taste', label, text: p.status === 'idea' ? t('Still in the oven. Not served yet.', 'Ещё в печи. Пока не подаём.') : t('A private kitchen: this one runs for its owner only.', 'Домашняя кухня: готовит только для своего хозяина.') });
  return out;
}

/** The outline of slice `i` of `n`, as a clip path over the square picture of the pizza. */
function wedge(i: number, n: number) {
  const a0 = (i / n) * 360 - 90 + 1.2, a1 = ((i + 1) / n) * 360 - 90 - 1.2;
  const pts = ['50% 50%'];
  for (let a = a0; a <= a1 + 0.01; a += (a1 - a0) / 10) {
    const r = (a * Math.PI) / 180;
    pts.push(`${(50 + Math.cos(r) * 49).toFixed(2)}% ${(50 + Math.sin(r) * 49).toFixed(2)}%`);
  }
  return `polygon(${pts.join(',')})`;
}
/** Which way a slice leaves the box. */
function away(i: number, n: number, d: number) {
  const r = (((i + 0.5) / n) * 360 - 90) * (Math.PI / 180);
  return `translate(${(Math.cos(r) * d).toFixed(1)}px, ${(Math.sin(r) * d).toFixed(1)}px)`;
}

/** The poster on the lid. From afar the small copy will do that the stand in the diner uses; a picture of one's own may have none. */
function Poster({ p }: { p: Product }) {
  const near = useDesk((s) => s.near.includes(p.id)), [none, setNone] = useState(false);
  const src = near || none ? p.art : p.art.replace(/^\/art\/([\w-]+\.webp)$/, '/art/small/$1');
  return <img className="lid-art" src={src} alt={p.artAlt} width="1024" height="768" draggable={false} onError={() => setNone(true)} />;
}

/** A project in its box. The lid carries its poster; inside is a pizza to be read slice by slice. */
export function PizzaBox({ p, f, i: nth, onToggle }: { p: Product; f: Frame; i: number; onToggle: (id: string) => void }) {
  const open = useDesk((s) => s.open.includes(p.id));
  // what is inside is fetched when the box is opened for the first time
  const [seen, setSeen] = useState(open);
  if (open && !seen) setSeen(true);
  const facts = useMemo(() => factsOf(p), [p]);
  // the first slice is already out when the box opens, so there is something to read at once
  const [taken, setTaken] = useState(() => { const out = (slices.get(p.id) ?? []).filter((i) => i < facts.length); return out.length ? out : [0]; });
  const now = taken[taken.length - 1], fact = facts[now], left = facts.length - taken.length;
  const take = (i: number) => setTaken((all) => [...all.filter((v) => v !== i), i]);
  useEffect(() => { slices.set(p.id, taken); }, [p.id, taken]);
  const tab = open ? 0 : -1;
  const howMany = left > 0
    ? t(`${left} ${left === 1 ? 'slice' : 'slices'} left, take one`, `${some(left, 'Остался', 'Осталось', 'Осталось')} ${left} ${some(left, 'кусок', 'куска', 'кусков')}, берите`)
    : t('Box empty. You know it all.', 'Коробка пуста. Теперь вы знаете всё.');

  return (
    <section
      className={`pbox${open ? ' open' : ''}`} id={`box-${p.id}`} data-frame={p.id} aria-label={p.name}
      style={{ left: f.x, top: f.y, width: f.w, height: f.h, rotate: `${f.turn}deg`, '--print': INKS[nth % INKS.length] } as React.CSSProperties}
    >
      <div className="pbox-base">
        <div className="pbox-paper" />
        <div className="pizza" aria-hidden={!open}>
          {facts.map((it, i) => {
            const gone = taken.includes(i), held = i === now;
            return (
              <button
                key={it.key}
                type="button"
                className={`slice${held ? ' held' : gone ? ' gone' : ''}`}
                style={{ clipPath: wedge(i, facts.length), transform: held ? away(i, facts.length, 16) : gone ? `${away(i, facts.length, 70)} scale(0.7)` : undefined, backgroundImage: seen ? `url(${p.pizza ?? HOUSE_PIZZA})` : undefined }}
                onClick={() => take(i)}
                tabIndex={tab}
                aria-label={`${it.label}${gone && !held ? t(' (eaten)', ' (съедено)') : ''}`}
                aria-pressed={held}
              />
            );
          })}
        </div>
        <div className="pbox-count">{howMany}</div>
      </div>

      <div className="pbox-lid">
        <button type="button" className="lid-face lid-out" onClick={() => onToggle(p.id)} tabIndex={open ? -1 : 0} aria-expanded={open}>
          <Poster p={p} />
          <span className={`lid-stamp ${p.status}`}>{STAMP[p.status]}</span>
          <span className="lid-name">{p.name}</span>
          <span className="lid-kind">{p.kind}</span>
          {p.secret && <span className="lid-tape">{t('Classified', 'Секретно')}</span>}
          <span className="lid-hint">{t('Open the box', 'Открыть коробку')}</span>
        </button>

        <div className="lid-face lid-in" aria-hidden={!open}>
          <header>
            <div>
              <h2>{p.name}</h2>
              <p>{p.kind}</p>
            </div>
            <button type="button" className="lid-close" onClick={() => onToggle(p.id)} tabIndex={tab} aria-label={`${t('Close', 'Закрыть')} ${p.name}`}>×</button>
          </header>
          <nav>
            {facts.map((it, i) => (
              <button key={it.key} type="button" className={i === now ? 'on' : taken.includes(i) ? 'done' : ''} onClick={() => take(i)} tabIndex={tab}>
                {it.label}
              </button>
            ))}
          </nav>
          <div className="lid-fact" key={fact.key}>
            {fact.text && <p>{fact.text}</p>}
            {fact.chips && <ul className="chips">{fact.chips.map((c) => <li key={c}>{c}</li>)}</ul>}
            {fact.url && <a className="lid-link" href={fact.url} target="_blank" rel="noreferrer" tabIndex={tab}>{fact.url.replace(/^https?:\/\//, '')}</a>}
          </div>
          {/* what it really looks like, where there is a screenshot */}
          <div className="lid-poster" style={{ backgroundImage: seen ? `url(${p.shot ?? p.art})` : undefined }} role="img" aria-label={(p.shot && p.shotAlt) || p.artAlt} />
        </div>
      </div>
    </section>
  );
}
