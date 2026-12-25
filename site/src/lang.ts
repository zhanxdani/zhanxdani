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

/** Whoever wants to be found as he was left when the page comes back in the other language: each is asked to write it down. */
export const keepers = new Set<() => void>();

/** Opens this very page in the other language. The address carries the choice as well, for browsers that keep nothing. */
export function speak(next: Lang) {
  try { localStorage.setItem(KEPT, next); keepers.forEach((keep) => keep()); } catch { /* storage unavailable */ }
  const to = new URL(window.location.href);
  to.searchParams.set('lang', next);
  window.location.replace(to);
}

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
