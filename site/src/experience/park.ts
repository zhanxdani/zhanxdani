import { create } from 'zustand';

/**
 * The scene can be kept ready behind the table: built, its shaders compiled, and then left
 * alone. While parked it draws a frame only when something new has loaded, so it costs the
 * visitor who is reading the table next to nothing.
 */
export const usePark = create<{ parked: boolean }>(() => ({
  parked: typeof window !== 'undefined' && window.location.pathname !== '/3d',
}));
