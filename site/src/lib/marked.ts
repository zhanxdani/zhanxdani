declare const __MARKS__: Record<string, string | undefined>;

/**
 * The address of one of the diner's files with the mark of its folder's contents on it (vite.config.ts makes the marks).
 * What comes from such an address the browser keeps without asking again on the next visit: a file that changes gets
 * another mark, and with it another address. A folder without a mark keeps its plain addresses. Whoever fetches from a
 * marked folder has to come through here: the same file under two addresses would be fetched twice.
 */
export function marked(path: string) {
  const mark = __MARKS__[path.split('/')[1]];
  return mark ? `${path}?v=${mark}` : path;
}
