/** Whether the visitor points with a finger: then there is no pointer to hover with, and most likely no keyboard. */
export const TOUCH = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

/** Whether to go easy on data, because the visitor has told their browser to, or because their line is slow: then nothing comes that has not been asked for. */
export const saving = () => {
  const line = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!line?.saveData || /[23]g$/.test(line?.effectiveType ?? '');
};

/** Whether the browser draws in 3D at all. It has to start up the drawing for the answer, and draws nothing else meanwhile: not a question for before the table is there. */
export function draws3D(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

/** True when the device can reasonably run the 3D scene; otherwise the visitor gets the table alone. */
export function canRun3D(): boolean {
  if (typeof window === 'undefined') return false;
  if (new URLSearchParams(window.location.search).has('force3d')) return true;
  const nav = navigator as Navigator & { deviceMemory?: number };
  if ((nav.hardwareConcurrency ?? 4) <= 2) return false;
  if ((nav.deviceMemory ?? 4) <= 2) return false;
  if (nav.userAgent.includes('Lighthouse')) return false;
  return true;
}
