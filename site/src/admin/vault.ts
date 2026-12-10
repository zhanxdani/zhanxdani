/**
 * The operator's GitHub token, kept in this browser and encrypted with their password.
 *
 * The password never leaves the device and is not stored: it is stretched with PBKDF2 into
 * an AES-GCM key, and only a correct password can open the vault. There is no server here,
 * so the password guards the token, and the token is what GitHub actually checks.
 */

const VAULT_KEY = 'zp.operator.vault';
const SESSION_KEY = 'zp.operator.session';
const ITERATIONS = 310_000;

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function keyFrom(password: string, salt: Uint8Array) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt as BufferSource, iterations: ITERATIONS, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export const hasVault = () => {
  try { return !!window.localStorage.getItem(VAULT_KEY); } catch { return false; }
};

export async function createVault(password: string, token: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFrom(password, salt);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(token)));
  window.localStorage.setItem(VAULT_KEY, JSON.stringify({ v: 1, salt: b64(salt), iv: b64(iv), ct: b64(ct) }));
}

/** Returns the token, or null when the password is wrong or the vault is unreadable. */
export async function openVault(password: string): Promise<string | null> {
  try {
    const raw = JSON.parse(window.localStorage.getItem(VAULT_KEY) || 'null') as { salt: string; iv: string; ct: string } | null;
    if (!raw) return null;
    const key = await keyFrom(password, unb64(raw.salt));
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(raw.iv) as BufferSource }, key, unb64(raw.ct) as BufferSource);
    return new TextDecoder().decode(pt);
  } catch {
    return null;
  }
}

export function forgetVault() {
  try { window.localStorage.removeItem(VAULT_KEY); window.sessionStorage.removeItem(SESSION_KEY); } catch { /* storage unavailable */ }
}

/**
 * While the console is unlocked the token stays with the tab, so a preview reload does not
 * ask for the password again. Closing the tab, or locking the console, drops it.
 */
export const session = {
  get: () => { try { return window.sessionStorage.getItem(SESSION_KEY); } catch { return null; } },
  set: (token: string) => { try { window.sessionStorage.setItem(SESSION_KEY, token); } catch { /* storage unavailable */ } },
  clear: () => { try { window.sessionStorage.removeItem(SESSION_KEY); } catch { /* storage unavailable */ } },
};
