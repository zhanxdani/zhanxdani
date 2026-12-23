/**
 * The hall is being rebuilt one corner at a time. `?corner=new` shows the rebuilt part (the Data Lab,
 * the jukebox and the room around them); without it the diner looks as it always has.
 */
export const NEW_CORNER = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('corner') === 'new';
