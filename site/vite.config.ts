import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * The branch this build was made from. The operator console commits content to the same
 * branch, so a published change triggers a rebuild of the very deployment it was made on.
 * Cloudflare Pages and Vercel name the branch in the environment; locally git knows it.
 */
function contentBranch() {
  const fromEnv = process.env.VITE_CONTENT_BRANCH || process.env.CF_PAGES_BRANCH || process.env.VERCEL_GIT_COMMIT_REF;
  if (fromEnv) return fromEnv;
  try {
    const b = execSync('git rev-parse --abbrev-ref HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    if (b && b !== 'HEAD') return b;
  } catch { /* not a git checkout */ }
  return 'main';
}

/**
 * What the diner is made of lies in folders of its own, under names that stay the same, so a browser has to ask on every
 * visit whether each file is still what it has. With a mark of the folder's contents in the address it need not ask:
 * other contents come under another address, and vercel.json lets an address with a mark be kept for a year.
 * (Only folders that the diner alone fetches from, each from one place in the code: see src/lib/marked.ts.)
 */
function marks() {
  const mark = (name: string) => {
    const sum = createHash('sha1'), top = fileURLToPath(new URL(`./public/${name}`, import.meta.url));
    const walk = (dir: string, as: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
        if (e.isDirectory()) walk(`${dir}/${e.name}`, `${as}/${e.name}`);
        else sum.update(`${as}/${e.name}\n`).update(readFileSync(`${dir}/${e.name}`));
      }
    };
    walk(top, name);
    return sum.digest('hex').slice(0, 10);
  };
  return Object.fromEntries(['hall', 'front', 'world', 'pizza', 'sounds'].map((name) => [name, mark(name)]));
}

/**
 * Stops the build when two of its parts wait for each other: one of them then runs before what it
 * needs is there, and the visitor gets the table in place of the diner without a word of why.
 */
function noCircles(): Plugin {
  return {
    name: 'no-circles',
    generateBundle(_, bundle) {
      const needs = (name: string) => { const part = bundle[name]; return part?.type === 'chunk' ? part.imports : []; };
      for (const name of Object.keys(bundle)) {
        const seen = new Set<string>(), left = [...needs(name)];
        for (let next = left.pop(); next; next = left.pop()) if (!seen.has(next)) { seen.add(next); left.push(...needs(next)); }
        if (seen.has(name)) this.error(`${name} waits for itself, by way of ${needs(name).filter((n) => n !== name).join(', ')}: see the groups in vite.config.ts`);
      }
    },
  };
}

/**
 * Names in the page what every visit needs before anything can be drawn, so that it comes along with the first script.
 * The app is imported only once the published content is known, and a browser would hear of its files no sooner than that.
 */
function allAtOnce(): Plugin {
  return {
    name: 'all-at-once',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        if (!bundle) return;
        const parts = Object.values(bundle).filter((f) => f.type === 'chunk'), withFile = (file: string) => parts.find((p) => p.moduleIds.some((id) => id.endsWith(file)));
        const app = withFile('/src/App.tsx'), russian = withFile('/src/content.ru.ts');
        if (!app || !russian || !html.includes("'/src/content.ru.ts'")) throw new Error('all-at-once: there is no part with the app or with its Russian texts, or index.html does not ask for them');
        const files = [app.fileName, ...app.imports].filter((name) => !html.includes(`/${name}"`));
        const ask = (name: string, attrs: Record<string, string>) => ({ tag: 'link', attrs: { ...attrs, crossorigin: true, href: `/${name}` }, injectTo: 'head' as const });
        return {
          html: html.replace("'/src/content.ru.ts'", `'/${russian.fileName}'`),
          tags: [...files.map((name) => ask(name, { rel: 'modulepreload' })), ...[...app.viteMetadata!.importedCss].map((name) => ask(name, { rel: 'preload', as: 'style' }))],
        };
      },
    },
  };
}

/** The page once more with its Russian texts in place, for /ru: whatever makes a preview of a link reads the page as it was sent. */
function russianDoor(): Plugin {
  return {
    name: 'russian-door',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const page = bundle['index.html'];
        if (page?.type !== 'asset') return this.error('there is no index.html to make ru.html from');
        const source = String(page.source)
          .replace(/<html lang="en">/, '<html lang="ru">')
          .replace(/<title data-ru="([^"]*)">[^<]*<\/title>/, '<title>$1</title>')
          .replace(/ content="[^"]*" data-ru="([^"]*)"/g, ' content="$1"');
        if (!source.includes('<html lang="ru">') || source.includes('data-ru="')) this.error('a data-ru in index.html stands where russianDoor() does not look for it');
        this.emitFile({ type: 'asset', fileName: 'ru.html', source });
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), noCircles(), allAtOnce(), russianDoor()],
  define: { __CONTENT_BRANCH__: JSON.stringify(contentBranch()), __MARKS__: JSON.stringify(marks()) },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1400,
    rolldownOptions: {
      // an effect that is not used, and that does not say of itself that it can be left out: 50 KB
      treeshake: { moduleSideEffects: [{ test: /node_modules[\\/]n8ao[\\/]/, sideEffects: false }] },
      output: {
        codeSplitting: {
          // A group takes in everything its modules import unless told not to, and the 3D group
          // used to swallow React with it: the table, the first thing a visitor sees, then waited
          // for three.js before it could draw. React goes first, into a chunk of its own.
          includeDependenciesRecursively: false,
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|cookie|set-cookie-parser|zustand|use-sync-external-store)[\\/]/, priority: 30 },
            // Not everything 3D is wanted at once, so some of it stays outside: three's own loaders belong to the hall.
            // @babel holds a helper of theirs: outside, it lands in one of the scene's parts, and the two wait for each other.
            { name: 'r3f', test: /node_modules[\\/](?!three[\\/]examples[\\/]jsm[\\/](?:loaders|libs)[\\/])(three|@react-three|@babel|postprocessing|three-stdlib|maath|its-fine|react-reconciler|suspend-react|react-use-measure)[\\/]/, priority: 20 },
          ],
        },
      },
    },
  },
});
