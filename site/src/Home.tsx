import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { canRun3D, draws3D, saving } from './lib/capability';
import { usePark } from './experience/park';
import { calm } from './lib/calm';
import { begin, type DinerState } from './lib/wait';
import { Loader } from './ui/Loader';
import Table from './table/Table';

type DinerApi = typeof import('./Diner');
/** The diner's own code, once it is here. */
let api: DinerApi | null = null;
const loadDiner = () => import('./Diner').then((m) => (api = m));
const Diner = lazy(loadDiner);
const pull = () => api?.enter();

/** Blows when the diner fails, say because one of its pictures never came, so that the table stays on. */
class Fuse extends Component<{ onBlow: () => void; children: ReactNode }, { blown: boolean }> {
  state = { blown: false };
  static getDerivedStateFromError() { return { blown: true }; }
  componentDidCatch() { this.props.onBlow(); }
  render() { return this.state.blown ? null : this.props.children; }
}

/**
 * The front door. A visitor lands on the table, the quick flat résumé, while the 3D diner is
 * fetched and warmed up behind it; "/3d" is the same page with the diner in front. Both stay
 * mounted once seen, so going from one to the other is a change of layer, not a page load.
 */
export function Home() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [lost, setLost] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const able = useMemo(() => canRun3D() && (pathname !== '/3d' || draws3D()), []), can = able && !lost;
  const diner = can && pathname === '/3d';

  // each view is mounted from the first time it is wanted
  const [laid, setLaid] = useState(!diner);
  if (!diner && !laid) setLaid(true);
  const [built, setBuilt] = useState(diner);
  if (diner && !built) setBuilt(true);
  const [warm, setWarm] = useState(false);
  const thrifty = useMemo(saving, []);
  const state: DinerState = !can ? 'none' : warm ? 'ready' : thrifty && !built ? 'asleep' : 'loading';

  // the diner is not this device's to run, or did not come through: its address shows the table
  useEffect(() => { if (!can && pathname === '/3d') navigate('/', { replace: true }); }, [can, pathname, navigate]);

  // behind the table: fetch the diner when the page has settled, then build it out of sight.
  // A visitor who saves data, or has a slow line, gets it only by asking for it
  const wanted = built || !thrifty;
  useEffect(() => {
    if (!can || !wanted) return;
    let off = () => {};
    let dead = false;
    const go = () => {
      if (!draws3D()) { setLost(true); return; }
      begin();
      loadDiner().then(async (m) => {
        await calm();
        if (dead) return;
        setBuilt(true);
        off = m.whenReady(() => { calm().then(() => { if (!dead) setWarm(true); }); });
      }, () => setLost(true));
    };
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1));
    const t = window.setTimeout(() => idle(go), built ? 0 : 1200);
    return () => { dead = true; window.clearTimeout(t); off(); };
    // only the first view decides how eagerly to start
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [can, wanted]);

  useEffect(() => { usePark.setState({ parked: !diner }); }, [diner]);

  /** Into the diner, `after` so many milliseconds: the table has a way of its own of getting there. */
  const toDiner = useCallback((after = 0) => {
    const go = () => { api?.enter(); navigate({ pathname: '/3d', search }); };
    if (!after) { go(); return; }
    api?.arm();
    window.setTimeout(go, after);
  }, [navigate, search]);

  const toTable = useCallback(() => {
    api?.leave();
    navigate({ pathname: '/', search });
  }, [navigate, search]);

  // the browser's own back and forward buttons change the view too
  const was = useRef(diner);
  useEffect(() => {
    if (diner !== was.current) { if (diner) api?.back(); else api?.leave(); }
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
      {built && can && (
        <div className={`diner-layer${diner ? '' : ' parked'}`} inert={!diner} aria-hidden={!diner} onClick={onDinerClick}>
          <Fuse onBlow={() => setLost(true)}>
            <Suspense fallback={null}><Diner /></Suspense>
          </Fuse>
          <Loader onPull={pull} />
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
