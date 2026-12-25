import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { loadOverrides } from './content-overrides';
import { LETTERS } from './lang';

// The letters of the page, on their way while it is being put together: after the scripts, for without those there is
// nothing to write, and before the browser would think of them, which is when it has the first page to draw
const { pathname, search } = window.location;
const faces = ['400 1em "IBM Plex Mono"', '600 1em "IBM Plex Mono"', '1em Righteous'];
if (/^\/3d\b/.test(pathname) || /[?&]force3d\b/.test(search)) faces.push('1em VT323');
else if (!/^\/cv\b/.test(pathname)) faces.push('1em Kalam', '1em Monoton');
for (const face of faces) document.fonts?.load(face, LETTERS).catch(() => { /* others stand in for them */ });

// The published content (and any local draft) has to be in place before `content.ts`
// is evaluated, so the app is imported only once it has been looked up.
loadOverrides().finally(async () => {
  const { default: App } = await import('./App');
  createRoot(document.getElementById('root')!, { onUncaughtError: empty }).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}).catch(empty);

/** Nothing is on the page now: index.html has words for that. */
function empty(error: unknown) {
  reportError(error);
  (window as { lost?: () => void }).lost?.();
}
