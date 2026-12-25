/**
 * Content that replaces the defaults in `content.ts` without a code change.
 *
 * It comes from one of two places: `/content.json`, which the operator console
 * commits to the repository, or a draft kept in this browser. `loadOverrides()`
 * runs before the app is imported, so `content.ts` can read the result while it
 * is being evaluated and every consumer keeps importing plain constants.
 *
 * Nothing here trusts the shape of what it loads: every value is fitted to the
 * default it replaces, and anything of the wrong type falls back to that default.
 *
 * The content is English through and through. For a visit in Russian every text is
 * looked up in a dictionary as the very last step: see `inRussian()` and `content.ru.ts`.
 */
import { lang } from './lang';

/** The Russian for English texts, by the text it stands for. */
export type Words = Record<string, string>;
/** `ru` is the Russian that the console has added to `content.ru.ts`, or put in its place. */
export type Bundle = { rev: number; published?: boolean; data: Record<string, unknown>; ru?: Words };
export type Source = 'built-in' | 'published' | 'draft' | 'awaiting-deploy';

const DRAFT_KEY = 'zp.content.draft';

let overrides: Record<string, unknown> = {};
let source: Source = 'built-in';
/** The Russian of this visit; empty when it is in English. */
let words = new Map<string, string>();
let own: Words = {};
/** The Russian that the console has added, whatever the language of this visit. A draft from before there was any has nothing to say about it. */
export const ownWords = () => own;
/** The revision of `/content.json` as served with this build. */
let liveRev = 0;

export const contentSource = () => source;
export const liveRevision = () => liveRev;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** What of a loaded dictionary can be used as one. */
export const onlyWords = (v: unknown): Words => (isObject(v) ? Object.fromEntries(Object.entries(v).filter((e): e is [string, string] => typeof e[1] === 'string' && !!e[1].trim())) : {});

function parse(text: string): Bundle | null {
  try {
    const j: unknown = JSON.parse(text);
    if (!isObject(j) || !isObject(j.data)) return null;
    return { rev: typeof j.rev === 'number' ? j.rev : 0, published: j.published === true, data: j.data, ru: isObject(j.ru) ? onlyWords(j.ru) : undefined };
  } catch {
    return null;
  }
}

export function readDraft(): Bundle | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? parse(raw) : null;
  } catch {
    return null;
  }
}

/** Keeps a draft in this browser. Throws when the browser's storage is full (large images). */
export function writeDraft(b: Bundle) {
  window.localStorage.setItem(DRAFT_KEY, JSON.stringify(b));
}

export function clearDraft() {
  try { window.localStorage.removeItem(DRAFT_KEY); } catch { /* storage unavailable */ }
}

/** Loads the published content and any local draft, and the Russian for them if it is wanted. Never rejects, and never waits long. */
export async function loadOverrides() {
  let live: Bundle | null = null;
  // without its dictionary the page still comes, with the content in English
  const ru = lang === 'ru' ? import('./content.ru').then((m) => m.RU, (): Words => ({})) : null;
  try {
    // index.html has asked for it already, so that it comes along with the scripts
    const asked = (window as { published?: Promise<Response> }).published ?? fetch('/content.json', { cache: 'no-cache' });
    // hosts that rewrite every path to index.html answer 200 with HTML: parse() turns that into null
    live = await Promise.race([asked.then(async (r) => (r.ok ? parse(await r.text()) : null)), new Promise<null>((none) => window.setTimeout(none, 2500, null))]);
  } catch { /* offline or blocked: the defaults stand */ }
  liveRev = live?.rev ?? 0;
  let draft = readDraft();
  // a draft that was published is only needed until the hosting has caught up with it
  if (draft?.published && liveRev >= draft.rev) { clearDraft(); draft = null; }
  if (draft) {
    overrides = draft.data;
    source = draft.published ? 'awaiting-deploy' : 'draft';
  } else if (live && Object.keys(live.data).length) {
    overrides = live.data;
    source = 'published';
  }
  own = draft?.ru ?? live?.ru ?? {};
  if (ru) words = new Map(Object.entries({ ...await ru, ...own }));
}

/** A text with a `#` where its first number stands, and that number as Russian writes it. */
export function numberless(text: string): [text: string, number: string] | null {
  const n = /\d[\d,]*[+%]?/.exec(text)?.[0];
  return n ? [text.replace(n, '#'), n.replace(/,/g, '\u00a0')] : null;
}

