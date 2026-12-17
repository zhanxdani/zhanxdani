import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { canRun3D } from './lib/capability';
import { usePark } from './experience/park';
import Table from './table/Table';

const loadDiner = () => import('./Diner');
const Diner = lazy(loadDiner);
type DinerApi = Awaited<ReturnType<typeof loadDiner>>;

export type DinerState = 'none' | 'loading' | 'ready';

/**
 * The front door. A visitor lands on the table, the quick flat résumé, while the 3D diner is
 * fetched and warmed up behind it; "/3d" is the same page with the diner in front. Both stay
 * mounted once seen, so going from one to the other is a change of layer, not a page load.
 */
export function Home() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const can = useMemo(() => canRun3D(), []);
  const diner = can && pathname === '/3d';
  const api = useRef<DinerApi | null>(null);

  // each view is mounted from the first time it is wanted
  const [laid, setLaid] = useState(!diner);
  if (!diner && !laid) setLaid(true);
  const [built, setBuilt] = useState(diner);
  if (diner && !built) setBuilt(true);
  const [state, setState] = useState<DinerState>(can ? 'loading' : 'none');

  // the diner is not this device's to run: its address shows the table
  useEffect(() => { if (!can && pathname === '/3d') navigate('/', { replace: true }); }, [can, pathname, navigate]);

  // behind the table: fetch the diner when the page has settled, then build it out of sight
  useEffect(() => {
    if (!can) return;
    let off = () => {};
    let dead = false;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const go = () => loadDiner().then((m) => {
      if (dead) return;
      api.current = m;
      setBuilt(true);
      off = m.whenReady(() => setState('ready'));
    });
    // a visitor saving data gets the diner only by asking for it
    if (diner || !conn?.saveData) {
      const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1));
      const t = window.setTimeout(() => idle(go), diner ? 0 : 1200);
      return () => { dead = true; window.clearTimeout(t); off(); };
    }
    return () => { dead = true; off(); };
    // only the first view decides how eagerly to start
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [can]);

  useEffect(() => { usePark.setState({ parked: !diner }); }, [diner]);

  const toDiner = useCallback(() => {
    api.current?.enter();
    navigate({ pathname: '/3d', search });
  }, [navigate, search]);

  const toTable = useCallback(() => {
    api.current?.leave();
    navigate({ pathname: '/', search });
  }, [navigate, search]);

  // the browser's own back and forward buttons change the view too
  const was = useRef(diner);
  useEffect(() => {
    if (was.current && !diner) api.current?.leave();
    was.current = diner;
  }, [diner]);

  // the diner's links to the table (loader, HUD, phone menu) switch the layer instead of reloading
  const onDinerClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a');
    if (a?.getAttribute('href') === '/table') { e.preventDefault(); toTable(); }
  };

  return (
    <>
      {/* the routes under this one only redirect old addresses */}
      <Outlet />
      {built && (
        <div className={`diner-layer${diner ? '' : ' parked'}`} inert={!diner} aria-hidden={!diner} onClick={onDinerClick}>
          <Suspense fallback={diner ? <div className="boot">Warming up…</div> : null}><Diner /></Suspense>
        </div>
      )}
      {laid && (
        <div hidden={diner}>
          <Table active={!diner} diner={state} onDiner={toDiner} />
        </div>
      )}
    </>
  );
}
