/**
 * What is to be seen in the stereo viewer on the table: four looks into the diner by night, one strip of them for each eye
 * (public/art/table/look-left.webp and look-right.webp). They are taken from the site itself, so run this again when the
 * diner has changed: build first, then `node scripts/table/looks.mjs`. It needs Playwright, which is no dependency of the
 * site; with BASE set it takes the pictures from that address instead of starting a preview of the build.
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = fileURLToPath(new URL('../..', import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');

/** Where one stands, where one looks, how close it is drawn, and how far apart the eyes are: about a thirtieth of the way to the nearest thing. */
const LOOKS = [
  { from: [0.25, 2.5, 15.2], to: [0.25, 3.35, 0], zoom: 1.06, eyes: 0.3 },
  { from: [1.35, 1.7, 3.3], to: [2.95, 1.35, -1.8], zoom: 1, eyes: 0.1 },
  { from: [4.45, 1.95, 6.1], to: [5.45, 1.28, 3.2], zoom: 1.05, eyes: 0.07 },
  { from: [-1.1, 1.75, 1.3], to: [-2.5, 1.45, -1.8], zoom: 1, eyes: 0.07 },
];
const SIZE = 300, SHOT = 800;

const server = process.env.BASE ? null : await (await import('vite')).preview({ root: site, logLevel: 'error', preview: { host: '127.0.0.1', port: 4178 } });
const base = process.env.BASE ?? server.resolvedUrls.local[0].replace(/\/$/, '');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: SHOT, height: SHOT } });
  // three.js tells its developer tools of every scene it makes
  await page.addInitScript(() => { const t = new EventTarget(); window.__THREE_DEVTOOLS__ = t; window.__made = []; t.addEventListener('observe', (e) => { if (e.detail.isScene) window.__made.push(e.detail); }); });
  await page.goto(`${base}/3d?force3d&hq&time=night`);
  await page.waitForSelector('button.lever-handle:not([disabled])', { timeout: 90_000 });
  await page.addStyleTag({ content: '.diner-layer > *:not(:has(canvas)) { display: none !important; }' });
  await page.evaluate(() => { document.querySelector('button.lever-handle').click(); });
  await page.waitForTimeout(400);
  await page.evaluate(() => { window.__store.setState({ powerT: 20 }); });
  await page.waitForFunction(() => window.__store.getState().phase === 'scene', null, { timeout: 60_000 });
  await page.waitForTimeout(1200);

  const shots = { left: [], right: [] };
  for (const look of LOOKS) for (const [eye, side] of [['left', -0.5], ['right', 0.5]]) {
    await page.evaluate(async ({ from, to, zoom, eyes, side }) => {
      const s = window.__made.map((x) => x.__r3f?.root.getState()).find((x) => x?.controls), c = s.controls;
      Object.assign(c, { enabled: false, enableDamping: false, minDistance: 0, maxDistance: 1e3, minPolarAngle: 0, maxPolarAngle: Math.PI, minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity });
      // an eye is to the side of the line of sight
      const dx = to[0] - from[0], dz = to[2] - from[2], l = Math.hypot(dx, dz), d = eyes * side;
      s.camera.zoom = zoom;
      s.camera.updateProjectionMatrix();
      s.camera.position.set(from[0] - (dz / l) * d, from[1], from[2] + (dx / l) * d);
      c.target.set(...to);
      c.update();
      await new Promise((ok) => { setTimeout(ok, 500); });
      for (let i = 0; i < 4; i++) await new Promise((ok) => { requestAnimationFrame(ok); });
    }, { ...look, side });
    shots[eye].push((await page.screenshot()).toString('base64'));
  }

  // side by side on one strip, by the browser's own hand
  const paper = await browser.newPage();
  for (const [eye, list] of Object.entries(shots)) {
    const strip = await paper.evaluate(async ({ list, size }) => {
      const c = Object.assign(document.createElement('canvas'), { width: size * list.length, height: size }), g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      for (const [i, data] of list.entries()) { const im = new Image(); im.src = `data:image/png;base64,${data}`; await im.decode(); g.drawImage(im, i * size, 0, size, size); }
      return c.toDataURL('image/webp', 0.8).split(',')[1];
    }, { list, size: SIZE });
    const file = join(site, 'public', 'art', 'table', `look-${eye}.webp`), bytes = Buffer.from(strip, 'base64');
    writeFileSync(file, bytes);
    console.log(`public/art/table/look-${eye}.webp: ${list.length} looks, ${Math.round(bytes.length / 1024)} KB`);
  }
} finally {
  await browser.close();
  await server?.close();
}
