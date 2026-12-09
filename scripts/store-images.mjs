// Makes the pictures for the Chrome Web Store listing, into store/slike/:
//
//   sr/, en/   four screenshots of 1280x800 each, with Serbian and English captions
//   promo-440x280.png, marquee-1400x560.png   the promotional tiles
//   ikonica-128.png                           a copy of the extension's icon
//
// Everything on them is made by the extension itself: the invented news page
// store/demo/vesti.html is converted by the built content script, and the
// settings page is the real one. Run after a build:
//
//   npm run build && npm run store:images

import { createRequire } from 'node:module';
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const extensionDir = path.join(root, 'dist', 'chrome');
const demo = pathToFileURL(path.join(root, 'store', 'demo', 'vesti.html')).href;
const outDir = path.join(root, 'store', 'slike');

const CAPTIONS = {
  sr: {
    page: ['Цела страна на ћирилици, једним кликом', 'Клик на дугме или Alt+Shift+L. Још један клик враћа оригинал.'],
    before: 'Пре',
    after: 'После',
    foreign: ['Енглеске речи остају на латиници', 'Пресловљава се само српски текст. Адресе, мерне јединице и римски бројеви остају какви јесу.'],
    selection: ['Или само текст који означите', 'Означите текст, десни клик, „Преслови означени текст“.'],
    menuItem: 'Преслови означени текст',
    settings: ['Запамти сајт и подеси по својој мери', 'Запамћени сајт се убудуће сам приказује у изабраном писму.'],
  },
  en: {
    page: ['The whole page in Cyrillic, in one click', 'Click the button or press Alt+Shift+L. Click again to restore the original.'],
    before: 'Before',
    after: 'After',
    foreign: ['English words stay in Latin script', 'Only Serbian text is converted. Addresses, units and Roman numerals are left as they are.'],
    selection: ['Or just the text you select', 'Select the text, right-click, “Transliterate the selected text”.'],
    menuItem: 'Transliterate the selected text',
    settings: ['Remember a site and set it up your way', 'A remembered site shows up in the chosen script by itself from then on.'],
  },
};

// The sentences of the second picture; the extension converts them.
const SAMPLES = [
  'Nova online prodavnica radi od petka',
  'Koncert u subotu: džez, bluz i rock and roll',
  'Pišite na redakcija@novine.example',
  'Temperatura do 35 °C, vetar 5 km/h',
  'Petar I Karađorđević i XIX vek',
];

const dataUrl = (buffer, type = 'image/png') => `data:${type};base64,${buffer.toString('base64')}`;

const STAGE_STYLE = `
  * { box-sizing: border-box; }
  html, body { margin: 0; }
  body {
    width: 1280px; height: 800px; overflow: hidden; color: #fff;
    font: 16px/1.4 Inter, "DejaVu Sans", sans-serif;
    background: linear-gradient(135deg, #0c4076 0%, #123f6b 55%, #0a2c52 100%);
    display: flex; flex-direction: column; align-items: center;
  }
  h1 { margin: 44px 0 6px; font-size: 40px; line-height: 1.15; font-weight: 800; letter-spacing: -0.01em; text-align: center; }
  .sub { margin: 0 0 28px; font-size: 19px; color: #c9d9ee; text-align: center; }
  .row { display: flex; gap: 28px; align-items: flex-start; position: relative; }
  .row.middle { margin: auto 0; padding-bottom: 40px; }
  .card { background: #fff; border-radius: 14px; overflow: hidden; box-shadow: 0 18px 50px rgba(0, 0, 0, 0.35); }
  .card img { display: block; }
  .label {
    display: inline-block; margin: 0 0 10px 4px; padding: 4px 14px; border-radius: 999px;
    font-size: 15px; font-weight: 700; background: #fff; color: #0c4076;
  }
  .label.red { background: #c6363c; color: #fff; }
  .lines { width: 1100px; display: grid; gap: 16px; margin: auto 0; padding-bottom: 36px; }
  .line {
    display: grid; grid-template-columns: 1fr 56px 1fr; align-items: center;
    background: #fff; color: #1b2430; border-radius: 14px; padding: 22px 28px; font-size: 23px; font-weight: 600;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
  }
  .line .to { color: #0c4076; }
  .line .arrow { color: #c6363c; font-size: 28px; text-align: center; }
  .menu {
    position: absolute; left: 250px; top: 300px; background: #fff; color: #1b2430; border-radius: 10px; padding: 8px;
    box-shadow: 0 12px 34px rgba(0, 0, 0, 0.35); border: 1px solid #d5dbe4; font-size: 15px; width: 300px;
  }
  .menu .other { height: 12px; margin: 11px 10px; border-radius: 6px; background: #e3e7ed; }
  .menu .ours {
    display: flex; align-items: center; gap: 10px; padding: 7px 10px; border-radius: 6px;
    background: #e4edf8; font-weight: 600;
  }
  .menu .ours img { width: 18px; height: 18px; }
`;

