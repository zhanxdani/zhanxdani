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
 */

export type Bundle = { rev: number; published?: boolean; data: Record<string, unknown> };
export type Source = 'built-in' | 'published' | 'draft' | 'awaiting-deploy';

const DRAFT_KEY = 'zp.content.draft';

let overrides: Record<string, unknown> = {};
let source: Source = 'built-in';
/** The revision of `/content.json` as served with this build. */
let liveRev = 0;

export const contentSource = () => source;
export const liveRevision = () => liveRev;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function parse(text: string): Bundle | null {
  try {
    const j: unknown = JSON.parse(text);
    if (!isObject(j) || !isObject(j.data)) return null;
    return { rev: typeof j.rev === 'number' ? j.rev : 0, published: j.published === true, data: j.data };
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

/** Loads the published content and any local draft. Never rejects, and never waits long. */
export async function loadOverrides() {
  let live: Bundle | null = null;
  try {
    const ctl = new AbortController();
    const timer = window.setTimeout(() => ctl.abort(), 2500);
    const r = await fetch('/content.json', { cache: 'no-cache', signal: ctl.signal });
    window.clearTimeout(timer);
    // hosts that rewrite every path to index.html answer 200 with HTML: parse() turns that into null
    if (r.ok) live = parse(await r.text());
  } catch { /* offline, blocked or slow: the defaults stand */ }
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
