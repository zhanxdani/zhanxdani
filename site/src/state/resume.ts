import { found, keep } from '../lang';
import { begin } from '../tour/tour';
import { useStore } from './store';

type Left = Pick<ReturnType<typeof useStore.getState>, 'zone' | 'tour' | 'stop' | 'viewedPizzas'>;
const DINER = 'zp.diner';

/** What went on in the diner when somebody changed the language: the page in the other one goes on from there as soon as the lever is pulled. */
export const resumed = found<Left>(DINER);

keep(DINER, (): Left | null => {
  const { phase, zone, tour, stop, viewedPizzas } = useStore.getState();
  return phase === 'scene' ? { zone, tour, stop, viewedPizzas } : resumed;
});

if (resumed) {
  const { zone, tour, stop, viewedPizzas } = resumed;
  useStore.setState({ stop, viewedPizzas });
  const off = useStore.subscribe((s) => {
    if (s.phase !== 'scene') return;
    off();
    if (tour) begin(stop); else if (zone) s.setZone(zone);
  });
}
