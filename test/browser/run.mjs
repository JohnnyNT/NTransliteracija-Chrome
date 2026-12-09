// Tests the built extension in a real Chromium:
//   1. the page logic, by loading dist/chrome/content.js into test pages;
//   2. the extension itself (toolbar action and selection command), loaded
//      as an unpacked extension from a test build;
//   3. the texts that follow the language of the browser, in a Serbian one.
//
// Run with: npm run test:browser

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

let passed = 0;
const step = async (name, fn) => {
  await fn();
  passed++;
  console.log(`  ok  ${name}`);
};

// --- a small web server for the test pages ---------------------------------
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const server = createServer(async (request, response) => {
  try {
    const name = path.basename(new URL(request.url, 'http://x').pathname);
    if (name === 'sporo.html') {
      // The Latin test page, sent slowly and cut in the middle of words, the
      // way a page arrives over a slow connection.
      const body = await readFile(path.join(here, 'latinica.html'), 'utf8');
      const cuts = ['žeza okupili', 'đunarodnom sajmu', 'ovih naslova', 'jekcija, konjunkcija', 'kies to improve']
        .map((piece) => body.indexOf(piece));
      assert.ok(cuts.every((at) => at > 0));
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      let from = 0;
      for (const at of [...cuts, body.length]) {
        response.write(body.slice(from, at));
        from = at;
        await sleep(120);
      }
      response.end();
      return;
    }
    const body = await readFile(path.join(here, name));
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

const text = (page, selector) => page.locator(selector).evaluate((el) => el.textContent);

// --- 1. page logic ----------------------------------------------------------
execFileSync(process.execPath, [path.join(root, 'scripts', 'build.mjs'), '--test'], { stdio: 'inherit' });

console.log('Page logic');
const browser = await chromium.launch();
{
  const page = await browser.newPage();
  await page.goto(`${base}/latinica.html`);
  await page.addScriptTag({ path: path.join(extensionDir, 'content.js') });
  const original = await page.evaluate(() => document.body.innerHTML);

  await step('a Latin page is detected as Latin', async () => {
    const state = await page.evaluate(() => window.__transliteracija.pageState());
    assert.equal(state.target, null);
    assert.ok(state.counts.latin > state.counts.cyrillic);
  });

  await page.evaluate(() => window.__transliteracija.applyPage('cyrillic'));

  await step('Serbian text is converted, across inline elements', async () => {
    assert.equal(await text(page, '#headline'), 'Љубитељи књиге и џеза окупили су се у Београду');
    assert.equal(
      await text(page, '#lead'),
      'На Међународном сајму књига представљено је више од хиљаду нових наслова, а посетиоци су могли да купе и нови iPhone 15 Plus.',
    );
    assert.equal(await text(page, '#nav-home'), 'Насловна');
    assert.equal(await text(page, '#exceptions'), 'Инјекција, конјункција и Танјуг; надживети, оџак и кањон.');
  });

  await step('English text, quotes and links stay as they are', async () => {
    assert.equal(await text(page, '#english'), 'We use cookies to improve your experience on our site.');
    assert.equal(await text(page, '#nav-en'), 'Read more');
    assert.equal(await text(page, '#quote'), 'Песма „Let it be“ је објављена 1970. године, а чује се и на www.primer.rs.');
    assert.equal(await text(page, '#marked'), 'На француском се каже bonjour madame, а код нас добар дан.');
    assert.equal(await text(page, '#cyr'), 'Ово је већ ћирилица.');
  });

  await step('a menu written without spaces between its links is read word by word', async () => {
    assert.equal(await page.locator('#menu').evaluate((el) => el.innerText), 'НасловнаВестиКултураСпорт');
    assert.equal(await page.locator('#menu-en').evaluate((el) => el.innerText), 'HomeNewsAbout us');
    assert.equal(await text(page, '#letters'), 'Read more about our company');
  });

  await step('code, user input and marked parts are not touched', async () => {
    assert.equal(await text(page, '#pre'), 'const poruka = "zdravo";');
    assert.equal(await text(page, '#code'), 'npm install');
    assert.equal(await text(page, '#notranslate'), 'Ovo se ne dira.');
    assert.equal(await text(page, '#editable'), 'Ovo polje korisnik uređuje.');
    assert.equal(await page.inputValue('#area'), 'Tekst koji korisnik piše.');
    assert.equal(await page.inputValue('#search'), 'moj unos');
    assert.equal(await page.evaluate(() => window.poruka), 'Skripta se ne dira');
  });

  await step('title, placeholder, alt, tooltip and button label are converted', async () => {
    assert.equal(await page.title(), 'Вести дана – Пробни портал');
    assert.equal(await page.getAttribute('#search', 'placeholder'), 'Претрага сајта');
    assert.equal(await page.getAttribute('#img', 'alt'), 'Фотографија са сајма');
    assert.equal(await page.getAttribute('#img', 'title'), 'Кликните за увећање');
    assert.equal(await page.inputValue('#submit'), 'Пошаљи');
  });

  await step('text inside an open shadow root is converted', async () => {
    const inShadow = await page.evaluate(
      () => document.getElementById('shadow-host').shadowRoot.getElementById('in-shadow').textContent,
    );
    assert.equal(inShadow, 'Текст у сенци странице.');
  });

  await step('content added later by the page is converted too', async () => {
    await page.evaluate(() => {
      const p = document.createElement('p');
      p.id = 'late';
      p.innerHTML = 'Najnovija vest: <b>stigla je zima</b>.';
      document.getElementById('dynamic').append(p);
    });
    await page.waitForFunction(() => document.getElementById('late').textContent.startsWith('Најновија'));
    assert.equal(await text(page, '#late'), 'Најновија вест: стигла је зима.');
    await page.evaluate(() => { document.getElementById('late').firstChild.nodeValue = 'Izmenjena vest: '; });
    await page.waitForFunction(() => document.getElementById('late').textContent.startsWith('Измењена'));
  });

  await step('restoring puts back exactly the original page', async () => {
    await page.evaluate(() => document.getElementById('late').remove());
    await page.evaluate(() => window.__transliteracija.restorePage());
    assert.equal(await page.evaluate(() => document.body.innerHTML), original);
    assert.equal(await page.title(), 'Vesti dana – Probni portal');
    assert.equal(
      await page.evaluate(() => document.getElementById('shadow-host').shadowRoot.textContent),
      'Tekst u senci stranice.',
    );
  });

  await step('with the recognition of foreign words off, everything is converted', async () => {
    await page.evaluate(() => window.__transliteracija.applyPage('cyrillic', { keepForeign: false }));
    assert.equal(await text(page, '#english'), 'Wе усе цоокиес то импрове yоур еxпериенце он оур сите.');
    assert.equal(await text(page, '#nav-en'), 'Реад море');
    assert.match(await text(page, '#lead'), /и нови иПхоне 15 Плус\.$/);
    assert.match(await text(page, '#quote'), /а чује се и на www\.primer\.rs\.$/);
    await page.evaluate(() => window.__transliteracija.restorePage());
    assert.equal(await page.evaluate(() => document.body.innerHTML), original);
  });

  await step('a selection across elements is converted and stays selected', async () => {
    await page.evaluate(() => {
      const lead = document.getElementById('lead');
      const range = document.createRange();
      range.setStart(lead.firstChild, 0);                        // "Na "
      range.setEnd(lead.querySelector('a').firstChild, 7);       // "hiljadu"
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    });
    const result = await page.evaluate(() => window.__transliteracija.transliterateSelection());
    assert.deepEqual(result, { ok: true, target: 'cyrillic', changed: true });
    assert.equal(
      await text(page, '#lead'),
      'На Међународном сајму књига представљено је више од хиљаду novih naslova, a posetioci su mogli da kupe i novi iPhone 15 Plus.',
    );
    assert.equal(
      await page.evaluate(() => getSelection().toString()),
      'На Међународном сајму књига представљено је више од хиљаду',
    );
  });

  await step('the same selection converts back to Latin', async () => {
    const result = await page.evaluate(() => window.__transliteracija.transliterateSelection());
    assert.equal(result.target, 'latin');
    assert.match(await text(page, '#lead'), /^Na Međunarodnom sajmu knjiga predstavljeno je više od hiljadu novih/);
  });

  await step('selected text in a text field is converted', async () => {
    await page.locator('#area').evaluate((area) => {
      area.focus();
      area.setSelectionRange(0, 5);                              // "Tekst"
    });
    const result = await page.evaluate(() => window.__transliteracija.transliterateSelection());
    assert.equal(result.ok, true);
    assert.equal(await page.inputValue('#area'), 'Текст koji korisnik piše.');
  });

  await step('no selection is reported', async () => {
    await page.evaluate(() => { document.activeElement.blur(); getSelection().removeAllRanges(); });
    const result = await page.evaluate(() => window.__transliteracija.transliterateSelection());
    assert.deepEqual(result, { ok: false, reason: 'no-selection' });
  });
  await page.close();
}
{
  const page = await browser.newPage();
  await page.goto(`${base}/cirilica.html`);
  await page.addScriptTag({ path: path.join(extensionDir, 'content.js') });

  await step('a Cyrillic page is detected and converted to Latin', async () => {
    const state = await page.evaluate(() => window.__transliteracija.pageState());
    assert.ok(state.counts.cyrillic > state.counts.latin);
    await page.evaluate(() => window.__transliteracija.applyPage('latin'));
    assert.equal(await text(page, '#headline'), 'Ljubitelji knjige i džeza okupili su se u Beogradu');
    assert.equal(
      await text(page, '#lead'),
      'Na Međunarodnom sajmu knjiga predstavljeno je više od hiljadu novih naslova. Read more on our site.',
    );
    assert.equal(await text(page, '#caps'), 'NJEGOŠ I LJUBAV');
    assert.equal(await text(page, '#russian'), 'Ruska reč язык ostaje.');
    assert.equal(await page.getAttribute('#search', 'placeholder'), 'Pretraga sajta');
    assert.equal(await page.title(), 'Vesti dana');
  });
  await page.close();
}
await browser.close();

// --- 2. the real extension --------------------------------------------------
console.log('Extension');
const profile = await mkdtemp(path.join(tmpdir(), 'ntransliteracija-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`],
});
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker', { timeout: 15000 }));
  const extensionId = new URL(worker.url()).host;
  const page = await context.newPage();
  await page.goto(`${base}/latinica.html`);
  await page.bringToFront();
  const badge = () => worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return chrome.action.getBadgeText({ tabId: tab.id });
  });
  const press = (hook) => worker.evaluate(async (name) => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    await globalThis.__testHooks[name](tab);
  }, hook);
  const stored = () => worker.evaluate(() => chrome.storage.local.get(null));
  const registered = async () => (await worker.evaluate(() => globalThis.__testHooks.registered()))
    .map((script) => script.matches);
  const headline = (text) => page.waitForFunction(
    (start) => document.getElementById('headline').textContent.startsWith(start), text,
  );
  // The badge of a page that converted itself arrives a moment later.
  const expectBadge = async (expected) => {
    for (let i = 0; i < 50 && (await badge()) !== expected; i++) await sleep(100);
    assert.equal(await badge(), expected);
  };
  const LATIN = 'Ljubitelji knjige i džeza okupili su se u Beogradu';
  const CYRILLIC = 'Љубитељи књиге и џеза окупили су се у Београду';

  await step('the toolbar action converts the page and shows a badge', async () => {
    await press('togglePage');
    assert.equal(await text(page, '#headline'), CYRILLIC);
    assert.equal(await badge(), 'ЋИР');
  });

  await step('the script is remembered for the site', async () => {
    assert.deepEqual((await stored()).sites, { '127.0.0.1': 'cyrillic' });
    assert.deepEqual(await registered(), [['*://127.0.0.1/*']]);
  });

  await step('other pages of the site are converted by themselves', async () => {
    await page.goto(`${base}/latinica.html?druga-strana`);
    await headline('Љубитељи');
    assert.equal(await page.title(), 'Вести дана – Пробни портал');
    assert.equal(await text(page, '#english'), 'We use cookies to improve your experience on our site.');
    const inShadow = await page.evaluate(
      () => document.getElementById('shadow-host').shadowRoot.getElementById('in-shadow').textContent,
    );
    assert.equal(inShadow, 'Текст у сенци странице.');
    await expectBadge('ЋИР');
  });

  await step('a page that arrives in pieces is converted correctly', async () => {
    await page.goto(`${base}/sporo.html`);
    assert.equal(await text(page, '#headline'), CYRILLIC);
    assert.equal(
      await text(page, '#lead'),
      'На Међународном сајму књига представљено је више од хиљаду нових наслова, а посетиоци су могли да купе и нови iPhone 15 Plus.',
    );
    assert.equal(await text(page, '#exceptions'), 'Инјекција, конјункција и Танјуг; надживети, оџак и кањон.');
    assert.equal(await text(page, '#english'), 'We use cookies to improve your experience on our site.');
    assert.equal(await text(page, '#pre'), 'const poruka = "zdravo";');
    assert.equal(await page.inputValue('#area'), 'Tekst koji korisnik piše.');
  });

  await step('a frame from another site inside a remembered site is not touched', async () => {
    await page.goto(`${base}/okvir.html`);
    await headline('Вести са другог сајта');
    const frame = page.frameLocator('#frame');
    await frame.locator('#headline').waitFor();
    await sleep(300);
    assert.equal(await frame.locator('#headline').textContent(), LATIN);
  });

  await step('a page already in the remembered script is left as it is', async () => {
    await page.goto(`${base}/cirilica.html`);
    assert.equal(await text(page, '#headline'), CYRILLIC);
    assert.equal(await text(page, '#russian'), 'Руска реч язык остаје.');
  });

  await step('a second click restores the page, clears the badge and forgets the site', async () => {
    await page.goto(`${base}/latinica.html`);
    await headline('Љубитељи');
    await press('togglePage');
    assert.equal(await text(page, '#headline'), LATIN);
    assert.equal(await badge(), '');
    assert.deepEqual((await stored()).sites, {});
    assert.deepEqual(await registered(), []);
    await page.reload();
    assert.equal(await text(page, '#headline'), LATIN);
  });

  await step('the selection command converts only the selected text', async () => {
    await page.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.getElementById('exceptions'));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    });
    await press('transliterateSelection');
    assert.equal(await text(page, '#exceptions'), 'Инјекција, конјункција и Танјуг; надживети, оџак и кањон.');
    assert.equal(await text(page, '#headline'), LATIN);
    assert.deepEqual((await stored()).sites, {});
  });

  await step('the selection command converts the whole page when nothing is selected', async () => {
    await page.reload();
    await press('transliterateSelection');
    assert.equal(await text(page, '#headline'), CYRILLIC);
    assert.deepEqual((await stored()).sites, { '127.0.0.1': 'cyrillic' });
  });

  // --- the settings page ---
  const options = await context.newPage();
  // The settings page writes its texts a moment after it loads.
  const written = () => options.waitForFunction(() => document.documentElement.lang !== '');
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await written();

  const actionTitle = () => worker.evaluate(() => chrome.action.getTitle({}));

  await step('the settings page shows the settings, the remembered site and the author', async () => {
    assert.equal(await options.isChecked('#keepForeign'), true);
    assert.equal(await options.isChecked('#rememberSites'), true);
    assert.equal(await text(options, '#sites .site'), '127.0.0.1');
    assert.match(await text(options, 'footer'), /Никола Томић/);
    for (const link of await options.locator('footer a').all()) {
      assert.equal(await link.getAttribute('href'), 'https://ntransliterate.dzoni.net/');
    }
    assert.match(await text(options, '#version'), /^\d+\.\d+\.\d+$/);
    for (const element of await options.locator('[data-i18n]').all()) {
      assert.notEqual((await element.textContent()).trim(), '');
    }
  });

  await step('everything is in Serbian until the user chooses English', async () => {
    // This test browser is in English; the texts do not follow it.
    assert.equal(await worker.evaluate(() => chrome.i18n.getUILanguage().slice(0, 2)), 'en');
    assert.equal(await options.evaluate(() => document.documentElement.lang), 'sr');
    assert.equal(await text(options, 'h1'), 'НТранслитерација');
    assert.equal(await options.title(), 'Подешавања – НТранслитерација');
    assert.equal(await options.getAttribute('#languages [data-language="sr"]', 'aria-pressed'), 'true');
    assert.equal(await actionTitle(), 'Преслови целу страну (поновни клик враћа оригинал)');
    assert.equal((await stored()).settings, undefined);
  });

  await step('a note in English under the switch says the settings can be read in English', async () => {
    assert.equal(await text(options, '#languageHint'), 'Settings are also available in English');
    assert.equal(await options.getAttribute('#languageHint', 'lang'), 'en');
    assert.equal(await options.isVisible('#languageHint'), true);
    assert.equal(
      await options.getAttribute('#languages [data-language="en"]', 'title'),
      'Show the settings in English',
    );
    // The note points at the middle of the English button.
    const offset = await options.evaluate(() => {
      const hint = document.getElementById('languageHint');
      const button = document.querySelector('#languages [data-language="en"]').getBoundingClientRect();
      const pointer = parseFloat(getComputedStyle(hint).getPropertyValue('--pointer'));
      return Math.abs(hint.getBoundingClientRect().right - pointer - (button.left + button.width / 2));
    });
    assert.ok(offset <= 2, `the pointer is ${offset}px off`);
  });

  await step('a site can be forgotten on the settings page', async () => {
    await options.click('#sites button');
    await options.waitForFunction(() => document.querySelectorAll('#sites li').length === 0);
    assert.deepEqual((await stored()).sites, {});
    assert.deepEqual(await registered(), []);
    assert.equal(await options.isVisible('#sitesEmpty'), true);
  });

  await step('with remembering turned off, a converted site is not remembered', async () => {
    await options.click('#rememberSites');
    await options.waitForFunction(() => !document.getElementById('rememberSites').checked);
    await page.bringToFront();
    await page.reload();
    assert.equal(await text(page, '#headline'), LATIN);
    await press('togglePage');
    assert.equal(await text(page, '#headline'), CYRILLIC);
    assert.deepEqual((await stored()).sites, {});
    await press('togglePage');
  });

  await step('with the recognition of foreign words off, English is converted too', async () => {
    await options.bringToFront();
    await options.click('#keepForeign');
    await options.waitForFunction(() => !document.getElementById('keepForeign').checked);
    assert.deepEqual((await stored()).settings, { keepForeign: false, rememberSites: false, language: 'sr' });
    await page.bringToFront();
    await press('togglePage');
    assert.equal(await text(page, '#english'), 'Wе усе цоокиес то импрове yоур еxпериенце он оур сите.');
    await press('togglePage');
    assert.equal(await text(page, '#english'), 'We use cookies to improve your experience on our site.');
  });

  await step('the settings survive reopening the settings page', async () => {
    await options.reload();
    await written();
    assert.equal(await options.isChecked('#keepForeign'), false);
    assert.equal(await options.isChecked('#rememberSites'), false);
    await options.click('#keepForeign');
    await options.click('#rememberSites');
    await options.waitForFunction(() => document.getElementById('rememberSites').checked);
    assert.deepEqual((await stored()).settings, { keepForeign: true, rememberSites: true, language: 'sr' });
  });

  await step('the settings page can be switched to English and back', async () => {
    const pressed = (language) => options.getAttribute(`#languages [data-language="${language}"]`, 'aria-pressed');

    await options.click('#languages [data-language="en"]');
    await options.waitForFunction(() => document.documentElement.lang === 'en');
    assert.equal(await text(options, 'h1'), 'NTransliteracija');
    assert.equal(await text(options, '[data-i18n="keepForeignLabel"]'), 'Recognise English and other foreign words');
    assert.equal(await text(options, '[data-i18n="sitesTitle"]'), 'Remembered sites');
    assert.equal(await options.title(), 'Settings – NTransliteracija');
    assert.equal(await pressed('en'), 'true');
    assert.equal(await pressed('sr'), 'false');
    assert.equal(await text(options, '#languageHint'), 'Подешавања су доступна и на српском');
    assert.equal(await options.getAttribute('#languageHint', 'lang'), 'sr');
    for (let i = 0; i < 30 && !(await actionTitle()).startsWith('Transliterate'); i++) await sleep(100);
    assert.equal(await actionTitle(), 'Transliterate the whole page (click again to restore)');

    await options.reload();
    await written();
    assert.equal(await text(options, 'h1'), 'NTransliteracija');
    assert.equal((await stored()).settings.language, 'en');

    // A click on the note does the same as the button it points at.
    await options.click('#languageHint');
    await options.waitForFunction(() => document.documentElement.lang === 'sr');
    assert.equal(await text(options, 'h1'), 'НТранслитерација');
    assert.equal(await text(options, '[data-i18n="keepForeignLabel"]'), 'Препознај енглеске и друге стране речи');
    assert.equal(await text(options, '#sitesEmpty'), 'Још нема запамћених сајтова.');
    assert.equal(await pressed('sr'), 'true');
    assert.equal((await stored()).settings.language, 'sr');
    for (let i = 0; i < 30 && !(await actionTitle()).startsWith('Преслови'); i++) await sleep(100);
    assert.equal(await actionTitle(), 'Преслови целу страну (поновни клик враћа оригинал)');
  });

  await step('a setting saved by version 0.3.0 to follow the browser now means Serbian', async () => {
    await worker.evaluate(() => chrome.storage.local.set({
      settings: { keepForeign: true, rememberSites: true, language: 'auto' },
    }));
    await options.reload();
    await written();
    assert.equal(await options.evaluate(() => document.documentElement.lang), 'sr');
    assert.equal(await text(options, 'h1'), 'НТранслитерација');
  });

  await step('the right-click menu of the toolbar button opens the web application', async () => {
    // The item exists (updating a missing one fails)...
    await worker.evaluate(() => chrome.contextMenus.update('web-app', {}));
    // ...its text follows the language of the browser (English here), not
    // the language chosen on the settings page (Serbian at this point)...
    assert.equal((await stored()).settings.language, 'auto');
    assert.equal(await actionTitle(), 'Преслови целу страну (поновни клик враћа оригинал)');
    assert.equal(await worker.evaluate(() => globalThis.__testHooks.webAppTitle()), '🔵 NTransliterate Web App');
    // ...and a click on it opens the address in a new tab. The address is
    // answered here, so the test does not depend on the real site.
    await context.route('https://ntransliterate.dzoni.net/**', (route) => route.fulfill({
      contentType: 'text/html', body: '<title>web app</title>',
    }));
    const opened = context.waitForEvent('page');
    await worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      chrome.contextMenus.onClicked.dispatch({ menuItemId: 'web-app' }, tab);
    });
    const webApp = await opened;
    await webApp.waitForURL('https://ntransliterate.dzoni.net/');
    await webApp.close();
  });

  await step('menu items, shortcuts, author and settings page are declared', async () => {
    const commands = await worker.evaluate(() => chrome.commands.getAll());
    assert.deepEqual(commands.map((c) => c.name).sort(), ['_execute_action', 'transliterate-selection']);
    // Chrome gives an extension its suggested shortcut only when the browser
    // does not use the same keys itself (as it does with Alt+Shift+T).
    assert.deepEqual(commands.map((c) => c.shortcut).sort(), ['Alt+Shift+L', 'Alt+Shift+S']);
    const name = await worker.evaluate(() => chrome.i18n.getMessage('menuSelection'));
    assert.ok(name.length > 0);
    const manifest = await worker.evaluate(() => chrome.runtime.getManifest());
    assert.equal(manifest.homepage_url, 'https://ntransliterate.dzoni.net/');
    assert.equal(manifest.options_ui.page, 'options.html');
    assert.match(manifest.name, /^(НТранслитерација - Из латинице у Ћирилицу|NTransliteracija - Serbian Latin to Cyrillic)$/);
    assert.match(manifest.short_name, /^(НТранслитерација|NTransliteracija)$/);
  });
} finally {
  await context.close();
  await rm(profile, { recursive: true, force: true });
  server.close();
}

