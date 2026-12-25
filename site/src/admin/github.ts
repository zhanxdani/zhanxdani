import { CONFIG } from './config';
import { onlyWords, type Bundle } from '../content-overrides';

const API = 'https://api.github.com';

export class GitHubError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

// Only headers GitHub's CORS policy is sure to accept from a browser: Authorization, Accept, Content-Type.
async function api<T>(token: string, path: string, init: RequestInit & { raw?: boolean } = {}): Promise<T> {
  const r = await fetch(`${API}/repos/${CONFIG.repo}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: init.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (!r.ok) {
    let detail = '';
    try { detail = ((await r.json()) as { message?: string }).message ?? ''; } catch { /* no body */ }
    throw new GitHubError(r.status, detail || r.statusText);
  }
  return (init.raw ? r.text() : r.json()) as Promise<T>;
}

const post = <T,>(token: string, path: string, body: unknown, method = 'POST') => api<T>(token, path, { method, body: JSON.stringify(body) });

/**
 * Proves the token can write to the repository, without changing it: a blob nothing points to
 * is stored and later swept away by GitHub. Reading would prove nothing on a public repository.
 */
export async function verifyWrite(token: string): Promise<'ok' | 'bad-token' | 'no-access' | 'offline'> {
  try {
    await post(token, '/git/blobs', { content: 'operator console access check', encoding: 'utf-8' });
    return 'ok';
  } catch (e) {
    if (e instanceof GitHubError) return e.status === 401 ? 'bad-token' : 'no-access';
    return 'offline';
  }
}

const filePath = (p: string) => `${CONFIG.root}/public/${p}`;

/** The content as it stands on the branch right now, which can be ahead of what the hosting serves. */
export async function readPublished(token: string): Promise<Bundle | null> {
  try {
    const text = await api<string>(token, `/contents/${filePath(CONFIG.contentFile)}?ref=${encodeURIComponent(CONFIG.branch)}`, { raw: true });
    const j = JSON.parse(text) as Bundle;
    return j && typeof j.data === 'object' && j.data ? { rev: Number(j.rev) || 0, data: j.data, ru: onlyWords(j.ru) } : null;
  } catch (e) {
    if (e instanceof GitHubError && e.status === 404) return null;
    if (e instanceof SyntaxError) return null;
    throw e;
  }
}

const EXT: Record<string, string> = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' };

/**
 * Embedded pictures become files. Returns the content with each `data:` URL replaced by the
 * path its file will be served at, and the files to commit alongside it.
 */
export async function extractImages(data: unknown) {
  const files = new Map<string, string>();
  const walk = async (v: unknown): Promise<unknown> => {
    if (typeof v === 'string') {
      const m = /^data:(image\/(?:webp|png|jpeg));base64,(.+)$/.exec(v);
      if (!m) return v;
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(m[2])));
      const name = `${CONFIG.uploadDir}/${Array.from(digest.slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('')}.${EXT[m[1]]}`;
      files.set(name, m[2]);
      return `/${name}`;
    }
    if (Array.isArray(v)) return Promise.all(v.map(walk));
    if (v && typeof v === 'object') return Object.fromEntries(await Promise.all(Object.entries(v).map(async ([k, x]) => [k, await walk(x)] as const)));
    return v;
  };
  return { data: (await walk(data)) as Record<string, unknown>, files };
}

/**
 * Publishes the content as one commit: the JSON and every new picture land together, so the
 * site is never built with content that points at a file that is not there yet.
 */
export async function publish(token: string, bundle: Bundle, onStep: (s: string) => void = () => {}) {
  const { data, files } = await extractImages(bundle.data);
  const ref = `heads/${CONFIG.branch}`;
  for (let attempt = 0; ; attempt++) {
    onStep('Читаю ветку…');
    const head = await api<{ object: { sha: string } }>(token, `/git/ref/${ref}`);
    const commit = await api<{ tree: { sha: string } }>(token, `/git/commits/${head.object.sha}`);
    const tree: { path: string; mode: '100644'; type: 'blob'; sha?: string; content?: string }[] = [];
    let n = 0;
    for (const [name, base64] of files) {
      onStep(`Загружаю картинку ${++n} из ${files.size}…`);
      const blob = await post<{ sha: string }>(token, '/git/blobs', { content: base64, encoding: 'base64' });
      tree.push({ path: filePath(name), mode: '100644', type: 'blob', sha: blob.sha });
    }
    tree.push({ path: filePath(CONFIG.contentFile), mode: '100644', type: 'blob', content: `${JSON.stringify({ ...bundle, data }, null, 2)}\n` });
    onStep('Создаю коммит…');
    const newTree = await post<{ sha: string }>(token, '/git/trees', { base_tree: commit.tree.sha, tree });
    const newCommit = await post<{ sha: string; html_url: string }>(token, '/git/commits', { message: 'Update site content from the operator console', tree: newTree.sha, parents: [head.object.sha] });
    try {
      await post(token, `/git/refs/${ref}`, { sha: newCommit.sha }, 'PATCH');
      return { sha: newCommit.sha, url: `https://github.com/${CONFIG.repo}/commit/${newCommit.sha}` };
    } catch (e) {
      // someone else pushed in between: build the commit again on the new head, once
      if (attempt === 0 && e instanceof GitHubError && e.status === 422) continue;
      throw e;
    }
  }
}
