import type { Room } from '../scene/view';
import type { Screen } from '../state/screen';

const between = (v: number, least: number, most: number) => Math.min(most, Math.max(least, v));

/** Where the panel lies that tells about a zone: how far its edges are from those of the window, in pixels. */
export type Dock = { /** Beside the picture; else it lies across its foot. */ beside: boolean; top: number; right: number; bottom: number; left: number };

export function dock({ w, h, upright, phone, safe }: Screen): Dock {
  if (upright) {
    const aside = Math.max(8, (w - 640) / 2);
    return { beside: false, top: Math.round(h * 0.45), right: aside, bottom: Math.max(8, safe.bottom), left: aside };
  }
  const right = Math.max(phone ? 8 : 14, safe.right), wide = phone ? between(w * 0.46, 300, 400) : between(w * 0.31, 350, 460);
  // (on a desktop the ways out of here stay over it, and the hour and the sound under it)
  return { beside: true, top: phone ? Math.max(8, safe.top) : 62, right, bottom: phone ? Math.max(8, safe.bottom) : 74, left: w - right - wide };
}

/** What the controls, and the panel if one is open, leave of the picture: there the camera puts what there is to see. */
export function room(s: Screen, open: boolean): Room {
  const { w, h, upright, phone, safe } = s, bar = (safe.top + 58) / h, foot = 1 - (safe.bottom + 64) / h;
  // (in a narrow window the plate at the lower right would lie over the stand)
  if (!open) return phone ? { left: 0, right: 1, top: bar, bottom: foot } : { left: 0, right: w < 1240 ? 1 - 120 / w : 1, top: 0, bottom: 1 };
  const { top, left } = dock(s);
  if (upright) return { left: 0, right: 1, top: bar, bottom: top / h };
  return { left: safe.left / w, right: (left - 8) / w, top: 0, bottom: phone ? 1 : foot };
}
