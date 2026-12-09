// Checks the one thing the other browser tests cannot: that after a real key
// press Chrome shows its question about access to the site, and that a "yes"
// makes the site remembered. (Chrome refuses to ask unless a person has just
// clicked or pressed a key, so the normal tests go around the question.)
//
// Needs Linux with a display and python3 with python-xlib. Without a screen:
//
//   xvfb-run -a npm run test:click

import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const extensionDir = path.join(root, 'dist', 'chrome');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const keys = (...args) => execFileSync('python3', [path.join(here, 'keys.py'), ...args]);

execFileSync(process.execPath, [path.join(root, 'scripts', 'build.mjs')], { stdio: 'inherit' });

const server = createServer(async (request, response) => {
  const body = await readFile(path.join(here, 'latinica.html'));
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  response.end(body);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://localhost:${server.address().port}`;

const profile = await mkdtemp(path.join(tmpdir(), 'ntransliteracija-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: false,
  viewport: null,
  args: [
    `--disable-extensions-except=${extensionDir}`,
    `--load-extension=${extensionDir}`,
    '--window-position=0,0',
    '--window-size=1200,800',
  ],
});
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker', { timeout: 15000 }));
  const stored = () => worker.evaluate(() => chrome.storage.local.get(null));
  const until = async (what, check) => {
    for (let i = 0; i < 50; i++) {
      if (await check()) return;
      await sleep(100);
    }
    assert.fail(what);
  };
  const headline = (page) => page.locator('#headline').textContent();

  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto(`${base}/latinica.html`);
  await page.bringToFront();

  keys('click', '600', '500');              // into the page, so that it has the keyboard
  keys('key', 'Alt_L+Shift_L+l');           // the shortcut for the whole page
  await until('the shortcut did not convert the page', async () => (await headline(page)).startsWith('Љубитељи'));
  console.log('  ok  a real key press converts the page');

  await sleep(1000);
  assert.deepEqual(await stored(), {}, 'nothing is remembered before the question is answered');
  keys('key', 'Tab');                       // from "Deny" to "Allow"
  keys('key', 'Return');
  await until(
    'Chrome did not ask about the site, or the answer was not kept',
    async () => (await stored()).sites?.localhost === 'cyrillic',
  );
  console.log('  ok  Chrome asks about the site, and a yes is remembered');

  await page.goto(`${base}/druga-strana.html`);
  await until('another page of the site was not converted', async () => (await headline(page)).startsWith('Љубитељи'));
  console.log('  ok  another page of the site is converted by itself');
} finally {
  await context.close();
  await rm(profile, { recursive: true, force: true });
  server.close();
}