const stage = (title, subtitle, body) => `<!doctype html><meta charset="utf-8"><style>${STAGE_STYLE}</style>
  <h1>${title}</h1><p class="sub">${subtitle}</p>${body}`;

const browser = await chromium.launch();
const shoot = async (html, file, size = { width: 1280, height: 800 }) => {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });
  await page.setContent(html);
  await page.screenshot({ path: file });
  await page.close();
};

// --- the invented news page, before and after ------------------------------
const content = path.join(extensionDir, 'content.js');
const demoPage = await browser.newPage({ viewport: { width: 584, height: 560 }, deviceScaleFactor: 1 });
await demoPage.goto(demo);
// Says so when a picture would cut the page off at the bottom.
const mustFit = async (what) => {
  const { needed, has } = await demoPage.evaluate(() => ({
    needed: document.documentElement.scrollHeight, has: innerHeight,
  }));
  if (needed > has) console.warn(`The demo page does not fit (${what}): ${needed} px of ${has}`);
};
await mustFit('before');
const before = await demoPage.screenshot();
await demoPage.addScriptTag({ path: content });
await demoPage.evaluate(() => globalThis.__transliteracija.applyPage('cyrillic'));
await mustFit('after');
const after = await demoPage.screenshot();

// Only the first paragraph, selected and converted.
await demoPage.evaluate(() => globalThis.__transliteracija.restorePage());
await demoPage.setViewportSize({ width: 760, height: 500 });
await demoPage.evaluate(() => {
  const range = document.createRange();
  range.selectNodeContents(document.getElementById('lead'));
  getSelection().removeAllRanges();
  getSelection().addRange(range);
});
await demoPage.evaluate(() => globalThis.__transliteracija.transliterateSelection());
await mustFit('selection');
const selected = await demoPage.screenshot();

// The sample sentences, converted by the same script.
const converted = await demoPage.evaluate((samples) => {
  const holder = document.createElement('div');
  for (const sample of samples) {
    const p = document.createElement('p');
    p.textContent = sample;
    holder.append(p);
  }
  document.body.replaceChildren(holder);
  getSelection().removeAllRanges();
  globalThis.__transliteracija.applyPage('cyrillic');
  return [...holder.children].map((p) => p.textContent);
}, SAMPLES);
await demoPage.close();

// --- the real settings page, in both languages ------------------------------
const profile = await mkdtemp(path.join(tmpdir(), 'ntransliteracija-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`],
  viewport: { width: 596, height: 900 },
  deviceScaleFactor: 1,
});
// Two pieces of the settings page per language: the switches, and the sites.
const settings = {};
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker', { timeout: 15000 }));
  const options = await context.newPage();
  await options.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  // Each piece is the real page with the rest of it hidden.
  const PIECES = {
    switches: '.block, footer { display: none !important; }',
    sites: `header, section:first-of-type, section > .switch { display: none !important; }
      section > .switch + .block { margin-top: 0; padding-top: 0; border-top: 0; }`,
  };
  for (const language of ['sr', 'en']) {
    await worker.evaluate((chosen) => chrome.storage.local.set({
      settings: { keepForeign: true, rememberSites: true, language: chosen },
      sites: { 'gradskenovine.example': 'cyrillic', 'sportski-portal.example': 'cyrillic' },
    }), language);
    settings[language] = {};
    for (const [piece, hide] of Object.entries(PIECES)) {
      await options.setViewportSize({ width: 596, height: 900 });
      await options.goto(`chrome-extension://${new URL(worker.url()).host}/options.html`);
      await options.waitForFunction((chosen) => document.documentElement.lang === chosen, language);
      await options.addStyleTag({ content: `body { padding: 22px 12px 22px; } ${hide}` });
      const height = await options.evaluate(() => Math.ceil(document.body.getBoundingClientRect().height));
      await options.setViewportSize({ width: 596, height });
      await options.waitForTimeout(400);   // the switches slide into place
      settings[language][piece] = { image: await options.screenshot(), height };
    }
  }
} finally {
  await context.close();
  await rm(profile, { recursive: true, force: true });
}

