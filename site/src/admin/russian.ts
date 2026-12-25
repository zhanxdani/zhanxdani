/** The Russian of the content, as the console works on it: the owner's own words over the ones that come with the site. */
import { RU } from '../content.ru';
import { needsRussian, numberless, russianFor, type Words } from '../content-overrides';
import { SAME } from './labels';

/** What the site would say for an English text. An own translation that is empty counts as none at all. */
export const says = (own: Words, en: string) => russianFor(en, { get: (text) => own[text] || RU[text] });

/** Every text of the content that can differ from one language to the other, once: "+" and "2022 – 2024" cannot. */
export function texts(content: unknown, into = new Set<string>()): Set<string> {
  if (typeof content === 'string') { if (/\p{L}/u.test(content)) into.add(content); }
  else if (Array.isArray(content)) for (const x of content) texts(x, into);
  else if (content && typeof content === 'object') for (const [k, x] of Object.entries(content)) if (!SAME.has(k)) texts(x, into);
  return into;
}

/** How many phrases a visitor would read in English on the Russian site. */
export const lacking = (own: Words, content: unknown) => [...texts(content)].filter((en) => needsRussian(en) && !says(own, en)).length;

/** The own words once `en` is to be said as `ru`: the phrase may have been kept with a `#` for its number until now. */
export function reworded(own: Words, en: string, ru: string): Words {
  const next = { ...own, [en]: ru }, bare = numberless(en);
  if (bare) delete next[bare[0]];
  return next;
}

/**
 * The own words as they are kept: no empty ones, none that the site says by itself, and a number as `#`, so that the
 * phrase holds when only the number changes. With `there`, the texts of the content, what stands for others goes too.
 */
export function kept(own: Words, there?: Set<string>): Words {
  const left = there && new Set([...there].flatMap((en) => [en, numberless(en)?.[0] ?? en])), out: Words = {};
  for (const [en, typed] of Object.entries(own)) {
    const ru = typed.trim(), bare = en.includes('#') ? null : numberless(en);
    if (!ru || ru === says({}, en) || (left && !left.has(en))) continue;
    if (bare && !(en in RU) && ru.includes(bare[1])) out[bare[0]] = ru.replace(bare[1], '#');
    else out[en] = ru;
  }
  return out;
}
