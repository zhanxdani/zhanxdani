import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { person, products, tableText } from '../content';
import type { DinerState } from '../lib/wait';
import { keepers, t } from '../lang';
import { TOUCH } from '../lib/capability';
import { leave, left, type Left, moved, named, near, openBox, shutBox, useDesk } from './desk';
import { LangSwitch } from '../ui/LangSwitch';
import { Layers } from './Layers';
import { BOX, layOut, type Frame } from './layout';
import { Overlay, type Draw, type Say } from './Overlay';
import { PizzaBox } from './PizzaBox';
import { Check, DataSheet, MenuCard, Napkin, Notes, Placemat, Receipt, Tickets } from './Sheets';
import { Sign } from './Sign';
import { Things } from './Things';
import { useCanvas, type Flight, type Rect, type Size, type View } from './useCanvas';
import { Viewer } from './Viewer';
import './table.css';
import './tool.css';

const SHEETS: Record<string, typeof Placemat> = { placemat: Placemat, tickets: Tickets, notes: Notes, menu: MenuCard, check: Check, receipt: Receipt, datalab: DataSheet, napkin: Napkin };

/** A guided walk stays this long with each sheet, the way there included; the way takes `GLIDE`. */
const STAY = 4600, GLIDE = 1100;
/** How long a look into the viewer takes until one is inside. */
const DIVE = 620;
/** From this scale on the small print can be read. Whoever has seen this many sheets like that has studied the table. */
const LEGIBLE = 0.7, STUDIED = 6;

const PHONE = '(max-width: 760px)';
const onPhone = (tell: () => void) => { const m = window.matchMedia(PHONE); m.addEventListener('change', tell); return () => m.removeEventListener('change', tell); };
const isPhone = () => window.matchMedia(PHONE).matches;
/** The sheet that something on the table belongs to. */
const sheetOf = (el: EventTarget | null) => (el as Element | null)?.closest<HTMLElement>('[data-frame]')?.dataset.frame;

type Props = {
  /** False while the diner is in front: the table then leaves the keyboard alone. */
  active?: boolean;
  /** How far the 3D diner has got behind the table; 'none' when this device cannot run it. */
  diner?: DinerState;
  /** Into the diner, after so many milliseconds. */
  onDiner?: (after?: number) => void;
};

/**
 * The front page: the résumé laid out on a diner's table, which is moved about like the canvas of a design tool. The sheets
 * are real page content in one big plane (`world`); what the tool draws over them keeps its size and lies on the screen.
 */
