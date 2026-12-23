/**
 * The diner has been rebuilt, a part at a time, inside and out. `?corner=new` shows it (NewDiner.tsx);
 * without it the diner looks as it always has (OldDiner.tsx).
 */
export const NEW_CORNER = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('corner') === 'new';