// --- 3. the same extension in a Serbian browser -------------------------------
console.log('Serbian browser');
{
  const serbianProfile = await mkdtemp(path.join(tmpdir(), 'ntransliteracija-'));
  const serbian = await chromium.launchPersistentContext(serbianProfile, {
    channel: 'chromium',
    headless: true,
    env: { ...process.env, LANGUAGE: 'sr' },      // how Chrome on Linux is told its language
    args: [`--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`],
  });
  try {
    const worker = serbian.serviceWorkers()[0] ?? (await serbian.waitForEvent('serviceworker', { timeout: 15000 }));
    await step('in a Serbian browser the name and the link to the web application are in Serbian', async () => {
      assert.equal(await worker.evaluate(() => chrome.i18n.getUILanguage()), 'sr');
      assert.equal(await worker.evaluate(() => chrome.runtime.getManifest().name), 'НТранслитерација - Из латинице у Ћирилицу');
      assert.equal(
        await worker.evaluate(() => globalThis.__testHooks.webAppTitle()),
        '🔵 НТранслитерација Веб Апликација',
      );
      await worker.evaluate(() => chrome.contextMenus.update('web-app', {}));
    });
  } finally {
    await serbian.close();
    await rm(serbianProfile, { recursive: true, force: true });
  }
}

// Leave a normal (non-test) build behind.
execFileSync(process.execPath, [path.join(root, 'scripts', 'build.mjs')], { stdio: 'inherit' });
console.log(`\n${passed} browser checks passed`);
