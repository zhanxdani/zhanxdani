import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { about, aiWorkflow, cvFile, dataScience, education, experience, figure, person, products, real, stack, stats, HOUSE_PIZZA } from '../content';
import type { Product } from '../content';
import { useCanvas } from './useCanvas';
import type { Rect } from './useCanvas';
import './table.css';

const BOX = 400;
const STEP = 480;
const BOX_Y = 900;
const LOW_Y = 1420;

type Fact = { key: string; label: string; text?: string; chips?: string[]; url?: string };

const STAMP: Record<Product['status'], string> = { live: 'Hot · live', demo: 'By invitation', idea: 'In the oven' };
const TASTE: Record<Product['status'], string> = { live: 'It is live. Go and try it:', demo: 'Served by invitation for now. Read the menu at the door:', idea: 'Still in the oven. The smell is already here:' };

/** A project is read slice by slice: each slice of its pizza is one thing worth knowing. */
function factsOf(p: Product): Fact[] {
  const out: Fact[] = [{ key: 'what', label: 'What it is', text: p.blurb }];
  if (real(p.role)) out.push({ key: 'role', label: 'My part', text: p.role });
  if (real(p.proud)) out.push({ key: 'proud', label: 'Proud of', text: p.proud });
  if (p.stack.length) out.push({ key: 'stack', label: 'Baked with', chips: p.stack });
  out.push(p.url
    ? { key: 'taste', label: 'Taste it', text: TASTE[p.status], url: p.url }
    : { key: 'taste', label: 'Taste it', text: p.status === 'idea' ? 'Still in the oven. Not served yet.' : 'A private kitchen: this one runs for its owner only.' });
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

type BoxProps = {
  p: Product; n: number; x: number; open: boolean;
  onToggle: (id: string) => void;
};

function PizzaBox({ p, n, x, open, onToggle }: BoxProps) {
  const facts = useMemo(() => factsOf(p), [p]);
  // the first slice is already out when the box opens, so there is something to read at once
  const [taken, setTaken] = useState<number[]>([0]);
  const now = taken[taken.length - 1];
  const fact = facts[now];
  const take = (i: number) => setTaken((t) => [...t.filter((v) => v !== i), i]);
  const left = facts.length - taken.length;

  return (
    <section className={`pbox${open ? ' open' : ''}`} style={{ left: x, top: BOX_Y }} id={`box-${p.id}`} aria-label={p.name}>
      <div className="frame-name" style={{ top: open ? -BOX - 30 : -30 }}>Menu / {p.name}</div>

      <div className="pbox-base">
        <div className="pbox-paper" />
        <div className="pizza" aria-hidden={!open}>
          {facts.map((f, i) => {
            const gone = taken.includes(i), held = i === now;
            return (
              <button
                key={f.key}
                type="button"
                className={`slice${held ? ' held' : gone ? ' gone' : ''}`}
                style={{ clipPath: wedge(i, facts.length), transform: held ? away(i, facts.length, 16) : gone ? `${away(i, facts.length, 70)} scale(0.7)` : undefined, backgroundImage: `url(${p.pizza ?? HOUSE_PIZZA})` }}
                onClick={() => take(i)}
                tabIndex={open ? 0 : -1}
                aria-label={`${f.label}${gone && !held ? ' (eaten)' : ''}`}
                aria-pressed={held}
              />
            );
          })}
        </div>
        <div className="pbox-count">{left > 0 ? `${left} ${left === 1 ? 'slice' : 'slices'} left · tap a slice` : 'Box empty. You know it all.'}</div>
      </div>

      <div className="pbox-lid">
        <button type="button" className="lid-face lid-out" onClick={() => onToggle(p.id)} tabIndex={open ? -1 : 0} aria-expanded={open}>
          <span className="lid-no">Box No {String(n).padStart(2, '0')}</span>
          <span className={`lid-stamp ${p.status}`}>{STAMP[p.status]}</span>
          <span className="lid-art" style={{ backgroundImage: `url(${p.art})` }} role="img" aria-label={p.artAlt} />
          <span className="lid-name">{p.name}</span>
          <span className="lid-kind">{p.kind}</span>
          <span className="lid-hint">open the box</span>
          {p.secret && <span className="lid-tape">Classified</span>}
        </button>

        <div className="lid-face lid-in" aria-hidden={!open}>
          <header>
            <div>
              <h3>{p.name}</h3>
              <p>{p.kind}</p>
            </div>
            <button type="button" className="lid-close" onClick={() => onToggle(p.id)} tabIndex={open ? 0 : -1} aria-label={`Close ${p.name}`}>×</button>
          </header>
          <nav>
            {facts.map((f, i) => (
              <button key={f.key} type="button" className={i === now ? 'on' : taken.includes(i) ? 'done' : ''} onClick={() => take(i)} tabIndex={open ? 0 : -1}>
                {f.label}
              </button>
            ))}
          </nav>
          <div className="lid-fact" key={fact.key}>
            {fact.text && <p>{fact.text}</p>}
            {fact.chips && <ul className="chips">{fact.chips.map((c) => <li key={c}>{c}</li>)}</ul>}
            {fact.url && <a className="lid-link" href={fact.url} target="_blank" rel="noreferrer" tabIndex={open ? 0 : -1}>{fact.url.replace(/^https?:\/\//, '')} ↗</a>}
          </div>
          <div className="lid-poster" style={{ backgroundImage: `url(${p.art})` }} role="img" aria-label={p.artAlt} />
        </div>
      </div>
    </section>
  );
}

/** What is left of somebody's lunch: a plate with one bitten slice and the crusts. */
function Leftovers({ x, y }: { x: number; y: number }) {
  return (
    <svg className="leftovers" style={{ left: x, top: y }} width="320" height="320" viewBox="0 0 320 320" aria-hidden>
      <circle cx="160" cy="164" r="150" fill="rgba(60,30,10,0.25)" />
      <circle cx="160" cy="160" r="150" fill="#f6ecd4" />
      <circle cx="160" cy="160" r="112" fill="none" stroke="#e4d3ad" strokeWidth="3" />
      <circle cx="160" cy="160" r="141" fill="none" stroke="#d9453a" strokeWidth="5" strokeDasharray="2 12" />
      <g transform="rotate(-24 160 160)">
        <path d="M160 70 L214 214 Q160 236 106 214 Z" fill="#e9b949" />
        <path d="M209 201 L214 214 Q160 236 106 214 L111 201 Q160 221 209 201 Z" fill="#c98a3c" />
        <circle cx="160" cy="150" r="13" fill="#c8402f" /><circle cx="178" cy="188" r="12" fill="#c8402f" /><circle cx="141" cy="184" r="10" fill="#c8402f" />
        <circle cx="162" cy="118" r="4" fill="#4f7a3a" /><circle cx="150" cy="204" r="4" fill="#4f7a3a" />
        {/* the bites */}
        <circle cx="160" cy="66" r="24" fill="#f6ecd4" /><circle cx="141" cy="92" r="13" fill="#f6ecd4" /><circle cx="181" cy="96" r="12" fill="#f6ecd4" />
      </g>
      <path d="M62 196 q10 34 44 44" fill="none" stroke="#c98a3c" strokeWidth="15" strokeLinecap="round" />
      <path d="M236 92 q26 18 26 52" fill="none" stroke="#b97a32" strokeWidth="13" strokeLinecap="round" />
      <circle cx="96" cy="112" r="3" fill="#c98a3c" /><circle cx="118" cy="92" r="2" fill="#c98a3c" /><circle cx="232" cy="222" r="3" fill="#c98a3c" /><circle cx="214" cy="244" r="2" fill="#c98a3c" />
    </svg>
  );
}

type Item = Rect & { id: string; label: string; box?: boolean };

type Props = {
  /** False while the diner is in front: the table then leaves the keyboard alone. */
  active?: boolean;
  /** How far the 3D diner has got behind the table; 'none' when this device cannot run it. */
  diner?: 'none' | 'loading' | 'ready';
  onDiner?: () => void;
};

export default function Table({ active = true, diner = 'none', onDiner }: Props) {
  // a #link to a project arrives with its box already open
  const [open, setOpen] = useState<string[]>(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    return products.some((p) => p.id === id) ? [id] : [];
  });
  const zoomLabel = useRef<HTMLSpanElement>(null);
  const miniView = useRef<HTMLDivElement>(null);

  const items = useMemo<Item[]>(() => [
    { id: 'placemat', label: 'Who is cooking', x: 120, y: 100, w: 780, h: 560 },
    { id: 'tickets', label: 'Order tickets', x: 960, y: 100, w: 872, h: 250 },
    { id: 'notes', label: 'Kitchen stories', x: 960, y: 400, w: 872, h: 260 },
    ...products.map((p, i) => ({ id: p.id, label: p.name, x: 120 + i * STEP, y: BOX_Y, w: BOX, h: BOX, box: true })),
    { id: 'menu', label: 'Stack', x: 120, y: LOW_Y, w: 440, h: 520 },
    { id: 'check', label: 'How I work with AI', x: 620, y: LOW_Y, w: 420, h: 560 },
    { id: 'receipt', label: 'Experience', x: 1100, y: LOW_Y, w: 420, h: 696 },
    { id: 'datalab', label: 'Data Lab', x: 1580, y: LOW_Y, w: 440, h: 460 },
    { id: 'napkin', label: 'Contact', x: 2080, y: LOW_Y, w: 380, h: 380 },
  ], []);
  const W = Math.max(2580, 120 + products.length * STEP + 40), H = 2160;
  const whole = useMemo<Rect>(() => ({ x: 0, y: 0, w: W, h: H }), [W]);
  const MINI = 176 / W;

  const { viewport, world, zoomBy, flyTo, centerOn } = useCanvas((v, size) => {
    if (zoomLabel.current) zoomLabel.current.textContent = `${Math.round(v.k * 100)}%`;
    const m = miniView.current;
    if (m) {
      m.style.left = `${(-v.x / v.k) * MINI}px`;
      m.style.top = `${(-v.y / v.k) * MINI}px`;
      m.style.width = `${(size.w / v.k) * MINI}px`;
      m.style.height = `${(size.h / v.k) * MINI}px`;
    }
  });

  /** The frame to show for an item: an open box is twice as tall, its lid lies above it. */
  const frameOf = useCallback((it: Item, opened: boolean): Rect => (it.box && opened ? { x: it.x - 20, y: it.y - BOX - 40, w: BOX + 40, h: BOX * 2 + 90 } : { x: it.x - 30, y: it.y - 50, w: it.w + 60, h: it.h + 80 }), []);

  const goTo = useCallback((id: string) => {
    const it = items.find((v) => v.id === id);
    if (!it) return;
    if (it.box) setOpen((o) => (o.includes(id) ? o : [...o, id]));
    flyTo(frameOf(it, true), 1.15);
    history.replaceState(null, '', `#${id}`);
  }, [items, flyTo, frameOf]);

  const toggle = useCallback((id: string) => {
    const it = items.find((v) => v.id === id);
    const opening = !open.includes(id);
    setOpen((o) => (opening ? [...o, id] : o.filter((v) => v !== id)));
    if (it && opening) { flyTo(frameOf(it, true), 1.15); history.replaceState(null, '', `#${id}`); }
  }, [items, open, flyTo, frameOf]);

  // first view: the whole table on a wide screen, the placemat on a phone; a #link goes straight to its item
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    const it = items.find((v) => v.id === id);
    if (it) flyTo(frameOf(it, true), 1.15, true);
    else if (window.innerWidth < 760) flyTo({ x: 90, y: 60, w: 840, h: 640 }, 1, true);
    else flyTo(whole, 1, true);
  }, [items, flyTo, frameOf, whole]);

  useEffect(() => {
    if (!active) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen([]);
      else if (e.key === '+' || e.key === '=') zoomBy(1.25);
      else if (e.key === '-') zoomBy(0.8);
      else if (e.key === '0') flyTo(whole);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [active, zoomBy, flyTo, whole]);

  const jobs = experience.filter((j) => real(j.role) && real(j.text));
  const firstBox = items.find((v) => v.box);

  return (
    <div className="table-app">
      <div className="tb-viewport" ref={viewport}>
        <div className="tb-world" ref={world} style={{ width: W, height: H }}>
          <div className="tb-cloth" />

          {/* ---------- who is cooking ---------- */}
          <section className="placemat" style={{ left: 120, top: 100 }}>
            <div className="frame-name">Who is cooking</div>
            <img src="/art/emblem.webp" alt="" className="placemat-emblem" />
            <p className="placemat-over">{person.nickname}&apos;s Pizza · the table</p>
            <h1>{person.name}</h1>
            <p className="placemat-title">{person.title}</p>
            <p className="placemat-pitch">{person.pitch}</p>
            <ol className="placemat-path">{person.path.map((s) => <li key={s}>{s}</li>)}</ol>
            <p className="placemat-meta">{person.location} · {person.languages.join(', ')}</p>
            <div className="placemat-links">
              <a href={person.links.github} target="_blank" rel="noreferrer">GitHub</a>
              {real(person.links.linkedin) && <a href={person.links.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
              <a href={person.links.x} target="_blank" rel="noreferrer">X</a>
              <a href={person.links.cvPdf} download={cvFile}>CV as PDF</a>
            </div>
          </section>

          {/* ---------- numbers, as tickets on the kitchen rail ---------- */}
          <section className="tickets" style={{ left: 960, top: 100 }}>
            <div className="frame-name">Order tickets</div>
            <div className="rail" />
            {stats.map((s, i) => {
              const n = figure(s.value, s.suffix);
              return (
                <div className="ticket" key={s.id} style={{ rotate: `${[-2, 1.5, -1, 2.5][i % 4]}deg` }}>
                  <b className={n.length > 4 ? 'long' : undefined}>{n}</b>
                  <span>{s.label}</span>
                </div>
              );
            })}
          </section>

          <section className="notes" style={{ left: 960, top: 400 }}>
            <div className="frame-name">Kitchen stories</div>
            {about.stories.slice(0, 3).map((s, i) => (
              <article className="note" key={s.title} style={{ rotate: `${[1.5, -2, 1][i]}deg` }}>
                <h4>{s.title}</h4>
                <p>{s.text}</p>
              </article>
            ))}
          </section>

          <Leftovers x={1900} y={170} />

          <p className="tb-shout" style={{ left: 120, top: 742 }}>Today&apos;s menu <span>every box is a project · open one and eat it slice by slice</span></p>

          {products.map((p, i) => (
            <PizzaBox key={p.id} p={p} n={i + 1} x={120 + i * STEP} open={open.includes(p.id)} onToggle={toggle} />
          ))}

          {firstBox && !open.length && (
            <div className="tb-cursor" style={{ left: firstBox.x + BOX - 70, top: BOX_Y + BOX - 60 }} aria-hidden>
              <svg width="22" height="24" viewBox="0 0 22 24"><path d="M2 2 L2 20 L7.5 15 L11 23 L14 21.5 L10.5 14 L18 14 Z" fill="#d9453a" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" /></svg>
              <span>{person.nickname}: open me</span>
            </div>
          )}

          {/* ---------- stack, as the menu card ---------- */}
          <section className="menu-card" style={{ left: 120, top: LOW_Y }}>
            <div className="frame-name">Stack</div>
            <h3>Menu</h3>
            <h4>House specials</h4>
            <ul>{stack.current.map((s) => <li key={s}><span>{s}</span><i /><b>daily</b></li>)}</ul>
            <h4>From the cellar</h4>
            <ul>{stack.earlier.map((s) => <li key={s}><span>{s}</span><i /><b>aged</b></li>)}</ul>
            <h4>Plating</h4>
            <ul>{stack.design.map((s) => <li key={s}><span>{s}</span><i /><b>always</b></li>)}</ul>
          </section>

          {/* ---------- the AI workflow, as a guest check ---------- */}
          <section className="check" style={{ left: 620, top: LOW_Y }}>
            <div className="frame-name">How I work with AI</div>
            <h3>Guest check</h3>
            <p className="check-head">{aiWorkflow.headline}</p>
            <ol>{aiWorkflow.steps.map((s) => <li key={s.name}><b>{s.name}</b><span>{s.text}</span></li>)}</ol>
            <p className="check-total"><span>Served</span><b>to production</b></p>
          </section>

          {/* ---------- experience, as the till receipt ---------- */}
          <section className="receipt" style={{ left: 1100, top: LOW_Y }}>
            <div className="frame-name">Experience</div>
            <h3>{person.nickname}&apos;s Pizza</h3>
            <p className="receipt-sub">receipt · experience</p>
            {jobs.map((j) => (
              <div className="receipt-row" key={j.role}>
                <b>{j.role}</b>
                <div>{real(j.company) && <span>{j.company}</span>}{real(j.period) && <i>{j.period}</i>}</div>
                <p>{j.text}</p>
              </div>
            ))}
            <p className="receipt-sub">education</p>
            {education.map((e) => (
              <div className="receipt-row" key={e.school}>
                <b>{e.school}</b>
                <div>{real(e.note) && <span>{e.note}</span>}{real(e.period) && <i>{e.period}</i>}</div>
              </div>
            ))}
            <p className="receipt-thanks">*** thank you, come again ***</p>
          </section>

          {/* ---------- data science, as a side order ---------- */}
          <section className="side" style={{ left: 1580, top: LOW_Y }}>
            <div className="frame-name">Data Lab</div>
            <div className="side-clip" />
            <h3>Side order: {dataScience.headline}</h3>
            <p>{dataScience.intro}</p>
            {dataScience.projects.map((d) => (
              <div className="side-item" key={d.name}>
                <a href={d.url} target="_blank" rel="noreferrer">{d.name} ↗</a>
                <p>{d.text}</p>
              </div>
            ))}
            <ul className="chips">{dataScience.tools.map((t) => <li key={t}>{t}</li>)}</ul>
          </section>

          {/* ---------- contact, scribbled on a napkin ---------- */}
          <section className="napkin" style={{ left: 2080, top: LOW_Y }}>
            <div className="frame-name">Contact</div>
            <h3>Call the chef</h3>
            <p>Open to:</p>
            <ul>{person.openTo.map((o) => <li key={o}>{o}</li>)}</ul>
            <div className="napkin-links">
              {real(person.email) && <a href={`mailto:${person.email}`}>{person.email}</a>}
              <a href={person.links.github} target="_blank" rel="noreferrer">GitHub</a>
              {real(person.links.linkedin) && <a href={person.links.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
              <a href={person.links.x} target="_blank" rel="noreferrer">X</a>
            </div>
          </section>
        </div>
      </div>

      {/* ---------- the tool's own chrome ---------- */}
      <header className="tb-bar">
        <img src="/art/emblem.webp" alt="" />
        <span className="tb-file"><b>{person.nickname}&apos;s Pizza</b> / The table</span>
        <span className="tb-spacer" />
        {diner !== 'none' && (
          <a className={`tb-3d ${diner}`} href="/3d" onClick={(e) => { e.preventDefault(); onDiner?.(); }}>
            <i aria-hidden />
            <span>See it in 3D</span>
            <small>{diner === 'ready' ? 'the diner is ready' : 'warming up…'}</small>
          </a>
        )}
        <Link to="/cv">Plain CV</Link>
      </header>

      <nav className="tb-layers" aria-label="On the table">
        <p>On the table</p>
        {items.map((it) => (
          <button key={it.id} type="button" className={it.box ? `is-box${open.includes(it.id) ? ' on' : ''}` : ''} onClick={() => goTo(it.id)}>
            <i aria-hidden>{it.box ? '◔' : '▭'}</i>{it.label}
          </button>
        ))}
      </nav>

      <div className="tb-zoom">
        <button type="button" onClick={() => zoomBy(0.8)} aria-label="Zoom out">−</button>
        <span ref={zoomLabel}>100%</span>
        <button type="button" onClick={() => zoomBy(1.25)} aria-label="Zoom in">+</button>
        <button type="button" className="tb-fit" onClick={() => flyTo(whole)}>Whole table</button>
      </div>

      <div
        className="tb-mini"
        style={{ width: 176, height: H * MINI }}
        onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); centerOn((e.clientX - b.left) / MINI, (e.clientY - b.top) / MINI); }}
        aria-hidden
      >
        {items.map((it) => <i key={it.id} className={it.box ? 'is-box' : ''} style={{ left: it.x * MINI, top: it.y * MINI, width: it.w * MINI, height: it.h * MINI }} />)}
        <div ref={miniView} />
      </div>

      <p className="tb-help">Drag to move · scroll to pan · Ctrl/⌘ + scroll or pinch to zoom</p>
    </div>
  );
}
