/**
 * The sign's wording comes from the operator console as one line: the last word goes on the
 * second row in capitals, everything before it on the first. A line break in the text, if
 * there is one, says where to split instead.
 */
export function signLines(text: string): [string, string] {
  const t = text.trim().replace(/[ \t]+/g, ' ');
  const nl = t.indexOf('\n');
  const cut = nl >= 0 ? nl : t.lastIndexOf(' ');
  if (cut < 0) return [t, ''];
  return [t.slice(0, cut).replace(/\s+/g, ' ').trim(), t.slice(cut + 1).replace(/\s+/g, ' ').trim().toUpperCase()];
}

/** Breaks a short sentence into two lines at the space nearest its middle. */
export function halves(text: string): string[] {
  const mid = text.length / 2;
  let cut = -1;
  for (let i = 0; i < text.length; i++) if (text[i] === ' ' && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i;
  return cut < 0 ? [text] : [text.slice(0, cut), text.slice(cut + 1)];
}
