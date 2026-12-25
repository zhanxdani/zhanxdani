import * as THREE from 'three';
import { create } from 'zustand';
import { play } from '../../audio/sound';
import { dataScience, person } from '../../content';
import { LETTERS, count, t as tr } from '../../lang';
import { P } from '../../lib/palette';
import { useStore } from '../../state/store';
import { makeCrtMaterial, textCanvas } from '../CrtMaterial';
import { LOG } from '../zones/labLog';
import { stepBack } from './head';

/**
 * The lab's computer. While nobody sits at it, it runs the rain pipeline and shows its log. For whoever takes the
 * chair it works: lines that can be pressed, commands that can be typed, and a chart of the rain. Everything
 * on it comes from the Data Lab's content.
 */
type Page = 'home' | 'rain' | 'tools' | `project ${number}`;
type State = {
  page: Page;
  /** Which of the things that can be chosen on the page is. */
  at: number;
  typed: string;
  answer: string;
};
export const useComputer = create<State>(() => ({ page: 'home', at: 0, typed: '', answer: '' }));

/** A line on the screen. With a command in it, it can be pressed: that is the same as typing the command. */
export type Line = { text: string; does?: string; kind?: 'title' | 'dim' };

const { projects, series, tools, intro } = dataScience;
const most = Math.max(...series), BACK: Line = { text: tr('back', 'назад'), does: 'back' };

const WITH = tr('What I work with', 'С чем я работаю');
/** What a page says, before it is broken into lines. */
export function say(page: Page): Line[] {
  const gap = { text: '' };
  if (page === 'home') return [
    { text: tr('Data Lab', 'Лаборатория данных'), kind: 'title' }, { text: intro, kind: 'dim' }, gap,
    ...projects.map((p, i) => ({ text: p.name, does: `open ${i + 1}` })),
    { text: tr('Rain, event by event', 'Дождь за дождём'), does: 'rain' }, { text: WITH, does: 'tools' }, { text: tr('Operator console', 'Консоль оператора'), does: 'operator' },
  ];
  if (page === 'tools') return [{ text: WITH, kind: 'title' }, gap, ...tools.map((t) => ({ text: `- ${t}` })), gap, BACK];
  if (page === 'rain') return [{ text: tr('Rain per event, millimetres', 'Осадки за каждый дождь, мм'), kind: 'title' }];
  const p = projects[Number(page.slice(8)) - 1];
  return [{ text: p.name, kind: 'title' }, gap, { text: p.text }, gap, ...(p.tools.length ? [{ text: `${tr('Built with', 'Сделано на:')} ${p.tools.join(', ')}`, kind: 'dim' } as const, gap] : []), { text: tr('open the repository', 'открыть репозиторий'), does: 'visit' }, BACK];
}
/** The chart's reading for the bar that is chosen. */
export const reading = (at: number) => (at < series.length
  ? tr(`Event ${at + 1} of ${series.length}: ${count(series[at])} mm`, `Дождь ${at + 1} из ${series.length}: ${count(series[at])} мм`)
  : tr(`${series.length} events, the wettest ${count(most)} mm`, `Дождей: ${series.length}, самый обильный: ${count(most)} мм`));

const go = (page: Page, at = 0) => useComputer.setState({ page, at, answer: '' });
const open = (n: number) => { if (!projects[n - 1]) return tr(`There are ${projects.length} projects: open 1 shows the first.`, `Проектов: ${projects.length}. Команда «открыть 1» покажет первый.`); go(`project ${n}`); };

