import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { loadOverrides } from './content-overrides';

// The published content (and any local draft) has to be in place before `content.ts`
// is evaluated, so the app is imported only once it has been looked up.
loadOverrides().finally(async () => {
  const { default: App } = await import('./App');
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
