// Builds the extension and packs it into two zip files in dist/:
//
//   ntransliteracija-chrome-<version>.zip
//       a folder with the extension inside; unpack it and use "Load unpacked"
//   ntransliteracija-chrome-<version>-za-chrome-web-store.zip
//       manifest.json at the top of the zip, as the Chrome Web Store wants it
//
// Needs the `zip` program. Run with: npm run package

import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const built = path.join(dist, 'chrome');

execFileSync(process.execPath, [path.join(root, 'scripts', 'build.mjs')], { stdio: 'inherit' });
const { version } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));

const zip = async (file, cwd, what) => {
  await rm(file, { force: true });
  execFileSync('zip', ['-r', '-X', '-q', file, what], { cwd });
  console.log('Packed', path.relative(root, file));
};

// For the store: the files themselves.
await zip(path.join(dist, `ntransliteracija-chrome-${version}-za-chrome-web-store.zip`), built, '.');

// For trying it out by hand: one folder with the files in it.
const work = await mkdtemp(path.join(tmpdir(), 'ntransliteracija-'));
try {
  await cp(built, path.join(work, 'ntransliteracija-chrome'), { recursive: true });
  await zip(path.join(dist, `ntransliteracija-chrome-${version}.zip`), work, 'ntransliteracija-chrome');
} finally {
  await rm(work, { recursive: true, force: true });
}