/** What it understands. What a command returns is the answer. */
const COMMANDS: Record<string, (rest: string) => string | void> = {
  help: () => tr('ls, open 1, rain, tools, whoami, date, clear, operator, exit', 'домой, открыть 1, дождь, инструменты, кто, дата, очистить, консоль, выход'),
  ls: () => go('home'),
  open: (n) => open(Number(n) || 1),
  rain: () => go('rain', series.indexOf(most)),
  tools: () => go('tools'),
  visit: () => {
    const p = projects[Number(useComputer.getState().page.slice(8)) - 1];
    if (!p) return tr('Open a project first.', 'Сначала откройте проект.');
    window.open(p.url, '_blank', 'noreferrer');
  },
  whoami: () => tr(`A visitor. The lab belongs to ${person.name}, ${person.location}.`, `Гость. Хозяин лаборатории: ${person.name}, ${person.location}.`),
  date: () => new Date().toLocaleString(tr('en-GB', 'ru-RU'), { dateStyle: 'full', timeStyle: 'short' }),
  clear: () => {},
  operator: () => useStore.getState().set({ admin: true }),
  exit: () => { useStore.setState({ focus: null }); stepBack(); },
  hello: () => tr('Hello. Type help to see what I can do.', 'Привет. Наберите «помощь» и увидите, что я умею.'),
  pizza: () => tr('The kitchen is behind you.', 'Кухня у вас за спиной.'),
  sudo: () => tr('Nice try.', 'Хорошая попытка.'),
  rm: () => tr('It is all on punched cards. Nothing to delete.', 'Здесь всё на перфокартах. Удалять нечего.'),
};
const SAME: Record<string, string> = {
  home: 'ls', back: 'ls', dir: 'ls', cd: 'ls', plot: 'rain', cat: 'open', cls: 'clear', admin: 'operator', console: 'operator', quit: 'exit', logout: 'exit', hi: 'hello', '?': 'help', man: 'help',
  домой: 'ls', назад: 'ls', открыть: 'open', дождь: 'rain', график: 'rain', инструменты: 'tools', кто: 'whoami', дата: 'date', очистить: 'clear', консоль: 'operator', выход: 'exit', выйти: 'exit',
  помощь: 'help', помоги: 'help', справка: 'help', привет: 'hello', пицца: 'pizza', удалить: 'rm',
};

/** The commands that can be pressed on the page that is open: on the chart every bar can be chosen too, but does nothing. */
const choices = () => { const { page } = useComputer.getState(); return page === 'rain' ? [...series.map(() => ''), 'back'] : say(page).flatMap((l) => l.does ?? []); };

export function run(text: string) {
  const [word = '', ...rest] = text.trim().toLowerCase().split(/\s+/);
  useComputer.setState({ typed: '', answer: '' });
  if (!word) return;
  // a number alone stands for a line of the page, or for a bar of the chart
  const line = /^\d+$/.test(word) ? choices()[Number(word) - 1] : undefined;
  if (line === '') return useComputer.setState({ at: Number(word) - 1 });
  const command = COMMANDS[SAME[word] ?? word] ?? (line && (() => run(line)));
  const answer = command ? command(rest.join(' ')) : tr(`I do not know "${word.slice(0, 20)}". Type help.`, `Не знаю слова «${word.slice(0, 20)}». Наберите «помощь».`);
  if (answer) useComputer.setState({ answer });
}

/** Enter: what was typed, or else the line that is chosen. */
export function enter() {
  const { typed, at } = useComputer.getState();
  play('tap');
  run(typed.trim() || choices()[at] || '');
}
/** Up and down among what can be chosen. */
export const step = (by: number) => useComputer.setState((s) => ({ at: THREE.MathUtils.clamp(s.at + by, 0, choices().length - 1) }));

/* ---------- the screen ---------- */

const W = 1280, H = 800, LEFT = 96, TOP = 62, ROOM = W - 2 * LEFT, TALL = H - 2 * TOP;
const INK = P.phosphorAmber, BRIGHT = '#ffe3b0', DIM = '#c08436', FAINT = '#523715', BLACK = '#000000';

type Spot = [x0: number, y0: number, x1: number, y1: number];
/** Where on the canvas everything lies that can be chosen, as it was last drawn. */
let spots: Spot[] = [];

/** Breaks a text where a line is full. */
function wrap(text: string, columns: number) {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && line.length + 1 + word.length > columns) { out.push(line); line = ''; }
    line += (line && ' ') + word;
  }
  return [...out, line];
}

