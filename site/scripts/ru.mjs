/**
 * Compares `src/content.ts` with its Russian in `src/content.ru.ts`: which texts have none yet, and which translations
 * stand for a text that is no longer there. `npm run ru`; it fails when a text is missing.
 *
 * Names stay as they are in every language, so only what reads like a phrase is asked for: several words, one of them
 * in small letters.
 */
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

// what the content asks the page for on the way in: its language
globalThis.document = { documentElement: { lang: 'en' } };

const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { EDITABLE } = await server.ssrLoadModule('/src/content.ts');
  const { russianFor } = await server.ssrLoadModule('/src/content-overrides.ts');
  const { RU } = await server.ssrLoadModule('/src/content.ru.ts');
  const used = new Set(), missing = new Set(), names = new Set();
  const words = { get(en) { if (en in RU) used.add(en); return RU[en]; } };
  const go = (v) => {
    if (typeof v === 'string') {
      if (russianFor(v, words) === undefined) (/\s/.test(v) && /(^|\s)[a-z]{2,}/.test(v) ? missing : names).add(v);
    } else if (v && typeof v === 'object') Object.values(v).forEach(go);
  };
  go(EDITABLE);
  const idle = Object.keys(RU).filter((en) => !used.has(en));
  if (process.argv.includes('--names')) console.log('Without a translation, taken for names:', [...names].join(' | '));
  if (idle.length) console.log(`Translations of texts that are not there:\n  ${idle.join('\n  ')}`);
  if (missing.size) console.log(`Texts without a translation:\n  ${[...missing].join('\n  ')}`);
  console.log(`${used.size} texts have their Russian, ${missing.size} lack it, ${idle.length} translations are left over.`);
  process.exitCode = missing.size ? 1 : 0;
} finally {
  await server.close();
}
