import { useAlong } from '../lib/along';
import { LEAST, stops, turn } from '../lib/wait';

/** One drum with the digits round it; the row of a digit is `ROW` high. */
const ROW = 1.3;
function Drum({ unit, still, faces = '01234567890' }: { unit: number; still: boolean; faces?: string }) {
  const strip = useAlong<HTMLSpanElement>((p, just) => `translateY(${(-ROW * turn(p, unit, just, still)).toFixed(4)}em)`, stops(unit, still));
  return <span className="drum"><span ref={strip} data-reel={unit === LEAST ? '' : undefined}>{[...faces].map((d, i) => <i key={i}>{d}</i>)}</span></span>;
}

/** A petrol pump's counter: the last drum never stops. For those who asked for less motion its digits change without turning. */
export function Counter({ still }: { still: boolean }) {
  return (
    <span className="counter" aria-hidden>
      <Drum unit={100} still={still} faces=" 1" /><Drum unit={10} still={still} /><Drum unit={1} still={still} />
      <b>.</b><Drum unit={LEAST} still={still} /><b>%</b>
    </span>
  );
}