export function makeTerminal(gl: THREE.WebGLRenderer) {
  const { ctx, tex, canvas } = textCanvas(W, H);
  tex.flipY = false;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  const mat = makeCrtMaterial({ color: INK, map: tex, lines: 100 });

  /**
   * The cursor blinks twice a second, and nothing else on the screen changes as often. So that the whole screen does
   * not go to the graphics card for it each time, it has a small canvas of its own, which is laid over its place there.
   */
  const cell = document.createElement('canvas'), cellCtx = cell.getContext('2d')!, cellTex = new THREE.CanvasTexture(cell), corner = new THREE.Vector2();
  /** Where the cursor of what is drawn stands, in whole dots, and whether it is lit. */
  let cursor: [x: number, y: number, w: number, h: number] | null = null, lit = false;
  const blink = (on: boolean) => {
    lit = on;
    if (!cursor) return;
    const [x, y, w, h] = cursor;
    ctx.fillStyle = on ? INK : BLACK;
    ctx.fillRect(x, y, w, h);
    // a screen out of sight, or one whose picture is on its way to the card anyway, takes the cursor along with the rest
    if (gl.info.render.frame - seen > IN_SIGHT || (gl.properties.get(tex) as { __version?: number }).__version !== tex.version) { tex.needsUpdate = true; return; }
    if (cell.width !== w || cell.height !== h) { cell.width = w; cell.height = h; }
    cellCtx.fillStyle = on ? INK : BLACK;
    cellCtx.fillRect(0, 0, w, h);
    gl.copyTextureToTexture(cellTex, tex, null, corner.set(x, y));
  };

  /** The lines of a page and how high each is: smaller ones if there are too many of them. */
  const lay = (page: Page) => {
    for (let high = 62; ; high *= 0.88) {
      ctx.font = `${high}px VT323, monospace`;
      const columns = Math.floor(ROOM / ctx.measureText('0').width);
      const lines = say(page).flatMap((l) => wrap(l.text, l.kind === 'title' ? Math.floor(columns / 1.3) : columns).map((text) => ({ ...l, text })));
      const answer = wrap(useComputer.getState().answer, columns).filter(Boolean);
      if (lines.length + answer.length + 2.3 < TALL / high || high < 20) return { high, lines, answer };
    }
  };
  const write = (text: string, x: number, y: number, size: number, colour: string) => { ctx.font = `${size}px VT323, monospace`; ctx.fillStyle = colour; ctx.fillText(text, x, y); };

  /** The rain, a bar for every event, and one of them read out. `grown` runs from 0 to 1. */
  const chart = (top: number, bottom: number, at: number, high: number, grown: number) => {
    const left = LEFT + 64, band = (W - LEFT - left) / series.length, wide = Math.min(24, band - 4);
    const by = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((n) => most / n <= 4) ?? most / 4, end = Math.ceil(most / by) * by;
    const y = (v: number) => bottom - (v / end) * (bottom - top);
    ctx.textBaseline = 'middle';
    for (let v = 0; v <= end; v += by) {
      ctx.fillStyle = v ? FAINT : DIM;
      ctx.fillRect(left, Math.round(y(v)) - 1, W - LEFT - left, 2);
      ctx.textAlign = 'right';
      write(String(v), left - 16, y(v), high * 0.72, DIM);
    }
    ctx.textAlign = 'center';
    series.forEach((v, i) => {
      const x = left + (i + 0.5) * band, tip = y(v * grown), r = Math.min(6, bottom - tip);
      ctx.fillStyle = i === at ? BRIGHT : at < series.length ? DIM : INK;
      ctx.beginPath();
      ctx.roundRect(x - wide / 2, tip, wide, bottom - tip, [r, r, 0, 0]);
      ctx.fill();
      if (v === most && grown === 1) write(String(v), x, tip - high * 0.36, high * 0.72, i === at ? BRIGHT : INK);
      spots.push([x - band / 2, top - high, x + band / 2, bottom]);
    });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  };

  /** Draws the page as far as it has been printed: `t` seconds have passed since it was opened. */
  const page = (t: number) => {
    const { page, at, typed } = useComputer.getState(), { high, lines, answer } = lay(page);
    const printed = Math.floor(t / 0.028), size = high * 0.96;
    let y = TOP;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    spots = [];
    const line = (l: Line, n: number) => {
      const big = l.kind === 'title' ? 1.3 : 1;
      if (l.does && n <= printed) {
        const on = spots.length === at;
        if (on) { ctx.fillStyle = INK; ctx.fillRect(LEFT - 16, y, ROOM + 32, high); }
        write(l.does === BACK.does ? '<' : String(spots.length + 1), LEFT, y, size, on ? BLACK : DIM);
        write(l.text, LEFT + size, y, size, on ? BLACK : INK);
        spots.push([LEFT - 16, y, W - LEFT + 16, y + high]);
      } else if (n <= printed) write(l.text, LEFT, y, size * big, l.kind === 'title' ? BRIGHT : l.kind === 'dim' ? DIM : INK);
      y += high * big;
    };
    lines.forEach(line);
    if (page === 'rain') {
      write(reading(at), LEFT, y, size, INK);
      const foot = H - TOP - high * (answer.length + 2.2);
      chart(y + high * 2, foot - high * 0.3, at, high, Math.min(1, t / 0.55));
      y = foot;
      line(BACK, 0);
    }
    y = H - TOP - high * (answer.length + 1);
    answer.forEach((text) => { write(text, LEFT, y, size, BRIGHT); y += high; });
    const prompt = `> ${typed}`;
    write(prompt, LEFT, y, size, INK);
    cursor = [Math.round(LEFT + ctx.measureText(prompt).width + 4), Math.round(y + high * 0.08), Math.round(size * 0.4), Math.round(high * 0.8)];
    return printed <= lines.length || t < 0.6;
  };

  let shown = '', opened = 0, last = '';
  // the lettering may still be on its way
  void document.fonts?.load('40px VT323', LETTERS).then(() => { shown = ''; });
  return {
    mat,
    /** `t` in seconds. Draws only what has changed since the last time, and of a blink only the cursor. */
    draw(t: number, seated: boolean, still: boolean) {
      const s = useComputer.getState(), half = Math.floor(performance.now() / 500) % 2 === 0;
      const n = seated ? 0 : Math.floor(t * 1.2) % (LOG.length + 4), what = seated ? `at ${s.page}` : 'log';
      if (what !== last) { last = what; opened = still ? -9 : t; }
      const lines = LOG.slice(Math.max(0, n - 9), n + 1);
      const now = `${what} ${seated ? [s.at, s.typed, s.answer].join('|') : lines.join('|')}`;
      if (now === shown) { if (half !== lit) blink(half); return; }
      ctx.fillStyle = BLACK;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      cursor = null;
      const busy = seated && page(t - opened);
      if (!seated) {
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        (lines.length ? lines : ['>']).forEach((l, i, { length }) => {
          write(l, 44, 36 + i * 75, 72, INK);
          if (i === length - 1) cursor = [Math.round(52 + ctx.measureText(l).width), 40 + i * 75, 34, 62];
        });
      }
      lit = half;
      if (half && cursor) { ctx.fillStyle = INK; ctx.fillRect(...(cursor as [number, number, number, number])); }
      tex.needsUpdate = true;
      shown = busy ? '' : now;
    },
  };
}

