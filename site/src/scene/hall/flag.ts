/**
 * The diner is being rebuilt a part at a time. `?corner=new` shows what is done (the room, the Data Lab,
 * the jukebox and the kitchen); without it the diner looks as it always has.
 */
export const NEW_CORNER = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('corner') === 'new';
