import type { ReactNode } from 'react';

/**
 * The signs on the buttons, drawn as if for a matchbox: flat, in the colour of the words beside them and one more (`--ic`).
 * Picture letters would look different on every machine, and on some there are none.
 */
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const second = 'var(--ic, var(--lamp))';
const glow = { ...line, stroke: second } as const;

const mesa = <path d="M2.6 20.4h18.8M5 20l1-3h4.6l1.2 3z" {...line} strokeWidth="1.9" fill="currentColor" />;

const SIGNS = {
  tour: (
    <>
      <path d="M13.6 12.4L11 7.6" {...line} strokeWidth="1.8" /><path d="M4.8 8.6h5v2.6h-5z" fill={second} />
      <path d="M1.8 17V9.8l3 2.3h12.4q4.4.4 5 3.4V17z" fill="var(--tomato)" />
      <path d="M1.9 17.2h20.2" {...line} strokeWidth="1.7" />
      <circle cx="7" cy="17.6" r="2.7" fill="currentColor" /><circle cx="17" cy="17.6" r="2.7" fill="currentColor" />
    </>
  ),
  walk: (
    <>
      <circle cx="13.2" cy="4.6" r="2.8" fill={second} />
      <path d="M12.3 9.2L11 14.2l3.5 2.7.9 4.6M11 14.2l-1.5 3.6-3.3 2.8M12.5 9.6l3.2 2.6 2.7-.9M11.9 9.6L8.7 11.2l-1 2.6" {...line} />
    </>
  ),
  pizza: (
    <>
      <path d="M4.6 9.9Q12 6 19.4 9.9L12.6 21.6q-.6.9-1.2 0z" fill={second} />
      <path d="M3.4 8.2Q12 3 20.6 8.2" {...line} strokeWidth="3.4" />
      <circle cx="9.6" cy="12" r="1.5" fill="var(--tomato)" /><circle cx="14" cy="11.7" r="1.5" fill="var(--tomato)" /><circle cx="12" cy="16" r="1.5" fill="var(--tomato)" />
    </>
  ),
  card: (
    <>
      <path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v2.7a2.3 2.3 0 0 0 0 4.6V17a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 17v-2.7a2.3 2.3 0 0 0 0-4.6V7A1.5 1.5 0 0 1 4 5.5z" fill="currentColor" />
      <circle cx="10" cy="12" r="3.4" fill="var(--tomato)" /><path d="M16.6 8.2v.1M16.6 12v.1M16.6 15.8v.1" stroke="var(--espresso)" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  sheet: (
    <>
      <path d="M5 3h9.6L19 7.4V21H5z" fill="currentColor" /><path d="M14.6 3v4.4H19z" fill={second} />
      <path d="M8 11.2h8M8 14.4h8M8 17.6h4.6" stroke="var(--espresso)" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  loud: <><path d="M3.4 9.2H7l4.8-4.1v13.8L7 14.8H3.4z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" /><path d="M15.2 9.2a4 4 0 0 1 0 5.6M18 6.4a8 8 0 0 1 0 11.2" {...glow} strokeWidth="2.1" /></>,
  mute: <><path d="M3.4 9.2H7l4.8-4.1v13.8L7 14.8H3.4z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" /><path d="M15.6 9.6l4.8 4.8M20.4 9.6l-4.8 4.8" {...line} stroke="var(--tomato)" /></>,
  // the four hours over the same mesa
  golden: <><circle cx="12.6" cy="10" r="4.1" fill={second} /><path d="M12.6 2.2v1.4M5.4 4.6l1.1 1M19.8 4.6l-1.1 1M3.4 10.4H5M20.2 10.4h1.6" {...glow} strokeWidth="1.8" />{mesa}</>,
  dusk: <><path d="M5.6 16.4a6.4 6.4 0 0 1 12.8 0z" fill="var(--tomato)" /><path d="M18.4 3.2l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7z" fill="currentColor" />{mesa}</>,
  night: <><path d="M15.6 16.7A7.4 7.4 0 0 1 11.3 3a7.9 7.9 0 1 0 8.5 11.4 7.4 7.4 0 0 1-4.2 2.3z" fill="currentColor" /><path d="M18 4l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2L15 7l2.2-.8z" fill={second} /></>,
  dawn: <><path d="M6.2 15.6a5.8 5.8 0 0 1 11.6 0z" fill={second} /><path d="M12 2.6v4M9.9 4.6L12 2.5l2.1 2.1M3.8 9.4l1.6 1M20.2 9.4l-1.6 1" {...glow} strokeWidth="1.8" />{mesa}</>,
  run: <path d="M7.5 5.2v13.6L18.6 12z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />,
  hold: <path d="M8.4 5.8v12.4M15.6 5.8v12.4" {...line} strokeWidth="3.4" />,
  back: <path d="M14.8 5.6L8.2 12l6.6 6.4" {...line} strokeWidth="3" />,
  close: <path d="M6 6l12 12M18 6L6 18" {...line} strokeWidth="2.8" />,
  more: <><circle cx="5.4" cy="12" r="2.1" fill="currentColor" /><circle cx="12" cy="12" r="2.1" fill="currentColor" /><circle cx="18.6" cy="12" r="2.1" fill="currentColor" /></>,
  jump: <path d="M6.6 11.4L12 6l5.4 5.4M12 6.6v8.2M6.2 19.4h11.6" {...line} />,
  horn: <><path d="M9 9.4L19.6 4.6v12.8L9 12.6z" fill="currentColor" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /><circle cx="6" cy="11" r="3.6" fill={second} /><path d="M11.4 13.8v3.4q0 1.9-1.9 1.9H7.4" {...line} strokeWidth="1.9" /></>,
  note: <><path d="M9 17.6V5.4l10-2v11.8" {...line} strokeWidth="2.2" /><ellipse cx="6.6" cy="17.8" rx="3" ry="2.4" fill={second} /><ellipse cx="16.6" cy="15.6" rx="3" ry="2.4" fill={second} /></>,
  star: <path d="M12 2.6l2.8 6 6.6.8-4.9 4.5 1.3 6.5L12 17.2l-5.8 3.2 1.3-6.5-4.9-4.5 6.6-.8z" fill={second} />,
  // what the secret menu gives away
  cat: (
    <>
      <path d="M4.2 3.4l4.4 3.4h6.8l4.4-3.4.6 9.4q0 7.4-8.4 7.4t-8.4-7.4z" fill="currentColor" />
      <ellipse cx="8.8" cy="12" rx="1.4" ry="1.9" fill="var(--espresso)" /><ellipse cx="15.2" cy="12" rx="1.4" ry="1.9" fill="var(--espresso)" /><path d="M10.6 15.6h2.8L12 17.2z" fill="var(--tomato)" />
    </>
  ),
  duck: (
    <>
      <path d="M8.6 12.2q-1.4-1.2-1.4-3.6A4.8 4.8 0 0 1 12 3.8a4.8 4.8 0 0 1 4.8 4.8q0 2-1.2 3.4 2.6 1 5.6-1.6 1.2 9.8-8.8 9.8-8.8 0-8.8-5.2 0-2.4 5-2.8z" fill={second} />
      <path d="M8 7.4L2.8 9.2q1.6 2 4.8 1.8z" fill="var(--tomato)" /><circle cx="11.2" cy="7.6" r="1.1" fill="var(--espresso)" />
    </>
  ),
  ufo: (
    <>
      <path d="M7.6 9.6a4.4 4.4 0 0 1 8.8 0z" fill={second} /><ellipse cx="12" cy="11.4" rx="10" ry="3.4" fill="currentColor" />
      <path d="M8.4 16.4L6.8 21M12 16.8V21.4M15.6 16.4l1.6 4.6" {...glow} strokeWidth="1.9" /><path d="M6.4 11.4v.1M12 12.4v.1M17.6 11.4v.1" stroke="var(--tomato)" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  flame: <><path d="M12.4 2.2q.6 3.6 3.6 6.4 3 2.8 3 6.2a7 7 0 0 1-14 0q0-3.6 2.8-6 .4 2 1.8 2.8Q9.4 5.4 12.4 2.2z" fill="var(--tomato)" /><path d="M12.2 12q2.8 2.2 2.8 4.8a3 3 0 0 1-6 0q0-2.4 3.2-4.8z" fill={second} /></>,
  bulb: <><path d="M12 2.6a6.6 6.6 0 0 0-3.8 12q1 .8 1 2.2h5.6q0-1.4 1-2.2a6.6 6.6 0 0 0-3.8-12z" fill={second} /><path d="M9.6 19h4.8M10.4 21.4h3.2" {...line} strokeWidth="1.9" /></>,
  atom: <><g {...line} strokeWidth="1.7"><ellipse cx="12" cy="12" rx="10" ry="3.9" /><ellipse cx="12" cy="12" rx="10" ry="3.9" transform="rotate(60 12 12)" /><ellipse cx="12" cy="12" rx="10" ry="3.9" transform="rotate(120 12 12)" /></g><circle cx="12" cy="12" r="2.6" fill="var(--tomato)" /></>,
  pineapple: <><path d="M12 9.4Q8.8 8 7.4 4.6q2 .4 3.2 1.6Q10.8 3.8 12 1.8q1.2 2 1.4 4.4 1.2-1.2 3.2-1.6Q15.2 8 12 9.4z" fill="currentColor" /><ellipse cx="12" cy="15.6" rx="5.4" ry="6.6" fill={second} /><path d="M8 11.6l7.6 8M16 11.6l-7.6 8" stroke="var(--espresso)" strokeWidth="1.2" /></>,
} satisfies Record<string, ReactNode>;

export type Sign = keyof typeof SIGNS;

export const Icon = ({ name }: { name: Sign }) => <svg className="ic" viewBox="0 0 24 24" aria-hidden focusable="false">{SIGNS[name]}</svg>;
