/** Whether the visitor points with a finger: then there is no pointer to hover with, and most likely no keyboard. */
export const TOUCH = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

/** Whether to go easy on data, because the visitor has told their browser to, or because their line is slow: then nothing comes that has not been asked for. */
export const saving = () => {
  const line = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!line?.saveData || /[23]g$/.test(line?.effectiveType ?? '');
};

/** Asked for by hand, with ?force3d: the diner comes whatever this device looks like. */
const forced = () => new URLSearchParams(window.location.search).has('force3d');

/** What draws for the browser, by its own name, where the browser tells. */
function drawnBy(gl: WebGL2RenderingContext): string {
  const plain = String(gl.getParameter(gl.RENDERER) ?? '');
  // Chrome and Safari give their own name there, and the card's only through this. (Safari's engine calls whatever draws
  // "Apple GPU" there too, the processor included: in it this cannot be told, and the diner is tried as on any device)
  if (!/^(webkit webgl|mozilla|)$/i.test(plain)) return plain;
  const told = gl.getExtension('WEBGL_debug_renderer_info');
  return told ? String(gl.getParameter(told.UNMASKED_RENDERER_WEBGL) ?? '') : plain;
}
/** No graphics card at all: the processor draws in its place (SwiftShader, llvmpipe, Microsoft's Basic Render Driver), a frame or two a second. */
const BY_HAND = /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render/i;

/**
 * Whether the browser can draw the diner: the kind of 3D it is built on (WebGL 2), and a graphics card to draw it with.
 * It has to start up the drawing for the answer, and draws nothing else meanwhile: not a question for before the table is there.
 */
export function draws3D(): boolean {
  return drawn ??= (() => {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return false;
      const can = forced() || !BY_HAND.test(drawnBy(gl));
      // it was started only to be asked
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return can;
    } catch { return false; }
  })();
}
/** The answer, once it is known: it does not change while the page is open. */
let drawn: boolean | undefined;

/** True when the device can reasonably run the 3D scene; otherwise the visitor gets the table alone. */
export function canRun3D(): boolean {
  if (typeof window === 'undefined') return false;
  if (forced()) return true;
  const nav = navigator as Navigator & { deviceMemory?: number };
  if ((nav.hardwareConcurrency ?? 4) <= 2) return false;
  if ((nav.deviceMemory ?? 4) <= 2) return false;
  if (nav.userAgent.includes('Lighthouse')) return false;
  return true;
}
