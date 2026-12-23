/**
 * Prints the /cv page of the built site to public/cv.pdf with headless Chrome, so the PDF always
 * says what the page says. Run it after `npm run build`; `npm run cv` does both.
 *
 * Chrome is looked for in the usual places; set CHROME_PATH to use another one.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const site = fileURLToPath(new URL('..', import.meta.url));
const target = join(site, 'public', 'cv.pdf');
const chrome = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/opt/pw-browsers/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].find((p) => p && existsSync(p));
if (!chrome) throw new Error('Chrome was not found. Set CHROME_PATH to its executable.');
if (!existsSync(join(site, 'dist', 'index.html'))) throw new Error('There is no build to print. Run `npm run build` first.');

const server = await preview({ root: site, logLevel: 'error', preview: { host: '127.0.0.1', port: 4179 } });
const tmp = mkdtempSync(join(tmpdir(), 'cv-pdf-'));
try {
  const out = join(tmp, 'cv.pdf');
  await new Promise((done, fail) => {
    const run = spawn(chrome, [
      '--headless', '--no-sandbox', '--disable-gpu', `--user-data-dir=${join(tmp, 'profile')}`,
      // time runs ahead until the page has loaded its content and its fonts
      '--virtual-time-budget=10000', '--no-pdf-header-footer', `--print-to-pdf=${out}`,
      `${server.resolvedUrls.local[0]}cv`,
    ], { stdio: 'ignore', timeout: 60_000 });
    run.on('error', fail);
    run.on('exit', (code) => (code === 0 && existsSync(out) ? done() : fail(new Error(`Chrome stopped with code ${code} and no PDF.`))));
  });

  const pdf = readFileSync(out);
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length;
  // the dates are the only thing that differs between two prints of the same page
  const undated = (b) => b.toString('latin1').replace(/\/(CreationDate|ModDate) \(D:[^)]*\)/g, '');
  const same = existsSync(target) && undated(readFileSync(target)) === undated(pdf);
  if (!same) writeFileSync(target, pdf);
  console.log(`public/cv.pdf: ${pages} page(s), ${Math.round(pdf.length / 1024)} KB, ${same ? 'unchanged' : 'written'}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
  await server.close();
}
