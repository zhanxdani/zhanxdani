/** Whether the visitor points with a finger: then there is no pointer to hover with, and most likely no keyboard. */
export const TOUCH = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

/** Whether the visitor has asked their browser to go easy on data: then nothing comes that has not been asked for. */
export const saving = () => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

/** True when the device can reasonably run the 3D scene; otherwise the visitor gets the table alone. */
export function canRun3D(): boolean {
  if (typeof window === 'undefined') return false;
  if (new URLSearchParams(window.location.search).has('force3d')) return true;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
  } catch { return false; }
  const nav = navigator as Navigator & { deviceMemory?: number };
  if ((nav.hardwareConcurrency ?? 4) <= 2) return false;
  if ((nav.deviceMemory ?? 4) <= 2) return false;
  if (nav.userAgent.includes('Lighthouse')) return false;
  return true;
}
