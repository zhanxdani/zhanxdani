/**
 * The diner has been rebuilt, inside and out (NewDiner.tsx). `?corner=old` still shows it as it was
 * put together at first (OldDiner.tsx).
 */
export const NEW_CORNER = typeof window === 'undefined' || new URLSearchParams(window.location.search).get('corner') !== 'old';