/* ---------- a finger on the glass ---------- */

const caster = new THREE.Raycaster();
/** The tube of the model, once it has come, and in which of the renderer's passes it was last drawn. */
let glass: THREE.Mesh | null = null, seen = -Infinity;
/** A frame is some twenty passes with all its effects: a screen drawn within so many passes was in the last frames. */
const IN_SIGHT = 80;
export const setGlass = (m: THREE.Mesh) => { glass = m; m.onBeforeRender = (renderer) => { seen = renderer.info.render.frame; }; };

/** Which of the things that can be chosen a ray meets on the screen, or -1. */
function under(ray: THREE.Ray) {
  caster.ray.copy(ray);
  const uv = glass && caster.intersectObject(glass, false)[0]?.uv;
  if (!uv) return -1;
  // the picture is drawn a little bent: see CrtMaterial.ts
  const x = uv.x * 2 - 1, y = uv.y * 2 - 1, k = 1 + 0.06 * (x * x + y * y), px = ((x * k + 1) / 2) * W, py = ((y * k + 1) / 2) * H;
  return spots.findIndex(([x0, y0, x1, y1]) => px >= x0 && px <= x1 && py >= y0 && py <= y1);
}
export function point(ray: THREE.Ray) {
  const at = under(ray);
  if (at >= 0) useComputer.setState({ at });
  return at;
}
/** A line pressed on the screen itself. */
export function touch(ray: THREE.Ray) {
  const at = point(ray), does = choices()[at];
  if (at < 0) return;
  play('tap');
  if (does) run(does);
}

declare global { interface Window { __computer: typeof useComputer } }
if (typeof window !== 'undefined') window.__computer = useComputer;
