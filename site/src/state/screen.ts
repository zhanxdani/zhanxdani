import { create } from 'zustand';

/** What a phone's notch, its round corners and the bar for the thumb take from each edge of the window, in pixels. */
export type Safe = { top: number; right: number; bottom: number; left: number };

/**
 * The shape of the window as it is now: a phone gets turned, a window gets pulled. What kind of machine this is, which
 * decides how much there is to draw, is settled once and for all when the page is loaded: `mobile` in ./store.
 */
export type Screen = {
  w: number;
  h: number;
  /** Higher than wide: what there is to read lies across the foot of the picture, not beside it. */
  upright: boolean;
  /** No room for more than a phone's own controls (ui/PhoneBar.tsx): narrow, upright, or as low as a phone on its side. */
  phone: boolean;
  safe: Safe;
};

/** Only a style sheet gets to know the safe edges: so an element is asked that wears them. */
function edges(): Safe {
  const e = document.createElement('i'), side = (name: string) => `env(safe-area-inset-${name})`;
  e.style.cssText = `position:fixed;visibility:hidden;padding:${side('top')} ${side('right')} ${side('bottom')} ${side('left')}`;
  document.body.append(e);
  const { paddingTop, paddingRight, paddingBottom, paddingLeft } = getComputedStyle(e);
  e.remove();
  const [top, right, bottom, left] = [paddingTop, paddingRight, paddingBottom, paddingLeft].map((v) => parseFloat(v) || 0);
  return { top, right, bottom, left };
}

const read = (): Screen => {
  if (typeof window === 'undefined') return { w: 1280, h: 720, upright: false, phone: false, safe: { top: 0, right: 0, bottom: 0, left: 0 } };
  const { innerWidth: w, innerHeight: h } = window;
  return { w, h, upright: h > w, phone: w < 760 || h > w || h < 480, safe: edges() };
};

export const useScreen = create<Screen>(read);
if (typeof window !== 'undefined') window.addEventListener('resize', () => useScreen.setState(read()));
