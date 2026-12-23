import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';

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

export default defineConfig({
  plugins: [react()],
  define: { __CONTENT_BRANCH__: JSON.stringify(contentBranch()) },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1400,
    rolldownOptions: {
      output: {
        codeSplitting: {
          // A group takes in everything its modules import unless told not to, and the 3D group
          // used to swallow React with it: the table, the first thing a visitor sees, then waited
          // for three.js before it could draw. React goes first, into a chunk of its own.
          includeDependenciesRecursively: false,
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|cookie|set-cookie-parser|zustand|use-sync-external-store)[\\/]/, priority: 30 },
            // three's own loaders stay out of it: only the rebuilt corner of the hall uses them
            { name: 'r3f', test: /node_modules[\\/](?!three[\\/]examples[\\/]jsm[\\/](?:loaders|libs)[\\/])(three|@react-three|postprocessing|troika[^\\/]*|three-stdlib|maath|n8ao|bidi-js|webgl-sdf-generator|its-fine|react-reconciler|suspend-react|react-use-measure)[\\/]/, priority: 20 },
          ],
        },
      },
    },
  },
});
