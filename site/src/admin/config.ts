declare const __CONTENT_BRANCH__: string;

/** Where the operator console keeps the site's content. */
export const CONFIG = {
  /** owner/name of the repository this site is built from. */
  repo: (import.meta.env.VITE_CONTENT_REPO as string | undefined) || 'zhanxdani/zhanxdani',
  /** The branch the hosting builds: set at build time, see vite.config.ts. */
  branch: __CONTENT_BRANCH__,
  /** The site's folder inside the repository. */
  root: 'site',
  /** Paths inside `public/`. */
  contentFile: 'content.json',
  uploadDir: 'art/uploads',
};
