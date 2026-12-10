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
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three';
          if (/node_modules\/(@react-three|postprocessing|troika|three-stdlib|maath)/.test(id)) return 'r3f';
          return undefined;
        },
      },
    },
  },
});
