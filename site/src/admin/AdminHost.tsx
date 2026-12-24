import { lazy, Suspense, useEffect } from 'react';
import { useStore } from '../state/store';
import { clearDraft, contentSource } from '../content-overrides';

const Admin = lazy(() => import('./Admin'));

const close = () => {
  if (window.location.hash === '#operator') window.history.replaceState(null, '', window.location.pathname + window.location.search);
  useStore.getState().set({ admin: false });
};

/** Mounts the operator console on demand, and reminds the owner when they are looking at a draft. */
export function AdminHost() {
  const open = useStore((s) => s.admin);
  const source = contentSource();

  useEffect(() => {
    const onHash = () => { if (window.location.hash === '#operator') useStore.getState().set({ admin: true }); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  return (
    <>
      {!open && (source === 'draft' || source === 'awaiting-deploy') && (
        <div className="draft-bar" role="status">
          <span>{source === 'draft' ? 'Черновик: его видите только вы' : 'Опубликовано, хостинг ещё собирает сайт'}</span>
          <button type="button" onClick={() => useStore.getState().set({ admin: true })}>Консоль</button>
          {source === 'draft' && <button type="button" onClick={() => { clearDraft(); window.location.reload(); }}>Сбросить</button>}
        </div>
      )}
      {open && <Suspense fallback={null}><Admin onClose={close} /></Suspense>}
    </>
  );
}