/** The Russian for a text, if there is one: under the text itself, or under the text with a `#` where its number stands. */
export function russianFor(text: string, from: { get(en: string): string | undefined } = words): string | undefined {
  const whole = from.get(text), bare = whole === undefined ? numberless(text) : null;
  return bare ? from.get(bare[0])?.replace('#', bare[1]) : whole || undefined;
}

/** Names stay as they are in every language, so Russian is missed only where a text reads like a phrase, several words with one of them in small letters, or starts with a month. */
export const needsRussian = (text: string) => /\s/.test(text) && /(^|\s)[a-z]{2,}|^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d/.test(text);

/** Fields that are the same in every language. */
export const SAME = new Set(['id', 'status', 'at', 'timeZone', 'email', 'url', 'art', 'pizza', 'shot', 'shotPhone']);

/**
 * The last step of `content.ts`: puts the Russian, on a visit in Russian, in the place of every text that has one. The
 * objects stay the same ones, so whoever has imported them shows it. Returns the content as it was, for the console to edit.
 */
export function inRussian<T extends object>(content: T): T {
  if (!words.size) return content;
  const before = JSON.parse(JSON.stringify(content)) as T;
  const go = (v: Record<string, unknown>) => {
    for (const [k, x] of Object.entries(v)) {
      if (SAME.has(k)) continue;
      // (no line starts with a dash)
      if (typeof x === 'string') v[k] = (russianFor(x) ?? x).replace(/ (?=[—–] )/g, '\u00a0');
      else if (x && typeof x === 'object') go(x as Record<string, unknown>);
    }
  };
  go(content as Record<string, unknown>);
  return before;
}

/** An empty value of the same shape: what a newly added list item starts as. */
export function blank<T>(shape: T): T {
  if (Array.isArray(shape)) return [] as T;
  if (isObject(shape)) return Object.fromEntries(Object.entries(shape).map(([k, v]) => [k, blank(v)])) as T;
  if (typeof shape === 'number') return 0 as T;
  if (typeof shape === 'boolean') return false as T;
  return '' as T;
}

/** One object carrying every key that any item of the list has, for lists whose items have optional fields. */
export function itemShape(list: readonly unknown[]): unknown {
  if (!list.length) return '';
  if (!isObject(list[0])) return list[0];
  const out: Record<string, unknown> = {};
  for (const item of list) if (isObject(item)) for (const [k, v] of Object.entries(item)) if (!(k in out)) out[k] = v;
  return out;
}

/** Fits a loaded value to the default it replaces. `shapes` gives the item shape of lists by dotted path. */
export function conform<T>(def: T, val: unknown, shapes: Record<string, unknown> = {}, path = ''): T {
  if (val === undefined || val === null) return def;
  if (Array.isArray(def)) {
    if (!Array.isArray(val)) return def;
    const shape = shapes[path] ?? itemShape(def);
    const out: unknown[] = [];
    for (const item of val) {
      if (isObject(shape)) { if (isObject(item)) out.push(conform(blank(shape), item, shapes, `${path}[]`)); }
      else if (typeof item === typeof shape) out.push(item);
    }
    return out as T;
  }
  if (isObject(def)) {
    if (!isObject(val)) return def;
    return Object.fromEntries(Object.entries(def).map(([k, d]) => [k, conform(d, val[k], shapes, path ? `${path}.${k}` : k)])) as T;
  }
  return typeof val === typeof def ? (val as T) : def;
}

/** The item shape of every list in the defaults, by dotted path: what the console offers when a list is empty. */
const known: Record<string, unknown> = {};
export const knownShapes = (): Record<string, unknown> => known;

function learn(def: unknown, path: string, shapes: Record<string, unknown>) {
  if (Array.isArray(def)) {
    const shape = shapes[path] ?? itemShape(def);
    known[path] = shape;
    learn(shape, `${path}[]`, shapes);
  } else if (isObject(def)) {
    for (const [k, v] of Object.entries(def)) learn(v, path ? `${path}.${k}` : k, shapes);
  }
}

/** The value `content.ts` should export for `key`: the default, or the override fitted to it. */
export function pick<T>(key: string, def: T, shapes: Record<string, unknown> = {}): T {
  learn(def, key, shapes);
  return key in overrides ? conform(def, overrides[key], shapes, key) : def;
}
