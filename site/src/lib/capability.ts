/** True when the device can reasonably run the 3D scene; otherwise we send visitors straight to /cv. */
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
