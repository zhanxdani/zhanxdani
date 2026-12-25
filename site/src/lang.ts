/**
 * The language of this visit. The script at the top of index.html has decided it before anything was drawn: by the
 * address, by what was chosen here before, or by the browser's own list. It stays the same until the page is opened anew,
 * so every text can be a plain constant.
 *
 * What the site says about its owner is in `content.ts`, and `content.ru.ts` holds the Russian for it. The words of the
 * interface stand where they are used, both languages side by side: `t('Close', 'Закрыть')`.
 */
export type Lang = 'en' | 'ru';

export const lang: Lang = document.documentElement.lang === 'ru' ? 'ru' : 'en';
export const t = <T,>(en: T, ru: T): T => (lang === 'ru' ? ru : en);

/** Letters out of every file a typeface has for this language, for `document.fonts.load`: a canvas does not ask for them by itself. */
export const LETTERS = t('A', 'AЖ');

/** A number the way English writes it, unless told otherwise. By hand, since the browser takes a moment to look up how, and the first page waits for it. */
export const written = (n: number, thousands = ',', point = '.') => {
  const [whole, part] = String(Math.round(n * 1000) / 1000).split('.');
  return whole.replace(/\B(?=(\d{3})+$)/g, thousands) + (part ? point + part : '');
};
/** A number the way this language writes it: 1,470 or 1 470. */
export const count = (n: number) => written(n, t(',', '\u00a0'), t('.', ','));

/** A phrase as it goes on within a sentence, with a small letter at the front: "Founder of AI startups", but "UX/UI designer". */
export const within = (phrase: string) => phrase.replace(/^\p{Lu}(?=\p{Ll}| )/u, (c) => c.toLowerCase());

/** The Russian for a number of things has three forms: 1 кусок, 2 куска, 5 кусков. */
export const some = (n: number, one: string, few: string, many: string) => {
  const ten = n % 10, hundred = n % 100;
  return ten === 1 && hundred !== 11 ? one : ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14) ? few : many;
};

/**
 * What stands on a key, for the shortcuts: with a Russian keyboard switched on, the key M sends "ь". `code` names the
 * place of the key on the board and does not change.
 */
export const pressed = (e: { key: string; code: string }, letter: string) =>
  e.key.toLowerCase() === letter || e.code === `Key${letter.toUpperCase()}`;

const KEPT = 'zp.lang';

/** What is to be found as it was left when the page comes back in the other language: by its name in the storage, how it stands now. */
const keepers = new Map<string, () => unknown>();
export const keep = (name: string, now: () => unknown) => { keepers.set(name, now); };
/** How something was left on the page in the other language, if that is where one comes from. It is known once; whoever goes back before it has been taken up leaves it as it was. */
export function found<T>(name: string): T | null {
  let left: T | null = null;
  try {
    left = JSON.parse(sessionStorage.getItem(name) ?? 'null');
    sessionStorage.removeItem(name);
  } catch { /* storage unavailable */ }
  if (left) keep(name, () => left);
  return left;
}

/** Puts by how everything stands, for the page that comes next. */
const putBy = () => keepers.forEach((now, name) => { const as = now(); if (as) sessionStorage.setItem(name, JSON.stringify(as)); });

/** Opens this very page anew, at `path` if one is given, to go on as it was left. */
export function reopen(path?: string) {
  try { putBy(); } catch { /* storage unavailable */ }
  if (path) window.location.assign(path);
  else window.location.reload();
}

/** Opens this very page in the other language. The address carries the choice as well, for browsers that keep nothing. */
export function speak(next: Lang) {
  try {
    localStorage.setItem(KEPT, next);
    putBy();
  } catch { /* storage unavailable */ }
  const to = new URL(window.location.href);
  to.searchParams.set('lang', next);
  window.location.replace(to);
}

// with "back" the browser may bring a page from its memory, and that one still speaks as it did when it was left
globalThis.addEventListener?.('pageshow', (e) => {
  if (!e.persisted) return;
  try { const now = localStorage.getItem(KEPT); if (now && now !== lang) window.location.reload(); } catch { /* storage unavailable */ }
});

/** The choice has been read from the address and is kept: from here on the address is as short as before. */
export function tidyAddress() {
  const at = new URL(window.location.href), short = /^\/(?:en|ru)\/?$/.test(at.pathname);
  if (!short && !at.searchParams.has('lang')) return;
  let kept = false;
  try { kept = localStorage.getItem(KEPT) === lang; } catch { /* storage unavailable */ }
  if (short) at.pathname = '/';
  if (kept) at.searchParams.delete('lang');
  else at.searchParams.set('lang', lang);
  window.history.replaceState(window.history.state, '', at);
}
