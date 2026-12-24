/** Whether a key goes to something one types in: then it is not for the diner. */
export const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
/** Whether a key goes to something it would press. */
export const pressing = (t: EventTarget | null) => t instanceof Element && !!t.closest('a, button');
