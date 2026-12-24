import { create } from 'zustand';
import { products } from '../content';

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

/** The sheet an address names after its "#". */
export const named = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } };

export const useDesk = create<Desk>(() => ({
  over: null,
  picked: null,
  // a #link to a project arrives with its box already open
  open: products.some((p) => p.id === named()) ? [named()] : [],
  near: [],
}));

/** Where a visitor has put a thing that was in the way. */
export const moved = new Map<string, { x: number; y: number }>();

export const openBox = (id: string) => useDesk.setState((s) => (s.open.includes(id) ? s : { open: [...s.open, id] }));
export const shutBox = (id: string) => useDesk.setState((s) => ({ open: s.open.filter((v) => v !== id) }));