// --- the four screenshots, per language -------------------------------------
const icon = dataUrl(await readFile(path.join(root, 'extension', 'static', 'icons', 'icon-32.png')));
for (const [language, text] of Object.entries(CAPTIONS)) {
  const dir = path.join(outDir, language);
  await mkdir(dir, { recursive: true });

  await shoot(stage(text.page[0], text.page[1], `<div class="row">
    <div><span class="label red">${text.before}</span>
      <div class="card"><img src="${dataUrl(before)}" width="584" height="560"></div></div>
    <div><span class="label">${text.after}</span>
      <div class="card"><img src="${dataUrl(after)}" width="584" height="560"></div></div>
  </div>`), path.join(dir, '1.png'));

  await shoot(stage(text.foreign[0], text.foreign[1], `<div class="lines">${SAMPLES.map((sample, i) => `
    <div class="line"><span>${sample}</span><span class="arrow">→</span><span class="to">${converted[i]}</span></div>`).join('')}
  </div>`), path.join(dir, '2.png'));

  // The menu is a drawing of the right-click menu; only our item is written out.
  await shoot(stage(text.selection[0], text.selection[1], `<div class="row middle">
    <div class="card"><img src="${dataUrl(selected)}" width="760" height="500"></div>
    <div class="menu"><div class="other" style="width: 90px"></div><div class="other" style="width: 150px"></div>
      <div class="ours"><img src="${icon}" alt="">${text.menuItem}</div>
      <div class="other" style="width: 70px"></div></div>
  </div>`), path.join(dir, '3.png'));

  const { switches, sites } = settings[language];
  await shoot(stage(text.settings[0], text.settings[1], `<div class="row">
    <div class="card"><img src="${dataUrl(switches.image)}" width="596" height="${switches.height}"></div>
    <div class="card"><img src="${dataUrl(sites.image)}" width="596" height="${sites.height}"></div>
  </div>`), path.join(dir, '4.png'));
}

// --- the promotional tiles ---------------------------------------------------
// Little text, strong colours, clear at half the size, as the store advises.
const tile = (width, height, scale) => `<!doctype html><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  html, body { margin: 0; }
  body {
    width: ${width}px; height: ${height}px; overflow: hidden; color: #fff;
    font-family: Inter, "DejaVu Sans", sans-serif;
    background: linear-gradient(135deg, #0f4c8a 0%, #0c4076 50%, #0a2c52 100%);
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: ${22 * scale}px;
    border-bottom: ${12 * scale}px solid #c6363c;
  }
  .letters { display: flex; align-items: center; gap: ${18 * scale}px; }
  .chip {
    width: ${92 * scale}px; height: ${92 * scale}px; border-radius: ${20 * scale}px;
    display: flex; align-items: center; justify-content: center;
    font-size: ${56 * scale}px; font-weight: 800; line-height: 1;
  }
  .latin { background: rgba(255, 255, 255, 0.14); border: ${2 * scale}px solid rgba(255, 255, 255, 0.55); }
  .cyrillic { background: #fff; color: #0c4076; }
  .arrow { font-size: ${44 * scale}px; font-weight: 800; color: #ff8a8f; }
  .name { font-size: ${30 * scale}px; font-weight: 800; letter-spacing: -0.01em; }
</style>
<div class="letters"><div class="chip latin">Lj</div><div class="arrow">→</div><div class="chip cyrillic">Љ</div></div>
<div class="name">НТранслитерација</div>`;

await shoot(tile(440, 280, 1), path.join(outDir, 'promo-440x280.png'), { width: 440, height: 280 });
await shoot(tile(1400, 560, 2), path.join(outDir, 'marquee-1400x560.png'), { width: 1400, height: 560 });

// The icon of the listing is the 128 px icon of the extension itself.
await copyFile(path.join(root, 'extension', 'static', 'icons', 'icon-128.png'), path.join(outDir, 'ikonica-128.png'));

await browser.close();
console.log('Store pictures written to', path.relative(root, outDir));