export default function Table({ active = true, diner = 'none', onDiner }: Props) {
  const phone = useSyncExternalStore(onPhone, isPhone), has3D = diner !== 'none', ready = diner === 'ready';
  const layout = useMemo(() => layOut(phone, has3D), [phone, has3D]);
  const { W, H, frames, runner, shout, aside } = layout, MINI = 176 / W;
  const whole = useMemo<Rect>(() => ({ x: -34, y: -34, w: W + 68, h: H + 68 }), [W, H]);

  const zoomLabel = useRef<HTMLSpanElement>(null), mini = useRef<HTMLDivElement>(null), draw = useRef<Draw | null>(null);
  /** The whole table is in view, and stays so when the window changes. */
  const fitted = useRef(true);
  /** The visitor has moved about by himself, so the line that says how can go. */
  const [handy, setHandy] = useState(false);
  /** Which stop of the walk is being shown. */
  const [stop, setStop] = useState<number | null>(null);

  // ---------- who has read the table is shown the way into the 3D ----------
  const seen = useRef(new Set<string>()), rest = useRef(0), [studied, setStudied] = useState(false);
  const study = useCallback((v: View, w: number, h: number) => {
    window.clearTimeout(rest.current);
    rest.current = window.setTimeout(() => {
      if (v.k < LEGIBLE) return;
      for (const f of frames) {
        const x = v.x + (f.x + f.w / 2) * v.k, y = v.y + (f.y + f.h / 2) * v.k;
        if (x > 0 && x < w && y > 0 && y < h) seen.current.add(f.id);
      }
      if (seen.current.size >= STUDIED) setStudied(true);
    }, 900);
  }, [frames]);
  useEffect(() => () => window.clearTimeout(rest.current), []);

  /** The posters are fetched in full once one is close enough to a box to see the difference. */
  const sharpen = useCallback((v: View, { w, h }: Size) => {
    near(...frames.filter((f) => f.box && f.w * v.k * devicePixelRatio > 500
      && v.x + f.x * v.k < w && v.x + (f.x + f.w) * v.k > 0 && v.y + f.y * v.k < h && v.y + (f.y + f.h) * v.k > 0).map((f) => f.id));
  }, [frames]);

  /** Whether the table is on the move, and where over it the mouse is. */
  const going = useRef(false), mouse = useRef<[x: number, y: number] | null>(null);
  /** Marks the sheet or the thing that is under the mouse. As long as the table goes past below it, none is. */
  const point = (el: Element | null) => {
    const over = sheetOf(el) ?? el?.closest<HTMLElement>('[data-loose]')?.dataset.loose ?? null;
    if (useDesk.getState().over !== over) useDesk.setState({ over });
  };
  const { viewport, world, view, zoomBy, panBy, flyTo, centerOn, jump } = useCanvas({
    plane: { w: W, h: H },
    // called for every frame: what has not changed is not written again, and what makes React work or fetches something waits for the end
    onView: (v, size, moving) => {
      going.current = moving;
      if (!moving) {
        sharpen(v, size);
        // (the browser need not have noticed what has come under a mouse that did not move itself)
        if (mouse.current) point(document.elementFromPoint(...mouse.current));
      }
      const label = zoomLabel.current, percent = `${Math.round(v.k * 100)}%`, frame = mini.current;
      if (label && label.textContent !== percent) label.textContent = percent;
      if (frame) {
        const u = MINI / v.k, wide = `${(size.w * u).toFixed(1)}px`, high = `${(size.h * u).toFixed(1)}px`;
        if (frame.style.width !== wide) frame.style.width = wide;
        if (frame.style.height !== high) frame.style.height = high;
        frame.style.transform = `translate(${-v.x * u}px, ${-v.y * u}px)`;
        // a map is of no use as long as one sees all of the table
        frame.parentElement!.classList.toggle('idle', size.h > H * v.k && size.w > W * v.k);
      }
      draw.current?.to(v, size);
      study(v, size.w, size.h);
    },
    onHand: () => { fitted.current = false; setHandy(true); setStop(null); },
  });

  const fly = useCallback((r: Rect, o?: Flight) => { fitted.current = false; flyTo(r, o); }, [flyTo]);
  const showAll = useCallback((o?: Flight) => { flyTo(whole, o); fitted.current = true; }, [flyTo, whole]);
  /** Steps back from whatever one was looking at. */
  const stepBack = useCallback(() => { useDesk.setState({ picked: null }); showAll(); }, [showAll]);

  /** Fills the view with a sheet and the name above it. */
  const show = useCallback((f: Frame, flight?: Flight) => {
    // a sheet is as long as its text makes it, and an open box twice as tall: its lid lies above it
    const h = Math.max(f.h, world.current?.querySelector<HTMLElement>(`[data-frame="${CSS.escape(f.id)}"]`)?.offsetHeight ?? 0);
    const up = f.box && useDesk.getState().open.includes(f.id) ? BOX : 0;
    fly({ x: f.x - 16, y: f.y - up - 26, w: f.w + 32, h: h + up + 48 }, { maxK: 1.15, ...flight });
  }, [fly, world]);
  /** Goes to a sheet and picks it. A box is opened on the way, unless one only wants to stand before it. */
  const goTo = useCallback((id: string, { open = true, ...flight }: Flight & { open?: boolean } = {}) => {
    const f = frames.find((v) => v.id === id);
    if (!f) return;
    if (f.box && open) openBox(id);
    useDesk.setState({ picked: id });
    show(f, flight);
    history.replaceState(history.state, '', `#${id}`);
  }, [frames, show]);

  // ---------- the first view ----------
  // a #link goes straight to its sheet; else one sees the whole table, or on a small screen the sheet that says who it is
  const start = useCallback((as: Left | null = null) => {
    const vp = viewport.current;
    // whoever has switched the language finds the table as he left it
    if (as?.phone === phone) {
      if (as.fitted) { showAll({ instant: true }); return; }
      fitted.current = false;
      setHandy(true);
      jump(as.view);
    } else if (frames.some((f) => f.id === named())) goTo(named(), { instant: true });
    else if (phone || (vp && Math.min((vp.clientWidth - 262) / W, (vp.clientHeight - 94) / H) < 0.2)) show(frames[0], { instant: true });
    else showAll({ instant: true });
  }, [frames, phone, W, H, viewport, goTo, show, showAll, jump]);
  const begin = useRef(start), before = useRef(left);
  useLayoutEffect(() => { begin.current = start; });
  useLayoutEffect(() => { begin.current(before.current); before.current = null; }, [phone]);
  useEffect(() => {
    const keep = () => { const { picked, open } = useDesk.getState(); leave({ view: view.current, fitted: fitted.current, phone, picked, open, moved: [...moved] }); };
    keepers.add(keep);
    return () => { keepers.delete(keep); };
  }, [phone, view]);
  useEffect(() => {
    const size = () => { if (fitted.current) showAll({ instant: true }); }, hash = () => { if (named()) goTo(named()); };
    window.addEventListener('resize', size);
    window.addEventListener('hashchange', hash);
    return () => { window.removeEventListener('resize', size); window.removeEventListener('hashchange', hash); };
  }, [showAll, goTo]);

  // ---------- the walk: the author leads from sheet to sheet ----------
  const stops = useMemo(() => tableText.tour.flatMap(({ at, say }) => {
    const id = at === 'box' ? products[0].id : at;
    return id === 'boxes' || frames.some((f) => f.id === id) ? [{ id, say }] : [];
  }), [frames]);
  // the last stop can go while one is there: it is the way into a 3D that did not come after all
  if (stop !== null && !stops[stop]) setStop(null);
  useEffect(() => {
    if (stop === null) return;
    const s = stops[stop], shut = products.some((p) => p.id === s.id) && !useDesk.getState().open.includes(s.id);
    if (s.id === 'boxes') { useDesk.setState({ picked: null }); fly(layout.row, { ms: GLIDE }); } else goTo(s.id, { ms: GLIDE });
    const t = window.setTimeout(() => {
      if (shut) shutBox(s.id);
      setStop(stop + 1 < stops.length ? stop + 1 : null);
    }, STAY);
    return () => window.clearTimeout(t);
  }, [stop, stops, layout, fly, goTo]);
  /** What the visitor does himself ends the walk. */
  const mine = (f: () => void) => { setStop(null); f(); };
  const zoom = (by: number) => { fitted.current = false; zoomBy(by); };

  const toggle = useCallback((id: string) => {
    setStop(null);
    if (useDesk.getState().open.includes(id)) shutBox(id); else goTo(id);
  }, [goTo]);

  // ---------- into the 3D ----------
  const [diving, setDiving] = useState(false), back = useRef<View | null>(null);
  const enter = useCallback(() => { setStop(null); onDiner?.(); }, [onDiner]);
  /** Through the viewer: into its left lens, and out on the other side. */
  const dive = useCallback(() => {
    const vp = viewport.current?.getBoundingClientRect(), lens = world.current?.querySelector('.lens.left')?.getBoundingClientRect(), v = { ...view.current };
    if (!ready || !vp || !lens || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { enter(); return; }
    setStop(null);
    back.current = v;
    setDiving(true);
    const w = (lens.width * 0.7) / v.k;
    flyTo({ x: (lens.x + lens.width / 2 - vp.x - v.x) / v.k - w / 2, y: (lens.y + lens.height / 2 - vp.y - v.y) / v.k - w / 2, w, h: w }, { maxK: 14, ms: DIVE + 80 });
    onDiner?.(DIVE);
  }, [ready, enter, flyTo, onDiner, view, viewport, world]);
  // back from the diner, the table lies as it was left
  useLayoutEffect(() => {
    if (!active) { setDiving(false); return; }
    if (back.current) { jump(back.current); back.current = null; } else if (fitted.current) begin.current();
  }, [active, jump]);

  // says once that the 3D is there, and is gone again by itself
  const [note, setNote] = useState(false), [held, setHeld] = useState(false), was = useRef(diner);
  useEffect(() => {
    if (was.current !== 'ready' && ready && active) setNote(true);
    was.current = diner;
  }, [diner, ready, active]);
  useEffect(() => {
    if (!note || held) return;
    const t = window.setTimeout(() => setNote(false), 9000);
    return () => window.clearTimeout(t);
  }, [note, held]);

  // ---------- the author's cursor ----------
  const [opened, setOpened] = useState(() => useDesk.getState().open.length > 0);
  useEffect(() => useDesk.subscribe((s) => { if (s.open.length) setOpened(true); }), []);
  const cursor = useMemo<Say | null>(() => {
    const at = (id: string, text: string, dx: number, dy: number): Say | null => { const f = frames.find((v) => v.id === id); return f ? { x: f.x + f.w * dx, y: f.y + f.h * dy, text } : null; };
    const s = stop === null ? undefined : stops[stop];
    if (s) {
      // on a phone the words stand below the sheet, which fills the screen
      return s.id === 'boxes' ? { ...aside, text: s.say } : at(s.id, s.say, 0.82, products.some((p) => p.id === s.id) ? 0.8 : phone ? 0.97 : 0.9);
    }
    if (studied && ready) return at('viewer', tableText.inside, 0.62, 0.86);
    const first = opened ? null : at(products[0].id, tableText.openMe, phone ? 0.9 : -0.02, phone ? 1.02 : 0.42);
    return first && { ...first, left: !phone };
  }, [frames, stop, stops, aside, studied, ready, opened, phone]);

  // ---------- hands ----------
  useEffect(() => {
    if (!active) return;
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const pan: Record<string, [number, number]> = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] };
      if (e.key === 'Escape') {
        if (stop === null) { if (useDesk.getState().picked) useDesk.setState({ picked: null }); else useDesk.setState({ open: [] }); }
      } else if (e.key === '+' || e.key === '=') { fitted.current = false; zoomBy(1.25); } else if (e.key === '-') { fitted.current = false; zoomBy(0.8); } else if (e.key === '0') stepBack();
      else if (pan[e.key]) { fitted.current = false; panBy(...pan[e.key]); } else return;
      setStop(null);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [active, stop, zoomBy, panBy, stepBack]);

  const onClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('a, button, [data-loose]')) return;
    const id = sheetOf(e.target);
    if (!id) useDesk.setState({ picked: null });
    else if (useDesk.getState().picked !== id) mine(() => goTo(id));
  };
  const onMouse = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    mouse.current = [e.clientX, e.clientY];
    if (e.type === 'pointerover' && !going.current) point(e.target as Element);
  };
  // whoever goes from link to link with the keyboard is taken along
  const onFocus = (e: React.FocusEvent) => {
    const id = sheetOf(e.target);
    if (id && (e.target as HTMLElement).matches(':focus-visible') && useDesk.getState().picked !== id) mine(() => goTo(id, { open: false }));
  };

  const follow = t(`Follow ${person.nickname}`, `Идти за ${person.nickname}`);
  return (
    <div className={`table-app${stop !== null ? ' following' : ''}${diving ? ' diving' : ''}${layout.narrow ? ' narrow' : ''}`}>
      <div className="tb-viewport" ref={viewport} onClick={onClick} onPointerOver={onMouse} onPointerMove={onMouse} onPointerLeave={() => { mouse.current = null; point(null); }}>
        <div className="tb-world" ref={world} style={{ width: W, height: H }} onFocus={onFocus}>
          <div className="tb-top" />
          <div className="tb-runner" style={{ top: runner.y, height: runner.h }} />
          <div className="tb-shout" style={{ left: shout.x, top: shout.y }}>
            <h2>{tableText.menu}</h2>
            <p>{tableText.menuHint}</p>
          </div>
          {frames.map((f) => {
            const Of = SHEETS[f.id], i = products.findIndex((p) => p.id === f.id);
            if (Of) return <Of key={f.id} f={f} />;
            return f.box
              ? <PizzaBox key={f.id} p={products[i]} i={i} f={f} onToggle={toggle} />
              : <Viewer key={f.id} f={f} state={diner} awake={active} title={tableText.viewer} onLook={dive} />;
          })}
          <Things layout={layout} view={view} redraw={() => draw.current?.again()} onTap={(id) => { if (id === 'phone') mine(() => goTo('napkin')); }} />
        </div>
      </div>

      <Overlay layout={layout} world={world} draw={draw} cursor={cursor} name={person.nickname} />

      {/* ---------- the tool's own chrome ---------- */}
      <header className="tb-bar">
        <img src="/art/emblem.webp" alt="" width="30" height="30" />
        <p className="tb-file"><b>{person.nickname}&apos;s Pizza</b> <span>{t('The table', 'Стол')}</span></p>
        <span className="tb-spacer" />
        {stops.length > 0 && (
          <button type="button" className="tb-follow" aria-label={follow} aria-pressed={stop !== null} onClick={() => setStop(stop === null ? 0 : null)}>
            <i aria-hidden>{person.nickname.charAt(0)}</i>
            <span>{stop === null ? follow : t('Stop following', 'Остановиться')}</span>
          </button>
        )}
        {/* a page of its own: the diner that is kept warm behind this one would not outlive a change of route */}
        <a href="/cv" aria-label={t('Plain CV', 'Обычное резюме')}>{t<ReactNode>(<><span>Plain </span>CV</>, 'Резюме')}</a>
        <LangSwitch />
        {has3D && <Sign state={diner} onEnter={enter} />}
      </header>

      <div role="status" className="tb-status">
        {note && (
          <div className="tb-toast" onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
            <i aria-hidden />
            <p><b>{tableText.ready}</b> <span>{tableText.readyText}</span></p>
            <button type="button" className="tb-toast-go" onClick={enter}>{t('Step inside', 'Войти')}</button>
            <button type="button" className="tb-toast-shut" onClick={() => { setNote(false); setHeld(false); }} aria-label={t('Close', 'Закрыть')}>×</button>
          </div>
        )}
      </div>

      <Layers frames={frames} lit={ready} onGo={(id) => mine(() => goTo(id))} />

      <div className="tb-zoom">
        <button type="button" onClick={() => mine(() => zoom(0.8))} aria-label={t('Zoom out', 'Отдалить')}>−</button>
        <span ref={zoomLabel}>100%</span>
        <button type="button" onClick={() => mine(() => zoom(1.25))} aria-label={t('Zoom in', 'Приблизить')}>+</button>
        <button type="button" className="tb-fit" onClick={() => mine(stepBack)}>{t('Whole table', 'Весь стол')}</button>
      </div>

      <div
        className="tb-mini"
        style={{ width: 176, height: H * MINI }}
        onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); mine(() => { fitted.current = false; centerOn((e.clientX - b.left) / MINI, (e.clientY - b.top) / MINI); }); }}
        aria-hidden
      >
        {frames.map((f) => <i key={f.id} className={f.box ? 'is-box' : ''} style={{ left: f.x * MINI, top: f.y * MINI, width: f.w * MINI, height: f.h * MINI }} />)}
        <div ref={mini} />
      </div>

      <p className={`tb-help${handy && stop === null ? ' gone' : ''}`}>
        {stop !== null
          ? t(`You are following ${person.nickname}. Move the table to stop.`, `Вы идёте за ${person.nickname}. Сдвиньте стол, чтобы остановиться.`)
          : TOUCH
            ? t('Drag to move, pinch to zoom', 'Двигайте пальцем, масштаб двумя пальцами')
            : t('Drag to move, scroll to pan, Ctrl or ⌘ and scroll to zoom', 'Двигайте мышью или колесом, масштаб: Ctrl или ⌘ и колесо')}
      </p>
    </div>
  );
}
