import { create } from 'zustand';
import { products } from '../content';
import type { View } from './useCanvas';

/** What goes on on the table: shared by the sheets on it, the list beside them and the marks drawn over both. */
type Desk = {
  /** The sheet or thing under the pointer, on the table or in the list. */
  over: string | null;
  /** The sheet that was gone to last. */
  picked: string | null;
  /** The boxes that are open. */
  open: string[];
  /** The boxes somebody has looked at from so close that the small copy of the poster will not do. */
  near: string[];
};

type Spot = { x: number; y: number };
/** The table as somebody has left it, for the page that comes up in the other language to go on from there. */
export type Left = { view: View; fitted: boolean; phone: boolean; picked: string | null; open: string[]; moved: [string, Spot][] };

const KEPT = 'zp.table';
export const leave = (as: Left) => sessionStorage.setItem(KEPT, JSON.stringify(as));
/** How it was left, if it was: known once, and forgotten in the storage. */
export const left: Left | null = (() => {
  try {
    const as = sessionStorage.getItem(KEPT);
    sessionStorage.removeItem(KEPT);
    return as && JSON.parse(as);
  } catch { return null; }
})();

/** The sheet an address names after its "#". */
export const named = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } };

export const useDesk = create<Desk>(() => ({
  over: null,
  picked: left?.picked ?? null,
  // a #link to a project arrives with its box already open
  open: left?.open ?? (products.some((p) => p.id === named()) ? [named()] : []),
  near: [],
}));

/** Where a visitor has put a thing that was in the way. */
export const moved = new Map<string, Spot>(left?.moved);

/** Somebody comes close to these boxes. */
export const near = (...ids: string[]) => useDesk.setState((s) => { const more = ids.filter((id) => !s.near.includes(id)); return more.length ? { near: [...s.near, ...more] } : s; });
export const openBox = (id: string) => useDesk.setState((s) => (s.open.includes(id) ? s : { open: [...s.open, id] }));
export const shutBox = (id: string) => useDesk.setState((s) => ({ open: s.open.filter((v) => v !== id) }));
